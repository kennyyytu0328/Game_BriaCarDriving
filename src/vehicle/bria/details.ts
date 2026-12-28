import * as THREE from 'three';
import { Bin } from '../loft/cutting';
import { addInterior, addMirrors, addSpoiler, addWipers } from '../loft/equipment';
import { addText, glyphPatches, skinFrame, TextStyle } from '../loft/lettering';
import { fromGeometry } from '../loft/patch';
import { box, transform } from '../loft/primitives';
import { surfaces, tailZ } from './shape';

type Point = [number, number];

const PLATE_NUMBER = 'EBH-9253';

/** Foxtron pixel-chevron emblem in a raised gloss module. */
function addEmblem(bin: Bin, y: number, height: number, rear: boolean): void {
  const frame = skinFrame(surfaces, 0, y, rear, 0.002);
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
  const frame = skinFrame(surfaces, 0, y, rear, lift);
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

function addUnderbody(bin: Bin): void {
  bin.add('gap', box([1.16, 0.05, 3.9], [0, 0.25, 0]), box([1.76, 0.05, 1.9], [0, 0.245, 0]));
  // Rear diffuser strakes
  for (const x of [0.16, 0.4]) {
    bin.addPair('clad', box([0.014, 0.05, 0.2], [x, 0.225, tailZ(x, 0.26) - 0.1], -0.25));
  }
  // Rear camera above the emblem
  bin.add('gloss', transform(box([0.03, 0.012, 0.014], [0, 0, 0]), skinFrame(surfaces, 0, 1.01, true, 0)));
}

export function buildDetails(bin: Bin): void {
  addMirrors(bin, { y: 1.075, z: -0.63, cap: 'paint' });
  addSpoiler(bin, surfaces, {
    key: 'gloss', halfWidth: 0.592, startZ: 1.62, endZ: 1.95, flatZ: 1.74, thickness: 0.045, tipSweep: 0.07,
    lamp: { width: 0.34, height: 0.013, drop: 0.024 },
  });
  addWipers(bin, surfaces);
  addUnderbody(bin);
  addInterior(bin);

  addEmblem(bin, 0.916, 0.086, true);
  addEmblem(bin, 0.776, 0.066, false);
  const wordmark: TextStyle = { height: 0.036, width: 0.05, spacing: 0.094, stroke: 0.0075, depth: 0.007 };
  addText(bin, surfaces, 'lettering', 'FOXTRON', 0.78, true, 0.002, { ...wordmark, height: 0.03, width: 0.046, spacing: 0.089, stroke: 0.0065 });
  addText(bin, surfaces, 'lettering', 'FOXTRON', 0.622, false, 0.002, { ...wordmark, height: 0.032, spacing: 0.088 });
  bin.add('lettering', transform(box([0.11, 0.01, 0.005], [0, 0, 0]), skinFrame(surfaces, 0.45, 0.672, true, 0.002)));
  addPlate(bin, 0.438, true, 0.002);
  addPlate(bin, 0.392, false, 0.022);
}
