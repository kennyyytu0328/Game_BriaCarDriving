import * as THREE from 'three';
import { ROAD_HALF_WIDTH, TrackData } from '../track/trackData';

/**
 * Seeded PRNG so the mountain forest layout is consistent and reproducible.
 */
function mulberry32(seed: number): () => number {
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
 * Generates lush Taiwanese mountain vegetation using InstancedMesh for 60 FPS performance:
 * - Mountain conifers / cedar trees
 * - Bamboo stalks along humid roadside slopes
 * - Low mountain ferns
 */
export function buildMountainVegetation(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MountainVegetation';

  const rand = mulberry32(90918);
  const { samples } = track;
  const n = samples.length;
  const minRoadClearanceSq = (ROAD_HALF_WIDTH + 3.4) * (ROAD_HALF_WIDTH + 3.4);

  // Helper to verify candidate point is not intruding on any nearby hairpin switchback
  function isClearOfTrack(x: number, z: number): boolean {
    for (let i = 0; i < n; i += 3) {
      const p = samples[i].position;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minRoadClearanceSq) {
        return false;
      }
    }
    return true;
  }

  // Collect valid tree placements
  const treeTransforms: { pos: THREE.Vector3; scale: number; rotY: number; color: THREE.Color }[] =
    [];
  const bambooTransforms: { pos: THREE.Vector3; scale: number; leanX: number; leanZ: number }[] =
    [];
  const fernTransforms: { pos: THREE.Vector3; scale: number; rotY: number }[] = [];

  const treeColors = [
    new THREE.Color(0x284b31),
    new THREE.Color(0x2f5a38),
    new THREE.Color(0x3a673f),
    new THREE.Color(0x213d2a),
  ];

  const candidate = new THREE.Vector3();

  for (let i = 0; i < n; i += 2) {
    const s = samples[i];

    // Spawn 1-2 mountain trees per side
    for (const side of [-1, 1]) {
      const lateralDist = ROAD_HALF_WIDTH + 4.8 + rand() * 34;
      candidate.copy(s.position).addScaledVector(s.right, side * lateralDist);
      if (!isClearOfTrack(candidate.x, candidate.z)) continue;

      // Approximate terrain height offset
      const yOffset = -1.2 + (rand() - 0.45) * 4.5;
      treeTransforms.push({
        pos: new THREE.Vector3(candidate.x, s.position.y + yOffset, candidate.z),
        scale: 0.75 + rand() * 1.05,
        rotY: rand() * Math.PI * 2,
        color: treeColors[Math.floor(rand() * treeColors.length)],
      });

      // Occasional bamboo cluster closer to roadside
      if (rand() < 0.24) {
        const bDist = ROAD_HALF_WIDTH + 4.0 + rand() * 8;
        candidate.copy(s.position).addScaledVector(s.right, side * bDist);
        if (isClearOfTrack(candidate.x, candidate.z)) {
          for (let stalk = 0; stalk < 3; stalk++) {
            bambooTransforms.push({
              pos: new THREE.Vector3(
                candidate.x + (rand() - 0.5) * 1.4,
                s.position.y - 0.8,
                candidate.z + (rand() - 0.5) * 1.4
              ),
              scale: 0.8 + rand() * 0.7,
              leanX: (rand() - 0.5) * 0.16,
              leanZ: (rand() - 0.5) * 0.16,
            });
          }
        }
      }

      // Low ferns along embankments
      if (rand() < 0.35) {
        const fDist = ROAD_HALF_WIDTH + 3.6 + rand() * 6.5;
        candidate.copy(s.position).addScaledVector(s.right, side * fDist);
        if (isClearOfTrack(candidate.x, candidate.z)) {
          fernTransforms.push({
            pos: new THREE.Vector3(candidate.x, s.position.y - 0.75, candidate.z),
            scale: 0.65 + rand() * 0.7,
            rotY: rand() * Math.PI * 2,
          });
        }
      }
    }
  }

  const dummy = new THREE.Object3D();

  // 1. Mountain Trees (InstancedMesh: trunks + 2-tier foliage cones)
  const treeCount = treeTransforms.length;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 2.8, 5);
  trunkGeo.translate(0, 1.4, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.95 });

  const crownLowGeo = new THREE.ConeGeometry(2.1, 5.2, 6);
  crownLowGeo.translate(0, 4.4, 0);
  const crownTopGeo = new THREE.ConeGeometry(1.45, 4.2, 6);
  crownTopGeo.translate(0, 7.2, 0);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    flatShading: true,
  });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownsLow = new THREE.InstancedMesh(crownLowGeo, foliageMat, treeCount);
  const crownsTop = new THREE.InstancedMesh(crownTopGeo, foliageMat, treeCount);

  for (let i = 0; i < treeCount; i++) {
    const t = treeTransforms[i];
    dummy.position.copy(t.pos);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crownsLow.setMatrixAt(i, dummy.matrix);
    crownsTop.setMatrixAt(i, dummy.matrix);
    crownsLow.setColorAt(i, t.color);
    crownsTop.setColorAt(i, t.color);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crownsLow.instanceMatrix.needsUpdate = true;
  crownsTop.instanceMatrix.needsUpdate = true;
  if (crownsLow.instanceColor) crownsLow.instanceColor.needsUpdate = true;
  if (crownsTop.instanceColor) crownsTop.instanceColor.needsUpdate = true;
  group.add(trunks, crownsLow, crownsTop);

  // 2. Taiwanese Bamboo Stalks (InstancedMesh)
  if (bambooTransforms.length > 0) {
    const bambooGeo = new THREE.CylinderGeometry(0.06, 0.09, 8.5, 5);
    bambooGeo.translate(0, 4.25, 0);
    const bambooMat = new THREE.MeshStandardMaterial({
      color: 0x5c8a47,
      roughness: 0.65,
    });
    const bambooMesh = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooTransforms.length);
    for (let i = 0; i < bambooTransforms.length; i++) {
      const b = bambooTransforms[i];
      dummy.position.copy(b.pos);
      dummy.rotation.set(b.leanX, 0, b.leanZ);
      dummy.scale.set(1, b.scale, 1);
      dummy.updateMatrix();
      bambooMesh.setMatrixAt(i, dummy.matrix);
    }
    bambooMesh.instanceMatrix.needsUpdate = true;
    group.add(bambooMesh);
  }

  // 3. Roadside Ferns (InstancedMesh)
  if (fernTransforms.length > 0) {
    const fernGeo = new THREE.ConeGeometry(1.15, 0.85, 5);
    fernGeo.translate(0, 0.42, 0);
    const fernMat = new THREE.MeshStandardMaterial({
      color: 0x3f6e3a,
      roughness: 0.92,
      flatShading: true,
    });
    const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernTransforms.length);
    for (let i = 0; i < fernTransforms.length; i++) {
      const f = fernTransforms[i];
      dummy.position.copy(f.pos);
      dummy.rotation.set(0, f.rotY, 0);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix();
      fernMesh.setMatrixAt(i, dummy.matrix);
    }
    fernMesh.instanceMatrix.needsUpdate = true;
    group.add(fernMesh);
  }

  return group;
}
