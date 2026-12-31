import { curve, lerp, smooth } from '../loft/curves';
import { CENTER } from '../loft/cutting';
import { carve, convexUY, gridPatch, Patch, split } from '../loft/patch';
import { blob, box } from '../loft/primitives';
import { ScooterBin } from './materials';
import { barrel, creasedPatch, pipe, Point3, raisePair } from './parts';
import {
  bandBottomY,
  bandHalfWidth,
  bandTopY,
  bodyHalfWidth,
  bodySquareness,
  bodyTopY,
  TAIL_Z,
} from './shape';

const FRONT_Z = -0.34;

/** Z stations packed around the steep seat-pod face and sweeping rear haunch. */
const STATIONS: number[] = [
  ...Array.from({ length: 12 }, (_, i) => lerp(FRONT_Z, -0.01, i / 11)),
  ...Array.from({ length: 24 }, (_, i) => lerp(0, 0.08, i / 23)),
  ...Array.from({ length: 64 }, (_, i) => lerp(0.09, TAIL_Z, i / 63)),
];

/** Upper body point at section angle (0 = boomerang edge, PI/2 = crest) with crisp character lines. */
function upperPoint(z: number, angle: number): [number, number] {
  const e = 2 / bodySquareness(z);
  const base = bandTopY(z);
  const cos = Math.max(0, Math.cos(angle));
  const sin = Math.sin(angle);
  let x = angle >= Math.PI / 2 - 1e-6 ? 0 : bodyHalfWidth(z) * cos ** e;
  const y = base + Math.max(0, bodyTopY(z) - base) * sin ** e;

  // Crisp automotive character lines matching the official JOG Sweet 100 studio shot:
  // 1. Recessed dark side-pocket channel sweeping diagonally above the boomerang
  const pocketZ = smooth(0.07, 0.16, z) * smooth(0.56, 0.36, z);
  const pocketBand = Math.exp(-(((angle - 0.22) / 0.15) ** 2));
  x -= 0.015 * pocketZ * pocketBand * (x > 0.01 ? 1 : 0);

  // 2. Crisp blade-like upper haunch shoulder ridge sweeping cleanly back into the sharp tail wing
  const haunchZ = smooth(0.16, 0.34, z) * smooth(TAIL_Z + 0.06, 0.68, z);
  const haunchCrease = Math.exp(-(((angle - 0.58) / 0.21) ** 2));
  x += 0.017 * haunchZ * haunchCrease * (x > 0.01 ? 1 : 0);

  return [Math.max(0, x), y];
}

/** Seat pod, side covers and tail with sharp automotive character creases; surface coordinate u = z. */
function buildUpperSkin(): Patch {
  const rows = 49;
  // Crease along j = 16 (recessed pocket lip) & j = 30 (upper painted blade shoulder ridge)
  return creasedPatch(
    STATIONS.length,
    rows,
    (i, j) => {
      const z = STATIONS[i];
      const [x, y] = upperPoint(z, (j / (rows - 1)) * (Math.PI / 2));
      return [x, y, z, z, y];
    },
    [0, 0.32, 0.36],
    { creaseJ: [16, 30] }
  );
}

function addUpperBody(bin: ScooterBin): void {
  // Razor-crisp painted rear blade panel sweeping from a sharp spear tip back into the tail
  const wedgeField = (_x: number, y: number, z: number) => {
    const lowerCurve = 0.44 + (z - 0.13) * 0.355 - Math.sin(smooth(0.15, 0.68, z) * Math.PI) * 0.022;
    return Math.max(lowerCurve - y, 0.125 + (y - 0.44) * 0.88 - z, 0.14 - z);
  };
  const wedge = split(buildUpperSkin(), wedgeField);
  const seam = split(wedge.outside, (x, y, z) => wedgeField(x, y, z) - 0.005);
  bin.addPair('gap', seam.inside);
  raisePair(bin, 'paint', wedge.inside, 0.0065);

  // Subtle metallic chrome side emblem slash along the painted rear blade (JOG Sweet styling)
  const badgePts: Point3[] = [
    [bodyHalfWidth(0.56) + 0.012, 0.678, 0.56],
    [bodyHalfWidth(0.62) + 0.012, 0.696, 0.62],
    [bodyHalfWidth(0.68) + 0.010, 0.71, 0.68],
  ];
  bin.addPair('chrome', pipe(badgePts, 0.0036, 12));

  let pod = seam.outside;
  // Three crisp V-angled recessed intake louver slots on the front under-seat shroud
  for (let k = 0; k < 3; k++) {
    const y = 0.368 + k * 0.034;
    const z = 0.044 + k * 0.005;
    const slot = carve(
      pod,
      convexUY([
        [z, y],
        [z + 0.068, y + 0.015],
        [z + 0.074, y + 0.027],
        [z + 0.005, y + 0.014],
      ])
    );
    raisePair(bin, 'gap', slot.inside, -0.0065);
    pod = slot.outside;
  }
  bin.addPair('clad', pod);

  // Crisp recessed dark flank accent trim moulding tucked below the painted spear
  const pocketTrim: Point3[] = [
    [0.184, 0.34, 0.17],
    [0.197, 0.392, 0.27],
    [0.205, 0.445, 0.37],
    [0.195, 0.486, 0.45],
  ];
  bin.addPair('plastic', pipe(pocketTrim, 0.0072, 22));
}

/**
 * Continuous satin-silver lower boomerang skirt with a sharp automotive mid-shoulder crease,
 * taut lower undercut and crisp top step sweeping smoothly from the front apron to the sharp tail.
 */
function addBoomerang(bin: ScooterBin): void {
  const wallRows = 12;
  const rows = wallRows + 5;
  // Hard creases at j = 5 (sharp side character line) & j = 11 (crisp upper boomerang shelf edge)
  bin.addPair(
    'skirt',
    creasedPatch(
      STATIONS.length,
      rows,
      (i, j) => {
        const z = STATIONS[i];
        const y0 = bandBottomY(z);
        const y1 = bandTopY(z);
        const width = bandHalfWidth(z);
        if (j < wallRows) {
          const t = j / (wallRows - 1);
          // Taut triangular-bevelled ridge peaking cleanly at t = 5/11 (~0.45) instead of a soft tube
          const ridge = (1 - Math.abs(t - 0.455) / 0.545) ** 1.15 * 0.014;
          const lowerTuck = 0.038 * (1 - t) ** 1.9;
          const upperBevel = 0.006 * t ** 4;
          return [width + ridge - lowerTuck - upperBevel, lerp(y0, y1 - 0.004, t), z, z, t];
        }
        const t = (j - wallRows + 1) / 5;
        return [
          lerp(width - 0.006, bodyHalfWidth(z) - 0.005, t),
          y1 - 0.004 * (1 - Math.sin(t * Math.PI * 0.5)),
          z,
          z,
          1 + t,
        ];
      },
      [0, 0.22, 0.22],
      { creaseJ: [5, 11] }
    )
  );

  // Crisp black shadow reveal seam along the boomerang's upper shoulder
  const topLine: Point3[] = Array.from({ length: 24 }, (_, k) => {
    const z = lerp(-0.32, TAIL_Z - 0.01, k / 23);
    return [bandHalfWidth(z) - 0.005, bandTopY(z) - 0.001, z];
  });
  bin.addPair('gap', pipe(topLine, 0.0028, 36));

  // Molded floorboard under-belly pan
  bin.addPair(
    'plastic',
    gridPatch(
      3,
      22,
      (i, j) => {
        const z = lerp(FRONT_Z - 0.05, 0.24, j / 21);
        const w = i / 2;
        const drop = (1 - w * w) * 0.008;
        return [w * (bandHalfWidth(z) - 0.03), bandBottomY(z) + 0.004 - drop, z, 0, 0];
      },
      [0, 0.5, 0]
    )
  );
}

const seatHalfWidth = curve([
  [-0.048, 0.014],
  [-0.03, 0.068],
  [-0.005, 0.102],
  [0.06, 0.122],
  [0.16, 0.144],
  [0.29, 0.156],
  [0.43, 0.148],
  [0.56, 0.12],
  [0.64, 0.088],
  [0.685, 0.034],
]);
const seatTopY = curve([
  [-0.048, 0.636],
  [-0.03, 0.686],
  [-0.005, 0.72],
  [0.06, 0.748],
  [0.14, 0.758],
  [0.25, 0.764],
  [0.35, 0.794],
  [0.45, 0.822],
  [0.56, 0.828],
  [0.645, 0.814],
  [0.685, 0.792],
]);
const seatBaseY = (z: number) => Math.max(0.608, bodyTopY(z) - 0.024 - 0.036 * smooth(0.45, 0.2, z));

/** Plush contoured two-up saddle with rounded bolsters, rider scoop, pillion tier & stitch seam. */
function addSeat(bin: ScooterBin): void {
  const rows = 24;
  const start = -0.048;
  const end = 0.685;
  const at = (i: number) => lerp(start, end, 0.5 - 0.5 * Math.cos((i / 51) * Math.PI));
  bin.addPair(
    'seat',
    gridPatch(
      52,
      rows,
      (i, j) => {
        const z = at(i);
        const angle = (j / (rows - 1)) * (Math.PI / 2);
        const base = seatBaseY(z);
        const x = j === rows - 1 ? 0 : seatHalfWidth(z) * Math.cos(angle) ** 0.54;
        const crown = Math.sin(angle) ** 0.72;
        return [x, base + (seatTopY(z) - base) * crown, z, z, j];
      },
      [0, 0.6, 0.3]
    )
  );
  for (const z of [start, end]) {
    bin.add(
      'seat',
      blob(
        [0, (seatBaseY(z) + seatTopY(z)) / 2, z],
        [seatHalfWidth(z), (seatTopY(z) - seatBaseY(z)) / 2, 0.01],
        0.78,
        10
      )
    );
  }
  const edge = Array.from({ length: 18 }, (_, k): Point3 => {
    const z = lerp(-0.01, 0.65, k / 17);
    return [seatHalfWidth(z) + 0.001, seatBaseY(z) + 0.005, z];
  });
  bin.addPair('plastic', pipe(edge, 0.0052, 44));

  const stitchZ = 0.315;
  const stitchPts: Point3[] = Array.from({ length: 12 }, (_, k) => {
    const angle = (k / 11) * (Math.PI / 2);
    const base = seatBaseY(stitchZ);
    const x = seatHalfWidth(stitchZ) * Math.cos(angle) ** 0.54;
    const y = base + (seatTopY(stitchZ) - base) * Math.sin(angle) ** 0.72 + 0.0015;
    return [x, y, stitchZ];
  });
  bin.addPair('gap', pipe(stitchPts, 0.0022, 18));
}

const TAIL_BOTTOM = bandTopY(TAIL_Z);

/**
 * Evaluates a point on the SHARP, PROTRUDING V-WEDGE tail lamp prism (not a rounded hemisphere!):
 * - Top brow juts sharply backward to a crisp pointed overhang apex (0, 0.806, 0.912)
 * - Rear face slopes aggressively DOWNWARD & FORWARD (undercutting inward to z = 0.818 at bottom)
 * - Sweeps sharply forward in a V-wedge from the hard central keel (x = 0) to pointed side wings!
 * - Crisp horizontal facet step at h = 0.44 separating the proud ruby brake prism from the lower clear crystal lens!
 */
function tailPrismPoint(w: number, h: number, inset = 0): [number, number, number] {
  // Base rear profile at TAIL_Z
  const angle = h * (Math.PI / 2);
  const [edgeX, baseY] = upperPoint(TAIL_Z, angle);
  const x = edgeX * w * (1 - inset * 0.65);

  // Top overhang pitches slightly upward at the sharp central point; bottom stays flush with under-tail
  const apexLift = Math.pow(h, 2.2) * (1 - w * 0.85) * 0.012;
  const y = baseY + apexLift;

  // Sharp V-wedge projection: juts farthest at TOP-CENTRE (h=1, w=0 -> +0.112m!),
  // undercuts sharply FORWARD as h drops toward 0 (+0.022m), and sweeps cleanly in a sharp V as w -> 1!
  const vSweep = Math.pow(1 - w, 1.08);
  const topOverhang = lerp(0.022, 0.112, Math.pow(h, 0.88));
  // Subtle crisp horizontal prism step right at the ruby/clear boundary (h ~ 0.44)
  const stepLip = h > 0.44 ? 0.008 * smooth(0.44, 0.48, h) * (1 - w * 0.7) : 0;
  const z = TAIL_Z + (topOverhang + stepLip) * vSweep - inset;

  return [x, y, z];
}

/**
 * Commercial-grade sharp protruding arrowhead tail lamp cluster (Jog Sweet 100 & Jog R geometry):
 * - Hard-creased central V-keel, razor-sharp cantilevered top brow overhang, aggressive forward undercut
 * - Upper protruding ruby-red faceted brake prism over glowing red core
 * - Lower & flanking crystal-clear angular turn-signal prism over deep chrome multi-reflectors & amber bulbs
 */
function addTailLamp(bin: ScooterBin): void {
  const cols = 30;
  const rows = 32;
  const stepRow = 14; // h = 14/31 ~ 0.45 -> hard horizontal crease between ruby upper & clear lower prism!

  // 1. Sharp cantilevered painted top overhang brow cap bridging the tail cowl out to the lamp apex!
  const browSteps = 16;
  bin.addPair(
    'paint',
    creasedPatch(
      browSteps + 1,
      4,
      (i, j) => {
        const w = i / browSteps;
        const v = j / 3;
        const [ex, ey] = upperPoint(TAIL_Z, Math.PI / 2);
        // Inner edge sits flush at TAIL_Z; outer sharp peak meets the tail lamp top edge!
        const [tx, ty, tz] = tailPrismPoint(w, 1.0, 0);
        const sx = lerp(ex * w, tx, v);
        const sy = lerp(ey, ty + 0.002, v);
        const sz = lerp(TAIL_Z - 0.008, tz + 0.001, v);
        return [sx, sy, sz, sx, sy];
      },
      [0, 0.72, 0.82],
      { hardCenterline: true, creaseJ: [2] }
    )
  );

  // 2. Main hard-creased sharp V-wedge tail lamp surface (surface coords: u = x, v = y)
  const prismSurface = (inset: number) =>
    creasedPatch(
      cols,
      rows,
      (i, j) => {
        const w = i / (cols - 1);
        const h = j / (rows - 1);
        const [x, y, z] = tailPrismPoint(w, h, inset);
        return [x, y, z, x, y];
      },
      [0, 0.68, 0.65],
      { hardCenterline: true, creaseJ: [stepRow] }
    );

  // Black perimeter housing rim & deep faceted chrome multi-reflector cavity behind the crystal lenses
  bin.addPair('gap', prismSurface(0.004));
  bin.addPair('reflectorBowl', prismSurface(0.016));

  // Carve the sharp upper arrowhead ruby-red brake prism vs lower/flanking clear crystal turn signals
  const outerFace = prismSurface(0);
  const rubyOutline: [number, number][] = [
    [CENTER, 0.818],
    [0.048, 0.808],
    [0.074, 0.735],
    [0.056, 0.692],
    [CENTER, 0.686],
  ];
  const red = carve(outerFace, convexUY(rubyOutline));
  const innerRed = carve(prismSurface(0.007), convexUY(rubyOutline));

  // Glowing inner brake core + crisp raised ruby-red crystal lens prism
  bin.addPair('lampRed', innerRed.inside);
  raisePair(bin, 'rubyLens', red.inside, 0.0055);

  // Crystal-clear angular lower & flanking turn-signal covers
  raisePair(bin, 'lens', red.outside, 0.0025);

  // Crisp V-angled chrome divider bar right along the horizontal step crease
  const barPts: Point3[] = Array.from({ length: 10 }, (_, k) => {
    const [x, y, z] = tailPrismPoint((k / 9) * 0.68, 0.44, 0.004);
    return [x, y, z];
  });
  bin.addPair('chrome', pipe(barPts, 0.0038, 16));

  // Glowing amber indicator bulbs & chrome reflector cups tucked sharply behind the clear side wings
  const [ax, ay, az] = tailPrismPoint(0.62, 0.24, 0.012);
  bin.addPair('amber', blob([ax, ay, az], [0.01, 0.013, 0.01], 1, 10));
  bin.addPair('chrome', blob([ax * 0.96, ay, az - 0.007], [0.015, 0.016, 0.006], 0.8, 8));
}

/**
 * Sharp recessed under-tail cavity, bevelled reflector, plate-lamp hood & sharp V-spine
 * faceted rear splash mudguard (matching Jog Sweet 100 & Jog R sharp tail silhouette!).
 */
function addUnderTail(bin: ScooterBin): void {
  bin.addPair(
    'clad',
    creasedPatch(
      12,
      14,
      (i, j) => {
        const w = i / 11;
        const t = j / 13;
        const width = lerp(bandHalfWidth(TAIL_Z) - 0.004, 0.104, t);
        const keel = (1 - w) * 0.022;
        return [
          width * w,
          lerp(TAIL_BOTTOM + 0.004, 0.452, t),
          TAIL_Z + keel - 0.014 * t,
          0,
          0,
        ];
      },
      [0, 0.52, 0.55],
      { hardCenterline: true }
    )
  );

  // Recessed rectangular red rear reflector inside a crisp black housing
  bin.add('plastic', box([0.094, 0.036, 0.014], [0, 0.562, TAIL_Z + 0.019], 0.1));
  bin.add('reflector', box([0.08, 0.024, 0.008], [0, 0.562, TAIL_Z + 0.026], 0.1));
  // Sharp overhanging license-plate lamp brow hood
  bin.add('plastic', box([0.072, 0.018, 0.028], [0, 0.532, TAIL_Z + 0.026], -0.22));

  // Sharp, faceted, V-spined tapered rear splash mudguard angling aggressively backward (~30 deg)
  const flapWidth = curve([
    [0, 0.076],
    [0.35, 0.068],
    [0.72, 0.056],
    [0.92, 0.044],
    [1, 0.018],
  ]);
  for (const back of [0, 0.007]) {
    bin.addPair(
      'clad',
      creasedPatch(
        11,
        18,
        (i, j) => {
          const w = i / 10;
          const t = j / 17;
          // Crisp V-ridge spine down x = 0 + angled side bevel wings (Jog R / Sweet sharp fender)
          const vSpine = (1 - w) * 0.018;
          const wingDrop = w > 0.72 ? (w - 0.72) * 0.026 : 0;
          return [
            flapWidth(t) * w,
            lerp(0.478, 0.214, t),
            TAIL_Z + 0.006 + 0.105 * t + vSpine - wingDrop - back,
            0,
            0,
          ];
        },
        [0, 0.35, back ? 1.3 : 0.45],
        { hardCenterline: true, creaseI: [7] }
      )
    );
  }
  const flapEdge: Point3[] = Array.from({ length: 14 }, (_, k) => {
    const t = k / 13;
    return [flapWidth(t), lerp(0.478, 0.214, t), TAIL_Z + 0.006 + 0.105 * t - 0.008];
  });
  bin.addPair('clad', pipe(flapEdge, 0.004, 18));
}

/** Flowing upswept tubular pillion grab rail sweeping cleanly to the sharp rear tail tip. */
function addGrabRail(bin: ScooterBin): void {
  const half: Point3[] = [
    [0.148, 0.692, 0.41],
    [0.152, 0.73, 0.46],
    [0.146, 0.782, 0.575],
    [0.126, 0.828, 0.7],
    [0.088, 0.858, 0.805],
    [0.036, 0.868, 0.848],
  ];
  const mirrored = half.map(([x, y, z]): Point3 => [-x, y, z]).reverse();
  bin.add('silver', pipe([...half, ...mirrored], 0.0102, 76));

  const inner: Point3[] = [
    [0.112, 0.844, 0.75],
    [0.098, 0.808, 0.71],
    [0.07, 0.794, 0.685],
    [0.032, 0.798, 0.735],
    [0, 0.8, 0.752],
  ];
  bin.add(
    'silver',
    pipe(
      [...inner, ...inner.slice(0, -1).map(([x, y, z]): Point3 => [-x, y, z]).reverse()],
      0.0082,
      48
    )
  );
  bin.addPair('chrome', barrel([0.07, 0.8, 0.685], [0.07, 0.812, 0.685], 0.008, 0.007, 10));
  bin.addPair('plastic', blob([0.147, 0.692, 0.41], [0.014, 0.014, 0.02], 0.7, 8));
}

export function addRearBody(bin: ScooterBin): void {
  addUpperBody(bin);
  addBoomerang(bin);
  addSeat(bin);
  addTailLamp(bin);
  addUnderTail(bin);
  addGrabRail(bin);
}
