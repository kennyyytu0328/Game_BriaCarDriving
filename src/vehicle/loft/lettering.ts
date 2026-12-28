import * as THREE from 'three';
import { Bin } from './cutting';
import { CarMaterialKey } from './materials';
import { fromGeometry, Patch } from './patch';
import { transform } from './primitives';
import { Surfaces } from './surface';

type Point = [number, number];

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
  G: [[[1, 0.85], [0.85, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0], [1, 0], [1, 0.48], [0.55, 0.48]]],
  M: [[[0, 0], [0, 1], [0.5, 0.35], [1, 1], [1, 0]]],
  P: [[[0, 0], [0, 1], [0.9, 1], [1, 0.88], [1, 0.52], [0.9, 0.4], [0, 0.4]]],
  S: [[[1, 0.88], [0.88, 1], [0.12, 1], [0, 0.88], [0, 0.62], [0.12, 0.52], [0.88, 0.48], [1, 0.38], [1, 0.12], [0.88, 0], [0.12, 0], [0, 0.12]]],
  V: [[[0, 1], [0.5, 0], [1, 1]]],
  '-': [[[0.2, 0.5], [0.8, 0.5]]],
};

export interface TextStyle {
  height: number;
  width: number;
  spacing: number;
  stroke: number;
  depth: number;
}

export function glyphPatches(letter: string, style: TextStyle): Patch[] {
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

/** Local frame sitting on the nose / tail skin, +Z pointing out of the car. */
export function skinFrame(s: Surfaces, x: number, y: number, rear: boolean, lift: number): THREE.Matrix4 {
  const surface = rear ? s.tailZ : s.noseZ;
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
export function addText(bin: Bin, s: Surfaces, key: CarMaterialKey, text: string, y: number, rear: boolean, lift: number, style: TextStyle, x = 0): void {
  [...text].forEach((letter, i) => {
    const offset = x + (i - (text.length - 1) / 2) * style.spacing * (rear ? 1 : -1);
    const frame = skinFrame(s, offset, y, rear, lift);
    bin.add(key, ...glyphPatches(letter, style).map((p) => transform(p, frame)));
  });
}
