import * as THREE from 'three';

/**
 * Tiny surface-modelling kernel shared by the fully modelled cars.
 *
 * Body panels are cut out of one smooth lofted surface instead of being stacked boxes, so panel
 * gaps, lamps, glass and cladding all follow the same curvature and keep continuous reflections.
 */

/** Indexed triangle surface. `uv` holds surface coordinates used for cutting, not texturing. */
export interface Patch {
  pos: number[];
  nrm: number[];
  uv: number[];
  idx: number[];
}

/** Signed field: negative = inside. Fields linear in their inputs are cut exactly. */
export type Field = (x: number, y: number, z: number, u: number, v: number) => number;

const EPS = 1e-9;
const SEAM_EPS = 1e-6;

export function emptyPatch(): Patch {
  return { pos: [], nrm: [], uv: [], idx: [] };
}

/** Packs a position (within +-3 m, snapped to 0.03 mm) into one exact integer for fast welding. */
function weldKey(x: number, y: number, z: number): number {
  const half = 3;
  const scale = 33000;
  const span = 2 * half * scale + 1;
  const qx = Math.round((x + half) * scale);
  const qy = Math.round((y + half) * scale);
  const qz = Math.round((z + half) * scale);
  return (qx * span + qy) * span + qz;
}

/** Area-weighted smooth normals; vertices on the car centreline stay symmetric (nx = 0). */
function computeSmoothNormals(p: Patch, symmetric: boolean): void {
  const { pos, idx } = p;
  const acc = new Map<number, [number, number, number]>();
  const keys: number[] = [];
  for (let i = 0; i < pos.length; i += 3) {
    const key = weldKey(pos[i], pos[i + 1], pos[i + 2]);
    keys.push(key);
    if (!acc.has(key)) acc.set(key, [0, 0, 0]);
  }
  for (let t = 0; t < idx.length; t += 3) {
    const n = triangleNormal(pos, idx[t], idx[t + 1], idx[t + 2]);
    for (let k = 0; k < 3; k++) {
      const sum = acc.get(keys[idx[t + k]])!;
      sum[0] += n[0];
      sum[1] += n[1];
      sum[2] += n[2];
    }
  }
  p.nrm = [];
  for (let i = 0; i < keys.length; i++) {
    const sum = acc.get(keys[i])!;
    const nx = symmetric && Math.abs(pos[i * 3]) < SEAM_EPS ? 0 : sum[0];
    const len = Math.hypot(nx, sum[1], sum[2]) || 1;
    p.nrm.push(nx / len, sum[1] / len, sum[2] / len);
  }
}

/** Unnormalised face normal (length = 2 x area). */
function triangleNormal(pos: number[], a: number, b: number, c: number): [number, number, number] {
  const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
  const ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az;
  const vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

/**
 * Builds a grid surface from `fn(i, j) -> [x, y, z, u, v]`.
 * Winding is chosen automatically so the surface faces away from `center`.
 */
export function gridPatch(
  cols: number,
  rows: number,
  fn: (i: number, j: number) => [number, number, number, number, number],
  center: [number, number, number],
  symmetric = true
): Patch {
  const p = emptyPatch();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [x, y, z, u, v] = fn(i, j);
      p.pos.push(x, y, z);
      p.uv.push(u, v);
    }
  }
  let facing = 0;
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      for (const [q, r, s] of [[a, b, d], [a, d, c]]) {
        const n = triangleNormal(p.pos, q, r, s);
        if (Math.hypot(n[0], n[1], n[2]) < 1e-10) continue;
        facing +=
          n[0] * (p.pos[q * 3] - center[0]) +
          n[1] * (p.pos[q * 3 + 1] - center[1]) +
          n[2] * (p.pos[q * 3 + 2] - center[2]);
        p.idx.push(q, r, s);
      }
    }
  }
  if (facing < 0) flipWinding(p);
  computeSmoothNormals(p, symmetric);
  return p;
}

function flipWinding(p: Patch): void {
  for (let t = 0; t < p.idx.length; t += 3) {
    const tmp = p.idx[t + 1];
    p.idx[t + 1] = p.idx[t + 2];
    p.idx[t + 2] = tmp;
  }
}

/** Copies only the vertices referenced by `idx`. */
function compact(src: Patch, idx: number[]): Patch {
  const out = emptyPatch();
  const remap = new Map<number, number>();
  for (const i of idx) {
    let m = remap.get(i);
    if (m === undefined) {
      m = remap.size;
      remap.set(i, m);
      out.pos.push(src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]);
      out.nrm.push(src.nrm[i * 3], src.nrm[i * 3 + 1], src.nrm[i * 3 + 2]);
      out.uv.push(src.uv[i * 2], src.uv[i * 2 + 1]);
    }
    out.idx.push(m);
  }
  return out;
}

/** Cuts a surface along field = 0, interpolating smooth normals onto the new edge. */
export function split(p: Patch, field: Field): { inside: Patch; outside: Patch } {
  const work: Patch = { pos: p.pos.slice(), nrm: p.nrm.slice(), uv: p.uv.slice(), idx: [] };
  const count = p.pos.length / 3;
  const d: number[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const value = field(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], p.uv[i * 2], p.uv[i * 2 + 1]);
    d[i] = Math.abs(value) < EPS ? EPS : value;
  }

  const cutEdges = new Map<number, number>();
  const cut = (a: number, b: number): number => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const key = lo * count + hi;
    const known = cutEdges.get(key);
    if (known !== undefined) return known;
    const t = d[lo] / (d[lo] - d[hi]);
    const mix = (arr: number[], i: number, j: number) => arr[i] + (arr[j] - arr[i]) * t;
    const index = work.pos.length / 3;
    for (let k = 0; k < 3; k++) work.pos.push(mix(p.pos, lo * 3 + k, hi * 3 + k));
    const nx = mix(p.nrm, lo * 3, hi * 3);
    const ny = mix(p.nrm, lo * 3 + 1, hi * 3 + 1);
    const nz = mix(p.nrm, lo * 3 + 2, hi * 3 + 2);
    const len = Math.hypot(nx, ny, nz) || 1;
    work.nrm.push(nx / len, ny / len, nz / len);
    for (let k = 0; k < 2; k++) work.uv.push(mix(p.uv, lo * 2 + k, hi * 2 + k));
    cutEdges.set(key, index);
    return index;
  };

  const inside: number[] = [];
  const outside: number[] = [];
  for (let t = 0; t < p.idx.length; t += 3) {
    const tri = [p.idx[t], p.idx[t + 1], p.idx[t + 2]];
    const negatives = tri.filter((i) => d[i] < 0).length;
    if (negatives === 3) {
      inside.push(...tri);
      continue;
    }
    if (negatives === 0) {
      outside.push(...tri);
      continue;
    }
    // Rotate so the lone vertex comes first, then emit one triangle + one quad
    const loneIsInside = negatives === 1;
    const k = tri.findIndex((i) => d[i] < 0 === loneIsInside);
    const a = tri[k];
    const b = tri[(k + 1) % 3];
    const c = tri[(k + 2) % 3];
    const ab = cut(a, b);
    const ac = cut(a, c);
    (loneIsInside ? inside : outside).push(a, ab, ac);
    (loneIsInside ? outside : inside).push(ab, b, c, ab, c, ac);
  }
  return { inside: compact(work, inside), outside: compact(work, outside) };
}

/** Joins patches, welding coincident vertices so cut lines do not leave internal borders. */
export function join(patches: Patch[]): Patch {
  const out = emptyPatch();
  const seen = new Map<number, number>();
  for (const p of patches) {
    const remap: number[] = [];
    for (let i = 0; i < p.pos.length / 3; i++) {
      const key = weldKey(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]);
      let m = seen.get(key);
      if (m === undefined) {
        m = out.pos.length / 3;
        seen.set(key, m);
        out.pos.push(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]);
        out.nrm.push(p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]);
        out.uv.push(p.uv[i * 2], p.uv[i * 2 + 1]);
      }
      remap.push(m);
    }
    for (let t = 0; t < p.idx.length; t += 3) {
      const a = remap[p.idx[t]];
      const b = remap[p.idx[t + 1]];
      const c = remap[p.idx[t + 2]];
      if (a !== b && b !== c && a !== c) out.idx.push(a, b, c);
    }
  }
  return out;
}

/** Cuts out the intersection of several half-spaces. */
export function carve(p: Patch, fields: Field[]): { inside: Patch; outside: Patch } {
  // Triangles fully beyond one half-space can never be inside: keep them whole instead of
  // letting the other cut lines slice across them (keeps the triangle count low).
  const count = p.pos.length / 3;
  const near: number[] = [];
  const far: number[] = [];
  const values = fields.map((field) => {
    const d = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      d[i] = field(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], p.uv[i * 2], p.uv[i * 2 + 1]);
    }
    return d;
  });
  for (let t = 0; t < p.idx.length; t += 3) {
    const [a, b, c] = [p.idx[t], p.idx[t + 1], p.idx[t + 2]];
    const beyond = values.some((d) => d[a] >= 0 && d[b] >= 0 && d[c] >= 0);
    (beyond ? far : near).push(a, b, c);
  }
  if (!near.length) return { inside: emptyPatch(), outside: p };

  let inside = compact(p, near);
  const rest: Patch[] = [compact(p, far)];
  for (const field of fields) {
    const parts = split(inside, field);
    inside = parts.inside;
    if (parts.outside.idx.length) rest.push(parts.outside);
  }
  return { inside, outside: rest.length === 1 ? rest[0] : join(rest) };
}

/**
 * Moves a surface along its normals and closes the step with perpendicular side walls.
 * `openEdge(v)` can leave borders open, judged by the surface coordinate at both edge ends.
 */
export function extrude(
  p: Patch,
  distance: number,
  openEdge?: (v: number) => boolean
): { top: Patch; walls: Patch } {
  const top: Patch = { pos: p.pos.slice(), nrm: p.nrm.slice(), uv: p.uv.slice(), idx: p.idx.slice() };
  for (let i = 0; i < top.pos.length; i++) top.pos[i] += p.nrm[i] * distance;

  const count = p.pos.length / 3;
  const edges = new Set<number>();
  for (let t = 0; t < p.idx.length; t += 3) {
    for (let k = 0; k < 3; k++) edges.add(p.idx[t + k] * count + p.idx[t + ((k + 1) % 3)]);
  }

  const walls = emptyPatch();
  for (const edge of edges) {
    const a = Math.floor(edge / count);
    const b = edge % count;
    if (edges.has(b * count + a)) continue;
    // The centreline is only open because the mirrored half has not been added yet
    if (Math.abs(p.pos[a * 3]) < SEAM_EPS && Math.abs(p.pos[b * 3]) < SEAM_EPS) continue;
    if (openEdge?.(p.uv[a * 2 + 1]) && openEdge(p.uv[b * 2 + 1])) continue;
    const base = walls.pos.length / 3;
    for (const [src, i] of [[p, a], [p, b], [top, b], [top, a]] as [Patch, number][]) {
      walls.pos.push(src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]);
      walls.uv.push(p.uv[i * 2], p.uv[i * 2 + 1]);
    }
    const n = triangleNormal(walls.pos, base, base + 1, base + 2);
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    for (let k = 0; k < 4; k++) walls.nrm.push(n[0] / len, n[1] / len, n[2] / len);
    walls.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { top, walls };
}

export function mirrorX(p: Patch): Patch {
  const out: Patch = {
    pos: p.pos.map((value, i) => (i % 3 === 0 ? -value : value)),
    nrm: p.nrm.map((value, i) => (i % 3 === 0 ? -value : value)),
    uv: p.uv.slice(),
    idx: p.idx.slice(),
  };
  flipWinding(out);
  return out;
}

/** Imports a three.js primitive so it can be merged with the lofted panels. */
export function fromGeometry(geo: THREE.BufferGeometry, matrix?: THREE.Matrix4): Patch {
  const g = matrix ? geo.clone().applyMatrix4(matrix) : geo;
  const pos = Array.from(g.attributes.position.array);
  const count = pos.length / 3;
  return {
    pos,
    nrm: Array.from(g.attributes.normal.array),
    uv: new Array(count * 2).fill(0),
    idx: g.index ? Array.from(g.index.array) : Array.from({ length: count }, (_, i) => i),
  };
}

export function toGeometry(patches: Patch[]): THREE.BufferGeometry {
  const vertexCount = patches.reduce((sum, p) => sum + p.pos.length / 3, 0);
  const indexCount = patches.reduce((sum, p) => sum + p.idx.length, 0);
  const pos = new Float32Array(vertexCount * 3);
  const nrm = new Float32Array(vertexCount * 3);
  const idx = new Uint32Array(indexCount);
  let v = 0;
  let k = 0;
  for (const p of patches) {
    pos.set(p.pos, v * 3);
    nrm.set(p.nrm, v * 3);
    for (const i of p.idx) idx[k++] = i + v;
    v += p.pos.length / 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

/** Half-space fields for a convex outline in surface space `(u, y)`; `inset` shrinks it. */
export function convexUY(points: [number, number][], inset = 0): Field[] {
  const cu = points.reduce((sum, p) => sum + p[0], 0) / points.length;
  const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  return points.map(([u0, y0], i) => {
    const [u1, y1] = points[(i + 1) % points.length];
    const len = Math.hypot(u1 - u0, y1 - y0);
    let nu = (y1 - y0) / len;
    let ny = -(u1 - u0) / len;
    if ((cu - u0) * nu + (cy - y0) * ny > 0) {
      nu = -nu;
      ny = -ny;
    }
    return (_x, y, _z, u) => (u - u0) * nu + (y - y0) * ny + inset;
  });
}

/** Collects patches per material so the whole body renders in a handful of draw calls. */
export class PartBin<K extends string> {
  private readonly parts = new Map<K, Patch[]>();

  /** Adds a centreline part as is. */
  public add(key: K, ...patches: Patch[]): void {
    const list = this.parts.get(key) ?? [];
    list.push(...patches.filter((p) => p.idx.length > 0));
    this.parts.set(key, list);
  }

  /** Adds a right-hand part together with its mirrored left-hand twin. */
  public addPair(key: K, ...patches: Patch[]): void {
    this.add(key, ...patches, ...patches.map(mirrorX));
  }

  public build(key: K): THREE.BufferGeometry {
    return toGeometry(this.parts.get(key) ?? []);
  }

  public keys(): K[] {
    return [...this.parts.keys()];
  }
}
