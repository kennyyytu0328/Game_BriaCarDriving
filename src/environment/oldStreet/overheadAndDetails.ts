import * as THREE from 'three';
import { ROAD_HALF_WIDTH, TrackData } from '../../track/trackData';
import { isReservedByLandmark } from './landmarks';
import { BuildingLot, mergeGeometries, mulberry32 } from './types';

export interface OverheadAndDetailsResult {
  group: THREE.Group;
  setLightMode: (isDusk: boolean) => void;
}

interface TransformEntry {
  pos: THREE.Vector3;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
}

interface SignSpec {
  text: string;
  bg: string;
  fg: string;
  accent?: string;
  segmented?: boolean;
  sub?: string;
}

const SIGN_SPECS: SignSpec[] = [
  { text: '和順百貨行', bg: '#f4efe2', fg: '#1c4da1', accent: '#9e6b3b', segmented: true },
  { text: '新美珍蛋糕', bg: '#ede5d5', fg: '#4c3e35', accent: '#b89f82', sub: '5923404' },
  { text: '富升金香行', bg: '#f5f7f9', fg: '#1a4a8a', accent: '#c94032' },
  { text: '日進理髮院', bg: '#ece7cf', fg: '#3f5a3c', accent: '#2e7d47' },
  { text: '古早味茶行', bg: '#a82c24', fg: '#ffd97d', accent: '#f2b705' },
  { text: '客家手工粄條', bg: '#f5c731', fg: '#9e1c1c', accent: '#1e1e1e' },
  { text: '老街雜貨店', bg: '#f2ead8', fg: '#1d3c6a', accent: '#b84a39' },
  { text: '阿嬤柑仔店', bg: '#e88234', fg: '#fff8e7', accent: '#7a2e16' },
  { text: '百年中藥房', bg: '#20523c', fg: '#f6d57a', accent: '#d9a441' },
  { text: '懷舊冰菓室', bg: '#e8f3f8', fg: '#13608a', accent: '#e05a47' },
];

function createSignboardTexture(spec: SignSpec): THREE.CanvasTexture {
  const w = 160;
  const h = 480;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = spec.accent || '#555555';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  if (spec.segmented) {
    const chars = Array.from(spec.text);
    const boxH = (h - 28) / chars.length;
    ctx.font = 'bold 66px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < chars.length; i++) {
      const y0 = 14 + i * boxH;
      ctx.fillStyle = '#f8f4e8';
      ctx.fillRect(14, y0 + 4, w - 28, boxH - 8);
      ctx.strokeStyle = '#9e7447';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, y0 + 4, w - 28, boxH - 8);
      ctx.fillStyle = spec.fg;
      ctx.fillText(chars[i], w * 0.5, y0 + boxH * 0.52);
    }
  } else {
    if (spec.accent) {
      ctx.fillStyle = spec.accent;
      ctx.fillRect(14, 14, w - 28, 30);
    }
    const chars = Array.from(spec.text);
    const topPad = spec.accent ? 58 : 30;
    const botPad = spec.sub ? 64 : 30;
    const availH = h - topPad - botPad;
    const step = availH / chars.length;
    const fontSize = Math.min(66, Math.floor(step * 0.82));

    ctx.fillStyle = spec.fg;
    ctx.font = `bold ${fontSize}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], w * 0.5, topPad + step * (i + 0.5));
    }
    if (spec.sub) {
      ctx.fillStyle = spec.fg;
      ctx.font = 'bold 24px "Segoe UI", sans-serif';
      ctx.fillText(spec.sub, w * 0.5, h - 32);
    }
  }

  // Subtle retro weathering gradient along top/bottom rim
  const edge = ctx.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, 'rgba(30,24,18,0.16)');
  edge.addColorStop(0.08, 'rgba(0,0,0,0)');
  edge.addColorStop(0.92, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(30,24,18,0.18)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * High-res 256x192 Taiwanese AC outdoor unit front louver & circular exhaust fan grille.
 */
function createDetailedAcTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Weathered off-white enamel casing
  ctx.fillStyle = '#e3e4dc';
  ctx.fillRect(0, 0, w, h);

  // Subtle rain grime along top hood
  const grime = ctx.createLinearGradient(0, 0, 0, 46);
  grime.addColorStop(0, 'rgba(82,78,68,0.28)');
  grime.addColorStop(1, 'rgba(82,78,68,0)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, w, 46);

  // Outer panel seam
  ctx.strokeStyle = '#9ea29a';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.beginPath();
  ctx.moveTo(168, 4);
  ctx.lineTo(168, h - 4);
  ctx.stroke();

  // Deep recessed circular exhaust fan housing + 3 blades silhouette
  const cx = 86;
  const cy = 96;
  ctx.fillStyle = '#25292d';
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.fill();

  // Fan blade shadows
  ctx.fillStyle = '#383e45';
  for (let b = 0; b < 3; b++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((b * Math.PI * 2) / 3 + 0.4);
    ctx.beginPath();
    ctx.ellipse(26, 0, 26, 12, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#4c5258';
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();

  // Concentric protective wire grille rings & crossbars
  ctx.strokeStyle = '#d0d3cb';
  ctx.lineWidth = 3;
  for (let r = 20; r <= 64; r += 11) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - 66, cy);
  ctx.lineTo(cx + 66, cy);
  ctx.moveTo(cx, cy - 66);
  ctx.lineTo(cx, cy + 66);
  ctx.stroke();

  // Right service panel + brand badge + ventilation slots
  ctx.fillStyle = '#cfd2ca';
  ctx.fillRect(180, 20, 62, 152);
  ctx.fillStyle = '#23599c';
  ctx.fillRect(190, 32, 42, 12);
  ctx.fillStyle = '#555b60';
  for (let y = 112; y <= 156; y += 9) {
    ctx.fillRect(188, y, 46, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Authentic Taiwanese festive red lantern silk texture (客庄紅燈籠):
 * vertical bamboo rib shading, warm luminous center, gold decorative bands, and calligraphy characters!
 */
function createRedLanternTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm vertical red-orange silk gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#7a1210');
  grad.addColorStop(0.18, '#c9261d');
  grad.addColorStop(0.5, '#e83e25');
  grad.addColorStop(0.82, '#c4221a');
  grad.addColorStop(1.0, '#6e100e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Vertical bamboo ribs (燈籠骨架線條)
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = 'rgba(70,12,8,0.38)';
    ctx.fillRect(x, 0, 2, h);
    ctx.fillStyle = 'rgba(255,190,120,0.14)';
    ctx.fillRect(x + 2, 0, 2, h);
  }

  // Top & bottom gold brocade border rings
  ctx.fillStyle = '#e8b84b';
  ctx.fillRect(0, 8, w, 6);
  ctx.fillRect(0, h - 14, w, 6);

  // Two opposing gold calligraphy medallions (老街 / 平安)
  const chars = ['客庄', '平安'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 2; i++) {
    const cx = w * (0.25 + i * 0.5);
    const cy = h * 0.5;
    ctx.fillStyle = 'rgba(130,18,14,0.65)';
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2c95e';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffe58f';
    ctx.font = 'bold 24px "Microsoft JhengHei", "PingFang TC", serif';
    ctx.fillText(chars[i], cx, cy + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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

function makeTube(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  radius: number,
  radialSegments = 6
): THREE.BufferGeometry {
  const start = new THREE.Vector3(ax, ay, az);
  const end = new THREE.Vector3(bx, by, bz);
  const dir = end.clone().sub(start);
  const len = dir.length();
  if (len < 1e-5) return new THREE.BoxGeometry(0.001, 0.001, 0.001);
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  geo.applyQuaternion(quat);
  geo.translate((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  return geo;
}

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
 * Appends a smooth N-segment parabolic catenary wire between `pA` and `pB` with vertical sag `sag`.
 */
function pushCatenarySegments(
  outPositions: number[],
  pA: THREE.Vector3,
  pB: THREE.Vector3,
  sag: number,
  segments = 8
): void {
  const prev = new THREE.Vector3();
  const curr = new THREE.Vector3();
  for (let s = 0; s <= segments; s++) {
    const t = s / segments;
    curr.lerpVectors(pA, pB, t);
    // Parabolic catenary droop: 4 * t * (1 - t) peaks at 1.0 at midpoint
    curr.y -= 4 * t * (1 - t) * sag;
    if (s > 0) {
      outPositions.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
    }
    prev.copy(curr);
  }
}

/**
 * Builds Round 3: Overhead Infrastructure & Architectural Hardware (高空與細節系統):
 * 1. Batched Vertical Signboards with rusted steel wall plates, 45° diagonal struts & top gooseneck lamps
 * 2. Detailed AC Outdoor Units with L-shaped diagonal brackets, insulated refrigerant pipes & PVC drain tubes
 * 3. Wall-mounted Ceramic Insulator Racks + Multi-Strand Parabolic Catenary Overhead & Longitudinal Wires
 * 4. Sculpted Festive Red Lantern Strings (bamboo-ribbed calligraphy texture, 3D gold caps, hanging tassels & drop cords)
 * 5. Ornate Cast-Iron Heritage Old-Street Streetlamps (fluted pedestal, curved S-scroll arm, hexagonal glass lantern)
 * 6. Upgraded Rural Concrete Utility Poles (twin cross-arms, diagonal braces, porcelain insulators, pole transformers & wires)
 * 7. Iconic Taiwanese Roadside Convex Orange Safety Mirrors (橘色凸面反光鏡)
 */
export function buildOverheadAndDetails(
  track: TrackData,
  lots: BuildingLot[],
  buildingStepSamples: number
): OverheadAndDetailsResult {
  const group = new THREE.Group();
  group.name = 'OldStreetOverheadAndDetails';

  const rand = mulberry32(202603);
  const dummy = new THREE.Object3D();
  const { samples } = track;
  const n = samples.length;

  // Dynamic dusk-responsive emissive materials
  const signboardMaterials: THREE.MeshStandardMaterial[] = [];
  const lanternTex = createRedLanternTexture();
  const lanternBodyMat = new THREE.MeshStandardMaterial({
    map: lanternTex,
    emissive: 0xff5a22,
    emissiveMap: lanternTex,
    emissiveIntensity: 0.28,
    roughness: 0.48,
  });
  const streetLampGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d4,
    emissive: 0xffc664,
    emissiveIntensity: 0.25,
    roughness: 0.22,
  });
  const signSpotlightBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5db,
    emissive: 0xffd27a,
    emissiveIntensity: 0.22,
    roughness: 0.2,
  });

  // Shared hardware materials
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x2a3332,
    roughness: 0.48,
    metalness: 0.68,
  });
  const rustedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x624436, // authentic weathered oxidized Taiwanese sign-bracket iron (生鏽鐵架)
    roughness: 0.72,
    metalness: 0.52,
  });
  const galvanizedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xaab2b6,
    roughness: 0.42,
    metalness: 0.72,
  });
  const pvcWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xdce0dc,
    roughness: 0.62,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6b447,
    roughness: 0.34,
    metalness: 0.78,
  });
  const crimsonTasselMat = new THREE.MeshStandardMaterial({
    color: 0xb81d18,
    roughness: 0.75,
  });
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: 0xf0f4f7,
    roughness: 0.18,
    metalness: 0.08,
  });

  // Pre-build 10 high-res signboard face materials
  const signSideMat = new THREE.MeshStandardMaterial({
    color: 0xd2ccc0,
    roughness: 0.65,
    metalness: 0.28,
  });
  for (const spec of SIGN_SPECS) {
    const tex = createSignboardTexture(spec);
    signboardMaterials.push(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xfff0d4,
        emissiveMap: tex,
        emissiveIntensity: 0.10,
        roughness: 0.40,
        metalness: 0.08,
      })
    );
  }

  // ===== 1. COLLECT BUILDING-MOUNTED VERTICAL SIGNBOARDS & AC UNITS =====
  const signBuckets: TransformEntry[][] = SIGN_SPECS.map(() => []);
  const signHardwareStd: TransformEntry[] = [];
  const signHardwareBalcony: TransformEntry[] = [];
  const acUnitEntries: TransformEntry[] = [];

  let signIndexCounter = 0;

  for (const lot of lots) {
    // A. Detailed AC Outdoor Unit mounted flush to solid facade pier (`z = 0`)
    if (rand() < 0.72) {
      let acX = 0;
      let acY = 4.45;
      if (lot.archetype === 'baroque_brick') {
        acX = rand() < 0.5 ? -1.48 : 1.48;
        acY = 4.25;
      } else if (lot.archetype === 'vintage_tile_arcade') {
        acX = 0;
        acY = 7.45;
      } else {
        acX = 0;
        acY = 4.45;
      }
      acUnitEntries.push({
        pos: lotLocalToWorld(lot, acX, acY, 0.0),
        rotY: lot.faceYaw,
        sx: 1,
        sy: 1,
        sz: 1,
      });
    }

    // B. Batched Vertical Projecting Signboard anchored cleanly at facade `z = 0`
    if (rand() < (lot.isPlaza ? 0.50 : 0.74)) {
      const signMatIdx = signIndexCounter % SIGN_SPECS.length;
      signIndexCounter++;

      const isBalconyFront = lot.archetype === 'vintage_tile_arcade';
      const alongX = (rand() < 0.5 ? -1 : 1) * 3.85;
      const baseY = isBalconyFront ? 6.65 : 5.45;
      const signY = baseY + rand() * 0.75;
      const outDist = isBalconyFront ? 1.42 : 1.18;

      const wallAnchor = lotLocalToWorld(lot, alongX, signY, 0.0);
      const hardwareEntry: TransformEntry = {
        pos: wallAnchor,
        rotY: lot.faceYaw,
        sx: 1,
        sy: 1,
        sz: 1,
      };
      if (isBalconyFront) {
        signHardwareBalcony.push(hardwareEntry);
      } else {
        signHardwareStd.push(hardwareEntry);
      }

      // Sign lightbox sits cleanly at local z = outDist from the wall anchor
      const signCenter = lotLocalToWorld(lot, alongX, signY, outDist / lot.sz);
      signBuckets[signMatIdx].push({
        pos: signCenter,
        rotY: lot.faceYaw,
        sx: 1,
        sy: 1,
        sz: 1,
      });
    }
  }

  // ===== 2. COLLECT STREETLAMPS, INSULATOR RACKS, CATENARY WIRES, LANTERNS, POLES & MIRRORS =====
  const lampPosts: TransformEntry[] = [];
  const lanterns: TransformEntry[] = [];
  const insulatorRacks: TransformEntry[] = [];
  const convexMirrors: TransformEntry[] = [];
  const ruralPoles: TransformEntry[] = [];
  const ruralPoleTransformers: TransformEntry[] = [];

  const cablePositions: number[] = [];
  const lanternCordPositions: number[] = [];

  let prevLeftRack: THREE.Vector3 | null = null;
  let prevRightRack: THREE.Vector3 | null = null;
  let prevRuralPoleLeft: THREE.Vector3 | null = null;
  let prevRuralPoleRight: THREE.Vector3 | null = null;
  let ruralPoleCount = 0;

  for (let i = 10; i < n - 8; i += buildingStepSamples) {
    const s = samples[i];
    const sector = s.oldStreetSector;
    const streetYaw = Math.atan2(s.tangent.x, s.tangent.z);

    if (sector === 'country_lane') {
      prevLeftRack = null;
      prevRightRack = null;

      if (i % (buildingStepSamples * 2) < buildingStepSamples) {
        ruralPoleCount++;
        for (const side of [-1, 1] as const) {
          if (side === 1 && rand() < 0.52) {
            prevRuralPoleRight = null;
            continue;
          }
          const polePos = s.position
            .clone()
            .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 1.85));
          const poleRotY = streetYaw;
          ruralPoles.push({ pos: polePos, rotY: poleRotY, sx: 1, sy: 1, sz: 1 });

          // Mount a cylindrical Taipower pole transformer drum on every 3rd pole
          if (ruralPoleCount % 3 === 0 && side === -1) {
            ruralPoleTransformers.push({
              pos: polePos.clone(),
              rotY: poleRotY,
              sx: 1,
              sy: 1,
              sz: 1,
            });
          }

          // String 3 parallel catenary rural power lines along consecutive poles
          const prevPole = side === -1 ? prevRuralPoleLeft : prevRuralPoleRight;
          if (prevPole && prevPole.distanceTo(polePos) < 42) {
            for (const xOff of [-0.72, 0, 0.72]) {
              const pA = prevPole.clone().addScaledVector(s.right, xOff);
              pA.y += 8.25;
              const pB = polePos.clone().addScaledVector(s.right, xOff);
              pB.y += 8.25;
              pushCatenarySegments(cablePositions, pA, pB, 0.65, 6);
            }
          }
          if (side === -1) prevRuralPoleLeft = polePos.clone();
          else prevRuralPoleRight = polePos.clone();
        }
      }
      continue;
    }

    // Back inside Old Street town corridor
    prevRuralPoleLeft = null;
    prevRuralPoleRight = null;
    const isPlaza = sector === 'temple_plaza';

    // Roadside convex orange mirrors (橘色凸面反光鏡) at sharper curves / alley entries
    if (Math.abs(s.curvature) > 0.0085 && i % (buildingStepSamples * 3) < buildingStepSamples) {
      const mirrorSide = s.curvature > 0 ? -1 : 1;
      const mPos = s.position
        .clone()
        .addScaledVector(s.right, mirrorSide * (ROAD_HALF_WIDTH + 2.55));
      mPos.y = s.position.y + 0.16;
      const faceYaw = streetYaw + (mirrorSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      convexMirrors.push({
        pos: mPos,
        rotY: faceYaw + (mirrorSide > 0 ? -0.35 : 0.35),
        sx: 1,
        sy: 1,
        sz: 1,
      });
    }

    if (i % (buildingStepSamples * 2) < buildingStepSamples) {
      const leftReserved = isReservedByLandmark(s.t, track.totalLength, -1, true);
      const rightReserved = isReservedByLandmark(s.t, track.totalLength, 1, true);
      if (leftReserved || rightReserved) {
        prevLeftRack = null;
        prevRightRack = null;
        continue;
      }

      // Ornate Cast-Iron Heritage Streetlamp alternating sides
      const lampSide = Math.floor(i / buildingStepSamples) % 2 === 0 ? 1 : -1;
      const lpPos = s.position
        .clone()
        .addScaledVector(s.right, lampSide * (ROAD_HALF_WIDTH + 2.52));
      lpPos.y = s.position.y + 0.16;
      lampPosts.push({
        pos: lpPos,
        rotY: streetYaw + (lampSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
        sx: 1,
        sy: 1,
        sz: 1,
      });

      // Wall-mounted Ceramic Insulator Racks on both sides (`z = 0` at `ROAD_HALF_WIDTH + 3.25`)
      const rackOffset = ROAD_HALF_WIDTH + 3.20;
      const leftRack = s.position
        .clone()
        .addScaledVector(s.right, -rackOffset);
      leftRack.y = s.position.y + 7.55;
      const rightRack = s.position
        .clone()
        .addScaledVector(s.right, rackOffset);
      rightRack.y = s.position.y + 7.55;

      insulatorRacks.push(
        { pos: leftRack.clone(), rotY: streetYaw - Math.PI * 0.5, sx: 1, sy: 1, sz: 1 },
        { pos: rightRack.clone(), rotY: streetYaw + Math.PI * 0.5, sx: 1, sy: 1, sz: 1 }
      );

      // Multi-strand parabolic catenary cables crossing the street (3 staggered strands!)
      const strandHeights = [-0.26, 0.0, 0.26];
      const strandSags = [0.68, 0.56, 0.78];
      for (let st = 0; st < 3; st++) {
        const a = leftRack.clone();
        const b = rightRack.clone();
        a.y += strandHeights[st];
        b.y += strandHeights[st];
        pushCatenarySegments(cablePositions, a, b, strandSags[st], 10);
      }

      // Longitudinal multi-strand trunk cables running ALONG both facades between consecutive racks
      if (prevLeftRack && prevLeftRack.distanceTo(leftRack) < 34) {
        for (const dy of [-0.22, 0.04, 0.24]) {
          const a = prevLeftRack.clone();
          const b = leftRack.clone();
          a.y += dy;
          b.y += dy;
          pushCatenarySegments(cablePositions, a, b, 0.34, 6);
        }
      }
      if (prevRightRack && prevRightRack.distanceTo(rightRack) < 34) {
        for (const dy of [-0.22, 0.04, 0.24]) {
          const a = prevRightRack.clone();
          const b = rightRack.clone();
          a.y += dy;
          b.y += dy;
          pushCatenarySegments(cablePositions, a, b, 0.34, 6);
        }
      }
      prevLeftRack = leftRack.clone();
      prevRightRack = rightRack.clone();

      // Sculpted Festive Red Lantern Strings with catenary wire + drop cords!
      if (isPlaza || i % (buildingStepSamples * 4) < buildingStepSamples) {
        const lStart = leftRack.clone();
        const lEnd = rightRack.clone();
        lStart.y = s.position.y + 7.15;
        lEnd.y = s.position.y + 7.15;
        const lanternSag = 0.92;
        pushCatenarySegments(lanternCordPositions, lStart, lEnd, lanternSag, 12);

        const lanternCount = 7;
        for (let li = 0; li < lanternCount; li++) {
          const frac = (li + 0.5) / lanternCount;
          const wirePt = new THREE.Vector3().lerpVectors(lStart, lEnd, frac);
          wirePt.y -= 4 * frac * (1 - frac) * lanternSag;

          const dropLen = 0.22;
          const lanternCenter = wirePt.clone();
          lanternCenter.y -= dropLen + 0.32;

          // Vertical thin hanging cord from catenary wire to top lantern cap
          lanternCordPositions.push(
            wirePt.x, wirePt.y, wirePt.z,
            wirePt.x, wirePt.y - dropLen, wirePt.z
          );

          lanterns.push({
            pos: lanternCenter,
            rotY: streetYaw + (li % 2 === 0 ? 0 : Math.PI * 0.5),
            sx: 1,
            sy: 1,
            sz: 1,
          });
        }
      }
    }
  }

  // ===== 3. BUILD INSTANCED MESHES =====
  const placeEntries = (mesh: THREE.InstancedMesh, entries: TransformEntry[]) => {
    for (let k = 0; k < entries.length; k++) {
      const e = entries[k];
      dummy.position.copy(e.pos);
      dummy.rotation.set(0, e.rotY, 0);
      dummy.scale.set(e.sx, e.sy, e.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  // --- A. Batched Vertical Signboards + Rusted Steel Trusses & Top Gooseneck Spotlights ---
  const signGeo = new THREE.BoxGeometry(0.18, 2.95, 0.92);
  for (let i = 0; i < SIGN_SPECS.length; i++) {
    const entries = signBuckets[i];
    if (entries.length === 0) continue;
    const faceMat = signboardMaterials[i];
    const mesh = new THREE.InstancedMesh(
      signGeo,
      [faceMat, faceMat, signSideMat, signSideMat, signSideMat, signSideMat],
      entries.length
    );
    mesh.castShadow = true;
    placeEntries(mesh, entries);
    group.add(mesh);
  }

  const buildSignTrussVariant = (entries: TransformEntry[], outDist: number) => {
    if (entries.length === 0) return;
    const zInner = outDist - 0.48;
    const zOuter = outDist + 0.48;

    // 1. Rusted steel wall plates, horizontal arms, & 45° diagonal brace struts (生鏽斜撐鐵架)
    const rustedParts: THREE.BufferGeometry[] = [
      // Heavy bolted wall-anchor plates flush at z = 0
      makeBox(-0.14, 0.14, 1.32, 2.04, -0.02, 0.05),
      makeBox(-0.14, 0.14, -2.02, -1.32, -0.02, 0.05),
      // Upper & lower horizontal cantilever steel beams
      makeBox(-0.045, 0.045, 1.47, 1.54, 0.03, zOuter + 0.04),
      makeBox(-0.045, 0.045, -1.54, -1.47, 0.03, zOuter + 0.04),
      // Mid horizontal tie rod
      makeBox(-0.03, 0.03, -0.03, 0.03, 0.03, zInner + 0.02),
      // Upper & lower 45° diagonal steel support struts (斜撐)
      makeTube(0, 1.94, 0.04, 0, 1.50, outDist + 0.16, 0.026, 6),
      makeTube(0, -1.92, 0.04, 0, -1.50, outDist + 0.16, 0.026, 6),
      // Outer & inner vertical clamping channels around sign frame
      makeBox(-0.11, 0.11, -1.51, 1.51, zInner - 0.03, zInner + 0.03),
      makeBox(-0.11, 0.11, -1.51, 1.51, zOuter - 0.03, zOuter + 0.03),
    ];
    const trussGeo = mergeGeometries(rustedParts);

    // 2. Top twin gooseneck spotlight arms & lamp hoods illuminating both faces
    const lampMetalParts: THREE.BufferGeometry[] = [];
    const bulbParts: THREE.BufferGeometry[] = [];
    for (const sideSign of [-1, 1]) {
      lampMetalParts.push(
        makeTube(0, 1.54, outDist, sideSign * 0.24, 1.82, outDist, 0.016, 5),
        makeTube(sideSign * 0.24, 1.82, outDist, sideSign * 0.42, 1.72, outDist, 0.016, 5)
      );
      const hood = new THREE.ConeGeometry(0.10, 0.14, 8);
      hood.rotateZ(sideSign * 0.32);
      hood.translate(sideSign * 0.42, 1.66, outDist);
      lampMetalParts.push(hood);

      const bulb = new THREE.SphereGeometry(0.048, 6, 6);
      bulb.translate(sideSign * 0.40, 1.60, outDist);
      bulbParts.push(bulb);
    }
    const lampMetalGeo = mergeGeometries(lampMetalParts);
    const bulbGeo = mergeGeometries(bulbParts);

    const trussMesh = new THREE.InstancedMesh(trussGeo, rustedSteelMat, entries.length);
    const lampMesh = new THREE.InstancedMesh(lampMetalGeo, darkIronMat, entries.length);
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, signSpotlightBulbMat, entries.length);
    placeEntries(trussMesh, entries);
    placeEntries(lampMesh, entries);
    placeEntries(bulbMesh, entries);
    group.add(trussMesh, lampMesh, bulbMesh);
  };
  buildSignTrussVariant(signHardwareStd, 1.18);
  buildSignTrussVariant(signHardwareBalcony, 1.42);

  // --- B. Detailed AC Outdoor Units (L-Bracket Steel Frame + Refrigerant Pipes + PVC Drain Hose) ---
  if (acUnitEntries.length > 0) {
    // 1. Textured AC unit body sitting at z = [0.06, 0.44]
    const acBoxGeo = new THREE.BoxGeometry(0.88, 0.62, 0.38);
    acBoxGeo.translate(0, 0, 0.25);
    const acFrontMat = new THREE.MeshStandardMaterial({
      map: createDetailedAcTexture(),
      roughness: 0.58,
      metalness: 0.15,
    });
    const acSideMat = new THREE.MeshStandardMaterial({
      color: 0xd9dcd4,
      roughness: 0.65,
      metalness: 0.18,
    });
    const acMesh = new THREE.InstancedMesh(
      acBoxGeo,
      [acSideMat, acSideMat, acSideMat, acSideMat, acFrontMat, acSideMat],
      acUnitEntries.length
    );
    acMesh.castShadow = true;

    // 2. Twin L-shaped galvanized steel wall brackets + 45° triangular support struts
    const bracketParts: THREE.BufferGeometry[] = [];
    for (const bx of [-0.34, 0.34]) {
      bracketParts.push(
        makeBox(bx - 0.025, bx + 0.025, -0.74, -0.28, 0.0, 0.045), // wall vertical rail
        makeBox(bx - 0.025, bx + 0.025, -0.35, -0.31, 0.02, 0.46), // horizontal shelf arm
        makeTube(bx, -0.70, 0.03, bx, -0.33, 0.42, 0.02, 5) // diagonal strut
      );
    }
    const bracketGeo = mergeGeometries(bracketParts);
    const bracketMesh = new THREE.InstancedMesh(bracketGeo, rustedSteelMat, acUnitEntries.length);

    // 3. White-wrapped refrigerant pipe bundle curving into wall + vertical PVC condensate drain tube
    const pipeParts: THREE.BufferGeometry[] = [
      makeTube(0.43, -0.10, 0.24, 0.58, -0.14, 0.20, 0.038, 6),
      makeTube(0.58, -0.14, 0.20, 0.58, -0.22, 0.03, 0.038, 6),
      // Vertical slim drain tube running down facade
      makeTube(0.55, -0.22, 0.04, 0.55, -1.65, 0.04, 0.018, 5),
      // Top drip tray spout under unit
      makeTube(0.20, -0.32, 0.20, 0.55, -0.44, 0.05, 0.015, 5),
    ];
    const pipeGeo = mergeGeometries(pipeParts);
    const pipeMesh = new THREE.InstancedMesh(pipeGeo, pvcWhiteMat, acUnitEntries.length);

    placeEntries(acMesh, acUnitEntries);
    placeEntries(bracketMesh, acUnitEntries);
    placeEntries(pipeMesh, acUnitEntries);
    group.add(acMesh, bracketMesh, pipeMesh);
  }

  // --- C. Wall-Mounted Ceramic Insulator Racks (建築牆面礙子架) ---
  if (insulatorRacks.length > 0) {
    const rackSteel = mergeGeometries([
      makeBox(-0.04, 0.04, -0.42, 0.42, -0.02, 0.05),
      makeBox(-0.03, 0.03, -0.28, -0.24, 0.04, 0.24),
      makeBox(-0.03, 0.03, -0.02, 0.02, 0.04, 0.24),
      makeBox(-0.03, 0.03, 0.24, 0.28, 0.04, 0.24),
    ]);
    const spoolParts: THREE.BufferGeometry[] = [];
    for (const dy of [-0.26, 0.0, 0.26]) {
      const spool = new THREE.CylinderGeometry(0.055, 0.055, 0.11, 8);
      spool.translate(0, dy, 0.22);
      spoolParts.push(spool);
    }
    const spoolsGeo = mergeGeometries(spoolParts);

    const rackMesh = new THREE.InstancedMesh(rackSteel, galvanizedSteelMat, insulatorRacks.length);
    const spoolMesh = new THREE.InstancedMesh(spoolsGeo, porcelainMat, insulatorRacks.length);
    placeEntries(rackMesh, insulatorRacks);
    placeEntries(spoolMesh, insulatorRacks);
    group.add(rackMesh, spoolMesh);
  }

  // --- D. Sculpted Festive Red Lanterns (Ribbed Calligraphy Body + 3D Gold Caps + Crimson Tassels) ---
  if (lanterns.length > 0) {
    const bodyGeo = new THREE.SphereGeometry(0.28, 16, 12);
    bodyGeo.scale(0.92, 1.16, 0.92);

    // 3D Gold-trimmed top & bottom collar rings + hanging eyelet + tassel knot bead
    const goldParts: THREE.BufferGeometry[] = [];
    const topRing = new THREE.CylinderGeometry(0.14, 0.17, 0.055, 12);
    topRing.translate(0, 0.31, 0);
    const botRing = new THREE.CylinderGeometry(0.16, 0.13, 0.055, 12);
    botRing.translate(0, -0.31, 0);
    const topLoop = new THREE.CylinderGeometry(0.025, 0.025, 0.08, 6);
    topLoop.translate(0, 0.36, 0);
    const knotBead = new THREE.SphereGeometry(0.045, 8, 6);
    knotBead.translate(0, -0.37, 0);
    goldParts.push(topRing, botRing, topLoop, knotBead);
    const goldGeo = mergeGeometries(goldParts);

    // Flowing crimson silk tassel hanging beneath each lantern (底部長流蘇)
    const tasselCone = new THREE.ConeGeometry(0.055, 0.34, 8);
    tasselCone.translate(0, -0.55, 0);

    const bodyMesh = new THREE.InstancedMesh(bodyGeo, lanternBodyMat, lanterns.length);
    const goldMesh = new THREE.InstancedMesh(goldGeo, goldTrimMat, lanterns.length);
    const tasselMesh = new THREE.InstancedMesh(tasselCone, crimsonTasselMat, lanterns.length);
    placeEntries(bodyMesh, lanterns);
    placeEntries(goldMesh, lanterns);
    placeEntries(tasselMesh, lanterns);
    group.add(bodyMesh, goldMesh, tasselMesh);
  }

  // --- E. Ornate Cast-Iron Heritage Old-Street Streetlamps (懷舊鑄鐵老街路燈) ---
  if (lampPosts.length > 0) {
    const ironParts: THREE.BufferGeometry[] = [];

    // 1. Stepped fluted cast-iron octagonal pedestal base + collar rings
    const baseFoot = new THREE.CylinderGeometry(0.19, 0.24, 0.28, 8);
    baseFoot.translate(0, 0.14, 0);
    const baseMid = new THREE.CylinderGeometry(0.13, 0.18, 0.72, 8);
    baseMid.translate(0, 0.64, 0);
    const baseCollar = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8);
    baseCollar.translate(0, 1.02, 0);
    const shaft = new THREE.CylinderGeometry(0.058, 0.095, 4.35, 8);
    shaft.translate(0, 3.22, 0);
    const midRing = new THREE.CylinderGeometry(0.095, 0.095, 0.08, 8);
    midRing.translate(0, 3.15, 0);
    const topCap = new THREE.CylinderGeometry(0.09, 0.07, 0.12, 8);
    topCap.translate(0, 5.42, 0);
    const finialTip = new THREE.ConeGeometry(0.055, 0.28, 6);
    finialTip.translate(0, 5.62, 0);
    ironParts.push(baseFoot, baseMid, baseCollar, shaft, midRing, topCap, finialTip);

    // 2. Graceful curved S-scroll cantilevered bracket arm (local +Z extends toward road)
    const armPts: [number, number][] = [
      [0.0, 5.18],
      [0.32, 5.38],
      [0.72, 5.48],
      [1.08, 5.44],
      [1.32, 5.30],
    ];
    for (let k = 0; k < armPts.length - 1; k++) {
      ironParts.push(
        makeTube(0, armPts[k][1], armPts[k][0], 0, armPts[k + 1][1], armPts[k + 1][0], 0.032, 6)
      );
    }
    // Lower ornamental curved scroll brace underneath arm
    const bracePts: [number, number][] = [
      [0.0, 4.42],
      [0.24, 4.66],
      [0.54, 4.98],
      [0.86, 5.26],
      [1.12, 5.40],
    ];
    for (let k = 0; k < bracePts.length - 1; k++) {
      ironParts.push(
        makeTube(0, bracePts[k][1], bracePts[k][0], 0, bracePts[k + 1][1], bracePts[k + 1][0], 0.022, 5)
      );
    }
    // Decorative wrought-iron scroll ring tucked inside the bracket triangle
    const scrollRing = new THREE.TorusGeometry(0.14, 0.018, 6, 12);
    scrollRing.rotateY(Math.PI / 2);
    scrollRing.translate(0, 5.08, 0.34);
    ironParts.push(scrollRing);

    // 3. Hexagonal Vintage Lantern Hood, 6 Corner Cage Ribs & Bottom Finial
    const lx = 0;
    const lz = 1.32;
    const hoodTop = new THREE.ConeGeometry(0.28, 0.22, 6);
    hoodTop.translate(lx, 5.22, lz);
    const hoodRim = new THREE.CylinderGeometry(0.28, 0.26, 0.04, 6);
    hoodRim.translate(lx, 5.10, lz);
    const botCup = new THREE.CylinderGeometry(0.16, 0.11, 0.08, 6);
    botCup.translate(lx, 4.66, lz);
    const botFinial = new THREE.ConeGeometry(0.05, 0.14, 6);
    botFinial.rotateX(Math.PI);
    botFinial.translate(lx, 4.55, lz);
    ironParts.push(hoodTop, hoodRim, botCup, botFinial);

    for (let c = 0; c < 6; c++) {
      const ang = (c * Math.PI) / 3;
      ironParts.push(
        makeTube(
          lx + Math.cos(ang) * 0.23,
          5.08,
          lz + Math.sin(ang) * 0.23,
          lx + Math.cos(ang) * 0.15,
          4.70,
          lz + Math.sin(ang) * 0.15,
          0.012,
          4
        )
      );
    }

    const lampIronGeo = mergeGeometries(ironParts);
    const glassGeo = new THREE.CylinderGeometry(0.21, 0.14, 0.38, 6);
    glassGeo.translate(lx, 4.89, lz);

    const ironMesh = new THREE.InstancedMesh(lampIronGeo, darkIronMat, lampPosts.length);
    const glassMesh = new THREE.InstancedMesh(glassGeo, streetLampGlassMat, lampPosts.length);
    ironMesh.castShadow = true;
    placeEntries(ironMesh, lampPosts);
    placeEntries(glassMesh, lampPosts);
    group.add(ironMesh, glassMesh);
  }

  // --- F. Upgraded Rural Concrete Utility Poles (Cross-arms, Braces, Porcelain Insulators & Transformers) ---
  if (ruralPoles.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 9.0, 8);
    poleGeo.translate(0, 4.5, 0);

    // Twin horizontal galvanized steel cross-arms + 4 angled cross-arm steel V-braces
    const armParts: THREE.BufferGeometry[] = [
      makeBox(-1.05, 1.05, 8.15, 8.27, -0.06, 0.06),
      makeBox(-0.85, 0.85, 7.25, 7.36, -0.05, 0.05),
      makeTube(0, 7.55, 0, -0.68, 8.16, 0, 0.022, 5),
      makeTube(0, 7.55, 0, 0.68, 8.16, 0, 0.022, 5),
      makeTube(0, 6.72, 0, -0.56, 7.26, 0, 0.02, 5),
      makeTube(0, 6.72, 0, 0.56, 7.26, 0, 0.02, 5),
    ];
    const armsGeo = mergeGeometries(armParts);

    // 6 white porcelain pin insulators perched on top of the cross-arms
    const insParts: THREE.BufferGeometry[] = [];
    for (const ix of [-0.88, -0.44, 0.44, 0.88]) {
      const ins = new THREE.CylinderGeometry(0.05, 0.065, 0.16, 8);
      ins.translate(ix, 8.35, 0);
      insParts.push(ins);
    }
    for (const ix of [-0.68, 0.68]) {
      const ins = new THREE.CylinderGeometry(0.045, 0.058, 0.14, 8);
      ins.translate(ix, 7.42, 0);
      insParts.push(ins);
    }
    const insGeo = mergeGeometries(insParts);

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ea3a6, roughness: 0.9 });
    const poleMesh = new THREE.InstancedMesh(poleGeo, concreteMat, ruralPoles.length);
    const armMesh = new THREE.InstancedMesh(armsGeo, galvanizedSteelMat, ruralPoles.length);
    const insMesh = new THREE.InstancedMesh(insGeo, porcelainMat, ruralPoles.length);
    poleMesh.castShadow = true;
    placeEntries(poleMesh, ruralPoles);
    placeEntries(armMesh, ruralPoles);
    placeEntries(insMesh, ruralPoles);
    group.add(poleMesh, armMesh, insMesh);

    // Cylindrical pole-mounted Taipower transformer drums (桿上圓筒變壓器)
    if (ruralPoleTransformers.length > 0) {
      const drum = new THREE.CylinderGeometry(0.28, 0.28, 0.95, 10);
      drum.translate(0.36, 6.15, 0);
      const bushL = new THREE.CylinderGeometry(0.035, 0.045, 0.24, 6);
      bushL.translate(0.28, 6.72, -0.08);
      const bushR = new THREE.CylinderGeometry(0.035, 0.045, 0.24, 6);
      bushR.translate(0.44, 6.72, 0.08);
      const transGeo = mergeGeometries([drum, bushL, bushR]);
      const transMat = new THREE.MeshStandardMaterial({ color: 0x6f797d, roughness: 0.55, metalness: 0.45 });
      const transMesh = new THREE.InstancedMesh(transGeo, transMat, ruralPoleTransformers.length);
      placeEntries(transMesh, ruralPoleTransformers);
      group.add(transMesh);
    }
  }

  // --- G. Iconic Taiwanese Roadside Convex Orange Safety Mirrors (橘色凸面反光鏡) ---
  if (convexMirrors.length > 0) {
    const pole = new THREE.CylinderGeometry(0.042, 0.048, 2.75, 8);
    pole.translate(0, 1.375, 0);
    const bracket = makeBox(-0.04, 0.04, 2.52, 2.60, 0.0, 0.16);
    const poleGeo = mergeGeometries([pole, bracket]);

    // Bright Taiwanese orange hood shell + sun visor
    const hoodBack = new THREE.CylinderGeometry(0.40, 0.36, 0.12, 16);
    hoodBack.rotateX(Math.PI / 2);
    hoodBack.translate(0, 2.58, 0.16);
    const visor = new THREE.CylinderGeometry(0.41, 0.41, 0.18, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
    visor.rotateX(Math.PI / 2);
    visor.translate(0, 2.58, 0.24);
    const orangeGeo = mergeGeometries([hoodBack, visor]);

    // Shiny convex mirror disc
    const mirrorDisc = new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.34);
    mirrorDisc.rotateX(Math.PI / 2);
    mirrorDisc.scale(1, 1, 0.35);
    mirrorDisc.translate(0, 2.58, 0.18);

    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf26419, roughness: 0.42 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xeaf2f7, roughness: 0.06, metalness: 0.94 });

    const pMesh = new THREE.InstancedMesh(poleGeo, galvanizedSteelMat, convexMirrors.length);
    const oMesh = new THREE.InstancedMesh(orangeGeo, orangeMat, convexMirrors.length);
    const mMesh = new THREE.InstancedMesh(mirrorDisc, mirrorMat, convexMirrors.length);
    pMesh.castShadow = true;
    placeEntries(pMesh, convexMirrors);
    placeEntries(oMesh, convexMirrors);
    placeEntries(mMesh, convexMirrors);
    group.add(pMesh, oMesh, mMesh);
  }

  // --- H. Smooth Parabolic Catenary Overhead Utility Cables & Lantern Suspension Cords ---
  if (cablePositions.length > 0) {
    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePositions, 3));
    const cableMat = new THREE.LineBasicMaterial({
      color: 0x1e2226,
      transparent: true,
      opacity: 0.78,
    });
    group.add(new THREE.LineSegments(cableGeo, cableMat));
  }

  if (lanternCordPositions.length > 0) {
    const cordGeo = new THREE.BufferGeometry();
    cordGeo.setAttribute('position', new THREE.Float32BufferAttribute(lanternCordPositions, 3));
    const cordMat = new THREE.LineBasicMaterial({
      color: 0x2c201c,
      transparent: true,
      opacity: 0.82,
    });
    group.add(new THREE.LineSegments(cordGeo, cordMat));
  }

  function setLightMode(isDusk: boolean): void {
    const signGlow = isDusk ? 1.08 : 0.09;
    for (let i = 0; i < signboardMaterials.length; i++) {
      signboardMaterials[i].emissiveIntensity = signGlow;
    }
    lanternBodyMat.emissiveIntensity = isDusk ? 1.45 : 0.22;
    streetLampGlassMat.emissiveIntensity = isDusk ? 2.2 : 0.20;
    signSpotlightBulbMat.emissiveIntensity = isDusk ? 2.1 : 0.15;
  }

  return { group, setLightMode };
}
