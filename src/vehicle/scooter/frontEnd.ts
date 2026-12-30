import * as THREE from 'three';
import { curve, lerp } from '../loft/curves';
import { CENTER } from '../loft/cutting';
import { carve, convexUY, gridPatch, PartBin, split } from '../loft/patch';
import { blob, box, transform } from '../loft/primitives';
import { buildMeshes, ScooterBin, ScooterMaterialKey, ScooterMaterials } from './materials';
import { barrel, drum, pipe, Point3, raisePair } from './parts';
import { LAYOUT } from './shape';
import { createDashTexture } from './textures';

const { WHEEL_RADIUS: R, FRONT_Z, GRIP } = LAYOUT;

const fenderHalfWidth = curve([[-0.835, 0.006], [-0.815, 0.034], [-0.77, 0.062], [-0.7, 0.082], [-0.6, 0.092], [-0.5, 0.086], [-0.43, 0.066]]);
const fenderTopY = curve([[-0.835, 0.386], [-0.815, 0.41], [-0.77, 0.449], [-0.7, 0.49], [-0.6, 0.523], [-0.5, 0.52], [-0.43, 0.49]]);
const fenderEdgeY = curve([[-0.835, 0.376], [-0.7, 0.384], [-0.6, 0.392], [-0.5, 0.375], [-0.43, 0.345]]);

/** Beak-shaped front mudguard. */
function addFender(bin: ScooterBin): void {
  bin.addPair('paint', gridPatch(36, 18, (i, j) => {
    const z = lerp(-0.835, -0.43, (i / 35) ** 1.5);
    const angle = (j / 17) * (Math.PI / 2);
    const x = j === 17 ? 0 : fenderHalfWidth(z) * Math.cos(angle) ** 0.8;
    return [x, lerp(fenderEdgeY(z), fenderTopY(z), Math.sin(angle) ** 0.95), z, z, 0];
  }, [0, 0.36, FRONT_Z]));
}

/** Telescopic fork, drum-brake anchor, torque arm and cables. */
function addFork(bin: ScooterBin): void {
  const at = (x: number, y: number): Point3 => [x, y, FRONT_Z + (y - R) * Math.tan(LAYOUT.RAKE)];
  for (const x of [-0.066, 0.066]) {
    bin.add('silver', barrel(at(x, R - 0.012), at(x, 0.4), 0.0175, 0.0165, 18), drum(at(x, R), 0.022, 0.03));
    bin.add('chrome', barrel(at(x, 0.39), at(x, 0.44), 0.011, 0.011, 16), drum([x + Math.sign(x) * 0.018, R, FRONT_Z], 0.01, 0.012, 0.01, 6));
  }
  bin.add('alloyDark', barrel(at(-0.04, 0.47), at(0.04, 0.47), 0.013), barrel(at(0, 0.48), at(0, 0.66), 0.017));
  bin.add('silver', drum([-0.046, R, FRONT_Z], 0.062, 0.014, 0.056));
  bin.add('silver', pipe([[-0.056, R - 0.05, FRONT_Z + 0.005], [-0.064, R - 0.045, FRONT_Z + 0.03], [-0.066, R - 0.035, FRONT_Z + 0.06]], 0.0065, 10));
  bin.add('gap', pipe([[-0.066, R - 0.035, FRONT_Z + 0.05], [-0.07, R, FRONT_Z + 0.13], [-0.066, 0.3, FRONT_Z + 0.16], [-0.04, 0.45, FRONT_Z + 0.13]], 0.0048));
  bin.add('gap', pipe([[-0.06, R + 0.005, FRONT_Z + 0.03], [-0.074, R + 0.03, FRONT_Z + 0.115], [-0.07, 0.32, FRONT_Z + 0.145], [-0.04, 0.45, FRONT_Z + 0.12]], 0.0042));
}

const cowlCenterY = curve([[0, 0.952], [0.08, 0.956], [0.13, 0.964], [0.175, 0.968]]);
const cowlHalfHeight = curve([[0, 0.063], [0.06, 0.059], [0.1, 0.046], [0.14, 0.03], [0.175, 0.022]]);
const cowlFrontZ = curve([[0, -0.565], [0.05, -0.558], [0.1, -0.522], [0.14, -0.468], [0.175, -0.425]]);
const cowlBackZ = curve([[0, -0.388], [0.08, -0.384], [0.175, -0.378]]);

/** Wing-shaped handlebar cowl: painted front with the headlamp, grey rear with the clock. */
function addCowl(bin: ScooterBin): void {
  const segments = 48;
  const skin = gridPatch(30, segments + 1, (i, j) => {
    const x = (i / 29) * 0.175;
    const angle = (j / segments) * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const front = cowlFrontZ(x);
    const back = cowlBackZ(x);
    const half = (back - front) / 2;
    // The crown sits further back than the chin, so the lamp face leans rearwards
    const lean = s * 0.022 * (1 - x / 0.175);
    return [
      x,
      cowlCenterY(x) + cowlHalfHeight(x) * Math.sign(s) * Math.abs(s) ** 0.82,
      (front + back) / 2 + half * Math.sign(c) * Math.abs(c) ** 0.82 + lean,
      x,
      0,
    ];
  }, [0.05, 0.955, -0.46]);
  const halves = split(skin, (_x, y, z) => z + 0.445 - (y - 0.955) * 0.35);
  const seam = split(halves.outside, (_x, y, z) => z + 0.441 - (y - 0.955) * 0.35);
  bin.addPair('gap', seam.inside);
  bin.addPair('clad', seam.outside);

  const outline: [number, number][] = [[CENTER, 0.992], [0.05, 0.992], [0.094, 0.98], [0.098, 0.966], [0.074, 0.93], [0.044, 0.914], [CENTER, 0.91]];
  const bezel = carve(halves.inside, convexUY(outline, -0.005));
  const lens = carve(bezel.inside, convexUY(outline));
  bin.addPair('paint', bezel.outside);
  bin.addPair('gloss', lens.outside);
  raisePair(bin, 'lens', lens.inside, 0.004);
  bin.add('lampWhite', blob([0, 0.952, -0.557], [0.027, 0.021, 0.014], 1, 10));

  // Neck funnel down into the shield
  const neckWidth = curve([[0.84, 0.058], [0.88, 0.068], [0.92, 0.1]]);
  bin.addPair('clad', gridPatch(17, 10, (i, j) => {
    const y = lerp(0.84, 0.925, j / 9);
    const angle = (i / 16) * Math.PI;
    const width = neckWidth(y);
    return [Math.sin(angle) * width, y, -0.438 - Math.cos(angle) * width * 0.75, 0, 0];
  }, [0, 0.88, -0.438]));
}

/** Grips, switch pods, brake levers and mirrors. */
function addControls(bin: ScooterBin): void {
  const [gx, gy, gz] = GRIP;
  bin.addPair('gap', barrel([gx - 0.06, gy, gz], [gx + 0.058, gy, gz + 0.012], 0.0165, 0.0165, 18));
  for (let k = 0; k < 8; k++) bin.addPair('plastic', drum([gx - 0.045 + k * 0.012, gy, gz + 0.001 + k * 0.0012], 0.0178, 0.005));
  bin.addPair('plastic', drum([gx + 0.06, gy, gz + 0.012], 0.0195, 0.01));
  bin.addPair('plastic', blob([0.163, gy, gz + 0.004], [0.02, 0.028, 0.027], 0.5, 10));
  bin.addPair('silver', box([0.016, 0.007, 0.008], [0.163, gy + 0.012, gz + 0.03]), box([0.012, 0.006, 0.008], [0.163, gy - 0.006, gz + 0.031]));
  bin.addPair('silver', pipe([[0.165, gy - 0.004, gz - 0.03], [0.2, gy - 0.006, gz - 0.052], [0.25, gy - 0.008, gz - 0.05], [0.305, gy - 0.008, gz - 0.034]], 0.0055, 16));

  bin.addPair('plastic', barrel([0.15, 0.985, -0.415], [0.152, 1.005, -0.417], 0.01, 0.008));
  bin.addPair('plastic', pipe([[0.152, 1.0, -0.417], [0.165, 1.04, -0.425], [0.2, 1.085, -0.432], [0.226, 1.112, -0.43]], 0.0055, 20));
  const housing = blob([0, 0, 0], [0.071, 0.042, 0.022], 0.72, 14);
  const glass = blob([0, 0, 0], [0.064, 0.036, 0.003], 0.72, 12);
  const pose = new THREE.Matrix4().makeRotationZ(0.2).multiply(new THREE.Matrix4().makeRotationY(-0.14)).setPosition(0.268, 1.134, -0.43);
  bin.addPair('plastic', transform(housing, pose));
  bin.addPair('chrome', transform(glass, pose.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0215))));
}

export interface FrontEnd {
  /** Fixed raked mount; add to the leaning body. */
  mount: THREE.Group;
  /** Rotate around Y to steer. */
  steer: THREE.Group;
  wheelMount: THREE.Group;
  /** Current grip centre in the space of the leaning body. */
  gripPosition: (side: -1 | 1, out: THREE.Vector3) => THREE.Vector3;
  /** Current handlebar rotation in the same space. */
  barRotation: (out: THREE.Quaternion) => THREE.Quaternion;
}

export function createFrontEnd(materials: ScooterMaterials): FrontEnd {
  const bin = new PartBin<ScooterMaterialKey>();
  addFender(bin);
  addFork(bin);
  addCowl(bin);
  addControls(bin);

  // Parts are modelled in body coordinates; the raked axis is inserted around them
  const mount = new THREE.Group();
  mount.position.set(...LAYOUT.STEER_PIVOT);
  mount.rotation.x = LAYOUT.RAKE;
  const steer = new THREE.Group();
  steer.name = 'steer';
  mount.add(steer);
  mount.updateMatrix();
  const content = buildMeshes(bin, materials, 'scooter_front');
  mount.matrix.clone().invert().decompose(content.position, content.quaternion, content.scale);
  content.updateMatrix();
  steer.add(content);

  const dash = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32),
    new THREE.MeshStandardMaterial({ map: createDashTexture(), roughness: 0.25 })
  );
  dash.scale.set(0.068, 0.032, 1);
  dash.position.set(0, 1.0155, -0.448);
  dash.rotation.x = -Math.PI / 2 + 0.16;
  content.add(dash);

  const wheelMount = new THREE.Group();
  wheelMount.position.set(0, R, FRONT_Z);
  content.add(wheelMount);

  return {
    mount,
    steer,
    wheelMount,
    gripPosition(side, out) {
      steer.updateMatrix();
      return out
        .set(side * GRIP[0], GRIP[1], GRIP[2])
        .applyMatrix4(content.matrix)
        .applyMatrix4(steer.matrix)
        .applyMatrix4(mount.matrix);
    },
    barRotation: (out) => out.copy(mount.quaternion).multiply(steer.quaternion).multiply(content.quaternion),
  };
}
