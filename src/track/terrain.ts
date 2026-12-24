import * as THREE from 'three';
import { ROAD_HALF_WIDTH, TrackClearanceXZ, TrackData } from './trackData';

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
  const n1 = Math.sin(x * 0.0085 + 0.4) * Math.cos(z * 0.0095 - 0.7) * 32;
  const n2 = Math.sin(x * 0.021 - z * 0.017) * 14;
  const n3 = Math.cos(x * 0.048 + z * 0.042) * 5.0;
  return n1 + n2 + n3;
}

function coastalNoise(x: number, z: number): number {
  const n1 = Math.sin(x * 0.007 + 0.6) * Math.cos(z * 0.008 - 0.3) * 24;
  const n2 = Math.sin(x * 0.019 + z * 0.015) * 9.5;
  const n3 = Math.cos(x * 0.042 - z * 0.039) * 3.2;
  const n4 = Math.sin(x * 0.095 + z * 0.088) * 1.1;
  return n1 + n2 + n3 + n4;
}

/**
 * Generates high-detail seamless tileable coastal micro-texture (sand grain, grass/soil speckle,
 * stratified rock texture) + matching bump map so the coastline never looks like flat color blocks.
 */
function createCoastalTerrainTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Neutral bright base so vertexColors stay accurate while gaining rich tactile micro-detail
  cCtx.fillStyle = '#ecebe6';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Soft organic soil/sand patches
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 8 + rand() * 34;
    const ry = 4 + rand() * 18;
    const shade = Math.floor(210 + rand() * 42);
    const bShade = Math.floor(96 + rand() * 72);
    cCtx.fillStyle = `rgba(${shade},${shade - 2},${shade - 6},0.16)`;
    cCtx.beginPath();
    cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = `rgba(${bShade},${bShade},${bShade},0.22)`;
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine sand grains, grass blades & rock grit speckles
  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.4;
    const h = 1 + rand() * 2.4;
    const dark = rand() < 0.5;
    cCtx.fillStyle = dark ? 'rgba(130,124,112,0.18)' : 'rgba(255,253,245,0.22)';
    cCtx.fillRect(x, y, w, h);

    bCtx.fillStyle = dark ? 'rgba(65,65,65,0.26)' : 'rgba(205,205,205,0.26)';
    bCtx.fillRect(x, y, w, h);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(78, 78);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(78, 78);
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

export function buildTerrain(track: TrackData): TerrainData {
  if (track.routeId === 'coastal') {
    return buildCoastalTerrain(track);
  }
  if (track.routeId === 'oldstreet') {
    return buildOldStreetTerrain(track);
  }
  return buildMountainTerrain(track);
}

/**
 * Generates a low-poly Taiwanese mountain terrain conforming smoothly to the
 * 4.3 km Route 9 track elevation profile using fast spatial-hashed centerline distance queries,
 * keeping a generously carved roadbed so terrain NEVER clips through banked asphalt.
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

  const margin = 190;
  minX -= margin;
  maxX += margin;
  minZ -= margin;
  maxZ += margin;

  const sizeX = maxX - minX;
  const sizeZ = maxZ - minZ;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const segsX = 185;
  const segsZ = 185;

  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(centerX, 0, centerZ);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const heightGrid = new Float32Array(posAttr.count);

  const cValley = new THREE.Color(0x284b26);
  const cForest = new THREE.Color(0x3f6b2e);
  const cGrass = new THREE.Color(0x5d8536);
  const cRock = new THREE.Color(0x63696d);
  const cShoulder = new THREE.Color(0x4f6834);
  const tempColor = new THREE.Color();

  const clearance: TrackClearanceXZ = {
    dist: 0,
    nearestY: 12,
    nearestCurv: 0,
    signedLateral: 0,
    nearestT: 0,
    coastalSector: 'surf_cliff',
  };

  for (let v = 0; v < posAttr.count; v++) {
    const vx = posAttr.getX(v);
    const vz = posAttr.getZ(v);

    track.distanceToCenterlineXZ(vx, vz, clearance);
    const { dist, nearestY, nearestCurv } = clearance;
    const clearWidth = ROAD_HALF_WIDTH + 4.0;

    let y: number;
    if (dist < clearWidth) {
      y = nearestY - 1.1;
      tempColor.copy(cShoulder);
    } else {
      const blend = THREE.MathUtils.smoothstep(dist, clearWidth, clearWidth + 58);
      const hill = mountainNoise(vx, vz);
      const ridgeLift = Math.max(0, (dist - 36) * 0.16) * (hill > 0 ? 1.25 : 0.45);
      const naturalY = nearestY - 1.1 + hill * blend + ridgeLift * blend;
      const shoulderY = nearestY - 1.0 + Math.min(dist - clearWidth, 4) * (hill > 4 ? 0.3 : -0.2);
      y = THREE.MathUtils.lerp(shoulderY, naturalY, blend);

      const elevFactor = THREE.MathUtils.clamp((y - 10) / 115, 0, 1);
      if (dist < clearWidth + 8) {
        const rockiness = Math.min(0.75, Math.abs(nearestCurv) * 20);
        tempColor.copy(cGrass).lerp(cRock, rockiness);
      } else if (hill > 20) {
        tempColor.copy(cForest).lerp(cRock, 0.32);
      } else {
        tempColor
          .copy(cValley)
          .lerp(cForest, elevFactor)
          .lerp(cGrass, Math.max(0, (hill + 14) / 68) * 0.35);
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

  return makeTerrainData(mesh, minX, maxX, minZ, maxZ, segsX, segsZ, heightGrid);
}

/**
 * Generates an asymmetric coastal headland & sandy-beach terrain for the Tai-2 Coastal Sunshine route:
 * - Inland side (signedLateral < 0): Lush green grassy headlands, warm golden-brown rocky bluffs & hills
 * - Ocean side (signedLateral > 0): Gently sloping golden sand beach on Sector 1 (Photo 4),
 *   dramatic coastal cliffs dropping into the sea on Sectors 2-4 (Photos 1, 2, 3),
 *   plus scenic wooded islets in the Emerald Cove bay (Photo 3)!
 */
export function buildCoastalTerrain(track: TrackData): TerrainData {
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

  const margin = 280;
  minX -= margin;
  maxX += margin;
  minZ -= margin;
  maxZ += margin;

  const sizeX = maxX - minX;
  const sizeZ = maxZ - minZ;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const segsX = 260;
  const segsZ = 260;

  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(centerX, 0, centerZ);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const heightGrid = new Float32Array(posAttr.count);

  const cSand = new THREE.Color(0xe6d4b1);
  const cWetSand = new THREE.Color(0xb89f76);
  const cGrassBright = new THREE.Color(0x528a34);
  const cGrassDeep = new THREE.Color(0x356527);
  const cGoldenBluff = new THREE.Color(0x9b8254);
  const cCliffRock = new THREE.Color(0x5c6369);
  const cAutumnHill = new THREE.Color(0x8d763a);
  const cSeaFloor = new THREE.Color(0x1b5368);
  const tempColor = new THREE.Color();

  // Scenic cove islets & distant bay headland (Photo 3 overlook view!)
  const islets: [number, number, number, number][] = [
    [-815, -355, 58, 17], // Inner cove wooded islet
    [-935, -455, 78, 26], // Mid-bay rocky-green peninsula island
    [-1040, -240, 120, 42], // Distant coastal headland framing the bay
    [-1050, -680, 110, 38], // Northern distant cape
  ];

  const clearance: TrackClearanceXZ = {
    dist: 0,
    nearestY: 4,
    nearestCurv: 0,
    signedLateral: 0,
    nearestT: 0,
    coastalSector: 'boardwalk',
  };

  for (let v = 0; v < posAttr.count; v++) {
    const vx = posAttr.getX(v);
    const vz = posAttr.getZ(v);

    track.distanceToCenterlineXZ(vx, vz, clearance);
    const { dist, nearestY, signedLateral, coastalSector } = clearance;
    const clearWidth = ROAD_HALF_WIDTH + 3.6;
    const noise = coastalNoise(vx, vz);

    let y: number;

    if (dist < clearWidth) {
      // Roadbed foundation — strictly below road surface
      y = nearestY - 1.1;
      if (coastalSector === 'boardwalk') {
        tempColor.copy(cSand).lerp(cGrassBright, 0.25);
      } else if (coastalSector === 'sunlit_cliff') {
        tempColor.copy(cGoldenBluff);
      } else {
        tempColor.copy(cGrassBright).lerp(cCliffRock, 0.35);
      }
    } else if (signedLateral > 0) {
      // ================================================================
      // OCEAN SIDE (Right side of loop): Beach / Cliffs -> Sea Floor
      // ================================================================
      const seaDist = dist - clearWidth;

      if (coastalSector === 'boardwalk') {
        // Gentle golden sandy beach with organic shoreline curves & smooth wet-sand gradient (Photo 4)
        const shoreJitter = Math.sin(vz * 0.032) * 5.5 + Math.cos(vz * 0.078 + vx * 0.02) * 2.5;
        const beachDrop = THREE.MathUtils.smoothstep(seaDist + shoreJitter, 0, 58);
        y = THREE.MathUtils.lerp(nearestY - 0.9, -6.5, beachDrop) + noise * 0.045 * beachDrop;
        if (y > 1.25) {
          const grassEdge = THREE.MathUtils.smoothstep(seaDist, 10, 0);
          tempColor.copy(cSand).lerp(cGrassBright, grassEdge * 0.35);
        } else if (y > -0.35) {
          const wetMix = THREE.MathUtils.smoothstep(y, 1.25, -0.2);
          tempColor.copy(cSand).lerp(cWetSand, wetMix);
        } else {
          const deepMix = THREE.MathUtils.smoothstep(y, -0.35, -3.2);
          tempColor.copy(cWetSand).lerp(cSeaFloor, deepMix);
        }
      } else if (coastalSector === 'sunlit_cliff') {
        // Golden dirt shoulder -> dramatic sheer coastal bluff plunging to sea (Photo 1)
        const shoulder = THREE.MathUtils.smoothstep(seaDist, 0, 10);
        const plunge = THREE.MathUtils.smoothstep(seaDist, 7, 54);
        const shoulderY = nearestY - 0.85 - shoulder * 1.4;
        y = THREE.MathUtils.lerp(shoulderY, -13.0, plunge) + noise * 0.14 * plunge;
        if (y > 2.0) {
          tempColor.copy(cGoldenBluff).lerp(cCliffRock, THREE.MathUtils.clamp(plunge * 0.7, 0, 0.7));
        } else if (y > -1.0) {
          tempColor.copy(cCliffRock);
        } else {
          tempColor.copy(cSeaFloor);
        }
      } else {
        // Surf cliff (Photo 2) & Cove overlook (Photo 3): Grassy/rocky headland dropping to sea
        const dropSpan = coastalSector === 'cove_overlook' ? 78 : 48;
        const plunge = THREE.MathUtils.smoothstep(seaDist, 0, dropSpan);
        y = THREE.MathUtils.lerp(nearestY - 0.9, -12.5, plunge) + noise * 0.16 * plunge;

        // Add scenic wooded islets & distant headland across the Emerald Cove!
        for (let k = 0; k < islets.length; k++) {
          const [ix, iz, rad, peakH] = islets[k];
          const dIslet = Math.hypot(vx - ix, vz - iz);
          if (dIslet < rad * 1.25 && dist > clearWidth + 24) {
            const hFactor = Math.pow(Math.max(0, 1 - dIslet / rad), 1.45);
            const isletY = -3.0 + (peakH + Math.abs(noise) * 0.25) * hFactor;
            if (isletY > y) y = isletY;
          }
        }

        if (y > 3.5) {
          const warmMix = coastalSector === 'cove_overlook' ? 0.28 : 0.08;
          tempColor.copy(cGrassBright).lerp(cAutumnHill, warmMix).lerp(cCliffRock, Math.max(0, (1 - plunge) * 0.2));
        } else if (y > 0.2) {
          tempColor.copy(cCliffRock).lerp(cWetSand, 0.25);
        } else {
          tempColor.copy(cSeaFloor);
        }
      }
    } else {
      // ================================================================
      // INLAND SIDE (Left side of loop): Lush coastal hills & golden bluffs
      // ================================================================
      const inlandDist = dist - clearWidth;
      const blend = THREE.MathUtils.smoothstep(inlandDist, 0, 62);

      if (coastalSector === 'boardwalk') {
        // Gentle low sandy dunes & green coastal scrub (Photo 4)
        const duneRise = Math.min(inlandDist * 0.12, 16) + Math.max(0, noise * 0.45);
        y = nearestY - 0.8 + duneRise * blend;
        tempColor.copy(cSand).lerp(cGrassBright, THREE.MathUtils.smoothstep(inlandDist, 2, 22));
      } else {
        // Rising grassy coastal ridges & rock faces (Photos 1, 2, 3)
        const hillRise = Math.min(inlandDist * 0.34, 62) + noise * 0.72;
        const naturalY = nearestY - 0.6 + hillRise;
        const shoulderY = nearestY - 0.6 + Math.min(inlandDist, 5) * 0.45;
        y = THREE.MathUtils.lerp(shoulderY, naturalY, blend);

        if (coastalSector === 'sunlit_cliff') {
          tempColor.copy(cGoldenBluff).lerp(cGrassDeep, THREE.MathUtils.clamp((y - 25) / 55, 0, 0.65));
        } else if (coastalSector === 'cove_overlook') {
          tempColor.copy(cGrassDeep).lerp(cAutumnHill, Math.max(0, Math.sin(vx * 0.014 + vz * 0.012) * 0.5 + 0.2));
        } else {
          tempColor.copy(cGrassBright).lerp(cGrassDeep, THREE.MathUtils.clamp((y - 12) / 55, 0, 0.8));
          if (inlandDist < 12) {
            tempColor.lerp(cCliffRock, 0.25);
          }
        }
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

  const { map, bumpMap } = createCoastalTerrainTextures();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap,
    bumpScale: 0.42,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'CoastalTerrain';

  return makeTerrainData(mesh, minX, maxX, minZ, maxZ, segsX, segsZ, heightGrid);
}

/**
 * Generates a Hakka valley & town terrain for the Nostalgic Old Street route:
 * - Flat town footprint along main_street & temple_plaza so 2-3F shop-houses sit flush
 * - Sunlit terraced green rice paddies & farmland along country_lane
 * - Gentle rolling Taiwanese foothills rising in the distance behind rooftops (Photo 3)
 */
export function buildOldStreetTerrain(track: TrackData): TerrainData {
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

  const margin = 240;
  minX -= margin;
  maxX += margin;
  minZ -= margin;
  maxZ += margin;

  const sizeX = maxX - minX;
  const sizeZ = maxZ - minZ;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const segsX = 180;
  const segsZ = 180;

  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(centerX, 0, centerZ);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const heightGrid = new Float32Array(posAttr.count);

  const cTownGround = new THREE.Color(0x9a948c);
  const cPaddyBright = new THREE.Color(0x6d9c42);
  const cPaddyDeep = new THREE.Color(0x4b7d31);
  const cPaddyGold = new THREE.Color(0x8fa349);
  const cFoothill = new THREE.Color(0x3a642d);
  const cDistantRidge = new THREE.Color(0x2d5128);
  const tempColor = new THREE.Color();

  const clearance: TrackClearanceXZ = {
    dist: 0,
    nearestY: 10,
    nearestCurv: 0,
    signedLateral: 0,
    nearestT: 0,
    coastalSector: 'boardwalk',
    oldStreetSector: 'main_street',
  };

  for (let v = 0; v < posAttr.count; v++) {
    const vx = posAttr.getX(v);
    const vz = posAttr.getZ(v);

    track.distanceToCenterlineXZ(vx, vz, clearance);
    const { dist, nearestY, oldStreetSector } = clearance;
    const isTown = oldStreetSector !== 'country_lane';
    const flatRadius = isTown ? ROAD_HALF_WIDTH + 22 : ROAD_HALF_WIDTH + 5;

    let y: number;
    if (dist < ROAD_HALF_WIDTH + 2.5) {
      y = nearestY - 0.55;
      tempColor.copy(cTownGround);
    } else if (dist < flatRadius) {
      y = nearestY - 0.25;
      if (isTown) {
        tempColor.copy(cTownGround);
      } else {
        tempColor.copy(cPaddyBright);
      }
    } else {
      const hillBlend = THREE.MathUtils.smoothstep(dist, flatRadius + 24, flatRadius + 150);
      const wave =
        Math.sin(vx * 0.009 + 0.5) * Math.cos(vz * 0.0085 - 0.4) * 26 +
        Math.sin(vx * 0.022 - vz * 0.018) * 10;
      const ridgeRise = Math.max(0, (dist - (flatRadius + 22)) * 0.28);
      y = nearestY - 0.25 + (Math.max(0, wave + 12) + ridgeRise) * hillBlend;

      if (hillBlend < 0.28) {
        // Flat Hakka valley rice paddies / farmland patchwork
        const cell =
          ((Math.floor(vx / 34) * 7 + Math.floor(vz / 34) * 13) % 3 + 3) % 3;
        if (cell === 0) tempColor.copy(cPaddyBright);
        else if (cell === 1) tempColor.copy(cPaddyDeep);
        else tempColor.copy(cPaddyGold);
        if (isTown && dist < flatRadius + 14) {
          tempColor.lerp(cTownGround, 1 - (dist - flatRadius) / 14);
        }
      } else {
        tempColor
          .copy(cFoothill)
          .lerp(cDistantRidge, THREE.MathUtils.clamp((y - 24) / 55, 0, 1));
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
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'OldStreetTerrain';

  return makeTerrainData(mesh, minX, maxX, minZ, maxZ, segsX, segsZ, heightGrid);
}

function makeTerrainData(
  mesh: THREE.Mesh,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  segsX: number,
  segsZ: number,
  heightGrid: Float32Array
): TerrainData {
  const sizeX = maxX - minX;
  const sizeZ = maxZ - minZ;
  const cols = segsX + 1;
  const rows = segsZ + 1;

  function getHeightAt(x: number, z: number): number {
    const u = THREE.MathUtils.clamp((x - minX) / sizeX, 0, 1) * segsX;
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
