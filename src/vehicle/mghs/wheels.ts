import * as THREE from 'three';
import { CarMaterials } from '../loft/materials';
import { fromGeometry, Patch, toGeometry } from '../loft/patch';
import { revolve, RIM_LIP, RIM_SECTION, tireSection, wheelFactory, WheelFactory, WheelLayer } from '../loft/wheelParts';
import { WHEEL } from './shape';

const SPOKES = 5;
type Polar = [radius: number, degrees: number];

/** Flat spoke outline in polar coordinates, extruded along the axle and repeated around the hub. */
function spokes(outline: Polar[], faceX: number, depth: number, bevel: number): Patch[] {
  const shape = new THREE.Shape(
    outline.map(([r, deg]) => {
      const a = (deg * Math.PI) / 180;
      return new THREE.Vector2(r * Math.sin(a), r * Math.cos(a));
    })
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1,
  });
  return Array.from({ length: SPOKES }, (_, i) => {
    const m = new THREE.Matrix4()
      .makeRotationX((i / SPOKES) * Math.PI * 2)
      .multiply(new THREE.Matrix4().makeTranslation(faceX - depth, 0, 0))
      // Shape plane -> wheel plane, extrusion towards +X
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
    return fromGeometry(geometry, m);
  });
}

/** Two-tone 19-inch wheel: machined swept blades over black twin spokes, red calipers behind. */
export function createWheelFactory(materials: CarMaterials): WheelFactory {
  const bright = [
    // Swept blade widening into a hooked head at the rim
    ...spokes([[0.055, -12], [0.13, -9], [0.226, -20], [0.226, 3], [0.175, 1], [0.14, 9], [0.055, 24]], 0.1, 0.014, 0.003),
    // Short counter blade closing the pocket
    ...spokes([[0.15, 15], [0.18, 8], [0.226, 10], [0.226, 19]], 0.096, 0.01, 0.002),
  ];
  const dark = [
    ...spokes([[0.045, -20], [0.13, -15], [0.226, -25], [0.226, 24], [0.14, 21], [0.045, 34]], 0.084, 0.03, 0),
    revolve([[0.06, 0.066], [0.094, 0.06], [0.102, 0.05], [0.102, 0]], 32),
  ];
  const layers: WheelLayer[] = [
    [toGeometry([revolve(tireSection(WHEEL.radius))]), materials.tire],
    [toGeometry([revolve(RIM_LIP), ...bright]), materials.alloyBright],
    [toGeometry([revolve(RIM_SECTION), ...dark]), materials.alloyDark],
    [toGeometry([revolve([[0.012, 0.165], [0.03, 0.165], [0.03, 0.05]], 40)]), materials.brakeDisc],
  ];
  return wheelFactory(layers, materials);
}
