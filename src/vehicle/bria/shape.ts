import { gridPatch, Patch } from './patch';

/**
 * Lofted master surfaces of the Foxtron Bria (metres, -Z = front, +Y = up).
 * Only the right half (x >= 0) is modelled; panels are mirrored after cutting.
 *
 * Surface coordinates carried in `uv`:
 *   u = distance around the plan outline, from the front centre to the rear centre
 *   v = 0..1 from the lower to the upper edge, > 1 on the top surface
 */

export const WHEEL = { radius: 0.36, frontZ: -1.4, rearZ: 1.4, x: 0.8, archRadius: 0.4 } as const;

const BODY_HALF_WIDTH = 0.942;
const FRONT_EXPONENT = 4.6;
const REAR_EXPONENT = 6.0;
const BODY_CORNER_ROLL = 0.045;

export const CABIN_CENTER_Z = 0.45;
const CABIN_FRONT_EXPONENT = 3.7;
const CABIN_REAR_EXPONENT = 6.5;
const CABIN_ROLL = 0.05;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (a: number, b: number, t: number) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (center: number, width: number, t: number) => Math.exp(-(((t - center) / width) ** 2));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Monotone cubic interpolation through design points (no overshoot between them). */
export function curve(points: [number, number][]): (x: number) => number {
  const n = points.length;
  const slope = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]));
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const a = slope[i - 1];
    const b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0];
    const t = (x - points[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * points[i][1] +
      (t3 - 2 * t2 + t) * h * tangent[i] +
      (-2 * t3 + 3 * t2) * points[i + 1][1] +
      (t3 - t2) * h * tangent[i + 1]
    );
  };
}

// --- Side-view design curves -------------------------------------------------

/** Shark-nose front profile: distance ahead of the car centre at height y. */
const noseProfile = curve([
  [0.16, 2.08], [0.24, 2.165], [0.32, 2.195], [0.44, 2.2], [0.55, 2.18],
  [0.66, 2.165], [0.74, 2.175], [0.79, 2.16], [0.88, 2.12],
]);
/** Tail profile: ducktail lip above the light bar, tucked tailgate, stepped-out bumper. */
const tailProfile = curve([
  [0.16, 2.04], [0.26, 2.11], [0.36, 2.135], [0.5, 2.14], [0.57, 2.105],
  [0.68, 2.08], [0.82, 2.095], [0.92, 2.12], [0.97, 2.125], [1.03, 2.09], [1.09, 2.05],
]);
/** Hood edge -> beltline -> rear deck height. */
const shoulderLine = curve([
  [-2.14, 0.825], [-1.95, 0.875], [-1.6, 0.93], [-1.1, 0.985], [-0.5, 1.005],
  [0.3, 1.025], [1.1, 1.06], [1.7, 1.085], [2.14, 1.08],
]);
const sillLine = curve([
  [-2.14, 0.19], [-1.6, 0.21], [-0.9, 0.215], [0.9, 0.215], [1.7, 0.21], [2.14, 0.19],
]);
const roofLine = curve([
  [-0.3, 1.425], [0, 1.458], [0.4, 1.475], [0.9, 1.468], [1.35, 1.45], [1.8, 1.41],
]);
const windshieldLine = curve([[0, -1.16], [0.25, -0.905], [0.5, -0.675], [0.75, -0.455], [1, -0.23]]);
const hatchLine = curve([[0, 2.02], [0.35, 1.945], [0.7, 1.86], [1, 1.78]]);
const cabinHalfWidth = curve([[0, 0.83], [0.3, 0.79], [0.65, 0.722], [1, 0.632]]);

const HOOD_CROWN = 0.035;
const ROOF_CROWN = 0.058;

// --- Plan outline ------------------------------------------------------------

interface OutlinePoint {
  a: number; // lateral fraction 0..1
  b: number; // longitudinal fraction, signed (-1 = front, +1 = rear)
  u: number; // arc length from the front centre
}

/** Super-ellipse outline resampled to even spacing at a reference size. */
function buildOutline(
  halfWidth: number,
  frontLength: number,
  rearLength: number,
  frontExp: number,
  rearExp: number,
  spacing: number
): OutlinePoint[] {
  const raw: OutlinePoint[] = [];
  const steps = 3000;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI;
    const s = Math.sin(angle);
    const c = -Math.cos(angle);
    const front = c < 0;
    const n = front ? frontExp : rearExp;
    const len = front ? frontLength : rearLength;
    const r = (Math.abs(c / len) ** n + Math.abs(s / halfWidth) ** n) ** (-1 / n);
    const a = i === 0 || i === steps ? 0 : (r * s) / halfWidth;
    const b = (r * c) / len;
    const prev = raw[i - 1];
    const u = prev
      ? prev.u +
        Math.hypot((a - prev.a) * halfWidth, b * len - prev.b * (prev.b < 0 ? frontLength : rearLength))
      : 0;
    raw.push({ a, b, u });
  }
  const total = raw[steps].u;
  const cols = Math.round(total / spacing);
  const out: OutlinePoint[] = [];
  let k = 0;
  for (let i = 0; i <= cols; i++) {
    const target = (i / cols) * total;
    while (k < steps - 1 && raw[k + 1].u < target) k++;
    const t = clamp01((target - raw[k].u) / (raw[k + 1].u - raw[k].u));
    out.push({
      a: i === cols ? 0 : lerp(raw[k].a, raw[k + 1].a, t),
      b: lerp(raw[k].b, raw[k + 1].b, t),
      u: target,
    });
  }
  return out;
}

const thinOutline = (points: OutlinePoint[], step: number) =>
  points.filter((_, i) => i % step === 0 || i === points.length - 1);

const REFERENCE_LENGTH = 2.12;
const bodyOutline = buildOutline(
  BODY_HALF_WIDTH, REFERENCE_LENGTH, REFERENCE_LENGTH, FRONT_EXPONENT, REAR_EXPONENT, 0.042
);
const cabinOutline = buildOutline(
  0.75, CABIN_CENTER_Z + 0.68, 1.9 - CABIN_CENTER_Z, CABIN_FRONT_EXPONENT, CABIN_REAR_EXPONENT, 0.045
);

/** Total outline length of the lower body: `BODY_U - u` is the distance from the rear centre. */
export const BODY_U = bodyOutline[bodyOutline.length - 1].u;
export const CABIN_U = cabinOutline[cabinOutline.length - 1].u;

/** Outline distance for a point on the body side at longitudinal position z. */
export function bodyUAtZ(z: number): number {
  const target = z / REFERENCE_LENGTH;
  const i = Math.max(1, bodyOutline.findIndex((p) => p.b >= target));
  const p = bodyOutline[i - 1];
  const q = bodyOutline[i];
  return lerp(p.u, q.u, clamp01((target - p.b) / (q.b - p.b)));
}

// --- Lower body --------------------------------------------------------------

/** How far the body side is tucked in from maximum width, in metres. */
function sideInset(y: number, z: number): number {
  const betweenWheels = smooth(-1.15, -0.6, z) * (1 - smooth(0.55, 1.15, z));
  const doorScallop = 0.04 * bump(0.52, 0.16, y) * betweenWheels;
  const shoulderHeight = shoulderLine(z);
  const tumblehome = 0.075 * clamp01((y - (shoulderHeight - 0.22)) / 0.22) ** 1.8;
  // The shoulders pinch in above the tail lamps
  const tailTaper = 0.075 * smooth(1.2, 1.9, z) * smooth(shoulderHeight - 0.16, shoulderHeight, y);
  const characterLine = 0.012 * smooth(0.74, 0.79, y) * betweenWheels;
  const sillTuck = 0.05 * (1 - smooth(0.2, 0.36, y));
  const haunch = 0.03 * bump(WHEEL.rearZ, 0.5, z) * bump(0.78, 0.24, y);
  const fender = 0.028 * bump(WHEEL.frontZ, 0.45, z) * bump(0.74, 0.24, y);
  return doorScallop + tumblehome + tailTaper + characterLine + sillTuck - haunch - fender;
}

/** Raised hood flanks with a lowered centre section, fading out at the nose. */
function hoodSculpt(x: number, z: number): number {
  if (z > -0.9) return 0;
  const crease = lerp(0.5, 0.62, clamp01((z + 2.05) / 1.1));
  return -0.014 * (1 - smooth(crease - 0.05, crease + 0.03, x)) * smooth(-2.08, -1.75, z);
}

function hoodCrown(a: number): number {
  return HOOD_CROWN * (1 - a * a);
}

function lowerBodyPoint(p: OutlinePoint, y: number, zRef: number, shrink: number): [number, number] {
  const length = (p.b < 0 ? noseProfile(y) : tailProfile(y)) - shrink;
  const width = BODY_HALF_WIDTH - shrink - sideInset(y, zRef);
  return [p.a * width, p.b * length];
}

/** `step` > 1 skips grid lines, giving the light uncut version used for shadow casting. */
export function buildLowerBody(step = 1): Patch {
  const wallRows = Math.round(30 / step);
  const rollRows = Math.round(5 / step);
  const topRows = Math.round(14 / step);
  const outline = thinOutline(bodyOutline, step);
  const rows = wallRows + rollRows + topRows;
  const R = BODY_CORNER_ROLL;

  return gridPatch(
    outline.length,
    rows + 1,
    (i, j) => {
      const p = outline[i];
      const zRef = p.b * REFERENCE_LENGTH;
      const edgeY = shoulderLine(zRef) + hoodCrown(p.a);
      const wallTop = edgeY - R;
      if (j <= wallRows) {
        const s = j / wallRows;
        const y = lerp(sillLine(zRef), wallTop, s);
        const [x, z] = lowerBodyPoint(p, y, zRef, 0);
        return [x, y, z, p.u, s];
      }
      const roll = Math.min(1, (j - wallRows) / rollRows) * (Math.PI / 2);
      const [edgeX, z] = lowerBodyPoint(p, wallTop, zRef, R * (1 - Math.cos(roll)));
      const rollY = wallTop + R * Math.sin(roll);
      if (j <= wallRows + rollRows) {
        return [edgeX, rollY + hoodSculpt(edgeX, z) * Math.sin(roll), z, p.u, 1 + roll * 0.01];
      }
      const inward = (j - wallRows - rollRows) / topRows;
      const x = edgeX * (1 - inward);
      const y = shoulderLine(zRef) + hoodCrown(p.a * (1 - inward)) + hoodSculpt(x, z);
      return [x, y, z, p.u, 2 + inward];
    },
    [0, 0.6, 0]
  );
}

/** Solves the longitudinal position of the nose / tail surface at a given x and height. */
function endZ(x: number, y: number, exponent: number, profile: (y: number) => number): number {
  const a = clamp01(Math.abs(x) / BODY_HALF_WIDTH);
  return (1 - a ** exponent) ** (1 / exponent) * profile(y);
}
export const noseZ = (x: number, y: number) => -endZ(x, y, FRONT_EXPONENT, noseProfile);
export const tailZ = (x: number, y: number) => endZ(x, y, REAR_EXPONENT, tailProfile);
export const hoodY = (x: number, z: number) =>
  shoulderLine(z) + hoodCrown(x / BODY_HALF_WIDTH) + hoodSculpt(x, z);

// --- Greenhouse --------------------------------------------------------------

function cabinPlan(p: OutlinePoint, h: number, shrink: number): [number, number] {
  const length =
    (p.b < 0 ? CABIN_CENTER_Z - windshieldLine(h) : hatchLine(h) - CABIN_CENTER_Z) - shrink;
  const z = CABIN_CENTER_Z + p.b * length;
  return [p.a * (cabinHalfWidth(h) - shrink) * (1 - 0.07 * smooth(1.0, 1.9, z)), z];
}

/** Cabin surface at outline point p and height fraction h (0 = beltline, 1 = roof edge). */
function cabinWall(p: OutlinePoint, h: number): [number, number, number] {
  const [x, z] = cabinPlan(p, h, 0);
  const base = shoulderLine(cabinPlan(p, 0, 0)[1]) - 0.012;
  const top = roofLine(cabinPlan(p, 1, 0)[1]) + ROOF_CROWN * (1 - p.a * p.a) - CABIN_ROLL * p.a ** 4;
  return [x, lerp(base, top, h), z];
}

export function buildCabin(step = 1): Patch {
  const wallRows = Math.round(18 / step);
  const rollRows = Math.round(5 / step);
  const topRows = Math.round(8 / step);
  const outline = thinOutline(cabinOutline, step);
  return gridPatch(
    outline.length,
    wallRows + rollRows + topRows + 1,
    (i, j) => {
      const p = outline[i];
      if (j <= wallRows) {
        const h = j / wallRows;
        const [x, y, z] = cabinWall(p, h);
        return [x, y, z, p.u, h];
      }
      // Roll radius only exists along the sides; the windshield header blends straight in
      const roll = Math.min(1, (j - wallRows) / rollRows) * (Math.PI / 2);
      const lift = CABIN_ROLL * p.a ** 4;
      const [edgeX, z] = cabinPlan(p, 1, CABIN_ROLL * (1 - Math.cos(roll)));
      const [, wallY] = cabinWall(p, 1);
      if (j <= wallRows + rollRows) {
        return [edgeX, wallY + lift * Math.sin(roll), z, p.u, 1 + roll * 0.01];
      }
      const inward = (j - wallRows - rollRows) / topRows;
      const a = p.a * (1 - inward);
      const y = roofLine(cabinPlan(p, 1, 0)[1]) + ROOF_CROWN * (1 - a * a);
      return [edgeX * (1 - inward), y, z, p.u, 2 + inward];
    },
    [0, 1.1, CABIN_CENTER_Z]
  );
}

/** Roof skin height, used to blend the rear spoiler and antenna into the roof. */
export const roofY = (x: number, z: number) => roofLine(z) + ROOF_CROWN * (1 - (x / 0.632) ** 2);

/** Point on the windshield / hatch centre region at lateral fraction-ish x and height h. */
export function cabinEndPoint(x: number, h: number, rear: boolean): [number, number, number] {
  const a = clamp01(Math.abs(x) / cabinHalfWidth(h));
  const n = rear ? CABIN_REAR_EXPONENT : CABIN_FRONT_EXPONENT;
  const b = (1 - a ** n) ** (1 / n) * (rear ? 1 : -1);
  const [, y, z] = cabinWall({ a, b, u: 0 }, h);
  return [x, y, z];
}
