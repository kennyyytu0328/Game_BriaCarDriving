import * as THREE from 'three';
import { emptyPatch, extrude, fromGeometry, Patch } from '../loft/patch';
import { ScooterBin, ScooterMaterialKey } from './materials';

export type Point3 = readonly [number, number, number];
type Point2 = readonly [number, number];

export const vec = ([x, y, z]: Point3) => new THREE.Vector3(x, y, z);

/** Smooth bent tube through the given points. */
export function pipe(points: readonly Point3[], radius: number, segments = 24): Patch {
  const path = new THREE.CatmullRomCurve3(points.map(vec), false, 'centripetal');
  return fromGeometry(new THREE.TubeGeometry(path, segments, radius, 10, false));
}

/** Disc or drum on an axle parallel to X. */
export function drum(center: Point3, radius: number, width: number, outerRadius = radius, segments = 28): Patch {
  const m = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(...center);
  return fromGeometry(new THREE.CylinderGeometry(outerRadius, radius, width, segments), m);
}

/** Cylinder along Z (radius r0 at the front, r1 at the back). */
export function barrel(front: Point3, back: Point3, r0: number, r1 = r0, segments = 24): Patch {
  const a = vec(front);
  const b = vec(back);
  const dir = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const m = new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(a.add(b).multiplyScalar(0.5));
  return fromGeometry(new THREE.CylinderGeometry(r1, r0, dir.length(), segments), m);
}

/** Bevelled casting: a smooth closed outline in the side view (z, y), thickened from x0 to x1. */
export function casting(outline: readonly Point2[], x0: number, x1: number, bevel = 0.01): Patch {
  const shape = new THREE.Shape();
  const loop = new THREE.CatmullRomCurve3(outline.map(([z, y]) => new THREE.Vector3(-z, y, 0)), true, 'centripetal');
  shape.setFromPoints(loop.getPoints(outline.length * 6).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.abs(x1 - x0) - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  });
  // Shape X becomes -Z and extrusion depth becomes +X
  geo.translate(0, 0, bevel).rotateY(Math.PI / 2).translate(Math.min(x0, x1), 0, 0);
  return fromGeometry(geo);
}

/** Raises a panel off its surface; adds the side walls to the bin for both sides. */
export function raisePair(bin: ScooterBin, key: ScooterMaterialKey, panel: Patch, distance: number): void {
  const { top, walls } = extrude(panel, distance);
  bin.addPair(key, top);
  bin.addPair(key, walls);
}

/**
 * Commercial-grade creased grid surface: keeps smooth G2 shading across every sub-panel while
 * splitting normals cleanly along sharp feature creases (specified by grid indices `creaseI` /
 * `creaseJ` or `hardCenterline` for a razor-sharp V-keel down x = 0).
 */
export function creasedPatch(
  cols: number,
  rows: number,
  fn: (i: number, j: number) => [number, number, number, number, number],
  center: [number, number, number],
  options: {
    creaseI?: readonly number[];
    creaseJ?: readonly number[];
    symmetric?: boolean;
    hardCenterline?: boolean;
  } = {}
): Patch {
  const symmetric = options.symmetric ?? true;
  const hardCenterline = options.hardCenterline ?? false;
  const ciSet = new Set(options.creaseI ?? []);
  const cjSet = new Set(options.creaseJ ?? []);

  // Build ordered segment bands between creases along I and J
  const splitBands = (count: number, creases: Set<number>): [number, number][] => {
    const cuts = [0, ...[...creases].filter((c) => c > 0 && c < count - 1).sort((a, b) => a - b), count - 1];
    const bands: [number, number][] = [];
    for (let k = 0; k < cuts.length - 1; k++) bands.push([cuts[k], cuts[k + 1]]);
    return bands;
  };

  // Sample all grid coordinates once so adjacent bands share exact edge coordinates with zero cracks
  const grid: [number, number, number, number, number][] = new Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      grid[j * cols + i] = fn(i, j);
    }
  }

  const triNrm = (p: number[], a: number, b: number, c: number): [number, number, number] => {
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
    const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };

  // Determine global winding orientation against `center`
  let facing = 0;
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = grid[j * cols + i];
      const b = grid[j * cols + i + 1];
      const c = grid[(j + 1) * cols + i];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      facing += nx * (a[0] - center[0]) + ny * (a[1] - center[1]) + nz * (a[2] - center[2]);
    }
  }
  const flip = facing < 0;

  const out = emptyPatch();
  const iBands = splitBands(cols, ciSet);
  const jBands = splitBands(rows, cjSet);

  for (const [j0, j1] of jBands) {
    for (const [i0, i1] of iBands) {
      const bw = i1 - i0 + 1;
      const bh = j1 - j0 + 1;
      const baseV = out.pos.length / 3;
      const bandPos: number[] = [];
      const bandIdx: number[] = [];

      for (let bj = 0; bj < bh; bj++) {
        for (let bi = 0; bi < bw; bi++) {
          const [x, y, z, u, v] = grid[(j0 + bj) * cols + (i0 + bi)];
          bandPos.push(x, y, z);
          out.pos.push(x, y, z);
          out.uv.push(u, v);
        }
      }
      for (let bj = 0; bj < bh - 1; bj++) {
        for (let bi = 0; bi < bw - 1; bi++) {
          const a = bj * bw + bi;
          const b = a + 1;
          const c = a + bw;
          const d = c + 1;
          const tris: [number, number, number][] = flip
            ? [[a, d, b], [a, c, d]]
            : [[a, b, d], [a, d, c]];
          for (const [q, r, s] of tris) {
            const n = triNrm(bandPos, q, r, s);
            if (Math.hypot(n[0], n[1], n[2]) < 1e-11) continue;
            bandIdx.push(q, r, s);
            out.idx.push(baseV + q, baseV + r, baseV + s);
          }
        }
      }

      // Compute smooth area-weighted normals strictly INSIDE this creased band
      const nAcc = new Float64Array(bw * bh * 3);
      for (let t = 0; t < bandIdx.length; t += 3) {
        const [a, b, c] = [bandIdx[t], bandIdx[t + 1], bandIdx[t + 2]];
        const n = triNrm(bandPos, a, b, c);
        for (const v of [a, b, c]) {
          nAcc[v * 3] += n[0];
          nAcc[v * 3 + 1] += n[1];
          nAcc[v * 3 + 2] += n[2];
        }
      }
      for (let v = 0; v < bw * bh; v++) {
        const vx = bandPos[v * 3];
        const nx = symmetric && !hardCenterline && Math.abs(vx) < 1e-6 ? 0 : nAcc[v * 3];
        const ny = nAcc[v * 3 + 1];
        const nz = nAcc[v * 3 + 2];
        const len = Math.hypot(nx, ny, nz) || 1;
        out.nrm.push(nx / len, ny / len, nz / len);
      }
    }
  }

  return out;
}
