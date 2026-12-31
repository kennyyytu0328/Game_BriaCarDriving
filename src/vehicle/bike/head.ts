import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ActiveBikePose } from '../bikeModel';
import { createBrows, createEyes, createHeadSurface } from './face';
import { addFaceSideLight } from './faceLight';
import {
  createFaceNormalTexture,
  createFaceRoughnessTexture,
  createFaceTexture,
} from './faceTexture';
import { createHelmet } from './helmet';
import { createCyclingSunglasses } from './sunglasses';

/** Distance from the neck joint in the collar to the joint under the skull. */
const NECK_LENGTH = 0.084;
/** Head centre relative to the skull joint, which sits low and behind the jaw. */
const HEAD_CENTRE = new THREE.Vector3(0, 0.062, -0.024);

/** Short black hair: positive where hair grows, below the skin elsewhere. */
function hairOffset(x: number, y: number, z: number): number {
  const { smoothstep } = THREE.MathUtils;
  const nape = smoothstep(y, -0.046, -0.036) * smoothstep(z, 0.012, 0.022);
  const sideburn =
    smoothstep(y, -0.018, -0.008) * smoothstep(z, -0.03, -0.022) * smoothstep(Math.abs(x), 0.05, 0.06);
  // Ragged fringe showing just under the helmet
  const fringe = smoothstep(y + 0.0035 * Math.sin(x * 260), 0.037, 0.043);
  return THREE.MathUtils.lerp(-0.006, 0.005, Math.max(nape, sideburn, fringe));
}

function createEar(side: -1 | 1): THREE.BufferGeometry {
  const rim = new THREE.TorusGeometry(0.0145, 0.0042, 8, 18, Math.PI * 1.5);
  rim.rotateZ(-Math.PI * 0.35);
  rim.scale(0.78, 1.25, 1);
  const bowl = new THREE.SphereGeometry(0.0135, 12, 10);
  bowl.scale(0.74, 1.2, 0.3);
  const lobe = new THREE.SphereGeometry(0.0062, 8, 8);
  lobe.translate(-0.003, -0.0185, 0);
  const ear = mergeGeometries([rim, bowl, lobe]);
  // Built facing +Z with its open edge toward -X; turn it to face outward, open edge forward
  ear.rotateY(Math.PI / 2);
  if (side < 0) ear.rotateZ(0.12);
  else ear.rotateZ(-0.12);
  return ear.translate(side * 0.078, -0.006, 0.01);
}

/** Both ends are rounded about their joints, so neither join opens up at any head angle. */
function createNeckGeometry(): THREE.BufferGeometry {
  const profile = [
    [0.002, -0.05],
    [0.026, -0.043],
    [0.04, -0.026],
    [0.046, -0.002],
    [0.0465, 0.025],
    [0.0475, 0.05],
    [0.05, NECK_LENGTH],
    [0.04, NECK_LENGTH + 0.024],
    [0.022, NECK_LENGTH + 0.04],
    [0.002, NECK_LENGTH + 0.046],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 28);
}

function createStraps(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const strap = (points: number[][]) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    parts.push(new THREE.TubeGeometry(curve, 16, 0.0028, 6, false));
  };
  for (const side of [-1, 1]) {
    strap([
      [side * 0.084, 0.032, -0.026],
      [side * 0.079, -0.012, -0.018],
      [side * 0.071, -0.046, -0.014],
      [side * 0.052, -0.076, -0.022],
      [side * 0.026, -0.092, -0.034],
      [0, -0.096, -0.04],
    ]);
    strap([
      [side * 0.088, 0.018, 0.038],
      [side * 0.082, -0.022, 0.022],
      [side * 0.071, -0.046, -0.014],
    ]);
  }
  parts.push(new THREE.BoxGeometry(0.018, 0.007, 0.012).translate(0.012, -0.095, -0.039));
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

export interface CyclistHeadRig {
  headPivot: THREE.Group;
  /** Drives natural blinking, eye tracking, micro-saccades and ride-reactive expressions. */
  updateExpression: (
    dt: number,
    speed: number,
    steerYaw: number,
    activePedaling: boolean,
    pose: ActiveBikePose
  ) => void;
}

/**
 * Builds the neck under `neckPivot` (origin inside the collar) and the head on top of it.
 * Returns the skull joint and an expression controller for blinking, gaze and facial morphs.
 */
export function buildCyclistHead(
  neckPivot: THREE.Group,
  trimMat: THREE.Material,
  skinMat: THREE.MeshStandardMaterial
): CyclistHeadRig {
  // Own copy, so the hands sharing `skinMat` stay out of the side light & SSS
  const headSkinMat = addFaceSideLight(skinMat.clone());
  const neck = new THREE.Mesh(createNeckGeometry(), headSkinMat);
  neck.castShadow = true;
  neck.receiveShadow = true;

  const headPivot = new THREE.Group();
  headPivot.position.set(0, NECK_LENGTH, 0);
  neckPivot.add(neck, headPivot);

  const head = new THREE.Group();
  head.position.copy(HEAD_CENTRE);
  headPivot.add(head);

  const faceMat = addFaceSideLight(
    new THREE.MeshStandardMaterial({
      map: createFaceTexture(),
      roughnessMap: createFaceRoughnessTexture(),
      roughness: 1.0, // roughnessMap carries exact zoned skin roughness (0.28..0.82)
      normalMap: createFaceNormalTexture(),
      normalScale: new THREE.Vector2(0.52, 0.52),
    })
  );
  const face = new THREE.Mesh(createHeadSurface(5, 112, undefined, true), faceMat);
  face.name = 'riderFace';
  face.castShadow = true;
  face.receiveShadow = true;
  face.morphTargetDictionary = { effort: 0, squint: 1, smile: 2 };
  face.morphTargetInfluences = [0, 0, 0];

  const eyes = createEyes(faceMat);
  const brows = createBrows();

  const hairMat = new THREE.MeshStandardMaterial({ color: 0x20150f, roughness: 0.82 });
  const hair = new THREE.Mesh(createHeadSurface(4, 72, hairOffset), hairMat);

  const ears = new THREE.Mesh(mergeGeometries([createEar(-1), createEar(1)]), headSkinMat);
  const straps = new THREE.Mesh(createStraps(), trimMat);

  const helmet = createHelmet(trimMat);
  helmet.position.set(0, 0.039, 0.006);
  helmet.rotation.x = -0.05;

  const sunglasses = createCyclingSunglasses();

  head.add(face, eyes.group, brows.group, hair, ears, straps, helmet, sunglasses);

  // --- Lifelike facial animation state (zero allocations in frame loop) ---
  let blinkCooldown = 2.4;
  let blinkProgress = -1; // -1 = open, 0..1 = active blink cycle
  let doubleBlinkQueued = false;

  let saccadeTimer = 1.4;
  let saccadeTargetYaw = 0;
  let saccadeTargetPitch = 0;
  let eyeYaw = 0;
  let eyePitch = 0.08;

  let effortWeight = 0;
  let squintWeight = 0;
  let smileWeight = 0.22; // subtle relaxed confidence at idle / showroom
  let breathPhase = 0;

  const exprMeshes = [face, ...brows.meshes];

  function updateExpression(
    dt: number,
    speed: number,
    steerYaw: number,
    activePedaling: boolean,
    pose: ActiveBikePose
  ): void {
    const safeDt = Math.min(dt, 0.1);
    const speedNorm = THREE.MathUtils.clamp(speed / 26, 0, 1);

    // 1. Natural blinking (quick close, slightly slower reopen, occasional double-blink)
    let blinkWeight = 0;
    if (blinkProgress >= 0) {
      blinkProgress += safeDt / 0.165;
      if (blinkProgress >= 1) {
        blinkProgress = -1;
        if (doubleBlinkQueued) {
          doubleBlinkQueued = false;
          blinkCooldown = 0.14;
        } else {
          // Slightly more frequent blinks at higher wind speed
          blinkCooldown = 2.4 + Math.random() * 3.1 - speedNorm * 0.7;
        }
      } else {
        // Asymmetric human blink curve: crisp shut (0..0.38), smooth reopen (0.38..1)
        const u = blinkProgress < 0.38 ? blinkProgress / 0.38 : 1 - (blinkProgress - 0.38) / 0.62;
        blinkWeight = u * u * (3 - 2 * u);
      }
    } else {
      blinkCooldown -= safeDt;
      if (blinkCooldown <= 0) {
        blinkProgress = 0;
        doubleBlinkQueued = Math.random() < 0.16;
      }
    }

    // 2. Micro-saccades + proactive corner look-ahead (eyes lead the head into the apex)
    saccadeTimer -= safeDt;
    if (saccadeTimer <= 0) {
      const calm = 1 - speedNorm * 0.65;
      saccadeTimer = 0.9 + Math.random() * 2.2;
      saccadeTargetYaw = (Math.random() - 0.5) * 0.14 * calm;
      saccadeTargetPitch = (Math.random() - 0.5) * 0.06 * calm;
    }
    const targetEyeYaw = THREE.MathUtils.clamp(steerYaw * 0.55 + saccadeTargetYaw, -0.28, 0.28);
    const aeroHeadLift = pose === 'tuck' || pose === 'forearm' || pose === 'superman' ? 0.05 : 0;
    const targetEyePitch = THREE.MathUtils.clamp(
      0.08 + aeroHeadLift + saccadeTargetPitch,
      -0.06,
      0.2
    );
    const eyeLerp = 1 - Math.exp(-16 * safeDt);
    eyeYaw += (targetEyeYaw - eyeYaw) * eyeLerp;
    eyePitch += (targetEyePitch - eyePitch) * eyeLerp;

    for (let i = 0; i < eyes.eyeballs.length; i++) {
      const ball = eyes.eyeballs[i];
      // Tiny convergence inward when looking straight ahead
      const converge = i === 0 ? -0.018 : 0.018;
      ball.rotation.y = eyeYaw + converge;
      ball.rotation.x = eyePitch;
    }

    // 3. Ride-reactive facial expressions (effort, wind squint, subtle confident flow smile)
    const isAero =
      pose === 'tuck' || pose === 'forearm' || pose === 'supertuck' || pose === 'superman';
    const isStanding = pose === 'standing';
    breathPhase += safeDt * (activePedaling ? 4.8 + speedNorm * 2.6 : 1.7);
    const breathPulse = (Math.sin(breathPhase) * 0.5 + 0.5) * (activePedaling ? 0.22 : 0.06);

    const targetEffort = THREE.MathUtils.clamp(
      (isStanding ? 0.72 : activePedaling ? 0.24 + speedNorm * 0.34 : 0.04) + breathPulse,
      0,
      1
    );
    const targetSquint = THREE.MathUtils.clamp(
      (isAero ? 0.55 : 0) + speedNorm * 0.42 + Math.abs(steerYaw) * 0.18,
      0,
      0.92
    );
    const targetSmile = THREE.MathUtils.clamp(
      speed < 1.0
        ? 0.28 + Math.sin(breathPhase * 0.45) * 0.08
        : Math.max(0, 0.32 - targetEffort * 0.38) + Math.min(0.18, Math.abs(steerYaw) * 0.25),
      0,
      0.48
    );

    const exprLerp = 1 - Math.exp(-5.5 * safeDt);
    effortWeight += (targetEffort - effortWeight) * exprLerp;
    squintWeight += (targetSquint - squintWeight) * exprLerp;
    smileWeight += (targetSmile - smileWeight) * exprLerp;

    // Apply expression morphs to face skin & 3D eyebrows
    for (let i = 0; i < exprMeshes.length; i++) {
      const inf = exprMeshes[i].morphTargetInfluences!;
      inf[0] = effortWeight;
      inf[1] = squintWeight;
      inf[2] = smileWeight;
    }

    // Apply blink & wind-squint morphs to eyelids & eyelashes
    for (let i = 0; i < eyes.lidMeshes.length; i++) {
      const inf = eyes.lidMeshes[i].morphTargetInfluences!;
      inf[0] = blinkWeight;
      inf[1] = squintWeight;
    }
  }

  return { headPivot, updateExpression };
}
