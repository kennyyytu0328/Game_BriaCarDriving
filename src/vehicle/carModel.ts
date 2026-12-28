import * as THREE from 'three';
import { buildDetails } from './bria/details';
import { buildBodyPanels, buildCabinPanels, buildLining } from './bria/panels';
import { surfaces, WHEEL } from './bria/shape';
import { createWheelFactory } from './bria/wheels';
import { CarMaterialKey, createCarMaterials } from './loft/materials';
import { PartBin } from './loft/patch';
import { assembleRig } from './loft/rig';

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

/**
 * Foxtron Bria hero car, fully modelled: every lamp, seam, letter and grille bar is geometry cut
 * from the lofted body in `./bria`, merged into one mesh per material.
 */
export function createFoxtronBriaRig(options: CarModelOptions = {}): CarRig {
  const materials = createCarMaterials({
    body: options.bodyColor ?? 0xa7c4b5,
    trim: options.trimColor ?? 0x1d2023,
    accent: options.accentColor ?? 0xc9cfd4,
  });
  const bin = new PartBin<CarMaterialKey>();
  buildBodyPanels(bin);
  buildCabinPanels(bin);
  buildLining(bin);
  buildDetails(bin);
  return assembleRig({
    name: 'Bria', bin, materials, surfaces, wheel: WHEEL,
    makeWheel: createWheelFactory(materials),
    caliper: materials.clad,
  });
}
