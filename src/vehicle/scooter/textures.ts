import * as THREE from 'three';

function toTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')!];
}

/** White Taiwanese scooter plate (fictional number: Route 9, eighteen bends). */
export function createPlateTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 288);
  ctx.fillStyle = '#f6f7f5';
  ctx.fillRect(0, 0, 512, 288);
  // Subtle embossed outer border
  ctx.strokeStyle = '#d4d7d4';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 268);
  ctx.strokeStyle = '#23262b';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 252);
  // Mounting bolts with washers
  for (const x of [132, 380]) {
    ctx.fillStyle = '#8b8e92';
    ctx.beginPath();
    ctx.arc(x, 38, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9a65a';
    ctx.beginPath();
    ctx.arc(x, 38, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#14161a';
  ctx.font = '700 128px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAI-918', 256, 168, 444);
  return toTexture(canvas);
}

/** Oval analogue clock: speedometer arc in the middle, fuel gauge and warning lamps at the sides. */
export function createDashTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const bg = ctx.createRadialGradient(128, 135, 16, 128, 135, 125);
  bg.addColorStop(0, '#1e2430');
  bg.addColorStop(1, '#0c0f14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Outer chrome bezel ring
  ctx.strokeStyle = '#6f7782';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 138, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#edf1f5';
  ctx.lineWidth = 4;
  for (let k = 0; k <= 12; k++) {
    const angle = Math.PI * (0.92 + (k / 12) * 1.16);
    const inner = k % 2 ? 82 : 70;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(angle) * inner, 150 + Math.sin(angle) * inner);
    ctx.lineTo(128 + Math.cos(angle) * 94, 150 + Math.sin(angle) * 94);
    ctx.stroke();
  }
  // Red needle + centre hub
  ctx.strokeStyle = '#ff5226';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 150);
  ctx.lineTo(66, 126);
  ctx.stroke();
  ctx.fillStyle = '#2c3038';
  ctx.beginPath();
  ctx.arc(128, 150, 11, 0, Math.PI * 2);
  ctx.fill();

  // Odometer readout box
  ctx.fillStyle = '#181c22';
  ctx.fillRect(92, 166, 72, 22);
  ctx.fillStyle = '#dce3eb';
  ctx.font = '600 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('04821', 128, 182);

  ctx.fillStyle = '#a8b2bd';
  ctx.font = '600 18px Arial, sans-serif';
  ctx.fillText('km/h', 128, 210);
  return toTexture(canvas);
}

/** Perforated ribbed rubber footboard mat, tinted by the material colour. */
export function createMatTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#f5f5f5';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle perimeter border ridge
  ctx.strokeStyle = '#b4b4b4';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);

  // Raised anti-slip diamond/dot grid
  ctx.fillStyle = '#5c5c5c';
  for (let row = 1; row < 15; row++) {
    for (let col = 1; col < 15; col++) {
      const x = col * 16 + (row % 2 ? 4 : -4);
      const y = row * 16;
      ctx.beginPath();
      ctx.arc(x, y, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTexture(canvas);
}

/** Fine pebble-grain bump texture for leatherette seat and matte textured plastics. */
export function createGrainBumpTexture(scale = 1): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const img = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const n1 = s - Math.floor(s);
      const s2 = Math.sin(Math.floor(x / 2) * 39.346 + Math.floor(y / 2) * 11.135) * 24634.6345;
      const n2 = s2 - Math.floor(s2);
      const v = Math.round((0.35 + (n1 * 0.45 + n2 * 0.55) * 0.35) * 255);
      const idx = (y * 128 + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(scale, scale);
  return tex;
}
