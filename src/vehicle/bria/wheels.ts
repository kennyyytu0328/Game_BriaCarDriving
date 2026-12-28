import * as THREE from 'three';
import { fromGeometry, gridPatch, Patch, toGeometry } from './patch';
import { WHEEL } from './shape';
import { BriaMaterials } from './materials';

type Section = [number, number][];

const RIM_RADIUS = 0.245;
const BLADE_COUNT = 10;
const LUG_COUNT = 5;
const SEGMENTS = 56;

/** Revolves an (axial x, radius) section around the axle. */
function revolve(section: Section, segments = SEGMENTS): Patch {
  const geo = new THREE.LatheGeometry(section.map(([x, r]) => new THREE.Vector2(r, x)), segments);
  return fromGeometry(geo, new THREE.Matrix4().makeRotationZ(-Math.PI / 2));
}

/** 235/50 tyre: rounded shoulders, bulged sidewall and four circumferential grooves. */
function tireSection(): Section {
  const R = WHEEL.radius;
  const half: Section = [
    [0, R], [0.018, R], [0.02, R - 0.007], [0.028, R - 0.007], [0.03, R], [0.058, R - 0.001],
    [0.06, R - 0.008], [0.068, R - 0.008], [0.07, R - 0.002], [0.092, R - 0.006], [0.107, R - 0.017],
    [0.117, R - 0.038], [0.121, R - 0.062], [0.118, R - 0.09], [0.11, RIM_RADIUS + 0.008], [0.1, RIM_RADIUS - 0.002],
  ];
  // Lathe faces outwards when the section runs from inboard to outboard
  return [...half.slice(1).reverse().map(([x, r]): [number, number] => [-x, r]), ...half];
}

const RIM_SECTION: Section = [
  [-0.1, 0.24], [-0.095, 0.226], [0.02, 0.212], [0.06, 0.216], [0.094, 0.226],
];
const RIM_LIP: Section = [
  [0.09, 0.224], [0.104, 0.229], [0.111, 0.237], [0.11, 0.246], [0.1, 0.25],
];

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
export function createWheelFactory(materials: BriaMaterials): (outward: 1 | -1) => THREE.Group {
  const hub = hubPatches();
  const indices = Array.from({ length: BLADE_COUNT }, (_, i) => i);
  const layers: [THREE.BufferGeometry, THREE.Material][] = [
    [toGeometry([revolve(tireSection())]), materials.tire],
    [toGeometry([revolve(RIM_LIP), ...indices.map((i) => blade(i, 0, 1, 0.102)), ...hub.bright]), materials.alloyBright],
    [toGeometry([revolve(RIM_SECTION), ...indices.map((i) => blade(i, 0.3, 0.85, 0.086)), ...hub.dark]), materials.alloyDark],
    [toGeometry([revolve([[0.012, 0.165], [0.03, 0.165], [0.03, 0.05]], 40)]), materials.brakeDisc],
  ];
  // Barrel and tyre bead are visible from both sides
  materials.alloyDark.side = THREE.DoubleSide;

  return (outward) => {
    const wheel = new THREE.Group();
    // Spin is applied to the outer group, so the facing flip lives on a child
    const face = new THREE.Group();
    if (outward < 0) face.rotation.y = Math.PI;
    for (const [geometry, material] of layers) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = material === materials.tire;
      face.add(mesh);
    }
    wheel.add(face);
    return wheel;
  };
}

/** Fixed brake caliper: turns with the steering but does not spin. */
export function createCaliper(materials: BriaMaterials, outward: 1 | -1): THREE.Mesh {
  const geo = new THREE.TorusGeometry(0.145, 0.03, 6, 10, 0.9);
  geo.scale(1, 1, 1.1);
  geo.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, materials.clad);
  mesh.position.x = outward * 0.02;
  mesh.rotation.x = -0.45;
  return mesh;
}
