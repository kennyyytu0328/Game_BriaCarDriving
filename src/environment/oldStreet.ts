import * as THREE from 'three';
import { CoastalLightMode } from '../track/routeConfig';
import { ROAD_HALF_WIDTH, TrackClearanceXZ, TrackData } from '../track/trackData';

export interface OldStreetHandle {
  group: THREE.Group;
  setLightMode: (mode: CoastalLightMode) => void;
}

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

function mergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    if (!ni.attributes.normal) ni.computeVertexNormals();
    return ni;
  });

  let totalVerts = 0;
  let allHaveUv = true;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
    if (!g.attributes.uv) allHaveUv = false;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = allHaveUv ? new Float32Array(totalVerts * 2) : null;

  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    if (uvs && g.attributes.uv) {
      const uv = g.attributes.uv as THREE.BufferAttribute;
      uvs.set(uv.array as Float32Array, offset * 2);
    }
    offset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) {
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  return merged;
}

/**
 * Procedural AC outdoor unit front grille texture (冷氣室外機圓形風扇網).
 */
function createAcUnitTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5e7e2';
  ctx.fillRect(0, 0, 128, 96);
  ctx.strokeStyle = '#aeb3ad';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 124, 92);

  // Dark circular exhaust fan grille on left side
  ctx.fillStyle = '#2d3135';
  ctx.beginPath();
  ctx.arc(46, 48, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cfd3cd';
  ctx.lineWidth = 2;
  for (let r = 10; r <= 28; r += 9) {
    ctx.beginPath();
    ctx.arc(46, 48, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Right-side brand/service panel
  ctx.fillStyle = '#cfd3cd';
  ctx.fillRect(88, 16, 28, 64);
  ctx.fillStyle = '#5c6670';
  ctx.fillRect(94, 24, 16, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural Taipower roadside transformer cabinet texture (台電變電箱, Photo 3).
 */
function createTransformerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Classic Taiwanese light-grey/sage metal cabinet
  ctx.fillStyle = '#9aa39f';
  ctx.fillRect(0, 0, 128, 160);
  // Subtle darker top hood & lower base band
  ctx.fillStyle = '#7e8884';
  ctx.fillRect(0, 0, 128, 14);
  ctx.fillRect(0, 144, 128, 16);

  // Double cabinet door seam & recessed frame
  ctx.strokeStyle = '#535c58';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 18, 112, 122);
  ctx.beginPath();
  ctx.moveTo(64, 18);
  ctx.lineTo(64, 140);
  ctx.stroke();

  // Horizontal ventilation louvers
  ctx.fillStyle = '#434a47';
  for (let y = 30; y <= 62; y += 8) {
    ctx.fillRect(16, y, 40, 3);
    ctx.fillRect(72, y, 40, 3);
  }
  for (let y = 102; y <= 126; y += 8) {
    ctx.fillRect(16, y, 40, 3);
    ctx.fillRect(72, y, 40, 3);
  }

  // Yellow high-voltage warning triangle sticker
  ctx.fillStyle = '#f2c21a';
  ctx.beginPath();
  ctx.moveTo(92, 74);
  ctx.lineTo(106, 94);
  ctx.lineTo(78, 94);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1b1d1f';
  ctx.lineWidth = 2;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural Taiwanese Hakka red-brick farmhouse wall texture (客庄紅磚瓦民房):
 * weathered red brick courses, washed-stone plinth base, dark wood double door with
 * red spring couplets (春聯), and traditional wooden-mullion windows!
 */
function createFarmhouseFrontTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Mortar base
  ctx.fillStyle = '#8b7b6c';
  ctx.fillRect(0, 0, w, h);

  // Weathered Taiwanese red brick courses
  for (let y = 0; y < h - 44; y += 10) {
    const stagger = (Math.floor(y / 10) % 2) * 14;
    for (let x = -14; x < w; x += 28) {
      const shade = ((x * 17 + y * 11) % 30) - 15;
      ctx.fillStyle = `rgb(${156 + shade},${72 + Math.floor(shade * 0.45)},${52 + Math.floor(shade * 0.35)})`;
      ctx.fillRect(x + stagger + 1, y + 1, 26, 8);
    }
  }

  // Washed terrazzo stone plinth along foundation (洗石子台度)
  ctx.fillStyle = '#9b978f';
  ctx.fillRect(0, h - 44, w, 44);
  ctx.fillStyle = '#7c7870';
  ctx.fillRect(0, h - 46, w, 4);
  for (let i = 0; i < 1200; i++) {
    const px = (i * 83) % w;
    const py = h - 42 + ((i * 37) % 40);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65,62,58,0.25)' : 'rgba(235,232,225,0.28)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Center traditional dark-wood double doorway (傳統木門)
  const doorX = 204;
  const doorW = 104;
  const doorY = 82;
  const doorH = h - doorY;
  ctx.fillStyle = '#3b2418';
  ctx.fillRect(doorX - 6, doorY - 6, doorW + 12, doorH + 6);
  ctx.fillStyle = '#5c3824';
  ctx.fillRect(doorX, doorY, doorW, doorH);
  // Center seam & wooden door panels
  ctx.fillStyle = '#2a180f';
  ctx.fillRect(doorX + doorW * 0.5 - 2, doorY, 4, doorH);
  ctx.strokeStyle = '#3f2416';
  ctx.lineWidth = 4;
  ctx.strokeRect(doorX + 8, doorY + 12, doorW * 0.5 - 16, doorH * 0.42);
  ctx.strokeRect(doorX + doorW * 0.5 + 8, doorY + 12, doorW * 0.5 - 16, doorH * 0.42);

  // Festive Taiwanese red spring couplets flanking the doorway (春聯)
  ctx.fillStyle = '#c8231e';
  ctx.fillRect(doorX - 24, doorY + 8, 14, 108);
  ctx.fillRect(doorX + doorW + 10, doorY + 8, 14, 108);
  ctx.fillRect(doorX + 12, doorY - 22, doorW - 24, 14);
  // Subtle gold calligraphy strokes on couplets
  ctx.fillStyle = '#f2c968';
  for (let cy = doorY + 20; cy < doorY + 108; cy += 16) {
    ctx.fillRect(doorX - 20, cy, 6, 8);
    ctx.fillRect(doorX + doorW + 14, cy, 6, 8);
  }

  // Flanking traditional wooden-mullion windows (木格窗)
  const drawFarmWindow = (wx: number, wy: number) => {
    const ww = 88;
    const wh = 82;
    // White-washed window sill & lintel
    ctx.fillStyle = '#d8d2c6';
    ctx.fillRect(wx - 5, wy - 6, ww + 10, wh + 12);
    // Dark wooden frame + interior glass
    ctx.fillStyle = '#472d1e';
    ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = '#253138';
    ctx.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);
    // Wooden grid bars
    ctx.fillStyle = '#5c3b28';
    ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
    ctx.fillRect(wx + ww * 0.25 - 1, wy, 2, wh);
    ctx.fillRect(wx + ww * 0.75 - 1, wy, 2, wh);
    ctx.fillRect(wx, wy + wh * 0.5 - 2, ww, 4);
  };
  drawFarmWindow(48, 86);
  drawFarmWindow(376, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural weathered red-brick side wall texture for farmhouses.
 */
function createFarmhouseBrickTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b7b6c';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h - 44; y += 10) {
    const stagger = (Math.floor(y / 10) % 2) * 14;
    for (let x = -14; x < w; x += 28) {
      const shade = ((x * 19 + y * 13) % 28) - 14;
      ctx.fillStyle = `rgb(${154 + shade},${71 + Math.floor(shade * 0.45)},${51 + Math.floor(shade * 0.35)})`;
      ctx.fillRect(x + stagger + 1, y + 1, 26, 8);
    }
  }
  ctx.fillStyle = '#9b978f';
  ctx.fillRect(0, h - 44, w, 44);
  ctx.fillStyle = '#7c7870';
  ctx.fillRect(0, h - 46, w, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural traditional Taiwanese clay roof tile texture (傳統閩南紅瓦/黑瓦).
 */
function createRoofTileTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6e3b2e';
  ctx.fillRect(0, 0, w, h);

  // Vertical corrugated clay tile ribs
  for (let x = 0; x < w; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#4f281f');
    grad.addColorStop(0.35, '#864938');
    grad.addColorStop(0.7, '#6d392b');
    grad.addColorStop(1, '#44221a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, h);
  }
  // Horizontal overlapping tile rows
  ctx.fillStyle = 'rgba(28,14,10,0.42)';
  for (let y = 0; y < h; y += 22) {
    ctx.fillRect(0, y, w, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

type FacadeStyle = 'red_brick' | 'terrazzo' | 'vintage_tile' | 'cream_plaster';

/**
 * Generates procedural Taiwanese shop-house facade textures (2-3F透天老屋):
 * red brick, washed terrazzo, vintage tile, or aged cream plaster,
 * complete with upper-floor windows and classic Taiwanese iron window grilles (花鐵窗).
 */
function createFacadeTexture(style: FacadeStyle): THREE.CanvasTexture {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (style === 'red_brick') {
    ctx.fillStyle = '#994836';
    ctx.fillRect(0, 0, w, h);
    // Brick courses
    for (let y = 0; y < h; y += 10) {
      const offset = (Math.floor(y / 10) % 2) * 14;
      for (let x = -14; x < w; x += 28) {
        const shade = ((x * 13 + y * 7) % 24) - 12;
        ctx.fillStyle = `rgb(${154 + shade},${73 + Math.floor(shade * 0.5)},${55 + Math.floor(shade * 0.4)})`;
        ctx.fillRect(x + offset + 1, y + 1, 26, 8);
      }
    }
  } else if (style === 'terrazzo') {
    ctx.fillStyle = '#b9b4aa';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      const x = (i * 73) % w;
      const y = (i * 137) % h;
      const s = 148 + ((i * 29) % 58);
      ctx.fillStyle = `rgba(${s},${s - 3},${s - 8},0.35)`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Horizontal concrete floor molding bands
    ctx.fillStyle = '#928d84';
    ctx.fillRect(0, 122, w, 8);
    ctx.fillRect(0, 248, w, 8);
  } else if (style === 'vintage_tile') {
    // Pale mint-blue / cream retro Taiwanese tile (Photo 3 right building)
    ctx.fillStyle = '#b8ccd1';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(70,92,98,0.16)';
    for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 1);
    for (let x = 0; x < w; x += 12) ctx.fillRect(x, 0, 1, h);
    ctx.fillStyle = '#d8e3e6';
    ctx.fillRect(0, 120, w, 12);
    ctx.fillRect(0, 244, w, 12);
  } else {
    // Aged cream plaster (Photo 2 left building)
    ctx.fillStyle = '#dfd8c8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(110,100,85,0.12)';
    for (let y = 0; y < h; y += 24) {
      ctx.fillRect(0, y, w, 2);
    }
    ctx.fillStyle = '#c5bca9';
    ctx.fillRect(0, 124, w, 9);
    ctx.fillRect(0, 250, w, 9);
  }

  // Ground floor arcade dark frame (騎樓門面底框)
  ctx.fillStyle = '#332e2a';
  ctx.fillRect(16, 266, w - 32, h - 266);
  ctx.fillStyle = style === 'red_brick' ? '#7a3829' : '#8d877e';
  ctx.fillRect(0, 258, w, 12);

  // 2F & 3F windows with classic Taiwanese iron security grilles (花鐵窗)
  const drawWindow = (x: number, y: number, ww: number, wh: number) => {
    // Outer concrete sill & frame
    ctx.fillStyle = '#e5e2da';
    ctx.fillRect(x - 4, y - 4, ww + 8, wh + 8);
    // Dark glass interior
    ctx.fillStyle = '#2d3942';
    ctx.fillRect(x, y, ww, wh);
    // Subtle sky reflection sheen
    ctx.fillStyle = 'rgba(180,210,230,0.22)';
    ctx.fillRect(x + 3, y + 3, ww * 0.45, wh - 6);
    // Window mullion
    ctx.fillStyle = '#c9cdd0';
    ctx.fillRect(x + ww * 0.5 - 2, y, 4, wh);
    // Iron grille bars (花鐵窗)
    ctx.fillStyle = '#d5d9dc';
    for (let gx = x + 6; gx < x + ww; gx += 10) {
      ctx.fillRect(gx, y, 2, wh);
    }
    ctx.fillRect(x, y + wh * 0.33, ww, 2);
    ctx.fillRect(x, y + wh * 0.66, ww, 2);
  };

  drawWindow(26, 152, 86, 74);
  drawWindow(144, 152, 86, 74);
  drawWindow(26, 30, 86, 72);
  drawWindow(144, 30, 86, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

interface SignSpec {
  text: string;
  bg: string;
  fg: string;
  accent?: string;
  segmented?: boolean;
  rounded?: boolean;
  sub?: string;
}

const SIGN_SPECS: SignSpec[] = [
  // Directly inspired by Photos 1, 2, 3!
  { text: '和順百貨行', bg: '#f4efe2', fg: '#1c4da1', accent: '#9e6b3b', segmented: true },
  { text: '新美珍蛋糕', bg: '#ede5d5', fg: '#4c3e35', accent: '#b89f82', rounded: true, sub: '5923404' },
  { text: '富升金香行', bg: '#f5f7f9', fg: '#1a4a8a', accent: '#c94032' },
  { text: '日進理髮院', bg: '#ece7cf', fg: '#3f5a3c', accent: '#2e7d47' },
  { text: '古早味茶行', bg: '#a82c24', fg: '#ffd97d', accent: '#f2b705' },
  { text: '客家手工粄條', bg: '#f5c731', fg: '#9e1c1c', accent: '#1e1e1e' },
  { text: '老街雜貨店', bg: '#f2ead8', fg: '#1d3c6a', accent: '#b84a39' },
  { text: '阿嬤柑仔店', bg: '#e88234', fg: '#fff8e7', accent: '#7a2e16' },
  { text: '百年中藥房', bg: '#20523c', fg: '#f6d57a', accent: '#d9a441' },
  { text: '懷舊冰菓室', bg: '#e8f3f8', fg: '#13608a', accent: '#e05a47' },
];

/**
 * Generates crisp vertical Taiwanese retro lightbox signboard textures.
 */
function createSignboardTexture(spec: SignSpec): THREE.CanvasTexture {
  const w = 128;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.bg;
  ctx.fillRect(0, 0, w, h);

  // Outer frame
  ctx.strokeStyle = spec.accent || '#555555';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  if (spec.segmented) {
    // Photo 2 "和順百貨行" individual square backlit boxes!
    const chars = Array.from(spec.text);
    const boxH = (h - 24) / chars.length;
    ctx.font = 'bold 54px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < chars.length; i++) {
      const y0 = 12 + i * boxH;
      ctx.fillStyle = '#f8f4e8';
      ctx.fillRect(10, y0 + 3, w - 20, boxH - 6);
      ctx.strokeStyle = '#9e7447';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, y0 + 3, w - 20, boxH - 6);
      ctx.fillStyle = spec.fg;
      ctx.fillText(chars[i], w * 0.5, y0 + boxH * 0.52);
    }
  } else {
    // Top decorative header badge
    if (spec.accent) {
      ctx.fillStyle = spec.accent;
      ctx.fillRect(12, 12, w - 24, 24);
    }

    const chars = Array.from(spec.text);
    const topPad = spec.accent ? 48 : 26;
    const botPad = spec.sub ? 52 : 24;
    const availH = h - topPad - botPad;
    const step = availH / chars.length;
    const fontSize = Math.min(54, Math.floor(step * 0.82));

    ctx.fillStyle = spec.fg;
    ctx.font = `bold ${fontSize}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], w * 0.5, topPad + step * (i + 0.5));
    }

    if (spec.sub) {
      ctx.fillStyle = spec.fg;
      ctx.font = 'bold 20px "Segoe UI", sans-serif';
      ctx.fillText(spec.sub, w * 0.5, h - 26);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates corrugated metal shutter texture (台式鐵捲門, Photo 2).
 */
function createShutterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b4b9b2';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(65,72,68,0.28)' : 'rgba(245,248,242,0.22)';
    ctx.fillRect(0, y, 128, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface PlacedItem {
  pos: THREE.Vector3;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
  color?: THREE.Color;
}

export function buildOldStreetEnvironment(
  track: TrackData,
  initialLightMode: CoastalLightMode
): OldStreetHandle {
  const group = new THREE.Group();
  group.name = 'OldStreetEnvironment';

  const rand = mulberry32(202609);
  const { samples, totalLength } = track;
  const n = samples.length;
  const stepDist = totalLength / n;

  // Materials whose glow dynamically switches between 午後晴天 (sunny) and 黃昏點燈 (sunset)
  const signboardMaterials: THREE.MeshStandardMaterial[] = [];

  const warmShopMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b0,
    emissive: 0xffb347,
    emissiveIntensity: 0.15,
    roughness: 0.6,
  });

  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xd92b2b,
    emissive: 0xff4518,
    emissiveIntensity: 0.25,
    roughness: 0.45,
  });

  const streetLampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: 0xffc864,
    emissiveIntensity: 0.2,
    roughness: 0.3,
  });

  // Pre-build signboard materials (10 iconic Taiwanese signs)
  const signSideMat = new THREE.MeshStandardMaterial({
    color: 0xd8d2c6,
    roughness: 0.7,
    metalness: 0.2,
  });
  for (const spec of SIGN_SPECS) {
    const tex = createSignboardTexture(spec);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xfff0d4,
      emissiveMap: tex,
      emissiveIntensity: 0.08,
      roughness: 0.42,
      metalness: 0.08,
    });
    signboardMaterials.push(faceMat);
  }

  // Facade styles for instanced shop-houses
  const facadeStyles: FacadeStyle[] = ['red_brick', 'terrazzo', 'vintage_tile', 'cream_plaster'];
  const buildingBuckets: Record<FacadeStyle, PlacedItem[]> = {
    red_brick: [],
    terrazzo: [],
    vintage_tile: [],
    cream_plaster: [],
  };

  const awnings: PlacedItem[] = [];
  const shutters: PlacedItem[] = [];
  const warmShops: PlacedItem[] = [];
  const acUnits: PlacedItem[] = [];
  const waterTowers: PlacedItem[] = [];
  const rooftopSheds: PlacedItem[] = [];
  const parkedScooters: PlacedItem[] = [];
  const parkedCars: PlacedItem[] = [];
  const trafficCones: PlacedItem[] = [];
  const transformerBoxes: PlacedItem[] = [];
  const lampPosts: PlacedItem[] = [];
  const lanterns: PlacedItem[] = [];
  const farmhouses: PlacedItem[] = [];
  const utilityPoles: PlacedItem[] = [];

  // Overhead cables geometry vertices
  const cablePositions: number[] = [];

  const clearance: TrackClearanceXZ = {
    dist: 0,
    nearestY: 10,
    nearestCurv: 0,
    signedLateral: 0,
    nearestT: 0,
    coastalSector: 'boardwalk',
    oldStreetSector: 'main_street',
  };

  const scooterPalette = [
    new THREE.Color(0xece6d8), // cream
    new THREE.Color(0xb8bec4), // silver
    new THREE.Color(0x464c54), // dark grey
    new THREE.Color(0x2c5c8f), // navy blue
    new THREE.Color(0xb83a32), // retro red
  ];
  const carPalette = [
    new THREE.Color(0x52575e), // metallic grey (Photo 1 & 3)
    new THREE.Color(0xdbe0e4), // silver/white (Photo 2 & 3)
    new THREE.Color(0x2b3642), // dark blue-grey
    new THREE.Color(0x9ea5ab), // silver
  ];
  const awningPalette = [
    new THREE.Color(0x889499), // weathered galvanized iron
    new THREE.Color(0x4d6b57), // classic green corrugated awning
    new THREE.Color(0x9e4234), // red-trim awning (Photo 1 right)
    new THREE.Color(0x6e685f), // aged metal
  ];

  // Track-following placement for buildings & street props
  const buildingStepSamples = Math.max(4, Math.round(10.6 / stepDist));
  const signGeo = new THREE.BoxGeometry(0.18, 2.95, 0.92);
  const signBracketGeo = new THREE.BoxGeometry(0.65, 0.08, 0.08);
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.6, roughness: 0.5 });

  let signIndexCounter = 0;

  for (let i = 10; i < n - 8; i += buildingStepSamples) {
    const s = samples[i];
    const sector = s.oldStreetSector;

    // 1. Country Lane: scattered rural utility poles & occasional brick farmhouses
    if (sector === 'country_lane') {
      if (i % (buildingStepSamples * 2) < buildingStepSamples) {
        for (const side of [-1, 1]) {
          if (side === 1 && rand() < 0.55) continue;
          const polePos = s.position
            .clone()
            .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 1.8));
          utilityPoles.push({
            pos: polePos,
            rotY: Math.atan2(s.tangent.x, s.tangent.z),
            sx: 1,
            sy: 1,
            sz: 1,
          });
        }
      }
      if (rand() < 0.24) {
        const side = rand() < 0.5 ? -1 : 1;
        const houseDist = ROAD_HALF_WIDTH + 14 + rand() * 12;
        const hPos = s.position.clone().addScaledVector(s.right, side * houseDist);
        track.distanceToCenterlineXZ(hPos.x, hPos.z, clearance);
        if (clearance.dist > ROAD_HALF_WIDTH + 11) {
          const rotY = Math.atan2(s.tangent.x, s.tangent.z) + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
          farmhouses.push({
            pos: new THREE.Vector3(hPos.x, s.position.y - 0.15, hPos.z),
            rotY,
            sx: 1 + rand() * 0.35,
            sy: 0.9 + rand() * 0.25,
            sz: 1 + rand() * 0.3,
          });
        }
      }
      continue;
    }

    // 2. Main Old Street & Temple Plaza: dense 2-3F Taiwanese shop-houses on both sides!
    const isPlaza = sector === 'temple_plaza';
    const streetYaw = Math.atan2(s.tangent.x, s.tangent.z);

    for (const side of [-1, 1]) {
      // Leave occasional charming alley gaps (巷口)
      if (isPlaza && rand() < 0.28) continue;
      if (!isPlaza && rand() < 0.08) continue;

      const bWidth = 8.4 + rand() * 1.4;
      const bDepth = 8.0 + rand() * 1.6;
      const bHeight = rand() < 0.42 ? 7.6 + rand() * 0.8 : 10.2 + rand() * 1.6;

      // Building front face sits flush behind the 3.4m sidewalk
      const frontOffset = ROAD_HALF_WIDTH + 3.25;
      const centerOffset = frontOffset + bDepth * 0.5;
      const bPos = s.position.clone().addScaledVector(s.right, side * centerOffset);

      // Guard against tight inner-curve overlap
      track.distanceToCenterlineXZ(bPos.x, bPos.z, clearance);
      if (clearance.dist < ROAD_HALF_WIDTH + 6.4) continue;

      // Face toward the road centerline (+Z of box faces street)
      const faceYaw = streetYaw + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      const style = facadeStyles[Math.floor(rand() * facadeStyles.length)];

      buildingBuckets[style].push({
        pos: new THREE.Vector3(bPos.x, s.position.y + bHeight * 0.5 - 0.1, bPos.z),
        rotY: faceYaw,
        sx: bWidth,
        sy: bHeight,
        sz: bDepth,
      });

      // Front face world anchor (right on the facade wall facing the street)
      const wallPos = s.position.clone().addScaledVector(s.right, side * frontOffset);

      // Ground floor: warm open shopfront OR rolled metal shutter (Photo 2)
      const shopFacePos = s.position.clone().addScaledVector(s.right, side * (frontOffset - 0.08));
      if (rand() < 0.58) {
        warmShops.push({
          pos: new THREE.Vector3(shopFacePos.x, s.position.y + 1.55, shopFacePos.z),
          rotY: faceYaw,
          sx: bWidth * 0.72,
          sy: 2.7,
          sz: 0.16,
        });
      } else {
        shutters.push({
          pos: new THREE.Vector3(shopFacePos.x, s.position.y + 1.55, shopFacePos.z),
          rotY: faceYaw,
          sx: bWidth * 0.74,
          sy: 2.7,
          sz: 0.16,
        });
      }

      // Sloped corrugated metal awning (鐵皮雨遮) extending 1.6m over sidewalk
      if (rand() < 0.85) {
        const awningPos = s.position.clone().addScaledVector(s.right, side * (frontOffset - 0.78));
        awnings.push({
          pos: new THREE.Vector3(awningPos.x, s.position.y + 3.25, awningPos.z),
          rotY: faceYaw,
          sx: bWidth * 0.94,
          sy: 0.14,
          sz: 1.7,
          color: awningPalette[Math.floor(rand() * awningPalette.length)],
        });
      }

      // AC outdoor unit (冷氣室外機) mounted near 2F window
      if (rand() < 0.78) {
        const acAlong = (rand() - 0.5) * (bWidth * 0.55);
        const acPos = wallPos
          .clone()
          .addScaledVector(s.tangent, acAlong)
          .addScaledVector(s.right, -side * 0.25);
        acUnits.push({
          pos: new THREE.Vector3(acPos.x, s.position.y + 4.35 + (rand() < 0.35 ? 2.8 : 0), acPos.z),
          rotY: faceYaw,
          sx: 0.88,
          sy: 0.62,
          sz: 0.38,
        });
      }

      // Rooftop iron shed (頂樓加蓋) or stainless water tower (不鏽鋼水塔)
      if (rand() < 0.42) {
        rooftopSheds.push({
          pos: new THREE.Vector3(bPos.x, s.position.y + bHeight + 1.15, bPos.z),
          rotY: faceYaw,
          sx: bWidth * 0.76,
          sy: 2.3,
          sz: bDepth * 0.68,
        });
      } else if (rand() < 0.55) {
        const wtPos = bPos.clone().addScaledVector(s.tangent, (rand() - 0.5) * 2.4);
        waterTowers.push({
          pos: new THREE.Vector3(wtPos.x, s.position.y + bHeight + 1.2, wtPos.z),
          rotY: 0,
          sx: 1,
          sy: 1,
          sz: 1,
        });
      }

      // Iconic Taiwanese Vertical Projecting Signboard (復古直式招牌與燈箱)
      if (rand() < (isPlaza ? 0.55 : 0.72)) {
        const signMatIdx = signIndexCounter % signboardMaterials.length;
        signIndexCounter++;

        const signHeightY = s.position.y + 5.2 + rand() * Math.min(2.6, bHeight - 6.8);
        const signPos = s.position
          .clone()
          .addScaledVector(s.right, side * (frontOffset - 0.85))
          .addScaledVector(s.tangent, (rand() - 0.5) * 2.6);

        const faceMat = signboardMaterials[signMatIdx];
        const signMesh = new THREE.Mesh(signGeo, [
          faceMat,
          faceMat,
          signSideMat,
          signSideMat,
          signSideMat,
          signSideMat,
        ]);
        signMesh.position.set(signPos.x, signHeightY, signPos.z);
        // Box +/-X faces face along the street so drivers see the vertical text clearly!
        signMesh.rotation.y = faceYaw;
        signMesh.castShadow = true;
        group.add(signMesh);

        // Metal support bracket connecting signboard to building wall
        const brPos = s.position
          .clone()
          .addScaledVector(s.right, side * (frontOffset - 0.35))
          .addScaledVector(s.tangent, signPos.clone().sub(s.position).dot(s.tangent));
        const brMesh = new THREE.Mesh(signBracketGeo, bracketMat);
        brMesh.position.set(brPos.x, signHeightY + 0.85, brPos.z);
        brMesh.rotation.y = streetYaw;
        group.add(brMesh);
      }

      // Street-level authentic Taiwanese clutter neatly along the outer sidewalk edge (outside drivable lane!)
      const curbPropOffset = ROAD_HALF_WIDTH + 1.45;
      const roll = rand();
      if (roll < 0.42) {
        // Cluster of 1-2 parked scooters (Photo 1 & 2)
        const count = rand() < 0.5 ? 2 : 1;
        for (let sc = 0; sc < count; sc++) {
          const scPos = s.position
            .clone()
            .addScaledVector(s.right, side * (curbPropOffset + (rand() - 0.5) * 0.25))
            .addScaledVector(s.tangent, (sc - 0.5) * 1.45 + (rand() - 0.5) * 2.5);
          parkedScooters.push({
            pos: new THREE.Vector3(scPos.x, scPos.y + 0.14, scPos.z),
            rotY: streetYaw + (side > 0 ? -0.55 : 0.55) + (rand() - 0.5) * 0.35,
            sx: 1,
            sy: 1,
            sz: 1,
            color: scooterPalette[Math.floor(rand() * scooterPalette.length)],
          });
        }
      } else if (roll < 0.62) {
        // Parked sedan neatly tucked on the wide sidewalk shoulder (Photo 1 & 3)
        const carPos = s.position
          .clone()
          .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 1.9))
          .addScaledVector(s.tangent, (rand() - 0.5) * 2.0);
        parkedCars.push({
          pos: new THREE.Vector3(carPos.x, carPos.y + 0.14, carPos.z),
          rotY: streetYaw + (rand() < 0.5 ? 0 : Math.PI),
          sx: 1,
          sy: 1,
          sz: 1,
          color: carPalette[Math.floor(rand() * carPalette.length)],
        });
      } else if (roll < 0.72) {
        // Orange traffic cones (Photo 1 bottom right)
        const conePos = s.position
          .clone()
          .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 0.65))
          .addScaledVector(s.tangent, (rand() - 0.5) * 3.0);
        trafficCones.push({
          pos: new THREE.Vector3(conePos.x, conePos.y + 0.15, conePos.z),
          rotY: 0,
          sx: 1,
          sy: 1,
          sz: 1,
        });
      } else if (roll < 0.79) {
        // Row of Taiwanese street transformer boxes (變電箱, Photo 3 bottom right)
        for (let tb = 0; tb < 2; tb++) {
          const tbPos = s.position
            .clone()
            .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 2.15))
            .addScaledVector(s.tangent, tb * 1.45);
          transformerBoxes.push({
            pos: new THREE.Vector3(tbPos.x, tbPos.y + 0.15, tbPos.z),
            rotY: faceYaw,
            sx: 1,
            sy: 1,
            sz: 1,
          });
        }
      }
    }

    // 3. Nostalgic Streetlamps & Overhead Utility Wires / Festive Red Lantern Strings
    if (i % (buildingStepSamples * 2) < buildingStepSamples) {
      const lampSide = (Math.floor(i / buildingStepSamples) % 2 === 0 ? 1 : -1);
      const lpPos = s.position
        .clone()
        .addScaledVector(s.right, lampSide * (ROAD_HALF_WIDTH + 2.55));
      lampPosts.push({
        pos: new THREE.Vector3(lpPos.x, lpPos.y + 0.14, lpPos.z),
        rotY: streetYaw + (lampSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
        sx: 1,
        sy: 1,
        sz: 1,
      });

      // Overhead utility cable crossing the street (Photos 2 & 3)
      const leftAnchor = s.position
        .clone()
        .addScaledVector(s.right, -(ROAD_HALF_WIDTH + 3.1))
        .addScaledVector(s.normal, 7.6);
      const rightAnchor = s.position
        .clone()
        .addScaledVector(s.right, ROAD_HALF_WIDTH + 3.1)
        .addScaledVector(s.normal, 7.6);
      const midSag = leftAnchor.clone().lerp(rightAnchor, 0.5);
      midSag.y -= 0.75;
      cablePositions.push(
        leftAnchor.x, leftAnchor.y, leftAnchor.z,
        midSag.x, midSag.y, midSag.z,
        midSag.x, midSag.y, midSag.z,
        rightAnchor.x, rightAnchor.y, rightAnchor.z
      );

      // Festive red lantern strings across the street (more frequent in temple_plaza & main_street highlights)
      if (isPlaza || i % (buildingStepSamples * 4) < buildingStepSamples) {
        const lanternCount = 7;
        for (let li = 0; li < lanternCount; li++) {
          const frac = (li + 0.5) / lanternCount;
          const lPos = leftAnchor.clone().lerp(rightAnchor, frac);
          const sag = Math.sin(frac * Math.PI) * 0.85;
          lPos.y -= 0.45 + sag;
          lanterns.push({
            pos: lPos,
            rotY: 0,
            sx: 1,
            sy: 1,
            sz: 1,
          });
        }
      }
    }
  }

  // ===== BUILD INSTANCED MESHES =====
  const dummy = new THREE.Object3D();

  // A. Shop-house buildings (4 instanced batches by facade style)
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  for (const style of facadeStyles) {
    const list = buildingBuckets[style];
    if (list.length === 0) continue;
    const facadeTex = createFacadeTexture(style);
    const sideWallColor =
      style === 'red_brick'
        ? 0x8b4434
        : style === 'vintage_tile'
          ? 0xa4b5ba
          : style === 'terrazzo'
            ? 0xa8a39a
            : 0xcbc4b4;
    const sideMat = new THREE.MeshStandardMaterial({ color: sideWallColor, roughness: 0.92 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x6f6e6b, roughness: 0.95 });
    const frontMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.88 });

    // BoxGeometry material order: +X, -X, +Y(roof), -Y, +Z(front facing street), -Z(back)
    const mesh = new THREE.InstancedMesh(
      unitBoxGeo,
      [sideMat, sideMat, roofMat, sideMat, frontMat, sideMat],
      list.length
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (let k = 0; k < list.length; k++) {
      const b = list[k];
      dummy.position.copy(b.pos);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  // B. Warm Shopfront Windows & Rolled Metal Shutters
  if (warmShops.length > 0) {
    const mesh = new THREE.InstancedMesh(unitBoxGeo, warmShopMat, warmShops.length);
    for (let k = 0; k < warmShops.length; k++) {
      const it = warmShops[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  if (shutters.length > 0) {
    const shutterMat = new THREE.MeshStandardMaterial({
      map: createShutterTexture(),
      roughness: 0.65,
      metalness: 0.35,
    });
    const mesh = new THREE.InstancedMesh(unitBoxGeo, shutterMat, shutters.length);
    for (let k = 0; k < shutters.length; k++) {
      const it = shutters[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  // C. Sloped Corrugated Metal Awnings (鐵皮雨遮)
  if (awnings.length > 0) {
    const awningGeo = new THREE.BoxGeometry(1, 1, 1);
    awningGeo.rotateX(0.22); // Gentle downward rain slope toward street
    const awningMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.3,
    });
    const mesh = new THREE.InstancedMesh(awningGeo, awningMat, awnings.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (let k = 0; k < awnings.length; k++) {
      const it = awnings[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
      if (it.color) mesh.setColorAt(k, it.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }

  // D. AC Outdoor Units (冷氣室外機 — textured with circular fan grille)
  if (acUnits.length > 0) {
    const acFrontMat = new THREE.MeshStandardMaterial({
      map: createAcUnitTexture(),
      roughness: 0.62,
    });
    const acSideMat = new THREE.MeshStandardMaterial({ color: 0xdce0da, roughness: 0.68 });
    const mesh = new THREE.InstancedMesh(
      unitBoxGeo,
      [acSideMat, acSideMat, acSideMat, acSideMat, acFrontMat, acSideMat],
      acUnits.length
    );
    for (let k = 0; k < acUnits.length; k++) {
      const it = acUnits[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  // E. Rooftop Iron Sheds & Stainless Water Towers
  if (rooftopSheds.length > 0) {
    const shedMat = new THREE.MeshStandardMaterial({
      color: 0x768582,
      roughness: 0.72,
      metalness: 0.25,
    });
    const mesh = new THREE.InstancedMesh(unitBoxGeo, shedMat, rooftopSheds.length);
    for (let k = 0; k < rooftopSheds.length; k++) {
      const it = rooftopSheds[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  if (waterTowers.length > 0) {
    const wtGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.8, 10);
    const wtMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6dc,
      roughness: 0.3,
      metalness: 0.82,
    });
    const mesh = new THREE.InstancedMesh(wtGeo, wtMat, waterTowers.length);
    for (let k = 0; k < waterTowers.length; k++) {
      const it = waterTowers[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  // F. Detailed Parked Scooters along Old Street curbs (wheels, leg shield, handlebars, mirrors, seat & lights!)
  if (parkedScooters.length > 0) {
    // 1. Painted scooter body fairing (leg shield + floorboard + rear side panels + headlight cowl)
    const shield = new THREE.BoxGeometry(0.48, 0.62, 0.20);
    shield.rotateX(-0.22);
    shield.translate(0, 0.56, 0.48);

    const floorboard = new THREE.BoxGeometry(0.44, 0.12, 0.58);
    floorboard.translate(0, 0.26, 0.08);

    const rearBody = new THREE.BoxGeometry(0.48, 0.34, 0.72);
    rearBody.translate(0, 0.52, -0.34);

    const headCowl = new THREE.BoxGeometry(0.36, 0.16, 0.22);
    headCowl.translate(0, 0.94, 0.44);

    const frontFender = new THREE.BoxGeometry(0.18, 0.10, 0.32);
    frontFender.translate(0, 0.38, 0.58);

    const scooterPaintGeo = mergeGeometries([shield, floorboard, rearBody, headCowl, frontFender]);

    // 2. Dark rubber tires, contoured seat, handlebars, mirror stalks & exhaust muffler
    const fTire = new THREE.CylinderGeometry(0.22, 0.22, 0.11, 12);
    fTire.rotateZ(Math.PI / 2);
    fTire.translate(0, 0.22, 0.56);

    const rTire = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
    rTire.rotateZ(Math.PI / 2);
    rTire.translate(0, 0.22, -0.48);

    const seat = new THREE.BoxGeometry(0.38, 0.14, 0.68);
    seat.translate(0, 0.74, -0.28);

    const hBar = new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8);
    hBar.rotateZ(Math.PI / 2);
    hBar.translate(0, 0.95, 0.40);

    const mirrorL = new THREE.BoxGeometry(0.11, 0.07, 0.03);
    mirrorL.translate(-0.26, 1.12, 0.40);
    const mirrorR = new THREE.BoxGeometry(0.11, 0.07, 0.03);
    mirrorR.translate(0.26, 1.12, 0.40);
    const stalkL = new THREE.CylinderGeometry(0.01, 0.01, 0.18, 5);
    stalkL.translate(-0.22, 1.03, 0.40);
    const stalkR = new THREE.CylinderGeometry(0.01, 0.01, 0.18, 5);
    stalkR.translate(0.22, 1.03, 0.40);

    const muffler = new THREE.CylinderGeometry(0.05, 0.055, 0.52, 8);
    muffler.rotateX(Math.PI / 2 - 0.18);
    muffler.translate(0.22, 0.30, -0.44);

    const scooterDarkGeo = mergeGeometries([
      fTire, rTire, seat, hBar, mirrorL, mirrorR, stalkL, stalkR, muffler,
    ]);

    // 3. Silver wheel rims + headlight lens
    const fRim = new THREE.CylinderGeometry(0.12, 0.12, 0.125, 10);
    fRim.rotateZ(Math.PI / 2);
    fRim.translate(0, 0.22, 0.56);
    const rRim = new THREE.CylinderGeometry(0.12, 0.12, 0.135, 10);
    rRim.rotateZ(Math.PI / 2);
    rRim.translate(0, 0.22, -0.48);
    const headLamp = new THREE.BoxGeometry(0.18, 0.10, 0.05);
    headLamp.translate(0, 0.94, 0.55);
    const scooterBrightGeo = mergeGeometries([fRim, rRim, headLamp]);

    // 4. Red taillight
    const tailLamp = new THREE.BoxGeometry(0.22, 0.08, 0.04);
    tailLamp.translate(0, 0.62, -0.71);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.24 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x202327, roughness: 0.86 });
    const brightMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.25, metalness: 0.65 });
    const redTailMat = new THREE.MeshStandardMaterial({ color: 0xc82420, roughness: 0.3 });

    const bodies = new THREE.InstancedMesh(scooterPaintGeo, bodyMat, parkedScooters.length);
    const darks = new THREE.InstancedMesh(scooterDarkGeo, darkMat, parkedScooters.length);
    const brights = new THREE.InstancedMesh(scooterBrightGeo, brightMat, parkedScooters.length);
    const tails = new THREE.InstancedMesh(tailLamp, redTailMat, parkedScooters.length);
    bodies.castShadow = true;
    darks.castShadow = true;

    for (let k = 0; k < parkedScooters.length; k++) {
      const it = parkedScooters[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(k, dummy.matrix);
      darks.setMatrixAt(k, dummy.matrix);
      brights.setMatrixAt(k, dummy.matrix);
      tails.setMatrixAt(k, dummy.matrix);
      if (it.color) bodies.setColorAt(k, it.color);
    }
    bodies.instanceMatrix.needsUpdate = true;
    darks.instanceMatrix.needsUpdate = true;
    brights.instanceMatrix.needsUpdate = true;
    tails.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    group.add(bodies, darks, brights, tails);
  }

  // G. Detailed Parked Sedans neatly along Old Street shoulders (sculpted cabin, 4 wheels + rims, bumpers, lights!)
  if (parkedCars.length > 0) {
    // 1. Sculpted painted car body (lower chassis + sloped hood + trunk + roof cap + side mirrors)
    const mainChassis = new THREE.BoxGeometry(1.76, 0.52, 4.18);
    mainChassis.translate(0, 0.56, 0);

    const hood = new THREE.BoxGeometry(1.66, 0.16, 1.15);
    hood.rotateX(0.08);
    hood.translate(0, 0.84, 1.38);

    const trunk = new THREE.BoxGeometry(1.66, 0.16, 0.82);
    trunk.rotateX(-0.06);
    trunk.translate(0, 0.85, -1.56);

    const roof = new THREE.BoxGeometry(1.42, 0.09, 1.56);
    roof.translate(0, 1.36, -0.14);

    const mirrorL = new THREE.BoxGeometry(0.18, 0.10, 0.12);
    mirrorL.translate(-0.92, 0.94, 0.52);
    const mirrorR = new THREE.BoxGeometry(0.18, 0.10, 0.12);
    mirrorR.translate(0.92, 0.94, 0.52);

    const carPaintGeo = mergeGeometries([mainChassis, hood, trunk, roof, mirrorL, mirrorR]);

    // 2. Tapered greenhouse glass (sloped windshield + rear window + side windows)
    const cabinShape = new THREE.Shape();
    cabinShape.moveTo(-1.26, 0.82); // rear window base
    cabinShape.lineTo(1.06, 0.82);  // front windshield base
    cabinShape.lineTo(0.62, 1.34);  // front windshield top
    cabinShape.lineTo(-0.90, 1.34); // rear window top
    cabinShape.closePath();
    const carGlassGeo = new THREE.ExtrudeGeometry(cabinShape, { depth: 1.44, bevelEnabled: false });
    carGlassGeo.translate(0, 0, -0.72);
    carGlassGeo.rotateY(-Math.PI / 2);

    // 3. 4 rubber tires + front/rear lower bumper trim + front grille
    const tireParts: THREE.BufferGeometry[] = [];
    for (const wx of [-0.84, 0.84]) {
      for (const wz of [-1.28, 1.28]) {
        const tire = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
        tire.rotateZ(Math.PI / 2);
        tire.translate(wx, 0.32, wz);
        tireParts.push(tire);
      }
    }
    const fBumper = new THREE.BoxGeometry(1.78, 0.16, 0.14);
    fBumper.translate(0, 0.32, 2.08);
    const rBumper = new THREE.BoxGeometry(1.78, 0.16, 0.14);
    rBumper.translate(0, 0.32, -2.08);
    const grille = new THREE.BoxGeometry(0.86, 0.20, 0.06);
    grille.translate(0, 0.56, 2.09);
    tireParts.push(fBumper, rBumper, grille);
    const carDarkGeo = mergeGeometries(tireParts);

    // 4. 4 silver alloy rims + headlights + white license plates
    const brightParts: THREE.BufferGeometry[] = [];
    for (const wx of [-0.85, 0.85]) {
      for (const wz of [-1.28, 1.28]) {
        const rim = new THREE.CylinderGeometry(0.19, 0.19, 0.235, 12);
        rim.rotateZ(Math.PI / 2);
        rim.translate(wx, 0.32, wz);
        brightParts.push(rim);
      }
    }
    for (const lx of [-0.62, 0.62]) {
      const hl = new THREE.BoxGeometry(0.34, 0.14, 0.06);
      hl.translate(lx, 0.64, 2.09);
      brightParts.push(hl);
    }
    const fPlate = new THREE.BoxGeometry(0.38, 0.14, 0.04);
    fPlate.translate(0, 0.40, 2.13);
    const rPlate = new THREE.BoxGeometry(0.38, 0.14, 0.04);
    rPlate.translate(0, 0.52, -2.11);
    brightParts.push(fPlate, rPlate);
    const carBrightGeo = mergeGeometries(brightParts);

    // 5. Red wrap-around taillights
    const tlL = new THREE.BoxGeometry(0.42, 0.14, 0.06);
    tlL.translate(-0.62, 0.68, -2.09);
    const tlR = new THREE.BoxGeometry(0.42, 0.14, 0.06);
    tlR.translate(0.62, 0.68, -2.09);
    const carTailGeo = mergeGeometries([tlL, tlR]);

    const paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0.46 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x22303c, roughness: 0.14, metalness: 0.65 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf0, roughness: 0.24, metalness: 0.72 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xc92222, roughness: 0.26 });

    const bodies = new THREE.InstancedMesh(carPaintGeo, paintMat, parkedCars.length);
    const cabins = new THREE.InstancedMesh(carGlassGeo, glassMat, parkedCars.length);
    const tires = new THREE.InstancedMesh(carDarkGeo, tireMat, parkedCars.length);
    const brights = new THREE.InstancedMesh(carBrightGeo, rimMat, parkedCars.length);
    const tails = new THREE.InstancedMesh(carTailGeo, tailMat, parkedCars.length);
    bodies.castShadow = true;
    cabins.castShadow = true;

    for (let k = 0; k < parkedCars.length; k++) {
      const it = parkedCars[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(k, dummy.matrix);
      cabins.setMatrixAt(k, dummy.matrix);
      tires.setMatrixAt(k, dummy.matrix);
      brights.setMatrixAt(k, dummy.matrix);
      tails.setMatrixAt(k, dummy.matrix);
      if (it.color) bodies.setColorAt(k, it.color);
    }
    bodies.instanceMatrix.needsUpdate = true;
    cabins.instanceMatrix.needsUpdate = true;
    tires.instanceMatrix.needsUpdate = true;
    brights.instanceMatrix.needsUpdate = true;
    tails.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    group.add(bodies, cabins, tires, brights, tails);
  }

  // H. Detailed Orange Traffic Cones (black base + orange cone + white reflective collar) & Taipower Transformer Boxes
  if (trafficCones.length > 0) {
    const coneGeo = new THREE.ConeGeometry(0.15, 0.62, 10);
    coneGeo.translate(0, 0.35, 0);
    const baseGeo = new THREE.BoxGeometry(0.36, 0.05, 0.36);
    baseGeo.translate(0, 0.025, 0);
    const collarGeo = new THREE.CylinderGeometry(0.068, 0.098, 0.13, 10);
    collarGeo.translate(0, 0.42, 0);

    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf25c19, roughness: 0.48 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.9 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.3 });

    const cones = new THREE.InstancedMesh(coneGeo, coneMat, trafficCones.length);
    const bases = new THREE.InstancedMesh(baseGeo, baseMat, trafficCones.length);
    const collars = new THREE.InstancedMesh(collarGeo, collarMat, trafficCones.length);
    for (let k = 0; k < trafficCones.length; k++) {
      dummy.position.copy(trafficCones[k].pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cones.setMatrixAt(k, dummy.matrix);
      bases.setMatrixAt(k, dummy.matrix);
      collars.setMatrixAt(k, dummy.matrix);
    }
    cones.instanceMatrix.needsUpdate = true;
    bases.instanceMatrix.needsUpdate = true;
    collars.instanceMatrix.needsUpdate = true;
    group.add(cones, bases, collars);
  }

  if (transformerBoxes.length > 0) {
    const tbTex = createTransformerTexture();
    const tbFrontMat = new THREE.MeshStandardMaterial({ map: tbTex, roughness: 0.65, metalness: 0.28 });
    const tbSideMat = new THREE.MeshStandardMaterial({ color: 0x8b9490, roughness: 0.7, metalness: 0.25 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0xb2b4b0, roughness: 0.92 });

    const tbGeo = new THREE.BoxGeometry(0.92, 1.24, 0.78);
    tbGeo.translate(0, 0.78, 0);
    const plinthGeo = new THREE.BoxGeometry(1.04, 0.16, 0.90);
    plinthGeo.translate(0, 0.08, 0);

    const boxes = new THREE.InstancedMesh(
      tbGeo,
      [tbSideMat, tbSideMat, tbSideMat, tbSideMat, tbFrontMat, tbFrontMat],
      transformerBoxes.length
    );
    const plinths = new THREE.InstancedMesh(plinthGeo, plinthMat, transformerBoxes.length);
    boxes.castShadow = true;
    for (let k = 0; k < transformerBoxes.length; k++) {
      const it = transformerBoxes[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boxes.setMatrixAt(k, dummy.matrix);
      plinths.setMatrixAt(k, dummy.matrix);
    }
    boxes.instanceMatrix.needsUpdate = true;
    plinths.instanceMatrix.needsUpdate = true;
    group.add(boxes, plinths);
  }

  // I. Nostalgic Streetlamps & Festive Red Lantern Strings
  if (lampPosts.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 5.4, 6);
    poleGeo.translate(0, 2.7, 0);
    const armGeo = new THREE.BoxGeometry(0.07, 0.07, 1.35);
    armGeo.translate(0, 5.3, 0.62);
    const globeGeo = new THREE.SphereGeometry(0.22, 8, 8);
    globeGeo.translate(0, 5.12, 1.24);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.55, metalness: 0.5 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPosts.length);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, lampPosts.length);
    const globes = new THREE.InstancedMesh(globeGeo, streetLampGlobeMat, lampPosts.length);

    for (let k = 0; k < lampPosts.length; k++) {
      const it = lampPosts[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(k, dummy.matrix);
      arms.setMatrixAt(k, dummy.matrix);
      globes.setMatrixAt(k, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    globes.instanceMatrix.needsUpdate = true;
    group.add(poles, arms, globes);
  }

  if (lanterns.length > 0) {
    const lanternGeo = new THREE.SphereGeometry(0.28, 10, 8);
    lanternGeo.scale(0.88, 1.15, 0.88);
    const mesh = new THREE.InstancedMesh(lanternGeo, lanternMat, lanterns.length);
    for (let k = 0; k < lanterns.length; k++) {
      dummy.position.copy(lanterns[k].pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  // J. Overhead Utility Cables
  if (cablePositions.length > 0) {
    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePositions, 3));
    const cableMat = new THREE.LineBasicMaterial({ color: 0x22262a, transparent: true, opacity: 0.72 });
    group.add(new THREE.LineSegments(cableGeo, cableMat));
  }

  // K. Detailed Taiwanese Red-Brick Country Farmhouses (客庄紅磚瓦民房 — brick courses, wood doors, spring couplets, pitched tiled gable roof & porch!)
  if (farmhouses.length > 0) {
    const fhW = 9.6;
    const fhH = 3.8;
    const fhD = 6.6;

    const frontWallTex = createFarmhouseFrontTexture();
    const brickWallTex = createFarmhouseBrickTexture();
    const roofTileTex = createRoofTileTexture();

    const frontWallMat = new THREE.MeshStandardMaterial({ map: frontWallTex, roughness: 0.9 });
    const brickSideMat = new THREE.MeshStandardMaterial({ map: brickWallTex, roughness: 0.92 });
    const tileRoofMat = new THREE.MeshStandardMaterial({ map: roofTileTex, roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.88 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x964533, roughness: 0.9 });

    // 1. Main brick body (BoxGeometry with detailed front facade on +Z & weathered brick on sides/back)
    const bodyGeo = new THREE.BoxGeometry(fhW, fhH, fhD);
    bodyGeo.translate(0, fhH * 0.5, 0);

    // 2. Triangular red-brick gable end walls (山牆) closing the pitched roof cleanly
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-fhD * 0.5, 0);
    gableShape.lineTo(fhD * 0.5, 0);
    gableShape.lineTo(0, 2.25);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: fhW - 0.08, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-(fhW - 0.08) * 0.5, fhH, 0);

    // 3. True overhanging pitched gable roof (人字形傳統紅瓦斜屋頂) + front porch eave
    const halfSpan = fhD * 0.5 + 0.85;
    const rise = 2.45;
    const slopeLen = Math.hypot(halfSpan, rise);
    const slopeAngle = Math.atan2(rise, halfSpan);

    const frontSlope = new THREE.BoxGeometry(fhW + 1.4, 0.22, slopeLen);
    frontSlope.rotateX(slopeAngle);
    frontSlope.translate(0, fhH + rise * 0.5 - 0.08, halfSpan * 0.5);

    const backSlope = new THREE.BoxGeometry(fhW + 1.4, 0.22, slopeLen);
    backSlope.rotateX(-slopeAngle);
    backSlope.translate(0, fhH + rise * 0.5 - 0.08, -halfSpan * 0.5);

    const porchRoof = new THREE.BoxGeometry(fhW + 0.4, 0.16, 1.85);
    porchRoof.rotateX(0.24);
    porchRoof.translate(0, 2.95, fhD * 0.5 + 0.85);

    const tiledRoofGeo = mergeGeometries([frontSlope, backSlope, porchRoof]);

    // 4. Whitewashed Taiwanese mortar ridge beam (屋脊) & bargeboard trim
    const ridgeBeam = new THREE.BoxGeometry(fhW + 1.55, 0.30, 0.34);
    ridgeBeam.translate(0, fhH + rise - 0.02, 0);
    const trimGeo = ridgeBeam;

    // 5. Red-brick front porch pillars (門廊紅磚柱)
    const pillarParts: THREE.BufferGeometry[] = [];
    for (const px of [-fhW * 0.44, -fhW * 0.18, fhW * 0.18, fhW * 0.44]) {
      const pil = new THREE.BoxGeometry(0.32, 2.85, 0.32);
      pil.translate(px, 1.42, fhD * 0.5 + 1.55);
      pillarParts.push(pil);
    }
    const pillarsGeo = mergeGeometries(pillarParts);

    const walls = new THREE.InstancedMesh(
      bodyGeo,
      [brickSideMat, brickSideMat, brickSideMat, brickSideMat, frontWallMat, brickSideMat],
      farmhouses.length
    );
    const gables = new THREE.InstancedMesh(gableGeo, brickSideMat, farmhouses.length);
    const roofs = new THREE.InstancedMesh(tiledRoofGeo, tileRoofMat, farmhouses.length);
    const trims = new THREE.InstancedMesh(trimGeo, trimMat, farmhouses.length);
    const pillars = new THREE.InstancedMesh(pillarsGeo, pillarMat, farmhouses.length);

    walls.castShadow = true;
    walls.receiveShadow = true;
    roofs.castShadow = true;

    for (let k = 0; k < farmhouses.length; k++) {
      const it = farmhouses[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      walls.setMatrixAt(k, dummy.matrix);
      gables.setMatrixAt(k, dummy.matrix);
      roofs.setMatrixAt(k, dummy.matrix);
      trims.setMatrixAt(k, dummy.matrix);
      pillars.setMatrixAt(k, dummy.matrix);
    }
    walls.instanceMatrix.needsUpdate = true;
    gables.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    trims.instanceMatrix.needsUpdate = true;
    pillars.instanceMatrix.needsUpdate = true;
    group.add(walls, gables, roofs, trims, pillars);
  }

  if (utilityPoles.length > 0) {
    const pGeo = new THREE.CylinderGeometry(0.11, 0.14, 8.6, 6);
    pGeo.translate(0, 4.3, 0);
    const crossGeo = new THREE.BoxGeometry(1.6, 0.1, 0.1);
    crossGeo.translate(0, 7.9, 0);
    const pMat = new THREE.MeshStandardMaterial({ color: 0x9fa5aa, roughness: 0.88 });

    const pMesh = new THREE.InstancedMesh(pGeo, pMat, utilityPoles.length);
    const cMesh = new THREE.InstancedMesh(crossGeo, pMat, utilityPoles.length);
    for (let k = 0; k < utilityPoles.length; k++) {
      const it = utilityPoles[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pMesh.setMatrixAt(k, dummy.matrix);
      cMesh.setMatrixAt(k, dummy.matrix);
    }
    pMesh.instanceMatrix.needsUpdate = true;
    cMesh.instanceMatrix.needsUpdate = true;
    group.add(pMesh, cMesh);
  }

  function setLightMode(mode: CoastalLightMode): void {
    const isDusk = mode === 'sunset';
    const signGlow = isDusk ? 1.15 : 0.08;
    for (let i = 0; i < signboardMaterials.length; i++) {
      signboardMaterials[i].emissiveIntensity = signGlow;
    }
    warmShopMat.emissiveIntensity = isDusk ? 1.05 : 0.12;
    lanternMat.emissiveIntensity = isDusk ? 1.65 : 0.22;
    streetLampGlobeMat.emissiveIntensity = isDusk ? 2.1 : 0.18;
  }

  setLightMode(initialLightMode);

  return { group, setLightMode };
}
