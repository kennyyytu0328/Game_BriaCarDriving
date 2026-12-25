import * as THREE from 'three';
import { mulberry32 } from './types';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  return tex;
}

/**
 * High-res 512x512 weathered Taiwanese red-brick masonry (紅磚牆)
 * with deep mortar joints, natural kiln color variance, subtle moss/rain streaks,
 * plus matched bump & roughness maps for crisp sunlight relief.
 */
export function createRedBrickPbr(): PbrTextureSet {
  const size = 512;
  const rand = mulberry32(4101);

  const colorC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = bumpC.width = roughC.width = size;
  colorC.height = bumpC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  // Recessed lime-sand mortar bed
  cCtx.fillStyle = '#978b7e';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#f2f2f2';
  rCtx.fillRect(0, 0, size, size);

  const rows = 24;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 2.6;

  for (let r = 0; r < rows; r++) {
    const stagger = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + stagger;
      const by = r * rowH;

      // Rich Taiwanese fired-clay brick palette (terracotta, burnt sienna, occasional kiln-dark brick)
      const isDark = rand() < 0.14;
      const v = (rand() - 0.5) * 28;
      const red = Math.round((isDark ? 124 : 158) + v);
      const grn = Math.round((isDark ? 56 : 72) + v * 0.48);
      const blu = Math.round((isDark ? 42 : 52) + v * 0.36);

      cCtx.fillStyle = `rgb(${red},${grn},${blu})`;
      cCtx.fillRect(bx + mortar, by + mortar, colW - mortar * 2, rowH - mortar * 2);

      // Subtle top highlight / bottom shadow inside each brick
      cCtx.fillStyle = 'rgba(255,220,195,0.10)';
      cCtx.fillRect(bx + mortar, by + mortar, colW - mortar * 2, 2);
      cCtx.fillStyle = 'rgba(35,15,10,0.16)';
      cCtx.fillRect(bx + mortar, by + rowH - mortar - 2, colW - mortar * 2, 2);

      // Raised brick face in bump map
      const bVal = 190 + Math.floor(rand() * 52);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(bx + mortar, by + mortar, colW - mortar * 2, rowH - mortar * 2);

      const rVal = 195 + Math.floor(rand() * 42);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(bx + mortar, by + mortar, colW - mortar * 2, rowH - mortar * 2);
    }
  }

  // Fine weathered stone speckle & subtle vertical rain weathering
  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    cCtx.fillStyle = rand() < 0.5 ? 'rgba(42,26,18,0.12)' : 'rgba(230,210,185,0.08)';
    cCtx.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 18; i++) {
    const x = rand() * size;
    const w = 8 + rand() * 22;
    const grad = cCtx.createLinearGradient(x, 0, x, size);
    grad.addColorStop(0, 'rgba(38,34,28,0.15)');
    grad.addColorStop(0.5, 'rgba(38,34,28,0.05)');
    grad.addColorStop(1, 'rgba(38,34,28,0.14)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x, 0, w, size);
  }

  return {
    map: finalizeTexture(colorC, true),
    bumpMap: finalizeTexture(bumpC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * High-res 512x512 Taiwanese washed-terrazzo pebble wall (洗石子牆面)
 * with tactile stone-aggregate bump and subtle panel expansion joints.
 */
export function createTerrazzoPbr(): PbrTextureSet {
  const size = 512;
  const rand = mulberry32(4202);

  const colorC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = bumpC.width = roughC.width = size;
  colorC.height = bumpC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  cCtx.fillStyle = '#b9b4aa';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal stone-panel joints (分割線)
  for (let y = 0; y < size; y += 128) {
    cCtx.fillStyle = 'rgba(72,68,62,0.28)';
    cCtx.fillRect(0, y, size, 3);
    bCtx.fillStyle = '#323232';
    bCtx.fillRect(0, y, size, 3);
  }
  for (let x = 0; x < size; x += 256) {
    cCtx.fillStyle = 'rgba(72,68,62,0.18)';
    cCtx.fillRect(x, 0, 2, size);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(x, 0, 2, size);
  }

  // Dense multi-tone washed pebble aggregate (宜蘭石/抿石子顆粒)
  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 2.1;
    const roll = rand();
    if (roll < 0.34) {
      cCtx.fillStyle = 'rgba(76,74,70,0.42)';
      bCtx.fillStyle = 'rgba(215,215,215,0.45)';
    } else if (roll < 0.7) {
      cCtx.fillStyle = 'rgba(232,228,218,0.42)';
      bCtx.fillStyle = 'rgba(235,235,235,0.5)';
    } else {
      cCtx.fillStyle = 'rgba(138,132,120,0.36)';
      bCtx.fillStyle = 'rgba(155,155,155,0.4)';
    }
    cCtx.fillRect(x, y, r, r);
    bCtx.fillRect(x, y, r, r);
  }

  // Subtle rain drip weathering streaks
  for (let i = 0; i < 16; i++) {
    const x = rand() * size;
    const w = 10 + rand() * 26;
    const grad = cCtx.createLinearGradient(x, 0, x, size);
    grad.addColorStop(0, 'rgba(65,62,55,0.12)');
    grad.addColorStop(0.6, 'rgba(65,62,55,0.03)');
    grad.addColorStop(1, 'rgba(65,62,55,0.11)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x, 0, w, size);
  }

  return {
    map: finalizeTexture(colorC, true),
    bumpMap: finalizeTexture(bumpC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * High-res 512x512 Taiwanese vintage glazed wall tiles (二丁掛 / 復古磁磚)
 * with crisp recessed grout grid, slight ceramic luster variation, and subtle grime.
 */
export function createVintageTilePbr(): PbrTextureSet {
  const size = 512;
  const rand = mulberry32(4303);

  const colorC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = bumpC.width = roughC.width = size;
  colorC.height = bumpC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  // Grout lines
  cCtx.fillStyle = '#7e898c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#363636';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#ededed';
  rCtx.fillRect(0, 0, size, size);

  // Classic Taiwanese vertical rectangular ceramic tiles (二丁掛)
  const rows = 24;
  const cols = 12;
  const tileW = size / cols;
  const tileH = size / rows;
  const gap = 2.2;

  for (let r = 0; r < rows; r++) {
    const stagger = (r % 2) * (tileW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const tx = c * tileW + stagger;
      const ty = r * tileH;
      const shade = Math.round((rand() - 0.5) * 16);
      cCtx.fillStyle = `rgb(${182 + shade},${202 + shade},${206 + shade})`;
      cCtx.fillRect(tx + gap, ty + gap, tileW - gap * 2, tileH - gap * 2);

      // Subtle ceramic bevel highlight
      cCtx.fillStyle = 'rgba(255,255,255,0.16)';
      cCtx.fillRect(tx + gap, ty + gap, tileW - gap * 2, 1.5);

      bCtx.fillStyle = '#e4e4e4';
      bCtx.fillRect(tx + gap, ty + gap, tileW - gap * 2, tileH - gap * 2);

      // Glazed tiles are noticeably shinier than mortar grout!
      const gloss = 105 + Math.floor(rand() * 25);
      rCtx.fillStyle = `rgb(${gloss},${gloss},${gloss})`;
      rCtx.fillRect(tx + gap, ty + gap, tileW - gap * 2, tileH - gap * 2);
    }
  }

  // Subtle aging stains
  for (let i = 0; i < 14; i++) {
    const x = rand() * size;
    const w = 12 + rand() * 32;
    cCtx.fillStyle = 'rgba(58,66,64,0.08)';
    cCtx.fillRect(x, 0, w, size);
  }

  return {
    map: finalizeTexture(colorC, true),
    bumpMap: finalizeTexture(bumpC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * High-res 512x512 aged Taiwanese cream plaster (老水泥粉光外牆)
 * with subtle hairline patina, rain marks, and plaster trowel roughness.
 */
export function createAgedPlasterPbr(): PbrTextureSet {
  const size = 512;
  const rand = mulberry32(4404);

  const colorC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = bumpC.width = roughC.width = size;
  colorC.height = bumpC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  cCtx.fillStyle = '#ddd5c4';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#8a8a8a';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
  rCtx.fillRect(0, 0, size, size);

  // Soft mottled aged plaster patches
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 18 + rand() * 54;
    const grad = cCtx.createRadialGradient(x, y, 2, x, y, rad);
    const dark = rand() < 0.55;
    grad.addColorStop(0, dark ? 'rgba(130,118,98,0.11)' : 'rgba(248,244,232,0.10)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Fine sand grain
  for (let i = 0; i < 8000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const b = 115 + Math.floor(rand() * 55);
    bCtx.fillStyle = `rgb(${b},${b},${b})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle horizontal concrete pour seams & weathered rain drips
  for (let y = 0; y < size; y += 170) {
    cCtx.fillStyle = 'rgba(115,104,88,0.18)';
    cCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = '#555555';
    bCtx.fillRect(0, y, size, 2);
  }
  for (let i = 0; i < 20; i++) {
    const x = rand() * size;
    const w = 6 + rand() * 18;
    const grad = cCtx.createLinearGradient(x, 0, x, size * 0.75);
    grad.addColorStop(0, 'rgba(85,78,66,0.18)');
    grad.addColorStop(1, 'rgba(85,78,66,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x, 0, w, size * 0.75);
  }

  return {
    map: finalizeTexture(colorC, true),
    bumpMap: finalizeTexture(bumpC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * High-res 512x512 Taiwanese corrugated metal sheet (波浪浪板鐵皮)
 * for rooftop sheds (頂樓加蓋) and sloped rain awnings (鐵皮雨遮).
 */
export function createCorrugatedMetalPbr(): PbrTextureSet {
  const size = 512;
  const rand = mulberry32(4505);

  const colorC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = bumpC.width = roughC.width = size;
  colorC.height = bumpC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  const ribPeriod = 16;
  for (let x = 0; x < size; x++) {
    const wave = Math.sin((x / ribPeriod) * Math.PI * 2);
    const colVal = Math.round(188 + wave * 34);
    const bumpVal = Math.round(128 + wave * 115);
    const roughVal = Math.round(145 - wave * 25);

    cCtx.fillStyle = `rgb(${colVal},${colVal + 4},${colVal + 2})`;
    cCtx.fillRect(x, 0, 1, size);

    bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
    bCtx.fillRect(x, 0, 1, size);

    rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rCtx.fillRect(x, 0, 1, size);
  }

  // Horizontal overlapping panel seams + faint rust streaks
  for (let y = 0; y < size; y += 170) {
    cCtx.fillStyle = 'rgba(48,44,40,0.34)';
    cCtx.fillRect(0, y, size, 3);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, y, size, 3);
  }
  for (let i = 0; i < 24; i++) {
    const rx = rand() * size;
    const ry = rand() * size;
    const rw = 4 + rand() * 14;
    const rh = 24 + rand() * 68;
    cCtx.fillStyle = 'rgba(128,74,46,0.16)';
    cCtx.fillRect(rx, ry, rw, rh);
    rCtx.fillStyle = 'rgba(235,235,235,0.45)';
    rCtx.fillRect(rx, ry, rw, rh);
  }

  return {
    map: finalizeTexture(colorC, true),
    bumpMap: finalizeTexture(bumpC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Traditional Taiwanese arcade terrazzo floor tile texture (騎樓磨石子地磚).
 */
export function createArcadeFloorTexture(): THREE.CanvasTexture {
  const size = 256;
  const rand = mulberry32(4606);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b6ada0';
  ctx.fillRect(0, 0, size, size);

  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const tint = Math.round((rand() - 0.5) * 14);
      ctx.fillStyle = `rgb(${182 + tint},${172 + tint},${158 + tint})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(85,78,70,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(65,60,55,0.14)' : 'rgba(245,240,230,0.18)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  return finalizeTexture(canvas, true);
}

/**
 * Traditional Taiwanese clay roof tile texture (紅瓦/黑瓦) with bump relief.
 */
export function createRoofTilePbr(): PbrTextureSet {
  const size = 256;
  const colorC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = bumpC.width = roughC.width = size;
  colorC.height = bumpC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  cCtx.fillStyle = '#6e3b2e';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 16) {
    const grad = cCtx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#4a251c');
    grad.addColorStop(0.38, '#8d4c3a');
    grad.addColorStop(0.7, '#6d392b');
    grad.addColorStop(1, '#3e1e17');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x, 0, 16, size);

    const bGrad = bCtx.createLinearGradient(x, 0, x + 16, 0);
    bGrad.addColorStop(0, '#383838');
    bGrad.addColorStop(0.5, '#eaeaea');
    bGrad.addColorStop(1, '#383838');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, 16, size);
  }
  for (let y = 0; y < size; y += 22) {
    cCtx.fillStyle = 'rgba(26,12,8,0.45)';
    cCtx.fillRect(0, y, size, 3);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, y, size, 3);
  }

  return {
    map: finalizeTexture(colorC, true),
    bumpMap: finalizeTexture(bumpC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Rich recessed 1F Taiwanese shopfront interior texture:
 * wooden/aluminum sliding glass doors, warm interior shelving silhouettes,
 * red blessing diamond ("春" / "福"), and overhead transom glass!
 */
export function createShopfrontOpenTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm illuminated Taiwanese shop interior backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#fff2d0');
  bg.addColorStop(0.28, '#f0ce92');
  bg.addColorStop(0.72, '#c89b62');
  bg.addColorStop(1, '#6f5236');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Interior wooden display shelves & merchandise silhouettes
  ctx.fillStyle = 'rgba(92,58,34,0.52)';
  ctx.fillRect(28, 72, 130, 128);
  ctx.fillRect(354, 72, 130, 128);
  ctx.fillStyle = 'rgba(255,235,192,0.58)';
  for (let sy = 88; sy <= 172; sy += 28) {
    ctx.fillRect(36, sy, 114, 14);
    ctx.fillRect(362, sy, 114, 14);
  }
  // Merchandise jars / boxes on shelves
  const jarColors = ['#c94836', '#e09d38', '#3c7a56', '#d8d0ba', '#3b5e8a'];
  for (let sy = 88; sy <= 172; sy += 28) {
    for (let sx = 42; sx < 142; sx += 18) {
      ctx.fillStyle = jarColors[(sx + sy) % jarColors.length];
      ctx.fillRect(sx, sy + 2, 11, 12);
      ctx.fillRect(sx + 326, sy + 2, 11, 12);
    }
  }

  // Interior service counter in center
  ctx.fillStyle = '#73482b';
  ctx.fillRect(172, 148, 168, 108);
  ctx.fillStyle = '#9c6640';
  ctx.fillRect(168, 142, 176, 12);

  // Subtle glass reflections
  ctx.fillStyle = 'rgba(215,240,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.lineTo(130, 0);
  ctx.lineTo(70, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Traditional dark-wood / bronze aluminum 4-panel storefront frame + top transom
  ctx.fillStyle = '#3a271c';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, 48, w, 10); // transom divider bar
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillRect(0, 0, 12, h);
  ctx.fillRect(w - 12, 0, 12, h);
  // Sliding door mullions
  ctx.fillRect(138, 0, 10, h);
  ctx.fillRect(251, 52, 10, h - 52);
  ctx.fillRect(364, 0, 10, h);
  // Lower solid wood/metal kickplates on side doors
  ctx.fillStyle = '#4e3526';
  ctx.fillRect(12, 198, 126, 46);
  ctx.fillRect(374, 198, 126, 46);

  // Iconic Taiwanese red diamond blessing sticker ("春" / "福") on glass door
  ctx.save();
  ctx.translate(196, 110);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#c82620';
  ctx.fillRect(-14, -14, 28, 28);
  ctx.strokeStyle = '#f2c968';
  ctx.lineWidth = 2;
  ctx.strokeRect(-11, -11, 22, 22);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Detailed rolled metal storefront shutter texture (台式鐵捲門)
 * with corrugated slats, central vertical guide seam, lock box, and bottom pull bar.
 */
export function createShutterDetailedTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#afb6b0';
  ctx.fillRect(0, 0, w, h);

  // Horizontal interlocking metal slats
  for (let y = 0; y < h; y += 7) {
    ctx.fillStyle = 'rgba(248,250,246,0.28)';
    ctx.fillRect(0, y, w, 2);
    ctx.fillStyle = 'rgba(54,60,58,0.34)';
    ctx.fillRect(0, y + 4, w, 2);
  }

  // Side vertical guide rails & center mullion
  ctx.fillStyle = '#6f7774';
  ctx.fillRect(0, 0, 12, h);
  ctx.fillRect(w - 12, 0, 12, h);
  ctx.fillRect(w * 0.5 - 4, 0, 8, h);

  // Top shutter housing box & bottom weighted bar
  ctx.fillStyle = '#7e8682';
  ctx.fillRect(0, 0, w, 22);
  ctx.fillStyle = '#5a625f';
  ctx.fillRect(0, h - 14, w, 14);

  // Small shutter key-switch box & bottom handle
  ctx.fillStyle = '#3b4240';
  ctx.fillRect(w * 0.5 - 24, h - 38, 16, 10);
  ctx.fillRect(w * 0.5 + 12, h - 38, 16, 10);

  // Subtle lower street splash weathering
  const splash = ctx.createLinearGradient(0, h - 55, 0, h);
  splash.addColorStop(0, 'rgba(60,56,48,0)');
  splash.addColorStop(1, 'rgba(60,56,48,0.28)');
  ctx.fillStyle = splash;
  ctx.fillRect(0, h - 55, w, 55);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
