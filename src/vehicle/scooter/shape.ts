import { curve } from '../loft/curves';

/**
 * Master dimensions of the YAMAHA Jog Sweet 100 scooter (metres, -Z = front, +Y = up, rider's left = -X).
 * Matched to the official side/front/rear reference silhouettes while preserving rider IK anchor points.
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

export const SHIELD_TOP = 0.895;
export const SHIELD_BOTTOM = 0.185;
/** Crisp pointed nose beak height; below it the apron undercuts aggressively backward into the wheel arch. */
export const NOSE_BOTTOM = 0.532;

/**
 * Front leg shield silhouette by height:
 * Sweeps sharply forward & down from the steering neck (y=0.895, z=-0.46) to a low, aggressive
 * pointed nose tip (y=0.535, z=-0.742), then undercuts crisply back over the front fender!
 */
export const shieldHalfWidth = curve([
  [0.185, 0.186],
  [0.28, 0.2],
  [0.4, 0.212],
  [0.525, 0.214],
  [0.565, 0.208],
  [0.66, 0.194],
  [0.75, 0.168],
  [0.83, 0.136],
  [0.895, 0.092],
]);

/** Aggressive low-slung forward-raked nose profile (Jog Sweet 100 signature silhouette). */
export const shieldCenterZ = curve([
  [0.185, -0.39],
  [0.3, -0.47],
  [0.42, -0.56],
  [0.50, -0.655],
  [0.535, -0.742], // crisp protruding lower nose tip!
  [0.565, -0.728],
  [0.64, -0.668],
  [0.72, -0.598],
  [0.80, -0.530],
  [0.86, -0.484],
  [0.895, -0.458],
]);

export const shieldEdgeZ = curve([
  [0.185, -0.305],
  [0.3, -0.338],
  [0.44, -0.368],
  [0.6, -0.392],
  [0.78, -0.404],
  [0.895, -0.408],
]);

/** Sharp diagonal undercut behind the front wheel arch (rakes back cleanly from the pointed nose tip). */
export const shieldFlankZ = curve([
  [0.175, -0.338],
  [0.32, -0.422],
  [0.44, -0.51],
  [0.515, -0.595],
  [0.542, -0.665],
]);

/** Crisp V-tapered painted centre nose shield panel (matches Jog Sweet 100 front studio shot). */
export const nosePaintHalfWidth = curve([
  [0.542, 0.008],
  [0.562, 0.056],
  [0.61, 0.112],
  [0.68, 0.148],
  [0.76, 0.144],
  [0.835, 0.126],
  [0.895, 0.108],
]);

/** Lower boomerang skirt: crisp horizontal floorboard beam kicking sharply up into a dynamic rear wedge. */
export const bandBottomY = curve([
  [-0.345, 0.186],
  [-0.14, 0.176],
  [0.02, 0.185],
  [0.13, 0.218],
  [0.24, 0.272],
  [0.36, 0.352],
  [0.48, 0.436],
  [0.60, 0.506],
  [0.72, 0.556],
  [0.80, 0.588],
]);
export const bandTopY = curve([
  [-0.345, 0.283],
  [-0.01, 0.284],
  [0.07, 0.296],
  [0.18, 0.356],
  [0.30, 0.434],
  [0.42, 0.508],
  [0.54, 0.564],
  [0.66, 0.598],
  [0.76, 0.614],
  [0.80, 0.618],
]);
export const bandHalfWidth = curve([
  [-0.345, 0.19],
  [-0.1, 0.198],
  [0.08, 0.198],
  [0.24, 0.205],
  [0.42, 0.212],
  [0.58, 0.196],
  [0.72, 0.158],
  [0.80, 0.124],
]);

/**
 * Upper body side cowls: taut athletic waist narrowing sharply into an extended, upswept,
 * cantilevered sport tail (`TAIL_Z = 0.80`, with the sharp V-wedge tail lamp jutting to `0.91`!).
 */
export const bodyHalfWidth = curve([
  [-0.345, 0.176],
  [-0.01, 0.178],
  [0.03, 0.138],
  [0.07, 0.134],
  [0.17, 0.156],
  [0.32, 0.196],
  [0.48, 0.208],
  [0.62, 0.186],
  [0.73, 0.146],
  [0.80, 0.114],
]);
export const bodyTopY = curve([
  [-0.345, 0.2832],
  [0.0, 0.284],
  [0.018, 0.4],
  [0.035, 0.52],
  [0.055, 0.6],
  [0.11, 0.632],
  [0.3, 0.666],
  [0.5, 0.726],
  [0.68, 0.778],
  [0.80, 0.798],
]);
export const bodySquareness = curve([
  [0.0, 4.8],
  [0.18, 3.6],
  [0.42, 2.7],
  [0.64, 2.35],
  [0.80, 2.2],
]);

export const TAIL_Z = 0.8;
