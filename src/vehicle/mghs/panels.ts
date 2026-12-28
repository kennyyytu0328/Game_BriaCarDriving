import { curve } from '../loft/curves';
import {
  Band, Bin, cabinRect, CENTER, convexUV, cutGap, cutGapLoop, cutWheelArches, insertLenses, Outline, raise,
} from '../loft/cutting';
import { carve, convexUY, extrude, Field, join, Patch, split } from '../loft/patch';
import { BODY_U, bodyUAtZ, buildCabin, buildLowerBody, CABIN_U, WHEEL } from './shape';

const CLAD_RING_RADIUS = 0.462;
const CLAD_THICKNESS = 0.012;

/** Outline given as distance from the rear centre instead of the front centre. */
const fromRear = (points: Outline): Outline => points.map(([d, y]) => [BODY_U - d, y]);
const rear = (d: number) => CABIN_U - d;

/** Cuts bars along each field (|field| < halfBar) out of a recessed floor and raises them. */
function addBars(bin: Bin, floor: Patch, fields: Field[], halfBar: number, height: number): void {
  let rest = floor;
  const bars: Patch[] = [];
  for (const d of fields) {
    const bar = carve(rest, [(...s) => d(...s) - halfBar, (...s) => -d(...s) - halfBar]);
    if (!bar.inside.idx.length) continue;
    bars.push(bar.inside);
    rest = bar.outside;
  }
  bin.addPair('gap', rest);
  bin.addPair('gloss', raise(bin, 'gloss', join(bars), height));
}

// --- Front -------------------------------------------------------------------

/** Large hexagonal grille filled with fanned vertical blades. */
function buildGrille(bin: Bin, body: Patch): Patch {
  const outline: Outline = [
    [CENTER, 0.838], [0.34, 0.822], [0.5, 0.735], [0.605, 0.61], [0.595, 0.565], [0.5, 0.53], [CENTER, 0.52],
  ];
  const cut = carve(body, convexUY(outline));
  const frame = carve(cut.inside, convexUY(outline, 0.014));
  bin.addPair('gloss', raise(bin, 'gloss', frame.outside, 0.008));

  const floor = raise(bin, 'gap', frame.inside, -0.05);
  const blades = Array.from({ length: 17 }, (_, i): Field => {
    const u0 = (i + 0.5) * 0.037;
    return (_x, y, _z, u) => u - u0 * (1 - 0.55 * (y - 0.6));
  });
  addBars(bin, floor, blades, 0.0085, 0.044);
  return cut.outside;
}

/** Slim swept headlamp with segmented daytime running lights. */
function buildHeadlamp(bin: Bin, body: Patch): Patch {
  const lamp = carve(body, convexUY([
    [0.47, 0.808], [0.53, 0.832], [0.8, 0.868], [1.12, 0.895], [1.16, 0.872], [1.06, 0.79], [0.94, 0.772], [0.62, 0.778],
  ]));
  let housing = raise(bin, 'gloss', lamp.inside, -0.008);
  const segments = Array.from({ length: 5 }, (_, i): Outline => {
    const u = 0.66 + i * 0.085;
    const top = 0.834 + i * 0.008;
    return [[u, 0.797], [u + 0.04, top], [u + 0.062, top + 0.001], [u + 0.022, 0.797]];
  });
  housing = insertLenses(bin, 'lampWhite', housing, [
    [[0.53, 0.812], [0.545, 0.82], [0.8, 0.852], [0.8, 0.843]],
    [[0.8, 0.843], [0.8, 0.852], [1.1, 0.88], [1.1, 0.871]],
    ...segments,
  ]);
  bin.addPair('gloss', housing);
  return lamp.outside;
}

/** Corner air intake with a vertical blade, set in the gunmetal band that surrounds the grille. */
function buildCornerIntake(bin: Bin, body: Patch): Patch {
  const intake = carve(body, convexUY([[0.71, 0.54], [0.98, 0.6], [1.0, 0.445], [0.75, 0.43]]));
  const floor = raise(bin, 'gloss', intake.inside, -0.035);
  const mesh = [0.46, 0.488, 0.516, 0.544, 0.572].map((y0): Field => (_x, y) => y - y0);
  addBars(bin, floor, mesh, 0.005, 0.014);

  const blade = carve(intake.outside, convexUY([[0.995, 0.655], [1.015, 0.66], [1.045, 0.43], [1.02, 0.425]]));
  bin.addPair('satin', raise(bin, 'satin', blade.inside, 0.012));
  let rest = blade.outside;
  const band: Outline[] = [
    [[CENTER, 0.866], [0.35, 0.85], [0.6, 0.745], [0.66, 0.6], [0.6, 0.5], [CENTER, 0.488]],
    [[0.58, 0.754], [0.8, 0.728], [1.02, 0.672], [1.062, 0.42], [0.76, 0.405], [0.58, 0.5]],
  ];
  const pieces = band.map((outline) => {
    const parts = carve(rest, convexUY(outline));
    rest = parts.outside;
    return parts.inside;
  });
  bin.addPair('pillar', raise(bin, 'pillar', join(pieces), 0.005));
  return rest;
}

function buildFrontFascia(bin: Bin, body: Patch): Patch {
  let rest = buildHeadlamp(bin, body);
  rest = buildGrille(bin, rest);
  rest = buildCornerIntake(bin, rest);

  // Lower intake with a square mesh
  const intake = carve(rest, convexUY([[CENTER, 0.492], [0.54, 0.502], [0.7, 0.29], [CENTER, 0.29]]));
  const floor = raise(bin, 'gloss', intake.inside, -0.04);
  const rows = [0.33, 0.37, 0.41, 0.45].map((y0): Field => (_x, y) => y - y0);
  const columns = Array.from({ length: 10 }, (_, i): Field => (_x, _y, _z, u) => u - (i + 0.5) * 0.066);
  addBars(bin, floor, [...rows, ...columns], 0.005, 0.018);

  // Hood shutline above the grille
  const hoodLine = curve([[0, 0.888], [0.3, 0.876], [0.56, 0.838]]);
  return cutGap(bin, intake.outside, (_x, y, _z, u) => y - hoodLine(u), [
    (_x, _y, _z, u) => u - 0.555,
    (_x, _y, _z, _u, v) => v - 1.5,
  ]);
}

// --- Lower cladding ----------------------------------------------------------

/** Top edge of the black lower trim, rising around the exhaust pods at the rear. */
function claddingEdge(): (u: number) => number {
  const knots: Outline = [
    [0, 0.3], [0.7, 0.3], [bodyUAtZ(-1.8), 0.325], [bodyUAtZ(-0.9), 0.33], [bodyUAtZ(0.9), 0.375],
    [bodyUAtZ(1.8), 0.4],
    ...fromRear([[0.92, 0.385], [0.79, 0.478], [0.55, 0.478], [0.47, 0.41], [0, 0.41]]),
  ];
  return (u) => {
    let i = 0;
    while (i < knots.length - 2 && u > knots[i + 1][0]) i++;
    const t = Math.min(1, Math.max(0, (u - knots[i][0]) / (knots[i + 1][0] - knots[i][0])));
    return knots[i][1] + (knots[i + 1][1] - knots[i][1]) * t;
  };
}

/** Gloss-black pod holding the reflector and the chrome-framed exhaust outlet. */
function buildExhaustPod(bin: Bin, clad: Patch): Patch {
  const pod = carve(clad, convexUY(fromRear([
    [0.45, 0.345], [0.545, 0.468], [0.785, 0.468], [0.9, 0.385], [0.88, 0.25], [0.6, 0.225],
  ])));
  const housing = insertLenses(bin, 'reflector', raise(bin, 'gloss', pod.inside, 0.006), [
    fromRear([[0.565, 0.418], [0.585, 0.447], [0.775, 0.447], [0.79, 0.418]]),
  ]);
  const outline = fromRear([[0.565, 0.352], [0.6, 0.372], [0.82, 0.366], [0.855, 0.33], [0.835, 0.275], [0.645, 0.268]]);
  const outlet = carve(housing, convexUY(outline));
  const hole = carve(outlet.inside, convexUY(outline, 0.013));
  bin.addPair('satin', raise(bin, 'satin', hole.outside, 0.012));
  bin.addPair('gap', raise(bin, 'gloss', hole.inside, -0.06));
  bin.addPair('gloss', outlet.outside);
  return pod.outside;
}

function buildCladding(bin: Bin, body: Patch): Patch {
  const edge = claddingEdge();
  const parts = split(body, (_x, y, z, u) =>
    Math.min(
      y - edge(u),
      Math.hypot(y - WHEEL.radius, z - WHEEL.frontZ) - CLAD_RING_RADIUS,
      Math.hypot(y - WHEEL.radius, z - WHEEL.rearZ) - CLAD_RING_RADIUS
    )
  );
  let clad = buildExhaustPod(bin, raise(bin, 'clad', parts.inside, CLAD_THICKNESS));

  // Front splitter blade
  const lip = carve(clad, convexUY([[CENTER, 0.236], [CENTER, 0.262], [0.72, 0.262], [0.78, 0.236]]));
  bin.addPair('gloss', raise(bin, 'gloss', lip.inside, 0.016));
  // Skid-plate recess between the exhausts
  const skid = carve(lip.outside, convexUY(fromRear([[CENTER, 0.25], [CENTER, 0.36], [0.38, 0.36], [0.44, 0.25]])));
  bin.addPair('clad', raise(bin, 'clad', skid.inside, -0.014));
  clad = skid.outside;
  bin.addPair('clad', clad);
  return parts.outside;
}

// --- Rear --------------------------------------------------------------------

/** Two-piece tail lamp: twin blades on the tailgate, forked light guide on the quarter panel. */
function buildTailLamp(bin: Bin, body: Patch): Patch {
  const gate = carve(body, convexUY(fromRear([[0.35, 1.034], [0.654, 1.118], [0.654, 0.94], [0.42, 0.968]])));
  const gateHousing = insertLenses(bin, 'lampRed', raise(bin, 'gloss', gate.inside, 0.006), [
    fromRear([[0.4, 1.024], [0.4, 1.032], [0.648, 1.058], [0.648, 1.038]]),
    fromRear([[0.425, 0.985], [0.42, 0.997], [0.648, 1.0], [0.648, 0.98]]),
  ]);
  bin.addPair('lampSmoke', gateHousing);

  const quarter = carve(gate.outside, convexUY(fromRear([
    [0.662, 1.12], [0.88, 1.146], [1.0, 1.143], [1.06, 1.122], [1.095, 1.07], [1.085, 1.01], [1.03, 0.95], [0.92, 0.922], [0.8, 0.915], [0.662, 0.938],
  ])));
  const housing = insertLenses(bin, 'lampRed', raise(bin, 'gloss', quarter.inside, 0.006), [
    // Fork arms continuing the twin blades
    fromRear([[0.668, 1.04], [0.668, 1.062], [0.785, 1.118], [0.83, 1.12], [0.83, 1.105]]),
    fromRear([[0.668, 0.98], [0.668, 1.002], [0.83, 0.962], [0.83, 0.942], [0.79, 0.94]]),
    // Upright light guides
    fromRear([[0.832, 0.945], [0.846, 1.12], [0.895, 1.122], [0.885, 0.95]]),
    fromRear([[0.925, 0.96], [0.935, 1.118], [0.985, 1.114], [1.012, 1.06], [0.985, 0.978]]),
  ]);
  bin.addPair('lampSmoke', housing);
  return quarter.outside;
}

function buildRearFascia(bin: Bin, body: Patch): Patch {
  let rest = buildTailLamp(bin, body);

  // Number-plate recess in the tailgate
  const recess = carve(rest, convexUY(fromRear([[CENTER, 1.02], [0.3, 1.02], [0.37, 0.8], [CENTER, 0.8]])));
  bin.addPair('paint', raise(bin, 'paint', recess.inside, -0.014));

  // Air-curtain slot at the bumper corner
  const slot = carve(recess.outside, convexUY(fromRear([[0.955, 0.6], [0.985, 0.6], [1.0, 0.46], [0.975, 0.45]])));
  bin.addPair('gap', raise(bin, 'gloss', slot.inside, -0.025));

  // Tailgate shutline
  rest = cutGapLoop(bin, slot.outside, fromRear([
    [CENTER, 1.4], [0.678, 1.4], [0.658, 1.03], [0.645, 0.8], [0.625, 0.7], [0.59, 0.655], [0.54, 0.64], [CENTER, 0.632],
  ]));
  return rest;
}

function cutBodySeams(bin: Bin, body: Patch): Patch {
  const onSide: Field = (_x, _y, _z, _u, v) => v - 2;
  const frontDoor = curve([[0.3, -0.83], [0.6, -0.85], [0.85, -0.84], [1.1, -0.78]]);
  const middle = curve([[0.3, 0.11], [0.7, 0.12], [1.15, 0.1]]);
  const rearDoor = curve([[0.6, 0.86], [0.75, 0.93], [0.92, 1.02], [1.15, 1.08]]);
  let rest = body;
  for (const [line, z0] of [[frontDoor, -0.83], [middle, 0.11], [rearDoor, 0.96]] as const) {
    rest = cutGap(bin, rest, (_x, y, z) => z - line(y), [onSide, (_x, _y, z) => Math.abs(z - z0) - 0.4]);
  }

  // Hood edge along the top of the fenders
  const hoodEdge = curve([[-1.95, 0.7], [-1.7, 0.765], [-1.4, 0.795], [-1.0, 0.8]]);
  rest = cutGap(bin, rest, (x, _y, z) => x - hoodEdge(z), [
    (_x, _y, _z, _u, v) => 0.92 - v,
    (_x, _y, z) => z + 1.0,
    (_x, _y, z) => -2.0 - z,
  ]);

  // Round charge / fuel flap on the rear quarter
  const centre = bodyUAtZ(1.5);
  return cutGapLoop(bin, rest, Array.from({ length: 20 }, (_, i): [number, number] => {
    const angle = (i / 20) * Math.PI * 2;
    return [centre + 0.075 * Math.cos(angle), 0.955 + 0.075 * Math.sin(angle)];
  }));
}

/** Drops the hidden deck below the cabin so the interior is visible through the glass. */
function openCabinFloor(body: Patch): Patch {
  return carve(body, [
    (_x, _y, _z, _u, v) => 2 - v,
    (_x, _y, z) => -0.88 - z,
    (_x, _y, z) => z - 1.9,
    (x) => x - 0.72,
    // Narrower at the front, staying inside the A-pillar base
    (x, _y, z) => x - 0.6 - (z + 0.88) * 0.86,
  ]).outside;
}

export function buildBodyPanels(bin: Bin): void {
  let body = cutWheelArches(bin, openCabinFloor(buildLowerBody()), WHEEL);
  body = buildCladding(bin, body);
  body = buildFrontFascia(bin, body);
  body = buildRearFascia(bin, body);
  bin.addPair('paint', cutBodySeams(bin, body));
}

// --- Greenhouse --------------------------------------------------------------

const WINDSHIELD: [Band, Band] = [[CENTER, 0.69], [0.05, 0.925]];
const HATCH: [Band, Band] = [[rear(0.615), CABIN_U + 1], [0.09, 0.84]];
/** Side glass opening: the tail end comes to a point, giving the kicked-up quarter window. */
const DAYLIGHT: Outline = [
  [0.79, 0.02], [0.79, 0.3], [0.83, 0.91], [rear(1.24), 0.91], [rear(1.08), 0.68], [rear(1.05), 0.58], [rear(1.08), 0.48], [rear(1.36), 0.02],
];
const DAYLIGHT_FRAME = 0.022;

export function buildCabinPanels(bin: Bin): void {
  let shell = buildCabin();
  const take = (fields: Field[]): Patch => {
    const parts = carve(shell, fields);
    shell = parts.outside;
    return parts.inside;
  };

  // Windshield with black ceramic border
  const windshield = carve(take(cabinRect([CENTER, 0.72], [-1, 0.965])), cabinRect(...WINDSHIELD));
  bin.addPair('glass', windshield.inside);
  bin.addPair('gloss', windshield.outside);

  // Side windows, split by the pillars
  const pane = convexUV(DAYLIGHT, DAYLIGHT_FRAME);
  let frame = take(convexUV(DAYLIGHT));
  for (const [u0, u1] of [[0.8, 1.81], [1.885, 2.64], [2.665, CABIN_U]] as Band[]) {
    const parts = carve(frame, [...pane, (_x, _y, _z, u) => u0 - u, (_x, _y, _z, u) => u - u1]);
    bin.addPair('glass', parts.inside);
    frame = parts.outside;
  }
  bin.addPair('gloss', raise(bin, 'gloss', frame, 0.004));

  // Hatch glass in a wide black surround
  const hatch = carve(take(cabinRect([rear(0.7), CABIN_U + 1], [0.03, 1.0])), cabinRect(...HATCH));
  bin.addPair('glass', hatch.inside);
  bin.addPair('gloss', hatch.outside);

  // Panoramic sunroof
  bin.addPair('gloss', take([
    (_x, _y, _z, _u, v) => 1.5 - v,
    (x) => x - 0.42,
    (_x, _y, z) => -0.12 - z,
    (_x, _y, z) => z - 1.05,
  ]));
  bin.addPair('paint', shell);
}

/** Low-detail inside of the shell: visible through the glass, hides see-through back faces. */
export function buildLining(bin: Bin): void {
  let roof = buildCabin(2);
  for (const fields of [cabinRect(...WINDSHIELD), convexUV(DAYLIGHT, DAYLIGHT_FRAME), cabinRect(...HATCH)]) {
    roof = carve(roof, fields).outside;
  }
  // Only the stretch around the cabin can be seen from outside
  const tub = carve(openCabinFloor(buildLowerBody(2)), [
    (_x, _y, z) => -1.25 - z,
    (_x, _y, z) => z - 1.96,
  ]).inside;
  for (const half of [tub, roof]) bin.addPair('lining', extrude(half, -0.012).top);
}
