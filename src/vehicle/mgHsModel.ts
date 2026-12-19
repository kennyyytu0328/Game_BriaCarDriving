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
 * High-detail MG HS Split Smoked 3D LED Taillight texture (Photo 3 signature!):
 * Deep ruby-smoked lens housing with sharp twin-blade segmented crimson LED light guides
 * and crisp horizontal lower clear/amber turn-signal strip.
 */
function createMgTaillightTextures(isRight: boolean): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 384;
  const h = 160;

  const base = document.createElement('canvas');
  base.width = w;
  base.height = h;
  const ctx = base.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = w;
  em.height = h;
  const ectx = em.getContext('2d')!;

  // Smoked ruby-black outer lens housing
  ctx.fillStyle = '#1a0a0d';
  ctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const drawSide = (target: CanvasRenderingContext2D, isEmissive: boolean) => {
    target.save();
    if (isRight) {
      target.translate(w, 0);
      target.scale(-1, 1);
    }

    // Outer thick sculpted crimson LED C-blade signature
    target.fillStyle = isEmissive ? '#ff2020' : '#ff2e2e';
    target.beginPath();
    target.moveTo(16, 26);
    target.lineTo(w - 20, 42);
    target.lineTo(w - 30, 62);
    target.lineTo(36, 48);
    target.lineTo(36, 118);
    target.lineTo(w - 75, 114);
    target.lineTo(w - 86, 132);
    target.lineTo(16, 134);
    target.closePath();
    target.fill();

    // Inner glowing 3D segmented vertical crystal blocks (exact MG HS rear signature!)
    target.fillStyle = isEmissive ? '#ff3828' : '#ff4d3b';
    for (let i = 0; i < 4; i++) {
      const bx = 56 + i * 54;
      const by = 56 + i * 3;
      const bh = 52 - i * 4;
      target.beginPath();
      target.roundRect(bx, by, 34, bh, 6);
      target.fill();
    }

    // Sleek lower clear/silver reverse & amber indicator bar
    target.fillStyle = isEmissive ? '#3a2a14' : '#c8cfd6';
    target.fillRect(58, 124, 178, 16);

    // Smoked glossy border framing the cluster
    if (!isEmissive) {
      target.strokeStyle = '#0b0c0e';
      target.lineWidth = 10;
      target.strokeRect(5, 5, w - 10, h - 10);
    }

    target.restore();
  };

  drawSide(ctx, false);
  drawSide(ectx, true);

  const map = new THREE.CanvasTexture(base);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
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

  // Left & Right Split Smoked 3D LED Taillights
  const leftTailMaps = createMgTaillightTextures(false);
  const rightTailMaps = createMgTaillightTextures(true);

  const brakeMaterial = new THREE.MeshStandardMaterial({
    map: leftTailMaps.map,
    emissive: 0xffffff,
    emissiveMap: leftTailMaps.emissiveMap,
    emissiveIntensity: 1.2,
    roughness: 0.14,
    metalness: 0.22,
  });

  const rightBrakeMaterial = new THREE.MeshStandardMaterial({
    map: rightTailMaps.map,
    emissive: 0xffffff,
    emissiveMap: rightTailMaps.emissiveMap,
    emissiveIntensity: 1.2,
    roughness: 0.14,
    metalness: 0.22,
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

  // 2c. Iconic Split Dual-Piece 3D Smoked LED Taillights (NO center light bar — exact Photo 3!)
  const leftLightHousing = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.21, 0.14), glossBlackMaterial);
  leftLightHousing.position.set(-0.56, 1.00, 2.28);
  leftLightHousing.rotation.y = 0.10;
  bodyGroup.add(leftLightHousing);

  const leftLightFace = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.195), brakeMaterial);
  leftLightFace.position.set(-0.565, 1.00, 2.354);
  leftLightFace.rotation.y = 0.10;
  bodyGroup.add(leftLightFace);

  const rightLightHousing = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.21, 0.14), glossBlackMaterial);
  rightLightHousing.position.set(0.56, 1.00, 2.28);
  rightLightHousing.rotation.y = -0.10;
  bodyGroup.add(rightLightHousing);

  const rightLightFace = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.195), rightBrakeMaterial);
  rightLightFace.position.set(0.565, 1.00, 2.354);
  rightLightFace.rotation.y = -0.10;
  bodyGroup.add(rightLightFace);

  // Side-wrapping outer smoked ruby lenses hugging rear quarter fenders (looks awesome in drifts!)
  for (const side of [-1, 1]) {
    const wrapHousing = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.20, 0.34), glossBlackMaterial);
    wrapHousing.position.set(side * 0.855, 1.00, 2.13);
    wrapHousing.rotation.y = side * -0.16;
    bodyGroup.add(wrapHousing);

    const wrapGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.30), chmslMaterial);
    wrapGlow.position.set(side * 0.885, 1.01, 2.13);
    wrapGlow.rotation.y = side * -0.16;
    bodyGroup.add(wrapGlow);
  }

  // 2d. Centered Chrome Octagonal MG Badge + Recessed License Plate Pocket + Tailgate "HS" & Trophy Badges
  const mgBadgeMat = new THREE.MeshStandardMaterial({
    map: createMgBadgeTexture(),
    transparent: true,
    metalness: 0.72,
    roughness: 0.2,
  });
  const rearBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.135), mgBadgeMat);
  rearBadge.position.set(0, 1.08, 2.362);
  bodyGroup.add(rearBadge);

  // Recessed trapezoidal plate pocket + dark "HS TROPHY" plate
  const plateRecess = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.25, 0.04), glossBlackMaterial);
  plateRecess.position.set(0, 0.90, 2.345);
  bodyGroup.add(plateRecess);

  const plateMat = new THREE.MeshStandardMaterial({
    map: createHsPlateTexture(),
    roughness: 0.28,
    metalness: 0.15,
  });
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.02), plateMat);
  rearPlate.position.set(0, 0.90, 2.368);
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
  tailgateDecal.position.set(0, 0.84, 2.358);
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
      const val = 1.15 + clamped * 3.0;
      brakeMaterial.emissiveIntensity = val;
      rightBrakeMaterial.emissiveIntensity = val;
      chmslMaterial.emissiveIntensity = 0.28 + clamped * 3.6;
    },
    setBodyColor(hex: number) {
      bodyMaterial.color.setHex(hex);
    },
  };
}
