import * as THREE from 'three';

function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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
  ctx.fillStyle = '#f4f5f3';
  ctx.fillRect(0, 0, 512, 288);
  ctx.strokeStyle = '#c9ccca';
  ctx.lineWidth = 6;
  ctx.strokeRect(9, 9, 494, 270);
  ctx.fillStyle = '#8b7a3c';
  for (const x of [132, 380]) {
    ctx.beginPath();
    ctx.arc(x, 34, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#14161a';
  ctx.font = '700 128px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAI-918', 256, 166, 450);
  return toTexture(canvas);
}

/** Oval analogue clock: speedometer arc in the middle, fuel gauge and warning lamps at the sides. */
export function createDashTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#101318';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#e9edf0';
  ctx.lineWidth = 4;
  for (let k = 0; k <= 12; k++) {
    const angle = Math.PI * (0.92 + (k / 12) * 1.16);
    const inner = k % 2 ? 84 : 74;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(angle) * inner, 150 + Math.sin(angle) * inner);
    ctx.lineTo(128 + Math.cos(angle) * 94, 150 + Math.sin(angle) * 94);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ff5a2a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 150);
  ctx.lineTo(66, 128);
  ctx.stroke();
  ctx.fillStyle = '#e9edf0';
  ctx.font = '600 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('km/h', 128, 194);
  return toTexture(canvas);
}

/** Perforated rubber footboard mat, tinted by the material colour. */
export function createMatTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#4a4a4a';
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 16; col++) {
      ctx.beginPath();
      ctx.arc(col * 16 + (row % 2 ? 12 : 4), row * 16 + 8, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTexture(canvas);
}
