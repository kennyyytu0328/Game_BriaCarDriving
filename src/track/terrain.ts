import * as THREE from 'three';
import { ROAD_HALF_WIDTH, TrackData } from './trackData';

export interface TerrainData {
  mesh: THREE.Mesh;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  getHeightAt: (x: number, z: number) => number;
}

/**
 * Simple deterministic 2D mountain ridge noise (no external noise lib needed).
 */
function mountainNoise(x: number, z: number): number {
  const n1 = Math.sin(x * 0.011 + 0.4) * Math.cos(z * 0.012 - 0.7) * 26;
  const n2 = Math.sin(x * 0.027 - z * 0.019) * 11;
  const n3 = Math.cos(x * 0.055 + z * 0.048) * 4.5;
  return n1 + n2 + n3;
}

/**
 * Generates a low-poly Taiwanese mountain terrain conforming smoothly to the
 * Route 9 track elevation profile, keeping a carved roadbed so terrain never clips asphalt,
 * and exports a fast bilinear height sampler so forests & roadside shrubs sit accurately on slopes.
 */
export function buildMountainTerrain(track: TrackData): TerrainData {
  const { samples } = track;

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i].position;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  const margin = 175;
  minX -= margin;
  maxX += margin;
  minZ -= margin;
  maxZ += margin;

  const sizeX = maxX - minX;
  const sizeZ = maxZ - minZ;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const segsX = 140;
  const segsZ = 140;

  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(centerX, 0, centerZ);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const heightGrid = new Float32Array(posAttr.count);

  const stride = 2;
  const cValley = new THREE.Color(0x284b26);
  const cForest = new THREE.Color(0x3f6b2e);
  const cGrass = new THREE.Color(0x5d8536);
  const cRock = new THREE.Color(0x63696d);
  const cShoulder = new THREE.Color(0x4f6834);
  const tempColor = new THREE.Color();

  for (let v = 0; v < posAttr.count; v++) {
    const vx = posAttr.getX(v);
    const vz = posAttr.getZ(v);

    let minDistSq = Infinity;
    let nearestY = 12;
    let nearestCurv = 0;

    for (let i = 0; i < samples.length; i += stride) {
      const p = samples[i].position;
      const dx = vx - p.x;
      const dz = vz - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        nearestY = p.y;
        nearestCurv = samples[i].curvature;
      }
    }

    const dist = Math.sqrt(minDistSq);
    const clearWidth = ROAD_HALF_WIDTH + 2.6;

    let y: number;
    if (dist < clearWidth) {
      y = nearestY - 0.85;
      tempColor.copy(cShoulder);
    } else {
      const blend = THREE.MathUtils.smoothstep(dist, clearWidth, clearWidth + 52);
      const hill = mountainNoise(vx, vz);
      const ridgeLift = Math.max(0, (dist - 32) * 0.17) * (hill > 0 ? 1.25 : 0.45);
      const naturalY = nearestY - 1.0 + hill * blend + ridgeLift * blend;
      const shoulderY = nearestY - 0.75 + Math.min(dist - clearWidth, 4) * (hill > 4 ? 0.35 : -0.2);
      y = THREE.MathUtils.lerp(shoulderY, naturalY, blend);

      const elevFactor = THREE.MathUtils.clamp((y - 10) / 68, 0, 1);
      if (dist < clearWidth + 7) {
        // Grassy embankment mixed with occasional rocky road cuts
        const rockiness = Math.min(0.75, Math.abs(nearestCurv) * 20);
        tempColor.copy(cGrass).lerp(cRock, rockiness);
      } else if (hill > 18) {
        tempColor.copy(cForest).lerp(cRock, 0.35);
      } else {
        tempColor.copy(cValley).lerp(cForest, elevFactor).lerp(cGrass, Math.max(0, (hill + 12) / 60) * 0.35);
      }
    }

    posAttr.setY(v, y);
    heightGrid[v] = y;
    colors[v * 3] = tempColor.r;
    colors[v * 3 + 1] = tempColor.g;
    colors[v * 3 + 2] = tempColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.02,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'MountainTerrain';

  const cols = segsX + 1;
  const rows = segsZ + 1;

  function getHeightAt(x: number, z: number): number {
    const u = THREE.MathUtils.clamp((x - minX) / sizeX, 0, 1) * segsX;
    // After PlaneGeometry.rotateX(-PI/2), row 0 corresponds to minZ and row segsZ to maxZ
    const v = THREE.MathUtils.clamp((z - minZ) / sizeZ, 0, 1) * segsZ;

    const ix = Math.min(segsX - 1, Math.floor(u));
    const iz = Math.min(segsZ - 1, Math.floor(v));
    const fx = u - ix;
    const fz = v - iz;

    const i00 = iz * cols + ix;
    const i10 = iz * cols + (ix + 1);
    const i01 = Math.min(rows - 1, iz + 1) * cols + ix;
    const i11 = Math.min(rows - 1, iz + 1) * cols + (ix + 1);

    const h0 = THREE.MathUtils.lerp(heightGrid[i00], heightGrid[i10], fx);
    const h1 = THREE.MathUtils.lerp(heightGrid[i01], heightGrid[i11], fx);
    return THREE.MathUtils.lerp(h0, h1, fz);
  }

  return {
    mesh,
    minX,
    maxX,
    minZ,
    maxZ,
    getHeightAt,
  };
}
