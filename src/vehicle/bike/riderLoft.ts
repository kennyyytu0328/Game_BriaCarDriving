import * as THREE from 'three';

/** One horizontal cross-section. Front is -Z, back is +Z; `v` is the texture coordinate. */
export interface Ring {
  y: number;
  rx: number;
  front: number;
  back: number;
  cx?: number;
  cz?: number;
  v: number;
}

/**
 * Skins a closed surface over rings listed from high Y to low Y.
 * u runs 0 (front) -> 0.25 (+X) -> 0.5 (back) -> 0.75 (-X) -> 1 (front).
 * `frontBias` (0..1) packs more segments toward the front; `shape` may move each point.
 */
export function loftRings(
  rings: readonly Ring[],
  segments: number,
  frontBias = 0,
  shape?: (point: THREE.Vector3) => unknown
): THREE.BufferGeometry {
  const point = new THREE.Vector3();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const ring of rings) {
    for (let s = 0; s <= segments; s++) {
      const u = s / segments;
      const angle = u * Math.PI * 2 - frontBias * Math.sin(u * Math.PI * 2);
      const c = Math.cos(angle);
      point.set(
        Math.sin(angle) * ring.rx + (ring.cx ?? 0),
        ring.y,
        -c * (c > 0 ? ring.front : ring.back) + (ring.cz ?? 0)
      );
      shape?.(point);
      positions.push(point.x, point.y, point.z);
      uvs.push(u, ring.v);
    }
  }
  const stride = segments + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * stride + s;
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  weldSeamNormals(geo, rings.length, stride);
  return geo;
}

/** The first and last vertex of every ring coincide; average their normals to hide the UV seam. */
export function weldSeamNormals(geo: THREE.BufferGeometry, rows: number, stride: number): void {
  const normal = geo.attributes.normal as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let r = 0; r < rows; r++) {
    const i = r * stride;
    const j = i + stride - 1;
    a.fromBufferAttribute(normal, i).add(b.fromBufferAttribute(normal, j)).normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
    normal.setXYZ(j, a.x, a.y, a.z);
  }
}

/** Smoothly resamples a table of `[position, ...values]` rows (Catmull-Rom, clamped ends). */
export function resampleRows(rows: readonly (readonly number[])[], steps: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const p0 = rows[Math.max(0, i - 1)];
    const p1 = rows[i];
    const p2 = rows[i + 1];
    const p3 = rows[Math.min(rows.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push(
        p1.map((_, c) =>
          c === 0
            ? p1[0] + (p2[0] - p1[0]) * t
            : 0.5 *
              (2 * p1[c] +
                (p2[c] - p0[c]) * t +
                (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t +
                (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)
        )
      );
    }
  }
  out.push([...rows[rows.length - 1]]);
  return out;
}

export function bell(x: number, centre: number, width: number): number {
  const d = (x - centre) / width;
  return Math.exp(-d * d);
}
