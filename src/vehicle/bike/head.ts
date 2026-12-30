import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createEyes, createHeadSurface } from './face';
import { addFaceSideLight } from './faceLight';
import { createHelmet } from './helmet';
import { createFaceBumpTexture, createFaceTexture } from './faceTexture';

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

/**
 * Builds the neck under `neckPivot` (origin inside the collar) and the head on top of it.
 * Returns the skull joint, which turns the head independently of the neck.
 */
export function buildCyclistHead(
  neckPivot: THREE.Group,
  trimMat: THREE.Material,
  skinMat: THREE.MeshStandardMaterial
): THREE.Group {
  // Own copy, so the hands sharing `skinMat` stay out of the side light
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
      bumpMap: createFaceBumpTexture(),
      bumpScale: 0.6,
      roughness: 0.52,
    })
  );
  const face = new THREE.Mesh(createHeadSurface(6, 112), faceMat);
  face.name = 'riderFace';
  face.castShadow = true;
  face.receiveShadow = true;

  const hairMat = new THREE.MeshStandardMaterial({ color: 0x20150f, roughness: 0.8 });
  const hair = new THREE.Mesh(createHeadSurface(4, 72, hairOffset), hairMat);

  const ears = new THREE.Mesh(mergeGeometries([createEar(-1), createEar(1)]), headSkinMat);
  const straps = new THREE.Mesh(createStraps(), trimMat);

  const helmet = createHelmet(trimMat);
  helmet.position.set(0, 0.039, 0.006);
  helmet.rotation.x = -0.05;

  head.add(face, createEyes(faceMat), hair, ears, straps, helmet);
  return headPivot;
}
