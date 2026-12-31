import * as THREE from 'three';
import { curve, lerp } from '../loft/curves';
import { CENTER } from '../loft/cutting';
import { carve, convexUY, gridPatch, PartBin, split } from '../loft/patch';
import { blob, box, transform } from '../loft/primitives';
import { buildMeshes, ScooterBin, ScooterMaterialKey, ScooterMaterials } from './materials';
import { barrel, creasedPatch, drum, pipe, Point3, raisePair } from './parts';
import { LAYOUT } from './shape';
import { createDashTexture } from './textures';

const { WHEEL_RADIUS: R, FRONT_Z, GRIP } = LAYOUT;

const fenderHalfWidth = curve([
  [-0.855, 0.006],
  [-0.825, 0.036],
  [-0.77, 0.068],
  [-0.695, 0.088],
  [-0.6, 0.096],
  [-0.5, 0.088],
  [-0.43, 0.066],
]);
const fenderTopY = curve([
  [-0.855, 0.378],
  [-0.825, 0.408],
  [-0.77, 0.448],
  [-0.695, 0.486],
  [-0.6, 0.514],
  [-0.5, 0.508],
  [-0.43, 0.482],
]);
const fenderEdgeY = curve([
  [-0.855, 0.372],
  [-0.72, 0.378],
  [-0.6, 0.386],
  [-0.5, 0.368],
  [-0.43, 0.338],
]);

/** Sharp, low-slung aerodynamic beak front mudguard with crisp side cheek creases & central spine. */
function addFender(bin: ScooterBin): void {
  bin.addPair(
    'paint',
    creasedPatch(
      38,
      20,
      (i, j) => {
        const z = lerp(-0.855, -0.43, (i / 37) ** 1.45);
        const angle = (j / 19) * (Math.PI / 2);
        const x = j === 19 ? 0 : fenderHalfWidth(z) * Math.cos(angle) ** 0.72;
        const spine = Math.sin(angle) ** 7 * 0.008 * Math.max(0, 1 - Math.abs(z + 0.66) * 2.1);
        return [x, lerp(fenderEdgeY(z), fenderTopY(z), Math.sin(angle) ** 0.88) + spine, z, z, 0];
      },
      [0, 0.35, FRONT_Z],
      { creaseJ: [7] }
    )
  );
  const lipPts: Point3[] = Array.from({ length: 18 }, (_, i) => {
    const z = lerp(-0.848, -0.435, (i / 17) ** 1.38);
    return [fenderHalfWidth(z) * 0.99, fenderEdgeY(z) + 0.001, z];
  });
  bin.addPair('paint', pipe(lipPts, 0.0044, 24));
}

/** Telescopic fork, dust boots, drum-brake anchor, torque arm, chrome cable loop & cables. */
function addFork(bin: ScooterBin): void {
  const at = (x: number, y: number): Point3 => [x, y, FRONT_Z + (y - R) * Math.tan(LAYOUT.RAKE)];
  for (const x of [-0.066, 0.066]) {
    bin.add(
      'silver',
      barrel(at(x, R - 0.014), at(x, 0.405), 0.0185, 0.017, 18),
      drum(at(x, R), 0.023, 0.032)
    );
    bin.add('plastic', barrel(at(x, 0.398), at(x, 0.418), 0.02, 0.0155, 16));
    bin.add(
      'chrome',
      barrel(at(x, 0.412), at(x, 0.455), 0.0115, 0.0115, 16),
      drum([x + Math.sign(x) * 0.018, R, FRONT_Z], 0.011, 0.013, 0.011, 6)
    );
  }
  bin.add('alloyDark', barrel(at(-0.044, 0.47), at(0.044, 0.47), 0.014), barrel(at(0, 0.48), at(0, 0.66), 0.018));
  bin.add('silver', drum([-0.046, R, FRONT_Z], 0.064, 0.015, 0.058));
  bin.add('alloyDark', drum([-0.052, R, FRONT_Z], 0.038, 0.008, 0.035));
  bin.add(
    'silver',
    pipe(
      [
        [-0.056, R - 0.05, FRONT_Z + 0.005],
        [-0.064, R - 0.045, FRONT_Z + 0.03],
        [-0.066, R - 0.035, FRONT_Z + 0.06],
      ],
      0.0068,
      10
    )
  );
  bin.add(
    'chrome',
    pipe(
      [
        [-0.072, R + 0.045, FRONT_Z + 0.02],
        [-0.088, R + 0.03, FRONT_Z + 0.05],
        [-0.086, R - 0.01, FRONT_Z + 0.045],
        [-0.072, R - 0.015, FRONT_Z + 0.02],
      ],
      0.0026,
      14
    )
  );
  bin.add(
    'gap',
    pipe(
      [
        [-0.066, R - 0.035, FRONT_Z + 0.05],
        [-0.074, R, FRONT_Z + 0.132],
        [-0.068, 0.3, FRONT_Z + 0.162],
        [-0.04, 0.45, FRONT_Z + 0.13],
      ],
      0.005
    )
  );
  bin.add(
    'gap',
    pipe(
      [
        [-0.06, R + 0.005, FRONT_Z + 0.03],
        [-0.078, R + 0.03, FRONT_Z + 0.118],
        [-0.072, 0.32, FRONT_Z + 0.148],
        [-0.04, 0.45, FRONT_Z + 0.12],
      ],
      0.0044
    )
  );
}

const cowlCenterY = curve([
  [0, 0.954],
  [0.075, 0.958],
  [0.135, 0.966],
  [0.18, 0.969],
]);
const cowlHalfHeight = curve([
  [0, 0.062],
  [0.055, 0.058],
  [0.105, 0.045],
  [0.145, 0.03],
  [0.18, 0.021],
]);
/** Sharper forward-reaching aero wedge prow matching the Jog Sweet 100 headlamp hood! */
const cowlFrontZ = curve([
  [0, -0.602],
  [0.048, -0.586],
  [0.098, -0.538],
  [0.142, -0.474],
  [0.18, -0.425],
]);
const cowlBackZ = curve([
  [0, -0.386],
  [0.08, -0.382],
  [0.18, -0.376],
]);

/**
 * Sharp wing-shaped handlebar cowl with hard brow-visor crease & forward-raked wedge nose:
 * painted front with deep multi-reflector crystal headlamp, matte rear with sculpted gauge hood.
 */
function addCowl(bin: ScooterBin): void {
  const segments = 52;
  // Angle 0 = back (+Z), PI/2 = top (+Y), PI = sharp forward nose prow (-Z), 3*PI/2 = chin (-Y)
  // Crease along j = 19 (forward upper brow edge) & j = 33 (lower chin edge) for razor-crisp sport styling!
  const skin = creasedPatch(
    32,
    segments + 1,
    (i, j) => {
      const x = (i / 31) * 0.18;
      const angle = (j / segments) * Math.PI * 2;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const front = cowlFrontZ(x);
      const back = cowlBackZ(x);
      const half = (back - front) / 2;
      const centerFactor = 1 - x / 0.18;
      // Top roof rakes forward into a sharp projecting visor brow; lower face undercuts sharply back!
      const visorJut = c < 0 ? Math.exp(-(((s - 0.34) / 0.36) ** 2)) * 0.022 * centerFactor : 0;
      const chinTuck = c < 0 && s < 0 ? (-s) * 0.032 * centerFactor : 0;
      return [
        x,
        cowlCenterY(x) + cowlHalfHeight(x) * Math.sign(s) * Math.abs(s) ** 0.86,
        (front + back) / 2 + half * Math.sign(c) * Math.abs(c) ** 0.78 - visorJut + chinTuck,
        x,
        0,
      ];
    },
    [0.05, 0.955, -0.47],
    { creaseJ: [19, 33] }
  );

  const halves = split(skin, (_x, y, z) => z + 0.448 - (y - 0.955) * 0.35);
  const seam = split(halves.outside, (_x, y, z) => z + 0.444 - (y - 0.955) * 0.35);
  bin.addPair('gap', seam.inside);
  bin.addPair('clad', seam.outside);

  // Sharp-cornered cat-eye headlamp housing recessed into the forward-raked cowl face
  const outline: [number, number][] = [
    [CENTER, 0.994],
    [0.056, 0.992],
    [0.104, 0.978],
    [0.108, 0.962],
    [0.078, 0.928],
    [0.044, 0.914],
    [CENTER, 0.912],
  ];
  const bezel = carve(halves.inside, convexUY(outline, -0.0055));
  const lensCut = carve(bezel.inside, convexUY(outline));
  bin.addPair('paint', bezel.outside);
  bin.addPair('gap', lensCut.outside);

  // Deep multi-faceted chrome reflector cavity + central halogen bulb & glare cap + crystal clear lens
  raisePair(bin, 'reflectorBowl', lensCut.inside, -0.022);
  bin.add('lampWhite', blob([0, 0.954, -0.578], [0.024, 0.02, 0.015], 1, 12));
  bin.add('chrome', blob([0, 0.954, -0.586], [0.012, 0.012, 0.006], 0.8, 10));
  bin.add('chrome', box([0.138, 0.003, 0.008], [0, 0.97, -0.574]));
  bin.add('chrome', box([0.12, 0.003, 0.008], [0, 0.938, -0.574]));
  raisePair(bin, 'lens', lensCut.inside, 0.0045);

  // Sculpted speedometer hood visor on rear cowl crown
  bin.add('plastic', blob([0, 1.012, -0.448], [0.076, 0.008, 0.038], 0.5, 16));

  const neckWidth = curve([
    [0.84, 0.06],
    [0.88, 0.072],
    [0.925, 0.104],
  ]);
  bin.addPair(
    'clad',
    gridPatch(
      17,
      10,
      (i, j) => {
        const y = lerp(0.84, 0.925, j / 9);
        const angle = (i / 16) * Math.PI;
        const width = neckWidth(y);
        return [Math.sin(angle) * width, y, -0.438 - Math.cos(angle) * width * 0.78, 0, 0];
      },
      [0, 0.88, -0.438]
    )
  );
}

/** Textured grips, detailed switch pods, contoured brake levers with ball ends & sculpted mirrors. */
function addControls(bin: ScooterBin): void {
  const [gx, gy, gz] = GRIP;
  bin.addPair('gap', barrel([gx - 0.062, gy, gz], [gx + 0.06, gy, gz + 0.012], 0.0168, 0.0168, 18));
  bin.addPair('plastic', drum([gx - 0.056, gy, gz - 0.001], 0.023, 0.006));
  for (let k = 0; k < 8; k++) {
    bin.addPair('plastic', drum([gx - 0.044 + k * 0.012, gy, gz + 0.001 + k * 0.0012], 0.0182, 0.005));
  }
  bin.addPair('plastic', drum([gx + 0.062, gy, gz + 0.012], 0.0195, 0.011));

  bin.addPair('plastic', blob([0.165, gy, gz + 0.004], [0.022, 0.03, 0.029], 0.55, 12));
  bin.addPair(
    'silver',
    box([0.018, 0.008, 0.009], [0.165, gy + 0.013, gz + 0.032]),
    box([0.014, 0.007, 0.009], [0.165, gy - 0.007, gz + 0.033])
  );
  bin.add('reflector', box([0.012, 0.009, 0.007], [-0.165, gy - 0.016, gz + 0.031]));
  bin.add('silver', box([0.012, 0.009, 0.007], [0.165, gy - 0.016, gz + 0.031]));

  bin.addPair(
    'silver',
    pipe(
      [
        [0.165, gy - 0.004, gz - 0.03],
        [0.205, gy - 0.006, gz - 0.055],
        [0.258, gy - 0.008, gz - 0.052],
        [0.31, gy - 0.008, gz - 0.034],
      ],
      0.0056,
      18
    ),
    blob([0.312, gy - 0.008, gz - 0.033], [0.009, 0.009, 0.009], 1, 8)
  );

  bin.addPair('plastic', barrel([0.148, 0.984, -0.415], [0.152, 1.012, -0.418], 0.0115, 0.0085));
  bin.addPair(
    'plastic',
    pipe(
      [
        [0.152, 1.006, -0.418],
        [0.162, 1.048, -0.425],
        [0.202, 1.094, -0.432],
        [0.23, 1.118, -0.43],
      ],
      0.0052,
      20
    )
  );
  const housing = blob([0, 0, 0], [0.072, 0.044, 0.024], 0.72, 16);
  const bezelRim = blob([0, 0, 0.016], [0.068, 0.04, 0.008], 0.72, 14);
  const glass = blob([0, 0, 0], [0.063, 0.035, 0.003], 0.72, 14);
  const pose = new THREE.Matrix4()
    .makeRotationZ(0.18)
    .multiply(new THREE.Matrix4().makeRotationY(-0.15))
    .setPosition(0.272, 1.14, -0.43);
  bin.addPair('plastic', transform(housing, pose), transform(bezelRim, pose));
  bin.addPair('chrome', transform(glass, pose.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0235))));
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
    new THREE.MeshStandardMaterial({ map: createDashTexture(), roughness: 0.22 })
  );
  dash.scale.set(0.068, 0.032, 1);
  dash.position.set(0, 1.0185, -0.448);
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
