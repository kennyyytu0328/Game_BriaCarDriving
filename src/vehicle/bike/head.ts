import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createHelmet } from './helmet';
import { createFaceTexture, FACE_HALF_SPAN } from './riderKit';
import { bell } from './riderLoft';

/** Head centre relative to the neck pivot. */
const HEAD_CENTRE = new THREE.Vector3(0, 0.108, -0.016);

/**
 * Maps a unit direction onto the young, lean face. p / q are the direction's x / y,
 * so features stay in the flat front layout used by the face texture.
 */
function sculptHead(dir: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const p = Math.abs(dir.x);
  const q = dir.y;
  const front = THREE.MathUtils.smoothstep(-dir.z, 0, 0.45);

  let x = dir.x * 0.079;
  let y = q * 0.1;
  let z = dir.z * (dir.z < 0 ? 0.088 : 0.094);

  // Taper from cheekbone to chin
  const jaw = THREE.MathUtils.clamp((-q - 0.1) / 0.9, 0, 1);
  x *= 1 - 0.3 * Math.pow(jaw, 1.5);

  const nose = THREE.MathUtils.smoothstep(-q, -0.16, 0.3) * (1 - THREE.MathUtils.smoothstep(-q, 0.32, 0.44));
  let push = 0;
  push += bell(p, 0, 0.1) * nose * 0.0125;
  push += bell(p, 0, 0.12) * bell(q, -0.3, 0.09) * 0.004;
  push += bell(p, 0.13, 0.06) * bell(q, -0.33, 0.06) * 0.004;
  push -= bell(p, 0.4, 0.22) * bell(q, 0.0, 0.14) * 0.0035;
  push += bell(p, 0.36, 0.28) * bell(q, 0.24, 0.1) * 0.0025;
  push += bell(p, 0.55, 0.22) * bell(q, -0.24, 0.16) * 0.003;
  push += bell(p, 0, 0.3) * bell(q, -0.57, 0.16) * 0.005;
  push += bell(p, 0, 0.17) * (bell(q, -0.53, 0.035) + bell(q, -0.63, 0.04)) * 0.002;
  push += bell(p, 0, 0.36) * bell(q, -0.86, 0.17) * 0.021;
  z -= push * front;
  y -= bell(p, 0, 0.36) * bell(q, -0.9, 0.16) * 0.004 * front;

  return out.set(x, y, z);
}

/** Head-shaped surface, optionally grown outward by `offset(direction)` metres. */
function createHeadSurface(
  columns: number,
  rows: number,
  offset?: (dir: THREE.Vector3) => number
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, columns, rows);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const dir = new THREE.Vector3();
  const point = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();
    sculptHead(dir, point);
    if (offset) point.addScaledVector(dir, offset(dir));
    pos.setXYZ(i, point.x, point.y, point.z);
    // Flat front projection; the canvas is seen from in front, so its right is the rider's left.
    // The back of the head samples plain skin above the brow instead of a mirrored face.
    const paintY = THREE.MathUtils.lerp(point.y, 0.1, THREE.MathUtils.smoothstep(dir.z, 0, 0.3));
    uv.setXY(i, 0.5 - point.x / (2 * FACE_HALF_SPAN), 0.5 + paintY / (2 * FACE_HALF_SPAN));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Short black hair: above zero where hair grows, below the skin elsewhere. */
function hairOffset(dir: THREE.Vector3): number {
  const { smoothstep } = THREE.MathUtils;
  const forward = -dir.z;
  const nape = smoothstep(dir.y, -0.46, -0.34) * smoothstep(-forward, 0.02, 0.12);
  const sideburn =
    smoothstep(dir.y, -0.2, -0.08) * smoothstep(-forward, -0.36, -0.24) * smoothstep(Math.abs(dir.x), 0.7, 0.8);
  // Ragged fringe showing just under the helmet
  const fringe = smoothstep(dir.y + 0.035 * Math.sin(dir.x * 21), 0.4, 0.46);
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
  return ear.translate(side * 0.081, -0.008, 0.008);
}

/** Rounded base centred on the pivot, so the join stays inside the collar at every head angle. */
function createNeckGeometry(): THREE.BufferGeometry {
  const profile = [
    [0.002, -0.049],
    [0.026, -0.042],
    [0.042, -0.026],
    [0.0485, -0.004],
    [0.048, 0.02],
    [0.046, 0.05],
    [0.05, 0.085],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 24);
}

function createStraps(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const strap = (points: number[][]) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    parts.push(new THREE.TubeGeometry(curve, 16, 0.0028, 6, false));
  };
  for (const side of [-1, 1]) {
    strap([
      [side * 0.086, 0.03, -0.022],
      [side * 0.08, -0.012, -0.018],
      [side * 0.069, -0.046, -0.016],
      [side * 0.053, -0.079, -0.018],
      [side * 0.028, -0.101, -0.026],
      [0, -0.107, -0.034],
    ]);
    strap([
      [side * 0.09, 0.015, 0.036],
      [side * 0.083, -0.024, 0.02],
      [side * 0.069, -0.046, -0.016],
    ]);
  }
  parts.push(new THREE.BoxGeometry(0.018, 0.007, 0.012).translate(0.012, -0.106, -0.033));
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

/** Builds face, hair, ears, neck, straps and helmet under `headPivot` (origin at the neck base). */
export function buildCyclistHead(
  headPivot: THREE.Group,
  trimMat: THREE.Material,
  skinMat: THREE.Material
): void {
  const neck = new THREE.Mesh(createNeckGeometry(), skinMat);
  neck.castShadow = true;
  neck.receiveShadow = true;
  headPivot.add(neck);

  const head = new THREE.Group();
  head.position.copy(HEAD_CENTRE);
  headPivot.add(head);

  const faceMat = new THREE.MeshStandardMaterial({ map: createFaceTexture(), roughness: 0.6 });
  const face = new THREE.Mesh(createHeadSurface(112, 80), faceMat);
  face.name = 'riderFace';
  face.castShadow = true;
  face.receiveShadow = true;

  const hairMat = new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 0.8 });
  const hair = new THREE.Mesh(createHeadSurface(72, 48, hairOffset), hairMat);

  const ears = new THREE.Mesh(mergeGeometries([createEar(-1), createEar(1)]), skinMat);
  const straps = new THREE.Mesh(createStraps(), trimMat);

  const helmet = createHelmet(trimMat);
  helmet.position.set(0, 0.039, 0.006);
  helmet.rotation.x = -0.05;

  head.add(face, hair, ears, straps, helmet);
}
