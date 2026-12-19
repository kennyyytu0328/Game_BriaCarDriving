import * as THREE from 'three';
import { TerrainData } from '../track/terrain';
import { ROAD_HALF_WIDTH, TrackClearanceXZ, TrackData } from '../track/trackData';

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
 * Organic billowing subtropical broadleaf tree crown (樟樹 / 相思樹 / 楠木).
 * Max horizontal radius ~3.55m at scale = 1.
 */
function createBroadleafCrownGeometry(overhangBiasX = 0, canopyLiftY = 0): THREE.BufferGeometry {
  const puffs: THREE.BufferGeometry[] = [];
  const specs: [number, number, number, number, number, number][] = [
    [0 + overhangBiasX * 0.55, 6.2 + canopyLiftY, 0, 2.45, 0.78, 1.06],
    [-1.35 + overhangBiasX * 0.3, 5.4 + canopyLiftY, 0.8, 1.85, 0.74, 1.02],
    [1.45 + overhangBiasX * 0.9, 5.6 + canopyLiftY, -0.6, 1.95, 0.72, 1.1],
    [0.3 + overhangBiasX * 0.65, 5.3 + canopyLiftY, -1.35, 1.75, 0.76, 1.0],
    [-0.4 + overhangBiasX * 0.45, 7.3 + canopyLiftY, 0.25, 1.8, 0.72, 1.04],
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
function createBroadleafTrunkGeometry(trunkHeight = 4.8, leanX = 0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const mainTrunk = new THREE.CylinderGeometry(0.20, 0.36, trunkHeight, 6);
  mainTrunk.translate(0, trunkHeight * 0.5, 0);
  if (leanX !== 0) {
    mainTrunk.rotateZ(-leanX * 0.08);
  }
  parts.push(mainTrunk);

  const branchA = new THREE.CylinderGeometry(0.11, 0.18, 2.4, 5);
  branchA.rotateZ(0.42);
  branchA.translate(-0.65 + leanX * 0.2, trunkHeight - 0.3, 0.25);
  parts.push(branchA);

  const branchB = new THREE.CylinderGeometry(0.11, 0.18, 2.6, 5);
  branchB.rotateZ(-0.48);
  branchB.translate(0.75 + leanX * 0.35, trunkHeight - 0.1, -0.2);
  parts.push(branchB);

  return mergeSimpleGeometries(parts);
}

/**
 * Dense multi-puff roadside shrub / jungle embankment bush geometry.
 * Max horizontal radius ~1.85m at scale = 1.
 */
function createShrubClusterGeometry(): THREE.BufferGeometry {
  const puffs: THREE.BufferGeometry[] = [];
  const specs: [number, number, number, number][] = [
    [0, 0.72, 0, 1.05],
    [-0.75, 0.52, 0.40, 0.78],
    [0.75, 0.56, -0.32, 0.82],
    [0.08, 1.18, 0.12, 0.68],
  ];
  for (const [x, y, z, r] of specs) {
    const g = new THREE.DodecahedronGeometry(r, 0);
    g.scale(1.1, 0.78, 1.1);
    g.translate(x, y, z);
    puffs.push(g);
  }
  return mergeSimpleGeometries(puffs);
}

/**
 * Generates an authentic, ultra-lush Taiwanese Bei-Yi subtropical mountain forest
 * with STRICT outer-radius road clearance checks against the exact continuous spline
 * so ZERO bushes, trunks, or low foliage can EVER intrude onto the asphalt or guardrails!
 */
export function buildMountainVegetation(track: TrackData, terrain: TerrainData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MountainVegetation';

  const rand = mulberry32(909188);
  const { samples } = track;
  const n = samples.length;

  // Guardrail outer edge sits at ROAD_HALF_WIDTH + 0.55m
  const guardrailOuterEdge = ROAD_HALF_WIDTH + 0.65;
  const clearance: TrackClearanceXZ = { dist: 0, nearestY: 12, nearestCurv: 0 };

  // Rich Taiwanese subtropical broadleaf green palette
  const canopyPalette = [
    new THREE.Color(0x285224),
    new THREE.Color(0x2f6129),
    new THREE.Color(0x3c722d),
    new THREE.Color(0x4b8231),
    new THREE.Color(0x5e9436),
    new THREE.Color(0x73a63e),
    new THREE.Color(0x4c6e2c),
    new THREE.Color(0x83a649),
    new THREE.Color(0x9cb389), // occasional blooming tung tree (油桐花)
  ];

  const shrubPalette = [
    new THREE.Color(0x346125),
    new THREE.Color(0x467a2d),
    new THREE.Color(0x5b8f33),
    new THREE.Color(0x72a33a),
    new THREE.Color(0x2c5222),
  ];

  function pickCanopyColor(): THREE.Color {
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
  // 1. ROADSIDE CORRIDOR: Strict radius-checked shrubs, trees & high green tunnels
  // =========================================================================
  for (let i = 0; i < n; i += 2) {
    const s = samples[i];

    for (const side of [-1, 1]) {
      // 1a. Embankment shrubs hugging STRICTLY OUTSIDE the guardrail
      const shrubScale = 0.7 + rand() * 0.9;
      const shrubScaleX = shrubScale * (0.9 + rand() * 0.35);
      const shrubScaleZ = shrubScale * (0.9 + rand() * 0.35);
      const shrubRadius = 1.9 * Math.max(shrubScaleX, shrubScaleZ);
      const shrubDist = guardrailOuterEdge + shrubRadius + 0.55 + rand() * 3.8;

      candidate.copy(s.position).addScaledVector(s.right, side * shrubDist);
      track.distanceToCenterlineXZ(candidate.x, candidate.z, clearance);
      if (clearance.dist >= guardrailOuterEdge + shrubRadius + 0.35) {
        const ty = terrain.getHeightAt(candidate.x, candidate.z);
        const y = THREE.MathUtils.clamp(ty, clearance.nearestY - 2.6, clearance.nearestY + 3.2);
        roadsideShrubs.push({
          pos: new THREE.Vector3(candidate.x, y - 0.15, candidate.z),
          scaleX: shrubScaleX,
          scaleY: shrubScale * (0.75 + rand() * 0.55),
          scaleZ: shrubScaleZ,
          rotY: rand() * Math.PI * 2,
          rotX: 0,
          rotZ: 0,
          color: shrubPalette[Math.floor(rand() * shrubPalette.length)],
        });
      }

      // 1b. Frontline tall broadleaf trees (outer crown radius kept strictly outside asphalt!)
      if (rand() < 0.78) {
        const sc = 0.85 + rand() * 0.95;
        const scX = sc * (0.85 + rand() * 0.3);
        const scZ = sc * (0.85 + rand() * 0.3);
        const crownRadius = 3.55 * Math.max(scX, scZ);

        // ~22% tall green-tunnel trees arching HIGH overhead (y >= roadY + 7m, never blocking car/camera!)
        const wantOverhang = rand() < 0.22;
        if (wantOverhang) {
          const trunkDist = guardrailOuterEdge + 3.4 + rand() * 2.5;
          candidate.copy(s.position).addScaledVector(s.right, side * trunkDist);
          track.distanceToCenterlineXZ(candidate.x, candidate.z, clearance);
          const ty = terrain.getHeightAt(candidate.x, candidate.z);

          // Only place overhanging green-tunnel trees on level or higher embankments so canopy stays HIGH above road!
          if (clearance.dist >= guardrailOuterEdge + 3.0 && ty >= clearance.nearestY - 1.0) {
            const inwardX = -side * s.right.x;
            const inwardZ = -side * s.right.z;
            const rotY = Math.atan2(-inwardZ, inwardX);
            const tallScaleY = Math.max(1.15, sc * 1.12);
            overhangTrees.push({
              pos: new THREE.Vector3(candidate.x, ty - 0.35, candidate.z),
              scaleX: sc,
              scaleY: tallScaleY,
              scaleZ: sc,
              rotY,
              rotX: 0,
              rotZ: 0,
              color: pickCanopyColor(),
            });
          }
        } else {
          // Regular lush broadleaf tree: entire foliage stays safely outside the road edge!
          const treeDist = guardrailOuterEdge + crownRadius + 0.8 + rand() * 10.5;
          candidate.copy(s.position).addScaledVector(s.right, side * treeDist);
          track.distanceToCenterlineXZ(candidate.x, candidate.z, clearance);
          if (clearance.dist >= guardrailOuterEdge + crownRadius + 0.4) {
            const ty = terrain.getHeightAt(candidate.x, candidate.z);
            broadleafTrees.push({
              pos: new THREE.Vector3(candidate.x, ty - 0.45, candidate.z),
              scaleX: scX,
              scaleY: sc * (0.85 + rand() * 0.42),
              scaleZ: scZ,
              rotY: rand() * Math.PI * 2,
              rotX: (rand() - 0.5) * 0.06,
              rotZ: (rand() - 0.5) * 0.06,
              color: pickCanopyColor(),
            });
          }
        }
      }

      // 1c. Mid-slope continuous canopy carpet (18m - 62m from road edge)
      if (rand() < 0.72) {
        const sc = 1.15 + rand() * 1.3;
        const crownRadius = 3.6 * sc;
        const farDist = guardrailOuterEdge + crownRadius + 11 + rand() * 44;
        candidate.copy(s.position).addScaledVector(s.right, side * farDist);
        track.distanceToCenterlineXZ(candidate.x, candidate.z, clearance);
        if (clearance.dist >= guardrailOuterEdge + crownRadius + 2.5) {
          const ty = terrain.getHeightAt(candidate.x, candidate.z);
          broadleafTrees.push({
            pos: new THREE.Vector3(candidate.x, ty - 0.65, candidate.z),
            scaleX: sc * (0.9 + rand() * 0.35),
            scaleY: sc * (0.85 + rand() * 0.38),
            scaleZ: sc * (0.9 + rand() * 0.35),
            rotY: rand() * Math.PI * 2,
            rotX: (rand() - 0.5) * 0.08,
            rotZ: (rand() - 0.5) * 0.08,
            color: pickCanopyColor(),
          });
        }
      }

      // 1d. Taiwanese mountain bamboo groves strictly outside road corridor
      if (i % 6 === 0 && rand() < 0.25) {
        const bDist = guardrailOuterEdge + 3.6 + rand() * 8.5;
        candidate.copy(s.position).addScaledVector(s.right, side * bDist);
        track.distanceToCenterlineXZ(candidate.x, candidate.z, clearance);
        if (clearance.dist >= guardrailOuterEdge + 3.2) {
          const ty = terrain.getHeightAt(candidate.x, candidate.z);
          for (let stalk = 0; stalk < 4; stalk++) {
            const sx = candidate.x + (rand() - 0.5) * 1.5;
            const sz = candidate.z + (rand() - 0.5) * 1.5;
            track.distanceToCenterlineXZ(sx, sz, clearance);
            if (clearance.dist < guardrailOuterEdge + 2.6) continue;
            bambooStalks.push({
              pos: new THREE.Vector3(sx, ty - 0.2, sz),
              scale: 0.85 + rand() * 0.75,
              leanX: (rand() - 0.5) * 0.12,
              leanZ: (rand() - 0.5) * 0.12,
            });
          }
        }
      }
    }
  }

  // =========================================================================
  // 2. DISTANT HILLSIDE JUNGLE CARPET (Covers mountain ridges across the 4.3 km pass)
  // =========================================================================
  const gridStep = 26;
  for (let gx = terrain.minX + 40; gx < terrain.maxX - 40; gx += gridStep) {
    for (let gz = terrain.minZ + 40; gz < terrain.maxZ - 40; gz += gridStep) {
      if (rand() > 0.54) continue;
      const wx = gx + (rand() - 0.5) * gridStep * 0.88;
      const wz = gz + (rand() - 0.5) * gridStep * 0.88;
      const sc = 1.45 + rand() * 1.55;
      const crownRadius = 3.7 * sc;

      track.distanceToCenterlineXZ(wx, wz, clearance);
      if (clearance.dist < guardrailOuterEdge + crownRadius + 8.0) continue;

      const ty = terrain.getHeightAt(wx, wz);
      broadleafTrees.push({
        pos: new THREE.Vector3(wx, ty - 1.0, wz),
        scaleX: sc * (0.95 + rand() * 0.35),
        scaleY: sc * (0.85 + rand() * 0.38),
        scaleZ: sc * (0.95 + rand() * 0.35),
        rotY: rand() * Math.PI * 2,
        rotX: 0,
        rotZ: 0,
        color: pickCanopyColor(),
      });
    }
  }

  // =========================================================================
  // 3. BUILD INSTANCED MESHES (60 FPS single draw call per foliage layer)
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
    const crownGeo = createBroadleafCrownGeometry(0, 0);
    const trunkGeo = createBroadleafTrunkGeometry(4.8, 0);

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

  // 3b. Tall Overhanging Green-Tunnel Canopy Trees (canopy lifted +2.4m so it arches HIGH overhead!)
  if (overhangTrees.length > 0) {
    const overhangCrownGeo = createBroadleafCrownGeometry(2.4, 2.4);
    const overhangTrunkGeo = createBroadleafTrunkGeometry(7.2, 0.7);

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

  // 3c. Dense Roadside Embankment Shrubs & Hedges (strictly outside guardrails!)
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

  // 3d. Taiwanese Mountain Bamboo Groves
  if (bambooStalks.length > 0) {
    const bambooGeo = new THREE.CylinderGeometry(0.055, 0.085, 9.2, 5);
    bambooGeo.translate(0, 4.6, 0);
    const bambooMat = new THREE.MeshStandardMaterial({
      color: 0x6b9446,
      roughness: 0.65,
    });
    const leafTopGeo = new THREE.DodecahedronGeometry(0.95, 0);
    leafTopGeo.scale(1.2, 0.65, 1.2);
    leafTopGeo.translate(0, 8.8, 0);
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
