import * as THREE from 'three';
import { fromGeometry, gridPatch, PartBin, Patch, split } from './patch';
import { cabinEndPoint, noseZ, roofY, smooth, tailZ } from './shape';
import { BriaMaterialKey } from './materials';

type Bin = PartBin<BriaMaterialKey>;
type Point = [number, number];

const spow = (value: number, e: number) => Math.sign(value) * Math.abs(value) ** e;

/** Super-ellipsoid: `e` = 1 is an ellipsoid, towards 0 becomes a rounded box. */
function blob(center: [number, number, number], radius: [number, number, number], e: number, seg = 18): Patch {
  return gridPatch(
    seg * 2 + 1,
    seg + 1,
    (i, j) => {
      const w = (i / seg) * Math.PI;
      const n = (j / seg - 0.5) * Math.PI;
      return [
        center[0] + radius[0] * spow(Math.cos(n), e) * spow(Math.cos(w), e),
        center[1] + radius[1] * spow(Math.sin(n), e),
        center[2] + radius[2] * spow(Math.cos(n), e) * spow(Math.sin(w), e),
        0,
        0,
      ];
    },
    center,
    false
  );
}

function box(size: [number, number, number], position: [number, number, number], rotX = 0): Patch {
  const m = new THREE.Matrix4().makeRotationX(rotX).setPosition(...position);
  return fromGeometry(new THREE.BoxGeometry(...size), m);
}

/** Round bar between two points. */
function rod(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1 = r0): Patch {
  const dir = to.clone().sub(from);
  const m = new THREE.Matrix4()
    .makeRotationFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
    )
    .setPosition(from.clone().add(to).multiplyScalar(0.5));
  return fromGeometry(new THREE.CylinderGeometry(r1, r0, dir.length(), 8), m);
}

// --- Modelled lettering ------------------------------------------------------

/** Letter strokes in a unit box (x: 0..1, y: 0..1). */
const GLYPHS: Record<string, Point[][]> = {
  F: [[[1, 1], [0, 1], [0, 0]], [[0, 0.5], [0.85, 0.5]]],
  O: [[[0.12, 0], [0, 0.18], [0, 0.82], [0.12, 1], [0.88, 1], [1, 0.82], [1, 0.18], [0.88, 0], [0.12, 0]]],
  X: [[[0, 0], [1, 1]], [[0, 1], [1, 0]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  R: [[[0, 0], [0, 1], [0.9, 1], [1, 0.88], [1, 0.52], [0.9, 0.4], [0, 0.4]], [[0.55, 0.4], [1, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  B: [[[0, 0], [0, 1], [0.86, 1], [0.95, 0.88], [0.95, 0.64], [0.86, 0.52], [0, 0.52]], [[0.86, 0.52], [1, 0.4], [1, 0.12], [0.9, 0], [0, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.85, 0.52]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.52], [1, 0.52]]],
  2: [[[0, 0.82], [0.2, 1], [0.8, 1], [1, 0.82], [1, 0.62], [0, 0.1], [0, 0], [1, 0]]],
  3: [[[0, 0.85], [0.2, 1], [0.8, 1], [1, 0.85], [1, 0.65], [0.8, 0.52], [0.35, 0.52]], [[0.8, 0.52], [1, 0.38], [1, 0.15], [0.8, 0], [0.2, 0], [0, 0.15]]],
  5: [[[1, 1], [0, 1], [0, 0.55], [0.75, 0.6], [1, 0.45], [1, 0.15], [0.8, 0], [0.2, 0], [0, 0.15]]],
  9: [[[1, 0.55], [0.2, 0.42], [0, 0.55], [0, 0.85], [0.2, 1], [0.8, 1], [1, 0.85], [1, 0.15], [0.8, 0], [0.1, 0]]],
  '-': [[[0.2, 0.5], [0.8, 0.5]]],
};

const PLATE_NUMBER = 'EBH-9253';

interface TextStyle {
  height: number;
  width: number;
  spacing: number;
  stroke: number;
  depth: number;
}

function glyphPatches(letter: string, style: TextStyle): Patch[] {
  const out: Patch[] = [];
  for (const line of GLYPHS[letter]) {
    for (let i = 0; i < line.length - 1; i++) {
      const x0 = (line[i][0] - 0.5) * style.width;
      const y0 = (line[i][1] - 0.5) * style.height;
      const x1 = (line[i + 1][0] - 0.5) * style.width;
      const y1 = (line[i + 1][1] - 0.5) * style.height;
      const m = new THREE.Matrix4()
        .makeRotationZ(Math.atan2(y1 - y0, x1 - x0))
        .setPosition((x0 + x1) / 2, (y0 + y1) / 2, 0);
      const length = Math.hypot(x1 - x0, y1 - y0) + style.stroke;
      out.push(fromGeometry(new THREE.BoxGeometry(length, style.stroke, style.depth), m));
    }
  }
  return out;
}

function transform(p: Patch, m: THREE.Matrix4): Patch {
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(m);
  const v = new THREE.Vector3();
  const out: Patch = { pos: [], nrm: [], uv: p.uv, idx: p.idx };
  for (let i = 0; i < p.pos.length; i += 3) {
    v.fromArray(p.pos, i).applyMatrix4(m);
    out.pos.push(v.x, v.y, v.z);
    v.fromArray(p.nrm, i).applyMatrix3(normalMatrix).normalize();
    out.nrm.push(v.x, v.y, v.z);
  }
  return out;
}

/** Local frame sitting on the nose / tail skin, +Z pointing out of the car. */
function skinFrame(x: number, y: number, rear: boolean, lift: number): THREE.Matrix4 {
  const surface = rear ? tailZ : noseZ;
  const e = 0.004;
  const dx = (surface(x + e, y) - surface(x - e, y)) / (2 * e);
  const dy = (surface(x, y + e) - surface(x, y - e)) / (2 * e);
  const n = new THREE.Vector3(-dx, -dy, 1).multiplyScalar(rear ? 1 : -1).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const up = n.clone().cross(right);
  return new THREE.Matrix4()
    .makeBasis(right, up, n)
    .setPosition(new THREE.Vector3(x, y, surface(x, y)).addScaledVector(n, lift));
}

/** Lays individually modelled letters onto the curved nose / tail skin. */
function addText(bin: Bin, key: BriaMaterialKey, text: string, y: number, rear: boolean, lift: number, style: TextStyle): void {
  [...text].forEach((letter, i) => {
    const offset = (i - (text.length - 1) / 2) * style.spacing * (rear ? 1 : -1);
    const frame = skinFrame(offset, y, rear, lift);
    bin.add(key, ...glyphPatches(letter, style).map((p) => transform(p, frame)));
  });
}

/** Foxtron pixel-chevron emblem in a raised gloss module. */
function addEmblem(bin: Bin, y: number, height: number, rear: boolean): void {
  const frame = skinFrame(0, y, rear, 0.002);
  bin.add('gloss', transform(box([0.125, height, 0.016], [0, 0, 0]), frame));

  const dots: Point[] = [];
  for (let a = 0; a <= 6; a++) dots.push([a, 0]);
  for (let a = 1; a <= 6; a++) dots.push([a, 1]);
  for (let b = 1; b <= 7; b++) dots.push([0, b]);
  for (let b = 2; b <= 7; b++) dots.push([1, b]);
  dots.push([2, 3], [3, 3], [4, 3], [2, 4], [3, 4]);

  const step = height * 0.082;
  const size = step * 0.62;
  const angle = (49 * Math.PI) / 180;
  for (const [a, b] of dots) {
    const m = new THREE.Matrix4()
      .makeRotationZ(Math.PI / 4)
      .setPosition(
        ((a + b) * Math.cos(angle) - 2.95) * step,
        ((a - b) * Math.sin(angle) + 0.35) * step,
        0.009
      );
    bin.add('badge', transform(fromGeometry(new THREE.BoxGeometry(size, size, 0.004), m), frame));
  }
}

/** White registration plate with raised black characters. */
function addPlate(bin: Bin, y: number, rear: boolean, lift: number): void {
  const frame = skinFrame(0, y, rear, lift);
  bin.add('gap', transform(box([0.412, 0.17, 0.012], [0, 0, 0]), frame));
  bin.add('plate', transform(box([0.4, 0.158, 0.016], [0, 0, 0]), frame));
  const style: TextStyle = { height: 0.088, width: 0.03, spacing: 0.0465, stroke: 0.0105, depth: 0.004 };
  [...PLATE_NUMBER].forEach((letter, i) => {
    const offset = new THREE.Matrix4().setPosition((i - (PLATE_NUMBER.length - 1) / 2) * style.spacing, -0.008, 0.009);
    const m = frame.clone().multiply(offset);
    bin.add('gap', ...glyphPatches(letter, style).map((p) => transform(p, m)));
  });
}

// --- Exterior equipment ------------------------------------------------------

function addMirrors(bin: Bin): void {
  const housing = blob([1.035, 1.075, -0.63], [0.115, 0.074, 0.105], 0.72, 14);
  // Taper towards the tip and sweep the shell back, then slice off the glass face
  for (let i = 0; i < housing.pos.length; i += 3) {
    const outward = (housing.pos[i] - 0.92) / 0.23;
    housing.pos[i + 1] = 1.075 + (housing.pos[i + 1] - 1.075) * (1 - 0.38 * outward * outward);
    housing.pos[i + 2] += outward * 0.035;
  }
  const front = split(housing, (_x, _y, z) => z + 0.6).inside;
  const cap = split(front, (_x, y) => 1.045 - y);
  bin.addPair('paint', cap.inside);
  bin.addPair('gloss', cap.outside);

  const face = blob([1.035, 1.075, -0.602], [0.112, 0.068, 0.006], 0.72, 8);
  for (let i = 0; i < face.pos.length; i += 3) {
    const outward = (face.pos[i] - 0.92) / 0.23;
    face.pos[i + 1] = 1.075 + (face.pos[i + 1] - 1.075) * (1 - 0.38 * outward * outward);
  }
  bin.addPair('gloss', face);
  bin.addPair('gloss', blob([0.89, 1.022, -0.64], [0.1, 0.02, 0.045], 0.6, 6));
}

/** Gloss-black roof spoiler overhanging the hatch, with the high-mount brake light. */
function addSpoiler(bin: Bin): void {
  const halfWidth = 0.592;
  const cols = 21;
  const rows = 9;
  const trailZ = (x: number) => 1.95 - 0.07 * (x / halfWidth) ** 4;
  const topPoint = (x: number, t: number): [number, number] => {
    const z = 1.62 + (trailZ(x) - 1.62) * t;
    // Follow the rounded roof edge, then flatten off past the hatch
    const roof = roofY(x, Math.min(z, 1.74)) - 0.05 * (x / 0.632) ** 4;
    const sink = 0.02 * (1 - smooth(0, 0.45, t));
    return [roof + 0.005 - sink - 0.06 * Math.max(0, z - 1.74) - 0.02 * t * (x / halfWidth) ** 4, z];
  };
  /** The tips tuck in towards the hatch, following the aero fins below. */
  const tuck = (x: number, t: number) => x * (1 - 0.09 * t);
  const at = (i: number) => halfWidth * Math.sin(((i / (cols - 1)) * Math.PI) / 2);
  const inner: [number, number, number] = [0, 1.42, 1.78];

  bin.addPair('gloss', gridPatch(cols, rows, (i, j) => {
    const x = at(i);
    const t = Math.min(1, j / (rows - 2));
    const [y, z] = topPoint(x, t);
    return j === rows - 1 ? [tuck(x, t), y - 0.012, z + 0.004, 0, 0] : [tuck(x, t), y, z, 0, 0];
  }, [0, 1.3, 1.7]));

  bin.addPair('gloss', gridPatch(cols, rows, (i, j) => {
    const x = at(i);
    const t = 1 - j / (rows - 1);
    const [y, z] = topPoint(x, t);
    return [tuck(x, t), y - 0.045 * t, z, 0, 0];
  }, [0, 1.6, 1.78]));

  // End plate closing the outer edge
  bin.addPair('gloss', gridPatch(rows, 2, (i, j) => {
    const t = i / (rows - 1);
    const [y, z] = topPoint(halfWidth, t);
    const drop = 0.045 * t;
    return [tuck(halfWidth, t), y - j * drop, z, 0, 0];
  }, inner));

  const [lampY, lampZ] = topPoint(0, 1);
  bin.add('stopLamp', box([0.34, 0.013, 0.012], [0, lampY - 0.024, lampZ + 0.001]));
}

function addWipers(bin: Bin): void {
  const onGlass = (x: number, h: number, rear: boolean, lift: number) => {
    const [px, py, pz] = cabinEndPoint(x, h, rear);
    return new THREE.Vector3(px, py + lift, pz + (rear ? lift : -lift));
  };
  // Rear: pivot at the glass base, blade lying to the right
  bin.add('gloss', rod(onGlass(0.02, 0.1, true, 0.0), onGlass(0.02, 0.1, true, 0.024), 0.024, 0.018));
  bin.add('gloss', rod(onGlass(0.02, 0.1, true, 0.018), onGlass(0.2, 0.125, true, 0.018), 0.011, 0.007));
  bin.add('gloss', rod(onGlass(0.08, 0.1, true, 0.01), onGlass(0.38, 0.115, true, 0.01), 0.006));
  // Front: two parked blades along the cowl
  for (const [x0, x1] of [[-0.5, 0.06], [0.08, 0.6]]) {
    const mid = (x0 + x1) / 2;
    bin.add('gloss', rod(onGlass(x0, 0.045, false, 0.012), onGlass(mid, 0.06, false, 0.012), 0.006));
    bin.add('gloss', rod(onGlass(mid, 0.06, false, 0.012), onGlass(x1, 0.055, false, 0.012), 0.006));
    bin.add('gloss', rod(onGlass(x1 - 0.12, 0.02, false, 0.018), onGlass(mid, 0.06, false, 0.02), 0.009));
  }
}

function addUnderbody(bin: Bin): void {
  bin.add('gap', box([1.16, 0.05, 3.9], [0, 0.25, 0]), box([1.76, 0.05, 1.9], [0, 0.245, 0]));
  // Rear diffuser strakes
  for (const x of [0.16, 0.4]) {
    bin.addPair('clad', box([0.014, 0.05, 0.2], [x, 0.225, tailZ(x, 0.26) - 0.1], -0.25));
  }
  // Rear camera above the emblem
  bin.add('gloss', transform(box([0.03, 0.012, 0.014], [0, 0, 0]), skinFrame(0, 1.01, true, 0)));
}

/** Simple cabin furniture, enough to read as a real interior through tinted glass. */
function addInterior(bin: Bin): void {
  const seat = (x: number, z: number, width: number) => {
    const back = blob([0, 0, 0], [width, 0.31, 0.075], 0.5, 7);
    bin.add('interior', transform(back, new THREE.Matrix4().makeRotationX(0.24).setPosition(x, 0.86, z + 0.27)));
    bin.add('interior', blob([x, 0.56, z], [width, 0.085, 0.26], 0.5, 6));
    bin.add('interior', blob([x, 1.2, z + 0.37], [0.125, 0.075, 0.05], 0.6, 6));
  };
  for (const side of [-1, 1]) {
    seat(side * 0.38, -0.1, 0.24);
    seat(side * 0.36, 0.82, 0.3);
  }
  bin.add('interior', blob([0, 0.9, -0.82], [0.72, 0.1, 0.26], 0.55, 8));
  bin.add('interior', box([0.36, 0.2, 0.02], [0, 1.02, -0.6], -0.2));
  const wheel = new THREE.TorusGeometry(0.17, 0.016, 8, 24);
  bin.add('interior', fromGeometry(wheel, new THREE.Matrix4().makeRotationX(-0.4).setPosition(-0.38, 0.99, -0.5)));
}

export function buildDetails(bin: Bin): void {
  addMirrors(bin);
  addSpoiler(bin);
  addWipers(bin);
  addUnderbody(bin);
  addInterior(bin);

  addEmblem(bin, 0.916, 0.086, true);
  addEmblem(bin, 0.776, 0.066, false);
  const wordmark: TextStyle = { height: 0.036, width: 0.05, spacing: 0.094, stroke: 0.0075, depth: 0.007 };
  addText(bin, 'lettering', 'FOXTRON', 0.78, true, 0.002, { ...wordmark, height: 0.03, width: 0.046, spacing: 0.089, stroke: 0.0065 });
  addText(bin, 'lettering', 'FOXTRON', 0.622, false, 0.002, { ...wordmark, height: 0.032, spacing: 0.088 });
  bin.add('lettering', transform(box([0.11, 0.01, 0.005], [0, 0, 0]), skinFrame(0.45, 0.672, true, 0.002)));
  addPlate(bin, 0.438, true, 0.002);
  addPlate(bin, 0.392, false, 0.022);
}
