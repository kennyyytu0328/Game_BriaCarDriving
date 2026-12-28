import * as THREE from 'three';
import { CarMaterials } from '../loft/materials';
import { fromGeometry, gridPatch, Patch, toGeometry } from '../loft/patch';
import { revolve, RIM_LIP, RIM_SECTION, tireSection, wheelFactory, WheelFactory, WheelLayer } from '../loft/wheelParts';
import { WHEEL } from './shape';

const BLADE_COUNT = 10;
const LUG_COUNT = 5;
/** Leaf-shaped turbine blade, twisted along its length; angles advance with radius for the swirl. */
function blade(index: number, offset: number, widthScale: number, faceX: number): Patch {
  const rows = 12;
  const cols = 7;
  const base = (index / BLADE_COUNT) * Math.PI * 2 + offset;
  return gridPatch(
    cols,
    rows,
    (i, j) => {
      const t = j / (rows - 1);
      const s = (i / (cols - 1)) * 2 - 1;
      const r = 0.045 + t * 0.18;
      const width = widthScale * (0.009 + 0.02 * Math.sin(Math.PI * t ** 1.15) + 0.006 * t);
      const angle = base + 0.17 * t * t + (s * width) / r;
      const dish = 0.022 * Math.sin(Math.PI * Math.min(1, t * 1.05));
      // Crowned face with one edge rolled back, so every blade catches light differently
      const x = faceX - dish - 0.016 * s * s - 0.012 * s * t;
      return [x, r * Math.cos(angle), r * Math.sin(angle), 0, 0];
    },
    [-1, 0, 0],
    false
  );
}

function hubPatches(): { bright: Patch[]; dark: Patch[] } {
  const cap = revolve([[0.07, 0.062], [0.092, 0.058], [0.098, 0.05], [0.099, 0.034]], 32);
  const center = revolve([[0.099, 0.034], [0.104, 0.031], [0.106, 0.02], [0.106, 0]], 24);
  const lugs = Array.from({ length: LUG_COUNT }, (_, i) => {
    const angle = (i / LUG_COUNT) * Math.PI * 2;
    const m = new THREE.Matrix4()
      .makeRotationZ(-Math.PI / 2)
      .setPosition(0.099, Math.cos(angle) * 0.045, Math.sin(angle) * 0.045);
    return fromGeometry(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 6), m);
  });
  return { bright: lugs, dark: [cap, center] };
}

/** Geometry shared by all four wheels, modelled with the outer face towards +X. */
export function createWheelFactory(materials: CarMaterials): WheelFactory {
  const hub = hubPatches();
  const indices = Array.from({ length: BLADE_COUNT }, (_, i) => i);
  const layers: WheelLayer[] = [
    [toGeometry([revolve(tireSection(WHEEL.radius))]), materials.tire],
    [toGeometry([revolve(RIM_LIP), ...indices.map((i) => blade(i, 0, 1, 0.102)), ...hub.bright]), materials.alloyBright],
    [toGeometry([revolve(RIM_SECTION), ...indices.map((i) => blade(i, 0.3, 0.85, 0.086)), ...hub.dark]), materials.alloyDark],
    [toGeometry([revolve([[0.012, 0.165], [0.03, 0.165], [0.03, 0.05]], 40)]), materials.brakeDisc],
  ];
  return wheelFactory(layers, materials);
}
