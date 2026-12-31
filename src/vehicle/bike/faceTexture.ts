import * as THREE from 'three';
import { FACE_HALF_SPAN, featureDepth } from './faceRelief';
import { type Ctx, hash, KIT, makeCanvas, toTexture } from './riderKit';

const SIZE = 1024;
const MAP_SIZE = 512;
/** Texture coverage in whole millimetres. */
const SPAN_MM = Math.round(FACE_HALF_SPAN * 2000);

/** Moves the canvas origin to the head centre; one unit is one millimetre, y down. */
function useFaceUnits(ctx: Ctx, size = SIZE): void {
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / SPAN_MM, size / SPAN_MM);
}

/** Darkens creases and lifts ridges by comparing each point of the relief with its surroundings. */
function paintCavities(ctx: Ctx): void {
  const n = SPAN_MM;
  const depth = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    const headY = n / 2 - y - 0.5;
    for (let x = 0; x < n; x++) {
      // Canvas +x corresponds to viewer's right = rider's left (-headX)
      const headX = -(x - n / 2 + 0.5);
      depth[y * n + x] = featureDepth(headX, headY);
    }
  }
  const at = (x: number, y: number) =>
    depth[THREE.MathUtils.clamp(y, 0, n - 1) * n + THREE.MathUtils.clamp(x, 0, n - 1)];
  const { canvas, ctx: small } = makeCanvas(n, n);
  const image = small.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let around = 0;
      for (const r of [4, 10]) {
        const k = Math.round(r * 0.7);
        around += at(x - r, y) + at(x + r, y) + at(x, y - r) + at(x, y + r);
        around += at(x - k, y - k) + at(x + k, y - k) + at(x - k, y + k) + at(x + k, y + k);
      }
      const relief = depth[y * n + x] - around / 16;
      const i = (y * n + x) * 4;
      const [r, g, b] = relief < 0 ? [102, 44, 28] : [255, 220, 188];
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] =
        255 * (relief < 0 ? Math.min(0.38, -relief * 0.10) : Math.min(0.24, relief * 0.06));
    }
  }
  small.putImageData(image, 0, 0);
  ctx.drawImage(canvas, -n / 2, -n / 2, n, n);
}

/** Light beard growth, 0..1: jaw, chin and upper lip, clear of the mouth. */
function stubbleAt(x: number, y: number): number {
  const { smoothstep } = THREE.MathUtils;
  const ax = Math.abs(x);
  if ((ax / 21) ** 2 + ((y + 53.5) / 7) ** 2 < 1) return 0;
  const cheekLine = -66 + Math.min(1, (ax / 62) ** 2) * 46;
  const jaw = smoothstep(cheekLine - y, -3, 9);
  const lip = (1 - smoothstep(ax, 20, 28)) * smoothstep(-y, 38, 41) * (1 - smoothstep(-y, 60, 68));
  return Math.max(jaw, lip * 0.85);
}

function paintStubble(ctx: Ctx, stroke: string, count: number): void {
  ctx.strokeStyle = stroke;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.28;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = (hash(i) * 2 - 1) * 108;
    const y = -20 - hash(i + 0.37) * 88;
    if (hash(i + 0.71) > stubbleAt(x, y)) continue;
    ctx.moveTo(x, -y);
    ctx.lineTo(x + (hash(i + 0.13) - 0.5) * 0.65, -y + 0.48 + hash(i + 0.53) * 0.55);
  }
  ctx.stroke();
}

/** Soft underlying skin brow hair; 3D brow strips sit above it for depth and expression movement. */
function paintUnderBrow(ctx: Ctx, side: -1 | 1): void {
  const liftY = side < 0 ? 0.55 : -0.55; // matches head-space slight brow asymmetry
  const centre = (t: number) =>
    -13.8 + liftY - 4.0 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) + 4.3 * t ** 4;
  const half = (t: number) => 2.8 * (1 - t ** 3) * (0.75 + 0.25 * Math.min(1, t * 6));
  ctx.lineCap = 'round';
  for (let i = 0; i < 340; i++) {
    const seed = i + (side > 0 ? 0.19 : 713.19);
    const t = hash(seed);
    const x = 11.5 + t * 37;
    const y = centre(t) + (hash(seed + 0.61) * 2 - 1) * half(t);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(78, 52, 36, 0.52)' : 'rgba(46, 30, 20, 0.58)';
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2.4, y - 1.5 * (1 - t) + 0.85 * t);
    ctx.stroke();
  }
}

/**
 * Skin colour: three-zone facial coloration (warm forehead, rosy mid-face, cooler jaw),
 * asymmetric cavity shading, refined lips, natural skin details and light stubble.
 */
export function createFaceTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(SIZE, SIZE);
  ctx.fillStyle = KIT.SKIN;
  ctx.fillRect(0, 0, SIZE, SIZE);
  useFaceUnits(ctx);

  const blob = (x: number, y: number, r: number, rgb: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  // Three-zone portrait coloration
  blob(0, -34, 58, '224, 158, 102', 0.22); // warm sun-kissed forehead
  blob(0, -48, 54, '124, 68, 46', 0.42); // helmet brim shadow
  blob(0, 108, 52, '104, 58, 44', 0.58); // under-chin shadow
  blob(0, 72, 46, '118, 118, 126', 0.12); // cool lower-face beard undertone
  blob(0, 27, 17, '204, 86, 66', 0.28); // rosy nose tip & bridge flush
  blob(0, 14, 12, '208, 104, 78', 0.16);
  for (const side of [-1, 1]) {
    blob(side * 42, 19, 26, '202, 88, 68', 0.22); // healthy athletic cheek flush
    blob(side * 31, -5, 19, '92, 44, 32', 0.36); // brow-socket shadow
    blob(side * 32, 7.5, 14, '112, 62, 54', 0.12); // soft under-eye tear trough
    blob(side * 22, 54, 7.0, '114, 54, 42', 0.18); // soft oral commissure corner shadow
  }

  paintCavities(ctx);

  // Subtle sun freckles across nose bridge and upper cheeks + one small organic cheek mole
  for (let i = 0; i < 64; i++) {
    const fx = (hash(i + 41.3) * 2 - 1) * 52;
    const fy = 12 + hash(i + 92.7) * 22;
    if (Math.abs(fx) < 12 && fy > 31) continue;
    const r = 0.35 + hash(i + 15.1) * 0.55;
    ctx.fillStyle = `rgba(138, 76, 48, ${0.14 + hash(i + 61.9) * 0.16})`;
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(84, 46, 32, 0.58)';
  ctx.beginPath();
  ctx.ellipse(35.5, 27.5, 1.05, 0.9, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Natural eyelids: upper-lid crease and subtle lash-line warmth
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(92, 42, 30, 0.34)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(side * 19.5, -5.2);
    ctx.quadraticCurveTo(side * 32.5, -10.2, side * 44.5, -4.6);
    ctx.stroke();

    // Subtle crow's-feet smile lines at outer corners
    ctx.strokeStyle = 'rgba(116, 62, 44, 0.2)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(side * 46, -1.5);
    ctx.lineTo(side * 52.5, -3.2);
    ctx.moveTo(side * 46, 1.2);
    ctx.lineTo(side * 53, 2.2);
    ctx.stroke();
  }

  // Refined lips with Cupid's bow, soft feathered rose-terracotta colour & subtle right-corner lift
  const lipGrad = ctx.createLinearGradient(0, 45, 0, 63);
  lipGrad.addColorStop(0, 'rgba(176, 86, 72, 0.48)');
  lipGrad.addColorStop(0.48, 'rgba(154, 68, 56, 0.54)');
  lipGrad.addColorStop(0.68, 'rgba(188, 98, 84, 0.52)');
  lipGrad.addColorStop(1, 'rgba(162, 82, 68, 0.34)');
  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.moveTo(-21.5, 53.5);
  ctx.bezierCurveTo(-13, 49.0, -7, 45.2, -4.5, 46.2);
  ctx.quadraticCurveTo(0, 48.2, 4.5, 46.2);
  ctx.bezierCurveTo(7, 45.2, 13, 49.4, 21.5, 54.4);
  ctx.bezierCurveTo(13, 62.2, -12, 62.0, -21.5, 53.5);
  ctx.fill();

  // Soft lower-lip pillow highlight
  blob(0, 57.5, 8.5, '252, 206, 186', 0.22);

  // Sculpted lip parting line (darkest at centre and inner corners, soft toward edges)
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(68, 26, 20, 0.88)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-21.2, 53.6);
  ctx.bezierCurveTo(-12, 52.8, -5, 52.0, 0, 53.4);
  ctx.bezierCurveTo(5, 52.0, 12, 53.0, 21.2, 54.5);
  ctx.stroke();

  // Nostrils with soft rim shading
  for (const side of [-1, 1]) {
    blob(side * 7.2, 37.2, 5.2, '94, 42, 30', 0.34);
    ctx.fillStyle = 'rgba(54, 20, 14, 0.92)';
    ctx.beginPath();
    ctx.ellipse(side * 6.4, 37.4, 3.1, 1.55, side * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glabella concentration lines (subtle vertical tension between brows)
  ctx.strokeStyle = 'rgba(104, 52, 36, 0.36)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(side * 4.6, -22.5);
    ctx.quadraticCurveTo(side * 3.4, -17.2, side * 4.2, -12.5);
  }
  ctx.stroke();

  paintStubble(ctx, 'rgba(58, 38, 30, 0.25)', 24000);
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.scale(side, 1);
    paintUnderBrow(ctx, side);
    ctx.restore();
  }
  return toTexture(canvas);
}

/**
 * Zoned skin roughness map (NoColorSpace):
 * darker = smoother/sweatier (forehead, nose, cheekbones, lower lip),
 * lighter = rougher/matte (stubble jaw, brows, nostrils).
 */
export function createFaceRoughnessTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(MAP_SIZE, MAP_SIZE);
  // Base athletic skin roughness ~0.58
  ctx.fillStyle = 'rgb(148, 148, 148)';
  ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
  useFaceUnits(ctx, MAP_SIZE);

  const zone = (x: number, y: number, rx: number, ry: number, lum: number, alpha: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${lum}, ${lum}, ${lum}, ${alpha})`);
    g.addColorStop(1, `rgba(${lum}, ${lum}, ${lum}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  };

  // Glossy / light-sweat T-zone & lip sheen (roughness ~0.28..0.38)
  zone(0, -34, 34, 18, 84, 0.72); // forehead sweat sheen
  zone(0, 12, 11, 24, 78, 0.78); // nose ridge & tip oil/sweat highlight
  zone(0, 56.5, 16, 6.5, 76, 0.8); // moist lower/upper lip sheen
  for (const side of [-1, 1]) {
    zone(side * 44, 14, 19, 13, 92, 0.65); // cheekbone highlight
    zone(side * 52, -26, 15, 18, 88, 0.55); // temple sweat sheen
    zone(side * 32, -2, 14, 7, 102, 0.5); // upper eyelid sheen
    // Matte brow region (roughness ~0.80)
    zone(side * 28, -16, 19, 5.5, 212, 0.72);
  }

  // Matte jaw & chin stubble zone (roughness ~0.72..0.82)
  zone(0, 82, 54, 28, 198, 0.62);
  for (const side of [-1, 1]) {
    zone(side * 46, 56, 26, 26, 192, 0.55);
  }

  // Subtle pore-scale roughness breakup so specular highlights don't look plastic
  for (let i = 0; i < 16000; i++) {
    const lum = i % 2 === 0 ? 115 : 185;
    ctx.fillStyle = `rgba(${lum}, ${lum}, ${lum}, ${0.08 + hash(i + 0.31) * 0.14})`;
    const r = 0.35 + hash(i + 0.77) * 0.55;
    ctx.fillRect((hash(i) - 0.5) * SPAN_MM, (hash(i + 0.19) - 0.5) * SPAN_MM, r, r);
  }

  const tex = toTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Tangent-space normal map synthesised from micro-skin pores, vertical lip lines,
 * eye-corner crow's feet, glabella creases and fine stubble.
 */
export function createFaceNormalTexture(): THREE.CanvasTexture {
  const n = MAP_SIZE;
  const height = new Float32Array(n * n);
  const mmPerPx = SPAN_MM / n;

  for (let py = 0; py < n; py++) {
    const cy = (py + 0.5) * mmPerPx - SPAN_MM / 2; // canvas y (+down)
    const hy = -cy; // head y (+up)
    for (let px = 0; px < n; px++) {
      const cx = (px + 0.5) * mmPerPx - SPAN_MM / 2;
      const ax = Math.abs(cx);
      const idx = py * n + px;

      // Smooth multi-frequency skin pore micro-grain
      const h1 = hash(px * 1.13 + py * 57.7) - 0.5;
      const h2 = hash(Math.floor(px * 0.5) * 3.7 + Math.floor(py * 0.5) * 113.3) - 0.5;
      let h = h1 * 0.32 + h2 * 0.28;

      // Fine vertical lip creases
      const lipMask =
        Math.exp(-((ax / 17.5) ** 2)) *
        (Math.exp(-(((cy - 49.5) / 3.2) ** 2)) + Math.exp(-(((cy - 57.5) / 3.6) ** 2)));
      if (lipMask > 0.02) {
        h += Math.sin(cx * 3.4 + hash(Math.round(cx)) * 1.8) * 0.85 * lipMask;
      }

      // Deep crisp lip parting groove
      const mouthPart = Math.exp(-((ax / 21) ** 2)) * Math.exp(-(((cy - 53.6) / 1.1) ** 2));
      h -= mouthPart * 2.2;

      // Glabella frown grooves & subtle forehead lines
      const glabella =
        Math.exp(-(((ax - 4.4) / 1.3) ** 2)) * Math.exp(-(((cy + 17.5) / 5.5) ** 2));
      h -= glabella * 1.15;

      // Subtle upper eyelid crease
      const lidCrease =
        Math.exp(-(((ax - 32) / 11) ** 2)) * Math.exp(-(((cy + 7.6 - ((ax - 32) / 14) ** 2 * 3.2) / 1.1) ** 2));
      h -= lidCrease * 1.2;

      // Stubble micro-bumps on jaw/chin
      const stub = stubbleAt(cx, hy);
      if (stub > 0.05) {
        const bristle = hash(px * 2.31 + py * 91.1);
        if (bristle > 0.82) h += stub * 1.35;
      }

      height[idx] = h;
    }
  }

  // Light 3x3 box blur on the heightfield so normal transitions stay smooth without pixel aliasing
  const smooth = new Float32Array(n * n);
  for (let y = 1; y < n - 1; y++) {
    const row = y * n;
    for (let x = 1; x < n - 1; x++) {
      const i = row + x;
      smooth[i] =
        (height[i] * 4 +
          height[i - 1] +
          height[i + 1] +
          height[i - n] +
          height[i + n] +
          (height[i - n - 1] + height[i - n + 1] + height[i + n - 1] + height[i + n + 1]) * 0.5) /
        10;
    }
  }

  const { canvas, ctx } = makeCanvas(n, n);
  const image = ctx.createImageData(n, n);
  const strength = 0.72;
  for (let y = 0; y < n; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(n - 1, y + 1);
    for (let x = 0; x < n; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(n - 1, x + 1);
      const dhdx = (smooth[y * n + xp] - smooth[y * n + xm]) * 0.5 * strength;
      const dhdy = (smooth[yp * n + x] - smooth[ym * n + x]) * 0.5 * strength;
      // Tangent-space normal: +R = +U (+x), +G = +V (-y)
      let nx = -dhdx;
      let ny = dhdy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const i = (y * n + x) * 4;
      image.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      image.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      image.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const tex = toTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Alpha-feathered eyebrow hair-strand texture for the 3D volumetric brow strips. */
export function createBrowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 96;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = 'round';

  for (let i = 0; i < 480; i++) {
    const t = hash(i + 17.3); // 0 = inner nose end, 1 = outer tail
    const spread = (1 - t ** 2.6) * (0.68 + 0.32 * Math.min(1, t * 5));
    const u = 0.05 + t * 0.86;
    const v = 0.5 + (hash(i + 88.1) * 2 - 1) * 0.38 * spread;
    const x = u * w;
    const y = v * h;
    const len = (10 + hash(i + 3.9) * 10) * (0.75 + 0.25 * (1 - t));
    // Inner hairs angle up-and-out; outer tail hairs sweep flatter and slightly down
    const angle = THREE.MathUtils.lerp(-0.55, 0.22, t) + (hash(i + 51.7) - 0.5) * 0.25;
    const alpha = (0.55 + hash(i + 29.4) * 0.38) * Math.min(1, t * 7 + 0.25) * Math.min(1, (1 - t) * 4 + 0.15);
    ctx.strokeStyle = i % 4 === 0 ? `rgba(68, 44, 28, ${alpha})` : `rgba(32, 20, 14, ${alpha})`;
    ctx.lineWidth = 1.4 + hash(i + 77.2) * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
