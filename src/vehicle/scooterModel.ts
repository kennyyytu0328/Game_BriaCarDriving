import * as THREE from 'three';
import { PHYSICS } from './carPhysics';
import { PartBin } from './loft/patch';
import { addFrontBody } from './scooter/frontBody';
import { createFrontEnd } from './scooter/frontEnd';
import { buildMeshes, createScooterMaterials, SCOOTER_COLORS, ScooterMaterialKey } from './scooter/materials';
import { addPowertrain } from './scooter/powertrain';
import { addRearBody } from './scooter/rearBody';
import { createScooterRider } from './scooter/rider';
import { LAYOUT } from './scooter/shape';
import { createMatTexture, createPlateTexture } from './scooter/textures';
import { createWheels } from './scooter/wheels';

export interface ScooterRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  frontSteer: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  setBrakeIntensity: (amount: number) => void;
  setThemeColor: (isWhite: boolean) => void;
  /** Jacket and delivery box colour of the rider; null keeps the model's own. */
  setRiderTint: (color: number | null) => void;
  updateAnimation: (
    dt: number,
    speed: number,
    steerAngle: number,
    leanAngle: number
  ) => void;
}

/** Contact point of the rear tyre, used for smoke and skid marks. */
export const SCOOTER_REAR_Z = LAYOUT.REAR_Z;

const STEER_RATIO = 0.72;
const TAIL_LAMP = { IDLE: 0.18, BRAKE_GAIN: 2.2 } as const;

function createPlate(): THREE.Mesh {
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.255, 0.14, 0.004),
    new THREE.MeshStandardMaterial({ map: createPlateTexture(), roughness: 0.45 })
  );
  plate.position.set(0, 0.452, 0.823);
  plate.rotation.x = -0.24;
  plate.castShadow = true;
  return plate;
}

function createFloorMat(material: THREE.Material): THREE.Group {
  const mat = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.006, 0.25), material);
  deck.position.set(0, LAYOUT.DECK_Y + 0.004, -0.144);
  deck.receiveShadow = true;
  mat.add(deck);
  // Turned-up ends on both sides of the storage bucket
  for (const side of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.006), material);
    flap.position.set(side * 0.137, LAYOUT.DECK_Y + 0.045, -0.316);
    flap.rotation.x = -0.65;
    mat.add(flap);
  }
  return mat;
}

/**
 * YAMAHA step-through scooter modelled from reference photos: painted nose and tail over a grey
 * lower boomerang, wing-shaped handlebar cowl, cast 10-inch wheels, exposed belt drive on the
 * left and an upswept silencer on the right.
 */
export function createSportScooterRig(): ScooterRig {
  const root = new THREE.Group();
  root.name = 'YamahaScooter';
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const materials = createScooterMaterials();
  const floorMatMaterial = new THREE.MeshStandardMaterial({
    color: SCOOTER_COLORS.MAT_RED,
    map: createMatTexture(),
    roughness: 0.7,
  });

  const bin = new PartBin<ScooterMaterialKey>();
  addFrontBody(bin);
  addRearBody(bin);
  addPowertrain(bin);
  leanGroup.add(buildMeshes(bin, materials, 'scooter_body'), createPlate(), createFloorMat(floorMatMaterial));

  const wheels = createWheels(materials);
  const frontEnd = createFrontEnd(materials);
  frontEnd.wheelMount.add(wheels.front);
  wheels.rear.position.set(0, LAYOUT.WHEEL_RADIUS, LAYOUT.REAR_Z);
  leanGroup.add(frontEnd.mount, wheels.rear);

  const rider = createScooterRider(materials.paint.envMap);
  leanGroup.add(rider.root);
  const grips = [new THREE.Vector3(), new THREE.Vector3()];

  const barRotation = new THREE.Quaternion();

  let smoothedLean = 0;
  const poseRider = (speed: number, steerAngle: number) => {
    frontEnd.gripPosition(-1, grips[0]);
    frontEnd.gripPosition(1, grips[1]);
    rider.update(THREE.MathUtils.clamp(Math.abs(speed) / PHYSICS.SCOOTER_MAX_SPEED, 0, 1), steerAngle, smoothedLean, grips, frontEnd.barRotation(barRotation));
  };
  poseRider(0, 0);

  return {
    root,
    leanGroup,
    frontSteer: frontEnd.steer,
    frontWheel: wheels.front,
    rearWheel: wheels.rear,
    setBrakeIntensity(amount) {
      materials.lampRed.emissiveIntensity =
        TAIL_LAMP.IDLE + THREE.MathUtils.clamp(amount, 0, 1) * TAIL_LAMP.BRAKE_GAIN;
    },
    setThemeColor(isWhite) {
      materials.paint.color.setHex(isWhite ? SCOOTER_COLORS.WHITE : SCOOTER_COLORS.SILVER);
      materials.paint.metalness = isWhite ? 0.05 : 0.45;
      floorMatMaterial.color.setHex(isWhite ? SCOOTER_COLORS.MAT_GREY : SCOOTER_COLORS.MAT_RED);
    },
    setRiderTint: rider.setTint,
    updateAnimation(dt, speed, steerAngle, leanAngle) {
      smoothedLean += (leanAngle - smoothedLean) * Math.min(1, dt * 11);
      leanGroup.rotation.z = smoothedLean;
      frontEnd.steer.rotation.y = steerAngle * STEER_RATIO;
      poseRider(speed, steerAngle);

      const spinDelta = (speed / LAYOUT.WHEEL_RADIUS) * dt;
      wheels.front.rotation.x -= spinDelta;
      wheels.rear.rotation.x -= spinDelta;
    },
  };
}
