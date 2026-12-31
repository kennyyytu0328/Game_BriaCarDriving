import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const MM = 0.001;

/** Elliptical wrap geometry matching the rider's skull, brow and cheekbones cleanly. */
const WRAP_Z_CENTER = -29;
const WRAP_RX = 77.5;
const WRAP_RZ = 72.5;
const MAX_ANGLE = 1.14; // ~65 deg wrap around temples
const LENS_TILT = 0.09; // slight forward top rake like pro aero shades

/** Maps wrap angle `a` (rad, 0 = nose centre) and height `y` (mm) onto the curved shield surface. */
function shieldPoint(a: number, y: number, offset = 0): THREE.Vector3 {
  // Subtle vertical toric curvature so lens reflections curve realistically in 2D
  const vertCurve = Math.max(0, 1 - (y / 38) ** 2);
  const rx = WRAP_RX + offset;
  const rz = WRAP_RZ + offset + (vertCurve - 0.85) * 3.8;
  const x = Math.sin(a) * rx;
  const z = WRAP_Z_CENTER - Math.cos(a) * rz - y * LENS_TILT;
  return new THREE.Vector3(x * MM, y * MM, z * MM);
}

/** Upper contour of the shield lens (mm), sweeping smoothly over brows to temples. */
function lensTopY(a: number): number {
  const t = Math.abs(a) / MAX_ANGLE; // 0 = centre, 1 = outer temple
  const browArch = Math.sin(Math.min(1, t * 1.35) * Math.PI) * 3.2;
  const outerDrop = t * t * 3.6;
  return 14.2 + browArch - outerDrop;
}

/** Lower contour of the shield lens (mm): deep sporty drop under eyes + crisp nose bridge arch. */
function lensBottomY(a: number): number {
  const t = Math.abs(a) / MAX_ANGLE;
  // High inverted-U nose bridge cutout at centre so the nose sits naturally underneath
  const noseArch = Math.exp(-Math.pow(t / 0.21, 2.3)) * 15.2;
  // Sporty cheek scoop peaking around eye centre (~t = 0.42), sweeping sharply up at outer corner
  const outerRise = Math.pow(Math.max(0, (t - 0.42) / 0.58), 1.65) * 14.5;
  return -17.2 + noseArch + outerRise;
}

/** Builds the curved wrap-around shield lens with clean UV mapping. */
function createLensGeometry(): THREE.BufferGeometry {
  const uSegs = 48;
  const vSegs = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = bottom, 1 = top
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const a = (u * 2 - 1) * MAX_ANGLE;
      const y = THREE.MathUtils.lerp(lensBottomY(a), lensTopY(a), v);
      const p = shieldPoint(a, y, 0);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const i = iv * stride + iu;
      // Front-facing outward (-Z)
      indices.push(i, i + stride, i + 1, i + 1, i + stride, i + stride + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rich iridescent sapphire-cobalt mirror lens texture (Oakley Prizm Sapphire style):
 * deep royal blue core, electric cyan-blue sky reflection band and subtle violet lower sheen.
 */
function createLensTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vertical iridescent sapphire -> cobalt -> deep indigo-violet gradient
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0.0, '#2a68f5');
  base.addColorStop(0.28, '#1a49e0');
  base.addColorStop(0.62, '#142db8');
  base.addColorStop(0.88, '#261e94');
  base.addColorStop(1.0, '#3a1f88');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Diagonal curved glossy sky-band sheen for instant sports-optics readability
  const sheen = ctx.createLinearGradient(0, 0, w * 0.45, h * 0.72);
  sheen.addColorStop(0.0, 'rgba(130, 218, 255, 0.34)');
  sheen.addColorStop(0.32, 'rgba(90, 175, 255, 0.14)');
  sheen.addColorStop(0.55, 'rgba(20, 40, 140, 0.0)');
  sheen.addColorStop(1.0, 'rgba(130, 72, 235, 0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Subtle dark perimeter bevel vignette
  const edge = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, w * 0.58);
  edge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edge.addColorStop(1, 'rgba(6, 10, 38, 0.42)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Adds a crisp sky-horizon & sun reflection gleam onto the mirrored lens so it pops with
 * vivid metallic-iridescent sports-lens reflections even in misty mountain lighting.
 */
function createMirroredLensMaterial(): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    map: createLensTexture(),
    color: 0xffffff,
    metalness: 0.62,
    roughness: 0.09,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.9,
    iridescenceIOR: 1.48,
    iridescenceThicknessRange: [220, 460],
    side: THREE.DoubleSide,
  });

  mat.customProgramCacheKey = () => 'cyclist-aero-lens-iridium-v1';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      `#include <lights_fragment_begin>
      {
        // Crisp upper sky & sun specular highlights across the curved polycarbonate shield
        IncidentLight lensSky;
        lensSky.color = vec3(2.2, 2.5, 3.1);
        lensSky.direction = normalize(vec3(0.35, 0.68, 0.64));
        lensSky.visible = true;
        RE_Direct(lensSky, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);

        IncidentLight lensRim;
        lensRim.color = vec3(1.1, 1.35, 2.2);
        lensRim.direction = normalize(vec3(-0.62, 0.35, 0.70));
        lensRim.visible = true;
        RE_Direct(lensRim, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);

        // Subtle synthetic horizon reflection band (vivid cobalt-cyan sky above, deep violet below)
        vec3 refl = reflect(-geometryViewDir, geometryNormal);
        float skyBand = smoothstep(-0.08, 0.42, refl.y);
        float fresnel = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 2.2);
        vec3 envTint = mix(vec3(0.08, 0.11, 0.42), vec3(0.36, 0.72, 1.0), skyBand);
        reflectedLight.indirectSpecular += envTint * (0.28 + fresnel * 0.65);
      }`
    );
  };
  return mat;
}

/**
 * Builds an extruded curved strip along a path of 3D points with rectangular cross-section
 * (height along Y, depth along outward normal), used for the sporty white brow bar & nose rim.
 */
function createFrameRail(
  points: THREE.Vector3[],
  halfHeightMm: (t: number) => number,
  halfDepthMm: (t: number) => number
): THREE.BufferGeometry {
  const n = points.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const outward = new THREE.Vector3();

  // 4-corner cross section around each point: [top-front, top-back, bot-back, bot-front]
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    tangent.subVectors(next, prev).normalize();
    outward.crossVectors(up, tangent).normalize();
    // Ensure outward faces away from head centre (0, 0, WRAP_Z_CENTER * MM)
    if (outward.x * p.x + outward.z * (p.z - WRAP_Z_CENTER * MM) < 0) outward.negate();

    const hh = halfHeightMm(t) * MM;
    const hd = halfDepthMm(t) * MM;
    const corners: [number, number][] = [
      [hh, hd],
      [hh, -hd],
      [-hh, -hd],
      [-hh, hd],
    ];
    for (const [dy, do_] of corners) {
      positions.push(p.x + outward.x * do_, p.y + dy, p.z + outward.z * do_);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      indices.push(a + k, b + k, a + k2, a + k2, b + k, b + k2);
    }
  }
  // End caps
  indices.push(0, 2, 1, 0, 3, 2);
  const last = (n - 1) * 4;
  indices.push(last, last + 1, last + 2, last, last + 2, last + 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds the white glossy upper brow frame, sculpted temple arms, rubber ear socks & nose pads. */
function buildFrameParts(): {
  whiteFrame: THREE.BufferGeometry;
  darkRubber: THREE.BufferGeometry;
  accentMetal: THREE.BufferGeometry;
} {
  const whiteParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const metalParts: THREE.BufferGeometry[] = [];

  // 1. Continuous aerodynamic top brow bar hugging the upper edge of the shield lens
  const browPts: THREE.Vector3[] = [];
  const browSteps = 36;
  for (let i = 0; i <= browSteps; i++) {
    const u = i / browSteps;
    const a = (u * 2 - 1) * (MAX_ANGLE + 0.03);
    const y = lensTopY(Math.min(Math.abs(a), MAX_ANGLE)) + 1.2;
    browPts.push(shieldPoint(a, y, 1.4));
  }
  whiteParts.push(
    createFrameRail(
      browPts,
      (t) => {
        const edge = Math.abs(t * 2 - 1);
        // Slightly bolder at centre bridge and outer temple hinge
        return 2.25 + Math.exp(-((edge / 0.14) ** 2)) * 1.15 + Math.pow(edge, 3) * 1.45;
      },
      (t) => {
        const edge = Math.abs(t * 2 - 1);
        return 2.3 + Math.pow(edge, 2.5) * 1.2;
      }
    )
  );

  // 2. Sculpted side hinge cheeks & aero temple arms (routing cleanly outside helmet straps & over ears)
  for (const side of [-1, 1] as const) {
    // Side wing connecting brow outer edge down slightly along temple edge of lens
    const cornerTop = shieldPoint(side * (MAX_ANGLE + 0.02), lensTopY(MAX_ANGLE) + 1.0, 1.5);
    const cornerMid = shieldPoint(side * (MAX_ANGLE + 0.02), lensTopY(MAX_ANGLE) - 6.8, 1.2);
    const hingeCurve = new THREE.CatmullRomCurve3([cornerTop, cornerMid]);
    whiteParts.push(new THREE.TubeGeometry(hingeCurve, 6, 2.8 * MM, 6, false).toNonIndexed());

    // Front glossy white temple arm: sweeps from lens hinge back past the helmet strap to above the ear
    const armFrontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cornerMid.x, cornerMid.y + 2.5 * MM, cornerMid.z),
      new THREE.Vector3(side * 77.5 * MM, 11.2 * MM, -44 * MM),
      new THREE.Vector3(side * 81.2 * MM, 12.2 * MM, -24 * MM),
      new THREE.Vector3(side * 81.0 * MM, 13.0 * MM, -4 * MM),
    ]);
    whiteParts.push(
      createFrameRail(
        armFrontCurve.getPoints(14),
        (t) => THREE.MathUtils.lerp(4.0, 2.5, t),
        (t) => THREE.MathUtils.lerp(2.3, 1.7, t)
      ).toNonIndexed()
    );

    // Metallic silver/blue-tinted Oakley-style sport icon bar on outer temple arm
    const iconBox = new THREE.BoxGeometry(1.6 * MM, 3.0 * MM, 10.5 * MM);
    iconBox.translate(side * 80.5 * MM, 11.6 * MM, -39 * MM);
    metalParts.push(iconBox.toNonIndexed());

    // Rear matte black rubber ear sock hooking cleanly over and behind the ear
    const earSockCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 81.0 * MM, 13.0 * MM, -5 * MM),
      new THREE.Vector3(side * 80.2 * MM, 13.2 * MM, 10 * MM),
      new THREE.Vector3(side * 78.2 * MM, 9.5 * MM, 21 * MM),
      new THREE.Vector3(side * 76.2 * MM, 2.5 * MM, 27 * MM),
    ]);
    darkParts.push(
      createFrameRail(
        earSockCurve.getPoints(12),
        (t) => THREE.MathUtils.lerp(2.6, 2.1, t),
        (t) => THREE.MathUtils.lerp(1.9, 1.5, t)
      ).toNonIndexed()
    );

    // Black silicone nose pad resting cleanly against the side of the nose bridge
    const pad = new THREE.SphereGeometry(3.2 * MM, 10, 8);
    pad.scale(0.65, 1.65, 0.9);
    pad.rotateY(side * -0.45);
    pad.translate(side * 7.6 * MM, -3.5 * MM, -94.2 * MM);
    darkParts.push(pad.toNonIndexed());
  }

  // Dark inner nose-bridge clip connecting the two silicone pads to the lens arch
  const bridgeArch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.2 * MM, -6.5 * MM, -96.5 * MM),
    new THREE.Vector3(-5.8 * MM, -1.5 * MM, -99.2 * MM),
    new THREE.Vector3(0, 1.0 * MM, -100.2 * MM),
    new THREE.Vector3(5.8 * MM, -1.5 * MM, -99.2 * MM),
    new THREE.Vector3(8.2 * MM, -6.5 * MM, -96.5 * MM),
  ]);
  darkParts.push(new THREE.TubeGeometry(bridgeArch, 16, 1.65 * MM, 6, false).toNonIndexed());

  const normalizePart = (g: THREE.BufferGeometry) => {
    const out = g.index ? g.toNonIndexed() : g;
    out.deleteAttribute('uv');
    return out;
  };

  return {
    whiteFrame: mergeGeometries(whiteParts.map(normalizePart)),
    darkRubber: mergeGeometries(darkParts.map(normalizePart)),
    accentMetal: mergeGeometries(metalParts.map(normalizePart)),
  };
}

/**
 * Pro aero wrap-around road cycling sunglasses (glossy white half-rim frame,
 * iridescent sapphire-cobalt mirrored shield lens, black rubber ear socks & nose pads).
 */
export function createCyclingSunglasses(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'riderSunglasses';

  const lensMat = createMirroredLensMaterial();
  const whiteFrameMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6f9,
    roughness: 0.22,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.88,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    roughness: 0.25,
    metalness: 0.82,
  });

  const lens = new THREE.Mesh(createLensGeometry(), lensMat);
  lens.castShadow = true;

  const { whiteFrame, darkRubber, accentMetal } = buildFrameParts();
  const frameMesh = new THREE.Mesh(whiteFrame, whiteFrameMat);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;

  const rubberMesh = new THREE.Mesh(darkRubber, rubberMat);
  const accentMesh = new THREE.Mesh(accentMetal, accentMat);

  group.add(lens, frameMesh, rubberMesh, accentMesh);
  return group;
}
