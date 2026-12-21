import * as THREE from 'three';

export interface CarModelOptions {
  bodyColor?: number;       // 預設為實車照的鼠尾草薄荷綠 (0xa7c4b5)
  trimColor?: number;       // 防刮輪拱 / 側裙 / 後保桿深灰黑
  accentColor?: number;     // 金屬飾條
  enableUnderglow?: boolean;
}

export interface CarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheels: {
    fl: THREE.Object3D;
    fr: THREE.Object3D;
    rl: THREE.Object3D;
    rr: THREE.Object3D;
  };
  brakeMaterial: THREE.MeshStandardMaterial;
  headlightMaterial: THREE.MeshStandardMaterial;
  setBrakeIntensity: (amount: number) => void;
  setBodyColor: (hex: number) => void;
}

function createFrontPlateTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5f7f9';
  ctx.fillRect(0, 0, 256, 112);

  ctx.fillStyle = '#2e7d4f';
  ctx.fillRect(0, 0, 256, 12);
  ctx.strokeStyle = '#22262a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 106);

  ctx.fillStyle = '#14181d';
  ctx.font = 'bold 48px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sleek matte-black rear "BRIA" plate matching the official Foxtron Bria rear render.
 */
function createRearBriaPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e1114';
  ctx.fillRect(0, 0, 256, 112);

  ctx.strokeStyle = '#2a3038';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 104);

  ctx.fillStyle = '#eef3f7';
  ctx.font = '600 40px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B R I A', 128, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * High-resolution dedicated Foxtron (鴻華先進) illuminated center emblem texture:
 * Iconic 45°-tilted pixel-dot "F" chevron in blazing crisp white LED diamonds
 * inside a gloss-black center bezel module (matching the real Foxtron Bria / Model B!).
 */
function createFoxtronEmblemTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const size = 256;
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = size;
  baseCanvas.height = size;
  const ctx = baseCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const ectx = emCanvas.getContext('2d')!;

  // Pure gloss-black center badge housing with crisp vertical module seams
  ctx.fillStyle = '#080a0d';
  ctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Subtle vertical specular bezel edges framing the center emblem module
  const leftEdge = ctx.createLinearGradient(0, 0, 14, 0);
  leftEdge.addColorStop(0, '#040507');
  leftEdge.addColorStop(0.5, '#3b434d');
  leftEdge.addColorStop(1, '#080a0d');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 14, size);

  const rightEdge = ctx.createLinearGradient(size - 14, 0, size, 0);
  rightEdge.addColorStop(0, '#080a0d');
  rightEdge.addColorStop(0.5, '#3b434d');
  rightEdge.addColorStop(1, '#040507');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(size - 14, 0, 14, size);

  // Subtle top & bottom dark glossy trim lips
  ctx.fillStyle = '#1b2026';
  ctx.fillRect(10, 4, size - 20, 4);
  ctx.fillRect(10, size - 8, size - 20, 4);

  // Official Foxtron 45°-tilted pixel-dot "F" grid coordinates (a = up-right ↗, b = down-right ↘)
  const dots: Array<[number, number]> = [];
  // Upper arm (top bar of F, 2 rows wide, length 7)
  for (let a = 0; a <= 6; a++) dots.push([a, 0]);
  for (let a = 1; a <= 6; a++) dots.push([a, 1]);
  // Lower stem (vertical stem of F, 2 columns wide, length 8)
  for (let b = 1; b <= 7; b++) dots.push([0, b]);
  for (let b = 2; b <= 7; b++) dots.push([1, b]);
  // Middle bar of F (2 rows wide, crisp dark diagonal channel separating from top arm & lower stem)
  dots.push([2, 3], [3, 3], [4, 3]);
  dots.push([2, 4], [3, 4]);

  const angle = (49 * Math.PI) / 180;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const step = 18.4;
  const originX = 72;
  const originY = 122;
  const dotRadius = 5.2;

  const drawDots = (target: CanvasRenderingContext2D, isEmissive: boolean) => {
    target.save();
    target.shadowColor = isEmissive ? 'rgba(255, 255, 255, 0.75)' : 'rgba(215, 238, 255, 0.7)';
    target.shadowBlur = isEmissive ? 3.5 : 2.5;
    target.fillStyle = '#ffffff';

    for (const [a, b] of dots) {
      const px = originX + (a + b) * cosA * step;
      const py = originY + (b - a) * sinA * step;

      target.save();
      target.translate(px, py);
      target.rotate(Math.PI / 4);
      target.beginPath();
      target.roundRect(-dotRadius, -dotRadius, dotRadius * 2, dotRadius * 2, 1.8);
      target.fill();
      target.restore();
    }
    target.restore();
  };

  drawDots(ctx, false);
  drawDots(ectx, true);

  const map = new THREE.CanvasTexture(baseCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 8;
  return { map, emissiveMap };
}

/**
 * Signature Foxtron Bria rear taillight bar:
 * - Full-width glowing crimson LED blade (split cleanly around the dedicated center Foxtron emblem)
 * - Outer left/right wedge pixel-matrix LED dot clusters
 */
function createRearTaillightTexture(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 160;

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = w;
  baseCanvas.height = h;
  const ctx = baseCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const ectx = emCanvas.getContext('2d')!;

  // Smoked gloss-black taillight housing
  ctx.fillStyle = '#090b0e';
  ctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Subtle horizontal housing highlight line
  ctx.fillStyle = '#1f2329';
  ctx.fillRect(0, 14, w, 4);

  // Main full-width horizontal LED blade (split cleanly around center Foxtron badge module)
  const drawRedRect = (x: number, y: number, rw: number, rh: number, bright = 1.0) => {
    const r = Math.round(255 * bright);
    const g = Math.round(38 * bright);
    const b = Math.round(28 * bright);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, rw, rh);
    ectx.fillStyle = `rgb(${r},${g},${b})`;
    ectx.fillRect(x, y, rw, rh);
  };

  // Left & right continuous LED light blade (clean margin around dedicated center Foxtron badge)
  drawRedRect(16, 40, 444, 22, 1.0);
  drawRedRect(564, 40, 444, 22, 1.0);

  // Outer left & right pixel-matrix LED clusters (matching the signature Bria tail dots)
  const dotRows = 4;
  const dotCols = 7;
  for (const isRight of [false, true]) {
    for (let r = 0; r < dotRows; r++) {
      // Taper dot count on lower rows for aggressive wedge shape
      const colsInRow = dotCols - r;
      for (let c = 0; c < colsInRow; c++) {
        const dotW = 14;
        const dotH = 11;
        const gapX = 21;
        const gapY = 19;
        const x = isRight
          ? w - 28 - c * gapX - dotW
          : 28 + c * gapX;
        const y = 74 + r * gapY;
        const intensity = 0.85 + (1 - r / dotRows) * 0.15;
        drawRedRect(x, y, dotW, dotH, intensity);
      }
    }
  }

  // Subtle lower dark trim edge separating light bar from tailgate
  ctx.fillStyle = '#14171c';
  ctx.fillRect(180, 74, w - 360, 86);

  const map = new THREE.CanvasTexture(baseCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 4;
  return { map, emissiveMap };
}

/**
 * Draws a razor-sharp geometric wide chrome Foxtron wordmark letter ("F O X T R O N")
 * with high-contrast dark-chrome bevels so it reads cleanly against both sage-mint and white paint.
 */
function drawFoxtronChromeLetter(
  ctx: CanvasRenderingContext2D,
  letter: string,
  cx: number,
  cy: number,
  lw: number,
  lh: number
): void {
  const x0 = cx - lw * 0.5;
  const x1 = cx + lw * 0.5;
  const y0 = cy - lh * 0.5;
  const y1 = cy + lh * 0.5;
  const strokeW = lh * 0.24;
  const r = lh * 0.22;

  const trace = () => {
    ctx.beginPath();
    switch (letter) {
      case 'F':
        // Sleek open geometric F matching the official Foxtron badge
        ctx.moveTo(x1, y0);
        ctx.lineTo(x0 + r, y0);
        ctx.quadraticCurveTo(x0, y0, x0, y0 + r);
        ctx.lineTo(x0, y1);
        ctx.moveTo(x0 + strokeW * 0.35, cy + lh * 0.02);
        ctx.lineTo(x1 - lw * 0.12, cy + lh * 0.02);
        break;
      case 'O':
        ctx.roundRect(x0, y0, lw, lh, r * 1.15);
        break;
      case 'X':
        ctx.moveTo(x0 + lw * 0.06, y0);
        ctx.lineTo(x1 - lw * 0.06, y1);
        ctx.moveTo(x1 - lw * 0.06, y0);
        ctx.lineTo(x0 + lw * 0.06, y1);
        break;
      case 'T':
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y0);
        ctx.moveTo(cx, y0);
        ctx.lineTo(cx, y1);
        break;
      case 'R':
        ctx.moveTo(x0, y1);
        ctx.lineTo(x0, y0);
        ctx.lineTo(x1 - r, y0);
        ctx.quadraticCurveTo(x1, y0, x1, y0 + r);
        ctx.lineTo(x1, cy - lh * 0.02);
        ctx.quadraticCurveTo(x1, cy + lh * 0.08, x1 - r, cy + lh * 0.08);
        ctx.lineTo(x0, cy + lh * 0.08);
        ctx.moveTo(cx + lw * 0.08, cy + lh * 0.08);
        ctx.lineTo(x1 - lw * 0.04, y1);
        break;
      case 'N':
        ctx.moveTo(x0, y1);
        ctx.lineTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x1, y0);
        break;
    }
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Crisp dark cast drop shadow for 3D raised metal badge depth
  ctx.save();
  ctx.translate(2.5, 4.5);
  ctx.strokeStyle = 'rgba(10, 14, 16, 0.72)';
  ctx.lineWidth = strokeW + 3.5;
  trace();
  ctx.stroke();
  ctx.restore();

  // 2. Dark gunmetal-chrome outer bevel (high contrast against light paint!)
  ctx.strokeStyle = '#252c33';
  ctx.lineWidth = strokeW + 3.2;
  trace();
  ctx.stroke();

  // 3. Gleaming brushed silver-chrome metallic face gradient
  const grad = ctx.createLinearGradient(0, y0, 0, y1);
  grad.addColorStop(0.0, '#f4f8fb');
  grad.addColorStop(0.42, '#c5d0d8');
  grad.addColorStop(0.55, '#59636c');
  grad.addColorStop(0.85, '#cfd9e0');
  grad.addColorStop(1.0, '#eef4f8');
  ctx.strokeStyle = grad;
  ctx.lineWidth = strokeW * 0.84;
  trace();
  ctx.stroke();

  ctx.restore();
}

/**
 * High-resolution transparent tailgate decal overlay (crisp geometric chrome "F O X T R O N"
 * lettering, recessed hatch shutline seam, and lower-right trim badge) so body color stays dynamic!
 */
function createTailgateDecalTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Subtle recessed tailgate U-shaped shutline crease (starts cleanly below the taillight bar)
  ctx.strokeStyle = 'rgba(18, 26, 24, 0.48)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(260, 12);
  ctx.lineTo(310, 520);
  ctx.quadraticCurveTo(328, 590, 410, 594);
  ctx.lineTo(1638, 594);
  ctx.quadraticCurveTo(1720, 590, 1738, 520);
  ctx.lineTo(1788, 12);
  ctx.stroke();

  // Subtle specular highlight right above the bottom crease
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(410, 584);
  ctx.lineTo(1638, 584);
  ctx.stroke();

  // Iconic crisp wide chrome "F O X T R O N" tailgate lettering right below the taillight bar!
  const letters = ['F', 'O', 'X', 'T', 'R', 'O', 'N'];
  const spacing = 138;
  const startX = w * 0.5 - ((letters.length - 1) * spacing) * 0.5;
  const letterY = 148;
  for (let i = 0; i < letters.length; i++) {
    drawFoxtronChromeLetter(ctx, letters[i], startX + i * spacing, letterY, 68, 56);
  }

  // Lower-right subtle silver trim badge bar
  ctx.fillStyle = 'rgba(20, 28, 26, 0.48)';
  ctx.fillRect(1444, 480, 188, 30);
  ctx.fillStyle = '#d4dee2';
  ctx.fillRect(1440, 476, 188, 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Signature Foxtron Bria C-pillar metallic aero panel with fading pixel-matrix dots!
 */
function createCPillarPixelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Metallic slate-grey C-pillar aero base
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#7c868a');
  grad.addColorStop(0.5, '#636c70');
  grad.addColorStop(1, '#485054');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Iconic horizontal fading pixel-matrix pattern (dense at front edge, fading toward rear)
  const rows = 9;
  const cols = 8;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const fade = 1 - c / cols;
      // Pseudo-random organic scatter toward the trailing edge matching the official render
      const hash = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
      const frac = hash - Math.floor(hash);
      if (c >= 4 && frac > fade * 1.35) continue;

      const size = Math.max(5, Math.round(13 * (0.45 + fade * 0.55)));
      const x = 22 + c * 26;
      const y = 26 + r * 23;
      ctx.fillStyle = `rgba(22, 26, 30, ${(0.55 + fade * 0.4).toFixed(2)})`;
      ctx.fillRect(x, y, size, size);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rear hatch glass texture with subtle horizontal defroster lines & dark ceramic border.
 */
function createRearGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#141c24');
  grad.addColorStop(0.45, '#1d2933');
  grad.addColorStop(1, '#10161d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle amber/grey defroster wires
  ctx.strokeStyle = 'rgba(140, 155, 165, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 36; y <= 216; y += 18) {
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.lineTo(470, y);
    ctx.stroke();
  }

  // Gloss black ceramic frit border
  ctx.strokeStyle = '#090c10';
  ctx.lineWidth = 26;
  ctx.strokeRect(10, 10, 492, 236);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Directional 5-blade two-tone EV aero alloy wheel face matching the official Foxtron Bria render.
 */
function createAeroRimTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Dark gunmetal inner wheel face
  ctx.fillStyle = '#1e2227';
  ctx.fillRect(0, 0, size, size);

  // Outer machined alloy ring
  ctx.strokeStyle = '#d4dce2';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.stroke();

  // 5 directional geometric aero blades (machined silver + slate inserts)
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i / 5) * Math.PI * 2);

    // Dark recessed aero pocket
    ctx.fillStyle = '#13161a';
    ctx.beginPath();
    ctx.moveTo(18, -10);
    ctx.lineTo(106, -42);
    ctx.lineTo(106, 8);
    ctx.lineTo(24, 16);
    ctx.closePath();
    ctx.fill();

    // Brushed metallic triangular aero insert
    ctx.fillStyle = '#6f7982';
    ctx.beginPath();
    ctx.moveTo(30, -14);
    ctx.lineTo(104, -36);
    ctx.lineTo(96, -2);
    ctx.closePath();
    ctx.fill();

    // Crisp machined silver directional spoke blade
    ctx.fillStyle = '#e0e7ec';
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.lineTo(112, -52);
    ctx.lineTo(116, -34);
    ctx.lineTo(24, 12);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // Center lug ring & Foxtron hub cap
  ctx.fillStyle = '#252a30';
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8d1d8';
  ctx.lineWidth = 3;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrilleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111418';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#272d34';
  ctx.lineWidth = 2;

  const step = 12;
  for (let y = -step; y < 64 + step; y += step) {
    for (let x = -step; x < 128 + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y);
      ctx.lineTo(x + step, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper to extrude a 2D (z, y) side-view THREE.Shape along the X axis
 * so that local -Z is front, +Z is rear, +Y is up, and X is centered on 0.
 */
function extrudeSideProfile(
  shape: THREE.Shape,
  width: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments = 4
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 16,
  });

  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/**
 * Sculpted lower body geometry matching the Foxtron Bria's sleek aero crossover stance,
 * with athletic rear haunches and cleanly shaped tailgate plane.
 */
function buildSculptedBodyGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-2.06, 0.28);
  // Front lower chin & shark-nose bumper
  s.quadraticCurveTo(-2.18, 0.36, -2.18, 0.62);
  // Upper nose curving smoothly onto the low aero hood
  s.quadraticCurveTo(-2.16, 0.78, -1.90, 0.84);
  s.quadraticCurveTo(-1.45, 0.91, -1.06, 0.96);
  // Dynamic rising beltline along the doors into muscular rear haunches
  s.lineTo(0.45, 1.03);
  s.quadraticCurveTo(1.38, 1.07, 1.90, 1.05);
  // Rear tailgate shelf & subtle vertical ducktail lip
  s.quadraticCurveTo(2.10, 1.01, 2.13, 0.86);
  s.lineTo(2.14, 0.52);
  s.quadraticCurveTo(2.12, 0.36, 1.98, 0.28);
  // Flat underbody
  s.lineTo(-2.06, 0.28);

  const geo = extrudeSideProfile(s, 1.58, 0.16, 0.11, 4);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Front nose aerodynamic taper
    if (z < -1.35) {
      const t = THREE.MathUtils.clamp((-1.35 - z) / 0.92, 0, 1);
      x *= 1 - t * t * 0.16;
    }
    // Muscular rear fender flare around rear axle (z ~ 1.1..1.55)
    if (z > 0.75 && z < 1.85 && y > 0.45 && y < 1.05) {
      const flareZ = Math.sin(THREE.MathUtils.clamp((z - 0.75) / 1.1, 0, 1) * Math.PI);
      x *= 1 + flareZ * 0.032;
    }
    // Subtle rear corner wrap-in
    if (z > 1.65) {
      const t = THREE.MathUtils.clamp((z - 1.65) / 0.65, 0, 1);
      x *= 1 - t * t * 0.09;
    }
    // Gentle inward shoulder curve above beltline
    if (y > 0.78) {
      const t = THREE.MathUtils.clamp((y - 0.78) / 0.45, 0, 1);
      x *= 1 - t * 0.075;
    }
    // Tuck lower rocker panel slightly inward
    if (y < 0.38) {
      const t = THREE.MathUtils.clamp((0.38 - y) / 0.20, 0, 1);
      x *= 1 - t * 0.055;
    }

    pos.setX(i, x);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted fastback panoramic greenhouse matching the Foxtron Bria's sleek coupe-SUV roofline.
 */
function buildGreenhouseGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.12, 0.90);
  s.quadraticCurveTo(-0.72, 1.24, -0.26, 1.46);
  s.quadraticCurveTo(0.32, 1.53, 1.04, 1.46);
  s.lineTo(1.42, 1.42);
  // Crisp angled rear hatch glass slope
  s.lineTo(1.94, 1.02);
  s.lineTo(1.88, 0.92);
  s.lineTo(-1.12, 0.90);

  const geo = extrudeSideProfile(s, 1.28, 0.12, 0.07, 4);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const h = THREE.MathUtils.clamp((y - 0.90) / 0.62, 0, 1);
    x *= 1 - h * 0.21;

    if (z < -0.60) {
      const t = THREE.MathUtils.clamp((-0.60 - z) / 0.65, 0, 1);
      x *= 1 - t * 0.08;
    }
    if (z > 1.25) {
      const t = THREE.MathUtils.clamp((z - 1.25) / 0.82, 0, 1);
      x *= 1 - t * 0.11;
    }

    pos.setX(i, x);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sleek roof edge rails framing the black panoramic glass roof.
 */
function buildRoofArchGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.97, -1.06),
    new THREE.Vector3(0, 1.28, -0.60),
    new THREE.Vector3(0, 1.49, -0.15),
    new THREE.Vector3(0, 1.53, 0.45),
    new THREE.Vector3(0, 1.48, 1.12),
    new THREE.Vector3(0, 1.44, 1.46),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.048, 8, false);
}

/**
 * Detailed two-tone directional 5-blade EV aero alloy wheel + rounded rubber tire.
 */
function buildAlloyWheelMesh(
  tireMat: THREE.Material,
  rimFaceMat: THREE.Material,
  rimEdgeMat: THREE.Material,
  discMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();

  // Tire tread
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Rounded tire sidewalls
  const sidewallGeo = new THREE.TorusGeometry(0.30, 0.056, 10, 24);
  sidewallGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sidewallGeo, tireMat);
    sw.position.x = side * 0.094;
    wheel.add(sw);
  }

  // Machined alloy outer lip rings
  const rimRingGeo = new THREE.TorusGeometry(0.248, 0.018, 8, 24);
  rimRingGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(rimRingGeo, rimEdgeMat);
    ring.position.x = side * 0.12;
    wheel.add(ring);
  }

  // Inner barrel
  const barrelGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.21, 20);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, discMat);
  wheel.add(barrel);

  // Two-tone directional 5-blade aero face discs (left & right faces)
  const faceGeo = new THREE.CircleGeometry(0.245, 24);
  const outerFace = new THREE.Mesh(faceGeo, rimFaceMat);
  outerFace.rotation.y = Math.PI / 2;
  outerFace.position.x = 0.118;
  wheel.add(outerFace);

  const innerFace = new THREE.Mesh(faceGeo, rimFaceMat);
  innerFace.rotation.y = -Math.PI / 2;
  innerFace.position.x = -0.118;
  wheel.add(innerFace);

  return wheel;
}

export function createFoxtronBriaRig(options: CarModelOptions = {}): CarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Signature Foxtron Bria Sage Mint / Pale Celadon Green pearlescent paint
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: options.bodyColor ?? 0xa7c4b5,
    metalness: 0.26,
    roughness: 0.24,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });

  const trimMaterial = new THREE.MeshStandardMaterial({
    color: options.trimColor ?? 0x22262b,
    metalness: 0.18,
    roughness: 0.62,
  });

  const glossBlackMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0f1216,
    metalness: 0.35,
    roughness: 0.14,
    clearcoat: 0.92,
  });

  const grilleMaterial = new THREE.MeshStandardMaterial({
    map: createGrilleTexture(),
    roughness: 0.65,
    metalness: 0.2,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xd8dfe5,
    metalness: 0.78,
    roughness: 0.22,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0d141c,
    metalness: 0.25,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f7ff,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  // High-detail Foxtron Bria pixel-matrix taillight material
  const taillightMaps = createRearTaillightTexture();
  const brakeMaterial = new THREE.MeshStandardMaterial({
    map: taillightMaps.map,
    emissive: 0xffffff,
    emissiveMap: taillightMaps.emissiveMap,
    emissiveIntensity: 1.15,
    roughness: 0.14,
    metalness: 0.2,
  });

  // Separate crisp red material for CHMSL (3rd brake light) & side wrap tips
  const chmslMaterial = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1616,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  const reflectorMaterial = new THREE.MeshStandardMaterial({
    color: 0xc91e1e,
    emissive: 0x991111,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });

  // =========================================================================
  // 1. SCULPTED MAIN BODY & PANORAMIC FASTBACK GREENHOUSE
  // =========================================================================
  const mainBody = new THREE.Mesh(buildSculptedBodyGeometry(), bodyMaterial);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  const cabin = new THREE.Mesh(buildGreenhouseGeometry(), glassMaterial);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  bodyGroup.add(cabin);

  // Sleek dark metallic roof rails flanking the panoramic glass roof
  const archGeo = buildRoofArchGeometry();
  for (const side of [-1, 1]) {
    const arch = new THREE.Mesh(archGeo, glossBlackMaterial);
    arch.position.x = side * 0.60;
    arch.castShadow = true;
    bodyGroup.add(arch);
  }

  // Signature Foxtron Bria C-Pillar Aero Fin with fading Pixel-Matrix Graphic!
  const cPillarMat = new THREE.MeshPhysicalMaterial({
    map: createCPillarPixelTexture(),
    metalness: 0.42,
    roughness: 0.28,
    clearcoat: 0.7,
  });
  const cPillarGeo = new THREE.BoxGeometry(0.06, 0.38, 0.56);
  for (const side of [-1, 1]) {
    const cPillar = new THREE.Mesh(cPillarGeo, cPillarMat);
    cPillar.position.set(side * 0.66, 1.24, 1.38);
    cPillar.rotation.z = side * 0.32;
    cPillar.rotation.y = side * -0.14;
    cPillar.rotation.x = 0.08;
    cPillar.castShadow = true;
    bodyGroup.add(cPillar);
  }

  // =========================================================================
  // 2. HIGH-DETAIL REAR FASCIA (Main player camera view!)
  // =========================================================================

  // 2a. Recessed tinted rear hatch window with subtle defroster wires
  const rearGlassMat = new THREE.MeshPhysicalMaterial({
    map: createRearGlassTexture(),
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const rearWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.52), rearGlassMat);
  rearWindow.position.set(0, 1.24, 1.76);
  rearWindow.rotation.x = -0.74;
  bodyGroup.add(rearWindow);

  // Rear windshield wiper arm & blade resting horizontally on lower-right of rear glass
  const wiperPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.04, 8), glossBlackMaterial);
  wiperPivot.rotation.x = Math.PI / 2 - 0.74;
  wiperPivot.position.set(0.06, 1.11, 1.91);
  bodyGroup.add(wiperPivot);

  const wiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.022, 0.022), glossBlackMaterial);
  wiperArm.position.set(0.24, 1.12, 1.91);
  wiperArm.rotation.z = 0.06;
  bodyGroup.add(wiperArm);

  // 2b. Wrap-around Gloss-Black Roof Rear Spoiler + Side Aero Fins + 3rd Brake Light (CHMSL)
  const roofSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.075, 0.34), glossBlackMaterial);
  roofSpoiler.position.set(0, 1.45, 1.47);
  roofSpoiler.rotation.x = 0.14;
  roofSpoiler.castShadow = true;
  bodyGroup.add(roofSpoiler);

  // Gloss-black side spoiler blades framing the rear window edges
  for (const side of [-1, 1]) {
    const sideFin = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.10), glossBlackMaterial);
    sideFin.position.set(side * 0.62, 1.24, 1.75);
    sideFin.rotation.x = -0.74;
    sideFin.rotation.z = side * 0.12;
    bodyGroup.add(sideFin);
  }

  // Slim high-mount 3rd brake light tucked under center of roof spoiler
  const chmsl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.022, 0.03), chmslMaterial);
  chmsl.position.set(0, 1.415, 1.63);
  bodyGroup.add(chmsl);

  // 2c. Signature Full-Width Pixel-Matrix Taillight Assembly
  // Outer smoked housing block
  const rearLightHousing = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.18, 0.12), glossBlackMaterial);
  rearLightHousing.position.set(0, 0.90, 2.20);
  bodyGroup.add(rearLightHousing);

  // Crisp front-facing emissive LED taillight bar + pixel matrix
  const rearLightFace = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.17), brakeMaterial);
  rearLightFace.position.set(0, 0.90, 2.263);
  bodyGroup.add(rearLightFace);

  // Dedicated high-resolution illuminated Foxtron pixel-dot "F" center emblem module
  const foxtronEmblemMaps = createFoxtronEmblemTextures();
  const foxtronEmblemMat = new THREE.MeshPhysicalMaterial({
    map: foxtronEmblemMaps.map,
    emissive: 0xffffff,
    emissiveMap: foxtronEmblemMaps.emissiveMap,
    emissiveIntensity: 1.75,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const rearEmblemBezel = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.142, 0.025), glossBlackMaterial);
  rearEmblemBezel.position.set(0, 0.922, 2.256);
  bodyGroup.add(rearEmblemBezel);

  const rearEmblemFace = new THREE.Mesh(new THREE.PlaneGeometry(0.138, 0.134), foxtronEmblemMat);
  rearEmblemFace.position.set(0, 0.922, 2.271);
  bodyGroup.add(rearEmblemFace);

  // Tiny centered rear-view camera dot directly above the Foxtron emblem (exact photo detail!)
  const rearCameraDot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10), glossBlackMaterial);
  rearCameraDot.rotation.x = Math.PI / 2;
  rearCameraDot.position.set(0, 1.012, 2.238);
  bodyGroup.add(rearCameraDot);

  // Side-wrapping outer red LED corner lenses (visible at 3/4 drift angles!)
  for (const side of [-1, 1]) {
    const cornerHousing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.17, 0.24), glossBlackMaterial);
    cornerHousing.position.set(side * 0.825, 0.90, 2.10);
    cornerHousing.rotation.y = side * -0.14;
    bodyGroup.add(cornerHousing);

    const cornerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.22), chmslMaterial);
    cornerGlow.position.set(side * 0.852, 0.94, 2.10);
    cornerGlow.rotation.y = side * -0.14;
    bodyGroup.add(cornerGlow);
  }

  // 2d. Tailgate Decal ("F O X T R O N" spaced silver badge + recessed hatch crease)
  const tailgateDecalMat = new THREE.MeshStandardMaterial({
    map: createTailgateDecalTexture(),
    transparent: true,
    roughness: 0.3,
    metalness: 0.4,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const tailgateDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.60, 0.36), tailgateDecalMat);
  tailgateDecal.position.set(0, 0.63, 2.258);
  bodyGroup.add(tailgateDecal);

  // 2e. Vertical Side Aero Air-Curtain Vents directly beneath the outer pixel taillights
  for (const side of [-1, 1]) {
    const rearVent = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.07), glossBlackMaterial);
    rearVent.position.set(side * 0.79, 0.69, 2.21);
    rearVent.rotation.y = side * -0.22;
    rearVent.rotation.z = side * -0.06;
    bodyGroup.add(rearVent);
  }

  // 2f. Sculpted Arched Two-Tone Rear Bumper, Silver Trim, Diffuser Fins & Red Reflectors
  // Main arched dark-grey lower rear bumper fascia
  const rearBumperUpper = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.20, 0.16), trimMaterial);
  rearBumperUpper.position.set(0, 0.39, 2.18);
  bodyGroup.add(rearBumperUpper);

  // Subtle curved center bumper arch (rises higher in center like the official render)
  const bumperArch = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.11, 0.15), trimMaterial);
  bumperArch.position.set(0, 0.49, 2.18);
  bodyGroup.add(bumperArch);

  // Sleek light-grey/silver horizontal lower accent bar across rear bumper
  const rearAccentBar = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.042, 0.08), accentMaterial);
  rearAccentBar.position.set(0, 0.31, 2.24);
  bodyGroup.add(rearAccentBar);

  // Lower dark rear aero diffuser + 4 vertical diffuser strakes
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 0.18), glossBlackMaterial);
  rearDiffuser.position.set(0, 0.24, 2.14);
  bodyGroup.add(rearDiffuser);

  const finGeo = new THREE.BoxGeometry(0.028, 0.09, 0.14);
  for (const fx of [-0.42, -0.15, 0.15, 0.42]) {
    const fin = new THREE.Mesh(finGeo, trimMaterial);
    fin.position.set(fx, 0.22, 2.19);
    bodyGroup.add(fin);
  }

  // Dual slim horizontal red rear reflectors on left & right lower corners
  for (const side of [-1, 1]) {
    const refl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.04), reflectorMaterial);
    refl.position.set(side * 0.62, 0.34, 2.255);
    refl.rotation.y = side * -0.12;
    bodyGroup.add(refl);
  }

  // Recessed black license plate pocket + crisp "BRIA" rear show plate
  const platePocket = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.20, 0.04), glossBlackMaterial);
  platePocket.position.set(0, 0.44, 2.25);
  bodyGroup.add(platePocket);

  const rearPlateMat = new THREE.MeshStandardMaterial({
    map: createRearBriaPlateTexture(),
    roughness: 0.25,
    metalness: 0.15,
  });
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.16, 0.02), rearPlateMat);
  rearPlate.position.set(0, 0.44, 2.272);
  bodyGroup.add(rearPlate);

  // =========================================================================
  // 3. SIGNATURE FRONT FASCIA & SIDE DETAILS
  // =========================================================================
  const visorBar = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.11, 0.14), glossBlackMaterial);
  visorBar.position.set(0, 0.75, -2.19);
  bodyGroup.add(visorBar);

  const frontLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.036, 0.05), headlightMaterial);
  frontLightBar.position.set(0, 0.76, -2.25);
  bodyGroup.add(frontLightBar);

  // Matching crisp illuminated Foxtron center emblem on front visor bar
  const frontEmblemBezel = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.135, 0.025), glossBlackMaterial);
  frontEmblemBezel.position.set(0, 0.755, -2.266);
  bodyGroup.add(frontEmblemBezel);

  const frontEmblemFace = new THREE.Mesh(new THREE.PlaneGeometry(0.138, 0.128), foxtronEmblemMat);
  frontEmblemFace.position.set(0, 0.755, -2.280);
  frontEmblemFace.rotation.y = Math.PI;
  bodyGroup.add(frontEmblemFace);

  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.12), glossBlackMaterial);
    housing.position.set(side * 0.66, 0.65, -2.18);
    housing.rotation.y = side * -0.18;
    bodyGroup.add(housing);

    const projector = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.05), headlightMaterial);
    projector.position.set(side * 0.68, 0.66, -2.23);
    projector.rotation.y = side * -0.18;
    bodyGroup.add(projector);
  }

  const lowerGrille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.25, 0.12), grilleMaterial);
  lowerGrille.position.set(0, 0.39, -2.18);
  lowerGrille.rotation.x = 0.12;
  bodyGroup.add(lowerGrille);

  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 0.16), trimMaterial);
  frontSplitter.position.set(0, 0.25, -2.18);
  bodyGroup.add(frontSplitter);

  const frontPlateMat = new THREE.MeshStandardMaterial({
    map: createFrontPlateTexture('EBH-9253'),
    roughness: 0.35,
  });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.02), frontPlateMat);
  frontPlate.position.set(0, 0.37, -2.26);
  frontPlate.rotation.x = 0.08;
  bodyGroup.add(frontPlate);

  // Gloss-Black Wheel Arch Claddings
  const archRingGeo = new THREE.TorusGeometry(0.42, 0.048, 8, 18, Math.PI * 1.06);
  archRingGeo.rotateY(Math.PI / 2);

  const wheelArchPositions: [number, number][] = [
    [-0.90, -1.36],
    [0.90, -1.36],
    [-0.90, 1.34],
    [0.90, 1.34],
  ];
  for (const [ax, az] of wheelArchPositions) {
    const fenderArch = new THREE.Mesh(archRingGeo, glossBlackMaterial);
    fenderArch.position.set(ax, 0.36, az);
    fenderArch.rotation.x = -0.03;
    bodyGroup.add(fenderArch);
  }

  // Sculpted side rocker skirts with the signature rear upward kick accent
  const sideSkirtGeo = new THREE.BoxGeometry(0.08, 0.12, 2.05);
  const kickAccentGeo = new THREE.BoxGeometry(0.09, 0.08, 0.46);
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(sideSkirtGeo, trimMaterial);
    skirt.position.set(side * 0.91, 0.27, -0.02);
    bodyGroup.add(skirt);

    // Signature upward kink in black door cladding right ahead of rear wheel arch
    const kick = new THREE.Mesh(kickAccentGeo, glossBlackMaterial);
    kick.position.set(side * 0.915, 0.36, 0.72);
    kick.rotation.x = -0.26;
    bodyGroup.add(kick);

    // Flush recessed door handles (front & rear doors)
    for (const hz of [-0.18, 0.62]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, 0.17), glossBlackMaterial);
      handle.position.set(side * 0.915, 0.87, hz);
      bodyGroup.add(handle);
    }

    // Sleek sculpted side mirrors
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), glossBlackMaterial);
    mirrorStem.position.set(side * 0.89, 1.01, -0.62);
    bodyGroup.add(mirrorStem);

    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.15), bodyMaterial);
    mirrorCap.position.set(side * 0.99, 1.04, -0.58);
    mirrorCap.rotation.y = side * -0.15;
    mirrorCap.castShadow = true;
    bodyGroup.add(mirrorCap);
  }

  // =========================================================================
  // 4. DIRECTIONAL 5-BLADE AERO ALLOY WHEELS & FRONT STEERING PIVOTS
  // =========================================================================
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.86 });
  const rimFaceMat = new THREE.MeshStandardMaterial({
    map: createAeroRimTexture(),
    metalness: 0.72,
    roughness: 0.26,
  });
  const rimEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8de,
    metalness: 0.85,
    roughness: 0.2,
  });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x22262c, metalness: 0.6, roughness: 0.5 });

  const makeWheel = () => buildAlloyWheelMesh(tireMat, rimFaceMat, rimEdgeMat, discMat);

  const frontLeftSteer = new THREE.Group();
  frontLeftSteer.position.set(-0.88, 0.36, -1.36);
  const fl = makeWheel();
  frontLeftSteer.add(fl);

  const frontRightSteer = new THREE.Group();
  frontRightSteer.position.set(0.88, 0.36, -1.36);
  const fr = makeWheel();
  frontRightSteer.add(fr);

  const rl = makeWheel();
  rl.position.set(-0.88, 0.36, 1.34);

  const rr = makeWheel();
  rr.position.set(0.88, 0.36, 1.34);

  root.add(frontLeftSteer, frontRightSteer, rl, rr);

  return {
    root,
    bodyGroup,
    frontLeftSteer,
    frontRightSteer,
    wheels: { fl, fr, rl, rr },
    brakeMaterial,
    headlightMaterial,
    setBrakeIntensity(amount: number) {
      const clamped = THREE.MathUtils.clamp(amount, 0, 1);
      brakeMaterial.emissiveIntensity = 1.05 + clamped * 2.8;
      chmslMaterial.emissiveIntensity = 0.25 + clamped * 3.4;
    },
    setBodyColor(hex: number) {
      bodyMaterial.color.setHex(hex);
    },
  };
}
