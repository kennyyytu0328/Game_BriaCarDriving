import { carve, convexUY, extrude, Field, join, PartBin, Patch, split } from './patch';
import { CarMaterialKey } from './materials';

export type Bin = PartBin<CarMaterialKey>;
export type Outline = [number, number][];
export type Band = [number, number];

export interface WheelSpec {
  radius: number;
  frontZ: number;
  rearZ: number;
  x: number;
  archRadius: number;
}

const GAP_HALF_WIDTH = 0.003;
/** Outlines that touch the centreline start slightly past it so no edge is cut there. */
export const CENTER = -0.1;

/** Raised (or recessed) panel: pushes the surface out and adds its side walls. */
export function raise(bin: Bin, key: CarMaterialKey, p: Patch, distance: number, wallKey = key): Patch {
  const { top, walls } = extrude(p, distance);
  bin.addPair(wallKey, walls);
  return top;
}

/** Cuts a thin shutline along `g = 0` within `limits`. */
export function cutGap(bin: Bin, p: Patch, g: Field, limits: Field[]): Patch {
  const parts = carve(p, [
    ...limits,
    (...s) => g(...s) - GAP_HALF_WIDTH,
    (...s) => -g(...s) - GAP_HALF_WIDTH,
  ]);
  bin.addPair('gap', parts.inside);
  return parts.outside;
}

/** Cuts a closed shutline loop and keeps the panel inside it. */
export function cutGapLoop(bin: Bin, p: Patch, outline: Outline): Patch {
  const outer = carve(p, convexUY(outline));
  const inner = carve(outer.inside, convexUY(outline, GAP_HALF_WIDTH * 2));
  bin.addPair('gap', inner.outside);
  return join([outer.outside, inner.inside]);
}

/** Embeds raised lenses into a lamp housing surface; returns the remaining housing. */
export function insertLenses(bin: Bin, key: CarMaterialKey, housing: Patch, outlines: Outline[]): Patch {
  let rest = housing;
  for (const outline of outlines) {
    const parts = carve(rest, convexUY(outline));
    bin.addPair(key, raise(bin, key, parts.inside, 0.003));
    rest = parts.outside;
  }
  return rest;
}

/** Rectangle in cabin surface space. */
export const cabinRect = ([u0, u1]: Band, [v0, v1]: Band): Field[] => [
  (_x, _y, _z, u) => u0 - u,
  (_x, _y, _z, u) => u - u1,
  (_x, _y, _z, _u, v) => v0 - v,
  (_x, _y, _z, _u, v) => v - v1,
];

export function cutWheelArches(bin: Bin, body: Patch, wheel: WheelSpec): Patch {
  let rest = body;
  for (const [z0, depth] of [[wheel.frontZ, 0.42], [wheel.rearZ, 0.32]]) {
    const opening = split(rest, (_x, y, z) => Math.hypot(y - wheel.radius, z - z0) - wheel.archRadius);
    // Pushing the cut-out inwards gives a wheel well that follows the arch lip exactly
    const well = extrude(opening.inside, -depth, (v) => v < 1e-6);
    bin.addPair('gap', well.top, well.walls);
    rest = opening.outside;
  }
  return rest;
}

/** Convex outline in cabin surface space `(u, v)`. */
export const convexUV = (points: Outline, inset = 0): Field[] =>
  convexUY(points, inset).map((f): Field => (x, _y, z, u, v) => f(x, v, z, u, v));
