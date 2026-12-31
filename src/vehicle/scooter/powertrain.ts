import * as THREE from 'three';
import { fromGeometry, gridPatch, Patch } from '../loft/patch';
import { blob, box } from '../loft/primitives';
import { ScooterBin } from './materials';
import { barrel, casting, creasedPatch, drum, pipe, Point3, vec } from './parts';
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
    return a
      .clone()
      .addScaledVector(axis, i / steps)
      .addScaledVector(side, Math.cos(angle) * radius)
      .addScaledVector(other, Math.sin(angle) * radius);
  });
  return fromGeometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 12, wire, 6));
}

/** Left side: sculpted CVT belt-drive cover with perimeter bolts, airbox, kick starter & intake hose. */
function addDriveCase(bin: ScooterBin): void {
  bin.add(
    'plastic',
    casting(
      [
        [0.13, 0.2],
        [0.15, 0.258],
        [0.22, 0.286],
        [0.3, 0.272],
        [0.44, 0.264],
        [0.56, 0.266],
        [0.638, 0.236],
        [0.648, 0.18],
        [0.602, 0.142],
        [0.48, 0.128],
        [0.3, 0.132],
        [0.2, 0.135],
      ],
      -0.075,
      -0.152,
      0.015
    )
  );
  // Sculpted variator front dome & rear clutch cover boss
  bin.add(
    'gloss',
    drum([-0.154, 0.205, 0.212], 0.052, 0.008, 0.048),
    drum([-0.154, 0.2, 0.585], 0.038, 0.008, 0.035)
  );
  bin.add('alloyDark', drum([-0.158, 0.2, 0.585], 0.013, 0.006), drum([-0.158, 0.225, 0.31], 0.01, 0.01));
  // Subtle perimeter stainless bolts around the CVT cover (Photo 1)
  for (const [z, y] of [
    [0.175, 0.252],
    [0.29, 0.26],
    [0.43, 0.252],
    [0.565, 0.254],
    [0.625, 0.185],
    [0.48, 0.14],
    [0.31, 0.142],
    [0.19, 0.148],
  ] as const) {
    bin.add('silver', drum([-0.153, y, z], 0.0048, 0.005, 0.0045, 8));
  }
  bin.add('alloyBright', casting([[0.255, 0.14], [0.262, 0.275], [0.27, 0.275], [0.265, 0.14]], -0.07, -0.146, 0.002));

  // Rounded air cleaner box with recessed lid & mounting screws
  bin.add(
    'plastic',
    casting(
      [
        [0.342, 0.3],
        [0.344, 0.402],
        [0.39, 0.436],
        [0.472, 0.428],
        [0.518, 0.382],
        [0.515, 0.31],
        [0.46, 0.285],
        [0.38, 0.283],
      ],
      -0.07,
      -0.166,
      0.013
    )
  );
  bin.add(
    'gloss',
    casting(
      [
        [0.368, 0.312],
        [0.366, 0.394],
        [0.4, 0.415],
        [0.462, 0.41],
        [0.496, 0.374],
        [0.492, 0.32],
        [0.452, 0.303],
        [0.39, 0.302],
      ],
      -0.16,
      -0.174,
      0.005
    )
  );
  bin.add('alloyDark', drum([-0.175, 0.36, 0.43], 0.0085, 0.006));
  for (const [z, y] of [
    [0.38, 0.385],
    [0.475, 0.385],
    [0.475, 0.322],
    [0.38, 0.322],
  ] as const) {
    bin.add('silver', drum([-0.175, y, z], 0.0038, 0.004, 0.0035, 8));
  }

  // Folded kick starter lever & rubber foot peg
  bin.add('plastic', pipe([[-0.168, 0.205, 0.29], [-0.176, 0.222, 0.33], [-0.176, 0.215, 0.42], [-0.178, 0.222, 0.47]], 0.0082));
  bin.add('alloyBright', drum([-0.163, 0.205, 0.29], 0.0135, 0.022));
  bin.add('gap', box([0.032, 0.015, 0.056], [-0.186, 0.23, 0.465], -0.1));

  // Ribbed intake duct hose
  bin.add('gap', barrel([-0.105, 0.2, -0.02], [-0.105, 0.21, 0.14], 0.026));
  for (let k = 0; k < 9; k++) {
    const z = -0.01 + k * 0.016;
    bin.add('plastic', barrel([-0.105, 0.2 + k * 0.001, z], [-0.105, 0.2 + k * 0.001, z + 0.008], 0.0315));
  }
}

/** Engine block, swing arm, right-side circular cooling fan shroud (Photos 2 & 5) & left rear shock. */
function addEngine(bin: ScooterBin): void {
  bin.add('alloyDark', blob([0, 0.22, 0.2], [0.092, 0.078, 0.125], 0.45, 14));
  bin.add('silver', blob([-0.045, 0.215, 0.44], [0.035, 0.05, 0.2], 0.4, 12));
  bin.add('silver', drum([-0.052, R, REAR_Z], 0.052, 0.032, 0.062));
  bin.add('alloyDark', casting([[0.24, 0.17], [0.24, 0.27], [0.42, 0.25], [0.6, 0.24], [0.615, 0.2], [0.42, 0.185]], 0.07, 0.094, 0.006));

  // Iconic right-side forced-air cooling fan shroud with concentric louver rings (Photos 2 & 5)
  const fanPos: Point3 = [0.118, 0.215, 0.268];
  bin.add('plastic', drum(fanPos, 0.068, 0.038, 0.062, 24));
  bin.add('gap', drum([0.136, 0.215, 0.268], 0.048, 0.008, 0.048, 22));
  bin.add('plastic', drum([0.139, 0.215, 0.268], 0.02, 0.008, 0.018, 16));
  // Concentric louver vanes & radial guard cross-ribs on fan intake (subtle metallic-dark contrast)
  for (const r of [0.032, 0.044]) {
    bin.add('alloyDark', drum([0.138, 0.215, 0.268], r, 0.005, r - 0.003, 20));
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    bin.add(
      'alloyDark',
      barrel(
        [0.141, 0.215 - Math.sin(a) * 0.05, 0.268 - Math.cos(a) * 0.05],
        [0.141, 0.215 + Math.sin(a) * 0.05, 0.268 + Math.cos(a) * 0.05],
        0.0032,
        0.0032,
        6
      )
    );
  }

  // Single left-hand coil-over shock absorber
  const top: Point3 = [-0.108, 0.505, 0.5];
  const bottom: Point3 = [-0.1, 0.235, 0.622];
  const at = (t: number): Point3 => [
    top[0] + (bottom[0] - top[0]) * t,
    top[1] + (bottom[1] - top[1]) * t,
    top[2] + (bottom[2] - top[2]) * t,
  ];
  bin.add(
    'plastic',
    barrel(at(0), at(0.62), 0.0135),
    barrel(at(-0.03), at(0.06), 0.028),
    spring(at(0.04), at(0.7), 0.0245, 0.0055, 9)
  );
  bin.add('silver', barrel(at(0.6), at(1), 0.0165), barrel(at(0.68), at(0.72), 0.028), drum(bottom, 0.0185, 0.026));
}

/** Right side: header pipe, upswept oval black silencer, sculpted metallic heat shield & hollow tip. */
function addExhaust(bin: ScooterBin): void {
  // Header pipe sweeping under the cooling fan shroud into the silencer
  bin.add(
    'alloyDark',
    pipe(
      [
        [0.03, 0.17, 0.08],
        [0.095, 0.125, 0.15],
        [0.132, 0.132, 0.29],
        [0.152, 0.215, 0.4],
      ],
      0.0165,
      32
    )
  );

  const front: Point3 = [0.152, 0.222, 0.39];
  const back: Point3 = [0.178, 0.315, 0.745];
  const at = (t: number, lift = 0): Point3 => [
    front[0] + (back[0] - front[0]) * t,
    front[1] + (back[1] - front[1]) * t + lift,
    front[2] + (back[2] - front[2]) * t,
  ];

  // Chunky matte-black oval-tapered silencer body with rounded rear dome (Photos 2, 3, 5)
  bin.add(
    'plastic',
    barrel(at(0), at(0.12), 0.03, 0.058, 24),
    barrel(at(0.12), at(0.92), 0.058, 0.064, 24),
    barrel(at(0.92), at(1.0), 0.064, 0.052, 24),
    blob([...at(0.99)], [0.05, 0.052, 0.024], 0.85, 14)
  );
  // Hollow recessed exhaust outlet pipe (steel outer collar + dark inner bore — Photo 3)
  bin.add('alloyDark', barrel(at(0.995, 0.008), at(1.052, 0.013), 0.018, 0.017, 16));
  bin.add('gap', barrel(at(1.045, 0.012), at(1.056, 0.014), 0.013, 0.013, 14));

  // Upper mounting bracket tying silencer to rear swingarm
  bin.add('alloyDark', barrel([0.095, 0.23, 0.56], [0.15, 0.27, 0.56], 0.011, 0.011, 10));

  // Sculpted 3D faceted heat shield with crisp longitudinal bevel crease (Photos 2, 3, 5)
  const shieldU = 17;
  const shieldV = 22;
  const shieldPoint = (i: number, j: number, thick = 0): [number, number, number] => {
    const u = i / (shieldU - 1);
    const v = j / (shieldV - 1);
    const t = 0.08 + 0.96 * v;
    const [cx, cy, cz] = at(t);
    const halfSpan = 0.72 + Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.82) * 0.44;
    const angle = 0.35 + (u - 0.5) * 2 * halfSpan;
    const edgeTuck = 0.015 * (2 * u - 1) ** 4 + 0.014 * (2 * v - 1) ** 6;
    const crest = (1 - Math.abs(u - 0.5) * 2) * 0.0085;
    const r = 0.074 + crest - edgeTuck + thick;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, cz];
  };
  bin.add(
    'skirt',
    creasedPatch(
      shieldU,
      shieldV,
      (i, j) => [...shieldPoint(i, j, 0), 0, 0],
      [0.16, 0.26, 0.56],
      { creaseI: [8], symmetric: false }
    )
  );
  // Two stainless heat-shield mounting screws with dark grommet washers (Photo 2)
  for (const v of [0.3, 0.74]) {
    const t = 0.08 + 0.96 * v;
    const [cx, cy, cz] = at(t);
    const bx = cx + Math.cos(0.32) * 0.077;
    const by = cy + Math.sin(0.32) * 0.077;
    bin.add('gap', drum([bx - 0.001, by, cz], 0.009, 0.005, 0.009, 10));
    bin.add('chrome', drum([bx + 0.002, by, cz], 0.0055, 0.005, 0.005, 10));
  }
}

/** Inner mudguard over the rear tyre and the folded-up centre stand. */
function addChassisParts(bin: ScooterBin): void {
  const guard = (radius: number, center: Point3) =>
    gridPatch(
      9,
      26,
      (i, j) => {
        const w = (i / 8) * 2 - 1;
        const angle = -0.55 + (j / 25) * 1.85;
        const r = radius - 0.02 * w ** 4;
        return [w * 0.068, R + Math.cos(angle) * r, REAR_Z + Math.sin(angle) * r, 0, 0];
      },
      [...center],
      false
    );
  bin.add('plastic', guard(0.252, [0, R, REAR_Z]), guard(0.248, [0, 0.8, REAR_Z + 0.2]));

  for (const x of [-0.085, 0.085]) {
    bin.add('plastic', pipe([[x * 0.8, 0.165, 0.14], [x, 0.115, 0.22], [x * 1.25, 0.1, 0.37]], 0.0108));
    bin.add('gap', blob([x * 1.35, 0.1, 0.375], [0.022, 0.008, 0.02], 0.6, 6));
  }
  bin.add('plastic', barrel([-0.085, 0.115, 0.22], [0.085, 0.115, 0.22], 0.0095));
}

export function addPowertrain(bin: ScooterBin): void {
  addDriveCase(bin);
  addEngine(bin);
  addExhaust(bin);
  addChassisParts(bin);
}
