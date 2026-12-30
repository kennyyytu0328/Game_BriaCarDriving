import * as THREE from 'three';
import { smooth } from '../loft/curves';
import { CENTER } from '../loft/cutting';
import { carve, convexUY, gridPatch, Patch, split } from '../loft/patch';
import { blob, box, transform } from '../loft/primitives';
import { ScooterBin } from './materials';
import { barrel, raisePair } from './parts';
import {
  nosePaintHalfWidth, NOSE_BOTTOM, SHIELD_BOTTOM, SHIELD_TOP, shieldCenterZ, shieldEdgeZ, shieldFlankZ, shieldHalfWidth,
} from './shape';

const ROUNDNESS = 2 / 2.3;

/** Outer skin of the leg shield; surface coordinate u = x. */
function buildShieldSkin(): Patch {
  const cols = 34;
  const rows = 72;
  return gridPatch(
    cols,
    rows,
    (i, j) => {
      const y = SHIELD_TOP + (SHIELD_BOTTOM - SHIELD_TOP) * (j / (rows - 1));
      const angle = (i / (cols - 1)) * (Math.PI / 2);
      const x = i === 0 ? 0 : shieldHalfWidth(y) * Math.sin(angle) ** ROUNDNESS;
      const depth = i === cols - 1 ? 0 : Math.cos(angle) ** ROUNDNESS;
      const z = shieldEdgeZ(y) + (shieldCenterZ(y) - shieldEdgeZ(y)) * depth;
      return [x, y, z, x, y];
    },
    [0, 0.6, -0.2]
  );
}

/** Depth of the shield skin at (x, y), for parts mounted on it. */
export function shieldZ(x: number, y: number): number {
  const sine = Math.min(1, (Math.abs(x) / shieldHalfWidth(y)) ** (1 / ROUNDNESS));
  const depth = Math.sqrt(1 - sine * sine) ** ROUNDNESS;
  return shieldEdgeZ(y) + (shieldCenterZ(y) - shieldEdgeZ(y)) * depth;
}

function addOuterShield(bin: ScooterBin): void {
  const skin = split(buildShieldSkin(), (_x, y, z) => Math.min(shieldFlankZ(y) - z, NOSE_BOTTOM - y)).inside;

  // Slanted almond indicator lenses between the painted nose and the grey flanks
  const almond: [number, number][] = [[0.098, 0.572], [0.126, 0.574], [0.172, 0.628], [0.192, 0.7], [0.176, 0.69], [0.13, 0.635]];
  const bezel = carve(skin, convexUY(almond, -0.005));
  const lens = carve(bezel.inside, convexUY(almond));
  bin.addPair('gloss', lens.outside);
  raisePair(bin, 'lens', lens.inside, 0.005);
  bin.addPair('amber', blob([0.15, 0.638, shieldZ(0.15, 0.638) - 0.003], [0.008, 0.014, 0.006], 1, 6));

  const nose = split(bezel.outside, (x, y) => x - nosePaintHalfWidth(y));
  const seam = split(nose.outside, (x, y) => x - nosePaintHalfWidth(y) - 0.004);
  bin.addPair('gap', seam.inside);
  bin.addPair('clad', seam.outside);
  raisePair(bin, 'paint', nose.inside, 0.004);
}

/** Chrome V garnish with the round tuning-fork badge, and the two nose screws. */
function addEmblem(bin: ScooterBin): void {
  const y0 = 0.795;
  const wing: [number, number][] = [[CENTER, 0.756], [0.012, 0.758], [0.066, 0.806], [0.07, 0.817], [CENTER, 0.8]];
  const skin = split(buildShieldSkin(), (_x, y) => 0.74 - y).inside;
  const garnish = carve(skin, convexUY(wing));
  raisePair(bin, 'chrome', garnish.inside, 0.009);
  const slot = carve(garnish.inside, convexUY([[CENTER, 0.766], [0.01, 0.767], [0.044, 0.796], [CENTER, 0.786]]));
  raisePair(bin, 'gloss', slot.inside, 0.0105);

  const z = shieldZ(0, y0);
  const face = (depth: number): [number, number, number] => [0, y0 + 0.018 + depth * 0.45, z - depth * 0.9];
  bin.add('gloss', barrel(face(0), face(0.014), 0.019));
  bin.add('chrome', barrel(face(0), face(0.0125), 0.0215));
  for (let k = 0; k < 3; k++) {
    // Three tuning forks radiating from the badge centre
    const fork = [
      box([0.0016, 0.007, 0.002], [0, 0.0045, 0]),
      box([0.0066, 0.0016, 0.002], [0, 0.008, 0]),
      box([0.0016, 0.007, 0.002], [-0.0025, 0.0115, 0]),
      box([0.0016, 0.007, 0.002], [0.0025, 0.0115, 0]),
    ];
    const turn = (k / 3) * Math.PI * 2;
    const m = new THREE.Matrix4()
      .makeTranslation(...face(0.0145))
      .multiply(new THREE.Matrix4().makeRotationX(0.46))
      .multiply(new THREE.Matrix4().makeRotationZ(turn));
    bin.add('chrome', ...fork.map((part) => transform(part, m)));
  }
  for (const x of [-0.032, 0.032]) {
    const sz = shieldZ(x, 0.628);
    bin.add('silver', barrel([x, 0.628, sz], [x, 0.6295, sz - 0.0065], 0.006, 0.005, 12));
  }
}

/** Rider-side panel: rolled wings, storage bucket and ignition lock. */
function addInnerShield(bin: ScooterBin): void {
  const cols = 30;
  const rows = 50;
  const top = SHIELD_TOP - 0.004;
  bin.addPair('clad', gridPatch(
    cols,
    rows,
    (i, j) => {
      const y = top + (SHIELD_BOTTOM - top) * (j / (rows - 1));
      const w = i / (cols - 1);
      const x = shieldHalfWidth(y) * w;
      const recess = 0.05 * (1 - w ** 5) * smooth(0.9, 0.8, y);
      const bucket = 0.105 * smooth(0.13, 0.1, x) * smooth(0.6, 0.56, y);
      const column = 0.035 * smooth(0.085, 0.05, x) * smooth(0.5, 0.62, y);
      return [x, y, shieldEdgeZ(y) - recess + bucket + column, x, y];
    },
    [0, 0.6, -0.8]
  ));
  const bucketFront = shieldEdgeZ(0.45) + 0.055;
  bin.add('plastic', blob([0, 0.565, bucketFront - 0.05], [0.09, 0.012, 0.045], 0.4, 10));
  bin.add('gap', box([0.012, 0.1, 0.004], [0, 0.42, bucketFront]));
  bin.add('silver', barrel([0.075, 0.76, -0.43], [0.075, 0.764, -0.405], 0.017));
  bin.add('gap', box([0.003, 0.014, 0.003], [0.075, 0.764, -0.404]));
}

export function addFrontBody(bin: ScooterBin): void {
  addOuterShield(bin);
  addEmblem(bin);
  addInnerShield(bin);
}
