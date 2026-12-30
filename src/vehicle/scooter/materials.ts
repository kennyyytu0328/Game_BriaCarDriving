import * as THREE from 'three';
import { createCarMaterials } from '../loft/materials';
import { PartBin } from '../loft/patch';

export const SCOOTER_COLORS = {
  SILVER: 0xa9adb1, // 銀灰（主色）
  WHITE: 0xf1f3f5, // 珍珠白
  LOWER_GREY: 0x3d4349, // 下半部深灰飾板
  MAT_RED: 0xb3141c,
  MAT_GREY: 0x34393f,
} as const;

export function createScooterMaterials() {
  const base = createCarMaterials({
    body: SCOOTER_COLORS.SILVER,
    trim: SCOOTER_COLORS.LOWER_GREY,
    accent: 0xc3c8cc,
  });
  // Thin plastic shells are seen from both sides (fender, apron, tail)
  base.paint.side = THREE.DoubleSide;
  base.clad.side = THREE.DoubleSide;
  base.clad.roughness = 0.5;
  base.paint.metalness = 0.45;
  base.lampRed.color.setHex(0x7c0a0c);
  base.lampRed.roughness = 0.12;
  const { envMap } = base.paint;
  return {
    ...base,
    seat: new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.78, envMap, envMapIntensity: 0.35 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.55, envMap, envMapIntensity: 0.4 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xa2a7ac, metalness: 0.65, roughness: 0.36, envMap, envMapIntensity: 0.75 }),
    lens: new THREE.MeshPhysicalMaterial({
      color: 0xb9c2c8,
      metalness: 0.75,
      roughness: 0.16,
      envMap,
      envMapIntensity: 1.05,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      flatShading: true,
    }),
    amber: new THREE.MeshStandardMaterial({ color: 0xe08a2c, emissive: 0xff8a1a, emissiveIntensity: 0.35, roughness: 0.25 }),
  };
}

export type ScooterMaterials = ReturnType<typeof createScooterMaterials>;
export type ScooterMaterialKey = keyof ScooterMaterials;
export type ScooterBin = PartBin<ScooterMaterialKey>;

const NO_SHADOW: ReadonlySet<ScooterMaterialKey> = new Set(['lens', 'lampWhite', 'lampRed', 'gap', 'reflector', 'amber']);

/** One mesh per material, so a whole assembly costs a handful of draw calls. */
export function buildMeshes(bin: ScooterBin, materials: ScooterMaterials, name: string): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  for (const key of bin.keys()) {
    const mesh = new THREE.Mesh(bin.build(key), materials[key]);
    mesh.name = `${name}_${key}`;
    mesh.castShadow = !NO_SHADOW.has(key);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
