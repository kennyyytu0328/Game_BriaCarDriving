import { curve } from '../loft/curves';

/**
 * Master dimensions of the scooter (metres, -Z = front, +Y = up, rider's left = -X).
 * Read off the side and rear reference photos, scaled by the 10-inch tyres.
 */
export const LAYOUT = {
  WHEEL_RADIUS: 0.215,
  FRONT_Z: -0.62,
  REAR_Z: 0.58,
  /** Backward tilt of the steering axis from vertical, and a point on that axis. */
  RAKE: 0.38,
  STEER_PIVOT: [0, 0.5, -0.49],
  GRIP: [0.245, 0.968, -0.4],
  DECK_Y: 0.283,
} as const;

export const SHIELD_TOP = 0.9;
export const SHIELD_BOTTOM = 0.19;
/** Lower edge of the painted nose; below it the shield only flanks the front wheel. */
export const NOSE_BOTTOM = 0.545;

/** Front leg shield by height: half width, centreline depth and depth of the outer edge. */
export const shieldHalfWidth = curve([
  [0.19, 0.185], [0.3, 0.2], [0.4, 0.212], [0.5, 0.218], [0.6, 0.212], [0.7, 0.192], [0.8, 0.155], [0.86, 0.12], [0.9, 0.085],
]);
export const shieldCenterZ = curve([
  [0.19, -0.46], [0.3, -0.54], [0.4, -0.6], [0.5, -0.635], [0.55, -0.64], [0.62, -0.622], [0.7, -0.585], [0.8, -0.53], [0.86, -0.49], [0.9, -0.455],
]);
export const shieldEdgeZ = curve([[0.19, -0.3], [0.3, -0.335], [0.4, -0.36], [0.6, -0.385], [0.8, -0.395], [0.9, -0.4]]);
/** Front edge of the shield flank behind the wheel. */
export const shieldFlankZ = curve([[0.175, -0.34], [0.365, -0.448], [0.535, -0.57]]);
/** Width of the painted centre panel; outside of it the shield is grey. */
export const nosePaintHalfWidth = curve([[0.53, 0.098], [0.58, 0.13], [0.66, 0.176], [0.74, 0.166], [0.82, 0.142], [0.9, 0.12]]);

/** Lower boomerang that sweeps from the footboard up to the tail, by z. */
export const bandBottomY = curve([
  [-0.34, 0.185], [-0.1, 0.178], [0, 0.185], [0.1, 0.21], [0.2, 0.248], [0.3, 0.31], [0.39, 0.385], [0.5, 0.462], [0.575, 0.51], [0.7, 0.552], [0.78, 0.565],
]);
export const bandTopY = curve([
  [-0.34, 0.283], [0, 0.2835], [0.05, 0.288], [0.15, 0.332], [0.25, 0.396], [0.36, 0.474], [0.46, 0.53], [0.56, 0.566], [0.7, 0.588], [0.78, 0.59],
]);
export const bandHalfWidth = curve([
  [-0.34, 0.188], [0, 0.195], [0.15, 0.196], [0.3, 0.202], [0.45, 0.205], [0.6, 0.186], [0.72, 0.155], [0.78, 0.134],
]);

/** Body above the boomerang: half width, crest height and squareness of the section, by z. */
export const bodyHalfWidth = curve([
  [-0.34, 0.176], [0, 0.18], [0.03, 0.142], [0.06, 0.136], [0.15, 0.15], [0.3, 0.178], [0.45, 0.186], [0.6, 0.168], [0.72, 0.142], [0.78, 0.126],
]);
export const bodyTopY = curve([
  [-0.34, 0.2832], [0, 0.284], [0.015, 0.4], [0.03, 0.52], [0.05, 0.6], [0.1, 0.63], [0.3, 0.66], [0.5, 0.715], [0.68, 0.765], [0.78, 0.775],
]);
export const bodySquareness = curve([[0, 7], [0.2, 5], [0.45, 3.4], [0.65, 2.4], [0.78, 2.05]]);

export const TAIL_Z = 0.78;
