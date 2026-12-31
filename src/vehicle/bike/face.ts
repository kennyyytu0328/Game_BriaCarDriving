import * as THREE from 'three';
import { addEyeCatchLight } from './faceLight';
import {
  expressionDelta,
  type ExpressionName,
  FACE_HALF_SPAN,
  featureDepth,
} from './faceRelief';
import { createBrowTexture } from './faceTexture';
import { hash } from './riderKit';
import { bell, loftRings, resampleRows, weldSeamNormals } from './riderLoft';

/** Sculpting is done in millimetres from the head centre: x outward, y up, depth forward. */
const MM = 0.001;

const EXPRESSIONS: readonly ExpressionName[] = ['effort', 'squint', 'smile'];

/**
 * Skull and face without small features. Rows: y, half width, depth to the front, depth to the back.
 * Extra rows around the eyes (10, 1, -8) and mouth (-46, -53, -60) give crisp sculpted lips & morphs.
 */
const SKULL_ROWS = [
  [100, 1, 1, 1],
  [99, 17, 19, 22],
  [94, 36, 42, 46],
  [82, 54, 63, 68],
  [62, 67, 78, 87],
  [40, 73, 86, 97],
  [22, 75, 88, 98],
  [10, 75, 86.8, 96.5],
  [1, 75, 85.8, 94.5],
  [-8, 74.3, 85.2, 90.8],
  [-20, 73.0, 85, 85.5],
  [-34, 71.0, 85, 79.2],
  [-46, 69.3, 85, 74.0],
  [-53, 67.8, 84.7, 70.8],
  [-60, 66.0, 84.2, 67.7],
  [-68, 63.1, 83.6, 64.0],
  [-78, 57, 82, 58],
  [-89, 45, 76, 50],
  [-97, 27, 62, 38],
  [-101, 0, 42, 14],
];

/** Evaluates sculpted head surface position (in metres) at a base loft point (in millimetres). */
function sculptSkullPoint(
  point: THREE.Vector3,
  offset?: (x: number, y: number, z: number) => number,
  expression?: ExpressionName,
  tmpDelta?: THREE.Vector3
): void {
  const { y } = point;
  const facing = THREE.MathUtils.smoothstep(-point.z, 8, 45);
  point.x *= 1 + bell(y, -12, 14) * facing * 0.036; // cheekbone width
  point.z -= featureDepth(point.x, y) * facing;

  if (expression && tmpDelta && facing > 0.001) {
    expressionDelta(expression, point.x, y, tmpDelta);
    point.addScaledVector(tmpDelta, facing);
  }

  // The jaw rises from the chin back to the ear
  if (y < -45) {
    const forward = THREE.MathUtils.smoothstep(-point.z, 2, 70);
    point.y = -45 + (y + 45) * THREE.MathUtils.lerp(0.22, 1, forward);
  }
  point.multiplyScalar(MM);
  if (offset) {
    const length = point.length();
    point.multiplyScalar((length + offset(point.x, point.y, point.z)) / length);
  }
}

/**
 * Head surface at the given detail. `offset(x, y, z)` (metres in, metres out) grows it outward,
 * which is how the hair is made. Set `withMorphs` on the face mesh to build expression targets.
 */
export function createHeadSurface(
  rowSteps: number,
  segments: number,
  offset?: (x: number, y: number, z: number) => number,
  withMorphs = false
): THREE.BufferGeometry {
  const rings = resampleRows(SKULL_ROWS, rowSteps).map(([y, rx, front, back]) => ({
    y,
    rx: Math.max(0, rx),
    front: Math.max(0.5, front),
    back: Math.max(0.5, back),
    v: 0,
  }));
  const frontBias = 0.52;
  const geo = loftRings(rings, segments, frontBias, (point) => {
    sculptSkullPoint(point, offset);
  });
  projectFaceUvs(geo);

  if (withMorphs) {
    const tmpDelta = new THREE.Vector3();
    const morphPositions: THREE.BufferAttribute[] = [];
    const morphNormals: THREE.BufferAttribute[] = [];
    for (const expr of EXPRESSIONS) {
      const morphGeo = loftRings(rings, segments, frontBias, (point) => {
        sculptSkullPoint(point, offset, expr, tmpDelta);
      });
      morphPositions.push(morphGeo.attributes.position as THREE.BufferAttribute);
      morphNormals.push(morphGeo.attributes.normal as THREE.BufferAttribute);
    }
    geo.morphAttributes.position = morphPositions;
    geo.morphAttributes.normal = morphNormals;
  }

  return geo;
}

/** Radius of the cylinder the face textures wrap around. */
const WRAP_RADIUS = 0.082;

/**
 * Cylindrical wrap, so stubble and pores do not smear along the sides of the head.
 * The canvas is seen from in front, so its right is the rider's left.
 */
function projectFaceUvs(geo: THREE.BufferGeometry, origin = new THREE.Vector3()): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const edge = FACE_HALF_SPAN * 0.98;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + origin.x;
    const y = pos.getY(i) + origin.y;
    const z = pos.getZ(i) + origin.z;
    let across = Math.abs(Math.atan2(x, -z)) * WRAP_RADIUS;
    if (across > edge) across = 2 * edge - across; // fold back past the ear, staying continuous
    // The back of the head samples plain skin above the brow instead of a mirrored face
    const paintY = THREE.MathUtils.lerp(y, 0.1, THREE.MathUtils.smoothstep(z, 0, 0.03));
    uv.setXY(
      i,
      0.5 - (Math.sign(x) * across) / (2 * FACE_HALF_SPAN),
      0.5 + paintY / (2 * FACE_HALF_SPAN)
    );
  }
}

/** Interpolates skull front ellipsoid (rx, front) at height y (mm) for surface-hugging facial props. */
function skullFrontAtY(y: number): [number, number] {
  for (let i = 0; i < SKULL_ROWS.length - 1; i++) {
    const [y0, rx0, f0] = SKULL_ROWS[i];
    const [y1, rx1, f1] = SKULL_ROWS[i + 1];
    if (y <= y0 && y >= y1) {
      const t = (y0 - y) / (y0 - y1);
      return [THREE.MathUtils.lerp(rx0, rx1, t), THREE.MathUtils.lerp(f0, f1, t)];
    }
  }
  return [75, 86];
}

/**
 * 3D volumetric eyebrow strips hugging the brow ridge, with matching expression morph targets
 * (`effort`, `squint`, `smile`) so brows furrow and lift in lockstep with the forehead skin.
 */
export function createBrows(): { group: THREE.Group; meshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  const browMat = new THREE.MeshStandardMaterial({
    map: createBrowTexture(),
    transparent: true,
    alphaTest: 0.06,
    depthWrite: false,
    roughness: 0.86,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const meshes: THREE.Mesh[] = [];
  const uSegs = 18;
  const vSegs = 4;
  const tmpDelta = new THREE.Vector3();

  const browPoint = (
    side: -1 | 1,
    u: number,
    v: number,
    expr?: ExpressionName
  ): THREE.Vector3 => {
    const ax = 10.5 + u * 38.5;
    const x = side * ax;
    const liftY = side * 0.55; // matches subtle asymmetry in faceRelief
    const centreY =
      14.2 + liftY + 4.0 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5) - 4.3 * u ** 4;
    const halfH = 4.6 * (1 - u ** 3 * 0.55);
    const y = centreY + (v - 0.5) * 2 * halfH;

    const [rx, front] = skullFrontAtY(y);
    const sinA = THREE.MathUtils.clamp(x / rx, -0.95, 0.95);
    const zBase = -Math.sqrt(1 - sinA * sinA) * front;

    const p = new THREE.Vector3(x, y, zBase);
    // Feather outer edges closer to skin, lift middle slightly for hair volume
    const archLift = (0.75 + 0.55 * Math.sin(v * Math.PI)) * (1 - 0.25 * u);
    sculptSkullPoint(p, undefined, expr, tmpDelta);
    p.z -= archLift * MM;
    p.x += side * archLift * 0.28 * MM;
    return p;
  };

  for (const side of [-1, 1] as const) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const morphBuffers: number[][] = EXPRESSIONS.map(() => []);

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs;
        const p = browPoint(side, u, v);
        positions.push(p.x, p.y, p.z);
        uvs.push(u, v);
        for (let m = 0; m < EXPRESSIONS.length; m++) {
          const mp = browPoint(side, u, v, EXPRESSIONS[m]);
          morphBuffers[m].push(mp.x, mp.y, mp.z);
        }
      }
    }

    const stride = uSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      for (let iu = 0; iu < uSegs; iu++) {
        const a = iv * stride + iu;
        if (side > 0) indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
        else indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.morphAttributes.position = morphBuffers.map(
      (arr) => new THREE.Float32BufferAttribute(arr, 3)
    );

    const mesh = new THREE.Mesh(geo, browMat);
    mesh.morphTargetDictionary = { effort: 0, squint: 1, smile: 2 };
    mesh.morphTargetInfluences = [0, 0, 0];
    mesh.renderOrder = 2;
    group.add(mesh);
    meshes.push(mesh);
  }

  return { group, meshes };
}

const EYE_RADIUS = 14.5;
const LID_RADIUS = 15.35;
const EYE_CENTRE = { x: 32, y: 1, z: -57.5 };

/**
 * Lid opening in millimetres around the eye centre; `a` = 0 is the outer corner, PI/2 the top.
 * `blink` (0..1) closes upper lid (~82%) and lower lid (~18%) seamlessly;
 * `squint` (0..1) lifts lower lid and lowers upper lid for wind/focus.
 */
function lidOpening(a: number, blink = 0, squint = 0): [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const openH = s > 0 ? 4.25 : 3.2;
  const openY = Math.sign(s) * Math.pow(Math.abs(s), 1.22) * openH + c * 1.15;

  // Squint narrows aperture predominantly by lifting the lower eyelid (orbicularis oculi)
  const squintY =
    s > 0
      ? openY - Math.pow(s, 1.1) * 1.05 * squint
      : openY + Math.pow(-s, 1.15) * 1.65 * squint;

  // Closed meeting seam sits slightly below eye equator, with tiny overlap to avoid hairline gaps
  const meetY = -1.45 + c * 0.85 + (s > 0 ? -0.14 : 0.14);
  const y = THREE.MathUtils.lerp(squintY, meetY, blink);
  return [c * 13.0, y];
}

function onLid(x: number, y: number, radius: number): THREE.Vector3 {
  const flat = Math.min(Math.hypot(x, y), radius * 0.995);
  const k = flat / Math.max(1e-6, Math.hypot(x, y));
  return new THREE.Vector3(x * k, y * k, -Math.sqrt(radius * radius - flat * flat));
}

function buildLidPositions(
  side: -1 | 1,
  around: number,
  across: number,
  blink: number,
  squint: number
): Float32Array {
  const positions = new Float32Array((across + 1) * (around + 1) * 3);
  let ptr = 0;
  for (let r = 0; r <= across; r++) {
    // r = 0 tucks inward toward eyeball to form real eyelid rim thickness (waterline)
    const isInnerMargin = r === 0;
    const t = isInnerMargin ? 0 : (r - 1) / (across - 1);
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const [ix, iy] = lidOpening(a, blink, squint);
      const outerX = Math.cos(a) * 17.8;
      const outerY = Math.sin(a) * 15.6;
      // Nonlinear radial progression gives more detail near the lid rim and crease
      const blend = Math.pow(t, 1.15);
      const x = THREE.MathUtils.lerp(ix, outerX, blend);
      const y = THREE.MathUtils.lerp(iy, outerY, blend);

      // Radius profile: tucked inner edge -> full rim -> sculpted upper-lid double-eyelid crease -> socket
      let rad = LID_RADIUS;
      if (isInnerMargin) {
        rad = EYE_RADIUS + 0.3;
      } else if (r === 1) {
        rad = LID_RADIUS + 0.16;
      } else if (r === 3 && Math.sin(a) > 0.15) {
        // Subtle anatomical upper eyelid fold that relaxes during blink
        rad = LID_RADIUS - 0.52 * Math.sin(a) * (1 - blink * 0.75);
      } else if (r >= across - 1) {
        rad = LID_RADIUS - 0.25 * (r - (across - 2));
      }

      const p = onLid(x, y, rad);
      positions[ptr++] = p.x * side * MM;
      positions[ptr++] = p.y * MM;
      positions[ptr++] = p.z * MM;
    }
  }
  return positions;
}

/**
 * Eyelid skin: spherical patch with an inner rim thickness (waterline), upper-lid crease,
 * and `blink` + `squint` morph targets.
 */
function createLidGeometry(side: -1 | 1): THREE.BufferGeometry {
  const around = 40;
  const across = 7;
  const indices: number[] = [];
  const stride = around + 1;
  for (let r = 0; r < across; r++) {
    for (let i = 0; i < around; i++) {
      const a = r * stride + i;
      if (side > 0) indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
      else indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }

  const basePos = buildLidPositions(side, around, across, 0, 0);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(basePos, 3));
  geo.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(new Float32Array((basePos.length / 3) * 2), 2)
  );
  geo.setIndex(indices);
  geo.computeVertexNormals();
  weldSeamNormals(geo, across + 1, stride);
  projectFaceUvs(
    geo,
    new THREE.Vector3(side * EYE_CENTRE.x, EYE_CENTRE.y, EYE_CENTRE.z).multiplyScalar(MM)
  );

  // Morph 0: blink, Morph 1: squint
  const blinkGeo = new THREE.BufferGeometry();
  blinkGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(buildLidPositions(side, around, across, 1, 0), 3)
  );
  blinkGeo.setIndex(indices);
  blinkGeo.computeVertexNormals();
  weldSeamNormals(blinkGeo, across + 1, stride);

  const squintGeo = new THREE.BufferGeometry();
  squintGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(buildLidPositions(side, around, across, 0, 1), 3)
  );
  squintGeo.setIndex(indices);
  squintGeo.computeVertexNormals();
  weldSeamNormals(squintGeo, across + 1, stride);

  geo.morphAttributes.position = [
    blinkGeo.attributes.position as THREE.BufferAttribute,
    squintGeo.attributes.position as THREE.BufferAttribute,
  ];
  geo.morphAttributes.normal = [
    blinkGeo.attributes.normal as THREE.BufferAttribute,
    squintGeo.attributes.normal as THREE.BufferAttribute,
  ];

  return geo;
}

function buildLashPositions(
  side: -1 | 1,
  segs: number,
  blink: number,
  squint: number
): Float32Array {
  // Curved tapered lash ribbon (root edge on eyelid rim -> lifted outer lash tips)
  const positions = new Float32Array((segs + 1) * 2 * 3);
  let ptr = 0;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = outer corner, 1 = inner corner
    const a = -0.06 + t * (Math.PI + 0.02);
    const [x, y] = lidOpening(a, blink, squint);
    const root = onLid(x, y, LID_RADIUS + 0.22);
    // Thicker/longer near outer-middle third, tapering gently toward inner corner
    const lashLen = (1.1 + 1.45 * Math.sin(Math.pow(t, 0.72) * Math.PI)) * (1 - 0.35 * t);
    // Lashes curl forward (-z) and slightly up (+y) when open, sweep downward when blinking
    const upTilt = THREE.MathUtils.lerp(0.65, -0.55, blink) - squint * 0.25;
    const tip = new THREE.Vector3(
      root.x + Math.cos(a) * lashLen * 0.35,
      root.y + lashLen * upTilt,
      root.z - lashLen * 0.92
    );

    positions[ptr++] = root.x * side * MM;
    positions[ptr++] = root.y * MM;
    positions[ptr++] = root.z * MM;

    positions[ptr++] = tip.x * side * MM;
    positions[ptr++] = tip.y * MM;
    positions[ptr++] = tip.z * MM;
  }
  return positions;
}

/** Tapered upper eyelash fringe with matching `blink` and `squint` morph targets. */
function createLashGeometry(side: -1 | 1): THREE.BufferGeometry {
  const segs = 22;
  const indices: number[] = [];
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    if (side > 0) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    else indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(buildLashPositions(side, segs, 0, 0), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.morphAttributes.position = [
    new THREE.BufferAttribute(buildLashPositions(side, segs, 1, 0), 3),
    new THREE.BufferAttribute(buildLashPositions(side, segs, 0, 1), 3),
  ];
  return geo;
}

/**
 * High-detail eyeball texture without baked white catchlight dots:
 * - Warm ivory sclera with upper-eyelid ambient occlusion shadow & soft corner warmth
 * - Dark limbal ring + radial East Asian chestnut-brown iris fibres + amber collarette
 * Real specular catchlights are rendered dynamically on the glossy cornea clearcoat.
 */
function createEyeTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Natural warm sclera base
  ctx.fillStyle = '#efeae2';
  ctx.fillRect(0, 0, w, h);

  // Subtle pinkish corner warmth on outer & inner sclera edges
  for (const cx of [140, 372]) {
    const g = ctx.createRadialGradient(cx, 128, 6, cx, 128, 72);
    g.addColorStop(0, 'rgba(208, 134, 126, 0.36)');
    g.addColorStop(1, 'rgba(208, 134, 126, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Subtle sclera micro-shading around the iris
  const scleraShade = ctx.createRadialGradient(256, 128, 38, 256, 128, 125);
  scleraShade.addColorStop(0, 'rgba(255, 252, 248, 0.25)');
  scleraShade.addColorStop(0.6, 'rgba(220, 210, 202, 0.14)');
  scleraShade.addColorStop(1, 'rgba(170, 152, 144, 0.32)');
  ctx.fillStyle = scleraShade;
  ctx.fillRect(0, 0, w, h);

  const cx = 256;
  const cy = 128;
  const irisR = 44;

  // Soft outer limbal halo blending iris into sclera
  const limbal = ctx.createRadialGradient(cx, cy, irisR - 8, cx, cy, irisR + 4);
  limbal.addColorStop(0, '#1c1009');
  limbal.addColorStop(0.7, '#160d08');
  limbal.addColorStop(1, 'rgba(28, 18, 14, 0)');
  ctx.fillStyle = limbal;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR + 4, 0, Math.PI * 2);
  ctx.fill();

  // Multi-tone iris base (rich dark chestnut with warmer lower-iris depth)
  const irisBase = ctx.createRadialGradient(cx, cy + 5, 10, cx, cy, irisR - 2);
  irisBase.addColorStop(0, '#6a4024');
  irisBase.addColorStop(0.42, '#4e2c17');
  irisBase.addColorStop(0.82, '#2d180c');
  irisBase.addColorStop(1, '#140a05');
  ctx.fillStyle = irisBase;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR - 2, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris stroma fibres for lifelike depth
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, irisR - 3, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 84; i++) {
    const angle = (i / 84) * Math.PI * 2 + (hash(i + 3.1) - 0.5) * 0.06;
    const r0 = 17 + hash(i + 11.4) * 5;
    const r1 = irisR - 3 - hash(i + 23.7) * 6;
    const bright = hash(i + 47.9) > 0.45;
    ctx.strokeStyle = bright
      ? `rgba(148, 96, 52, ${0.18 + hash(i + 71.2) * 0.24})`
      : `rgba(22, 11, 6, ${0.22 + hash(i + 91.5) * 0.25})`;
    ctx.lineWidth = 0.8 + hash(i + 5.7) * 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.stroke();
  }

  // Subtle warm hazel collarette ring right around the pupil
  ctx.strokeStyle = 'rgba(156, 102, 54, 0.34)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Crisp deep pupil
  const pupil = ctx.createRadialGradient(cx, cy, 12, cx, cy, 19);
  pupil.addColorStop(0, '#040303');
  pupil.addColorStop(0.85, '#070505');
  pupil.addColorStop(1, 'rgba(10, 6, 4, 0)');
  ctx.fillStyle = pupil;
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, Math.PI * 2);
  ctx.fill();

  // Upper-eyelid ambient occlusion shadow across the top of the eye (crucial to avoid doll stare)
  const lidAO = ctx.createLinearGradient(0, 74, 0, 126);
  lidAO.addColorStop(0, 'rgba(38, 24, 20, 0.62)');
  lidAO.addColorStop(0.45, 'rgba(54, 34, 28, 0.24)');
  lidAO.addColorStop(1, 'rgba(54, 34, 28, 0)');
  ctx.fillStyle = lidAO;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export interface EyesRig {
  group: THREE.Group;
  /** Independent eyeball pivots (left, right) for look-ahead & micro-saccades. */
  eyeballs: THREE.Object3D[];
  /** Eyelid and lash meshes with morph target indices `[blink, squint]`. */
  lidMeshes: THREE.Mesh[];
}

/** Eyeballs (with glossy cornea catchlights), animated lids, lashes and inner caruncles. */
export function createEyes(faceMat: THREE.Material): EyesRig {
  const group = new THREE.Group();
  const eyeMat = addEyeCatchLight(
    new THREE.MeshPhysicalMaterial({
      map: createEyeTexture(),
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      ior: 1.38,
    })
  );
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x120b09,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const caruncleMat = new THREE.MeshStandardMaterial({
    color: 0xc26e64,
    roughness: 0.32,
  });

  const ballGeo = new THREE.SphereGeometry(EYE_RADIUS * MM, 32, 22);
  ballGeo.rotateY(Math.PI / 2); // texture centre faces -Z
  const caruncleGeo = new THREE.SphereGeometry(1.7 * MM, 8, 8);
  caruncleGeo.scale(1.2, 0.72, 0.65);

  const eyeballs: THREE.Object3D[] = [];
  const lidMeshes: THREE.Mesh[] = [];

  for (const side of [-1, 1] as const) {
    const eye = new THREE.Group();
    eye.position.set(side * EYE_CENTRE.x, EYE_CENTRE.y, EYE_CENTRE.z).multiplyScalar(MM);

    const ballPivot = new THREE.Group();
    // Base slight upward gaze so eyes stay on the road while the head tips down
    ballPivot.rotation.x = 0.08;
    const ballMesh = new THREE.Mesh(ballGeo, eyeMat);
    ballPivot.add(ballMesh);
    eyeballs.push(ballPivot);

    const lid = new THREE.Mesh(createLidGeometry(side), faceMat);
    lid.receiveShadow = true;
    lid.morphTargetDictionary = { blink: 0, squint: 1 };
    lid.morphTargetInfluences = [0, 0];
    lidMeshes.push(lid);

    const lash = new THREE.Mesh(createLashGeometry(side), lashMat);
    lash.morphTargetDictionary = { blink: 0, squint: 1 };
    lash.morphTargetInfluences = [0, 0];
    lidMeshes.push(lash);

    // Warm pinkish inner eye corner (lacrimal caruncle)
    const carunclePos = onLid(-12.2, -1.0, EYE_RADIUS + 0.15);
    const caruncle = new THREE.Mesh(caruncleGeo, caruncleMat);
    caruncle.position.set(carunclePos.x * side * MM, carunclePos.y * MM, carunclePos.z * MM);

    eye.add(ballPivot, lid, lash, caruncle);
    group.add(eye);
  }

  return { group, eyeballs, lidMeshes };
}
