import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARM, LEG, SHOE_HEEL, SHOE_TOE, TORSO_BOTTOM, TORSO_TOP } from './riderKit';
import { bell, loftRings, resampleRows, type Ring } from './riderLoft';

/** Garments stand this far proud of the skin so hems read as real edges. */
const CLOTH = 0.0035;

/** Torso height where the upper spine starts to rise toward the neck, and its curvature (rad/m). */
const SPINE_BEND_START = 0.32;
const SPINE_BEND = 1.6;

/** Backward offset of the spine: rounded over the ribs, easing off toward the shoulders. */
function spineOffset(y: number): number {
  const { smoothstep } = THREE.MathUtils;
  return 0.05 * smoothstep(y, 0, 0.3) - 0.018 * smoothstep(y, 0.3, 0.5);
}

/** Bends torso space along an arc, so the back flows up into the neck instead of ending flat. */
function bendUpperSpine(point: THREE.Vector3): THREE.Vector3 {
  const along = point.y - SPINE_BEND_START;
  if (along <= 0) return point;
  const angle = along * SPINE_BEND;
  const z = point.z;
  point.y = SPINE_BEND_START + Math.sin(angle) / SPINE_BEND - z * Math.sin(angle);
  point.z = (1 - Math.cos(angle)) / SPINE_BEND + z * Math.cos(angle);
  return point;
}

/** Neck and shoulder joints in torso space, carried along by the spine. */
export const NECK_BASE = bendUpperSpine(new THREE.Vector3(0, 0.48, spineOffset(0.48)));
export const SHOULDER = bendUpperSpine(new THREE.Vector3(0.143, 0.438, spineOffset(0.438) - 0.02));

/** Slim athletic torso and pelvis, collar at the top. Rows: y, half width, front, back. */
export function createTorsoGeometry(): THREE.BufferGeometry {
  const rows = [
    [0.522, 0.053, 0.051, 0.057],
    [0.507, 0.058, 0.055, 0.061],
    [0.494, 0.076, 0.061, 0.068],
    [0.478, 0.113, 0.069, 0.079], // trapezius slope
    [0.456, 0.141, 0.081, 0.091],
    [0.42, 0.149, 0.095, 0.103],
    [0.37, 0.151, 0.106, 0.111],
    [0.29, 0.136, 0.1, 0.108],
    [0.2, 0.119, 0.087, 0.096],
    [0.11, 0.124, 0.085, 0.098],
    [0.03, 0.142, 0.09, 0.112],
    [-0.03, 0.136, 0.084, 0.112],
    [-0.072, 0.092, 0.058, 0.08],
    [-0.095, 0.004, 0.004, 0.004],
  ];
  const ring = (y: number, rx: number, front: number, back: number): Ring => ({
    y,
    rx,
    front,
    back,
    cz: spineOffset(y),
    v: (y - TORSO_BOTTOM) / (TORSO_TOP - TORSO_BOTTOM),
  });
  const rings = resampleRows(rows, 5).map(([y, rx, front, back]) => ring(y, rx, front, back));
  // Turn the collar inward so its opening has thickness
  const inner = [0.494, 0.52].map((y) => ({ ...ring(y, 0.049, 0.047, 0.053), v: 1 }));
  return loftRings([...inner, ...rings], 40, 0, bendUpperSpine);
}

interface Section {
  rx: number;
  rz: number;
  dx: number;
  dz: number;
}

export interface LimbRig {
  upperBone: THREE.Bone;
  lowerBone: THREE.Bone;
}

/** One continuous skinned limb: rounded top, two bones, smooth blend at the joint. */
function createLimb(
  upperLen: number,
  lowerLen: number,
  jointBlend: number,
  edges: readonly number[],
  section: (d: number) => Section,
  material: THREE.Material,
  parent: THREE.Group
): LimbRig {
  const total = upperLen + lowerLen;
  const steps = 40;
  const depths = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * total);
  for (const edge of edges) depths.push(edge - 0.0004, edge + 0.0004);
  depths.sort((a, b) => a - b);

  const rings: Ring[] = [];
  const top = section(0);
  for (let i = 0; i < 6; i++) {
    const a = (1 - i / 6) * Math.PI * 0.5;
    const k = Math.max(0.01, Math.cos(a));
    rings.push({
      y: Math.sin(a) * top.rx,
      rx: top.rx * k,
      front: top.rz * k,
      back: top.rz * k,
      cx: top.dx,
      cz: top.dz,
      v: 1,
    });
  }
  for (const d of depths) {
    const s = section(d);
    rings.push({ y: -d, rx: s.rx, front: s.rz, back: s.rz, cx: s.dx, cz: s.dz, v: 1 - d / total });
  }
  rings.push({ y: -total - 0.012, rx: 0.001, front: 0.001, back: 0.001, v: 0 });

  const segments = 24;
  const geo = loftRings(rings, segments);
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  for (const ring of rings) {
    const w = THREE.MathUtils.smoothstep(-ring.y, upperLen - jointBlend, upperLen + jointBlend);
    for (let s = 0; s <= segments; s++) {
      skinIndices.push(0, 1, 0, 0);
      skinWeights.push(1 - w, w, 0, 0);
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  const upperBone = new THREE.Bone();
  const lowerBone = new THREE.Bone();
  lowerBone.position.set(0, -upperLen, 0);
  const skeleton = new THREE.Skeleton(
    [upperBone, lowerBone],
    [new THREE.Matrix4(), new THREE.Matrix4().makeTranslation(0, upperLen, 0)]
  );
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.bind(skeleton, new THREE.Matrix4());
  parent.add(upperBone, lowerBone, mesh);
  return { upperBone, lowerBone };
}

export function createLeg(side: -1 | 1, material: THREE.Material, parent: THREE.Group): LimbRig {
  const { lerp } = THREE.MathUtils;
  const section = (d: number): Section => {
    let s: Section;
    if (d <= LEG.THIGH) {
      const t = d / LEG.THIGH;
      const quad = bell(t, 0.38, 0.34);
      const knee = bell(t, 0.98, 0.1);
      s = {
        rx: lerp(0.068, 0.042, t) + quad * 0.006,
        rz: lerp(0.072, 0.045, t) + quad * 0.009,
        dx: side * quad * 0.004,
        dz: -quad * 0.007 - knee * 0.005,
      };
    } else {
      const t = (d - LEG.THIGH) / LEG.SHIN;
      const calf = bell(t, 0.3, 0.22);
      s = {
        rx: lerp(0.042, 0.026, Math.pow(t, 0.8)) + calf * 0.008,
        rz: lerp(0.045, 0.03, Math.pow(t, 0.8)) + calf * 0.011,
        dx: side * calf * 0.002,
        dz: calf * 0.013 - bell(t, 0.02, 0.1) * 0.005,
      };
    }
    const cloth = d < LEG.SHORTS_HEM ? CLOTH : d > LEG.SOCK_TOP ? 0.002 : 0;
    return { ...s, rx: s.rx + cloth, rz: s.rz + cloth };
  };
  const edges = [LEG.SHORTS_HEM, LEG.SOCK_TOP];
  return createLimb(LEG.THIGH, LEG.SHIN, 0.06, edges, section, material, parent);
}

export function createArm(material: THREE.Material, parent: THREE.Group): LimbRig {
  const { lerp } = THREE.MathUtils;
  const section = (d: number): Section => {
    let s: Section;
    if (d <= ARM.UPPER) {
      const t = d / ARM.UPPER;
      const deltoid = bell(t, 0.14, 0.2);
      const bicep = bell(t, 0.58, 0.24);
      s = {
        rx: lerp(0.041, 0.031, t) + deltoid * 0.005 + bicep * 0.004,
        rz: lerp(0.043, 0.033, t) + deltoid * 0.006 + bicep * 0.007,
        dx: 0,
        dz: -bicep * 0.003,
      };
    } else {
      const t = (d - ARM.UPPER) / ARM.FOREARM;
      const muscle = bell(t, 0.24, 0.24);
      s = {
        rx: lerp(0.031, 0.022, t) + muscle * 0.007,
        rz: lerp(0.033, 0.02, t) + muscle * 0.006,
        dx: 0,
        dz: -muscle * 0.003,
      };
    }
    const cloth = d < ARM.SLEEVE_HEM ? CLOTH : d > ARM.GLOVE_CUFF ? 0.0025 : 0;
    return { ...s, rx: s.rx + cloth, rz: s.rz + cloth };
  };
  const edges = [ARM.SLEEVE_HEM, ARM.GLOVE_CUFF];
  return createLimb(ARM.UPPER, ARM.FOREARM, 0.05, edges, section, material, parent);
}

/** Wrist position relative to the centre of the gripped bar; x is mirrored by hand side. */
export const WRIST_OFFSET = new THREE.Vector3(0.011, 0.036, 0.05);

/**
 * Hand closed around a bar running along Z through the group origin:
 * black fingerless glove, bare fingertips, thumb hooked over the inside.
 */
export function createGrippingHand(
  side: -1 | 1,
  gloveMat: THREE.Material,
  skinMat: THREE.Material
): THREE.Group {
  const glove: THREE.BufferGeometry[] = [];
  const skin: THREE.BufferGeometry[] = [];
  const tube = (points: THREE.Vector3[], radius: number, into: THREE.BufferGeometry[]) => {
    into.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 8, radius, 8, false));
    const tip = new THREE.SphereGeometry(radius, 8, 6);
    const end = points[points.length - 1];
    into.push(tip.translate(end.x, end.y, end.z));
  };

  const back = new THREE.CapsuleGeometry(0.024, 0.046, 6, 16);
  back.rotateX(Math.PI / 2);
  back.scale(1.08, 0.78, 1);
  back.rotateX(0.14);
  glove.push(back.translate(side * 0.009, 0.029, 0.01));

  const gripRadius = 0.0245;
  const onGrip = (angle: number, z: number) =>
    new THREE.Vector3(
      side * Math.cos(angle) * gripRadius,
      Math.sin(angle) * gripRadius + 0.002,
      z
    );
  for (const z of [-0.031, -0.0135, 0.004, 0.0205]) {
    tube([1.2, 0.8, 0.4, 0.05].map((a) => onGrip(a, z)), 0.0092, glove);
    tube([0.05, -0.5, -1.05, -1.6].map((a) => onGrip(a, z)), 0.0078, skin);
  }
  const thumb = [
    new THREE.Vector3(-side * 0.008, 0.028, 0.01),
    new THREE.Vector3(-side * 0.021, 0.02, -0.006),
    new THREE.Vector3(-side * 0.025, 0.008, -0.022),
    new THREE.Vector3(-side * 0.021, -0.003, -0.036),
  ];
  tube(thumb.slice(0, 3), 0.0102, glove);
  tube(thumb.slice(2), 0.0084, skin);

  const hand = new THREE.Group();
  hand.name = 'hand';
  for (const [parts, material] of [
    [glove, gloveMat],
    [skin, skinMat],
  ] as const) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = true;
    hand.add(mesh);
  }
  return hand;
}

/** White road shoe with carbon sole and twin closure dials. Toe points to -Z. */
export function createShoe(
  side: -1 | 1,
  upperMat: THREE.Material,
  soleMat: THREE.Material
): THREE.Group {
  // Rows: z, half width, height above centre, depth below centre
  const rows = resampleRows(
    [
      [SHOE_HEEL, 0.003, 0.004, 0.004],
      [0.074, 0.02, 0.034, 0.021],
      [0.052, 0.029, 0.05, 0.024],
      [0.025, 0.031, 0.052, 0.024],
      [-0.002, 0.032, 0.042, 0.024],
      [-0.035, 0.036, 0.031, 0.024],
      [-0.068, 0.041, 0.024, 0.024],
      [-0.098, 0.037, 0.018, 0.023],
      [-0.118, 0.027, 0.013, 0.019],
      [-0.127, 0.015, 0.008, 0.012],
      [SHOE_TOE, 0.001, 0.001, 0.001],
    ],
    4
  );
  const vAt = (z: number) => (z - SHOE_TOE) / (SHOE_HEEL - SHOE_TOE);
  // Lofts run along Y, so tip them forward: -Y becomes -Z (toe) and front (-Z) becomes up
  const upperGeo = loftRings(
    rows.map(([y, rx, front, back]) => ({ y, rx, front, back, v: vAt(y) })),
    24
  ).rotateX(Math.PI / 2);
  const soleGeo = loftRings(
    rows.map(([y, rx, , depth]) => {
      const half = Math.min(0.005, rx);
      return { y, rx: rx * 1.04, front: half, back: half, cz: Math.max(0.012, depth), v: 0 };
    }),
    16
  ).rotateX(Math.PI / 2);

  const dials = [-0.012, -0.044].map((z, i) =>
    new THREE.CylinderGeometry(0.0085, 0.0095, 0.006, 14)
      .rotateZ(-side * 1.1)
      .translate(side * (0.029 + i * 0.005), 0.02 - i * 0.007, z)
  );

  const shoe = new THREE.Group();
  shoe.name = 'shoe';
  const upper = new THREE.Mesh(upperGeo, upperMat);
  upper.castShadow = true;
  shoe.add(upper, new THREE.Mesh(mergeGeometries([soleGeo, ...dials]), soleMat));
  return shoe;
}
