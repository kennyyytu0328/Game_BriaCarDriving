import { bump, clamp01, curve, smooth } from '../loft/curves';
import { createSurfaces } from '../loft/surface';

/** Proportions of the MG HS (metres, -Z = front, +Y = up): 4.57 x 1.88 x 1.66, wheelbase 2.72. */

export const WHEEL = { radius: 0.36, frontZ: -1.37, rearZ: 1.35, x: 0.81, archRadius: 0.405 } as const;

/** Upright nose: the grille leans forward slightly, the hood edge rolls back above it. */
const noseProfile = curve([
  [0.17, 2.14], [0.24, 2.21], [0.32, 2.245], [0.45, 2.26], [0.6, 2.275],
  [0.74, 2.26], [0.84, 2.215], [0.92, 2.13], [1.0, 2.04],
]);
/** Bumper steps out below the tailgate; a crease at lamp-tip height tucks the plate area in. */
const tailProfile = curve([
  [0.17, 2.1], [0.28, 2.2], [0.42, 2.255], [0.56, 2.265], [0.635, 2.24],
  [0.8, 2.205], [0.95, 2.205], [1.04, 2.225], [1.12, 2.195], [1.2, 2.13],
]);
/** Hood edge -> beltline -> tailgate top. */
const shoulderLine = curve([
  [-2.2, 0.9], [-1.95, 0.955], [-1.6, 1.0], [-1.1, 1.05], [-0.5, 1.075],
  [0.3, 1.095], [1.1, 1.125], [1.7, 1.16], [2.2, 1.175],
]);
const sillLine = curve([
  [-2.2, 0.2], [-1.6, 0.215], [-0.9, 0.225], [0.9, 0.225], [1.7, 0.215], [2.2, 0.19],
]);
const roofLine = curve([
  [-0.35, 1.565], [0, 1.595], [0.4, 1.61], [0.9, 1.6], [1.4, 1.575], [1.85, 1.535],
]);
const windshieldLine = curve([[0, -1.1], [0.25, -0.885], [0.5, -0.68], [0.75, -0.485], [1, -0.29]]);
const hatchLine = curve([[0, 2.1], [0.35, 2.02], [0.7, 1.915], [1, 1.81]]);
const cabinHalfWidth = curve([[0, 0.845], [0.3, 0.805], [0.65, 0.735], [1, 0.645]]);

/** How far the body side is tucked in from maximum width, in metres. */
function sideInset(y: number, z: number): number {
  const betweenWheels = smooth(-1.1, -0.6, z) * (1 - smooth(0.5, 1.1, z));
  const shoulderHeight = shoulderLine(z);
  const doorScallop = 0.035 * bump(0.5, 0.17, y) * betweenWheels;
  const tumblehome = 0.07 * clamp01((y - (shoulderHeight - 0.2)) / 0.2) ** 1.7;
  const shoulderCrease = 0.014 * smooth(0.9, 0.95, y) * betweenWheels;
  const sillTuck = 0.045 * (1 - smooth(0.2, 0.36, y));
  const haunch = 0.03 * bump(WHEEL.rearZ, 0.5, z) * bump(0.86, 0.24, y);
  const fender = 0.026 * bump(WHEEL.frontZ, 0.45, z) * bump(0.82, 0.24, y);
  return doorScallop + tumblehome + shoulderCrease + sillTuck - haunch - fender;
}

/** Two creases running from the A-pillars towards the grille corners. */
function hoodSculpt(x: number, z: number): number {
  if (z > -0.85) return 0;
  const crease = 0.36 + 0.24 * clamp01((z + 2.15) / 1.2);
  return -0.016 * smooth(crease - 0.03, crease + 0.07, x) * smooth(-2.15, -1.8, z) * (1 - smooth(-1.0, -0.86, z));
}

export const surfaces = createSurfaces(
  {
    halfWidth: 0.935,
    frontExponent: 3.9,
    rearExponent: 4.8,
    cornerRoll: 0.05,
    referenceLength: 2.2,
    crown: 0.05,
    nose: noseProfile,
    tail: tailProfile,
    shoulder: shoulderLine,
    sill: sillLine,
    sideInset,
    sculpt: hoodSculpt,
  },
  {
    centerZ: 0.42,
    frontExponent: 3.7,
    rearExponent: 5.2,
    roll: 0.055,
    crown: 0.05,
    roof: roofLine,
    windshield: windshieldLine,
    hatch: hatchLine,
    halfWidth: cabinHalfWidth,
    taper: (z) => 1 - 0.05 * smooth(0.9, 1.95, z),
    reference: { halfWidth: 0.76, front: -0.7, rear: 1.98 },
  }
);

export const {
  bodyLength: BODY_U, cabinLength: CABIN_U, bodyUAtZ, buildLowerBody, buildCabin, tailZ, roofY,
} = surfaces;
