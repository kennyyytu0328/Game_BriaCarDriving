import * as THREE from 'three';
import { PHYSICS } from './carPhysics';
import { PartBin } from './loft/patch';
import { addFrontBody } from './scooter/frontBody';
import { createFrontEnd } from './scooter/frontEnd';
import {
  buildMeshes,
  createScooterMaterials,
  SCOOTER_COLORS,
  ScooterMaterialKey,
} from './scooter/materials';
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
const TAIL_LAMP = { IDLE: 0.25, BRAKE_GAIN: 2.3 } as const;

function createPlate(): THREE.Mesh {
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.252, 0.138, 0.004),
    new THREE.MeshStandardMaterial({ map: createPlateTexture(), roughness: 0.42 })
  );
  plate.position.set(0, 0.464, 0.854);
  plate.rotation.x = -0.32;
  plate.castShadow = true;
  return plate;
}

/**
 * Contoured 3D rubber anti-slip floorboard mat (Photos 4 & 5):
 * hugs the flat deck and sweeps smoothly up the front angled foot-wells on either side of the glove box.
 */
function createFloorMat(material: THREE.Material): THREE.Mesh {
  const cols = 18;
  const rows = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= rows; j++) {
    const v = j / rows; // 0 = rear edge of deck, 1 = front foot-well rise
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const sx = u * 2 - 1; // -1..1
      const ax = Math.abs(sx);

      // Front section curls smoothly upward at the outer corners around the centre glove-box pocket
      const frontCurl = THREE.MathUtils.smoothstep(v, 0.66, 1.0);
      const outerWing = THREE.MathUtils.smoothstep(ax, 0.45, 0.72);
      const halfW = THREE.MathUtils.lerp(0.156, 0.162, Math.sin(v * Math.PI));
      const x = sx * halfW;

      // Centre portion stops before the protruding glove box; outer wings sweep up the foot-well
      const zCenter = THREE.MathUtils.lerp(-0.025, -0.268, v);
      const zWing = THREE.MathUtils.lerp(-0.025, -0.348, v);
      const z = THREE.MathUtils.lerp(zCenter, zWing, outerWing * frontCurl);

      const rise = frontCurl * frontCurl * 0.088 * outerWing;
      // Gentle crowned rim + subtle side upturn
      const edgeLip = Math.pow(ax, 6) * 0.006;
      const y = LAYOUT.DECK_Y + 0.0055 + rise + edgeLip;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * stride + i;
      indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * YAMAHA step-through scooter modelled from reference photos: sculpted two-tone metallic nose,
 * continuous satin-silver lower boomerang skirt, crystal multi-reflector lamps, contoured two-up
 * saddle, wing-shaped handlebar cowl, cast 10-inch wheels, CVT drive on the left, cooling fan
 * shroud and contoured heat-shield silencer on the right.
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
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const bin = new PartBin<ScooterMaterialKey>();
  addFrontBody(bin);
  addRearBody(bin);
  addPowertrain(bin);
  leanGroup.add(
    buildMeshes(bin, materials, 'scooter_body'),
    createPlate(),
    createFloorMat(floorMatMaterial)
  );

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
    rider.update(
      THREE.MathUtils.clamp(Math.abs(speed) / PHYSICS.SCOOTER_MAX_SPEED, 0, 1),
      steerAngle,
      smoothedLean,
      grips,
      frontEnd.barRotation(barRotation)
    );
  };
  poseRider(0, 0);

  return {
    root,
    leanGroup,
    frontSteer: frontEnd.steer,
    frontWheel: wheels.front,
    rearWheel: wheels.rear,
    setBrakeIntensity(amount) {
      const clamped = THREE.MathUtils.clamp(amount, 0, 1);
      materials.lampRed.emissiveIntensity = TAIL_LAMP.IDLE + clamped * TAIL_LAMP.BRAKE_GAIN;
      materials.rubyLens.emissiveIntensity = 0.16 + clamped * 0.95;
    },
    setThemeColor(isWhite) {
      materials.paint.color.setHex(isWhite ? SCOOTER_COLORS.WHITE : SCOOTER_COLORS.SILVER);
      materials.paint.metalness = isWhite ? 0.12 : 0.56;
      materials.skirt.color.setHex(
        isWhite ? SCOOTER_COLORS.SKIRT_WHITE_THEME : SCOOTER_COLORS.SKIRT_SILVER
      );
      materials.skirt.metalness = isWhite ? 0.32 : 0.48;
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
