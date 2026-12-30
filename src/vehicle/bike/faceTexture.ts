import * as THREE from 'three';
import { FACE_HALF_SPAN, featureDepth } from './faceRelief';
import { type Ctx, hash, KIT, makeCanvas, toTexture } from './riderKit';

const SIZE = 1024;
/** Texture coverage in whole millimetres. */
const SPAN_MM = Math.round(FACE_HALF_SPAN * 2000);

/** Moves the canvas origin to the head centre; one unit is one millimetre, y down. */
function useFaceUnits(ctx: Ctx): void {
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.scale(SIZE / SPAN_MM, SIZE / SPAN_MM);
}

/** Darkens creases and lifts ridges by comparing each point of the relief with its surroundings. */
function paintCavities(ctx: Ctx): void {
  const n = SPAN_MM;
  const depth = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) depth[y * n + x] = featureDepth(Math.abs(x - n / 2 + 0.5), n / 2 - y - 0.5);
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
      const [r, g, b] = relief < 0 ? [92, 40, 24] : [255, 214, 178];
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255 * (relief < 0 ? Math.min(0.62, -relief * 0.15) : Math.min(0.3, relief * 0.07));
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
  return Math.max(jaw, lip * 0.9);
}

function paintStubble(ctx: Ctx, stroke: string, count: number): void {
  ctx.strokeStyle = stroke;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = (hash(i) * 2 - 1) * 108;
    const y = -20 - hash(i + 0.37) * 88;
    if (hash(i + 0.71) > stubbleAt(x, y)) continue;
    ctx.moveTo(x, -y);
    ctx.lineTo(x + (hash(i + 0.13) - 0.5) * 0.7, -y + 0.5 + hash(i + 0.53) * 0.6);
  }
  ctx.stroke();
}

/** Low, straight brow built from individual hairs; drawn for +x with the nose toward -x. */
function paintBrow(ctx: Ctx): void {
  const centre = (t: number) => -13.5 - 4.2 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) + 4.5 * t ** 4;
  const half = (t: number) => 3.1 * (1 - t ** 3) * (0.75 + 0.25 * Math.min(1, t * 6));
  ctx.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const t = hash(i + 0.19);
    const x = 11 + t * 38;
    const y = centre(t) + (hash(i + 0.61) * 2 - 1) * half(t);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(84, 56, 38, 0.75)' : 'rgba(52, 33, 22, 0.8)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2.6, y - 1.7 * (1 - t) + 0.9 * t);
    ctx.stroke();
  }
}

/**
 * Skin colour: cavity shading from the sculpted relief, brows, lips and light stubble.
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
  blob(0, -42, 56, '132, 72, 48', 0.45); // helmet shade on the forehead
  blob(0, 110, 50, '110, 58, 40', 0.6); // under the chin
  blob(0, 28, 15, '196, 92, 70', 0.22); // blood colour in nose and cheeks
  for (const side of [-1, 1]) {
    blob(side * 44, 18, 24, '196, 92, 70', 0.2);
    blob(side * 31, -5, 19, '96, 46, 32', 0.5); // shadow under the brow
  }
  paintCavities(ctx);

  // Muted lips, dark parting line
  ctx.fillStyle = 'rgba(168, 82, 68, 0.38)';
  ctx.beginPath();
  ctx.moveTo(-21, 54);
  ctx.bezierCurveTo(-12, 49, -5, 45.5, 0, 47.5);
  ctx.bezierCurveTo(5, 45.5, 12, 49, 21, 54);
  ctx.bezierCurveTo(12, 62.5, -12, 62.5, -21, 54);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(74, 30, 23, 0.9)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-21, 54.4);
  ctx.quadraticCurveTo(-8, 52, 0, 53.2);
  ctx.quadraticCurveTo(8, 52, 21, 54.4);
  ctx.stroke();

  // Nostrils
  ctx.fillStyle = 'rgba(62, 26, 18, 0.9)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 6.5, 37.4, 3.2, 1.6, side * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Concentration lines
  ctx.strokeStyle = 'rgba(110, 56, 38, 0.4)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(side * 5, -23);
    ctx.quadraticCurveTo(side * 3.6, -17, side * 4.4, -12);
  }
  ctx.stroke();

  paintStubble(ctx, 'rgba(62, 42, 32, 0.28)', 26000);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    paintBrow(ctx);
    ctx.restore();
  }
  return toTexture(canvas);
}

/** Height map of pores and stubble, so highlights break up instead of looking like plastic. */
export function createFaceBumpTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(SIZE, SIZE);
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, SIZE, SIZE);
  useFaceUnits(ctx);
  for (let i = 0; i < 24000; i++) {
    const shade = i % 2 === 0 ? '60, 60, 60' : '205, 205, 205';
    ctx.fillStyle = `rgba(${shade}, ${0.12 + hash(i + 0.4) * 0.2})`;
    const r = 0.25 + hash(i + 0.8) * 0.45;
    ctx.fillRect((hash(i) - 0.5) * SPAN_MM, (hash(i + 0.2) - 0.5) * SPAN_MM, r, r);
  }
  paintStubble(ctx, 'rgba(255, 255, 255, 0.5)', 26000);
  const tex = toTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}
