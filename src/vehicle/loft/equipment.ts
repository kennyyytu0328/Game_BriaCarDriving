import * as THREE from 'three';
import { smooth } from './curves';
import { Bin } from './cutting';
import { CarMaterialKey } from './materials';
import { fromGeometry, gridPatch, split } from './patch';
import { blob, box, rod, transform } from './primitives';
import { Surfaces } from './surface';

export interface SpoilerSpec {
  key: CarMaterialKey;
  halfWidth: number;
  startZ: number;
  endZ: number;
  /** Past this point the blade leaves the roof curve and runs flat. */
  flatZ: number;
  thickness: number;
  /** How far the tips are swept forward from the centre of the trailing edge. */
  tipSweep: number;
  lamp: { width: number; height: number; drop: number };
}

/** Roof spoiler overhanging the hatch, with the high-mount brake light. */
export function addSpoiler(bin: Bin, s: Surfaces, spec: SpoilerSpec): void {
  const { halfWidth, startZ, endZ, flatZ, thickness, tipSweep, lamp } = spec;
  const cols = 21;
  const rows = 9;
  const trailZ = (x: number) => endZ - tipSweep * (x / halfWidth) ** 4;
  const topPoint = (x: number, t: number): [number, number] => {
    const z = startZ + (trailZ(x) - startZ) * t;
    // Follow the rounded roof edge, then flatten off past the hatch
    const roof = s.roofY(x, Math.min(z, flatZ)) - 0.05 * (x / s.roofHalfWidth) ** 4;
    const sink = 0.02 * (1 - smooth(0, 0.45, t));
    return [roof + 0.005 - sink - 0.06 * Math.max(0, z - flatZ) - 0.02 * t * (x / halfWidth) ** 4, z];
  };
  /** The tips tuck in towards the hatch, following the aero fins below. */
  const tuck = (x: number, t: number) => x * (1 - 0.09 * t);
  const midY = s.roofY(0, flatZ) - 0.052;
  const at = (i: number) => halfWidth * Math.sin(((i / (cols - 1)) * Math.PI) / 2);
  const inner: [number, number, number] = [0, midY, flatZ + 0.04];

  bin.addPair(spec.key, gridPatch(cols, rows, (i, j) => {
    const x = at(i);
    const t = Math.min(1, j / (rows - 2));
    const [y, z] = topPoint(x, t);
    return j === rows - 1 ? [tuck(x, t), y - thickness, z, 0, 0] : [tuck(x, t), y, z, 0, 0];
  }, [0, midY - 0.12, flatZ - 0.04]));

  bin.addPair(spec.key, gridPatch(cols, rows, (i, j) => {
    const x = at(i);
    const t = 1 - j / (rows - 1);
    const [y, z] = topPoint(x, t);
    return [tuck(x, t), y - thickness * t, z, 0, 0];
  }, [0, midY + 0.18, flatZ + 0.04]));

  // End plate closing the outer edge
  bin.addPair(spec.key, gridPatch(rows, 2, (i, j) => {
    const t = i / (rows - 1);
    const [y, z] = topPoint(halfWidth, t);
    const drop = thickness * t;
    return [tuck(halfWidth, t), y - j * drop, z, 0, 0];
  }, inner));

  const [lampY, lampZ] = topPoint(0, 1);
  bin.add('stopLamp', box([lamp.width, lamp.height, 0.012], [0, lampY - lamp.drop, lampZ + 0.001]));
}

export function addWipers(bin: Bin, s: Surfaces, rearBase = 0.1): void {
  const onGlass = (x: number, h: number, rear: boolean, lift: number) => {
    const [px, py, pz] = s.cabinEndPoint(x, h, rear);
    return new THREE.Vector3(px, py + lift, pz + (rear ? lift : -lift));
  };
  // Rear: pivot at the glass base, blade lying to the right
  bin.add('gloss', rod(onGlass(0.02, rearBase, true, 0.0), onGlass(0.02, rearBase, true, 0.024), 0.024, 0.018));
  bin.add('gloss', rod(onGlass(0.02, rearBase, true, 0.018), onGlass(0.2, rearBase + 0.025, true, 0.018), 0.011, 0.007));
  bin.add('gloss', rod(onGlass(0.08, rearBase, true, 0.01), onGlass(0.38, rearBase + 0.015, true, 0.01), 0.006));
  // Front: two parked blades along the cowl
  for (const [x0, x1] of [[-0.5, 0.06], [0.08, 0.6]]) {
    const mid = (x0 + x1) / 2;
    bin.add('gloss', rod(onGlass(x0, 0.045, false, 0.012), onGlass(mid, 0.06, false, 0.012), 0.006));
    bin.add('gloss', rod(onGlass(mid, 0.06, false, 0.012), onGlass(x1, 0.055, false, 0.012), 0.006));
    bin.add('gloss', rod(onGlass(x1 - 0.12, 0.02, false, 0.018), onGlass(mid, 0.06, false, 0.02), 0.009));
  }
}

/** Simple cabin furniture, enough to read as a real interior through tinted glass. */
export function addInterior(bin: Bin, lift = 0, shift = 0): void {
  const seat = (x: number, z: number, width: number) => {
    const back = blob([0, 0, 0], [width, 0.31, 0.075], 0.5, 7);
    bin.add('interior', transform(back, new THREE.Matrix4().makeRotationX(0.24).setPosition(x, 0.86 + lift, z + 0.27)));
    bin.add('interior', blob([x, 0.56 + lift, z], [width, 0.085, 0.26], 0.5, 6));
    bin.add('interior', blob([x, 1.2 + lift, z + 0.37], [0.125, 0.075, 0.05], 0.6, 6));
  };
  for (const side of [-1, 1]) {
    seat(side * 0.38, -0.1, 0.24);
    seat(side * 0.36, 0.82, 0.3);
  }
  bin.add('interior', blob([0, 0.9 + lift, -0.82 + shift], [0.72, 0.1, 0.26], 0.55, 8));
  bin.add('interior', box([0.36, 0.2, 0.02], [0, 1.02 + lift, -0.6 + shift], -0.2));
  const wheel = new THREE.TorusGeometry(0.17, 0.016, 8, 24);
  bin.add('interior', fromGeometry(wheel, new THREE.Matrix4().makeRotationX(-0.4).setPosition(-0.38, 0.99 + lift, -0.5 + shift)));
}

export interface MirrorSpec {
  y: number;
  z: number;
  /** Material of the upper shell; the lower part is always gloss black. */
  cap: CarMaterialKey;
}

export function addMirrors(bin: Bin, { y, z, cap: capKey }: MirrorSpec): void {
  const housing = blob([1.035, y, z], [0.115, 0.074, 0.105], 0.72, 14);
  // Taper towards the tip and sweep the shell back, then slice off the glass face
  for (let i = 0; i < housing.pos.length; i += 3) {
    const outward = (housing.pos[i] - 0.92) / 0.23;
    housing.pos[i + 1] = y + (housing.pos[i + 1] - y) * (1 - 0.38 * outward * outward);
    housing.pos[i + 2] += outward * 0.035;
  }
  const front = split(housing, (_x, _y, pz) => pz - z - 0.03).inside;
  const cap = split(front, (_x, py) => y - 0.03 - py);
  bin.addPair(capKey, cap.inside);
  bin.addPair('gloss', cap.outside);

  const face = blob([1.035, y, z + 0.028], [0.112, 0.068, 0.006], 0.72, 8);
  for (let i = 0; i < face.pos.length; i += 3) {
    const outward = (face.pos[i] - 0.92) / 0.23;
    face.pos[i + 1] = y + (face.pos[i + 1] - y) * (1 - 0.38 * outward * outward);
  }
  bin.addPair('gloss', face);
  bin.addPair('gloss', blob([0.89, y - 0.053, z - 0.01], [0.1, 0.02, 0.045], 0.6, 6));
}
