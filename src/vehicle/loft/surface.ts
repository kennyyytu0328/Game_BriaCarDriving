import { clamp01, lerp } from './curves';
import { gridPatch, Patch } from './patch';

/**
 * Lofted master surfaces of a car (metres, -Z = front, +Y = up).
 * Only the right half (x >= 0) is modelled; panels are mirrored after cutting.
 *
 * Surface coordinates carried in `uv`:
 *   u = distance around the plan outline, from the front centre to the rear centre
 *   v = 0..1 from the lower to the upper edge, > 1 on the top surface
 */

type Curve = (t: number) => number;

export interface BodySpec {
  halfWidth: number;
  /** Super-ellipse exponents of the plan outline: higher = squarer corners. */
  frontExponent: number;
  rearExponent: number;
  cornerRoll: number;
  referenceLength: number;
  crown: number;
  /** Distance ahead of / behind the car centre at height y. */
  nose: Curve;
  tail: Curve;
  /** Upper and lower edge of the body side along z. */
  shoulder: Curve;
  sill: Curve;
  /** How far the body side is tucked in from maximum width. */
  sideInset: (y: number, z: number) => number;
  /** Height offset of the hood / deck surface. */
  sculpt: (x: number, z: number) => number;
}

export interface CabinSpec {
  centerZ: number;
  frontExponent: number;
  rearExponent: number;
  roll: number;
  crown: number;
  roof: Curve;
  /** Longitudinal position and half width by height fraction (0 = beltline, 1 = roof edge). */
  windshield: Curve;
  hatch: Curve;
  halfWidth: Curve;
  /** Width factor along z. */
  taper: Curve;
  /** Plan size at which the outline is measured. */
  reference: { halfWidth: number; front: number; rear: number };
}

const BODY_SPACING = 0.042;
const CABIN_SPACING = 0.045;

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

export type Surfaces = ReturnType<typeof createSurfaces>;

export function createSurfaces(body: BodySpec, cabin: CabinSpec) {
  const bodyOutline = buildOutline(
    body.halfWidth, body.referenceLength, body.referenceLength, body.frontExponent, body.rearExponent, BODY_SPACING
  );
  const cabinOutline = buildOutline(
    cabin.reference.halfWidth, cabin.centerZ - cabin.reference.front, cabin.reference.rear - cabin.centerZ,
    cabin.frontExponent, cabin.rearExponent, CABIN_SPACING
  );
  /** Total outline lengths: `bodyLength - u` is the distance from the rear centre. */
  const bodyLength = bodyOutline[bodyOutline.length - 1].u;
  const cabinLength = cabinOutline[cabinOutline.length - 1].u;

  /** Outline distance for a point on the body side at longitudinal position z. */
  function bodyUAtZ(z: number): number {
    const target = z / body.referenceLength;
    const i = Math.max(1, bodyOutline.findIndex((p) => p.b >= target));
    const p = bodyOutline[i - 1];
    const q = bodyOutline[i];
    return lerp(p.u, q.u, clamp01((target - p.b) / (q.b - p.b)));
  }

  function hoodCrown(a: number): number {
    return body.crown * (1 - a * a);
  }

  function lowerBodyPoint(p: OutlinePoint, y: number, zRef: number, shrink: number): [number, number] {
    const length = (p.b < 0 ? body.nose(y) : body.tail(y)) - shrink;
    const width = body.halfWidth - shrink - body.sideInset(y, zRef);
    return [p.a * width, p.b * length];
  }

  /** `step` > 1 skips grid lines, giving the light uncut version used for shadow casting. */
  function buildLowerBody(step = 1): Patch {
    const wallRows = Math.round(30 / step);
    const rollRows = Math.round(5 / step);
    const topRows = Math.round(14 / step);
    const outline = thinOutline(bodyOutline, step);
    const rows = wallRows + rollRows + topRows;
    const R = body.cornerRoll;

    return gridPatch(
      outline.length,
      rows + 1,
      (i, j) => {
        const p = outline[i];
        const zRef = p.b * body.referenceLength;
        const edgeY = body.shoulder(zRef) + hoodCrown(p.a);
        const wallTop = edgeY - R;
        if (j <= wallRows) {
          const s = j / wallRows;
          const y = lerp(body.sill(zRef), wallTop, s);
          const [x, z] = lowerBodyPoint(p, y, zRef, 0);
          return [x, y, z, p.u, s];
        }
        const roll = Math.min(1, (j - wallRows) / rollRows) * (Math.PI / 2);
        const [edgeX, z] = lowerBodyPoint(p, wallTop, zRef, R * (1 - Math.cos(roll)));
        const rollY = wallTop + R * Math.sin(roll);
        if (j <= wallRows + rollRows) {
          return [edgeX, rollY + body.sculpt(edgeX, z) * Math.sin(roll), z, p.u, 1 + roll * 0.01];
        }
        const inward = (j - wallRows - rollRows) / topRows;
        const x = edgeX * (1 - inward);
        const y = body.shoulder(zRef) + hoodCrown(p.a * (1 - inward)) + body.sculpt(x, z);
        return [x, y, z, p.u, 2 + inward];
      },
      [0, 0.6, 0]
    );
  }

  /** Solves the longitudinal position of the nose / tail surface at a given x and height. */
  function endZ(x: number, y: number, exponent: number, profile: (y: number) => number): number {
    const a = clamp01(Math.abs(x) / body.halfWidth);
    return (1 - a ** exponent) ** (1 / exponent) * profile(y);
  }
  const noseZ = (x: number, y: number) => -endZ(x, y, body.frontExponent, body.nose);
  const tailZ = (x: number, y: number) => endZ(x, y, body.rearExponent, body.tail);
  const hoodY = (x: number, z: number) =>
    body.shoulder(z) + hoodCrown(x / body.halfWidth) + body.sculpt(x, z);

  function cabinPlan(p: OutlinePoint, h: number, shrink: number): [number, number] {
    const length =
      (p.b < 0 ? cabin.centerZ - cabin.windshield(h) : cabin.hatch(h) - cabin.centerZ) - shrink;
    const z = cabin.centerZ + p.b * length;
    return [p.a * (cabin.halfWidth(h) - shrink) * cabin.taper(z), z];
  }

  /** Cabin surface at outline point p and height fraction h (0 = beltline, 1 = roof edge). */
  function cabinWall(p: OutlinePoint, h: number): [number, number, number] {
    const [x, z] = cabinPlan(p, h, 0);
    const base = body.shoulder(cabinPlan(p, 0, 0)[1]) - 0.012;
    const top = cabin.roof(cabinPlan(p, 1, 0)[1]) + cabin.crown * (1 - p.a * p.a) - cabin.roll * p.a ** 4;
    return [x, lerp(base, top, h), z];
  }

  function buildCabin(step = 1): Patch {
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
        const lift = cabin.roll * p.a ** 4;
        const [edgeX, z] = cabinPlan(p, 1, cabin.roll * (1 - Math.cos(roll)));
        const [, wallY] = cabinWall(p, 1);
        if (j <= wallRows + rollRows) {
          return [edgeX, wallY + lift * Math.sin(roll), z, p.u, 1 + roll * 0.01];
        }
        const inward = (j - wallRows - rollRows) / topRows;
        const a = p.a * (1 - inward);
        const y = cabin.roof(cabinPlan(p, 1, 0)[1]) + cabin.crown * (1 - a * a);
        return [edgeX * (1 - inward), y, z, p.u, 2 + inward];
      },
      [0, 1.1, cabin.centerZ]
    );
  }

  /** Roof skin height, used to blend the rear spoiler and antenna into the roof. */
  const roofY = (x: number, z: number) => cabin.roof(z) + cabin.crown * (1 - (x / cabin.halfWidth(1)) ** 2);

  /** Point on the windshield / hatch centre region at lateral fraction-ish x and height h. */
  function cabinEndPoint(x: number, h: number, rear: boolean): [number, number, number] {
    const a = clamp01(Math.abs(x) / cabin.halfWidth(h));
    const n = rear ? cabin.rearExponent : cabin.frontExponent;
    const b = (1 - a ** n) ** (1 / n) * (rear ? 1 : -1);
    const [, y, z] = cabinWall({ a, b, u: 0 }, h);
    return [x, y, z];
  }

  return {
    bodyLength, cabinLength, bodyUAtZ, buildLowerBody, buildCabin, noseZ, tailZ, hoodY, roofY, cabinEndPoint,
    roofHalfWidth: cabin.halfWidth(1),
  };
}
