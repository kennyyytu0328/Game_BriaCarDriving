import * as THREE from 'three';
import { fromGeometry, gridPatch, Patch } from '../loft/patch';
import { blob, box } from '../loft/primitives';
import { ScooterBin } from './materials';
import { barrel, casting, drum, pipe, Point3, vec } from './parts';
import { LAYOUT } from './shape';

const { WHEEL_RADIUS: R, REAR_Z } = LAYOUT;

/** Coil spring wound around the line from `from` to `to`. */
function spring(from: Point3, to: Point3, radius: number, wire: number, turns: number): Patch {
  const a = vec(from);
  const axis = vec(to).sub(a);
  const side = new THREE.Vector3(1, 0, 0);
  const other = axis.clone().normalize().cross(side);
  const steps = turns * 10;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * turns * Math.PI * 2;
    return a.clone()
      .addScaledVector(axis, i / steps)
      .addScaledVector(side, Math.cos(angle) * radius)
      .addScaledVector(other, Math.sin(angle) * radius);
  });
  return fromGeometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 12, wire, 6));
}

/** Left side: belt-drive cover, air cleaner, kick starter and intake hose. */
function addDriveCase(bin: ScooterBin): void {
  bin.add('plastic', casting(
    [[0.13, 0.2], [0.15, 0.255], [0.22, 0.283], [0.3, 0.27], [0.44, 0.262], [0.56, 0.265], [0.635, 0.235], [0.645, 0.18], [0.6, 0.142], [0.48, 0.128], [0.3, 0.132], [0.2, 0.135]],
    -0.075, -0.15, 0.014
  ));
  bin.add('gloss', drum([-0.151, 0.205, 0.212], 0.05, 0.006, 0.047), drum([-0.151, 0.2, 0.585], 0.036, 0.006, 0.034));
  bin.add('alloyDark', drum([-0.155, 0.2, 0.585], 0.012, 0.006), drum([-0.155, 0.225, 0.31], 0.009, 0.01));
  bin.add('alloyBright', casting([[0.255, 0.14], [0.262, 0.275], [0.27, 0.275], [0.265, 0.14]], -0.07, -0.144, 0.002));

  bin.add('plastic', casting(
    [[0.345, 0.3], [0.345, 0.4], [0.39, 0.432], [0.47, 0.425], [0.515, 0.38], [0.512, 0.31], [0.46, 0.285], [0.38, 0.283]],
    -0.07, -0.165, 0.012
  ));
  bin.add('gloss', casting(
    [[0.37, 0.312], [0.368, 0.392], [0.4, 0.412], [0.46, 0.407], [0.493, 0.372], [0.49, 0.32], [0.45, 0.303], [0.39, 0.302]],
    -0.16, -0.172, 0.004
  ));
  bin.add('alloyDark', drum([-0.173, 0.36, 0.43], 0.008, 0.006));

  bin.add('plastic', pipe([[-0.168, 0.205, 0.29], [-0.176, 0.222, 0.33], [-0.176, 0.215, 0.42], [-0.178, 0.222, 0.47]], 0.008));
  bin.add('alloyBright', drum([-0.163, 0.205, 0.29], 0.013, 0.02));
  bin.add('gap', box([0.03, 0.014, 0.055], [-0.186, 0.23, 0.465], -0.1));

  bin.add('gap', barrel([-0.105, 0.2, -0.02], [-0.105, 0.21, 0.14], 0.026));
  for (let k = 0; k < 9; k++) {
    const z = -0.01 + k * 0.016;
    bin.add('plastic', barrel([-0.105, 0.2 + k * 0.001, z], [-0.105, 0.2 + k * 0.001, z + 0.008], 0.031));
  }
}

/** Engine block, swing arm and the single left-hand shock absorber. */
function addEngine(bin: ScooterBin): void {
  bin.add('alloyDark', blob([0, 0.22, 0.2], [0.09, 0.075, 0.12], 0.45, 14));
  bin.add('silver', blob([-0.045, 0.215, 0.44], [0.035, 0.05, 0.2], 0.4, 12));
  bin.add('silver', drum([-0.052, R, REAR_Z], 0.05, 0.03, 0.06));
  bin.add('alloyDark', casting([[0.24, 0.17], [0.24, 0.27], [0.42, 0.25], [0.6, 0.24], [0.615, 0.2], [0.42, 0.185]], 0.07, 0.092, 0.006));

  const top: Point3 = [-0.108, 0.5, 0.5];
  const bottom: Point3 = [-0.1, 0.235, 0.622];
  const at = (t: number): Point3 => [
    top[0] + (bottom[0] - top[0]) * t,
    top[1] + (bottom[1] - top[1]) * t,
    top[2] + (bottom[2] - top[2]) * t,
  ];
  bin.add('plastic', barrel(at(0), at(0.62), 0.013), barrel(at(-0.03), at(0.06), 0.027), spring(at(0.04), at(0.7), 0.024, 0.0052, 9));
  bin.add('silver', barrel(at(0.6), at(1), 0.016), barrel(at(0.68), at(0.72), 0.027), drum(bottom, 0.018, 0.026));
}

/** Right side: header pipe and upswept black silencer with its silver heat shield. */
function addExhaust(bin: ScooterBin): void {
  bin.add('alloyDark', pipe([[0.03, 0.17, 0.08], [0.09, 0.125, 0.14], [0.125, 0.13, 0.28], [0.15, 0.21, 0.4]], 0.016, 32));
  const front: Point3 = [0.155, 0.225, 0.39];
  const back: Point3 = [0.178, 0.31, 0.74];
  const at = (t: number, lift = 0): Point3 => [front[0] + (back[0] - front[0]) * t, front[1] + (back[1] - front[1]) * t + lift, front[2] + (back[2] - front[2]) * t];
  bin.add('plastic', barrel(at(0), at(0.1), 0.03, 0.056), barrel(at(0.1), at(0.94), 0.056, 0.06), barrel(at(0.94), at(1), 0.06, 0.05));
  bin.add('gloss', barrel(at(0.99), at(1.035), 0.036, 0.034));
  bin.add('gap', barrel(at(1.03), at(1.07, 0.004), 0.014, 0.014, 14));

  // Shield wraps the outer upper quarter of the silencer
  bin.add('silver', gridPatch(12, 18, (i, j) => {
    const t = 0.12 + 0.93 * (j / 17);
    const [cx, cy, cz] = at(t);
    const angle = -0.55 + (i / 11) * 2.0;
    const radius = 0.071 - 0.012 * (1 - Math.min(1, j / 5)) ** 2;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, cz, 0, 0];
  }, [0.165, 0.26, 0.56], false));
}

/** Inner mudguard over the rear tyre and the folded-up centre stand. */
function addChassisParts(bin: ScooterBin): void {
  const guard = (radius: number, center: Point3) => gridPatch(9, 26, (i, j) => {
    const w = (i / 8) * 2 - 1;
    const angle = -0.55 + (j / 25) * 1.85;
    const r = radius - 0.02 * w ** 4;
    return [w * 0.068, R + Math.cos(angle) * r, REAR_Z + Math.sin(angle) * r, 0, 0];
  }, [...center], false);
  bin.add('plastic', guard(0.252, [0, R, REAR_Z]), guard(0.248, [0, 0.8, REAR_Z + 0.2]));

  for (const x of [-0.085, 0.085]) {
    bin.add('plastic', pipe([[x * 0.8, 0.165, 0.14], [x, 0.115, 0.22], [x * 1.25, 0.1, 0.37]], 0.0105));
    bin.add('gap', blob([x * 1.35, 0.1, 0.375], [0.022, 0.008, 0.02], 0.6, 6));
  }
  bin.add('plastic', barrel([-0.085, 0.115, 0.22], [0.085, 0.115, 0.22], 0.009));
}

export function addPowertrain(bin: ScooterBin): void {
  addDriveCase(bin);
  addEngine(bin);
  addExhaust(bin);
  addChassisParts(bin);
}
