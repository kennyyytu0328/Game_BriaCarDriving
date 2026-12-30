import * as THREE from 'three';
import { FACE_HALF_SPAN, featureDepth } from './faceRelief';
import { bell, loftRings, resampleRows } from './riderLoft';

/** Sculpting is done in millimetres from the head centre: x outward, y up, depth forward. */
const MM = 0.001;

/** Skull and face without small features. Rows: y, half width, depth to the front, depth to the back. */
const SKULL_ROWS = [
  [100, 1, 1, 1],
  [99, 17, 19, 22],
  [94, 36, 42, 46],
  [82, 54, 63, 68],
  [62, 67, 78, 87],
  [40, 73, 86, 97],
  [18, 75, 88, 98],
  [3, 75, 86, 95],
  [-12, 74, 85, 89],
  [-30, 71.5, 85, 81],
  [-48, 69, 85, 73],
  [-64, 65, 84, 66],
  [-78, 57, 82, 58],
  [-89, 45, 76, 50],
  [-97, 27, 62, 38],
  [-101, 0, 42, 14],
];

/**
 * Head surface at the given detail. `offset(x, y, z)` (metres in, metres out) grows it outward,
 * which is how the hair is made.
 */
export function createHeadSurface(
  rowSteps: number,
  segments: number,
  offset?: (x: number, y: number, z: number) => number
): THREE.BufferGeometry {
  const rings = resampleRows(SKULL_ROWS, rowSteps).map(([y, rx, front, back]) => ({
    y,
    rx: Math.max(0, rx),
    front: Math.max(0.5, front),
    back: Math.max(0.5, back),
    v: 0,
  }));
  const frontBias = 0.5;
  const geo = loftRings(rings, segments, frontBias, (point) => {
    const { y } = point;
    const ax = Math.abs(point.x);
    const facing = THREE.MathUtils.smoothstep(-point.z, 8, 45);
    point.x *= 1 + bell(y, -12, 14) * facing * 0.035; // cheekbone width
    point.z -= featureDepth(ax, y) * facing;
    // The jaw rises from the chin back to the ear
    if (y < -45) {
      const forward = THREE.MathUtils.smoothstep(-point.z, 2, 70);
      point.y = -45 + (y + 45) * THREE.MathUtils.lerp(0.22, 1, forward);
    }
    point.multiplyScalar(MM);
    if (offset) {
      const length = point.length();
      point.multiplyScalar((length + offset(point.x, point.y, point.z)) / length);
    }
  });
  projectFaceUvs(geo);
  return geo;
}

/** Radius of the cylinder the face textures wrap around. */
const WRAP_RADIUS = 0.082;

/**
 * Cylindrical wrap, so stubble and pores do not smear along the sides of the head.
 * The canvas is seen from in front, so its right is the rider's left.
 */
function projectFaceUvs(geo: THREE.BufferGeometry, origin = new THREE.Vector3()): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const edge = FACE_HALF_SPAN * 0.98;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + origin.x;
    const y = pos.getY(i) + origin.y;
    const z = pos.getZ(i) + origin.z;
    let across = Math.abs(Math.atan2(x, -z)) * WRAP_RADIUS;
    if (across > edge) across = 2 * edge - across; // fold back past the ear, staying continuous
    // The back of the head samples plain skin above the brow instead of a mirrored face
    const paintY = THREE.MathUtils.lerp(y, 0.1, THREE.MathUtils.smoothstep(z, 0, 0.03));
    uv.setXY(i, 0.5 - (Math.sign(x) * across) / (2 * FACE_HALF_SPAN), 0.5 + paintY / (2 * FACE_HALF_SPAN));
  }
}

const EYE_RADIUS = 14.5;
const LID_RADIUS = 15.3;
const EYE_CENTRE = { x: 32, y: 1, z: -57.5 };

/** Lid opening in millimetres around the eye centre; `a` = 0 is the outer corner, PI/2 the top. */
function lidOpening(a: number): [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const height = s > 0 ? 3.9 : 3.3;
  return [c * 13, Math.sign(s) * Math.pow(Math.abs(s), 1.25) * height + c * 1.2];
}

function onLid(x: number, y: number, radius: number): THREE.Vector3 {
  const flat = Math.min(Math.hypot(x, y), radius * 0.995);
  const k = flat / Math.max(1e-6, Math.hypot(x, y));
  return new THREE.Vector3(x * k, y * k, -Math.sqrt(radius * radius - flat * flat));
}

/** Eyelid skin: a spherical patch with an almond opening whose outer edge sinks into the socket. */
function createLidGeometry(side: -1 | 1): THREE.BufferGeometry {
  const around = 40;
  const across = 6;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let r = 0; r <= across; r++) {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const [ix, iy] = lidOpening(a);
      const t = r / across;
      const x = THREE.MathUtils.lerp(ix, Math.cos(a) * 17.5, t);
      const y = THREE.MathUtils.lerp(iy, Math.sin(a) * 15.2, t);
      const p = onLid(x, y, LID_RADIUS);
      positions.push(p.x * side * MM, p.y * MM, p.z * MM);
    }
  }
  const stride = around + 1;
  for (let r = 0; r < across; r++) {
    for (let i = 0; i < around; i++) {
      const a = r * stride + i;
      // Mirroring flips the winding
      if (side > 0) indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
      else indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  projectFaceUvs(geo, new THREE.Vector3(side * EYE_CENTRE.x, EYE_CENTRE.y, EYE_CENTRE.z).multiplyScalar(MM));
  return geo;
}

function createLashGeometry(side: -1 | 1): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const [x, y] = lidOpening(-0.12 + (i / 14) * (Math.PI + 0.05));
    points.push(onLid(x, y, LID_RADIUS + 0.2).multiplyScalar(MM).multiply(new THREE.Vector3(side, 1, 1)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.0014, 5, false);
}

function createEyeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f1ece6';
  ctx.fillRect(0, 0, 512, 256);
  const disc = (radius: number, fill: string | CanvasGradient, dx = 0, dy = 0) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(256 + dx, 128 + dy, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  const iris = ctx.createRadialGradient(256, 128, 8, 256, 128, 43);
  iris.addColorStop(0, '#5d3a22');
  iris.addColorStop(0.7, '#3d2415');
  iris.addColorStop(1, '#170d08');
  disc(43, iris);
  disc(19, '#070504');
  disc(7, '#ffffff', 13, -12);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Eyeballs, lids and lashes set into the sockets. */
export function createEyes(faceMat: THREE.Material): THREE.Group {
  const eyes = new THREE.Group();
  const eyeMat = new THREE.MeshStandardMaterial({ map: createEyeTexture(), roughness: 0.18 });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x130c0a, roughness: 0.9 });
  const ball = new THREE.SphereGeometry(EYE_RADIUS * MM, 28, 20);
  ball.rotateY(Math.PI / 2); // texture centre faces -Z
  ball.rotateX(0.1); // eyes stay on the road while the head tips down
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Group();
    eye.position.set(side * EYE_CENTRE.x, EYE_CENTRE.y, EYE_CENTRE.z).multiplyScalar(MM);
    const lid = new THREE.Mesh(createLidGeometry(side), faceMat);
    lid.receiveShadow = true;
    eye.add(new THREE.Mesh(ball, eyeMat), lid, new THREE.Mesh(createLashGeometry(side), lashMat));
    eyes.add(eye);
  }
  return eyes;
}
