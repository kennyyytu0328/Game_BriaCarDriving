import * as THREE from 'three';
import { TerrainData } from '../track/terrain';
import { ROAD_HALF_WIDTH, TrackData } from '../track/trackData';

/**
 * Deterministic PRNG so the lush Bei-Yi forest layout is consistent across reloads.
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
 * Zero-dependency helper to merge simple BufferGeometries (positions + normals)
 * into a single organic geometry for InstancedMesh rendering.
 */
function mergeSimpleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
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

  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    offset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

/**
 * Organic billowing subtropical broadleaf tree crown (樟樹 / 相思樹 / 楠木)
 * built by clustering irregular low-poly foliage puffs instead of pointy pine cones.
 */
function createBroadleafCrownGeometry(overhangBiasX = 0): THREE.BufferGeometry {
  const puffs: THREE.BufferGeometry[] = [];
  const specs: [number, number, number, number, number, number][] = [
    // [x, y, z, radius, scaleY, scaleXZ]
    [0 + overhangBiasX * 0.5, 5.8, 0, 2.55, 0.78, 1.08],
    [-1.45 + overhangBiasX * 0.3, 4.9, 0.85, 1.95, 0.74, 1.04],
    [1.55 + overhangBiasX * 0.85, 5.1, -0.65, 2.05, 0.72, 1.12],
    [0.35 + overhangBiasX * 0.65, 4.7, -1.45, 1.85, 0.76, 1.0],
    [-0.45 + overhangBiasX * 0.4, 6.9, 0.25, 1.85, 0.72, 1.05],
  ];

  for (const [x, y, z, r, sy, sxz] of specs) {
    const puff = new THREE.IcosahedronGeometry(r, 1);
    puff.scale(sxz, sy, sxz);
    puff.translate(x, y, z);
    puffs.push(puff);
  }
  return mergeSimpleGeometries(puffs);
}

/**
 * Y-branched natural tree trunk for broadleaf mountain trees.
 */
function createBroadleafTrunkGeometry(leanX = 0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const mainTrunk = new THREE.CylinderGeometry(0.20, 0.36, 4.6, 6);
  mainTrunk.translate(0, 2.2, 0);
  if (leanX !== 0) {
    mainTrunk.rotateZ(-leanX * 0.12);
  }
  parts.push(mainTrunk);

  const branchA = new THREE.CylinderGeometry(0.11, 0.18, 2.4, 5);
  branchA.rotateZ(0.45);
  branchA.translate(-0.7 + leanX * 0.2, 4.2, 0.25);
  parts.push(branchA);

  const branchB = new THREE.CylinderGeometry(0.11, 0.18, 2.6, 5);
  branchB.rotateZ(-0.52);
  branchB.translate(0.85 + leanX * 0.35, 4.4, -0.2);
  parts.push(branchB);

  return mergeSimpleGeometries(parts);
}

/**
 * Dense multi-puff roadside shrub / jungle embankment bush geometry.
 */
function createShrubClusterGeometry(): THREE.BufferGeometry {
  const puffs: THREE.BufferGeometry[] = [];
  const specs: [number, number, number, number][] = [
    [0, 0.75, 0, 1.15],
    [-0.85, 0.55, 0.45, 0.85],
    [0.85, 0.60, -0.35, 0.90],
    [0.1, 1.25, 0.15, 0.75],
  ];
  for (const [x, y, z, r] of specs) {
    const g = new THREE.DodecahedronGeometry(r, 0);
    g.scale(1.15, 0.78, 1.15);
    g.translate(x, y, z);
    puffs.push(g);
  }
  return mergeSimpleGeometries(puffs);
}

/**
 * Generates an authentic, ultra-lush Taiwanese Bei-Yi subtropical mountain forest
 * matching the reference photos (wall-to-wall billowing broadleaf canopies, green tunnels
 * overhanging the road, dense embankment shrubs, bamboo groves, and distant hillside jungle),
 * all batched via InstancedMesh for silky-smooth 60 FPS!
 */
export function buildMountainVegetation(track: TrackData, terrain: TerrainData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MountainVegetation';

  const rand = mulberry32(909188);
  const { samples } = track;
  const n = samples.length;

  // Spatial clearance check against track spline so no trunk ever spawns on asphalt
  const trunkClearSq = (ROAD_HALF_WIDTH + 2.2) * (ROAD_HALF_WIDTH + 2.2);
  const shrubClearSq = (ROAD_HALF_WIDTH + 1.05) * (ROAD_HALF_WIDTH + 1.05);

  function isClearOfTrack(x: number, z: number, minDistSq: number): boolean {
    for (let i = 0; i < n; i += 2) {
      const p = samples[i].position;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minDistSq) return false;
    }
    return true;
  }

  // Rich Taiwanese subtropical broadleaf green palette (matching Photos 1, 2 & 3)
  const canopyPalette = [
    new THREE.Color(0x285224), // deep mountain forest shadow green
    new THREE.Color(0x2f6129), // rich subtropical cedar/camphor green
    new THREE.Color(0x3c722d), // classic Bei-Yi lush emerald
    new THREE.Color(0x4b8231), // vibrant broadleaf mid-green
    new THREE.Color(0x5e9436), // sunlit canopy crown green
    new THREE.Color(0x73a63e), // fresh spring shoot lime-green
    new THREE.Color(0x4c6e2c), // warm olive forest tone
    new THREE.Color(0x83a649), // bright sunlit upper leaf highlight
    new THREE.Color(0x9cb389), // occasional pale blooming tung tree (油桐花) accent
  ];

  const shrubPalette = [
    new THREE.Color(0x346125),
    new THREE.Color(0x467a2d),
    new THREE.Color(0x5b8f33),
    new THREE.Color(0x72a33a),
    new THREE.Color(0x2c5222),
  ];

  function pickCanopyColor(): THREE.Color {
    // Occasional pale tung blossom tree (~5%), otherwise vibrant green mosaic
    if (rand() < 0.05) return canopyPalette[8];
    return canopyPalette[Math.floor(rand() * 8)];
  }

  interface InstanceItem {
    pos: THREE.Vector3;
    scaleX: number;
    scaleY: number;
    scaleZ: number;
    rotY: number;
    rotX: number;
    rotZ: number;
    color: THREE.Color;
  }

  const broadleafTrees: InstanceItem[] = [];
  const overhangTrees: InstanceItem[] = [];
  const roadsideShrubs: InstanceItem[] = [];
  const bambooStalks: { pos: THREE.Vector3; scale: number; leanX: number; leanZ: number }[] = [];
  const candidate = new THREE.Vector3();

  // =========================================================================
  // 1. ROADSIDE CORRIDOR: Dense shrubs + frontline broadleaf trees + Green Tunnels!
  // =========================================================================
  for (let i = 0; i < n; i++) {
    const s = samples[i];

    // Dense wall of embankment shrubs & bushes right behind guardrails (every sample!)
    for (const side of [-1, 1]) {
      const shrubDist = ROAD_HALF_WIDTH + 1.35 + rand() * 3.8;
      candidate.copy(s.position).addScaledVector(s.right, side * shrubDist);
      if (isClearOfTrack(candidate.x, candidate.z, shrubClearSq)) {
        const ty = terrain.getHeightAt(candidate.x, candidate.z);
        // Keep roadside bushes anchored near road embankment elevation
        const y = THREE.MathUtils.clamp(ty, s.position.y - 2.4, s.position.y + 3.5);
        const sc = 0.75 + rand() * 1.15;
        roadsideShrubs.push({
          pos: new THREE.Vector3(candidate.x, y - 0.15, candidate.z),
          scaleX: sc * (0.9 + rand() * 0.45),
          scaleY: sc * (0.75 + rand() * 0.6),
          scaleZ: sc * (0.9 + rand() * 0.45),
          rotY: rand() * Math.PI * 2,
          rotX: 0,
          rotZ: 0,
          color: shrubPalette[Math.floor(rand() * shrubPalette.length)],
        });
      }

      // Frontline tall broadleaf trees right beside the road (dense wall of trees!)
      if (rand() < 0.72) {
        const treeDist = ROAD_HALF_WIDTH + 3.2 + rand() * 9.5;
        candidate.copy(s.position).addScaledVector(s.right, side * treeDist);
        if (isClearOfTrack(candidate.x, candidate.z, trunkClearSq)) {
          const ty = terrain.getHeightAt(candidate.x, candidate.z);
          const sc = 0.85 + rand() * 0.95;

          // ~28% of close roadside trees lean inward to create Bei-Yi Green Tunnels (Photo 2)!
          const isClose = treeDist < ROAD_HALF_WIDTH + 5.8;
          if (isClose && rand() < 0.38) {
            // Orient overhang crown toward the road center (-side * s.right)
            const inwardX = -side * s.right.x;
            const inwardZ = -side * s.right.z;
            const rotY = Math.atan2(-inwardZ, inwardX);
            overhangTrees.push({
              pos: new THREE.Vector3(candidate.x, ty - 0.35, candidate.z),
              scaleX: sc * 1.05,
              scaleY: Math.max(1.1, sc * 1.15), // High enough so canopies arch cleanly OVER camera!
              scaleZ: sc * 1.05,
              rotY,
              rotX: 0,
              rotZ: 0,
              color: pickCanopyColor(),
            });
          } else {
            broadleafTrees.push({
              pos: new THREE.Vector3(candidate.x, ty - 0.4, candidate.z),
              scaleX: sc * (0.85 + rand() * 0.35),
              scaleY: sc * (0.85 + rand() * 0.45),
              scaleZ: sc * (0.85 + rand() * 0.35),
              rotY: rand() * Math.PI * 2,
              rotX: (rand() - 0.5) * 0.08,
              rotZ: (rand() - 0.5) * 0.08,
              color: pickCanopyColor(),
            });
          }
        }
      }

      // Mid-slope forest belt (13m - 48m from road): dense continuous canopy carpet (Photo 1!)
      for (let layer = 0; layer < 2; layer++) {
        if (rand() < 0.62) {
          const farDist = ROAD_HALF_WIDTH + 13 + rand() * 38;
          candidate.copy(s.position).addScaledVector(s.right, side * farDist);
          if (isClearOfTrack(candidate.x, candidate.z, trunkClearSq)) {
            const ty = terrain.getHeightAt(candidate.x, candidate.z);
            const sc = 1.05 + rand() * 1.25;
            broadleafTrees.push({
              pos: new THREE.Vector3(candidate.x, ty - 0.6, candidate.z),
              scaleX: sc * (0.9 + rand() * 0.4),
              scaleY: sc * (0.85 + rand() * 0.4),
              scaleZ: sc * (0.9 + rand() * 0.4),
              rotY: rand() * Math.PI * 2,
              rotX: (rand() - 0.5) * 0.1,
              rotZ: (rand() - 0.5) * 0.1,
              color: pickCanopyColor(),
            });
          }
        }
      }

      // Humid Taiwanese bamboo groves clustered near embankments
      if (i % 3 === 0 && rand() < 0.22) {
        const bDist = ROAD_HALF_WIDTH + 3.0 + rand() * 7.5;
        candidate.copy(s.position).addScaledVector(s.right, side * bDist);
        if (isClearOfTrack(candidate.x, candidate.z, trunkClearSq)) {
          const ty = terrain.getHeightAt(candidate.x, candidate.z);
          for (let stalk = 0; stalk < 4; stalk++) {
            bambooStalks.push({
              pos: new THREE.Vector3(
                candidate.x + (rand() - 0.5) * 1.6,
                ty - 0.2,
                candidate.z + (rand() - 0.5) * 1.6
              ),
              scale: 0.85 + rand() * 0.75,
              leanX: (rand() - 0.5) * 0.18,
              leanZ: (rand() - 0.5) * 0.18,
            });
          }
        }
      }
    }
  }

  // =========================================================================
  // 2. DISTANT HILLSIDE JUNGLE CARPET (Grid-jittered scatter across mountain peaks!)
  // =========================================================================
  const gridStep = 18;
  for (let gx = terrain.minX + 35; gx < terrain.maxX - 35; gx += gridStep) {
    for (let gz = terrain.minZ + 35; gz < terrain.maxZ - 35; gz += gridStep) {
      if (rand() > 0.52) continue;
      const wx = gx + (rand() - 0.5) * gridStep * 0.9;
      const wz = gz + (rand() - 0.5) * gridStep * 0.9;
      if (!isClearOfTrack(wx, wz, (ROAD_HALF_WIDTH + 18) * (ROAD_HALF_WIDTH + 18))) continue;

      const ty = terrain.getHeightAt(wx, wz);
      const sc = 1.35 + rand() * 1.45;
      broadleafTrees.push({
        pos: new THREE.Vector3(wx, ty - 0.9, wz),
        scaleX: sc * (0.95 + rand() * 0.4),
        scaleY: sc * (0.85 + rand() * 0.4),
        scaleZ: sc * (0.95 + rand() * 0.4),
        rotY: rand() * Math.PI * 2,
        rotX: 0,
        rotZ: 0,
        color: pickCanopyColor(),
      });
    }
  }

  // =========================================================================
  // 3. BUILD INSTANCED MESHES (Ultra-fast single draw call per foliage layer)
  // =========================================================================
  const dummy = new THREE.Object3D();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4b3b2c,
    roughness: 0.95,
    flatShading: true,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });

  // 3a. Main Subtropical Broadleaf Forest
  if (broadleafTrees.length > 0) {
    const crownGeo = createBroadleafCrownGeometry(0);
    const trunkGeo = createBroadleafTrunkGeometry(0);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, broadleafTrees.length);
    const crowns = new THREE.InstancedMesh(crownGeo, canopyMat, broadleafTrees.length);
    crowns.receiveShadow = true;

    for (let i = 0; i < broadleafTrees.length; i++) {
      const t = broadleafTrees[i];
      dummy.position.copy(t.pos);
      dummy.rotation.set(t.rotX, t.rotY, t.rotZ);
      dummy.scale.set(t.scaleX, t.scaleY, t.scaleZ);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
      crowns.setColorAt(i, t.color);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    group.add(trunks, crowns);
  }

  // 3b. Overhanging Green-Tunnel Canopy Trees (cast dappled sunlight shadows on asphalt!)
  if (overhangTrees.length > 0) {
    const overhangCrownGeo = createBroadleafCrownGeometry(2.6);
    const overhangTrunkGeo = createBroadleafTrunkGeometry(1.0);

    const oTrunks = new THREE.InstancedMesh(overhangTrunkGeo, trunkMat, overhangTrees.length);
    const oCrowns = new THREE.InstancedMesh(overhangCrownGeo, canopyMat, overhangTrees.length);
    oTrunks.castShadow = true;
    oCrowns.castShadow = true;
    oCrowns.receiveShadow = true;

    for (let i = 0; i < overhangTrees.length; i++) {
      const t = overhangTrees[i];
      dummy.position.copy(t.pos);
      dummy.rotation.set(t.rotX, t.rotY, t.rotZ);
      dummy.scale.set(t.scaleX, t.scaleY, t.scaleZ);
      dummy.updateMatrix();
      oTrunks.setMatrixAt(i, dummy.matrix);
      oCrowns.setMatrixAt(i, dummy.matrix);
      oCrowns.setColorAt(i, t.color);
    }
    oTrunks.instanceMatrix.needsUpdate = true;
    oCrowns.instanceMatrix.needsUpdate = true;
    if (oCrowns.instanceColor) oCrowns.instanceColor.needsUpdate = true;
    group.add(oTrunks, oCrowns);
  }

  // 3c. Dense Roadside Embankment Shrubs & Hedges
  if (roadsideShrubs.length > 0) {
    const shrubGeo = createShrubClusterGeometry();
    const shrubMesh = new THREE.InstancedMesh(shrubGeo, canopyMat, roadsideShrubs.length);
    shrubMesh.receiveShadow = true;

    for (let i = 0; i < roadsideShrubs.length; i++) {
      const sh = roadsideShrubs[i];
      dummy.position.copy(sh.pos);
      dummy.rotation.set(sh.rotX, sh.rotY, sh.rotZ);
      dummy.scale.set(sh.scaleX, sh.scaleY, sh.scaleZ);
      dummy.updateMatrix();
      shrubMesh.setMatrixAt(i, dummy.matrix);
      shrubMesh.setColorAt(i, sh.color);
    }
    shrubMesh.instanceMatrix.needsUpdate = true;
    if (shrubMesh.instanceColor) shrubMesh.instanceColor.needsUpdate = true;
    group.add(shrubMesh);
  }

  // 3d. Taiwanese Mountain Bamboo Groves (stalks + leafy tops)
  if (bambooStalks.length > 0) {
    const bambooGeo = new THREE.CylinderGeometry(0.055, 0.085, 9.0, 5);
    bambooGeo.translate(0, 4.5, 0);
    const bambooMat = new THREE.MeshStandardMaterial({
      color: 0x6b9446,
      roughness: 0.65,
    });
    const leafTopGeo = new THREE.DodecahedronGeometry(0.95, 0);
    leafTopGeo.scale(1.2, 0.65, 1.2);
    leafTopGeo.translate(0, 8.6, 0);
    const leafTopMat = new THREE.MeshStandardMaterial({
      color: 0x5c8f36,
      roughness: 0.85,
      flatShading: true,
    });

    const bambooMesh = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooStalks.length);
    const bambooLeaves = new THREE.InstancedMesh(leafTopGeo, leafTopMat, bambooStalks.length);
    for (let i = 0; i < bambooStalks.length; i++) {
      const b = bambooStalks[i];
      dummy.position.copy(b.pos);
      dummy.rotation.set(b.leanX, 0, b.leanZ);
      dummy.scale.set(1, b.scale, 1);
      dummy.updateMatrix();
      bambooMesh.setMatrixAt(i, dummy.matrix);
      bambooLeaves.setMatrixAt(i, dummy.matrix);
    }
    bambooMesh.instanceMatrix.needsUpdate = true;
    bambooLeaves.instanceMatrix.needsUpdate = true;
    group.add(bambooMesh, bambooLeaves);
  }

  return group;
}
