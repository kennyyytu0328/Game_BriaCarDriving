import { carve, convexUY, extrude, Field, join, PartBin, Patch, split } from './patch';
import { BODY_U, bodyUAtZ, buildCabin, buildLowerBody, CABIN_U, curve, WHEEL } from './shape';
import { BriaMaterialKey } from './materials';

type Bin = PartBin<BriaMaterialKey>;
type Outline = [number, number][];

const GAP_HALF_WIDTH = 0.003;
const CLAD_RING_RADIUS = 0.468;
const CLAD_THICKNESS = 0.014;
/** Outlines that touch the centreline start slightly past it so no edge is cut there. */
const CENTER = -0.1;

/** Outline given as distance from the rear centre instead of the front centre. */
const fromRear = (points: Outline): Outline => points.map(([d, y]) => [BODY_U - d, y]);

/** Raised (or recessed) panel: pushes the surface out and adds its side walls. */
function raise(bin: Bin, key: BriaMaterialKey, p: Patch, distance: number, wallKey = key): Patch {
  const { top, walls } = extrude(p, distance);
  bin.addPair(wallKey, walls);
  return top;
}

/** Cuts a thin shutline along `g = 0` within `limits`. */
function cutGap(bin: Bin, p: Patch, g: Field, limits: Field[]): Patch {
  const parts = carve(p, [
    ...limits,
    (...s) => g(...s) - GAP_HALF_WIDTH,
    (...s) => -g(...s) - GAP_HALF_WIDTH,
  ]);
  bin.addPair('gap', parts.inside);
  return parts.outside;
}

/** Cuts a closed shutline loop and keeps the panel inside it. */
function cutGapLoop(bin: Bin, p: Patch, outline: Outline): Patch {
  const outer = carve(p, convexUY(outline));
  const inner = carve(outer.inside, convexUY(outline, GAP_HALF_WIDTH * 2));
  bin.addPair('gap', inner.outside);
  return join([outer.outside, inner.inside]);
}

/** Staggered parallelogram LED pixels filling an outline. */
function pixelRows(
  outline: Outline,
  origin: [number, number],
  pitch: [number, number],
  size: [number, number],
  lean: number
): Outline[] {
  const fields = convexUY(outline, 0.012);
  const [w, h] = size;
  const pixels: Outline[] = [];
  const count = 16;
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const u = origin[0] + (col + (row % 2) * 0.5) * pitch[0];
      const y = origin[1] + row * pitch[1];
      const pixel: Outline = [
        [u - w / 2 + lean, y + h / 2],
        [u + w / 2 + lean, y + h / 2],
        [u + w / 2 - lean, y - h / 2],
        [u - w / 2 - lean, y - h / 2],
      ];
      if (pixel.every(([pu, py]) => fields.every((f) => f(0, py, 0, pu, 0) < 0))) pixels.push(pixel);
    }
  }
  return pixels;
}

/** Embeds raised lenses into a lamp housing surface; returns the remaining housing. */
function insertLenses(bin: Bin, key: BriaMaterialKey, housing: Patch, outlines: Outline[]): Patch {
  let rest = housing;
  for (const outline of outlines) {
    const parts = carve(rest, convexUY(outline));
    bin.addPair(key, raise(bin, key, parts.inside, 0.003));
    rest = parts.outside;
  }
  return rest;
}

// --- Lower body --------------------------------------------------------------

/** Top edge of the dark lower cladding around the car, including the kick ahead of the rear wheel. */
function claddingEdge(): (u: number) => number {
  const knots: Outline = [
    [0, 0.3], [bodyUAtZ(-1.78), 0.3], [bodyUAtZ(-1.0), 0.375], [bodyUAtZ(0.4), 0.375],
    [bodyUAtZ(0.6), 0.5], [bodyUAtZ(0.95), 0.505], [bodyUAtZ(1.8), 0.4],
    ...fromRear([[1.0, 0.395], [0.78, 0.43], [0.52, 0.505], [0.44, 0.53], [0, 0.53]]),
  ];
  return (u) => {
    let i = 0;
    while (i < knots.length - 2 && u > knots[i + 1][0]) i++;
    const t = Math.min(1, Math.max(0, (u - knots[i][0]) / (knots[i + 1][0] - knots[i][0])));
    return knots[i][1] + (knots[i + 1][1] - knots[i][1]) * t;
  };
}

function cutWheelArches(bin: Bin, body: Patch): Patch {
  let rest = body;
  for (const [z0, depth] of [[WHEEL.frontZ, 0.42], [WHEEL.rearZ, 0.32]]) {
    const opening = split(rest, (_x, y, z) => Math.hypot(y - WHEEL.radius, z - z0) - WHEEL.archRadius);
    // Pushing the cut-out inwards gives a wheel well that follows the arch lip exactly
    const well = extrude(opening.inside, -depth, (v) => v < 1e-6);
    bin.addPair('gap', well.top, well.walls);
    rest = opening.outside;
  }
  return rest;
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
  let clad = raise(bin, 'clad', parts.inside, CLAD_THICKNESS);

  const inlay = (key: BriaMaterialKey, outline: Outline, lift: number) => {
    const cut = carve(clad, convexUY(outline));
    bin.addPair(key, raise(bin, key, cut.inside, lift));
    clad = cut.outside;
  };
  const uSill = (z: number) => bodyUAtZ(z);
  // Front lip blade + corner blade
  inlay('satin', [[CENTER, 0.262], [CENTER, 0.284], [0.74, 0.284], [0.78, 0.262]], 0.008);
  inlay('satin', [[0.86, 0.262], [0.84, 0.286], [1.18, 0.297], [1.18, 0.272]], 0.008);
  // Body-colour sill blade rising into the triangular insert under the kick
  inlay('paint', [[uSill(-0.94), 0.262], [uSill(-0.94), 0.296], [uSill(0.5), 0.296], [uSill(0.5), 0.262]], 0.006);
  inlay('paint', [[uSill(0.5), 0.262], [uSill(0.5), 0.296], [uSill(0.64), 0.405], [uSill(0.74), 0.405], [uSill(0.93), 0.262]], 0.006);
  // Body-colour rear bumper blade: slim below the plate, flaring up into wings at the corners
  inlay('paint', fromRear([[CENTER, 0.315], [CENTER, 0.348], [0.47, 0.348], [0.47, 0.315]]), 0.008);
  inlay('paint', fromRear([[0.47, 0.315], [0.47, 0.348], [0.545, 0.386], [0.8, 0.376], [0.91, 0.33], [0.88, 0.315]]), 0.008);
  inlay('reflector', fromRear([[0.62, 0.262], [0.62, 0.297], [0.92, 0.297], [0.94, 0.27]]), 0.004);

  // Number-plate recess
  const recess = carve(clad, convexUY(fromRear([[CENTER, 0.356], [CENTER, 0.518], [0.4, 0.518], [0.455, 0.356]])));
  bin.addPair('clad', raise(bin, 'clad', recess.inside, -0.02));
  bin.addPair('clad', recess.outside);
  return parts.outside;
}

function buildFrontFascia(bin: Bin, body: Patch): Patch {
  // Full-width visor with the daytime running light blade
  const visor = carve(body, convexUY([[CENTER, 0.742], [CENTER, 0.806], [1.02, 0.822], [1.12, 0.8], [1.03, 0.752]]));
  let visorTop = raise(bin, 'gloss', visor.inside, -0.007);
  visorTop = insertLenses(bin, 'lampWhite', visorTop, [
    [[0.085, 0.768], [0.075, 0.794], [0.99, 0.81], [1.05, 0.797], [0.98, 0.784]],
  ]);
  bin.addPair('gloss', visorTop);

  // Pixel headlamp cluster
  const lampOutline: Outline = [
    [0.44, 0.742], [1.02, 0.752], [0.99, 0.612], [0.92, 0.586], [0.62, 0.594], [0.52, 0.66],
  ];
  const lamp = carve(visor.outside, convexUY(lampOutline));
  let housing = raise(bin, 'gloss', lamp.inside, -0.016);
  housing = insertLenses(bin, 'lampWhite', housing, [
    [[0.84, 0.69], [0.848, 0.72], [0.985, 0.724], [0.98, 0.694]],
    [[0.826, 0.636], [0.834, 0.666], [0.973, 0.67], [0.967, 0.64]],
  ]);
  const pixels = pixelRows(lampOutline, [0.44, 0.612], [0.062, 0.03], [0.034, 0.013], 0.004);
  housing = insertLenses(bin, 'satin', housing, pixels.filter((p) => p[1][0] < 0.815));
  bin.addPair('gloss', housing);

  // Vertical air-curtain slot at the bumper corner
  const slot = carve(lamp.outside, convexUY([[1.03, 0.6], [1.05, 0.6], [1.02, 0.34], [0.985, 0.34]]));
  bin.addPair('gap', raise(bin, 'gloss', slot.inside, -0.03));

  return buildIntake(bin, slot.outside);
}

/** Trapezoid lower intake with a modelled diamond lattice. */
function buildIntake(bin: Bin, body: Patch): Patch {
  const outline: Outline = [[CENTER, 0.505], [0.5, 0.505], [0.56, 0.488], [0.74, 0.316], [CENTER, 0.316]];
  const cut = carve(body, convexUY(outline));
  const frame = carve(cut.inside, convexUY(outline, 0.014));
  bin.addPair('gloss', raise(bin, 'gloss', frame.outside, 0.004));

  let floor = raise(bin, 'gap', frame.inside, -0.04);
  const pitch = 0.058;
  const halfBar = 0.0055;
  const k = Math.SQRT1_2;
  const bars: Patch[] = [];
  for (const slope of [1, -1]) {
    for (let i = -8; i <= 22; i++) {
      const d: Field = (_x, y, _z, u) => (u + slope * (y - 0.4)) * k - (i + 0.5) * pitch * k;
      const bar = carve(floor, [(...s) => d(...s) - halfBar, (...s) => -d(...s) - halfBar]);
      if (!bar.inside.idx.length) continue;
      bars.push(bar.inside);
      floor = bar.outside;
    }
  }
  bin.addPair('gap', floor);
  bin.addPair('gloss', raise(bin, 'gloss', join(bars), 0.026));
  return cut.outside;
}

function buildRearFascia(bin: Bin, body: Patch): Patch {
  // Centre light bar on the tailgate
  const bar = carve(body, convexUY(fromRear([[CENTER, 0.87], [CENTER, 0.962], [0.645, 0.958], [0.638, 0.87]])));
  let barTop = raise(bin, 'gloss', bar.inside, -0.006);
  barTop = insertLenses(bin, 'lampRed', barTop, [
    fromRear([[0.062, 0.919], [0.062, 0.947], [0.632, 0.943], [0.631, 0.915]]),
  ]);
  bin.addPair('gloss', barTop);

  // Outer pixel lamps wrapping around the corner
  const lampOutline = fromRear([
    [0.655, 0.958], [0.91, 0.95], [0.93, 0.79], [0.905, 0.778], [0.65, 0.858],
  ]);
  const lamp = carve(bar.outside, convexUY(lampOutline));
  let housing = raise(bin, 'gloss', lamp.inside, -0.006);
  const pixels = pixelRows(
    lampOutline, [BODY_U - 0.95, 0.803], [0.046, 0.0235], [0.036, 0.016], 0.007
  ).filter((p) => p[0][1] < 0.918);
  housing = insertLenses(bin, 'lampRed', housing, [
    fromRear([[0.665, 0.92], [0.665, 0.946], [0.9, 0.939], [0.903, 0.914]]),
    ...pixels,
  ]);
  bin.addPair('gloss', housing);

  // Air-extraction slot below the lamp
  const slot = carve(lamp.outside, convexUY(fromRear([[0.896, 0.8], [0.934, 0.8], [0.968, 0.6], [0.95, 0.6]])));
  bin.addPair('gap', raise(bin, 'gloss', slot.inside, -0.025));

  // Tailgate shutline
  return cutGapLoop(bin, slot.outside, fromRear([
    [CENTER, 1.2], [0.66, 1.2], [0.6485, 0.92], [0.605, 0.7], [0.592, 0.66], [0.57, 0.637], [0.535, 0.629], [CENTER, 0.629],
  ]));
}

function cutBodySeams(bin: Bin, body: Patch): Patch {
  const onSide: Field = (_x, _y, _z, _u, v) => v - 2;
  const frontDoor = curve([[0.3, -0.86], [0.6, -0.875], [0.85, -0.865], [1.05, -0.82]]);
  const middle = curve([[0.3, 0.1], [0.7, 0.11], [1.1, 0.095]]);
  const rearDoor = curve([[0.6, 0.94], [0.72, 1.0], [0.9, 1.11], [1.1, 1.2]]);
  let rest = body;
  for (const [line, z0] of [[frontDoor, -0.85], [middle, 0.1], [rearDoor, 1.05]] as const) {
    rest = cutGap(bin, rest, (_x, y, z) => z - line(y), [onSide, (_x, _y, z) => Math.abs(z - z0) - 0.4]);
  }

  // Clamshell hood edge running along the top of the fenders
  const hoodEdge = curve([[-1.95, 0.64], [-1.7, 0.725], [-1.4, 0.77], [-1.05, 0.785]]);
  rest = cutGap(bin, rest, (x, _y, z) => x - hoodEdge(z), [
    (_x, _y, _z, _u, v) => 1 - v,
    (_x, _y, z) => z + 1.06,
    (_x, _y, z) => -1.84 - z,
  ]);

  // Flush door handles
  for (const [z, y] of [[-0.12, 0.845], [0.83, 0.87]]) {
    const u = bodyUAtZ(z);
    const [hw, hh, c] = [0.095, 0.019, 0.009];
    rest = cutGapLoop(bin, rest, [
      [u - hw, y - hh + c], [u - hw, y + hh - c], [u - hw + c, y + hh], [u + hw - c, y + hh],
      [u + hw, y + hh - c], [u + hw, y - hh + c], [u + hw - c, y - hh], [u - hw + c, y - hh],
    ]);
  }
  return rest;
}

/** Drops the hidden deck below the cabin so the interior is visible through the glass. */
function openCabinFloor(body: Patch): Patch {
  return carve(body, [
    (_x, _y, _z, _u, v) => 2 - v,
    (_x, _y, z) => -0.95 - z,
    (_x, _y, z) => z - 1.86,
    (x) => x - 0.72,
    // Narrower at the front, staying inside the A-pillar base
    (x, _y, z) => x - 0.6 - (z + 0.95) * 0.86,
  ]).outside;
}

export function buildBodyPanels(bin: Bin): void {
  let body = cutWheelArches(bin, openCabinFloor(buildLowerBody()));
  body = buildCladding(bin, body);
  body = buildFrontFascia(bin, body);
  body = buildRearFascia(bin, body);
  body = cutBodySeams(bin, body);
  bin.addPair('paint', body);
}

// --- Greenhouse --------------------------------------------------------------

type Band = [number, number];

const rear = (d: number) => CABIN_U - d;

/** Rectangle in cabin surface space. */
const cabinRect = ([u0, u1]: Band, [v0, v1]: Band): Field[] => [
  (_x, _y, _z, u) => u0 - u,
  (_x, _y, _z, u) => u - u1,
  (_x, _y, _z, _u, v) => v0 - v,
  (_x, _y, _z, _u, v) => v - v1,
];

export function buildCabinPanels(bin: Bin): void {
  let shell = buildCabin();
  const take = (u: Band, v: Band): Patch => {
    const parts = carve(shell, cabinRect(u, v));
    shell = parts.outside;
    return parts.inside;
  };

  // Windshield with black ceramic border
  const windshield = carve(take([CENTER, 0.71], [-1, 0.965]), cabinRect([CENTER, 0.68], [0.05, 0.925]));
  bin.addPair('glass', windshield.inside);
  bin.addPair('gloss', windshield.outside);

  // Side windows, split by the pillars
  const daylight = take([0.79, rear(1.05)], [0.02, 0.9]);
  const windows: Band[] = [[0.81, 1.09], [1.115, 1.79], [1.87, 2.44], [2.462, rear(1.075)]];
  let frame = daylight;
  for (const band of windows) {
    const pane = carve(frame, cabinRect(band, [0.065, 0.865]));
    bin.addPair('glass', pane.inside);
    frame = pane.outside;
  }
  bin.addPair('gloss', raise(bin, 'gloss', frame, 0.004));

  // Brushed-metal floating C-pillar
  const pillar = take([rear(1.05), rear(0.672)], [0.02, 0.93]);
  bin.addPair('pillar', raise(bin, 'pillar', pillar, 0.004));

  // Hatch glass framed by aero fins
  const fin = take([rear(0.672), rear(0.6)], [0.02, 0.88]);
  bin.addPair('gloss', take([rear(0.672), rear(0.6)], [0.88, 1.006]));
  bin.addPair('gloss', raise(bin, 'gloss', fin, 0.026));
  const hatch = carve(take([rear(0.6), CABIN_U + 1], [0.02, 1.0]), cabinRect([rear(0.565), CABIN_U + 1], [0.07, 0.8]));
  bin.addPair('glass', hatch.inside);
  bin.addPair('gloss', hatch.outside);

  // Gloss-black roof above body-colour side rails
  const roof = split(shell, (_x, _y, _z, _u, v) => 1.006 - v);
  bin.addPair('gloss', roof.inside);
  bin.addPair('paint', roof.outside);
}

/** Low-detail inside of the shell: visible through the glass, hides see-through back faces. */
export function buildLining(bin: Bin): void {
  let roof = buildCabin(2);
  const openings: [Band, Band][] = [
    [[CENTER, 0.68], [0.05, 0.925]],
    [[0.81, rear(1.075)], [0.065, 0.865]],
    [[rear(0.565), CABIN_U + 1], [0.07, 0.8]],
  ];
  for (const [u, v] of openings) roof = carve(roof, cabinRect(u, v)).outside;
  // Only the stretch around the cabin can be seen from outside
  const tub = carve(openCabinFloor(buildLowerBody(2)), [
    (_x, _y, z) => -1.3 - z,
    (_x, _y, z) => z - 1.92,
  ]).inside;
  for (const half of [tub, roof]) {
    bin.addPair('lining', extrude(half, -0.012).top);
  }
}
