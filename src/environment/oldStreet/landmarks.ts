import * as THREE from 'three';
import { ROAD_HALF_WIDTH, TrackData } from '../../track/trackData';
import {
  createAgedPlasterPbr,
  createRedBrickPbr,
  createRoofTilePbr,
  createTerrazzoPbr,
} from './textures';
import { applyBoxTriplanarUVs, mergeGeometries } from './types';

export interface LandmarkZone {
  /** Center spline parameter t in [0, 1) */
  t: number;
  /** Half-width along spline in meters to reserve */
  halfLengthMeters: number;
  /** Which side to reserve: -1 (left), +1 (right), or 0 (both sides / spans road) */
  side: -1 | 0 | 1;
}

export interface LandmarksResult {
  group: THREE.Group;
  setLightMode: (isDusk: boolean) => void;
}

/**
 * Exact spline zones reserved for our 4 Round-4 Old Street hero landmarks so generic
 * shophouses, parked cars, and streetlamps never clip into them.
 */
export const OLD_STREET_LANDMARK_ZONES: LandmarkZone[] = [
  // 1. Grand Old Street Entrance Paifang Archway spanning the carriageway (~42m past start)
  { t: 0.017, halfLengthMeters: 7.5, side: 0 },
  // 2. Hero Shopfront A: 新美珍古早味布丁蛋糕 Flagship Bakery (right side, ~88m past start)
  { t: 0.036, halfLengthMeters: 8.6, side: 1 },
  // 3. Hero Building B: 和順百年巴洛克紅磚洋樓 Grand Mansion (left side, ~138m past start)
  { t: 0.056, halfLengthMeters: 9.0, side: -1 },
  // 4. Grand Hakka Temple Complex (客庄慈天宮＋石板廟埕＋天公爐＋八角金爐＋老榕樹, outer left of temple_plaza)
  { t: 0.388, halfLengthMeters: 21.0, side: -1 },
];

export function isReservedByLandmark(
  t: number,
  totalLength: number,
  side: -1 | 1,
  includeRoadSpan = true
): boolean {
  for (const z of OLD_STREET_LANDMARK_ZONES) {
    if (z.side !== 0 && z.side !== side) continue;
    if (z.side === 0 && !includeRoadSpan) continue;
    let dt = Math.abs(t - z.t);
    if (dt > 0.5) dt = 1 - dt;
    if (dt * totalLength < z.halfLengthMeters) {
      return true;
    }
  }
  return false;
}

function makeBox(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  uvScale = 0
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  geo.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  return uvScale > 0 ? applyBoxTriplanarUVs(geo, uvScale, uvScale) : geo;
}

/**
 * Generates ornate traditional Taiwanese gold-on-crimson / gold-on-ebony plaque textures
 * for Paifang Archway, Temple Main Hall, and Hero Heritage Landmarks.
 */
function createPlaqueTexture(opts: {
  title: string;
  sub?: string;
  bg: string;
  fg: string;
  border: string;
  width?: number;
  height?: number;
  fontSize?: number;
}): THREE.CanvasTexture {
  const w = opts.width ?? 512;
  const h = opts.height ?? 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = opts.bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative sheen
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,235,180,0.14)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(20,8,4,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Double carved ornamental gold border + corner fretwork squares
  ctx.strokeStyle = opts.border;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.fillStyle = opts.border;
  for (const [cx, cy] of [
    [22, 22],
    [w - 34, 22],
    [22, h - 34],
    [w - 34, h - 34],
  ]) {
    ctx.fillRect(cx, cy, 12, 12);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.fg;
  const fs = opts.fontSize ?? (opts.sub ? 54 : 68);
  ctx.font = `bold ${fs}px "Microsoft JhengHei", "PingFang TC", serif`;
  ctx.fillText(opts.title, w * 0.5, opts.sub ? h * 0.42 : h * 0.52);

  if (opts.sub) {
    ctx.font = 'bold 22px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.globalAlpha = 0.92;
    ctx.fillText(opts.sub, w * 0.5, h * 0.78);
    ctx.globalAlpha = 1.0;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates golden glazed Taiwanese temple roof tile texture (琉璃金黃／橙紅筒瓦).
 */
function createGlazedTempleTileTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c97a1f';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0.0, '#7c430e');
    grad.addColorStop(0.35, '#f2ad35');
    grad.addColorStop(0.68, '#d4841c');
    grad.addColorStop(1.0, '#6e3a0c');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, size);
  }
  ctx.fillStyle = 'rgba(65,30,8,0.38)';
  for (let y = 0; y < size; y += 22) {
    ctx.fillRect(0, y, size, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Creates a rich bakery glass display window texture showcasing golden sponge cakes,
 * gift boxes, warm bakery spotlights, and wooden cabinetry for 新美珍古早味布丁蛋糕!
 */
function createBakeryDisplayTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#fff7dc');
  bg.addColorStop(0.35, '#f6d89c');
  bg.addColorStop(0.75, '#c99352');
  bg.addColorStop(1, '#6b4628');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Back wooden shelves lined with signature red & gold cake gift boxes
  ctx.fillStyle = '#5c3820';
  ctx.fillRect(22, 48, 468, 12);
  ctx.fillRect(22, 108, 468, 12);
  for (let x = 36; x < 464; x += 48) {
    ctx.fillStyle = x % 96 === 36 ? '#c83428' : '#e6a838';
    ctx.fillRect(x, 18, 36, 30);
    ctx.strokeStyle = '#fff0c2';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, 21, 30, 24);
  }

  // Golden castella / sponge cakes sitting in warm glass display case
  ctx.fillStyle = '#754829';
  ctx.fillRect(20, 168, 472, 88);
  ctx.fillStyle = 'rgba(255,248,225,0.45)';
  ctx.fillRect(28, 120, 456, 52);
  for (let x = 52; x < 448; x += 68) {
    // Round domed golden sponge cake (布丁蛋糕)
    ctx.fillStyle = '#e89d2c';
    ctx.beginPath();
    ctx.ellipse(x + 22, 154, 24, 15, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7c85c';
    ctx.fillRect(x - 2, 154, 48, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 6, 166, 56, 4);
  }

  // Timber & bronze storefront mullions
  ctx.fillStyle = '#42281a';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillRect(0, 0, 14, h);
  ctx.fillRect(w - 14, 0, 14, h);
  ctx.fillRect(172, 0, 10, h);
  ctx.fillRect(336, 0, 10, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates ornate Taiwanese temple red-and-gold double doors (廟宇門神彩繪朱門).
 */
function createTempleDoorTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8f1914';
  ctx.fillRect(0, 0, w, h);

  // Dark carved wood door border + center seam
  ctx.strokeStyle = '#3b150e';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.fillStyle = '#290d08';
  ctx.fillRect(w * 0.5 - 3, 0, 6, h);

  // Gold panel trim & brass door studs (金釘) + lion-ring knockers
  for (const side of [0, 1]) {
    const x0 = side * 128 + 16;
    const pw = 96;
    ctx.strokeStyle = '#e6b84c';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, 22, pw, h - 44);
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 8, 30, pw - 16, h - 60);

    // Traditional gold decorative studs
    ctx.fillStyle = '#f2c95e';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.beginPath();
        ctx.arc(x0 + 24 + c * 24, 52 + r * 22, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Ornate golden ring knocker
    ctx.strokeStyle = '#ffd978';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x0 + pw * 0.5, 148, 16, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper: builds a curved Taiwanese swallowtail pitched roof tier (飛簷翹脊燕尾屋頂)
 * centered on X, extending from z = -depth/2 to +depth/2, sitting at base height `yBase`.
 */
function buildSwallowtailRoofTier(
  width: number,
  depth: number,
  yBase: number,
  rise: number,
  outTiles: THREE.BufferGeometry[],
  outGoldTrim: THREE.BufferGeometry[]
): void {
  const halfD = depth * 0.5;
  const slopeLen = Math.hypot(halfD, rise);
  const slopeAng = Math.atan2(rise, halfD);

  // Main front & back tiled roof slopes
  const frontSlope = new THREE.BoxGeometry(width, 0.22, slopeLen);
  frontSlope.rotateX(slopeAng);
  frontSlope.translate(0, yBase + rise * 0.5, halfD * 0.5);
  const backSlope = new THREE.BoxGeometry(width, 0.22, slopeLen);
  backSlope.rotateX(-slopeAng);
  backSlope.translate(0, yBase + rise * 0.5, -halfD * 0.5);
  outTiles.push(
    applyBoxTriplanarUVs(frontSlope, 2.2, 2.2),
    applyBoxTriplanarUVs(backSlope, 2.2, 2.2)
  );

  // Sweeping upturned swallowtail wing eaves (左右翹脊飛簷)
  for (const sx of [-1, 1]) {
    const wingLen = 1.35;
    const wingFront = new THREE.BoxGeometry(wingLen, 0.20, slopeLen * 0.96);
    wingFront.rotateX(slopeAng);
    wingFront.rotateZ(sx * 0.34);
    wingFront.translate(sx * (width * 0.5 + wingLen * 0.42), yBase + rise * 0.5 + 0.28, halfD * 0.48);

    const wingBack = new THREE.BoxGeometry(wingLen, 0.20, slopeLen * 0.96);
    wingBack.rotateX(-slopeAng);
    wingBack.rotateZ(sx * 0.34);
    wingBack.translate(sx * (width * 0.5 + wingLen * 0.42), yBase + rise * 0.5 + 0.28, -halfD * 0.48);

    outTiles.push(
      applyBoxTriplanarUVs(wingFront, 2.2, 2.2),
      applyBoxTriplanarUVs(wingBack, 2.2, 2.2)
    );

    // Sweeping golden swallowtail ridge tail curves (燕尾脊飾)
    const tail1 = new THREE.BoxGeometry(1.15, 0.24, 0.28);
    tail1.rotateZ(sx * 0.36);
    tail1.translate(sx * (width * 0.5 + 0.45), yBase + rise + 0.26, 0);
    const tail2 = new THREE.BoxGeometry(0.85, 0.18, 0.22);
    tail2.rotateZ(sx * 0.68);
    tail2.translate(sx * (width * 0.5 + 1.12), yBase + rise + 0.72, 0);
    outGoldTrim.push(tail1, tail2);
  }

  // Main central roof ridge beam + golden central pearl finial (雙龍搶珠意象頂飾)
  outGoldTrim.push(
    makeBox(-width * 0.5, width * 0.5, yBase + rise - 0.04, yBase + rise + 0.26, -0.18, 0.18)
  );
  const pearl = new THREE.SphereGeometry(0.28, 12, 10);
  pearl.translate(0, yBase + rise + 0.48, 0);
  const pearlBase = new THREE.CylinderGeometry(0.16, 0.24, 0.24, 10);
  pearlBase.translate(0, yBase + rise + 0.26, 0);
  outGoldTrim.push(pearl, pearlBase);
}

/**
 * Helper: builds a decorative giant palace lantern (宮燈) for archways and temple eaves.
 */
function addPalaceLantern(
  x: number,
  y: number,
  z: number,
  scale: number,
  outBody: THREE.BufferGeometry[],
  outGold: THREE.BufferGeometry[],
  outTassel: THREE.BufferGeometry[]
): void {
  const body = new THREE.CylinderGeometry(0.30 * scale, 0.24 * scale, 0.56 * scale, 6);
  body.translate(x, y, z);
  outBody.push(body);

  const capTop = new THREE.ConeGeometry(0.36 * scale, 0.18 * scale, 6);
  capTop.translate(x, y + 0.36 * scale, z);
  const capBot = new THREE.CylinderGeometry(0.26 * scale, 0.18 * scale, 0.10 * scale, 6);
  capBot.translate(x, y - 0.32 * scale, z);
  const cord = new THREE.CylinderGeometry(0.02 * scale, 0.02 * scale, 0.48 * scale, 6);
  cord.translate(x, y + 0.62 * scale, z);
  outGold.push(capTop, capBot, cord);

  const tassel = new THREE.ConeGeometry(0.08 * scale, 0.42 * scale, 6);
  tassel.translate(x, y - 0.56 * scale, z);
  outTassel.push(tassel);
}

/**
 * Helper: samples a track point & creates a world-aligned THREE.Group anchored at that spot.
 */
function createTrackAnchorGroup(
  track: TrackData,
  t: number,
  lateralOffset: number,
  side: -1 | 0 | 1
): THREE.Group {
  const idx = Math.floor(t * track.samples.length) % track.samples.length;
  const s = track.samples[idx];
  const g = new THREE.Group();
  const pos = s.position.clone().addScaledVector(s.right, lateralOffset);
  pos.y = s.position.y + 0.16;
  g.position.copy(pos);

  const streetYaw = Math.atan2(s.tangent.x, s.tangent.z);
  if (side === 0) {
    // Spanning road: local +Z aligns with road forward tangent, local +X aligns with -s.right
    g.rotation.y = streetYaw;
  } else {
    // Side-facing landmark: local +Z faces toward the road centerline!
    g.rotation.y = streetYaw + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
  }
  return g;
}

/**
 * Builds Round 4: Core Old Street Hero Landmarks (核心地標):
 * 1. Grand Old Street Entrance Paifang Archway (`懷舊老街・客庄古巷` 三層飛簷大牌樓)
 * 2. Hero Flagship Bakery (`新美珍古早味布丁蛋糕` 創始老店特寫建築)
 * 3. Hero Historic Baroque Mansion (`和順百年商號・巴洛克三層紅磚洋樓`)
 * 4. Grand Hakka Temple Complex (`客庄慈天宮・重簷燕尾正殿＋石板廟埕＋牌樓＋天公爐＋八角金爐＋百年老榕樹`)
 */
export function buildOldStreetLandmarks(track: TrackData): LandmarksResult {
  const group = new THREE.Group();
  group.name = 'OldStreetLandmarks';

  // Shared PBR & architectural materials
  const redBrickPbr = createRedBrickPbr();
  const terrazzoPbr = createTerrazzoPbr();
  const plasterPbr = createAgedPlasterPbr();
  const clayRoofPbr = createRoofTilePbr();
  const glazedTileTex = createGlazedTempleTileTexture();

  const vermilionMat = new THREE.MeshStandardMaterial({
    color: 0xa8231c,
    roughness: 0.42,
    metalness: 0.12,
  });
  const deepEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x1e5c45,
    roughness: 0.52,
    metalness: 0.15,
  });
  const graniteMat = new THREE.MeshStandardMaterial({
    map: terrazzoPbr.map,
    bumpMap: terrazzoPbr.bumpMap,
    bumpScale: 0.04,
    color: 0xd0cbc0,
    roughness: 0.85,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: redBrickPbr.map,
    bumpMap: redBrickPbr.bumpMap,
    bumpScale: 0.065,
    roughness: 0.88,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: plasterPbr.map,
    bumpMap: plasterPbr.bumpMap,
    bumpScale: 0.04,
    color: 0xf4ead4,
    roughness: 0.88,
  });
  const clayRoofMat = new THREE.MeshStandardMaterial({
    map: clayRoofPbr.map,
    bumpMap: clayRoofPbr.bumpMap,
    bumpScale: 0.06,
    roughness: 0.82,
  });
  const glazedGoldRoofMat = new THREE.MeshStandardMaterial({
    map: glazedTileTex,
    roughness: 0.34,
    metalness: 0.24,
  });
  const goldOrnamentMat = new THREE.MeshStandardMaterial({
    color: 0xe8b948,
    roughness: 0.30,
    metalness: 0.78,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2216,
    roughness: 0.72,
    metalness: 0.08,
  });
  const bronzeUrnMat = new THREE.MeshStandardMaterial({
    color: 0x6e5438,
    roughness: 0.38,
    metalness: 0.72,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb81d18,
    roughness: 0.72,
  });

  // Dynamic dusk-glowing materials
  const palaceLanternMat = new THREE.MeshStandardMaterial({
    color: 0xe83b24,
    emissive: 0xff551c,
    emissiveIntensity: 0.35,
    roughness: 0.38,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b5,
    emissive: 0xffb84d,
    emissiveIntensity: 0.25,
    roughness: 0.32,
  });
  const plaqueGlowMats: THREE.MeshStandardMaterial[] = [];

  // =========================================================================
  // LANDMARK 1: GRAND OLD STREET ENTRANCE PAIFANG ARCHWAY (懷舊老街・客庄古巷 大牌樓)
  // =========================================================================
  {
    const paifang = createTrackAnchorGroup(track, 0.017, 0, 0);
    paifang.name = 'Landmark_EntrancePaifang';

    const stoneParts: THREE.BufferGeometry[] = [];
    const redParts: THREE.BufferGeometry[] = [];
    const greenParts: THREE.BufferGeometry[] = [];
    const roofTiles: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];
    const lanternBodies: THREE.BufferGeometry[] = [];
    const lanternTassels: THREE.BufferGeometry[] = [];

    // 4 Pillars cleanly outside the 12m road (inner pillars at x = ±6.75m, outer at x = ±9.35m)
    const innerX = ROAD_HALF_WIDTH + 0.75; // 6.75m
    const outerX = ROAD_HALF_WIDTH + 3.35; // 9.35m

    for (const [px, h] of [
      [-innerX, 7.65],
      [innerX, 7.65],
      [-outerX, 6.25],
      [outerX, 6.25],
    ]) {
      // Stepped carved granite drum plinth (石雕柱礎)
      stoneParts.push(
        makeBox(px - 0.56, px + 0.56, -0.45, 0.42, -0.56, 0.56),
        makeBox(px - 0.44, px + 0.44, 0.42, 1.08, -0.44, 0.44)
      );
      // Tall vermilion lacquered column
      const col = new THREE.CylinderGeometry(0.28, 0.32, h - 1.05, 14);
      col.translate(px, 1.05 + (h - 1.05) * 0.5, 0);
      redParts.push(col);
      // Gold decorative neck ring
      const ring = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 14);
      ring.translate(px, h - 0.45, 0);
      goldParts.push(ring);
    }

    // Main central span lintel beams & painted emerald frieze (主跨額枋與彩繪斗拱)
    redParts.push(
      makeBox(-innerX - 0.3, innerX + 0.3, 6.10, 6.58, -0.34, 0.34),
      makeBox(-innerX - 0.2, innerX + 0.2, 7.35, 7.75, -0.36, 0.36)
    );
    greenParts.push(
      makeBox(-innerX + 0.25, innerX - 0.25, 6.58, 7.35, -0.26, 0.26)
    );
    // Stepped Dou-Gong wooden bracket blocks along the main beam
    for (let bx = -innerX + 0.8; bx <= innerX - 0.8; bx += 1.35) {
      goldParts.push(makeBox(bx - 0.16, bx + 0.16, 7.68, 8.05, -0.52, 0.52));
    }

    // Outer pedestrian bay beams
    for (const sx of [-1, 1]) {
      const xA = sx * innerX;
      const xB = sx * outerX;
      const xMin = Math.min(xA, xB);
      const xMax = Math.max(xA, xB);
      redParts.push(
        makeBox(xMin, xMax, 5.15, 5.55, -0.28, 0.28),
        makeBox(xMin, xMax, 5.95, 6.28, -0.30, 0.30)
      );
      greenParts.push(makeBox(xMin + 0.15, xMax - 0.15, 5.55, 5.95, -0.22, 0.22));
    }

    // Central high sweeping swallowtail roof + 2 lower flanking side roofs!
    buildSwallowtailRoofTier(innerX * 2 + 1.8, 2.55, 8.05, 1.55, roofTiles, goldParts);
    for (const sx of [-1, 1]) {
      const sideCenter = sx * ((innerX + outerX) * 0.5 + 0.15);
      const subTiles: THREE.BufferGeometry[] = [];
      const subGold: THREE.BufferGeometry[] = [];
      buildSwallowtailRoofTier(outerX - innerX + 0.9, 1.95, 6.32, 1.05, subTiles, subGold);
      for (const g of subTiles) {
        g.translate(sideCenter, 0, 0);
        roofTiles.push(g);
      }
      for (const g of subGold) {
        g.translate(sideCenter, 0, 0);
        goldParts.push(g);
      }
    }

    // 4 Giant Glowing Palace Lanterns hanging cleanly under the archway eaves!
    for (const lx of [-innerX + 1.4, innerX - 1.4]) {
      addPalaceLantern(lx, 5.38, 0, 1.18, lanternBodies, goldParts, lanternTassels);
    }
    for (const lx of [-(innerX + outerX) * 0.5, (innerX + outerX) * 0.5]) {
      addPalaceLantern(lx, 4.45, 0, 0.95, lanternBodies, goldParts, lanternTassels);
    }

    // Grand Double-Sided Illuminated Center Plaque ("懷舊老街・客庄古巷")
    const plaqueTex = createPlaqueTexture({
      title: '懷舊老街・客庄古巷',
      sub: 'TAIWAN HERITAGE OLD STREET',
      bg: '#7d1612',
      fg: '#ffe285',
      border: '#e8b948',
      width: 640,
      height: 180,
      fontSize: 56,
    });
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      emissive: 0xffd27a,
      emissiveMap: plaqueTex,
      emissiveIntensity: 0.15,
      roughness: 0.35,
    });
    plaqueGlowMats.push(plaqueMat);
    const plaqueMesh = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.48, 0.88),
      [goldOrnamentMat, goldOrnamentMat, goldOrnamentMat, goldOrnamentMat, plaqueMat, plaqueMat]
    );
    plaqueMesh.position.set(0, 6.95, 0);
    plaqueMesh.castShadow = true;
    paifang.add(plaqueMesh);

    const addPart = (geos: THREE.BufferGeometry[], mat: THREE.Material, shadow = true) => {
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = shadow;
      m.receiveShadow = true;
      paifang.add(m);
    };
    addPart(stoneParts, graniteMat);
    addPart(redParts, vermilionMat);
    addPart(greenParts, deepEmeraldMat);
    addPart(roofTiles, glazedGoldRoofMat);
    addPart(goldParts, goldOrnamentMat);
    addPart(lanternBodies, palaceLanternMat, false);
    addPart(lanternTassels, crimsonMat, false);

    group.add(paifang);
  }

  // =========================================================================
  // LANDMARK 2: HERO FLAGSHIP BAKERY — 新美珍古早味布丁蛋糕 創始老店 (right side, t = 0.036)
  // =========================================================================
  {
    const bakery = createTrackAnchorGroup(track, 0.036, ROAD_HALF_WIDTH + 3.25, 1);
    bakery.name = 'Landmark_XinMeiZhenBakery';

    const W = 12.6;
    const hw = W * 0.5;
    const D = 9.0;
    const h1 = 3.65;
    const h2 = 3.55;
    const yRoof = h1 + h2;

    const wallParts: THREE.BufferGeometry[] = [];
    const trimParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];
    const glassParts: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];
    const foliageParts: THREE.BufferGeometry[] = [];
    const flowerParts: THREE.BufferGeometry[] = [];

    // Foundation + 1F Recessed Arcade (depth 2.3m)
    trimParts.push(makeBox(-hw, hw, -0.55, 0.04, -D, 0.05));
    wallParts.push(makeBox(-hw, hw, 0, h1, -D, -2.3, 2.6));
    trimParts.push(makeBox(-hw, hw, h1 - 0.22, h1, -2.3, 0));

    // 4 Classic Fluted Bakery Arcade Columns with Terracotta Brick Lower Plinths
    const colXs = [-hw + 0.36, -2.05, 2.05, hw - 0.36];
    const brickPlinths: THREE.BufferGeometry[] = [];
    for (const cx of colXs) {
      brickPlinths.push(makeBox(cx - 0.34, cx + 0.34, 0, 1.15, -0.62, 0.04, 2.0));
      wallParts.push(makeBox(cx - 0.28, cx + 0.28, 1.15, h1 - 0.42, -0.56, 0, 2.6));
    }
    wallParts.push(makeBox(-hw, hw, h1 - 0.48, h1, -0.56, 0, 2.6));
    trimParts.push(makeBox(-hw - 0.05, hw + 0.05, h1 - 0.14, h1 + 0.14, -0.06, 0.22));

    // 2F Main Mass + Recessed 3-Bay Retro Timber Windows + Cantilevered Balcony
    wallParts.push(makeBox(-hw, hw, h1, yRoof, -D, -0.26, 2.6));
    wallParts.push(
      makeBox(-hw, hw, h1, h1 + 0.92, -0.26, 0, 2.6),
      makeBox(-hw, hw, h1 + 2.65, yRoof, -0.26, 0, 2.6)
    );
    const winCxs = [-3.9, 0, 3.9];
    let curX = -hw;
    for (const cx of winCxs) {
      const x0 = cx - 1.18;
      const x1 = cx + 1.18;
      wallParts.push(makeBox(curX, x0, h1 + 0.92, h1 + 2.65, -0.26, 0, 2.6));
      curX = x1;

      glassParts.push(makeBox(x0 + 0.06, x1 - 0.06, h1 + 0.98, h1 + 2.58, -0.24, -0.22));
      woodParts.push(
        makeBox(x0, x1, h1 + 0.92, h1 + 1.00, -0.25, -0.14),
        makeBox(x0, x1, h1 + 2.57, h1 + 2.65, -0.25, -0.14),
        makeBox(x0, x0 + 0.08, h1 + 0.92, h1 + 2.65, -0.25, -0.14),
        makeBox(x1 - 0.08, x1, h1 + 0.92, h1 + 2.65, -0.25, -0.14),
        makeBox(cx - 0.035, cx + 0.035, h1 + 0.92, h1 + 2.65, -0.25, -0.14)
      );
      // Terracotta flower box beneath each 2F window overflowing with bougainvillea blooms!
      brickPlinths.push(makeBox(x0 - 0.12, x1 + 0.12, h1 + 0.62, h1 + 0.94, 0.0, 0.38, 1.8));
      for (let fx = x0 + 0.1; fx <= x1 - 0.1; fx += 0.36) {
        const bush = new THREE.DodecahedronGeometry(0.22, 0);
        bush.translate(fx, h1 + 1.02, 0.24);
        foliageParts.push(bush);
        const bloom = new THREE.DodecahedronGeometry(0.11, 0);
        bloom.translate(fx + 0.08, h1 + 1.14, 0.34);
        flowerParts.push(bloom);
      }
    }
    wallParts.push(makeBox(curX, hw, h1 + 0.92, h1 + 2.65, -0.26, 0, 2.6));

    // Signature Retro 1960s Curved Art-Deco Roof Parapet Crown (圓弧造型老店女兒牆)
    const crownShape = new THREE.Shape();
    crownShape.moveTo(-hw, 0);
    crownShape.lineTo(-hw, 0.95);
    crownShape.lineTo(-3.4, 0.95);
    crownShape.quadraticCurveTo(-2.4, 2.25, 0, 2.45);
    crownShape.quadraticCurveTo(2.4, 2.25, 3.4, 0.95);
    crownShape.lineTo(hw, 0.95);
    crownShape.lineTo(hw, 0);
    crownShape.closePath();
    const crownGeo = new THREE.ExtrudeGeometry(crownShape, { depth: 0.42, bevelEnabled: false });
    crownGeo.translate(0, yRoof, -0.38);
    wallParts.push(applyBoxTriplanarUVs(crownGeo, 2.6, 2.6));

    trimParts.push(
      makeBox(-hw - 0.08, hw + 0.08, yRoof - 0.14, yRoof + 0.16, -0.10, 0.28),
      // Decorative retro crown stripe molding
      makeBox(-2.2, 2.2, yRoof + 1.65, yRoof + 1.82, 0.02, 0.16)
    );
    goldParts.push(makeBox(-1.6, 1.6, yRoof + 0.85, yRoof + 1.55, 0.02, 0.12));

    // Warm Illuminated Bakery Glass Display Showcase inside the 1F Arcade!
    const bakeryDispTex = createBakeryDisplayTexture();
    const bakeryDispMat = new THREE.MeshStandardMaterial({
      map: bakeryDispTex,
      emissive: 0xffd896,
      emissiveMap: bakeryDispTex,
      emissiveIntensity: 0.22,
      roughness: 0.32,
    });
    plaqueGlowMats.push(bakeryDispMat);
    const dispMesh = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.2, 3.15), bakeryDispMat);
    dispMesh.position.set(0, 1.62, -2.26);
    bakery.add(dispMesh);

    // Outdoor Wooden Gift-Box Display Counter tucked inside center arcade bay
    woodParts.push(makeBox(-1.45, 1.45, 0.04, 0.86, -1.65, -0.85));
    for (let gx = -1.1; gx <= 1.1; gx += 0.55) {
      const box = makeBox(gx - 0.18, gx + 0.18, 0.86, 1.06, -1.42, -1.04);
      flowerParts.push(box); // iconic crimson cake gift boxes on counter!
    }

    // Grand Hero Backlit Signboard ("新美珍古早味布丁蛋糕・創始老店")
    const mainSignTex = createPlaqueTexture({
      title: '新美珍・古早味布丁蛋糕',
      sub: '創始老店・每日現烤出爐  TEL: 592-3404',
      bg: '#f6ebd4',
      fg: '#542c17',
      border: '#b8502e',
      width: 768,
      height: 180,
      fontSize: 54,
    });
    const mainSignMat = new THREE.MeshStandardMaterial({
      map: mainSignTex,
      emissive: 0xffe8bd,
      emissiveMap: mainSignTex,
      emissiveIntensity: 0.14,
      roughness: 0.36,
    });
    plaqueGlowMats.push(mainSignMat);
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 1.32, 0.24),
      [darkWoodMat, darkWoodMat, darkWoodMat, darkWoodMat, mainSignMat, darkWoodMat]
    );
    signMesh.position.set(0, 3.82, 0.22);
    signMesh.castShadow = true;
    bakery.add(signMesh);

    // Warm arcade ceiling light strips
    const lightStrip = new THREE.Mesh(makeBox(-4.6, 4.6, h1 - 0.26, h1 - 0.21, -1.35, -1.05), warmGlowMat);
    bakery.add(lightStrip);

    const addBakery = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = true;
      m.receiveShadow = true;
      bakery.add(m);
    };
    addBakery(wallParts, plasterMat);
    addBakery(brickPlinths, brickMat);
    addBakery(trimParts, graniteMat);
    addBakery(woodParts, darkWoodMat);
    addBakery(glassParts, warmGlowMat);
    addBakery(goldParts, goldOrnamentMat);
    addBakery(foliageParts, new THREE.MeshStandardMaterial({ color: 0x356b34, roughness: 0.85 }));
    addBakery(flowerParts, new THREE.MeshStandardMaterial({ color: 0xc93048, roughness: 0.65 }));

    group.add(bakery);
  }

  // =========================================================================
  // LANDMARK 3: HERO GRAND BAROQUE MANSION — 和順百年巴洛克洋樓 (left side, t = 0.056)
  // =========================================================================
  {
    const mansion = createTrackAnchorGroup(track, 0.056, -(ROAD_HALF_WIDTH + 3.25), -1);
    mansion.name = 'Landmark_HeShunBaroqueMansion';

    const W = 13.4;
    const hw = W * 0.5;
    const D = 9.2;
    const h1 = 3.75;
    const h2 = 3.65;
    const h3 = 3.45;
    const y2 = h1;
    const y3 = h1 + h2;
    const yRoof = h1 + h2 + h3; // 10.85m

    const brickParts: THREE.BufferGeometry[] = [];
    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];
    const glassParts: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];
    const tileRoofParts: THREE.BufferGeometry[] = [];

    // Foundation + 1F Triple-Arch Grand Red-Brick Arcade (三連拱紅磚騎樓)
    stoneParts.push(makeBox(-hw, hw, -0.55, 0.04, -D, 0.06));
    brickParts.push(makeBox(-hw, hw, 0, h1, -D, -2.35, 2.2));
    stoneParts.push(makeBox(-hw, hw, h1 - 0.24, h1, -2.35, 0));

    const pierXs = [-hw + 0.36, -2.18, 2.18, hw - 0.36];
    const pierW = 0.64;
    const pierD = 0.62;
    for (const px of pierXs) {
      stoneParts.push(
        makeBox(px - 0.38, px + 0.38, 0, 0.68, -pierD - 0.05, 0.06),
        makeBox(px - 0.36, px + 0.36, 2.48, 2.66, -pierD - 0.04, 0.06)
      );
      brickParts.push(makeBox(px - pierW * 0.5, px + pierW * 0.5, 0.68, 2.48, -pierD, 0, 2.2));
    }

    // 3 True Semicircular Brick Arches spanning the 4 piers!
    for (let a = 0; a < 3; a++) {
      const leftP = pierXs[a] + pierW * 0.5;
      const rightP = pierXs[a + 1] - pierW * 0.5;
      const span = rightP - leftP;
      const cx = (leftP + rightP) * 0.5;
      const shape = new THREE.Shape();
      shape.moveTo(-span * 0.5 - 0.04, 2.54);
      const segs = 14;
      const archRise = 0.86;
      for (let s = 0; s <= segs; s++) {
        const ang = Math.PI - (s / segs) * Math.PI;
        shape.lineTo(Math.cos(ang) * (span * 0.5), 2.54 + Math.sin(ang) * archRise);
      }
      shape.lineTo(span * 0.5 + 0.04, 2.54);
      shape.lineTo(span * 0.5 + 0.04, h1);
      shape.lineTo(-span * 0.5 - 0.04, h1);
      shape.closePath();
      const spandrel = new THREE.ExtrudeGeometry(shape, { depth: pierD, bevelEnabled: false });
      spandrel.translate(cx, 0, -pierD);
      brickParts.push(applyBoxTriplanarUVs(spandrel, 2.2, 2.2));

      // Ornate Keystone
      stoneParts.push(makeBox(cx - 0.18, cx + 0.18, 3.30, 3.68, -pierD - 0.02, 0.15));
    }

    // Heavy Stone Cornice Belts between 1F/2F, 2F/3F, and 3F/Roof
    for (const cy of [y2, y3, yRoof]) {
      stoneParts.push(
        makeBox(-hw - 0.08, hw + 0.08, cy - 0.16, cy + 0.14, -0.10, 0.28),
        makeBox(-hw - 0.12, hw + 0.12, cy + 0.14, cy + 0.28, -0.12, 0.36)
      );
    }

    // 2F Recessed Loggia Balcony with Classical Turned Stone Balustrade (瓶形石欄杆陽台)
    brickParts.push(makeBox(-hw, hw, y2, y3, -D, -1.25, 2.2));
    // Fluted 2F colonnade piers framing the recessed loggia
    for (const px of pierXs) {
      brickParts.push(makeBox(px - 0.30, px + 0.30, y2 + 0.28, y3 - 0.16, -0.52, 0, 2.2));
      stoneParts.push(makeBox(px - 0.35, px + 0.35, y3 - 0.32, y3 - 0.14, -0.55, 0.08));
    }
    // Stone balustrade rails + turned balusters across all 3 bays
    stoneParts.push(
      makeBox(-hw + 0.3, hw - 0.3, y2 + 0.28, y2 + 0.44, -0.26, 0.06),
      makeBox(-hw + 0.3, hw - 0.3, y2 + 1.04, y2 + 1.18, -0.28, 0.08)
    );
    for (let bx = -hw + 0.85; bx <= hw - 0.85; bx += 0.42) {
      if (pierXs.some((p) => Math.abs(bx - p) < 0.42)) continue;
      const bal = new THREE.CylinderGeometry(0.055, 0.075, 0.62, 8);
      bal.translate(bx, y2 + 0.74, -0.10);
      stoneParts.push(bal);
    }
    // Illuminated 2F recessed arched French doors
    for (const cx of [-4.2, 0, 4.2]) {
      glassParts.push(makeBox(cx - 0.95, cx + 0.95, y2 + 0.32, y2 + 2.75, -1.24, -1.20));
      woodParts.push(
        makeBox(cx - 1.02, cx + 1.02, y2 + 2.70, y2 + 2.82, -1.25, -1.14),
        makeBox(cx - 0.04, cx + 0.04, y2 + 0.32, y2 + 2.75, -1.25, -1.14)
      );
    }

    // 3F Classical 3-Bay Facade with Fluted Stone Pilasters & Recessed Windows
    brickParts.push(makeBox(-hw, hw, y3, yRoof, -D, -0.28, 2.2));
    brickParts.push(
      makeBox(-hw, hw, y3, y3 + 0.85, -0.28, 0, 2.2),
      makeBox(-hw, hw, y3 + 2.55, yRoof, -0.28, 0, 2.2)
    );
    let curX = -hw;
    for (const cx of [-4.2, 0, 4.2]) {
      const x0 = cx - 1.02;
      const x1 = cx + 1.02;
      brickParts.push(makeBox(curX, x0, y3 + 0.85, y3 + 2.55, -0.28, 0, 2.2));
      curX = x1;
      glassParts.push(makeBox(x0 + 0.06, x1 - 0.06, y3 + 0.92, y3 + 2.48, -0.26, -0.24));
      woodParts.push(
        makeBox(x0, x1, y3 + 0.85, y3 + 0.94, -0.26, -0.16),
        makeBox(x0, x1, y3 + 2.46, y3 + 2.55, -0.26, -0.16),
        makeBox(cx - 0.035, cx + 0.035, y3 + 0.85, y3 + 2.55, -0.26, -0.16)
      );
      stoneParts.push(
        makeBox(x0 - 0.14, x1 + 0.14, y3 + 0.74, y3 + 0.86, -0.26, 0.18),
        makeBox(x0 - 0.14, x1 + 0.14, y3 + 2.55, y3 + 2.74, -0.02, 0.18)
      );
    }
    brickParts.push(makeBox(curX, hw, y3 + 0.85, y3 + 2.55, -0.28, 0, 2.2));

    // Monumental Multi-Stepped Baroque Pediment Crown & Corner Domed Turrets (華麗巴洛克山牆!)
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-hw, 0);
    pedShape.lineTo(-hw, 1.15);
    pedShape.lineTo(-3.8, 1.15);
    pedShape.quadraticCurveTo(-2.7, 1.35, -2.1, 2.55);
    pedShape.quadraticCurveTo(0, 3.85, 2.1, 2.55);
    pedShape.quadraticCurveTo(2.7, 1.35, 3.8, 1.15);
    pedShape.lineTo(hw, 1.15);
    pedShape.lineTo(hw, 0);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.48, bevelEnabled: false });
    pedGeo.translate(0, yRoof + 0.28, -0.40);
    brickParts.push(applyBoxTriplanarUVs(pedGeo, 2.2, 2.2));

    // Corner domed Baroque turrets + central stone urn finial
    for (const tx of [-hw + 0.48, hw - 0.48]) {
      stoneParts.push(makeBox(tx - 0.44, tx + 0.44, yRoof + 0.28, yRoof + 2.25, -0.48, 0.22));
      const dome = new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
      dome.translate(tx, yRoof + 2.25, -0.14);
      stoneParts.push(dome);
      const spire = new THREE.ConeGeometry(0.10, 0.52, 8);
      spire.translate(tx, yRoof + 2.86, -0.14);
      goldParts.push(spire);
    }
    const crownUrn = new THREE.SphereGeometry(0.32, 12, 10);
    crownUrn.translate(0, yRoof + 3.88, -0.14);
    goldParts.push(crownUrn);

    // Pitched red-tile roof behind Baroque pediment
    const rFront = new THREE.BoxGeometry(W - 0.2, 0.18, 4.6);
    rFront.rotateX(0.36);
    rFront.translate(0, yRoof + 1.15, -2.6);
    const rBack = new THREE.BoxGeometry(W - 0.2, 0.18, 4.6);
    rBack.rotateX(-0.36);
    rBack.translate(0, yRoof + 1.15, -6.6);
    tileRoofParts.push(applyBoxTriplanarUVs(rFront, 2.2, 2.2), applyBoxTriplanarUVs(rBack, 2.2, 2.2));

    // Grand Heritage Nameplate Plaque ("和順百年商號・1928") centered on the Baroque Pediment!
    const mansionPlaqueTex = createPlaqueTexture({
      title: '和順百年商號',
      sub: '創立於 1928・客庄茶葉洋行',
      bg: '#2b1710',
      fg: '#ffd978',
      border: '#d9a441',
      width: 512,
      height: 150,
      fontSize: 52,
    });
    const mansionPlaqueMat = new THREE.MeshStandardMaterial({
      map: mansionPlaqueTex,
      emissive: 0xffcf70,
      emissiveMap: mansionPlaqueTex,
      emissiveIntensity: 0.14,
      roughness: 0.40,
    });
    plaqueGlowMats.push(mansionPlaqueMat);
    const mPlaque = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.18, 0.22),
      [goldOrnamentMat, goldOrnamentMat, goldOrnamentMat, goldOrnamentMat, mansionPlaqueMat, darkWoodMat]
    );
    mPlaque.position.set(0, yRoof + 1.85, 0.18);
    mansion.add(mPlaque);

    // Warm glowing 1F antique teahouse arcade backdrop
    const shopBack = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.4, 3.2), warmGlowMat);
    shopBack.position.set(0, 1.65, -2.30);
    mansion.add(shopBack);
    // 3D dark-wood arcade doorway lattice over warm shopback
    for (let dx = -5.4; dx <= 5.4; dx += 1.35) {
      woodParts.push(makeBox(dx - 0.06, dx + 0.06, 0.04, 3.2, -2.28, -2.16));
    }
    woodParts.push(makeBox(-5.8, 5.8, 2.45, 2.58, -2.28, -2.14));

    const addMansion = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = true;
      m.receiveShadow = true;
      mansion.add(m);
    };
    addMansion(brickParts, brickMat);
    addMansion(stoneParts, graniteMat);
    addMansion(woodParts, darkWoodMat);
    addMansion(glassParts, warmGlowMat);
    addMansion(goldParts, goldOrnamentMat);
    addMansion(tileRoofParts, clayRoofMat);

    group.add(mansion);
  }

  // =========================================================================
  // LANDMARK 4: GRAND HAKKA TEMPLE COMPLEX — 客庄慈天宮＋石板廟埕＋牌樓＋天公爐＋八角金爐＋百年老榕樹
  // Placed at t = 0.388 on outer left side (side = -1) of temple_plaza!
  // =========================================================================
  {
    const temple = createTrackAnchorGroup(track, 0.388, -(ROAD_HALF_WIDTH + 3.25), -1);
    temple.name = 'Landmark_HakkaTempleComplex';

    const stoneParts: THREE.BufferGeometry[] = [];
    const brickParts: THREE.BufferGeometry[] = [];
    const redParts: THREE.BufferGeometry[] = [];
    const greenParts: THREE.BufferGeometry[] = [];
    const roofTiles: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];
    const bronzeParts: THREE.BufferGeometry[] = [];
    const lanternBodies: THREE.BufferGeometry[] = [];
    const lanternTassels: THREE.BufferGeometry[] = [];
    const trunkParts: THREE.BufferGeometry[] = [];
    const canopyParts: THREE.BufferGeometry[] = [];

    // 1. Wide Raised Granite Courtyard Slab (36m wide x 22m deep, flush with sidewalk!)
    stoneParts.push(
      makeBox(-18.0, 18.0, -0.85, 0.04, -22.0, 0.35, 3.2)
    );
    // Low granite courtyard perimeter dwarf wall with red brick inlay panels
    for (const sx of [-1, 1]) {
      stoneParts.push(makeBox(sx * 17.4, sx * 18.0, 0.04, 1.05, -21.5, 0.10));
      brickParts.push(makeBox(sx * 7.2, sx * 17.4, 0.04, 0.85, -0.35, 0.05, 2.0));
      stoneParts.push(makeBox(sx * 7.0, sx * 17.6, 0.85, 0.98, -0.42, 0.12));
    }

    // 2. Temple Courtyard Entrance Gate Paifang (廟埕入口石柱牌樓 at z = -0.5m)
    for (const gx of [-5.8, -3.4, 3.4, 5.8]) {
      const isMain = Math.abs(gx) < 4.5;
      const gh = isMain ? 5.65 : 4.65;
      stoneParts.push(makeBox(gx - 0.38, gx + 0.38, 0.04, 0.88, -0.88, -0.12));
      const col = new THREE.CylinderGeometry(0.22, 0.25, gh - 0.85, 12);
      col.translate(gx, 0.85 + (gh - 0.85) * 0.5, -0.5);
      redParts.push(col);
    }
    redParts.push(
      makeBox(-3.6, 3.6, 4.65, 5.05, -0.78, -0.22),
      makeBox(-3.6, 3.6, 5.45, 5.75, -0.78, -0.22)
    );
    greenParts.push(makeBox(-3.3, 3.3, 5.05, 5.45, -0.70, -0.30));

    const gateRoofTiles: THREE.BufferGeometry[] = [];
    const gateRoofGold: THREE.BufferGeometry[] = [];
    buildSwallowtailRoofTier(8.2, 2.0, 5.78, 1.25, gateRoofTiles, gateRoofGold);
    for (const g of gateRoofTiles) {
      g.translate(0, 0, -0.5);
      roofTiles.push(g);
    }
    for (const g of gateRoofGold) {
      g.translate(0, 0, -0.5);
      goldParts.push(g);
    }

    // Temple Gate Plaque ("客庄・慈天宮")
    const gatePlaqueTex = createPlaqueTexture({
      title: '客庄・慈天宮',
      sub: '百年香火・闔境平安',
      bg: '#7d1511',
      fg: '#ffe17d',
      border: '#e8b948',
      width: 512,
      height: 150,
      fontSize: 58,
    });
    const gatePlaqueMat = new THREE.MeshStandardMaterial({
      map: gatePlaqueTex,
      emissive: 0xffd27a,
      emissiveMap: gatePlaqueTex,
      emissiveIntensity: 0.18,
      roughness: 0.35,
    });
    plaqueGlowMats.push(gatePlaqueMat);
    const gatePlaqueMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.15, 0.76),
      [goldOrnamentMat, goldOrnamentMat, goldOrnamentMat, goldOrnamentMat, gatePlaqueMat, gatePlaqueMat]
    );
    gatePlaqueMesh.position.set(0, 5.25, -0.5);
    temple.add(gatePlaqueMesh);

    // 3. Centered Bronze Heaven Incense Burner (天公爐 at z = -5.2m) + Stone Guardian Lion Pedestals
    const urnZ = -5.2;
    stoneParts.push(makeBox(-1.15, 1.15, 0.04, 0.32, urnZ - 1.15, urnZ + 1.15));
    const urnBowl = new THREE.CylinderGeometry(0.74, 0.56, 0.78, 14);
    urnBowl.translate(0, 1.24, urnZ);
    const urnRim = new THREE.CylinderGeometry(0.82, 0.74, 0.14, 14);
    urnRim.translate(0, 1.66, urnZ);
    bronzeParts.push(urnBowl, urnRim);
    for (let l = 0; l < 3; l++) {
      const a = (l * Math.PI * 2) / 3;
      const leg = new THREE.CylinderGeometry(0.11, 0.14, 0.62, 8);
      leg.translate(Math.cos(a) * 0.45, 0.62, urnZ + Math.sin(a) * 0.45);
      bronzeParts.push(leg);
    }
    // Twin golden cauldron ear handles
    for (const sx of [-1, 1]) {
      const ear = new THREE.TorusGeometry(0.22, 0.055, 8, 12);
      ear.translate(sx * 0.78, 1.54, urnZ);
      goldParts.push(ear);
    }
    // Glowing amber incense embers inside the burner!
    const emberDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.08, 12), palaceLanternMat);
    emberDisc.position.set(0, 1.72, urnZ);
    temple.add(emberDisc);

    // Pair of Carved Stone Guardian Lion Pedestals flanking the main temple stairs
    for (const sx of [-1, 1]) {
      const lx = sx * 4.4;
      const lz = -7.8;
      stoneParts.push(
        makeBox(lx - 0.65, lx + 0.65, 0.04, 1.18, lz - 0.65, lz + 0.65),
        makeBox(lx - 0.52, lx + 0.52, 1.18, 1.32, lz - 0.52, lz + 0.52)
      );
      const lionBody = new THREE.DodecahedronGeometry(0.46, 0);
      lionBody.scale(0.85, 1.15, 1.05);
      lionBody.translate(lx, 1.78, lz);
      const lionHead = new THREE.SphereGeometry(0.32, 10, 8);
      lionHead.translate(lx, 2.28, lz + 0.12);
      stoneParts.push(lionBody, lionHead);
    }

    // 4. Grand Main Hakka Temple Hall (慈天宮正殿 at z = -9.5m .. -20.0m, 18.8m wide!)
    const hallW = 18.8;
    const hallHW = hallW * 0.5;
    const hallZ0 = -9.5;
    const hallZ1 = -20.2;
    const platH = 1.05;

    // 3-Stepped Granite Temple Platform + Central Staircase
    stoneParts.push(
      makeBox(-hallHW - 0.6, hallHW + 0.6, 0.04, platH, hallZ1, hallZ0),
      makeBox(-3.6, 3.6, 0.04, 0.36, hallZ0, hallZ0 + 1.25),
      makeBox(-3.4, 3.4, 0.36, 0.70, hallZ0, hallZ0 + 0.82),
      makeBox(-3.2, 3.2, 0.70, platH, hallZ0, hallZ0 + 0.42)
    );

    // Temple Sanctuary Main Brick-and-Crimson Hall Body (set 2.8m behind front portico columns)
    brickParts.push(
      makeBox(-hallHW + 0.4, hallHW - 0.4, platH, platH + 4.85, hallZ1 + 0.4, hallZ0 - 2.8, 2.2)
    );
    // Decorative stone waist plinth around hall exterior
    stoneParts.push(
      makeBox(-hallHW + 0.32, hallHW - 0.32, platH, platH + 1.25, hallZ1 + 0.32, hallZ0 - 2.72)
    );

    // 6 Tall Vermilion Front Portico Dragon Pillars (三川殿朱紅龍柱)
    const hallColXs = [-hallHW + 0.9, -5.2, -2.0, 2.0, 5.2, hallHW - 0.9];
    for (const cx of hallColXs) {
      stoneParts.push(makeBox(cx - 0.42, cx + 0.42, platH, platH + 0.62, hallZ0 - 0.92, hallZ0 - 0.08));
      const col = new THREE.CylinderGeometry(0.26, 0.30, 4.35, 14);
      col.translate(cx, platH + 0.60 + 2.18, hallZ0 - 0.50);
      redParts.push(col);
      // Carved golden dragon-coil collar rings
      for (const ry of [2.1, 3.0, 3.9]) {
        const coil = new THREE.TorusGeometry(0.28, 0.045, 6, 12);
        coil.rotateX(Math.PI / 2);
        coil.translate(cx, platH + ry, hallZ0 - 0.50);
        goldParts.push(coil);
      }
    }
    // Portico overhead beam & emerald painted lintel
    redParts.push(makeBox(-hallHW + 0.4, hallHW - 0.4, platH + 4.45, platH + 4.95, hallZ0 - 0.85, hallZ0 - 0.15));
    greenParts.push(makeBox(-hallHW + 0.7, hallHW - 0.7, platH + 4.05, platH + 4.48, hallZ0 - 0.75, hallZ0 - 0.25));

    // Ornate Painted Red-and-Gold Temple Double Doors + Warm Glowing Sanctuary Center!
    const doorTex = createTempleDoorTexture();
    const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.52 });
    for (const dx of [-4.2, 4.2]) {
      const dMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 3.35), doorMat);
      dMesh.position.set(dx, platH + 1.72, hallZ0 - 2.76);
      temple.add(dMesh);
    }
    // Open central main shrine portal glowing warmly with altar candlelight!
    const shrinePortal = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.65), warmGlowMat);
    shrinePortal.position.set(0, platH + 1.85, hallZ0 - 2.74);
    temple.add(shrinePortal);
    // Main Hall Golden Plaque ("慈天宮") above the portico
    const hallPlaqueTex = createPlaqueTexture({
      title: '慈 天 宮',
      bg: '#6e100d',
      fg: '#ffe484',
      border: '#f0c048',
      width: 440,
      height: 160,
      fontSize: 78,
    });
    const hallPlaqueMat = new THREE.MeshStandardMaterial({
      map: hallPlaqueTex,
      emissive: 0xffd27a,
      emissiveMap: hallPlaqueTex,
      emissiveIntensity: 0.22,
      roughness: 0.32,
    });
    plaqueGlowMats.push(hallPlaqueMat);
    const hallPlaque = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.32, 0.26),
      [goldOrnamentMat, goldOrnamentMat, goldOrnamentMat, goldOrnamentMat, hallPlaqueMat, darkWoodMat]
    );
    hallPlaque.position.set(0, platH + 4.45, hallZ0 - 0.08);
    temple.add(hallPlaque);

    // Majestic DOUBLE-TIERED Sweeping Swallowtail Roof (重簷歇山雙燕尾琉璃瓦屋頂!)
    const hallMidZ = (hallZ0 + hallZ1) * 0.5;
    // Lower sweeping eave tier covering the portico & main body
    const lowTiles: THREE.BufferGeometry[] = [];
    const lowGold: THREE.BufferGeometry[] = [];
    buildSwallowtailRoofTier(hallW + 1.8, hallZ0 - hallZ1 + 1.4, platH + 4.88, 2.35, lowTiles, lowGold);
    for (const g of lowTiles) {
      g.translate(0, 0, hallMidZ);
      roofTiles.push(g);
    }
    for (const g of lowGold) {
      g.translate(0, 0, hallMidZ);
      goldParts.push(g);
    }
    // Clerestory upper wall + Upper grand swallowtail roof tier!
    redParts.push(makeBox(-6.6, 6.6, platH + 6.8, platH + 8.15, hallMidZ - 3.2, hallMidZ + 3.2));
    greenParts.push(makeBox(-6.4, 6.4, platH + 7.4, platH + 7.95, hallMidZ - 3.28, hallMidZ + 3.28));
    const hiTiles: THREE.BufferGeometry[] = [];
    const hiGold: THREE.BufferGeometry[] = [];
    buildSwallowtailRoofTier(14.8, 7.6, platH + 8.12, 2.55, hiTiles, hiGold);
    for (const g of hiTiles) {
      g.translate(0, 0, hallMidZ);
      roofTiles.push(g);
    }
    for (const g of hiGold) {
      g.translate(0, 0, hallMidZ);
      goldParts.push(g);
    }

    // Row of 6 Glowing Festive Palace Lanterns across the temple portico eaves!
    for (const lx of [-7.0, -3.6, -1.2, 1.2, 3.6, 7.0]) {
      addPalaceLantern(lx, platH + 3.45, hallZ0 - 0.55, 0.92, lanternBodies, goldParts, lanternTassels);
    }

    // 5. Traditional Octagonal Two-Tier Jui-Lu Gold-Paper Pagoda Furnace (八角雙層金爐 at right courtyard!)
    const fx = 12.6;
    const fz = -6.8;
    const fBase = new THREE.CylinderGeometry(1.55, 1.75, 0.65, 8);
    fBase.translate(fx, 0.36, fz);
    stoneParts.push(fBase);
    const fBody1 = new THREE.CylinderGeometry(1.32, 1.44, 2.35, 8);
    fBody1.translate(fx, 1.85, fz);
    brickParts.push(applyBoxTriplanarUVs(fBody1, 2.0, 2.0));
    // Furnace arched fire mouth opening
    bronzeParts.push(makeBox(fx - 0.42, fx + 0.42, 0.72, 1.55, fz + 1.25, fz + 1.46));
    const fRoof1 = new THREE.ConeGeometry(2.15, 1.15, 8);
    fRoof1.translate(fx, 3.45, fz);
    roofTiles.push(fRoof1);
    const fBody2 = new THREE.CylinderGeometry(0.92, 1.04, 1.65, 8);
    fBody2.translate(fx, 4.45, fz);
    redParts.push(fBody2);
    const fRoof2 = new THREE.ConeGeometry(1.62, 1.15, 8);
    fRoof2.translate(fx, 5.72, fz);
    roofTiles.push(fRoof2);
    const fSpire = new THREE.CylinderGeometry(0.24, 0.32, 1.15, 8);
    fSpire.translate(fx, 6.65, fz);
    const fBall = new THREE.SphereGeometry(0.28, 10, 8);
    fBall.translate(fx, 7.38, fz);
    goldParts.push(fSpire, fBall);

    // 6. Century-Old Temple Banyan Tree (廟埕百年老榕樹 at left courtyard!)
    const tx = -12.4;
    const tz = -6.2;
    // Circular red-brick tree planter bench (磚砌樹圍石椅)
    const planter = new THREE.CylinderGeometry(2.25, 2.35, 0.62, 14);
    planter.translate(tx, 0.35, tz);
    brickParts.push(applyBoxTriplanarUVs(planter, 2.0, 2.0));
    const benchRim = new THREE.CylinderGeometry(2.42, 2.42, 0.14, 14);
    benchRim.translate(tx, 0.72, tz);
    stoneParts.push(benchRim);

    // Gnarled multi-trunk banyan base & spreading boughs
    const mainTrunk = new THREE.CylinderGeometry(0.58, 0.92, 3.6, 9);
    mainTrunk.translate(tx, 2.4, tz);
    trunkParts.push(mainTrunk);
    const branchSpecs: [number, number, number, number, number][] = [
      [-1.4, 4.4, 0.6, 0.36, 2.4],
      [1.5, 4.5, -0.5, 0.34, 2.5],
      [0.3, 4.6, 1.4, 0.32, 2.3],
      [-0.6, 4.5, -1.4, 0.34, 2.4],
    ];
    for (const [bx, by, bz, br, bl] of branchSpecs) {
      const limb = new THREE.CylinderGeometry(br * 0.7, br, bl, 7);
      limb.rotateZ(-bx * 0.28);
      limb.rotateX(bz * 0.28);
      limb.translate(tx + bx * 0.65, by - 0.6, tz + bz * 0.65);
      trunkParts.push(limb);
    }
    // Hanging banyan aerial roots (榕樹氣根)
    for (let r = 0; r < 8; r++) {
      const a = (r * Math.PI * 2) / 8;
      const root = new THREE.CylinderGeometry(0.025, 0.035, 2.6, 5);
      root.translate(tx + Math.cos(a) * 1.45, 3.1, tz + Math.sin(a) * 1.45);
      trunkParts.push(root);
    }
    // Wide lush multi-dome banyan umbrella canopy
    const domeSpecs: [number, number, number, number, number][] = [
      [0, 6.1, 0, 3.4, 2.1],
      [-2.2, 5.4, 0.8, 2.4, 1.7],
      [2.3, 5.5, -0.6, 2.5, 1.7],
      [0.6, 5.3, 2.2, 2.2, 1.6],
      [-0.9, 5.4, -2.1, 2.3, 1.6],
      [1.5, 6.2, 1.2, 2.1, 1.5],
    ];
    for (const [dx, dy, dz, rx, ry] of domeSpecs) {
      const dome = new THREE.DodecahedronGeometry(rx, 1);
      dome.scale(1.0, ry / rx, 1.0);
      dome.translate(tx + dx, dy, tz + dz);
      canopyParts.push(dome);
    }
    // 3 Festive red lanterns dangling under the banyan boughs!
    for (const [lx, lz] of [
      [tx - 1.8, tz + 1.5],
      [tx + 2.1, tz + 1.4],
      [tx + 0.2, tz + 2.4],
    ]) {
      addPalaceLantern(lx, 3.65, lz, 0.72, lanternBodies, goldParts, lanternTassels);
    }

    const addTemple = (geos: THREE.BufferGeometry[], mat: THREE.Material, shadow = true) => {
      if (geos.length === 0) return;
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = shadow;
      m.receiveShadow = true;
      temple.add(m);
    };
    addTemple(stoneParts, graniteMat);
    addTemple(brickParts, brickMat);
    addTemple(redParts, vermilionMat);
    addTemple(greenParts, deepEmeraldMat);
    addTemple(roofTiles, glazedGoldRoofMat);
    addTemple(goldParts, goldOrnamentMat);
    addTemple(bronzeParts, bronzeUrnMat);
    addTemple(lanternBodies, palaceLanternMat, false);
    addTemple(lanternTassels, crimsonMat, false);
    addTemple(trunkParts, new THREE.MeshStandardMaterial({ color: 0x4d3a2c, roughness: 0.94 }));
    addTemple(canopyParts, new THREE.MeshStandardMaterial({ color: 0x2c5c2d, roughness: 0.88 }));

    group.add(temple);
  }

  function setLightMode(isDusk: boolean): void {
    palaceLanternMat.emissiveIntensity = isDusk ? 1.85 : 0.30;
    warmGlowMat.emissiveIntensity = isDusk ? 1.15 : 0.22;
    const pGlow = isDusk ? 1.05 : 0.14;
    for (const m of plaqueGlowMats) {
      m.emissiveIntensity = pGlow;
    }
  }

  return { group, setLightMode };
}
