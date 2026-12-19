import * as THREE from 'three';
import { ROAD_HALF_WIDTH, TrackData } from './trackData';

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
 * Route 9 track elevation profile, keeping a carved roadbed so terrain never clips asphalt.
 */
export function buildMountainTerrain(track: TrackData): THREE.Mesh {
  const { samples } = track;

  // Compute bounding box of track with generous mountain margin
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

  const margin = 170;
  minX -= margin;
  maxX += margin;
  minZ -= margin;
  maxZ += margin;

  const sizeX = maxX - minX;
  const sizeZ = maxZ - minZ;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const segsX = 130;
  const segsZ = 130;

  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(centerX, 0, centerZ);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  // Stride through track samples for fast terrain carving
  const stride = 2;
  const cValley = new THREE.Color(0x2d4a36);
  const cForest = new THREE.Color(0x3b5e3c);
  const cRock = new THREE.Color(0x5a6266);
  const cShoulder = new THREE.Color(0x4c5844);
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
    const clearWidth = ROAD_HALF_WIDTH + 2.8;

    let y: number;
    if (dist < clearWidth) {
      // Directly under roadbed: sit 0.9m below road so it never pokes through banked asphalt
      y = nearestY - 0.9;
      tempColor.copy(cShoulder);
    } else {
      const blend = THREE.MathUtils.smoothstep(dist, clearWidth, clearWidth + 55);
      const hill = mountainNoise(vx, vz);
      // Add dramatic ridge bias away from the road
      const ridgeLift = Math.max(0, (dist - 35) * 0.16) * (hill > 0 ? 1.25 : 0.45);
      const naturalY = nearestY - 1.2 + hill * blend + ridgeLift * blend;
      // Subtle embankment slope near road edge
      const shoulderY = nearestY - 0.9 - Math.min(dist - clearWidth, 4) * 0.22;
      y = THREE.MathUtils.lerp(shoulderY, naturalY, blend);

      // Color by elevation / slope feel
      const elevFactor = THREE.MathUtils.clamp((y - 10) / 70, 0, 1);
      if (dist < clearWidth + 8) {
        tempColor.copy(cShoulder).lerp(cRock, Math.min(1, Math.abs(nearestCurv) * 18));
      } else if (hill > 16) {
        tempColor.copy(cForest).lerp(cRock, 0.55);
      } else {
        tempColor.copy(cValley).lerp(cForest, elevFactor);
      }
    }

    posAttr.setY(v, y);
    colors[v * 3] = tempColor.r;
    colors[v * 3 + 1] = tempColor.g;
    colors[v * 3 + 2] = tempColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.02,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'MountainTerrain';
  return mesh;
}
