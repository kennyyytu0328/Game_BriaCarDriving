import * as THREE from 'three';
import { lerp, smooth } from '../loft/curves';
import { CENTER } from '../loft/cutting';
import { carve, convexUY, Patch, split } from '../loft/patch';
import { blob, box, transform } from '../loft/primitives';
import { ScooterBin } from './materials';
import { barrel, creasedPatch, drum, pipe, Point3, raisePair } from './parts';
import {
  NOSE_BOTTOM,
  nosePaintHalfWidth,
  SHIELD_BOTTOM,
  SHIELD_TOP,
  shieldCenterZ,
  shieldEdgeZ,
  shieldFlankZ,
  shieldHalfWidth,
} from './shape';

/**
 * Evaluates a crisp, taut V-wedge cross-section on the front shield (not a bloated circular barrel):
 * - Across the front face (s = 0..0.68): taut angled wedge plane sweeping back from the sharp V-spine
 * - Around s = 0.68: distinct aerodynamic cheek shoulder crease turning onto the side flank
 * - At y = NOSE_BOTTOM: crisp pointed beak chin undercutting sharply over the front fender
 */
function shieldPointAt(y: number, frac: number): [number, number, number] {
  const hw = shieldHalfWidth(y);
  const zC = shieldCenterZ(y);
  const zE = shieldEdgeZ(y);

  // Piecewise taut wedge-to-flank profile (sharp aero shoulder at frac = 0.66)
  const shoulder = 0.66;
  let xNorm: number;
  let depth: number;
  if (frac <= shoulder) {
    const t = frac / shoulder;
    xNorm = t * 0.905;
    // Slight crisp V-keel plane instead of bulging round barrel
    depth = 1.0 - 0.52 * Math.pow(t, 1.32);
  } else {
    const t = (frac - shoulder) / (1 - shoulder);
    xNorm = 0.905 + 0.095 * Math.sin(t * Math.PI * 0.5);
    depth = 0.48 * Math.pow(1 - t, 1.15);
  }

  const x = hw * xNorm;
  // Crisp forward V-ridge prominence down the nose centreline (strongest toward the low pointed beak)
  const keelStrength = smooth(0.89, 0.72, y) * smooth(0.49, 0.55, y);
  const vKeel = (1 - Math.min(1, xNorm / 0.45)) ** 1.6 * 0.016 * keelStrength;
  const z = zE + (zC - zE) * depth - vKeel;
  return [x, y, z];
}

/** Exact surface Z lookup at (x, y) by inverting `shieldPointAt` along the horizontal section. */
export function shieldZ(x: number, y: number): number {
  const ax = Math.abs(x);
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 10; k++) {
    const mid = (lo + hi) * 0.5;
    if (shieldPointAt(y, mid)[0] < ax) lo = mid;
    else hi = mid;
  }
  return shieldPointAt(y, (lo + hi) * 0.5)[2];
}

/** Outer skin of the sharp forward-raked leg shield with hard aero shoulder crease; surface u = x. */
function buildShieldSkin(): Patch {
  const cols = 37;
  const shoulderI = 24; // frac = 24/36 = 0.6667 -> crisp shoulder ridge separating nose & side flank
  // Pack vertical rows tightly around the sharp nose tip (y = 0.535) for a razor-crisp beak undercut
  const ys: number[] = [];
  for (let k = 0; k < 34; k++) ys.push(lerp(SHIELD_TOP, 0.56, k / 33));
  for (let k = 1; k <= 12; k++) ys.push(lerp(0.56, 0.528, k / 12));
  const chinRow = ys.length - 1; // crisp lower chin crease right at the pointed nose beak!
  for (let k = 1; k <= 28; k++) ys.push(lerp(0.528, SHIELD_BOTTOM, k / 28));

  return creasedPatch(
    cols,
    ys.length,
    (i, j) => {
      const [x, y, z] = shieldPointAt(ys[j], i / (cols - 1));
      return [x, y, z, x, y];
    },
    [0, 0.58, -0.18],
    { creaseI: [shoulderI], creaseJ: [chinRow] }
  );
}

function addOuterShield(bin: ScooterBin): void {
  const skin = split(
    buildShieldSkin(),
    (_x, y, z) => Math.min(shieldFlankZ(y) - z, NOSE_BOTTOM - 0.01 - y)
  ).inside;

  // Sharp swept-back diagonal almond corner indicators parallel to the raked nose line (Jog Sweet 100!)
  const almond: [number, number][] = [
    [0.094, 0.564],
    [0.126, 0.568],
    [0.178, 0.626],
    [0.186, 0.684],
    [0.162, 0.678],
    [0.114, 0.622],
  ];
  const bezel = carve(skin, convexUY(almond, -0.0055));
  const lensCut = carve(bezel.inside, convexUY(almond));
  bin.addPair('gap', lensCut.outside);

  // Recessed multi-faceted chrome reflector bowl inside the sharp bezel
  raisePair(bin, 'reflectorBowl', lensCut.inside, -0.012);
  const midZ = shieldZ(0.145, 0.626) + 0.003;
  bin.addPair('chrome', blob([0.144, 0.622, midZ], [0.024, 0.003, 0.005], 0.5, 8));
  bin.addPair('amber', blob([0.146, 0.632, midZ - 0.002], [0.009, 0.015, 0.008], 1, 10));
  // Flush-contoured crystal-clear acrylic outer lens following the sharp nose slope
  raisePair(bin, 'lens', lensCut.inside, 0.0045);

  // Crisp V-tapered painted centre nose shield panel raised with a razor-clean reveal gap
  const nose = split(bezel.outside, (x, y) => x - nosePaintHalfWidth(y));
  const seam = split(nose.outside, (x, y) => x - nosePaintHalfWidth(y) - 0.005);
  bin.addPair('gap', seam.inside);
  bin.addPair('skirt', seam.outside);
  raisePair(bin, 'paint', nose.inside, 0.0055);

  // Sharp moulded chin-underpan & rolled wheel-arch flange closing the underside of the protruding nose beak
  const chinCols = 14;
  const chinRows = 5;
  bin.addPair(
    'plastic',
    creasedPatch(
      chinCols,
      chinRows,
      (i, j) => {
        const u = i / (chinCols - 1);
        const v = j / (chinRows - 1);
        const [bx, by, bz] = shieldPointAt(NOSE_BOTTOM, u * 0.65);
        // Sweeps sharply back and slightly down behind the pointed beak to seal the wheel well
        return [bx * (1 - v * 0.06), by - v * 0.018, bz + v * 0.095, 0, 0];
      },
      [0, 0.6, -0.58],
      { creaseJ: [1] }
    )
  );

  // Rolled inward lip along the steep diagonal wheel-arch flank
  const archPts: Point3[] = [];
  const archSteps = 18;
  for (let i = 0; i <= archSteps; i++) {
    const y = lerp(SHIELD_BOTTOM + 0.008, NOSE_BOTTOM + 0.002, i / archSteps);
    const zTarget = shieldFlankZ(y);
    let lo = 0;
    let hi = 1;
    for (let it = 0; it < 10; it++) {
      const mid = (lo + hi) * 0.5;
      if (shieldPointAt(y, mid)[2] < zTarget) lo = mid;
      else hi = mid;
    }
    const [ax] = shieldPointAt(y, (lo + hi) * 0.5);
    archPts.push([ax, y, zTarget]);
  }
  bin.addPair(
    'skirt',
    creasedPatch(
      archSteps + 1,
      4,
      (i, j) => {
        const [ax, ay, az] = archPts[i];
        const depth = (j / 3) * 0.018;
        return [ax - depth * 0.28, ay, az + depth, 0, 0];
      },
      [0, 0.36, -0.32],
      { creaseJ: [1] }
    )
  );
}

/** Crisp chrome V-garnish with recessed dark grille, Yamaha tuning-fork badge & nose screws. */
function addEmblem(bin: ScooterBin): void {
  const y0 = 0.798;
  const wing: [number, number][] = [
    [CENTER, 0.752],
    [0.016, 0.756],
    [0.072, 0.81],
    [0.074, 0.824],
    [CENTER, 0.806],
  ];
  const skin = split(buildShieldSkin(), (_x, y) => 0.735 - y).inside;
  const garnish = carve(skin, convexUY(wing));
  raisePair(bin, 'chrome', garnish.inside, 0.0115);

  const slot = carve(
    garnish.inside,
    convexUY([
      [CENTER, 0.764],
      [0.012, 0.766],
      [0.048, 0.798],
      [CENTER, 0.789],
    ])
  );
  raisePair(bin, 'gloss', slot.inside, 0.0128);

  const z = shieldZ(0, y0);
  // Matches the ~42 deg raked nose slope
  const face = (depth: number): [number, number, number] => [
    0,
    y0 + 0.018 + depth * 0.62,
    z - depth * 0.78,
  ];
  bin.add('gloss', barrel(face(0), face(0.016), 0.0205));
  bin.add('chrome', barrel(face(0), face(0.014), 0.0235));
  for (let k = 0; k < 3; k++) {
    const fork = [
      box([0.0017, 0.0072, 0.0022], [0, 0.0046, 0]),
      box([0.0068, 0.0017, 0.0022], [0, 0.0082, 0]),
      box([0.0017, 0.0072, 0.0022], [-0.0026, 0.0118, 0]),
      box([0.0017, 0.0072, 0.0022], [0.0026, 0.0118, 0]),
    ];
    const turn = (k / 3) * Math.PI * 2;
    const m = new THREE.Matrix4()
      .makeTranslation(...face(0.0168))
      .multiply(new THREE.Matrix4().makeRotationX(0.66))
      .multiply(new THREE.Matrix4().makeRotationZ(turn));
    bin.add('chrome', ...fork.map((part) => transform(part, m)));
  }

  for (const [x, y, r] of [
    [0, 0.72, 0.0064],
    [-0.032, 0.625, 0.0052],
    [0.032, 0.625, 0.0052],
  ] as const) {
    const sz = shieldZ(x, y);
    bin.add('silver', barrel([x, y, sz - 0.002], [x, y + 0.003, sz - 0.008], r, r * 0.84, 14));
  }
}

/**
 * Rider-side inner leg shield: sculpted central steering-column spine, deep concave knee wells,
 * protruding sharp-rimmed open glove pocket, bag hook & ignition switch bezel.
 */
function addInnerShield(bin: ScooterBin): void {
  const cols = 34;
  const rows = 56;
  const top = SHIELD_TOP - 0.004;
  bin.addPair(
    'clad',
    creasedPatch(
      cols,
      rows,
      (i, j) => {
        const y = top + (SHIELD_BOTTOM - top) * (j / (rows - 1));
        const w = i / (cols - 1);
        const x = shieldHalfWidth(y) * w;
        // Deep sculpted knee wells flanking a crisp tapered central column spine (JOG R / Sweet style)
        const kneeWell = 0.062 * Math.sin(w * Math.PI) ** 0.85 * smooth(0.89, 0.76, y) * smooth(0.24, 0.36, y);
        const centerSpine = 0.046 * Math.exp(-((x / 0.062) ** 2.2)) * smooth(0.24, 0.56, y);
        const pocketBell = Math.cos(Math.min(1, x / 0.145) * (Math.PI / 2)) ** 0.7;
        const pocketY = smooth(0.602, 0.564, y) * smooth(0.24, 0.34, y);
        const bucket = 0.114 * pocketBell * pocketY;
        return [x, y, shieldEdgeZ(y) - kneeWell + centerSpine + bucket, x, y];
      },
      [0, 0.56, -0.88],
      { creaseI: [29] }
    )
  );

  // Crisp moulded top rim of the open front glove box
  const rimPts: Point3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = t * 0.136;
    const arch = Math.cos(t * (Math.PI / 2)) ** 0.72;
    rimPts.push([x, 0.576 + (1 - arch) * 0.012, shieldEdgeZ(0.575) - 0.018 + arch * 0.112]);
  }
  const fullRim = [
    ...rimPts.slice(1).reverse().map(([x, y, z]): Point3 => [-x, y, z]),
    ...rimPts,
  ];
  bin.add('plastic', pipe(fullRim, 0.0085, 28));
  bin.add('gap', blob([0, 0.564, shieldEdgeZ(0.55) + 0.022], [0.105, 0.014, 0.042], 0.45, 12));

  // Centre utility bag hook
  bin.add('plastic', box([0.022, 0.042, 0.018], [0, 0.684, -0.378], -0.15));
  bin.add('plastic', pipe([[0, 0.697, -0.372], [0, 0.674, -0.356], [0, 0.66, -0.365]], 0.0055, 12));

  // Ignition keyhole bezel + key head
  bin.add('plastic', barrel([0.082, 0.758, -0.432], [0.082, 0.764, -0.398], 0.024));
  bin.add('silver', barrel([0.082, 0.762, -0.415], [0.082, 0.766, -0.393], 0.0185));
  bin.add('gap', box([0.004, 0.016, 0.004], [0.082, 0.766, -0.392]));
  bin.add('plastic', box([0.018, 0.02, 0.008], [0.082, 0.768, -0.382], 0.15));

  // Floorboard access seam & crisp perimeter trim beading
  bin.add('gap', box([0.012, 0.105, 0.004], [0, 0.41, shieldEdgeZ(0.42) + 0.058]));
  const seamEdge: Point3[] = [];
  for (let i = 0; i <= 14; i++) {
    const y = lerp(0.24, 0.88, i / 14);
    seamEdge.push([shieldHalfWidth(y) - 0.002, y, shieldEdgeZ(y) + 0.002]);
  }
  bin.addPair('gap', pipe(seamEdge, 0.0032, 20));
  bin.addPair('silver', drum([0.175, 0.245, -0.325], 0.0055, 0.006));
}

export function addFrontBody(bin: ScooterBin): void {
  addOuterShield(bin);
  addEmblem(bin);
  addInnerShield(bin);
}
