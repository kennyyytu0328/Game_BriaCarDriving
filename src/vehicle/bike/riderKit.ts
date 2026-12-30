import * as THREE from 'three';

/** Colours of the black / gold race kit worn by the rider. */
export const KIT = {
  SKIN: '#e3ab85',
  SKIN_SHADE: '#c98a66',
  FABRIC: '#1a1a1e',
  SHORTS: '#141518',
  GOLD: '#c79a45',
  RED: '#c22a2c',
  CREAM: '#ead9ae',
  WHITE: '#f2f3f5',
} as const;

/** Torso height range (torso-local Y, metres) that the jersey texture spans top to bottom. */
export const TORSO_TOP = 0.545;
export const TORSO_BOTTOM = -0.095;

/** Limb lengths and garment edges, in metres measured down the limb from the hip / shoulder. */
export const LEG = { THIGH: 0.432, SHIN: 0.428, SHORTS_HEM: 0.307, SOCK_TOP: 0.735 } as const;
export const ARM = { UPPER: 0.305, FOREARM: 0.285, SLEEVE_HEM: 0.2, GLOVE_CUFF: 0.565 } as const;

/** Shoe extent along the foot (shoe-local Z, metres; toe is -Z). */
export const SHOE_HEEL = 0.08;
export const SHOE_TOE = -0.13;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d')! };
}

function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Deterministic pseudo-random in [0, 1), so the rider looks the same on every load. */
function hash(i: number): number {
  const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Tonal gold scrollwork woven into the black jersey fabric. */
function paintScrollwork(ctx: Ctx, w: number, y0: number, y1: number, cell: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y0, w, y1 - y0);
  ctx.clip();
  ctx.strokeStyle = 'rgba(199, 154, 69, 0.34)';
  ctx.lineCap = 'round';
  const s = cell / 100;
  for (let row = 0, y = y0; y < y1 + cell; y += cell * 0.86, row++) {
    for (let col = -1; col <= Math.ceil(w / cell); col++) {
      ctx.save();
      ctx.translate((col + (row % 2) * 0.5) * cell + cell / 2, y);
      ctx.scale(s, s);
      for (const flip of [-1, 1]) {
        ctx.save();
        ctx.scale(flip, 1);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 42);
        ctx.bezierCurveTo(12, 14, 46, 22, 40, -4);
        ctx.bezierCurveTo(35, -22, 12, -14, 20, 2);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.quadraticCurveTo(10, -26, 0, -44);
        ctx.moveTo(20, 24);
        ctx.quadraticCurveTo(38, 34, 34, 46);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

/**
 * Jersey + bib pelvis. u = 0 / 1 is the front zip, 0.25 the right flank, 0.5 the spine,
 * 0.75 the left flank; v is linear in torso height.
 */
export function createJerseyTexture(): THREE.CanvasTexture {
  const size = 1024;
  const { canvas, ctx } = makeCanvas(size, size);
  const yAt = (h: number) => ((TORSO_TOP - h) / (TORSO_TOP - TORSO_BOTTOM)) * size;
  const hem = yAt(0.055);

  ctx.fillStyle = KIT.FABRIC;
  ctx.fillRect(0, 0, size, size);
  paintScrollwork(ctx, size, 0, hem, 128);

  // Plain bib shorts below the jersey hem
  ctx.fillStyle = KIT.SHORTS;
  ctx.fillRect(0, hem, size, size - hem);
  ctx.fillStyle = KIT.GOLD;
  ctx.fillRect(0, hem - 7, size, 5);

  // Collar trim
  ctx.fillStyle = KIT.SHORTS;
  ctx.fillRect(0, 0, size, yAt(0.505));
  ctx.fillStyle = KIT.GOLD;
  ctx.fillRect(0, yAt(0.507), size, 4);

  // Rear pockets
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.lineWidth = 4;
  for (const x of [-150, -50, 50]) ctx.strokeRect(512 + x, yAt(0.2), 100, hem - 10 - yAt(0.2));

  // Front zip, split across the texture seam
  ctx.fillStyle = '#08080a';
  ctx.fillRect(0, 0, 7, hem);
  ctx.fillRect(size - 7, 0, 7, hem);
  ctx.fillStyle = KIT.GOLD;
  ctx.fillRect(0, 0, 2, hem);
  ctx.fillRect(size - 2, 0, 2, hem);

  // Gold winged crest on the rider's left chest
  ctx.save();
  ctx.translate(size * 0.915, yAt(0.415));
  ctx.scale(1.15, 1.3);
  ctx.fillStyle = '#e2b659';
  for (const [dy, half] of [
    [-17, 30],
    [-4, 24],
    [9, 16],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-half, dy - 5);
    ctx.quadraticCurveTo(0, dy + 5, half, dy - 5);
    ctx.lineTo(half - 7, dy + 4);
    ctx.quadraticCurveTo(0, dy + 13, 7 - half, dy + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  return toTexture(canvas);
}

/** Small road-grit and sweat specks on bare skin. */
function paintSkinSpecks(ctx: Ctx, w: number, y0: number, y1: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const x = hash(i) * w;
    const y = y0 + hash(i + 300) * (y1 - y0);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 240, 225, 0.55)' : 'rgba(112, 66, 44, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1.5 + hash(i + 70) * 2, 2 + hash(i + 90) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Black bib shorts, bare leg, short white sock. */
export function createLegTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  const yAt = (d: number) => (d / (LEG.THIGH + LEG.SHIN)) * h;
  const hem = yAt(LEG.SHORTS_HEM);
  const sock = yAt(LEG.SOCK_TOP);

  const skin = ctx.createLinearGradient(0, hem, 0, sock);
  skin.addColorStop(0, KIT.SKIN_SHADE);
  skin.addColorStop(0.07, KIT.SKIN);
  skin.addColorStop(1, KIT.SKIN);
  ctx.fillStyle = skin;
  ctx.fillRect(0, hem, w, sock - hem);

  // Calf split and kneecap definition
  const calf = ctx.createRadialGradient(256, yAt(0.55), 8, 256, yAt(0.55), 90);
  calf.addColorStop(0, 'rgba(150, 84, 56, 0.3)');
  calf.addColorStop(1, 'rgba(150, 84, 56, 0)');
  ctx.fillStyle = calf;
  ctx.fillRect(150, yAt(0.44), 212, yAt(0.23));
  ctx.strokeStyle = 'rgba(150, 84, 56, 0.16)';
  ctx.lineWidth = 9;
  for (const x of [0, w]) {
    ctx.beginPath();
    ctx.ellipse(x, yAt(LEG.THIGH), 46, 40, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }
  paintSkinSpecks(ctx, w, hem + 20, sock - 8, 46);

  ctx.fillStyle = KIT.SHORTS;
  ctx.fillRect(0, 0, w, hem);
  ctx.fillStyle = '#26272c';
  ctx.fillRect(0, hem - 26, w, 3);

  ctx.fillStyle = KIT.WHITE;
  ctx.fillRect(0, sock, w, h - sock);
  ctx.fillStyle = 'rgba(40, 50, 70, 0.1)';
  for (let x = 0; x < w; x += 10) ctx.fillRect(x, sock, 3, h - sock);

  return toTexture(canvas);
}

/** Scrollwork short sleeve with red / cream cuff, bare forearm, black glove cuff. */
export function createArmTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  const yAt = (d: number) => (d / (ARM.UPPER + ARM.FOREARM)) * h;
  const hem = yAt(ARM.SLEEVE_HEM);
  const glove = yAt(ARM.GLOVE_CUFF);

  const skin = ctx.createLinearGradient(0, hem, 0, glove);
  skin.addColorStop(0, KIT.SKIN_SHADE);
  skin.addColorStop(0.08, KIT.SKIN);
  skin.addColorStop(1, KIT.SKIN);
  ctx.fillStyle = skin;
  ctx.fillRect(0, hem, w, glove - hem);
  paintSkinSpecks(ctx, w, hem + 20, glove - 10, 26);

  ctx.fillStyle = KIT.FABRIC;
  ctx.fillRect(0, 0, w, hem);
  // The rounded shoulder cap samples the top edge, so keep that strip plain
  paintScrollwork(ctx, w, 8, hem - 52, 128);
  ctx.fillStyle = KIT.RED;
  ctx.fillRect(0, hem - 50, w, 32);
  ctx.fillStyle = KIT.CREAM;
  ctx.fillRect(0, hem - 18, w, 18);

  ctx.fillStyle = KIT.SHORTS;
  ctx.fillRect(0, glove, w, h - glove);
  return toTexture(canvas);
}

/** White road shoe upper: closure straps and perforations. u = 0 / 1 is the instep. */
export function createShoeTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const yAt = (z: number) => ((SHOE_HEEL - z) / (SHOE_HEEL - SHOE_TOE)) * h;
  ctx.fillStyle = KIT.WHITE;
  ctx.fillRect(0, 0, w, h);

  for (const x of [0, w]) {
    ctx.fillStyle = '#3a3d44'; // tongue
    ctx.fillRect(x - 26, yAt(0.03), 52, yAt(-0.062) - yAt(0.03));
    for (const z of [0.012, -0.02, -0.052]) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 118, yAt(z), 236, 32);
      ctx.strokeStyle = '#5d626c';
      ctx.lineWidth = 4;
      ctx.strokeRect(x - 118, yAt(z), 236, 32);
    }
    ctx.fillStyle = '#767c87';
    for (let i = 0; i < 15; i++) {
      ctx.beginPath();
      ctx.arc(x - 60 + (i % 5) * 30, yAt(-0.085) + Math.floor(i / 5) * 14, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTexture(canvas);
}

/** Half-width, in metres, of the square front projection used by the face texture. */
export const FACE_HALF_SPAN = 0.11;

function paintEye(ctx: Ctx): void {
  // Drawn for the eye at +x with the nose toward -x; units are millimetres, y down.
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(-14, 3.2);
    ctx.bezierCurveTo(-9, -5.5, 4, -8.6, 14.5, -3.6);
    ctx.bezierCurveTo(12, 5.4, 0, 8.2, -14, 3.2);
    ctx.closePath();
  };
  ctx.fillStyle = 'rgba(158, 92, 66, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -2, 18, 11, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  outline();
  ctx.fillStyle = '#f7f3ee';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.ellipse(-1, -0.8, 6.9, 7.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4126';
  ctx.beginPath();
  ctx.ellipse(-1, 2.6, 4.6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b0706';
  ctx.beginPath();
  ctx.arc(-1, -0.4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(60, 34, 26, 0.35)'; // lid shadow
  ctx.fillRect(-16, -10, 32, 5.2);
  ctx.restore();

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#140d0b';
  ctx.lineWidth = 2.9;
  ctx.beginPath();
  ctx.moveTo(-14, 3);
  ctx.bezierCurveTo(-9, -5.8, 4, -9, 16, -4.4);
  ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(14, -2.6);
  ctx.bezierCurveTo(11, 5.4, 2, 7.6, -7, 5.4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110, 58, 40, 0.8)'; // lid crease
  ctx.beginPath();
  ctx.moveTo(-9, -5.4);
  ctx.bezierCurveTo(-3, -10.5, 6, -11.5, 15, -8);
  ctx.stroke();
}

/** Thick brow, angled down toward the nose for the determined frown. */
function paintBrow(ctx: Ctx): void {
  ctx.fillStyle = '#17100e';
  ctx.beginPath();
  ctx.moveTo(-19, -9.4);
  ctx.quadraticCurveTo(-4, -17.4, 20, -18);
  ctx.quadraticCurveTo(2, -25.4, -19.5, -16.8);
  ctx.closePath();
  ctx.fill();
}

/**
 * Face painted in a flat front projection: determined dark eyes, furrowed brows, closed mouth,
 * flushed cheeks and sweat. Canvas centre is the head centre; one unit is one millimetre.
 */
export function createFaceTexture(): THREE.CanvasTexture {
  const size = 1024;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = KIT.SKIN;
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / (FACE_HALF_SPAN * 2000), size / (FACE_HALF_SPAN * 2000));

  const blob = (x: number, y: number, r: number, rgb: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  blob(0, -44, 60, '150, 84, 58', 0.4); // helmet shade on the forehead
  blob(0, 104, 48, '150, 84, 58', 0.55); // under the chin
  for (const side of [-1, 1]) {
    blob(side * 43, 24, 21, '214, 98, 76', 0.28); // flushed cheeks
    blob(side * 72, 46, 30, '160, 92, 64', 0.4); // jaw side
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(31, 0);
    ctx.scale(1.12, 1.14);
    paintEye(ctx);
    paintBrow(ctx);
    ctx.restore();
  }
  // Catch-lights sit on the same side of both eyes
  ctx.fillStyle = '#ffffff';
  for (const x of [-34, 28]) {
    ctx.beginPath();
    ctx.arc(x + 1, -4.8, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(120, 62, 42, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  // Furrow between the brows
  ctx.moveTo(-4, -17);
  ctx.lineTo(-2.6, -9);
  ctx.moveTo(4, -17);
  ctx.lineTo(2.6, -9);
  ctx.stroke();

  // Nostrils
  ctx.fillStyle = 'rgba(96, 46, 32, 0.8)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 5.5, 36.5, 2.6, 1.3, side * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lips and firm, slightly down-turned mouth
  ctx.fillStyle = 'rgba(190, 96, 80, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 57, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6d2f26';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-16, 58.4);
  ctx.quadraticCurveTo(-6, 55, 0, 56);
  ctx.quadraticCurveTo(6, 55, 16, 58.4);
  ctx.stroke();
  blob(0, 68, 12, '140, 74, 52', 0.4);

  // Sweat drops
  for (const [x, y, r] of [
    [-50, 10, 1.7],
    [-47, 36, 1.4],
    [53, 14, 1.6],
    [40, 45, 1.4],
    [-24, 72, 1.3],
    [22, -30, 1.4],
  ]) {
    ctx.fillStyle = 'rgba(120, 66, 46, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 0.7, r, r * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 244, 0.9)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.7, r * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTexture(canvas);
}
