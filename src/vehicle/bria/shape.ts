import { bump, clamp01, curve, lerp, smooth } from '../loft/curves';
import { createSurfaces } from '../loft/surface';

/** Proportions of the Foxtron Bria (metres, -Z = front, +Y = up). */

export const WHEEL = { radius: 0.36, frontZ: -1.4, rearZ: 1.4, x: 0.8, archRadius: 0.4 } as const;

const CABIN_CENTER_Z = 0.45;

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

export const surfaces = createSurfaces(
  {
    halfWidth: 0.942,
    frontExponent: 4.6,
    rearExponent: 6.0,
    cornerRoll: 0.045,
    referenceLength: 2.12,
    crown: 0.035,
    nose: noseProfile,
    tail: tailProfile,
    shoulder: shoulderLine,
    sill: sillLine,
    sideInset,
    sculpt: hoodSculpt,
  },
  {
    centerZ: CABIN_CENTER_Z,
    frontExponent: 3.7,
    rearExponent: 6.5,
    roll: 0.05,
    crown: 0.058,
    roof: roofLine,
    windshield: windshieldLine,
    hatch: hatchLine,
    halfWidth: cabinHalfWidth,
    taper: (z) => 1 - 0.07 * smooth(1.0, 1.9, z),
    reference: { halfWidth: 0.75, front: -0.68, rear: 1.9 },
  }
);

export const {
  bodyLength: BODY_U, cabinLength: CABIN_U, bodyUAtZ, buildLowerBody, buildCabin, noseZ, tailZ,
} = surfaces;
