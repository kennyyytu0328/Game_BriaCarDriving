import * as THREE from 'three';
import { fromGeometry, PartBin } from '../loft/patch';
import { revolve } from '../loft/wheelParts';
import { buildMeshes, ScooterMaterialKey, ScooterMaterials } from './materials';
import { drum } from './parts';
import { LAYOUT } from './shape';

const R = LAYOUT.WHEEL_RADIUS;
const RIM = 0.137;
const SPOKES = 3;

type Section = [number, number][];

const mirrored = (half: Section): Section => [...half.slice(1).reverse().map(([x, r]): [number, number] => [-x, r]), ...half];

/** 90/90-10 tyre: rounded crown with two water grooves. */
const TIRE: Section = mirrored([
  [0, R], [0.01, R - 0.0005], [0.0115, R - 0.004], [0.0145, R - 0.004], [0.016, R - 0.0015], [0.028, R - 0.006],
  [0.038, R - 0.014], [0.0445, R - 0.027], [0.046, R - 0.042], [0.043, R - 0.058], [0.037, RIM + 0.007], [0.033, RIM - 0.001],
]);
const RIM_BARREL: Section = mirrored([[0, 0.112], [0.02, 0.114], [0.026, 0.122], [0.033, 0.126], [0.037, 0.134], [0.035, 0.141]]);
/** Same section turned over, so the rim is also closed towards the tyre. */
const RIM_OUTER: Section = [...mirrored([[0, 0.12], [0.03, 0.134], [0.035, 0.141]])];

/** Broad swept vane of the cast wheel, in the wheel plane. */
function spokeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.022, 0.03);
  shape.bezierCurveTo(-0.034, 0.06, -0.034, 0.085, -0.012, 0.118);
  shape.lineTo(0.042, 0.11);
  shape.bezierCurveTo(0.016, 0.085, 0.014, 0.06, 0.024, 0.03);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10,
  });
  return geo.translate(0, 0, -0.006).rotateY(Math.PI / 2);
}

function addTreadBlocks(bin: PartBin<ScooterMaterialKey>): void {
  const groove = new THREE.BoxGeometry(0.018, 0.003, 0.004);
  const count = 26;
  for (let k = 0; k < count; k++) {
    for (const side of [-1, 1]) {
      const spin = new THREE.Matrix4().makeRotationX(((k + (side > 0 ? 0.5 : 0)) / count) * Math.PI * 2);
      const place = new THREE.Matrix4()
        .makeTranslation(side * 0.0295, R - 0.0079, 0)
        .multiply(new THREE.Matrix4().makeRotationZ(-side * 0.5))
        .multiply(new THREE.Matrix4().makeRotationY(side * 0.55));
      bin.add('gap', fromGeometry(groove, spin.multiply(place)));
    }
  }
}

/** Builds both cast three-spoke wheels; they share geometry and spin around X. */
export function createWheels(materials: ScooterMaterials): { front: THREE.Group; rear: THREE.Group } {
  const bin = new PartBin<ScooterMaterialKey>();
  bin.add('tire', revolve(TIRE, 48));
  bin.add('silver', revolve(RIM_BARREL.slice().reverse(), 48), revolve(RIM_OUTER, 48));
  bin.add('silver', drum([0, 0, 0], 0.04, 0.062), drum([0, 0, 0], 0.024, 0.09));
  const spoke = spokeGeometry();
  for (let k = 0; k < SPOKES; k++) {
    bin.add('silver', fromGeometry(spoke, new THREE.Matrix4().makeRotationX((k / SPOKES) * Math.PI * 2)));
  }
  addTreadBlocks(bin);
  const front = buildMeshes(bin, materials, 'scooter_wheel');
  return { front, rear: front.clone() };
}
