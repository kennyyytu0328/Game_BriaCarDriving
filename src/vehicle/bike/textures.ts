import * as THREE from 'three';

/**
 * High-res radial sidewall texture for GIANT SLR 42mm deep-section carbon wheel rims.
 * Renders subtle UD carbon weave, crisp white/silver bold "SLR" graphics at 12 & 6 o'clock,
 * and inner rim edge highlights. Mapped onto an annular RingGeometry on both sides of the rim.
 */
export function createSlrRimSidewallTexture(stealthDark = false): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.fillStyle = stealthDark ? '#181a1e' : '#1b1d22';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 48; i++) {
    const a0 = (i / 48) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / 96;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, size * 0.5, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
    ctx.fill();
  }

  const grad = ctx.createRadialGradient(cx, cy, size * 0.36, cx, cy, size * 0.5);
  grad.addColorStop(0, 'rgba(0,0,0,0.32)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.03)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
  ctx.fill();

  const logoColor = stealthDark ? 'rgba(182, 190, 200, 0.78)' : 'rgba(244, 248, 252, 0.96)';
  const accentColor = stealthDark ? 'rgba(130, 140, 152, 0.52)' : 'rgba(240, 124, 36, 0.82)';

  const drawCurvedText = (
    text: string,
    centerAngle: number,
    radius: number,
    font: string,
    letterSpan: number,
    color: string
  ) => {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const totalSpan = letterSpan * (text.length - 1);
    for (let i = 0; i < text.length; i++) {
      const a = centerAngle - totalSpan * 0.5 + i * letterSpan;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.scale(1.55, 0.88);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  const midR = size * 0.445;
  for (const baseA of [-Math.PI * 0.5, Math.PI * 0.5]) {
    drawCurvedText('SLR', baseA, midR, 'italic 900 56px "Segoe UI", Arial, sans-serif', 0.145, logoColor);

    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.415, baseA - 0.34, baseA - 0.23);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.415, baseA + 0.23, baseA + 0.34);
    ctx.stroke();
    ctx.restore();

    drawCurvedText(
      stealthDark ? 'GIANT' : 'CADEX',
      baseA + Math.PI * 0.5,
      size * 0.468,
      '700 16px "Segoe UI", Arial, sans-serif',
      0.036,
      logoColor
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Realistic slotted stainless-steel Centerlock 160mm disc brake rotor texture.
 */
export function createDiscRotorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  const trackGrad = ctx.createRadialGradient(cx, cy, size * 0.34, cx, cy, size * 0.49);
  trackGrad.addColorStop(0, '#a8b2bc');
  trackGrad.addColorStop(0.5, '#dde5ec');
  trackGrad.addColorStop(1, '#bcc6d0');
  ctx.fillStyle = trackGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.arc(cx, cy, size * 0.355, 0, Math.PI * 2, true);
  ctx.fill();

  ctx.fillStyle = '#1b1f24';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
  ctx.arc(cx, cy, size * 0.085, 0, Math.PI * 2, true);
  ctx.fill();

  ctx.strokeStyle = '#252a30';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.17, cy + Math.sin(a) * size * 0.17);
    ctx.lineTo(cx + Math.cos(a + 0.32) * size * 0.375, cy + Math.sin(a + 0.32) * size * 0.375);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * size * 0.425, cy + Math.sin(a) * size * 0.425);
    ctx.rotate(a + 0.55);
    ctx.beginPath();
    ctx.roundRect(-14, -4, 28, 8, 4);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Detailed 2x road chainring spider texture.
 */
export function createChainringTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = '#242930';
  ctx.beginPath();
  const teeth = 46;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? size * 0.49 : size * 0.455;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(210, 220, 230, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.462, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.18;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.37, a, a + 0.46);
    ctx.arc(cx, cy, size * 0.21, a + 0.46, a, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.085, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  ctx.strokeStyle = 'rgba(180, 192, 206, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.385, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp metallic silver/white "GIANT" down-tube wordmark.
 */
export function createGiantWordmarkTexture(color = '#eef3f8'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  ctx.save();
  ctx.fillStyle = color;
  ctx.font = 'italic 900 84px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(256, 66);
  ctx.scale(1.18, 0.92);
  ctx.fillText('GIANT', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Subtle "TCR ADVANCED" top-tube badge texture.
 */
export function createTopTubeBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 48);
  ctx.fillStyle = 'rgba(232, 240, 248, 0.85)';
  ctx.font = 'italic 800 24px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TCR  ADVANCED', 128, 24);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
