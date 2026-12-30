import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { applyFabricTint, type FabricTint } from './riderTint';

/** Rigged by tools/rider/rig-rider.mjs from the food-delivery courier model. */
const MODEL_URL = './models/delivery-rider.glb';
const SCALE = 0.9;

/** Seated pose in the space of the leaning body (metres, -Z = front, rider's left = -X). */
const SEAT = new THREE.Vector3(0, 0.782, 0.12);
const ANKLE = { x: 0.132, y: 0.388, z: -0.1 } as const;
const PELVIS_LEAN = 0.1;
const SPINE_LEAN = 0.2;
const TUCK_LEAN = 0.12;
/** Downward slope of the fingers where they reach over the grip. */
const HAND_PITCH = 0.45;
/** Centre of the closed palm relative to the wrist joint, in model units. */
const PALM = new THREE.Vector3(-0.01, -0.112, 0);

type Side = 'L' | 'R';
const SIDES: readonly Side[] = ['L', 'R'];

export interface ScooterRider {
  root: THREE.Group;
  /** Jacket and box colour; null keeps the model's own. */
  setTint: (color: number | null) => void;
  /** `grips` (left, right) and `barRotation` give the handlebar pose in the space of the leaning body. */
  update: (
    speedNorm: number,
    steerAngle: number,
    lean: number,
    grips: readonly THREE.Vector3[],
    barRotation: THREE.Quaternion
  ) => void;
}

/** Orthonormal frame with Y along `dir` and Z towards `pole`. */
class Frame {
  private readonly x = new THREE.Vector3();
  private readonly y = new THREE.Vector3();
  private readonly z = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();

  public toQuaternion(dir: THREE.Vector3, pole: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
    this.y.copy(dir).normalize();
    this.x.crossVectors(this.y, pole).normalize();
    this.z.crossVectors(this.x, this.y);
    return out.setFromRotationMatrix(this.matrix.makeBasis(this.x, this.y, this.z));
  }
}

const frame = new Frame();

/** Bone that remembers its bind position and is oriented in model space. */
class Joint {
  public readonly bind = new THREE.Vector3();
  /** Current model-space position and rotation (bind rotation is identity). */
  public readonly position = new THREE.Vector3();
  public readonly rotation = new THREE.Quaternion();
  private readonly inverse = new THREE.Quaternion();

  public constructor(
    public readonly bone: THREE.Object3D,
    private readonly parent: Joint | null
  ) {
    this.bind.copy(bone.position);
    if (parent) this.bind.add(parent.bind);
  }

  /** Recomputes the position from the parent's current pose. */
  public follow(): void {
    if (this.parent) {
      this.position.copy(this.bone.position).applyQuaternion(this.parent.rotation).add(this.parent.position);
    }
  }

  public rotate(rotation: THREE.Quaternion): void {
    this.rotation.copy(rotation);
    this.bone.quaternion.copy(rotation);
    if (this.parent) this.bone.quaternion.premultiply(this.inverse.copy(this.parent.rotation).invert());
  }
}

/** Two-bone IK chain that preserves the twist of the bind pose. */
class Limb {
  private readonly upperLength: number;
  private readonly lowerLength: number;
  private readonly upperBind = new THREE.Quaternion();
  private readonly lowerBind = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly bend = new THREE.Vector3();
  private readonly middle = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();

  /** `bindPole` is the direction the knee or elbow points in the bind pose. */
  public constructor(
    private readonly upper: Joint,
    private readonly lower: Joint,
    private readonly end: Joint,
    bindPole: THREE.Vector3
  ) {
    const upperDir = lower.bind.clone().sub(upper.bind);
    const lowerDir = end.bind.clone().sub(lower.bind);
    this.upperLength = upperDir.length();
    this.lowerLength = lowerDir.length();
    frame.toQuaternion(upperDir, bindPole, this.upperBind).invert();
    frame.toQuaternion(lowerDir, bindPole, this.lowerBind).invert();
  }

  public pose(target: THREE.Vector3, pole: THREE.Vector3): void {
    this.upper.follow();
    const from = this.upper.position;
    this.axis.subVectors(target, from);
    const reach = Math.min(this.axis.length(), (this.upperLength + this.lowerLength) * 0.999);
    this.axis.normalize();
    const along = (this.upperLength ** 2 - this.lowerLength ** 2 + reach ** 2) / (2 * reach);
    const height = Math.sqrt(Math.max(0, this.upperLength ** 2 - along ** 2));
    this.bend.copy(pole).addScaledVector(this.axis, -pole.dot(this.axis)).normalize();
    this.middle.copy(from).addScaledVector(this.axis, along).addScaledVector(this.bend, height);

    this.dir.subVectors(this.middle, from);
    this.upper.rotate(frame.toQuaternion(this.dir, this.bend, this.turn).multiply(this.upperBind));
    this.lower.follow();
    this.dir.copy(from).addScaledVector(this.axis, reach).sub(this.lower.position);
    this.lower.rotate(frame.toQuaternion(this.dir, this.bend, this.turn).multiply(this.lowerBind));
    this.end.follow();
  }
}

interface Skeleton {
  joint: (name: string) => Joint;
  spine: Joint;
  head: Joint;
  hands: Record<Side, Joint>;
  arms: Record<Side, Limb>;
}

function createSkeleton(model: THREE.Object3D): Skeleton {
  const joints = new Map<string, Joint>();
  const collect = (bone: THREE.Object3D, parent: Joint | null) => {
    const joint = new Joint(bone, parent);
    joints.set(bone.name, joint);
    for (const child of bone.children) collect(child, joint);
  };
  const hips = model.getObjectByName('hips');
  if (!hips) throw new Error('Rider model has no skeleton');
  collect(hips, null);
  const joint = (name: string): Joint => {
    const found = joints.get(name);
    if (!found) throw new Error(`Rider model has no bone "${name}"`);
    return found;
  };
  const arm = (side: Side, pole: THREE.Vector3) =>
    new Limb(joint(`upperArm${side}`), joint(`foreArm${side}`), joint(`hand${side}`), pole);
  return {
    joint,
    spine: joint('spine'),
    head: joint('head'),
    hands: { L: joint('handL'), R: joint('handR') },
    arms: {
      L: arm('L', new THREE.Vector3(0.3, 0, -1)),
      // The phone arm is already bent, so its elbow points down and back
      R: arm('R', new THREE.Vector3(-0.1, -0.6, -0.8)),
    },
  };
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
/** Model space faces +Z, the scooter faces -Z. */
const FACING = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const mirrorSign = (side: Side) => (side === 'L' ? 1 : -1);

/** Plants the feet on the footboard; the lower body does not move while riding. */
function poseLegs(skeleton: Skeleton, toModel: (point: THREE.Vector3) => THREE.Vector3): void {
  for (const side of SIDES) {
    const sign = mirrorSign(side);
    const foot = skeleton.joint(`foot${side}`);
    const leg = new Limb(skeleton.joint(`thigh${side}`), skeleton.joint(`shin${side}`), foot, new THREE.Vector3(0, 0, 1));
    leg.pose(toModel(new THREE.Vector3(-sign * ANKLE.x, ANKLE.y, ANKLE.z)), new THREE.Vector3(sign * 0.35, 0.5, 1));
    foot.rotate(new THREE.Quaternion());
  }
}

/** Food-delivery rider seated on the scooter; appears as soon as its model has loaded. */
export function createScooterRider(envMap: THREE.Texture | null): ScooterRider {
  const root = new THREE.Group();
  root.name = 'scooter_rider';
  root.scale.setScalar(SCALE);
  root.quaternion.copy(FACING);
  const hipsBind = new THREE.Vector3();
  const toModel = (point: THREE.Vector3) =>
    point.sub(root.position).applyQuaternion(FACING).divideScalar(SCALE);

  let skeleton: Skeleton | null = null;
  let fabric: FabricTint | null = null;
  // Kept so a choice made before the model has loaded is not lost
  let tint: number | null = null;
  const euler = new THREE.Euler();
  const turn = new THREE.Quaternion();
  const barTurn = new THREE.Quaternion();
  const handTurn = new THREE.Quaternion();
  const wrist = new THREE.Vector3();
  const palm = new THREE.Vector3();
  // Fingers hang along -Y in the bind pose with the thumb towards +Z; lay them over the bar
  const overBar: Record<Side, THREE.Quaternion> = { L: new THREE.Quaternion(), R: new THREE.Quaternion() };
  for (const side of SIDES) {
    const inboard = new THREE.Vector3(-mirrorSign(side), 0, 0);
    const wristward = new THREE.Vector3(0, Math.sin(HAND_PITCH), -Math.cos(HAND_PITCH));
    frame.toQuaternion(wristward, inboard, overBar[side]);
  }
  const elbowPoles: Record<Side, THREE.Vector3> = {
    L: new THREE.Vector3(0.6, -1, -0.2),
    R: new THREE.Vector3(-0.6, -1, -0.2),
  };

  const onLoad = (model: THREE.Object3D) => {
    model.traverse((object) => {
      if (!(object instanceof THREE.SkinnedMesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      // Bounds stay at the bind pose, which would cull the seated rider wrongly
      object.frustumCulled = false;
      if (object.material instanceof THREE.MeshStandardMaterial) {
        object.material.envMap = envMap;
        object.material.envMapIntensity = 0.6;
        fabric = applyFabricTint(object.material);
        fabric.set(tint);
      }
    });
    const loaded = createSkeleton(model);
    const hips = loaded.joint('hips');
    hipsBind.copy(hips.bind);
    root.position.copy(SEAT).addScaledVector(hipsBind, -SCALE);
    hips.position.copy(hipsBind);
    hips.rotate(turn.setFromAxisAngle(X_AXIS, PELVIS_LEAN));
    poseLegs(loaded, toModel);
    root.add(model);
    skeleton = loaded;
  };
  new GLTFLoader()
    .loadAsync(MODEL_URL)
    .then((gltf) => onLoad(gltf.scene))
    .catch((error: unknown) => console.error('Rider model failed to load', error));

  return {
    root,
    setTint(color) {
      tint = color;
      fabric?.set(color);
    },
    update(speedNorm, steerAngle, lean, grips, barRotation) {
      if (!skeleton) return;
      // Forward tuck at speed; the upper body leans into the corner while the head stays level
      const { spine, head, hands } = skeleton;
      const pitch = SPINE_LEAN + speedNorm * TUCK_LEAN;
      const roll = -lean * 0.22;
      spine.follow();
      spine.rotate(turn.setFromEuler(euler.set(pitch, 0, roll)));
      head.follow();
      head.rotate(turn.setFromEuler(euler.set(pitch * 0.25, steerAngle * 0.48, roll + lean * 0.32)));

      // Handlebar rotation expressed in model space
      barTurn.copy(FACING).multiply(barRotation).multiply(FACING);
      for (let k = 0; k < SIDES.length; k++) {
        const side = SIDES[k];
        handTurn.copy(barTurn).multiply(overBar[side]);
        palm.copy(PALM);
        palm.x *= mirrorSign(side);
        wrist.copy(grips[k]);
        toModel(wrist).sub(palm.applyQuaternion(handTurn));
        skeleton.arms[side].pose(wrist, elbowPoles[side]);
        hands[side].rotate(handTurn);
      }
    },
  };
}
