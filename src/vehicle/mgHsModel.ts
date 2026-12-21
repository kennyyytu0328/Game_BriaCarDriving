import * as THREE from 'three';
import { CarModelOptions, CarRig } from './carModel';

/**
 * Chrome octagonal MG badge texture (used on front waterfall grille & rear tailgate).
 */
function createMgBadgeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = 64;
  const cy = 64;
  const r = 56;

  // Metallic dark interior octagon
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#14171c';
  ctx.fill();
  ctx.strokeStyle = '#e6edf2';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Crisp chrome "MG" monogram
  ctx.fillStyle = '#eef4f8';
  ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MG', cx, cy + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Iconic MG HS aggressive gloss-black "Digital Flames / Waterfall" front grille texture.
 */
function createWaterfallGrilleTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b0e';
  ctx.fillRect(0, 0, w, h);

  // Curved vertical waterfall slats radiating slightly outward from center
  for (let i = -11; i <= 11; i++) {
    const xTop = w * 0.5 + i * 21;
    const xMid = w * 0.5 + i * 23.5;
    const xBot = w * 0.5 + i * 19.5;

    ctx.strokeStyle = '#252a32';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(xTop, 10);
    ctx.quadraticCurveTo(xMid, h * 0.52, xBot, h - 10);
    ctx.stroke();

    // Subtle gloss highlight edge
    ctx.strokeStyle = '#3f4752';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xTop + 2, 14);
    ctx.quadraticCurveTo(xMid + 2, h * 0.52, xBot + 2, h - 14);
    ctx.stroke();
  }

  // Gloss black outer bezel frame
  ctx.strokeStyle = '#181c22';
  ctx.lineWidth = 14;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sharp MG HS swept-back LED headlight texture (glowing segmented ice-white DRL eyebrow + twin projectors).
 */
function createHeadlightTexture(isRight: boolean): THREE.CanvasTexture {
  const w = 256;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e1116';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (isRight) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }

  // Upper sleek glowing ice-blue/white LED eyebrow DRL
  const grad = ctx.createLinearGradient(10, 0, w - 10, 0);
  grad.addColorStop(0, '#c8efff');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(1, '#9cdbff');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(12, 16);
  ctx.lineTo(w - 14, 34);
  ctx.lineTo(w - 22, 48);
  ctx.lineTo(18, 30);
  ctx.closePath();
  ctx.fill();

  // Segmented crystal DRL notches along eyebrow
  ctx.fillStyle = '#182430';
  for (let x = 44; x < 175; x += 28) {
    ctx.fillRect(x, 18, 5, 22);
  }

  // Twin bright LED projector lenses below eyebrow
  for (const px of [82, 154]) {
    ctx.fillStyle = '#252d36';
    ctx.beginPath();
    ctx.arc(px, 72, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#eef8ff';
    ctx.beginPath();
    ctx.arc(px, 72, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Silhouette height profile of the authentic MG HS split 3D LED taillight
 * in normalized coordinates:
 * - nx = 0: pointed inner wedge tip (tailgate center side)
 * - nx = 0.49: tailgate split seam (lower edge steps downward into outer belly)
 * - nx = 1: rounded outer corner wrapping onto rear quarter fender
 * - ny = 0: bottom of outer lower belly, ny = 1: top of outer upper crest
 */
const MG_TAILLIGHT_PROFILE_KNOTS: ReadonlyArray<[number, number, number]> = [
  // [nx, yBot, yTop]
  [0.0, 0.50, 0.55],
  [0.04, 0.37, 0.65],
  [0.11, 0.25, 0.73],
  [0.26, 0.21, 0.81],
  [0.46, 0.17, 0.89],
  [0.52, 0.10, 0.91],
  [0.58, 0.03, 0.94],
  [0.74, 0.02, 0.98],
  [0.86, 0.09, 0.99],
  [0.94, 0.24, 0.92],
  [0.985, 0.42, 0.78],
  [1.0, 0.56, 0.64],
];

function evalMgTaillightProfile(nx: number): { yBot: number; yTop: number } {
  const clamped = THREE.MathUtils.clamp(nx, 0, 1);
  const knots = MG_TAILLIGHT_PROFILE_KNOTS;
  for (let i = 0; i < knots.length - 1; i++) {
    const [x0, b0, t0] = knots[i];
    const [x1, b1, t1] = knots[i + 1];
    if (clamped <= x1 || i === knots.length - 2) {
      const u = THREE.MathUtils.clamp((clamped - x0) / Math.max(1e-6, x1 - x0), 0, 1);
      // Smoothstep blending avoids sharp kinks while preventing spline overshoot
      const s = u * u * (3 - 2 * u);
      return {
        yBot: b0 + (b1 - b0) * s,
        yTop: t0 + (t1 - t0) * s,
      };
    }
  }
  return { yBot: 0.56, yTop: 0.64 };
}

/**
 * High-detail MG HS Split Smoked 3D LED Taillight texture (canonical inner->outer layout):
 * - u = 0 (left): pointed inner tailgate tip with twin parallel glowing horizontal LED blades
 * - u = 0.49: crisp dark tailgate split seam
 * - u = 0.50..0.88: sweeping upper & lower S-wave arms merging into a wide bright slanted
 *   vertical inner pillar + parallel tall outer curved vertical LED blade (signature MG HS look!)
 * - Lower outer belly: sleek thin pale-silver reverse/indicator strip nestled under the crimson rim
 */
function createMgTaillightTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 640;
  const h = 288;

  const base = document.createElement('canvas');
  base.width = w;
  base.height = h;
  const ctx = base.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = w;
  em.height = h;
  const ectx = em.getContext('2d')!;

  const X = (u: number) => u * w;
  const Y = (vImg: number) => vImg * h;

  // Deep smoked ruby-black translucent polycarbonate lens base
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0.0, '#1c0307');
  bgGrad.addColorStop(0.45, '#3b070e');
  bgGrad.addColorStop(0.85, '#260408');
  bgGrad.addColorStop(1.0, '#140205');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Warm internal ruby polycarbonate glow spill around the LED light guides
  const addRubySpill = (
    target: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    alpha: number
  ) => {
    target.save();
    target.translate(cx, cy);
    target.scale(1, ry / rx);
    const g = target.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    g.addColorStop(0, `rgba(210, 14, 22, ${alpha})`);
    g.addColorStop(0.55, `rgba(128, 6, 14, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(30, 2, 6, 0)');
    target.fillStyle = g;
    target.beginPath();
    target.arc(0, 0, rx, 0, Math.PI * 2);
    target.fill();
    target.restore();
  };
  addRubySpill(ctx, X(0.28), Y(0.50), w * 0.27, h * 0.30, 0.85);
  addRubySpill(ctx, X(0.70), Y(0.46), w * 0.25, h * 0.44, 0.95);
  addRubySpill(ctx, X(0.90), Y(0.46), w * 0.14, h * 0.36, 0.65);
  // Subtle warm ruby internal lens spill in emissive map so housing feels translucent
  addRubySpill(ectx, X(0.28), Y(0.50), w * 0.24, h * 0.26, 0.22);
  addRubySpill(ectx, X(0.70), Y(0.46), w * 0.22, h * 0.38, 0.28);

  // Subtle internal dark-red optical reflector grooves in upper tailgate & center outer pocket
  ctx.strokeStyle = 'rgba(155, 16, 24, 0.48)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const ux = 0.16 + i * 0.08;
    ctx.beginPath();
    ctx.moveTo(X(ux), Y(0.35));
    ctx.lineTo(X(ux + 0.045), Y(0.24));
    ctx.stroke();
  }
  // 3 subtle horizontal dark-crimson stepped gill fins inside the recessed pocket between the outer arms
  for (let i = 0; i < 3; i++) {
    const gy = Y(0.435 + i * 0.052);
    const gw = w * (0.115 - i * 0.01);
    ctx.fillStyle = 'rgba(180, 16, 24, 0.65)';
    ctx.beginPath();
    ctx.roundRect(X(0.508), gy, gw, 7, 3);
    ctx.fill();

    ectx.fillStyle = 'rgba(92, 6, 10, 0.5)';
    ectx.beginPath();
    ectx.roundRect(X(0.508), gy, gw, 7, 3);
    ectx.fill();
  }

  // Helper to paint multi-pass luminous automotive LED strokes on both albedo and emissive maps
  const drawLedStroke = (
    trace: (c: CanvasRenderingContext2D) => void,
    widthPx: number,
    coreScale = 0.42
  ) => {
    const passes: Array<{
      target: CanvasRenderingContext2D;
      color: string;
      width: number;
      blur: number;
    }> = [
      { target: ctx, color: 'rgba(215, 10, 18, 0.52)', width: widthPx * 2.15, blur: 10 },
      { target: ctx, color: '#ff1b1c', width: widthPx, blur: 2 },
      { target: ctx, color: '#ff5d3b', width: widthPx * 0.62, blur: 0 },
      { target: ctx, color: '#ff9c78', width: Math.max(2, widthPx * coreScale), blur: 0 },
      { target: ectx, color: 'rgba(180, 8, 12, 0.36)', width: widthPx * 1.9, blur: 8 },
      { target: ectx, color: '#ff1818', width: widthPx, blur: 1 },
      { target: ectx, color: '#ff5230', width: widthPx * 0.55, blur: 0 },
      { target: ectx, color: '#ff7d56', width: Math.max(2, widthPx * coreScale * 0.85), blur: 0 },
    ];
    for (const p of passes) {
      p.target.save();
      p.target.lineCap = 'round';
      p.target.lineJoin = 'round';
      p.target.strokeStyle = p.color;
      p.target.lineWidth = p.width;
      p.target.shadowColor = p.color;
      p.target.shadowBlur = p.blur;
      p.target.beginPath();
      trace(p.target);
      p.target.stroke();
      p.target.restore();
    }
  };

  // Helper to paint filled glowing 3D LED light-guide blades (for the bold wide vertical pillars)
  const drawLedPolygon = (
    traceOuter: (c: CanvasRenderingContext2D) => void,
    traceInnerCore: (c: CanvasRenderingContext2D) => void
  ) => {
    for (const isEm of [false, true]) {
      const t = isEm ? ectx : ctx;
      t.save();
      t.shadowColor = isEm ? '#cc0a10' : '#e00e16';
      t.shadowBlur = 16;
      t.fillStyle = isEm ? '#ff1c1c' : '#ff2424';
      t.beginPath();
      traceOuter(t);
      t.closePath();
      t.fill();

      // Hot glowing inner gradient core
      t.shadowBlur = 6;
      t.fillStyle = isEm ? '#ff5c3c' : '#ff7a5c';
      t.beginPath();
      traceInnerCore(t);
      t.closePath();
      t.fill();
      t.restore();
    }
  };

  // 1. INNER TAILGATE TWIN PARALLEL HORIZONTAL LED BLADES (u = 0.045..0.474)
  // Upper horizontal LED blade
  drawLedStroke((c) => {
    c.moveTo(X(0.045), Y(0.425));
    c.quadraticCurveTo(X(0.255), Y(0.422), X(0.472), Y(0.422));
  }, 14.5);

  // Lower horizontal LED blade (parallel, crisp dark ruby gap between them)
  drawLedStroke((c) => {
    c.moveTo(X(0.095), Y(0.585));
    c.quadraticCurveTo(X(0.275), Y(0.600), X(0.472), Y(0.618));
  }, 15.0);

  // 2. OUTER QUARTER-PANEL SWEEPING UPPER & LOWER S-WAVE ARMS (u = 0.498..0.69)
  // Upper S-wave sweeping up from tailgate seam right into top of wide inner vertical pillar
  drawLedStroke((c) => {
    c.moveTo(X(0.498), Y(0.405));
    c.bezierCurveTo(X(0.560), Y(0.388), X(0.605), Y(0.225), X(0.688), Y(0.170));
  }, 15.5);

  // Lower wave sweeping down-right from tailgate seam into bottom of wide inner vertical pillar
  drawLedStroke((c) => {
    c.moveTo(X(0.498), Y(0.622));
    c.bezierCurveTo(X(0.560), Y(0.665), X(0.612), Y(0.708), X(0.665), Y(0.706));
  }, 15.5);

  // 3. WIDE INNER SLANTED VERTICAL PILLAR (Signature MG HS bold glowing 3D rib!)
  drawLedPolygon(
    (c) => {
      c.moveTo(X(0.666), Y(0.160));
      c.quadraticCurveTo(X(0.708), Y(0.138), X(0.740), Y(0.165));
      c.quadraticCurveTo(X(0.722), Y(0.445), X(0.694), Y(0.718));
      c.quadraticCurveTo(X(0.656), Y(0.736), X(0.622), Y(0.710));
      c.quadraticCurveTo(X(0.646), Y(0.435), X(0.666), Y(0.160));
    },
    (c) => {
      c.moveTo(X(0.682), Y(0.188));
      c.lineTo(X(0.722), Y(0.188));
      c.lineTo(X(0.678), Y(0.692));
      c.lineTo(X(0.642), Y(0.692));
    }
  );

  // 4. OUTER SECOND TALL CURVED VERTICAL LED BLADE (Bold parallel outer rib framed inside ruby dome!)
  drawLedPolygon(
    (c) => {
      c.moveTo(X(0.778), Y(0.152));
      c.quadraticCurveTo(X(0.810), Y(0.122), X(0.836), Y(0.155));
      c.quadraticCurveTo(X(0.818), Y(0.445), X(0.782), Y(0.715));
      c.quadraticCurveTo(X(0.752), Y(0.734), X(0.736), Y(0.706));
      c.quadraticCurveTo(X(0.762), Y(0.435), X(0.778), Y(0.152));
    },
    (c) => {
      c.moveTo(X(0.790), Y(0.182));
      c.lineTo(X(0.818), Y(0.182));
      c.lineTo(X(0.770), Y(0.690));
      c.lineTo(X(0.748), Y(0.690));
    }
  );

  // 5. SUBTLE LOWER CRIMSON CRADLE UNDERLINE BELOW THE TWO VERTICAL PILLARS
  drawLedStroke(
    (c) => {
      c.moveTo(X(0.520), Y(0.742));
      c.bezierCurveTo(X(0.625), Y(0.798), X(0.755), Y(0.802), X(0.832), Y(0.735));
    },
    6.5,
    0.3
  );

  // Subtle crimson reflection edge on outer fender wrap lobe (visible from rear-3/4 view!)
  drawLedStroke(
    (c) => {
      c.moveTo(X(0.885), Y(0.24));
      c.quadraticCurveTo(X(0.902), Y(0.48), X(0.865), Y(0.68));
    },
    5.5,
    0.25
  );

  // 6. LOWER OUTER BELLY REVERSE / TURN-SIGNAL FROSTED CLEAR STRIP (matching photo bottom notch!)
  ctx.save();
  ctx.fillStyle = '#0d0204';
  ctx.beginPath();
  ctx.roundRect(X(0.545), Y(0.842), w * 0.230, h * 0.088, 6);
  ctx.fill();

  const revGrad = ctx.createLinearGradient(0, Y(0.855), 0, Y(0.915));
  revGrad.addColorStop(0, '#eef2f6');
  revGrad.addColorStop(0.5, '#c6cfd6');
  revGrad.addColorStop(1, '#8d969e');
  ctx.fillStyle = revGrad;
  ctx.beginPath();
  ctx.roundRect(X(0.558), Y(0.858), w * 0.204, h * 0.048, 4);
  ctx.fill();

  // Subtle dark crimson bottom edge below reverse strip
  ctx.strokeStyle = '#9e1018';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(X(0.550), Y(0.935));
  ctx.lineTo(X(0.772), Y(0.935));
  ctx.stroke();
  ctx.restore();

  // Keep reverse strip dimly neutral in emissive map so it does not glow red
  ectx.fillStyle = '#180c0c';
  ectx.beginPath();
  ectx.roundRect(X(0.558), Y(0.858), w * 0.204, h * 0.048, 4);
  ectx.fill();

  // 7. CRISP VERTICAL TAILGATE SPLIT SEAM (u = 0.485)
  for (const isEm of [false, true]) {
    const t = isEm ? ectx : ctx;
    t.save();
    t.strokeStyle = isEm ? '#000000' : '#080203';
    t.lineWidth = 7;
    t.beginPath();
    t.moveTo(X(0.485), Y(0.08));
    t.lineTo(X(0.485), Y(0.92));
    t.stroke();
    t.restore();
  }

  // 8. GLOSSY DARK SMOKED OUTER PERIMETER BEZEL ALONG SILHOUETTE
  const traceSilhouette = (c: CanvasRenderingContext2D) => {
    const steps = 48;
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const { yTop } = evalMgTaillightProfile(u);
      const px = X(u);
      const py = Y(1 - yTop);
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const { yBot } = evalMgTaillightProfile(u);
      c.lineTo(X(u), Y(1 - yBot));
    }
    c.closePath();
  };

  ctx.save();
  traceSilhouette(ctx);
  ctx.strokeStyle = '#0c0305';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.restore();

  ectx.save();
  traceSilhouette(ectx);
  ectx.strokeStyle = '#000000';
  ectx.lineWidth = 10;
  ectx.stroke();
  ectx.restore();

  const map = new THREE.CanvasTexture(base);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 4;
  return { map, emissiveMap };
}

/**
 * Builds the sculpted 3D curved MG HS taillight assembly (lens + solid dark smoked housing)
 * that tapers to a sharp inner wedge beside the license plate, swells downward on the outer
 * quarter panel, and wraps smoothly around the rear corner onto the fender.
 */
function buildMgTaillightAssembly(
  side: -1 | 1,
  lensMat: THREE.Material,
  housingMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  // Horizontal wrap-around spine (canonical right-side X > 0, mirrored by `side`)
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.245, 0, 2.362), // u = 0.0: pointed inner wedge tip
    new THREE.Vector3(0.375, 0, 2.360), // u = 0.2: inner tailgate
    new THREE.Vector3(0.505, 0, 2.356), // u = 0.4: approaching tailgate split
    new THREE.Vector3(0.650, 0, 2.340), // u = 0.6: outer sweeping arms
    new THREE.Vector3(0.798, 0, 2.288), // u = 0.8: twin tall vertical LED pillars
    new THREE.Vector3(0.874, 0, 2.105), // u = 1.0: flush ruby fender wrap
  ]);

  const yMin = 0.88;
  const yMax = 1.124;
  const ySpan = yMax - yMin;

  const nu = 40;
  const nv = 10;

  const lensPositions: number[] = [];
  const lensUvs: number[] = [];
  const lensIndices: number[] = [];

  // Cache perimeter ring points for solid dark housing extrusion
  const topRimFront: THREE.Vector3[] = [];
  const botRimFront: THREE.Vector3[] = [];
  const spineNormals: Array<{ ox: number; oz: number }> = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();

  for (let i = 0; i <= nu; i++) {
    const nx = i / nu;
    spine.getPoint(nx, pt);
    spine.getTangent(nx, tan);

    // Outward horizontal normal in canonical right-side coordinates: (-tan.z, +tan.x)
    let ox = -tan.z;
    let oz = tan.x;
    const len = Math.hypot(ox, oz) || 1;
    ox /= len;
    oz /= len;
    spineNormals.push({ ox, oz });

    const { yBot, yTop } = evalMgTaillightProfile(nx);
    // Subtle 3D automotive lens dome curvature (minimal at inner point, fuller on outer lobe)
    const domeAmp = (0.008 + 0.016 * Math.sin(nx * Math.PI * 0.82)) * Math.min(1, nx * 4.5 + 0.15);

    for (let j = 0; j <= nv; j++) {
      const t = j / nv;
      const ny = yBot + (yTop - yBot) * t;
      const bulge = Math.sin(t * Math.PI) * domeAmp;

      const vx = side * (pt.x + ox * bulge);
      const vy = yMin + ny * ySpan;
      const vz = pt.z + oz * bulge;

      lensPositions.push(vx, vy, vz);
      // Direct (nx, ny) UV mapping guarantees undistorted horizontal & vertical LED lines
      lensUvs.push(nx, ny);

      if (j === 0) {
        botRimFront.push(new THREE.Vector3(vx, vy - 0.005, vz));
      }
      if (j === nv) {
        topRimFront.push(new THREE.Vector3(vx, vy + 0.005, vz));
      }
    }
  }

  const rowStride = nv + 1;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * rowStride + j;
      const b = (i + 1) * rowStride + j;
      const c = (i + 1) * rowStride + (j + 1);
      const d = i * rowStride + (j + 1);
      if (side > 0) {
        lensIndices.push(a, b, c, a, c, d);
      } else {
        lensIndices.push(a, c, b, a, d, c);
      }
    }
  }

  const lensGeo = new THREE.BufferGeometry();
  lensGeo.setAttribute('position', new THREE.Float32BufferAttribute(lensPositions, 3));
  lensGeo.setAttribute('uv', new THREE.Float32BufferAttribute(lensUvs, 2));
  lensGeo.setIndex(lensIndices);
  lensGeo.computeVertexNormals();

  const lensMesh = new THREE.Mesh(lensGeo, lensMat);
  group.add(lensMesh);

  // Build watertight dark smoked perimeter housing walls extruded inward into the body
  const depth = 0.09;
  const ringFront: THREE.Vector3[] = [];
  const ringBack: THREE.Vector3[] = [];

  for (let i = 0; i <= nu; i++) {
    const f = topRimFront[i];
    const { ox, oz } = spineNormals[i];
    ringFront.push(f);
    ringBack.push(new THREE.Vector3(f.x - side * ox * depth, f.y, f.z - oz * depth));
  }
  for (let i = nu; i >= 0; i--) {
    const f = botRimFront[i];
    const { ox, oz } = spineNormals[i];
    ringFront.push(f);
    ringBack.push(new THREE.Vector3(f.x - side * ox * depth, f.y, f.z - oz * depth));
  }

  const hPos: number[] = [];
  const hIdx: number[] = [];
  const nRing = ringFront.length;
  for (let k = 0; k < nRing; k++) {
    const f = ringFront[k];
    const b = ringBack[k];
    hPos.push(f.x, f.y, f.z, b.x, b.y, b.z);
  }
  for (let k = 0; k < nRing; k++) {
    const next = (k + 1) % nRing;
    const f0 = k * 2;
    const b0 = k * 2 + 1;
    const f1 = next * 2;
    const b1 = next * 2 + 1;
    if (side > 0) {
      hIdx.push(f0, b0, b1, f0, b1, f1);
    } else {
      hIdx.push(f0, b1, b0, f0, f1, b1);
    }
  }

  const housingGeo = new THREE.BufferGeometry();
  housingGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
  housingGeo.setIndex(hIdx);
  housingGeo.computeVertexNormals();

  const housingMesh = new THREE.Mesh(housingGeo, housingMat);
  group.add(housingMesh);

  return group;
}

/**
 * Transparent rear tailgate decal for MG HS:
 * - Sculpted tailgate shutline seam
 * - Lower-right crisp chrome "HS" badge
 * - Lower-left tricolor "Trophy / PHEV" badge
 * - 4 subtle rear bumper parking sensor rings
 */
function createMgTailgateDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 512);

  // Tailgate recessed perimeter seam
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(96, 18);
  ctx.lineTo(116, 355);
  ctx.quadraticCurveTo(126, 386, 174, 388);
  ctx.lineTo(850, 388);
  ctx.quadraticCurveTo(898, 386, 908, 355);
  ctx.lineTo(928, 18);
  ctx.stroke();

  // Subtle horizontal tailgate shoulder crease
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(140, 290);
  ctx.lineTo(884, 290);
  ctx.stroke();

  // Lower-right iconic chrome "HS" badge (matching Photo 3!)
  ctx.font = 'italic 800 40px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10, 12, 15, 0.5)';
  ctx.fillText('HS', 798, 224);
  ctx.fillStyle = '#e8eff4';
  ctx.fillText('HS', 795, 221);

  // Lower-left Trophy / PHEV tricolor badge (matching Photo 3!)
  ctx.fillStyle = '#d4dde4';
  ctx.fillRect(190, 208, 42, 18);
  ctx.fillStyle = '#d62828';
  ctx.fillRect(190, 208, 13, 18);
  ctx.fillStyle = '#1e6ec7';
  ctx.fillRect(220, 208, 12, 18);

  // 4 subtle rear parking sensors along bumper top shelf
  for (const sx of [215, 395, 629, 809]) {
    ctx.strokeStyle = 'rgba(12, 14, 18, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, 444, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rear hatch glass texture with defroster wires & black ceramic border.
 */
function createRearGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#121920');
  grad.addColorStop(0.5, '#1e2832');
  grad.addColorStop(1, '#0e1319');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(165, 175, 185, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 34; y <= 216; y += 16) {
    ctx.beginPath();
    ctx.moveTo(38, y);
    ctx.lineTo(474, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#080a0d';
  ctx.lineWidth = 28;
  ctx.strokeRect(10, 10, 492, 236);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sleek dark "HS PHEV" show license plate matching Photo 1 & Photo 3.
 */
function createHsPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111418';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#2d343d';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#f2f6fa';
  ctx.font = 'italic 900 44px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H S', 128, 48);

  ctx.fillStyle = '#aeb9c4';
  ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
  ctx.fillText('T R O P H Y', 128, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Iconic MG HS 19" 5-spoke Two-Tone "Tomahawk / Petal" Alloy Wheel Face + Bright Red Brake Caliper!
 * Matches Photos 1 & 2 unmistakably!
 */
function createMgTomahawkRimTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Deep dark brake rotor cavity
  ctx.fillStyle = '#121519';
  ctx.fillRect(0, 0, size, size);

  // Subtle ventilated steel brake disc ring
  ctx.fillStyle = '#474e56';
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.fill();

  // Iconic BRIGHT RED sport brake caliper visible behind the open spokes (Photo 2!)
  ctx.fillStyle = '#d91e24';
  ctx.beginPath();
  ctx.arc(cx, cy, 82, -0.55, 0.55);
  ctx.arc(cx, cy, 52, 0.55, -0.55, true);
  ctx.closePath();
  ctx.fill();

  // Outer machined rim ring
  ctx.strokeStyle = '#d8e0e6';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.stroke();

  // 5 iconic curved black & machined-silver tomahawk / petal spokes
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i / 5) * Math.PI * 2);

    // Gloss-black inner spoke body
    ctx.fillStyle = '#13161b';
    ctx.beginPath();
    ctx.moveTo(18, -12);
    ctx.quadraticCurveTo(68, -28, 112, -50);
    ctx.lineTo(116, -6);
    ctx.quadraticCurveTo(66, 12, 22, 16);
    ctx.closePath();
    ctx.fill();

    // Gleaming machined-silver curved Y-petal outline
    ctx.strokeStyle = '#e5ecf2';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(20, -4);
    ctx.quadraticCurveTo(66, -18, 111, -44);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(58, -10);
    ctx.quadraticCurveTo(92, -4, 113, -12);
    ctx.stroke();

    ctx.restore();
  }

  // Center MG lug hub cap
  ctx.fillStyle = '#1c2026';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dce4ea';
  ctx.lineWidth = 3;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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
 * Sculpted MG HS Mid-Size Sport SUV Lower Body (length ~4.55m, athletic SUV stance & rear haunches).
 */
function buildMgHsBodyGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Front = -2.24, Rear = +2.22
  s.moveTo(-2.14, 0.30);
  // Bold vertical SUV front grille & sculpted bumper chin
  s.quadraticCurveTo(-2.28, 0.42, -2.28, 0.74);
  // Long sculpted SUV hood
  s.quadraticCurveTo(-2.22, 0.94, -1.92, 0.99);
  s.quadraticCurveTo(-1.46, 1.04, -1.04, 1.07);
  // Crisp rising shoulder beltline along doors & muscular rear haunch
  s.lineTo(0.55, 1.12);
  s.quadraticCurveTo(1.52, 1.15, 2.02, 1.13);
  // Sculpted MG HS SUV tailgate drop (fuller & more upright than fastback Bria!)
  s.quadraticCurveTo(2.22, 1.08, 2.24, 0.88);
  s.lineTo(2.24, 0.52);
  s.quadraticCurveTo(2.22, 0.36, 2.06, 0.30);
  s.lineTo(-2.14, 0.30);

  const geo = extrudeSideProfile(s, 1.60, 0.16, 0.11, 4);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Front nose aerodynamic wrap-in
    if (z < -1.45) {
      const t = THREE.MathUtils.clamp((-1.45 - z) / 0.95, 0, 1);
      x *= 1 - t * t * 0.14;
    }
    // Muscular rear SUV haunch flare over rear wheels
    if (z > 0.75 && z < 1.95 && y > 0.48 && y < 1.12) {
      const flare = Math.sin(THREE.MathUtils.clamp((z - 0.75) / 1.2, 0, 1) * Math.PI);
      x *= 1 + flare * 0.04;
    }
    // Rear corner taper
    if (z > 1.72) {
      const t = THREE.MathUtils.clamp((z - 1.72) / 0.65, 0, 1);
      x *= 1 - t * t * 0.095;
    }
    // Gentle upper shoulder tumblehome
    if (y > 0.84) {
      const t = THREE.MathUtils.clamp((y - 0.84) / 0.45, 0, 1);
      x *= 1 - t * 0.065;
    }
    if (y < 0.40) {
      const t = THREE.MathUtils.clamp((0.40 - y) / 0.20, 0, 1);
      x *= 1 - t * 0.05;
    }

    pos.setX(i, x);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted MG HS SUV Cabin Greenhouse (higher roof, extended rear cargo glass, sporty rear spoiler overhang).
 */
function buildMgHsGreenhouseGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.08, 1.01);
  // Steep athletic SUV windshield
  s.quadraticCurveTo(-0.74, 1.38, -0.34, 1.60);
  // Long flat-arching SUV roof extending cleanly toward the rear
  s.quadraticCurveTo(0.45, 1.66, 1.32, 1.60);
  s.lineTo(1.66, 1.56);
  // Angled SUV rear hatch window
  s.lineTo(2.08, 1.11);
  s.lineTo(2.02, 1.00);
  s.lineTo(-1.08, 1.01);

  const geo = extrudeSideProfile(s, 1.32, 0.12, 0.07, 4);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const h = THREE.MathUtils.clamp((y - 1.00) / 0.66, 0, 1);
    x *= 1 - h * 0.19;

    if (z < -0.55) {
      const t = THREE.MathUtils.clamp((-0.55 - z) / 0.65, 0, 1);
      x *= 1 - t * 0.08;
    }
    if (z > 1.35) {
      const t = THREE.MathUtils.clamp((z - 1.35) / 0.85, 0, 1);
      x *= 1 - t * 0.11;
    }

    pos.setX(i, x);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildRoofRailGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.55, -0.45),
    new THREE.Vector3(0, 1.67, 0.05),
    new THREE.Vector3(0, 1.68, 0.72),
    new THREE.Vector3(0, 1.64, 1.36),
    new THREE.Vector3(0, 1.58, 1.62),
  ]);
  return new THREE.TubeGeometry(curve, 22, 0.028, 8, false);
}

function buildMgWheelMesh(
  tireMat: THREE.Material,
  rimFaceMat: THREE.Material,
  rimEdgeMat: THREE.Material,
  discMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();

  // Wider 235/45 R19 SUV performance tire (radius = 0.375m)
  const tireGeo = new THREE.CylinderGeometry(0.375, 0.375, 0.255, 26);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  const sidewallGeo = new THREE.TorusGeometry(0.312, 0.058, 10, 24);
  sidewallGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sidewallGeo, tireMat);
    sw.position.x = side * 0.10;
    wheel.add(sw);
  }

  const rimRingGeo = new THREE.TorusGeometry(0.258, 0.018, 8, 24);
  rimRingGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(rimRingGeo, rimEdgeMat);
    ring.position.x = side * 0.128;
    wheel.add(ring);
  }

  const barrelGeo = new THREE.CylinderGeometry(0.255, 0.255, 0.22, 20);
  barrelGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(barrelGeo, discMat));

  const faceGeo = new THREE.CircleGeometry(0.256, 26);
  const outerFace = new THREE.Mesh(faceGeo, rimFaceMat);
  outerFace.rotation.y = Math.PI / 2;
  outerFace.position.x = 0.126;
  wheel.add(outerFace);

  const innerFace = new THREE.Mesh(faceGeo, rimFaceMat);
  innerFace.rotation.y = -Math.PI / 2;
  innerFace.position.x = -0.126;
  wheel.add(innerFace);

  return wheel;
}

/**
 * High-Detail MG HS (Trophy / PHEV) 3D SUV Rig matching the user's 3 reference photos!
 * Forward = -Z, Rear = +Z, Ground = Y = 0.
 */
export function createMgHsRig(options: CarModelOptions = {}): CarRig {
  const root = new THREE.Group();
  root.name = 'MgHsSuv';
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Signature MG HS Metallic Gunmetal / Meteorite Grey paint (matching all 3 photos!)
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: options.bodyColor ?? 0x565a62,
    metalness: 0.48,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });

  const trimMaterial = new THREE.MeshStandardMaterial({
    color: options.trimColor ?? 0x1e2126,
    metalness: 0.18,
    roughness: 0.58,
  });

  const glossBlackMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0e1014,
    metalness: 0.35,
    roughness: 0.12,
    clearcoat: 0.95,
  });

  const chromeMaterial = new THREE.MeshStandardMaterial({
    color: 0xe6edf2,
    metalness: 0.92,
    roughness: 0.12,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0e141b,
    metalness: 0.25,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdff5ff,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });

  // Iconic MG HS Split Smoked 3D LED Taillights (shared canonical inner->outer texture!)
  const tailMaps = createMgTaillightTextures();

  const brakeMaterial = new THREE.MeshPhysicalMaterial({
    map: tailMaps.map,
    emissive: 0xffffff,
    emissiveMap: tailMaps.emissiveMap,
    emissiveIntensity: 1.35,
    roughness: 0.1,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const taillightHousingMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x100406,
    metalness: 0.28,
    roughness: 0.12,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
  });

  const chmslMaterial = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1414,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  const reflectorMaterial = new THREE.MeshStandardMaterial({
    color: 0xd92121,
    emissive: 0xb51414,
    emissiveIntensity: 0.55,
    roughness: 0.22,
  });

  // =========================================================================
  // 1. SCULPTED MG HS SUV BODY, GREENHOUSE, ROOF RAILS & SHARK-FIN ANTENNA
  // =========================================================================
  const mainBody = new THREE.Mesh(buildMgHsBodyGeometry(), bodyMaterial);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  const cabin = new THREE.Mesh(buildMgHsGreenhouseGeometry(), glassMaterial);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  bodyGroup.add(cabin);

  // Body-colored roof panel cap + body-colored A-pillars & sculpted D-pillars (Photo 2 & 3!)
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 1.98), bodyMaterial);
  roofCap.position.set(0, 1.62, 0.62);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  // Gloss-black SUV roof rails along left & right roof edges
  const railGeo = buildRoofRailGeometry();
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, glossBlackMaterial);
    rail.position.x = side * 0.56;
    rail.castShadow = true;
    bodyGroup.add(rail);

    // Sculpted body-colored D-pillar framing the upswept quarter window (Photo 2 & 3!)
    const dPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.36), bodyMaterial);
    dPillar.position.set(side * 0.66, 1.34, 1.72);
    dPillar.rotation.x = 0.42;
    dPillar.rotation.z = side * 0.24;
    dPillar.castShadow = true;
    bodyGroup.add(dPillar);

    // Sleek satin-chrome/black lower window belt trim sweeping up at D-pillar
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, 2.25), glossBlackMaterial);
    beltTrim.position.set(side * 0.77, 1.11, 0.38);
    bodyGroup.add(beltTrim);
  }

  // Gloss-black aerodynamic shark-fin antenna centered on rear roof (Photo 2 & 3!)
  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 4), glossBlackMaterial);
  sharkFin.scale.set(0.55, 1.0, 1.85);
  sharkFin.rotation.x = -0.58;
  sharkFin.position.set(0, 1.70, 1.24);
  sharkFin.castShadow = true;
  bodyGroup.add(sharkFin);

  // =========================================================================
  // 2. ULTRA-DETAILED MG HS REAR FASCIA (Exact match to Photo 3!!)
  // =========================================================================

  // 2a. Recessed tinted rear hatch window + defroster wires + LEFT-pointing rear wiper!
  const rearGlassMat = new THREE.MeshPhysicalMaterial({
    map: createRearGlassTexture(),
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const rearWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.52), rearGlassMat);
  rearWindow.position.set(0, 1.36, 1.93);
  rearWindow.rotation.x = -0.62;
  bodyGroup.add(rearWindow);

  // Rear wiper resting toward the LEFT (-X) just like Photo 3!
  const wiperPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.04, 10), glossBlackMaterial);
  wiperPivot.rotation.x = Math.PI / 2 - 0.62;
  wiperPivot.position.set(0.02, 1.21, 2.09);
  bodyGroup.add(wiperPivot);

  const wiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.026, 0.024), glossBlackMaterial);
  wiperArm.position.set(-0.18, 1.215, 2.09);
  wiperArm.rotation.z = -0.05;
  bodyGroup.add(wiperArm);

  // 2b. Body-Colored Sport Rear Roof Spoiler + Gloss-Black Side Blades + Red 3rd Brake Light (CHMSL)
  const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.085, 0.34), bodyMaterial);
  spoilerWing.position.set(0, 1.59, 1.72);
  spoilerWing.rotation.x = 0.08;
  spoilerWing.castShadow = true;
  bodyGroup.add(spoilerWing);

  const spoilerUnderside = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.035, 0.24), glossBlackMaterial);
  spoilerUnderside.position.set(0, 1.55, 1.75);
  bodyGroup.add(spoilerUnderside);

  // Slim glowing red CHMSL tucked under center of rear roof spoiler (Photo 3!)
  const chmsl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.024, 0.03), chmslMaterial);
  chmsl.position.set(0, 1.545, 1.875);
  bodyGroup.add(chmsl);

  for (const side of [-1, 1]) {
    const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.50, 0.11), glossBlackMaterial);
    sideBlade.position.set(side * 0.64, 1.36, 1.91);
    sideBlade.rotation.x = -0.62;
    sideBlade.rotation.z = side * 0.14;
    bodyGroup.add(sideBlade);
  }

  // 2c. Sculpted 3D Wrap-Around MG HS Split Smoked LED Taillights (exact tapered wedge + dual vertical pillars!)
  const leftTaillight = buildMgTaillightAssembly(-1, brakeMaterial, taillightHousingMaterial);
  bodyGroup.add(leftTaillight);

  const rightTaillight = buildMgTaillightAssembly(1, brakeMaterial, taillightHousingMaterial);
  bodyGroup.add(rightTaillight);

  // 2d. Centered Chrome Octagonal MG Badge + Recessed License Plate Pocket + Tailgate "HS" & Trophy Badges
  const mgBadgeMat = new THREE.MeshStandardMaterial({
    map: createMgBadgeTexture(),
    transparent: true,
    metalness: 0.72,
    roughness: 0.2,
  });
  const rearBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.135), mgBadgeMat);
  rearBadge.position.set(0, 1.09, 2.362);
  bodyGroup.add(rearBadge);

  // Recessed trapezoidal plate pocket + dark "HS TROPHY" plate
  const plateRecess = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.04), glossBlackMaterial);
  plateRecess.position.set(0, 0.89, 2.345);
  bodyGroup.add(plateRecess);

  const plateMat = new THREE.MeshStandardMaterial({
    map: createHsPlateTexture(),
    roughness: 0.28,
    metalness: 0.15,
  });
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.20, 0.02), plateMat);
  rearPlate.position.set(0, 0.89, 2.368);
  bodyGroup.add(rearPlate);

  // Transparent tailgate decal ("HS" right, "Trophy" left, hatch seam & 4 parking sensors)
  const tailgateDecalMat = new THREE.MeshStandardMaterial({
    map: createMgTailgateDecalTexture(),
    transparent: true,
    roughness: 0.3,
    metalness: 0.45,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const tailgateDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.70, 0.82), tailgateDecalMat);
  tailgateDecal.position.set(0, 0.84, 2.352);
  bodyGroup.add(tailgateDecal);

  // 2e. Sporty Gloss-Black Lower Bumper, 5-Fin Diffuser, Red Rear Fog Strips & DUAL CHROME EXHAUSTS (Photo 3!)
  const lowerValance = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.26, 0.18), glossBlackMaterial);
  lowerValance.position.set(0, 0.41, 2.27);
  bodyGroup.add(lowerValance);

  // 5 bold vertical aero diffuser fins centered between the dual exhausts
  const diffFinGeo = new THREE.BoxGeometry(0.032, 0.16, 0.14);
  for (const fx of [-0.36, -0.18, 0, 0.18, 0.36]) {
    const fin = new THREE.Mesh(diffFinGeo, trimMaterial);
    fin.position.set(fx, 0.35, 2.32);
    bodyGroup.add(fin);
  }

  // Dual Chrome-Rimmed Angular Trapezoid Exhaust Tips (left & right corners!) + Red Fog Reflectors + Side Vents
  for (const side of [-1, 1]) {
    // Gleaming chrome outer exhaust bezel
    const exhaustBezel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.115, 0.10), chromeMaterial);
    exhaustBezel.position.set(side * 0.62, 0.40, 2.34);
    exhaustBezel.rotation.y = side * -0.14;
    bodyGroup.add(exhaustBezel);

    // Dark recessed inner exhaust pipe cavity
    const exhaustHollow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.072, 0.05), glossBlackMaterial);
    exhaustHollow.position.set(side * 0.62, 0.40, 2.375);
    exhaustHollow.rotation.y = side * -0.14;
    bodyGroup.add(exhaustHollow);

    // Bright horizontal red rear fog/reflector light right above each exhaust (Photo 3!)
    const redReflector = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.042, 0.04), reflectorMaterial);
    redReflector.position.set(side * 0.62, 0.515, 2.355);
    redReflector.rotation.y = side * -0.14;
    bodyGroup.add(redReflector);

    // Vertical dark aero side vent on outer rear bumper corner
    const sideVent = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.09), glossBlackMaterial);
    sideVent.position.set(side * 0.855, 0.62, 2.24);
    sideVent.rotation.y = side * -0.22;
    bodyGroup.add(sideVent);
  }

  // =========================================================================
  // 3. AGGRESSIVE MG HS FRONT FASCIA (Waterfall Grille, MG Emblem & Swept LED Headlights)
  // =========================================================================
  const grilleMat = new THREE.MeshStandardMaterial({
    map: createWaterfallGrilleTexture(),
    roughness: 0.3,
    metalness: 0.35,
  });
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.44, 0.12), grilleMat);
  frontGrille.position.set(0, 0.62, -2.33);
  frontGrille.rotation.x = 0.08;
  bodyGroup.add(frontGrille);

  // Large centered chrome octagonal MG badge in the waterfall grille (Photo 1!)
  const frontBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.19), mgBadgeMat);
  frontBadge.position.set(0, 0.68, -2.398);
  frontBadge.rotation.y = Math.PI;
  bodyGroup.add(frontBadge);

  // Front "HS TROPHY" license plate on lower grille
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.02), plateMat);
  frontPlate.position.set(0, 0.43, -2.40);
  frontPlate.rotation.y = Math.PI;
  bodyGroup.add(frontPlate);

  // Sharp swept-back LED headlights with glowing ice-white DRL eyebrows
  for (const side of [-1, 1]) {
    const hlMat = new THREE.MeshStandardMaterial({
      map: createHeadlightTexture(side > 0),
      emissive: 0xdff5ff,
      emissiveMap: createHeadlightTexture(side > 0),
      emissiveIntensity: 1.4,
      roughness: 0.14,
    });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.12), hlMat);
    hl.position.set(side * 0.66, 0.86, -2.27);
    hl.rotation.y = side * -0.24;
    bodyGroup.add(hl);

    // Front vertical chrome/LED side bumper fang intake (Photo 1!)
    const fang = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.10), glossBlackMaterial);
    fang.position.set(side * 0.72, 0.50, -2.27);
    fang.rotation.y = side * -0.22;
    bodyGroup.add(fang);

    const fangTrim = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.04), chromeMaterial);
    fangTrim.position.set(side * 0.80, 0.50, -2.31);
    fangTrim.rotation.y = side * -0.22;
    bodyGroup.add(fangTrim);
  }

  // Gloss-black lower front lip splitter
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.18), glossBlackMaterial);
  frontLip.position.set(0, 0.28, -2.30);
  bodyGroup.add(frontLip);

  // =========================================================================
  // 4. SUV WHEEL ARCH CLADDINGS, SIDE SKIRTS, PROTRUDING HANDLES & MIRRORS
  // =========================================================================
  const archRingGeo = new THREE.TorusGeometry(0.44, 0.052, 8, 20, Math.PI * 1.06);
  archRingGeo.rotateY(Math.PI / 2);

  const wheelArchCoords: [number, number][] = [
    [-0.91, -1.42],
    [0.91, -1.42],
    [-0.91, 1.38],
    [0.91, 1.38],
  ];
  for (const [ax, az] of wheelArchCoords) {
    const fenderArch = new THREE.Mesh(archRingGeo, trimMaterial);
    fenderArch.position.set(ax, 0.38, az);
    fenderArch.rotation.x = -0.02;
    bodyGroup.add(fenderArch);
  }

  const sideSkirtGeo = new THREE.BoxGeometry(0.09, 0.15, 2.08);
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(sideSkirtGeo, trimMaterial);
    skirt.position.set(side * 0.92, 0.30, -0.02);
    bodyGroup.add(skirt);

    // Traditional sculpted body-colored SUV door handles (Photo 2!)
    for (const hz of [-0.14, 0.72]) {
      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.14, 4, 8), bodyMaterial);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(side * 0.935, 0.96, hz);
      bodyGroup.add(handle);
    }

    // Two-tone sculpted side mirrors with amber turn-signal strip (Photo 3!)
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.08), glossBlackMaterial);
    stem.position.set(side * 0.90, 1.11, -0.62);
    bodyGroup.add(stem);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.17), glossBlackMaterial);
    cap.position.set(side * 1.01, 1.14, -0.58);
    cap.rotation.y = side * -0.14;
    cap.castShadow = true;
    bodyGroup.add(cap);
  }

  // =========================================================================
  // 5. 19" 5-SPOKE TOMAHAWK WHEELS + BRIGHT RED BRAKE CALIPERS
  // =========================================================================
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.86 });
  const rimFaceMat = new THREE.MeshStandardMaterial({
    map: createMgTomahawkRimTexture(),
    metalness: 0.74,
    roughness: 0.24,
  });
  const rimEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0e6,
    metalness: 0.88,
    roughness: 0.18,
  });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x20242a, metalness: 0.6, roughness: 0.5 });

  const makeWheel = () => buildMgWheelMesh(tireMat, rimFaceMat, rimEdgeMat, discMat);

  const frontLeftSteer = new THREE.Group();
  frontLeftSteer.position.set(-0.89, 0.375, -1.42);
  const fl = makeWheel();
  frontLeftSteer.add(fl);

  const frontRightSteer = new THREE.Group();
  frontRightSteer.position.set(0.89, 0.375, -1.42);
  const fr = makeWheel();
  frontRightSteer.add(fr);

  const rl = makeWheel();
  rl.position.set(-0.89, 0.375, 1.38);

  const rr = makeWheel();
  rr.position.set(0.89, 0.375, 1.38);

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
      brakeMaterial.emissiveIntensity = 1.35 + clamped * 2.85;
      chmslMaterial.emissiveIntensity = 0.28 + clamped * 3.6;
    },
    setBodyColor(hex: number) {
      bodyMaterial.color.setHex(hex);
    },
  };
}
