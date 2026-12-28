import * as THREE from 'three';

/** Tail / high-mount brake lamp glow while not braking. */
export const LAMP_RED_IDLE = 0.55;
export const STOP_LAMP_IDLE = 0.05;

export interface CarColors {
  body: number;
  trim: number;
  accent: number;
}

/**
 * Procedural daylight reflection probe (sky gradient, warm sun, dark ground and overhead softboxes).
 * It is lighting only: it gives paint, glass and alloy moving highlights without surface textures.
 */
function createReflectionProbe(): THREE.DataTexture {
  const w = 256;
  const h = 128;
  // Half floats can be filtered on every WebGL2 device; 32-bit floats cannot on many phones
  const data = new Uint16Array(w * h * 4);
  const half = THREE.DataUtils.toHalfFloat;
  const soft = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);
  for (let j = 0; j < h; j++) {
    const elevation = ((j + 0.5) / h - 0.5) * Math.PI;
    for (let i = 0; i < w; i++) {
      const azimuth = ((i + 0.5) / w) * Math.PI * 2;
      const up = Math.max(0, elevation / (Math.PI / 2));
      const sky = soft(-0.03, 0.05, elevation);
      let r = THREE.MathUtils.lerp(0.075, 0.95 - up * 0.55, sky);
      let g = THREE.MathUtils.lerp(0.08, 1.02 - up * 0.5, sky);
      let b = THREE.MathUtils.lerp(0.08, 1.1 - up * 0.38, sky);
      // Treeline / hillside silhouette: the dark band that defines the shoulder reflections
      const ridge = 0.13 + 0.05 * Math.sin(azimuth * 3) + 0.03 * Math.sin(azimuth * 7 + 1);
      const hill = (1 - soft(ridge, ridge + 0.05, elevation)) * sky;
      r = THREE.MathUtils.lerp(r, 0.13, hill * 0.8);
      g = THREE.MathUtils.lerp(g, 0.17, hill * 0.8);
      b = THREE.MathUtils.lerp(b, 0.16, hill * 0.8);
      // Bright cloud strips read as long studio highlights along the bodywork
      const strip = soft(0.62, 0.7, elevation) * (1 - soft(0.92, 1.0, elevation));
      const breakup = 0.55 + 0.45 * Math.sin(azimuth * 2 + 0.6);
      const glow = strip * breakup * 2.6;
      const k = (j * w + i) * 4;
      data[k] = half(r + glow);
      data[k + 1] = half(g + glow);
      data[k + 2] = half(b + glow);
      data[k + 3] = half(1);
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createCarMaterials(colors: CarColors) {
  const envMap = createReflectionProbe();
  const standard = (params: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 0.6, ...params });

  return {
    paint: new THREE.MeshPhysicalMaterial({
      color: colors.body,
      envMap,
      envMapIntensity: 0.62,
      metalness: 0.18,
      roughness: 0.38,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    }),
    clad: standard({ color: colors.trim, metalness: 0.05, roughness: 0.62 }),
    gloss: standard({ color: 0x07090b, metalness: 0.1, roughness: 0.12, envMapIntensity: 0.5 }),
    gap: standard({ color: 0x050607, roughness: 0.9, envMapIntensity: 0.1 }),
    satin: standard({ color: colors.accent, metalness: 0.85, roughness: 0.3, envMapIntensity: 0.9 }),
    pillar: standard({ color: 0x6d7478, metalness: 0.75, roughness: 0.36, envMapIntensity: 0.8 }),
    glass: standard({
      color: 0x080c10,
      metalness: 0.1,
      roughness: 0.04,
      envMapIntensity: 0.85,
      transparent: true,
      opacity: 0.9,
    }),
    interior: standard({ color: 0x2b2e33, roughness: 0.85, envMapIntensity: 0.3 }),
    // Back faces of the shell, so nothing is see-through behind the tinted glass
    lining: standard({
      color: 0x0d0f12,
      roughness: 0.95,
      envMapIntensity: 0.1,
      side: THREE.BackSide,
    }),
    lampWhite: standard({
      color: 0xffffff,
      emissive: 0xe6f4ff,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
    lampRed: standard({
      color: 0x5a0402,
      emissive: 0xff2018,
      emissiveIntensity: LAMP_RED_IDLE,
      toneMapped: false, // filmic tone mapping would shift bright red towards orange
      roughness: 0.25,
    }),
    stopLamp: standard({
      color: 0x3a0505,
      emissive: 0xff2018,
      emissiveIntensity: STOP_LAMP_IDLE,
      toneMapped: false,
      roughness: 0.25,
    }),
    reflector: standard({ color: 0xa3150f, emissive: 0x7a0d08, emissiveIntensity: 0.4, roughness: 0.25 }),
    lampSmoke: standard({ color: 0x3d0606, metalness: 0.1, roughness: 0.1, envMapIntensity: 0.6 }),
    chrome: standard({ color: 0xd5dade, metalness: 1, roughness: 0.16, envMapIntensity: 1 }),
    caliper: standard({ color: 0xc4161c, roughness: 0.35 }),
    badge: standard({ color: 0xf1f5f8, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.3 }),
    lettering: standard({ color: 0x7d7262, metalness: 1, roughness: 0.22, envMapIntensity: 1 }),
    plate: standard({ color: 0xf2f4f5, roughness: 0.45, envMapIntensity: 0.4 }),
    tire: standard({ color: 0x141518, roughness: 0.88, envMapIntensity: 0.25 }),
    alloyBright: standard({ color: 0xb4babf, metalness: 0.95, roughness: 0.27, envMapIntensity: 0.9 }),
    alloyDark: standard({ color: 0x23272c, metalness: 0.7, roughness: 0.4, envMapIntensity: 0.6 }),
    brakeDisc: standard({ color: 0x84898d, metalness: 0.9, roughness: 0.4 }),
  };
}

export type CarMaterials = ReturnType<typeof createCarMaterials>;
export type CarMaterialKey = keyof CarMaterials;
