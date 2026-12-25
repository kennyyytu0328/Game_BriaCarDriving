import * as THREE from 'three';
import { CoastalLightMode } from '../../track/routeConfig';

export interface OldStreetHandle {
  group: THREE.Group;
  setLightMode: (mode: CoastalLightMode) => void;
}

export type ShophouseArchetype =
  | 'baroque_brick'
  | 'terrazzo_townhouse'
  | 'vintage_tile_arcade'
  | 'plaster_ironshed';

export interface PlacedItem {
  pos: THREE.Vector3;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
  color?: THREE.Color;
}

/**
 * Placement metadata for each street-front building lot along the Old Street spline.
 * `wallPos` sits at sidewalk level on the front arcade column line (local z = 0).
 */
export interface BuildingLot {
  archetype: ShophouseArchetype;
  /** Front arcade line anchor at sidewalk top (local z = 0, y = 0) */
  wallPos: THREE.Vector3;
  /** Road tangent forward vector at this sample */
  tangent: THREE.Vector3;
  /** Road right vector at this sample */
  right: THREE.Vector3;
  /** +1 = right side of road, -1 = left side */
  side: 1 | -1;
  /** Yaw rotating local +Z to face the street centerline */
  faceYaw: number;
  /** Yaw aligned with road tangent */
  streetYaw: number;
  /** Width scale around canonical 9.6m lot */
  sx: number;
  /** Height scale around archetype baseline */
  sy: number;
  /** Depth scale around canonical 8.4m depth */
  sz: number;
  /** Actual roof height in world meters (for anchoring signs/ACs accurately) */
  approxHeight: number;
  /** Whether the 1F shop is open/lit vs. rolled shutter closed */
  isShopOpen: boolean;
  /** Subtle tint multiplier for wall/roof variety */
  wallTint: THREE.Color;
  accentTint: THREE.Color;
  isPlaza: boolean;
}

export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Merges an array of BufferGeometries into a single non-indexed BufferGeometry
 * preserving positions, normals, and UVs. Disposes the input geometries.
 */
export function mergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geometries.length === 0) {
    return new THREE.BufferGeometry();
  }

  const nonIndexed = geometries.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    if (!ni.attributes.normal) ni.computeVertexNormals();
    return ni;
  });

  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    if (g.attributes.uv) {
      const uv = g.attributes.uv as THREE.BufferAttribute;
      uvs.set(uv.array as Float32Array, offset * 2);
    }
    offset += pos.count;
    g.dispose();
  }

  for (const orig of geometries) {
    orig.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

/**
 * Applies world-space box-projected UVs (in meters) to a geometry so brick courses,
 * ceramic tiles, and corrugated ribs maintain consistent physical scale across
 * arbitrarily sized boxes and extruded walls.
 */
export function applyBoxTriplanarUVs(
  geo: THREE.BufferGeometry,
  metersPerRepeatU = 2.5,
  metersPerRepeatV = 2.5
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();

  const pos = g.attributes.position as THREE.BufferAttribute;
  const norm = g.attributes.normal as THREE.BufferAttribute;
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u: number;
    let v: number;
    if (ny >= nx && ny >= nz) {
      u = x / metersPerRepeatU;
      v = z / metersPerRepeatV;
    } else if (nx >= nz) {
      u = z / metersPerRepeatU;
      v = y / metersPerRepeatV;
    } else {
      u = x / metersPerRepeatU;
      v = y / metersPerRepeatV;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return g;
}
