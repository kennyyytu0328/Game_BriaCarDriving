import * as THREE from 'three';
import { Bin } from '../loft/cutting';
import { addInterior, addMirrors, addSpoiler, addWipers } from '../loft/equipment';
import { addText, glyphPatches, skinFrame, TextStyle } from '../loft/lettering';
import { CarMaterialKey } from '../loft/materials';
import { fromGeometry } from '../loft/patch';
import { blob, box, transform } from '../loft/primitives';
import { bodyUAtZ, buildLowerBody, roofY, surfaces, tailZ } from './shape';

const LETTER: TextStyle = { height: 0.03, width: 0.03, spacing: 0.042, stroke: 0.0065, depth: 0.005 };

/** Octagonal MG badge: chrome rim, black face and modelled letters. */
function addBadge(bin: Bin, y: number, radius: number, rear: boolean, lift: number): void {
  const frame = skinFrame(surfaces, 0, y, rear, lift);
  const octagon = (r: number, depth: number) => {
    const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 8));
    return transform(fromGeometry(new THREE.CylinderGeometry(r, r, depth, 8), m), frame);
  };
  bin.add('chrome', octagon(radius, 0.014));
  bin.add('gloss', octagon(radius * 0.87, 0.018));
  const style: TextStyle = {
    height: radius * 0.95, width: radius * 0.52, spacing: 0, stroke: radius * 0.13, depth: 0.005,
  };
  for (const [letter, side] of [['M', -1], ['G', 1]] as const) {
    const m = frame.clone().multiply(new THREE.Matrix4().setPosition(side * radius * 0.35, 0, 0.0105));
    bin.add('chrome', ...glyphPatches(letter, style).map((p) => transform(p, m)));
  }
}

/** Black "HS PHEV" show plate with raised white lettering. */
function addShowPlate(bin: Bin, y: number, rear: boolean, lift: number): void {
  const frame = skinFrame(surfaces, 0, y, rear, lift);
  bin.add('satin', transform(box([0.392, 0.17, 0.01], [0, 0, 0]), frame));
  bin.add('gloss', transform(box([0.38, 0.158, 0.015], [0, 0, 0]), frame));
  const line = (text: string, dy: number, style: TextStyle) =>
    [...text].forEach((letter, i) => {
      const offset = (i - (text.length - 1) / 2) * style.spacing;
      const m = frame.clone().multiply(new THREE.Matrix4().setPosition(offset, dy, 0.0085));
      bin.add('badge', ...glyphPatches(letter, style).map((p) => transform(p, m)));
    });
  line('HS', 0.026, { height: 0.046, width: 0.06, spacing: 0.082, stroke: 0.012, depth: 0.004 });
  line('PHEV', -0.038, { height: 0.034, width: 0.032, spacing: 0.046, stroke: 0.0065, depth: 0.004 });
}

/** Black roof rails: one swept tube per side, dipping into the roof at both ends. */
function addRoofRails(bin: Bin): void {
  const [front, back] = [-0.2, 1.62];
  const points = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    const z = front + (back - front) * t;
    const x = 0.575 - 0.03 * t;
    const lift = 0.042 * Math.min(1, Math.sin(Math.PI * t) * 3.5);
    return new THREE.Vector3(x, roofY(x, z) - 0.034 + lift, z);
  });
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, 0.015, 6);
  bin.addPair('gloss', fromGeometry(tube));
}

function addSharkFin(bin: Bin): void {
  const fin = blob([0, 0, 0], [0.02, 0.05, 0.085], 0.9, 8);
  // Sweep the top backwards
  for (let i = 0; i < fin.pos.length; i += 3) fin.pos[i + 2] += Math.max(0, fin.pos[i + 1]) * 0.9;
  bin.add('gloss', transform(fin, new THREE.Matrix4().setPosition(0, roofY(0, 1.45) + 0.01, 1.42)));
}

/** Body-colour grab handles standing off the doors. */
function addDoorHandles(bin: Bin): void {
  const side = buildLowerBody();
  /** Body half width at a point on the side, read from the lofted surface. */
  const widthAt = (z: number, y: number) => {
    const u = bodyUAtZ(z);
    let best = Infinity;
    let x = 0;
    for (let i = 0; i < side.pos.length / 3; i++) {
      const d = Math.hypot(side.uv[i * 2] - u, side.pos[i * 3 + 1] - y);
      if (d < best && side.uv[i * 2 + 1] <= 1) [best, x] = [d, side.pos[i * 3]];
    }
    return x;
  };
  for (const [z, y] of [[-0.02, 0.935], [0.86, 0.965]]) {
    const x = widthAt(z, y);
    bin.addPair('gap', blob([x - 0.002, y - 0.004, z], [0.006, 0.024, 0.062], 0.7, 8));
    bin.addPair('paint', blob([x + 0.02, y, z], [0.011, 0.015, 0.105], 0.55, 10));
    for (const end of [-0.08, 0.08]) bin.addPair('paint', box([0.03, 0.022, 0.03], [x + 0.006, y, z + end]));
  }
}

function addUnderbody(bin: Bin): void {
  bin.add('gap', box([1.16, 0.05, 4.0], [0, 0.26, 0]), box([1.74, 0.05, 1.85], [0, 0.255, 0]));
  // Diffuser strakes
  for (const x of [0.12, 0.34]) {
    bin.addPair('clad', box([0.016, 0.1, 0.12], [x, 0.29, tailZ(x, 0.3) - 0.045], -0.25));
  }
  // Parking sensors, painted in body colour
  for (const x of [0.2, 0.62]) {
    const disc = fromGeometry(new THREE.CylinderGeometry(0.012, 0.012, 0.007, 14), new THREE.Matrix4().makeRotationX(Math.PI / 2));
    for (const side of [-1, 1]) {
      bin.add('paint', transform(disc, skinFrame(surfaces, side * x, 0.535, true, 0.001)));
    }
  }
}

function addScript(bin: Bin): void {
  const key: CarMaterialKey = 'gloss';
  addText(bin, surfaces, key, 'HS', 0.885, true, 0.002, { ...LETTER, width: 0.042, spacing: 0.056, stroke: 0.008 }, 0.5);
  addText(bin, surfaces, key, 'PHEV', 0.842, true, 0.002, { ...LETTER, height: 0.018, width: 0.022, spacing: 0.031, stroke: 0.0045 }, 0.5);
  const badge = skinFrame(surfaces, -0.53, 0.875, true, 0.002);
  bin.add('chrome', transform(box([0.052, 0.03, 0.004], [0, 0, 0]), badge));
  bin.add('gloss', transform(box([0.046, 0.024, 0.006], [0, 0, 0]), badge));
  bin.add('reflector', transform(box([0.014, 0.018, 0.008], [-0.012, 0, 0]), badge));
}

export function buildDetails(bin: Bin): void {
  addMirrors(bin, { y: 1.155, z: -0.6, cap: 'gloss' });
  addSpoiler(bin, surfaces, {
    key: 'paint', halfWidth: 0.6, startZ: 1.62, endZ: 1.98, flatZ: 1.8, thickness: 0.055, tipSweep: 0.15,
    lamp: { width: 0.4, height: 0.02, drop: 0.028 },
  });
  addWipers(bin, surfaces, 0.17);
  addInterior(bin, 0.11, 0.05);
  addUnderbody(bin);
  addRoofRails(bin);
  addSharkFin(bin);
  addDoorHandles(bin);

  addBadge(bin, 0.69, 0.082, false, 0.006);
  addBadge(bin, 1.095, 0.056, true, 0.004);
  addShowPlate(bin, 0.505, false, 0.02);
  addShowPlate(bin, 0.92, true, -0.004);
  addScript(bin);
}
