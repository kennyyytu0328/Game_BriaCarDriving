import * as THREE from 'three';
import { createCarMaterials } from '../loft/materials';
import { PartBin } from '../loft/patch';
import { createGrainBumpTexture } from './textures';

export const SCOOTER_COLORS = {
  /** Metallic graphite-silver main panels (matches real Yamaha Jog Sweet two-tone silver). */
  SILVER: 0x9aa1a8,
  /** Contrasting brighter satin-silver lower boomerang skirt & outer apron wrap. */
  SKIRT_SILVER: 0xc2c8ce,
  /** Pearl white theme main panels. */
  WHITE: 0xf1f3f5,
  /** Contrasting satin cool-grey lower boomerang for the white theme. */
  SKIRT_WHITE_THEME: 0x626a73,
  /** Charcoal textured inner leg shield, side pocket & rear mudguard. */
  LOWER_GREY: 0x353a40,
  MAT_RED: 0xbe1822,
  MAT_GREY: 0x34393f,
} as const;

export function createScooterMaterials() {
  const base = createCarMaterials({
    body: SCOOTER_COLORS.SILVER,
    trim: SCOOTER_COLORS.LOWER_GREY,
    accent: 0xc6ccd2,
  });

  const { envMap } = base.paint;
  const seatGrain = createGrainBumpTexture(10);
  const plasticGrain = createGrainBumpTexture(8);

  // Main glossy metallic painted panels (nose shield, front fender, handlebar front cowl, rear side wings)
  base.paint.side = THREE.DoubleSide;
  base.paint.metalness = 0.56;
  base.paint.roughness = 0.2;
  base.paint.clearcoat = 1.0;
  base.paint.clearcoatRoughness = 0.05;
  base.paint.envMapIntensity = 1.15;

  // Textured charcoal matte cladding (inner shield, side recessed pocket, under-tail, splash flap)
  base.clad.side = THREE.DoubleSide;
  base.clad.roughness = 0.62;
  base.clad.metalness = 0.06;
  base.clad.bumpMap = plasticGrain;
  base.clad.bumpScale = 0.0012;
  base.clad.envMapIntensity = 0.42;

  // Glowing ruby tail-lamp core (visible through crystal ruby lens)
  base.lampRed.color.setHex(0x9a0c10);
  base.lampRed.emissive.setHex(0xff1418);
  base.lampRed.emissiveIntensity = 0.3;
  base.lampRed.roughness = 0.14;

  // Secondary metallic satin paint for the continuous outer boomerang skirt & apron surround
  const skirt = new THREE.MeshPhysicalMaterial({
    color: SCOOTER_COLORS.SKIRT_SILVER,
    metalness: 0.48,
    roughness: 0.28,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    envMap,
    envMapIntensity: 0.95,
    side: THREE.DoubleSide,
  });

  // Crystal-clear acrylic outer lamp cover (headlamp, front indicators, rear turn signal housing)
  const lens = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8fc,
    metalness: 0.05,
    roughness: 0.04,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    envMap,
    envMapIntensity: 1.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 1.49,
  });

  // Multi-faceted chrome reflector bowls behind clear lamp covers
  const reflectorBowl = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    metalness: 0.96,
    roughness: 0.1,
    envMap,
    envMapIntensity: 1.45,
    side: THREE.DoubleSide,
  });

  // Deep ruby-red crystal brake lens cover over the tail reflector
  const rubyLens = new THREE.MeshPhysicalMaterial({
    color: 0xcc1016,
    emissive: 0xd90a10,
    emissiveIntensity: 0.18,
    metalness: 0.08,
    roughness: 0.06,
    transparent: true,
    opacity: 0.78,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMap,
    envMapIntensity: 1.2,
  });

  return {
    ...base,
    skirt,
    lens,
    reflectorBowl,
    rubyLens,
    seat: new THREE.MeshStandardMaterial({
      color: 0x26292e,
      roughness: 0.76,
      metalness: 0.04,
      bumpMap: seatGrain,
      bumpScale: 0.0018,
      envMap,
      envMapIntensity: 0.38,
    }),
    plastic: new THREE.MeshStandardMaterial({
      color: 0x181a1e,
      roughness: 0.54,
      metalness: 0.08,
      bumpMap: plasticGrain,
      bumpScale: 0.0009,
      envMap,
      envMapIntensity: 0.45,
    }),
    silver: new THREE.MeshStandardMaterial({
      color: 0xb4bac0,
      metalness: 0.72,
      roughness: 0.3,
      envMap,
      envMapIntensity: 0.95,
    }),
    amber: new THREE.MeshStandardMaterial({
      color: 0xe89228,
      emissive: 0xff8a14,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.15,
    }),
  };
}

export type ScooterMaterials = ReturnType<typeof createScooterMaterials>;
export type ScooterMaterialKey = keyof ScooterMaterials;
export type ScooterBin = PartBin<ScooterMaterialKey>;

const NO_SHADOW: ReadonlySet<ScooterMaterialKey> = new Set([
  'lens',
  'rubyLens',
  'reflectorBowl',
  'lampWhite',
  'lampRed',
  'gap',
  'reflector',
  'amber',
]);

const TRANSPARENT_KEYS: ReadonlySet<ScooterMaterialKey> = new Set(['lens', 'rubyLens']);

/** Adds seamless box-projected UVs (metres) when a material uses a micro-grain bumpMap. */
function addBoxUvs(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(nrm.getX(i));
    const ay = Math.abs(nrm.getY(i));
    const az = Math.abs(nrm.getZ(i));
    if (ay >= ax && ay >= az) {
      uv[i * 2] = x;
      uv[i * 2 + 1] = z;
    } else if (ax >= az) {
      uv[i * 2] = z;
      uv[i * 2 + 1] = y;
    } else {
      uv[i * 2] = x;
      uv[i * 2 + 1] = y;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** One mesh per material, so a whole assembly costs a handful of draw calls. */
export function buildMeshes(bin: ScooterBin, materials: ScooterMaterials, name: string): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  for (const key of bin.keys()) {
    const geo = bin.build(key);
    const mat = materials[key];
    if ('bumpMap' in mat && mat.bumpMap) addBoxUvs(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `${name}_${key}`;
    mesh.castShadow = !NO_SHADOW.has(key);
    mesh.receiveShadow = !TRANSPARENT_KEYS.has(key);
    if (TRANSPARENT_KEYS.has(key)) mesh.renderOrder = 3;
    group.add(mesh);
  }
  return group;
}
