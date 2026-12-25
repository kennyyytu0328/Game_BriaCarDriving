import * as THREE from 'three';
import { CANONICAL_LOT_WIDTH } from './shophouses';
import { BuildingLot, mergeGeometries, mulberry32 } from './types';

export interface ArcadeLifeResult {
  group: THREE.Group;
  setLightMode: (isDusk: boolean) => void;
}

interface HorizontalSignSpec {
  title: string;
  sub: string;
  bg: string;
  fg: string;
  accent: string;
  isWoodPlaque?: boolean;
}

const HORIZONTAL_SIGN_SPECS: HorizontalSignSpec[] = [
  {
    title: '新美珍古早味蛋糕',
    sub: '傳承一甲子・手工布丁蛋糕  TEL: 592-3404',
    bg: '#f2e8d4',
    fg: '#4a2e1d',
    accent: '#b55635',
  },
  {
    title: '客庄手工粄條',
    sub: '傳統油蔥・乾麵・客家小炒・滷味',
    bg: '#f4c531',
    fg: '#8f1818',
    accent: '#23201e',
  },
  {
    title: '和順百貨行',
    sub: '南北雜貨・日用五金・古早味零嘴',
    bg: '#f5f2e8',
    fg: '#1b4b99',
    accent: '#a46e38',
  },
  {
    title: '北埔擂茶・手工麻糬',
    sub: '現搗客家擂茶・紅豆麻糬・東方美人茶',
    bg: '#1f4e38',
    fg: '#f7d983',
    accent: '#d49d3a',
  },
  {
    title: '懷舊古早味冰菓室',
    sub: '仙草冰・愛玉冰・紅豆牛奶冰・古早紅茶',
    bg: '#e6f3f8',
    fg: '#125a82',
    accent: '#d95342',
  },
  {
    title: '富升金香行',
    sub: '台灣純手工線香・金紙・壽桃塔',
    bg: '#a62620',
    fg: '#ffe28a',
    accent: '#f0b829',
  },
  {
    title: '老街百年餅舖',
    sub: '竹塹餅・番薯餅・芋頭餅・伴手禮',
    bg: '#efe4cf',
    fg: '#6b231b',
    accent: '#c28836',
  },
  {
    title: '日進傳統理髮院',
    sub: '男士理髮・傳統修面・洗頭',
    bg: '#ebe7d3',
    fg: '#2e5236',
    accent: '#c9382e',
  },
];

// Traditional gold-on-ebony carved wooden horizontal plaques (木雕金字匾額) for Baroque brick shophouses
const WOOD_PLAQUE_SPECS: HorizontalSignSpec[] = [
  {
    title: '百年老店・源昌茶莊',
    sub: '東方美人茶・老茶行',
    bg: '#2b1911',
    fg: '#f5cc66',
    accent: '#b88533',
    isWoodPlaque: true,
  },
  {
    title: '福順堂中藥房',
    sub: '道地藥材・青草茶',
    bg: '#24140d',
    fg: '#f2c85b',
    accent: '#a8762c',
    isWoodPlaque: true,
  },
  {
    title: '客庄古早味餅舖',
    sub: '光緒年間創立・手工漢餅',
    bg: '#381512',
    fg: '#ffd978',
    accent: '#c99438',
    isWoodPlaque: true,
  },
  {
    title: '老街客家菜館',
    sub: '薑絲大腸・梅干扣肉・粄條',
    bg: '#1e281d',
    fg: '#f6d475',
    accent: '#b58a3a',
    isWoodPlaque: true,
  },
];

interface HangingSignSpec {
  text: string;
  bg: string;
  fg: string;
  border: string;
}

const HANGING_SIGN_SPECS: HangingSignSpec[] = [
  { text: '手工麻糬', bg: '#fff5e0', fg: '#9c201c', border: '#c44032' },
  { text: '客家擂茶', bg: '#1e523a', fg: '#fbe18e', border: '#cfa042' },
  { text: '古早粄條', bg: '#f7c934', fg: '#8f1919', border: '#26221e' },
  { text: '仙草冰', bg: '#e8f5fa', fg: '#145a85', border: '#2b82b5' },
  { text: '百年餅店', bg: '#9e241d', fg: '#ffe38c', border: '#e3ae42' },
  { text: '古早紅茶', bg: '#f2ead8', fg: '#4a2b18', border: '#8f5932' },
];

function createHorizontalSignTexture(spec: HorizontalSignSpec): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.bg;
  ctx.fillRect(0, 0, w, h);

  if (spec.isWoodPlaque) {
    // Subtle dark wood grain lines
    ctx.fillStyle = 'rgba(255,210,140,0.05)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }
    // Ornate carved double gold frame
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, w - 28, h - 28);
  } else {
    // Classic Taiwanese lightbox outer frame + side accent stripe
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = spec.accent;
    ctx.fillRect(10, 10, 14, h - 20);
    ctx.fillRect(w - 24, 10, 14, h - 20);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Main title
  ctx.fillStyle = spec.fg;
  ctx.font = 'bold 46px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText(spec.title, w * 0.5, 48);

  // Subtitle / phone / specialties
  ctx.globalAlpha = 0.88;
  ctx.font = 'bold 20px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText(spec.sub, w * 0.5, 96);
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHangingSignTexture(spec: HangingSignSpec): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = spec.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  ctx.fillStyle = spec.fg;
  ctx.font = 'bold 48px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.text, w * 0.5, h * 0.52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Iconic Taiwanese striped plastic/canvas vendor canopy texture (紅白 / 藍白條紋帆布棚).
 */
function createStripedCanopyTexture(stripeHex: string): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const stripeW = 32;
  for (let x = 0; x < w; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? stripeHex : '#f5f2e9';
    ctx.fillRect(x, 0, stripeW, h);
  }
  // Subtle fabric weave & weathered edge shading
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(20,18,16,0.16)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(30,26,22,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Classic Taiwanese green-and-white enamel address plaque (台式綠底白字門牌).
 */
function createAddressPlaqueTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 80;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e6e46';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f2f5f0';
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  ctx.fillStyle = '#f2f5f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px "Microsoft JhengHei", sans-serif';
  ctx.fillText('中正老街', w * 0.5, 25);
  ctx.font = 'bold 30px "Segoe UI", sans-serif';
  ctx.fillText('128', w * 0.5, 54);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Vendor cart front cloth apron / signboard texture (古早味攤車招牌布).
 */
function createStallFrontTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a62a21';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f2c968';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  ctx.fillStyle = '#fff1c2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText('古早味小吃', w * 0.5, 48);
  ctx.font = 'bold 20px "Microsoft JhengHei", sans-serif';
  ctx.fillText('粄條・麻糬・仙草・現做', w * 0.5, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBox(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  geo.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  return geo;
}

interface TransformEntry {
  pos: THREE.Vector3;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
  color?: THREE.Color;
}

/**
 * Transforms a local point (lx, ly, lz) in a BuildingLot's local frame into world space.
 * Local +Z faces toward the street centerline (`-lot.side * lot.right`),
 * Local +X aligns along the street (`lot.side * lot.tangent` when facing street).
 */
function lotLocalToWorld(
  lot: BuildingLot,
  lx: number,
  ly: number,
  lz: number
): THREE.Vector3 {
  const cos = Math.cos(lot.faceYaw);
  const sin = Math.sin(lot.faceYaw);
  const sx = lx * lot.sx;
  const sy = ly * lot.sy;
  const sz = lz * lot.sz;
  return new THREE.Vector3(
    lot.wallPos.x + sx * cos + sz * sin,
    lot.wallPos.y + sy,
    lot.wallPos.z - sx * sin + sz * cos
  );
}

/**
 * Builds Round 2: Ground-Floor Arcade & Storefront Life (一樓騎樓與店面生態):
 * 1. Horizontal shopfront fascia signs (橫式主招牌 & 紅磚厝木雕金字匾額)
 * 2. Hanging perpendicular arcade lightboxes (騎樓懸吊小燈箱)
 * 3. Real 3D recessed storefront thresholds, wooden lattice frames, door valances & display racks
 * 4. Authentic Taiwanese street food carts with red-white / blue-white striped canvas canopies,
 *    glass sneeze-guards, bamboo steamers & warm glowing vendor bulbs (紅白帆布棚＋古早味攤車)
 * 5. Arcade dining tables & iconic Taiwanese red/blue plastic round stools (騎樓桌椅＋紅藍塑膠圓凳)
 * 6. Terracotta potted street plants, Taiwanese green address plaques & twin green/red postboxes!
 */
export function buildArcadeLife(lots: BuildingLot[]): ArcadeLifeResult {
  const group = new THREE.Group();
  group.name = 'OldStreetArcadeLife';

  const rand = mulberry32(202602);
  const dummy = new THREE.Object3D();

  // Dynamic dusk-glowing materials tracked for setLightMode
  const horizLightboxMats: THREE.MeshStandardMaterial[] = [];
  const woodPlaqueMats: THREE.MeshStandardMaterial[] = [];
  const hangingFaceMats: THREE.MeshStandardMaterial[] = [];
  const stallBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffb84d,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  // ===== 1. COLLECT PLACEMENTS PER BUILDING LOT =====
  const horizBuckets: TransformEntry[][] = HORIZONTAL_SIGN_SPECS.map(() => []);
  const woodPlaqueBuckets: TransformEntry[][] = WOOD_PLAQUE_SPECS.map(() => []);
  const hangingBuckets: TransformEntry[][] = HANGING_SIGN_SPECS.map(() => []);
  const hangingFrameEntries: TransformEntry[] = [];

  const openShopFrameLots: BuildingLot[] = [];
  const baroqueValanceLots: BuildingLot[] = [];
  const displayRackEntries: TransformEntry[] = [];

  const stallCartEntries: TransformEntry[] = [];
  const redCanopyEntries: TransformEntry[] = [];
  const blueCanopyEntries: TransformEntry[] = [];

  const tableSetEntries: TransformEntry[] = [];
  const plasticStoolEntries: TransformEntry[] = [];
  const pottedPlantEntries: TransformEntry[] = [];
  const addressPlaqueEntries: TransformEntry[] = [];
  const postboxEntries: TransformEntry[] = [];

  const stoolPalette = [
    new THREE.Color(0xc92c26), // iconic Taiwanese red plastic stool (紅塑膠凳)
    new THREE.Color(0x21599e), // classic Taiwanese blue plastic stool (藍塑膠凳)
    new THREE.Color(0x2e7d52), // vintage green plastic stool
  ];

  let hSignIdx = 0;
  let wPlaqueIdx = 0;
  let hangIdx = 0;

  for (let i = 0; i < lots.length; i++) {
    const lot = lots[i];

    // A. Horizontal Fascia Signboard (橫式招牌) or Carved Wood Plaque (木雕匾額)
    if (lot.archetype === 'baroque_brick') {
      // Mount carved wood plaque cleanly on the 2F frieze above the stone cornice & below 2F sills
      if (rand() < 0.85) {
        const idx = wPlaqueIdx % WOOD_PLAQUE_SPECS.length;
        wPlaqueIdx++;
        woodPlaqueBuckets[idx].push({
          pos: lotLocalToWorld(lot, 0, 4.02, 0.14),
          rotY: lot.faceYaw,
          sx: lot.sx,
          sy: lot.sy,
          sz: 1,
        });
      }
    } else if (lot.archetype === 'vintage_tile_arcade') {
      // Iconic Taiwanese placement: bold horizontal lightbox mounted right onto the 2F balcony front face!
      if (rand() < 0.90) {
        const idx = hSignIdx % HORIZONTAL_SIGN_SPECS.length;
        hSignIdx++;
        horizBuckets[idx].push({
          pos: lotLocalToWorld(lot, 0, 4.02, 1.06),
          rotY: lot.faceYaw,
          sx: lot.sx,
          sy: lot.sy,
          sz: 1,
        });
      }
    } else {
      // terrazzo_townhouse & plaster_ironshed: sleek horizontal sign cleanly on the 2F spandrel above the awning
      if (rand() < 0.84) {
        const idx = hSignIdx % HORIZONTAL_SIGN_SPECS.length;
        hSignIdx++;
        horizBuckets[idx].push({
          pos: lotLocalToWorld(lot, 0, 3.80, 0.15),
          rotY: lot.faceYaw,
          sx: lot.sx * 0.94,
          sy: lot.sy * 0.86,
          sz: 1,
        });
      }
    }

    // B. Hanging Perpendicular Arcade Lightbox (騎樓懸吊小燈箱)
    if (lot.isShopOpen && rand() < 0.68) {
      const sideSlot = rand() < 0.5 ? -2.25 : 2.25;
      const idx = hangIdx % HANGING_SIGN_SPECS.length;
      hangIdx++;
      const entry: TransformEntry = {
        pos: lotLocalToWorld(lot, sideSlot, 2.72, -1.08),
        rotY: lot.faceYaw,
        sx: 1,
        sy: 1,
        sz: 1,
      };
      hangingBuckets[idx].push(entry);
      hangingFrameEntries.push(entry);
    }

    // C. Address Plaque on right front arcade column (台式門牌)
    if (rand() < 0.82) {
      addressPlaqueEntries.push({
        pos: lotLocalToWorld(lot, CANONICAL_LOT_WIDTH * 0.5 - 0.34, 2.02, 0.03),
        rotY: lot.faceYaw,
        sx: 1,
        sy: 1,
        sz: 1,
      });
    }

    // D. Potted Plants flanking arcade column plinths (騎樓盆栽綠意)
    if (rand() < 0.72) {
      const potSide = rand() < 0.5 ? -1 : 1;
      const potX = potSide * (CANONICAL_LOT_WIDTH * 0.5 - 0.85);
      pottedPlantEntries.push({
        pos: lotLocalToWorld(lot, potX, 0.04, -0.18),
        rotY: rand() * Math.PI * 2,
        sx: 0.85 + rand() * 0.35,
        sy: 0.85 + rand() * 0.40,
        sz: 0.85 + rand() * 0.35,
      });
      if (rand() < 0.45) {
        pottedPlantEntries.push({
          pos: lotLocalToWorld(lot, -potX, 0.04, -0.18),
          rotY: rand() * Math.PI * 2,
          sx: 0.80 + rand() * 0.30,
          sy: 0.80 + rand() * 0.35,
          sz: 0.80 + rand() * 0.30,
        });
      }
    }

    // E. Iconic Taiwanese Twin Green & Red Postboxes (每隔約 18 棟出現一組郵筒)
    if (i % 19 === 4) {
      postboxEntries.push({
        pos: lotLocalToWorld(lot, -CANONICAL_LOT_WIDTH * 0.5 + 0.95, 0.02, 0.34),
        rotY: lot.faceYaw,
        sx: 1,
        sy: 1,
        sz: 1,
      });
    }

    // F. Open Shopfront Ecosystem: 3D doorway frames, display racks, food stalls & tables!
    if (lot.isShopOpen) {
      openShopFrameLots.push(lot);
      if (lot.archetype === 'baroque_brick') {
        baroqueValanceLots.push(lot);
      }

      // Split the 2 arcade bays (left bay x ≈ -2.2, right bay x ≈ +2.2) organically:
      const leftBayRoll = rand();
      const rightBayRoll = rand();

      // Left Bay: Striped Canopy Street Food Cart OR Wooden Merchandise Display Rack
      if (leftBayRoll < 0.42) {
        const cartPos = lotLocalToWorld(lot, -2.2, 0.04, -0.95);
        stallCartEntries.push({
          pos: cartPos,
          rotY: lot.faceYaw,
          sx: 1,
          sy: 1,
          sz: 1,
        });
        const canopyEntry: TransformEntry = {
          pos: lotLocalToWorld(lot, -2.2, 0.04, -0.15),
          rotY: lot.faceYaw,
          sx: 1,
          sy: 1,
          sz: 1,
        };
        if (rand() < 0.65) {
          redCanopyEntries.push(canopyEntry);
        } else {
          blueCanopyEntries.push(canopyEntry);
        }
      } else if (leftBayRoll < 0.78) {
        displayRackEntries.push({
          pos: lotLocalToWorld(lot, -2.35, 0.04, -1.72),
          rotY: lot.faceYaw,
          sx: 1,
          sy: 1,
          sz: 1,
        });
      }

      // Right Bay: Arcade Dining Table + Red/Blue Plastic Stools OR Display Rack
      if (rightBayRoll < 0.46) {
        const tX = 2.15;
        const tZ = -1.18;
        tableSetEntries.push({
          pos: lotLocalToWorld(lot, tX, 0.04, tZ),
          rotY: lot.faceYaw + (rand() - 0.5) * 0.14,
          sx: 1,
          sy: 1,
          sz: 1,
        });
        // 3-4 iconic Taiwanese plastic stools tucked around the arcade table
        const stoolOffsets: [number, number][] = [
          [-0.64, 0.05],
          [0.64, -0.04],
          [0.04, 0.62],
          [-0.08, -0.62],
        ];
        const stoolColor = stoolPalette[Math.floor(rand() * stoolPalette.length)];
        const count = rand() < 0.5 ? 4 : 3;
        for (let s = 0; s < count; s++) {
          const [ox, oz] = stoolOffsets[s];
          plasticStoolEntries.push({
            pos: lotLocalToWorld(lot, tX + ox, 0.04, tZ + oz),
            rotY: rand() * Math.PI,
            sx: 1,
            sy: 1,
            sz: 1,
            color: stoolColor,
          });
        }
      } else if (rightBayRoll < 0.78) {
        displayRackEntries.push({
          pos: lotLocalToWorld(lot, 2.35, 0.04, -1.72),
          rotY: lot.faceYaw,
          sx: 1,
          sy: 1,
          sz: 1,
        });
      }
    }
  }

  // ===== 2. BUILD INSTANCED MESHES =====

  const metalFrameMat = new THREE.MeshStandardMaterial({
    color: 0x3b4045,
    roughness: 0.48,
    metalness: 0.65,
  });
  const warmWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4428,
    roughness: 0.78,
    metalness: 0.05,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3a2316,
    roughness: 0.75,
    metalness: 0.08,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xd8dfe6,
    roughness: 0.28,
    metalness: 0.82,
  });
  const cartGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdaf0ff,
    transparent: true,
    opacity: 0.38,
    roughness: 0.12,
    metalness: 0.35,
  });

  const placeEntries = (
    mesh: THREE.InstancedMesh,
    entries: TransformEntry[],
    useColor = false
  ) => {
    for (let k = 0; k < entries.length; k++) {
      const e = entries[k];
      dummy.position.copy(e.pos);
      dummy.rotation.set(0, e.rotY, 0);
      dummy.scale.set(e.sx, e.sy, e.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
      if (useColor && e.color) {
        mesh.setColorAt(k, e.color);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (useColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  // --- A. Horizontal Fascia Lightbox Signs & Carved Wood Plaques ---
  const horizBoxGeo = new THREE.BoxGeometry(5.6, 0.84, 0.18);
  const signBackMat = new THREE.MeshStandardMaterial({
    color: 0x52575c,
    roughness: 0.6,
    metalness: 0.45,
  });

  for (let i = 0; i < HORIZONTAL_SIGN_SPECS.length; i++) {
    const entries = horizBuckets[i];
    if (entries.length === 0) continue;
    const tex = createHorizontalSignTexture(HORIZONTAL_SIGN_SPECS[i]);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xfff0d2,
      emissiveMap: tex,
      emissiveIntensity: 0.10,
      roughness: 0.38,
      metalness: 0.08,
    });
    horizLightboxMats.push(faceMat);
    const mesh = new THREE.InstancedMesh(
      horizBoxGeo,
      [signBackMat, signBackMat, signBackMat, signBackMat, faceMat, signBackMat],
      entries.length
    );
    mesh.castShadow = true;
    placeEntries(mesh, entries);
    group.add(mesh);
  }

  const woodPlaqueGeo = new THREE.BoxGeometry(3.7, 0.66, 0.14);
  for (let i = 0; i < WOOD_PLAQUE_SPECS.length; i++) {
    const entries = woodPlaqueBuckets[i];
    if (entries.length === 0) continue;
    const tex = createHorizontalSignTexture(WOOD_PLAQUE_SPECS[i]);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffd27a,
      emissiveMap: tex,
      emissiveIntensity: 0.06,
      roughness: 0.48,
      metalness: 0.22,
    });
    woodPlaqueMats.push(faceMat);
    const mesh = new THREE.InstancedMesh(
      woodPlaqueGeo,
      [darkWoodMat, darkWoodMat, darkWoodMat, darkWoodMat, faceMat, darkWoodMat],
      entries.length
    );
    mesh.castShadow = true;
    placeEntries(mesh, entries);
    group.add(mesh);
  }

  // --- B. Hanging Perpendicular Arcade Lightboxes (騎樓懸吊小燈箱) ---
  if (hangingFrameEntries.length > 0) {
    // Steel suspension rods connecting box top up to arcade ceiling (+0.55m above box center)
    const rodL = new THREE.CylinderGeometry(0.016, 0.016, 0.56, 6);
    rodL.translate(0, 0.50, -0.36);
    const rodR = new THREE.CylinderGeometry(0.016, 0.016, 0.56, 6);
    rodR.translate(0, 0.50, 0.36);
    const topBar = makeBox(-0.08, 0.08, 0.24, 0.29, -0.58, 0.58);
    const botBar = makeBox(-0.08, 0.08, -0.29, -0.24, -0.58, 0.58);
    const hangerGeo = mergeGeometries([rodL, rodR, topBar, botBar]);
    const hangerMesh = new THREE.InstancedMesh(hangerGeo, metalFrameMat, hangingFrameEntries.length);
    placeEntries(hangerMesh, hangingFrameEntries);
    group.add(hangerMesh);

    const hangBoxGeo = new THREE.BoxGeometry(0.14, 0.50, 1.12);
    for (let i = 0; i < HANGING_SIGN_SPECS.length; i++) {
      const entries = hangingBuckets[i];
      if (entries.length === 0) continue;
      const tex = createHangingSignTexture(HANGING_SIGN_SPECS[i]);
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffecc4,
        emissiveMap: tex,
        emissiveIntensity: 0.12,
        roughness: 0.36,
      });
      hangingFaceMats.push(faceMat);
      // Box +/-X faces are perpendicular to the arcade, readable by drivers approaching from either direction!
      const mesh = new THREE.InstancedMesh(
        hangBoxGeo,
        [faceMat, faceMat, metalFrameMat, metalFrameMat, metalFrameMat, metalFrameMat],
        entries.length
      );
      placeEntries(mesh, entries);
      group.add(mesh);
    }
  }

  // --- C. Real 3D Recessed Storefront Door Frames, Threshold Steps & Red Door Valances ---
  if (openShopFrameLots.length > 0) {
    const fw = CANONICAL_LOT_WIDTH - 1.15;
    const hfw = fw * 0.5;
    const zBack = -2.13;

    // 3D stone threshold step protruding cleanly into the arcade
    const stepGeo = makeBox(-hfw - 0.12, hfw + 0.12, 0.0, 0.12, zBack - 0.02, zBack + 0.34);
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x8a837a, roughness: 0.9 });
    const stepMesh = new THREE.InstancedMesh(stepGeo, stepMat, openShopFrameLots.length);
    stepMesh.receiveShadow = true;

    // 3D wooden/bronze protruding storefront mullions, transom header & sliding door frames
    const frameParts: THREE.BufferGeometry[] = [
      makeBox(-hfw, hfw, 3.00, 3.14, zBack, zBack + 0.15), // top header lintel
      makeBox(-hfw, hfw, 2.38, 2.48, zBack, zBack + 0.12), // transom bar
      makeBox(-hfw, -hfw + 0.14, 0.10, 3.04, zBack, zBack + 0.15), // left jamb
      makeBox(hfw - 0.14, hfw, 0.10, 3.04, zBack, zBack + 0.15), // right jamb
      makeBox(-hfw * 0.48 - 0.05, -hfw * 0.48 + 0.05, 0.10, 3.00, zBack, zBack + 0.11),
      makeBox(hfw * 0.48 - 0.05, hfw * 0.48 + 0.05, 0.10, 3.00, zBack, zBack + 0.11),
      makeBox(-0.04, 0.04, 0.10, 2.40, zBack, zBack + 0.10), // center door divider
      // Metal door pull handles
      makeBox(-0.18, -0.14, 1.02, 1.38, zBack + 0.10, zBack + 0.16),
      makeBox(0.14, 0.18, 1.02, 1.38, zBack + 0.10, zBack + 0.16),
    ];
    const doorFrameGeo = mergeGeometries(frameParts);
    const frameMesh = new THREE.InstancedMesh(doorFrameGeo, darkWoodMat, openShopFrameLots.length);
    frameMesh.castShadow = true;

    for (let k = 0; k < openShopFrameLots.length; k++) {
      const lot = openShopFrameLots[k];
      dummy.position.copy(lot.wallPos);
      dummy.rotation.set(0, lot.faceYaw, 0);
      dummy.scale.set(lot.sx, lot.sy, lot.sz);
      dummy.updateMatrix();
      stepMesh.setMatrixAt(k, dummy.matrix);
      frameMesh.setMatrixAt(k, dummy.matrix);
    }
    stepMesh.instanceMatrix.needsUpdate = true;
    frameMesh.instanceMatrix.needsUpdate = true;
    group.add(stepMesh, frameMesh);
  }

  // Festive crimson cloth shop entrance valance (暖簾/紅布門簾) on Baroque brick open shops
  if (baroqueValanceLots.length > 0) {
    const valParts: THREE.BufferGeometry[] = [];
    for (let p = 0; p < 4; p++) {
      const x0 = -1.6 + p * 0.82;
      valParts.push(makeBox(x0, x0 + 0.74, 2.02, 2.48, -1.98, -1.94));
    }
    const valGeo = mergeGeometries(valParts);
    const valMat = new THREE.MeshStandardMaterial({ color: 0xa62620, roughness: 0.85 });
    const valMesh = new THREE.InstancedMesh(valGeo, valMat, baroqueValanceLots.length);
    for (let k = 0; k < baroqueValanceLots.length; k++) {
      const lot = baroqueValanceLots[k];
      dummy.position.copy(lot.wallPos);
      dummy.rotation.set(0, lot.faceYaw, 0);
      dummy.scale.set(lot.sx, lot.sy, lot.sz);
      dummy.updateMatrix();
      valMesh.setMatrixAt(k, dummy.matrix);
    }
    valMesh.instanceMatrix.needsUpdate = true;
    group.add(valMesh);
  }

  // --- D. Wooden Arcade Merchandise Display Racks (騎樓商品陳列架) ---
  if (displayRackEntries.length > 0) {
    const rackWoodParts: THREE.BufferGeometry[] = [
      // 4 upright wooden posts
      makeBox(-0.78, -0.72, 0.0, 1.38, -0.26, -0.20),
      makeBox(0.72, 0.78, 0.0, 1.38, -0.26, -0.20),
      makeBox(-0.78, -0.72, 0.0, 1.18, 0.20, 0.26),
      makeBox(0.72, 0.78, 0.0, 1.18, 0.20, 0.26),
      // 3 tiered wooden shelves
      makeBox(-0.78, 0.78, 0.34, 0.39, -0.26, 0.26),
      makeBox(-0.78, 0.78, 0.74, 0.79, -0.26, 0.26),
      makeBox(-0.78, 0.78, 1.14, 1.19, -0.26, 0.24),
    ];
    const rackGeo = mergeGeometries(rackWoodParts);

    // Colorful packaged goods / tea tins / bamboo baskets sitting on shelves
    const goodsRed: THREE.BufferGeometry[] = [];
    const goodsCream: THREE.BufferGeometry[] = [];
    for (const sy of [0.39, 0.79, 1.19]) {
      goodsRed.push(
        makeBox(-0.62, -0.36, sy, sy + 0.22, -0.14, 0.14),
        makeBox(0.18, 0.44, sy, sy + 0.20, -0.14, 0.14)
      );
      goodsCream.push(
        makeBox(-0.26, 0.08, sy, sy + 0.18, -0.14, 0.14),
        makeBox(0.50, 0.70, sy, sy + 0.24, -0.12, 0.12)
      );
    }
    const goodsRedGeo = mergeGeometries(goodsRed);
    const goodsCreamGeo = mergeGeometries(goodsCream);

    const rackMesh = new THREE.InstancedMesh(rackGeo, warmWoodMat, displayRackEntries.length);
    const redGoodsMesh = new THREE.InstancedMesh(
      goodsRedGeo,
      new THREE.MeshStandardMaterial({ color: 0xc24432, roughness: 0.6 }),
      displayRackEntries.length
    );
    const creamGoodsMesh = new THREE.InstancedMesh(
      goodsCreamGeo,
      new THREE.MeshStandardMaterial({ color: 0xe6d29e, roughness: 0.65 }),
      displayRackEntries.length
    );
    rackMesh.castShadow = true;
    placeEntries(rackMesh, displayRackEntries);
    placeEntries(redGoodsMesh, displayRackEntries);
    placeEntries(creamGoodsMesh, displayRackEntries);
    group.add(rackMesh, redGoodsMesh, creamGoodsMesh);
  }

  // --- E. Authentic Taiwanese Street Food Carts + Striped Canvas Canopies (紅白帆布棚＋古早味木頭攤車) ---
  if (stallCartEntries.length > 0) {
    // 1. Wooden cart body + counter skirt + upright canopy/sign posts
    const cartWoodParts: THREE.BufferGeometry[] = [
      makeBox(-0.92, 0.92, 0.14, 0.88, -0.44, 0.44), // main lower cabinet
      makeBox(-0.98, 0.98, 0.88, 0.95, -0.48, 0.48), // overhanging counter tabletop
      // 4 slim corner uprights holding upper display frame & stall light bar
      makeBox(-0.94, -0.88, 0.95, 1.98, -0.44, -0.38),
      makeBox(0.88, 0.94, 0.95, 1.98, -0.44, -0.38),
      makeBox(-0.94, -0.88, 0.95, 1.98, 0.38, 0.44),
      makeBox(0.88, 0.94, 0.95, 1.98, 0.38, 0.44),
      // Upper wooden fascia header beam
      makeBox(-0.98, 0.98, 1.88, 2.02, -0.46, 0.46),
    ];
    const cartWoodGeo = mergeGeometries(cartWoodParts);

    // 2. Cart wheels + stainless steel soup pot + stacked bamboo steamers (蒸籠)
    const metalParts: THREE.BufferGeometry[] = [];
    for (const wx of [-0.74, 0.74]) {
      for (const wz of [-0.34, 0.34]) {
        const wheel = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10);
        wheel.rotateZ(Math.PI / 2);
        wheel.translate(wx, 0.11, wz);
        metalParts.push(wheel);
      }
    }
    // Large stainless soup pot on left side of counter
    const pot = new THREE.CylinderGeometry(0.22, 0.20, 0.28, 12);
    pot.translate(-0.46, 1.09, 0.02);
    const potLid = new THREE.CylinderGeometry(0.23, 0.23, 0.03, 12);
    potLid.translate(-0.46, 1.24, 0.02);
    metalParts.push(pot, potLid);
    const cartMetalGeo = mergeGeometries(metalParts);

    // Bamboo steamer stack (竹蒸籠) on right side of counter
    const bambooParts: THREE.BufferGeometry[] = [];
    for (let st = 0; st < 3; st++) {
      const tier = new THREE.CylinderGeometry(0.19, 0.19, 0.11, 12);
      tier.translate(0.45, 1.01 + st * 0.115, 0.05);
      bambooParts.push(tier);
    }
    const bambooGeo = mergeGeometries(bambooParts);
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0xc99c5b, roughness: 0.82 });

    // Front glass food sneeze-guard showcase (透明防塵玻璃櫃)
    const sneezeGeo = makeBox(-0.88, 0.88, 0.96, 1.56, 0.28, 0.42);

    // Front red menu cloth apron (古早味小吃招牌布)
    const apronGeo = new THREE.PlaneGeometry(1.76, 0.66);
    apronGeo.translate(0, 0.52, 0.455);
    const apronMat = new THREE.MeshStandardMaterial({
      map: createStallFrontTexture(),
      roughness: 0.72,
    });

    // Warm bare Edison stall light bulb hanging inside the upper frame!
    const bulbGeo = new THREE.SphereGeometry(0.075, 8, 8);
    bulbGeo.translate(0, 1.76, 0.04);

    const woodMesh = new THREE.InstancedMesh(cartWoodGeo, warmWoodMat, stallCartEntries.length);
    const metalMesh = new THREE.InstancedMesh(cartMetalGeo, stainlessMat, stallCartEntries.length);
    const bambooMesh = new THREE.InstancedMesh(bambooGeo, bambooMat, stallCartEntries.length);
    const glassMesh = new THREE.InstancedMesh(sneezeGeo, cartGlassMat, stallCartEntries.length);
    const apronMesh = new THREE.InstancedMesh(apronGeo, apronMat, stallCartEntries.length);
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, stallBulbMat, stallCartEntries.length);
    woodMesh.castShadow = true;

    placeEntries(woodMesh, stallCartEntries);
    placeEntries(metalMesh, stallCartEntries);
    placeEntries(bambooMesh, stallCartEntries);
    placeEntries(glassMesh, stallCartEntries);
    placeEntries(apronMesh, stallCartEntries);
    placeEntries(bulbMesh, stallCartEntries);
    group.add(woodMesh, metalMesh, bambooMesh, glassMesh, apronMesh, bulbMesh);
  }

  // Iconic Red-White & Blue-White Striped Slanted Canvas Canopies (紅白/藍白條紋帆布遮陽棚)
  const buildStripedCanopies = (entries: TransformEntry[], stripeHex: string) => {
    if (entries.length === 0) return;
    const slope = new THREE.BoxGeometry(2.65, 0.045, 1.45);
    slope.rotateX(0.32);
    slope.translate(0, 2.38, 0.18);
    // Front scalloped/straight valance drop skirt
    const valance = makeBox(-1.325, 1.325, 1.98, 2.18, 0.84, 0.88);
    const canopyGeo = mergeGeometries([slope, valance]);

    // Lightweight steel canopy arms anchored cleanly back to arcade piers
    const armL = makeBox(-1.30, -1.25, 2.14, 2.18, -0.55, 0.86);
    const armR = makeBox(1.25, 1.30, 2.14, 2.18, -0.55, 0.86);
    const braceL = makeBox(-1.30, -1.25, 1.80, 2.60, -0.55, -0.50);
    const braceR = makeBox(1.25, 1.30, 1.80, 2.60, -0.55, -0.50);
    const frameGeo = mergeGeometries([armL, armR, braceL, braceR]);

    const canopyMat = new THREE.MeshStandardMaterial({
      map: createStripedCanopyTexture(stripeHex),
      roughness: 0.78,
    });
    const canopyMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, entries.length);
    const frameMesh = new THREE.InstancedMesh(frameGeo, metalFrameMat, entries.length);
    canopyMesh.castShadow = true;
    placeEntries(canopyMesh, entries);
    placeEntries(frameMesh, entries);
    group.add(canopyMesh, frameMesh);
  };
  buildStripedCanopies(redCanopyEntries, '#c93028');
  buildStripedCanopies(blueCanopyEntries, '#235c9c');

  // --- F. Arcade Folding Dining Tables + Iconic Red/Blue Taiwanese Plastic Stools ---
  if (tableSetEntries.length > 0) {
    const topGeo = makeBox(-0.44, 0.44, 0.72, 0.76, -0.44, 0.44);
    const legParts: THREE.BufferGeometry[] = [];
    for (const [lx, lz] of [
      [-0.38, -0.38],
      [0.38, -0.38],
      [-0.38, 0.38],
      [0.38, 0.38],
    ]) {
      const leg = new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6);
      leg.translate(lx, 0.36, lz);
      legParts.push(leg);
    }
    const legsGeo = mergeGeometries(legParts);

    const topMesh = new THREE.InstancedMesh(topGeo, stainlessMat, tableSetEntries.length);
    const legsMesh = new THREE.InstancedMesh(legsGeo, metalFrameMat, tableSetEntries.length);
    topMesh.castShadow = true;
    placeEntries(topMesh, tableSetEntries);
    placeEntries(legsMesh, tableSetEntries);
    group.add(topMesh, legsMesh);
  }

  if (plasticStoolEntries.length > 0) {
    // Authentic Taiwanese round stackable plastic stool (tapered skirt + rounded seat top)
    const seatTop = new THREE.CylinderGeometry(0.165, 0.17, 0.04, 12);
    seatTop.translate(0, 0.44, 0);
    const legs: THREE.BufferGeometry[] = [seatTop];
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.BoxGeometry(0.045, 0.43, 0.032);
      leg.rotateY(-ang);
      leg.translate(Math.cos(ang) * 0.13, 0.215, Math.sin(ang) * 0.13);
      legs.push(leg);
    }
    const stoolGeo = mergeGeometries(legs);
    const stoolMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });
    const stoolMesh = new THREE.InstancedMesh(stoolGeo, stoolMat, plasticStoolEntries.length);
    stoolMesh.castShadow = true;
    placeEntries(stoolMesh, plasticStoolEntries, true);
    group.add(stoolMesh);
  }

  // --- G. Terracotta Potted Street Plants (騎樓陶盆盆栽) ---
  if (pottedPlantEntries.length > 0) {
    const potBody = new THREE.CylinderGeometry(0.24, 0.17, 0.38, 10);
    potBody.translate(0, 0.19, 0);
    const potRim = new THREE.CylinderGeometry(0.265, 0.255, 0.06, 10);
    potRim.translate(0, 0.38, 0);
    const potGeo = mergeGeometries([potBody, potRim]);
    const potMat = new THREE.MeshStandardMaterial({ color: 0x9e5034, roughness: 0.85 });

    // Multi-layered lush tropical foliage cluster (發財樹/觀葉盆栽)
    const leafParts: THREE.BufferGeometry[] = [];
    const foliageSpecs: [number, number, number, number][] = [
      [0, 0.64, 0, 0.26],
      [-0.16, 0.54, 0.12, 0.19],
      [0.17, 0.56, -0.10, 0.20],
      [0.06, 0.52, 0.18, 0.18],
      [-0.12, 0.68, -0.14, 0.18],
      [0.12, 0.78, 0.05, 0.17],
    ];
    for (const [fx, fy, fz, fr] of foliageSpecs) {
      const tuft = new THREE.DodecahedronGeometry(fr, 0);
      tuft.scale(1.0, 0.82, 1.0);
      tuft.translate(fx, fy, fz);
      leafParts.push(tuft);
    }
    const leafGeo = mergeGeometries(leafParts);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e38, roughness: 0.82 });

    const potMesh = new THREE.InstancedMesh(potGeo, potMat, pottedPlantEntries.length);
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, pottedPlantEntries.length);
    potMesh.castShadow = true;
    leafMesh.castShadow = true;
    placeEntries(potMesh, pottedPlantEntries);
    placeEntries(leafMesh, pottedPlantEntries);
    group.add(potMesh, leafMesh);
  }

  // --- H. Taiwanese Green Enamel Address Plaques (門牌) ---
  if (addressPlaqueEntries.length > 0) {
    const plaqueGeo = new THREE.BoxGeometry(0.32, 0.20, 0.025);
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: createAddressPlaqueTexture(),
      roughness: 0.35,
      metalness: 0.2,
    });
    const plaqueMesh = new THREE.InstancedMesh(plaqueGeo, plaqueMat, addressPlaqueEntries.length);
    placeEntries(plaqueMesh, addressPlaqueEntries);
    group.add(plaqueMesh);
  }

  // --- I. Iconic Taiwanese Twin Green & Red Postboxes (經典綠紅雙郵筒) ---
  if (postboxEntries.length > 0) {
    const buildPostboxGeo = (xOffset: number): THREE.BufferGeometry => {
      const leg = new THREE.CylinderGeometry(0.055, 0.065, 0.62, 8);
      leg.translate(xOffset, 0.31, 0);
      const box = makeBox(xOffset - 0.19, xOffset + 0.19, 0.60, 1.24, -0.17, 0.17);
      const roof = makeBox(xOffset - 0.22, xOffset + 0.22, 1.24, 1.30, -0.20, 0.22);
      return mergeGeometries([leg, box, roof]);
    };
    const greenGeo = buildPostboxGeo(-0.24);
    const redGeo = buildPostboxGeo(0.24);
    const slotGeo = mergeGeometries([
      makeBox(-0.36, -0.12, 1.06, 1.12, 0.16, 0.19),
      makeBox(0.12, 0.36, 1.06, 1.12, 0.16, 0.19),
    ]);

    const greenMat = new THREE.MeshStandardMaterial({ color: 0x1d7042, roughness: 0.38, metalness: 0.25 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc42822, roughness: 0.38, metalness: 0.25 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x181b1e, roughness: 0.6 });

    const gMesh = new THREE.InstancedMesh(greenGeo, greenMat, postboxEntries.length);
    const rMesh = new THREE.InstancedMesh(redGeo, redMat, postboxEntries.length);
    const sMesh = new THREE.InstancedMesh(slotGeo, slotMat, postboxEntries.length);
    gMesh.castShadow = true;
    rMesh.castShadow = true;
    placeEntries(gMesh, postboxEntries);
    placeEntries(rMesh, postboxEntries);
    placeEntries(sMesh, postboxEntries);
    group.add(gMesh, rMesh, sMesh);
  }

  function setLightMode(isDusk: boolean): void {
    const hGlow = isDusk ? 1.05 : 0.08;
    for (const m of horizLightboxMats) m.emissiveIntensity = hGlow;
    const pGlow = isDusk ? 0.38 : 0.05;
    for (const m of woodPlaqueMats) m.emissiveIntensity = pGlow;
    const hangGlow = isDusk ? 1.25 : 0.10;
    for (const m of hangingFaceMats) m.emissiveIntensity = hangGlow;
    stallBulbMat.emissiveIntensity = isDusk ? 2.6 : 0.32;
  }

  return { group, setLightMode };
}
