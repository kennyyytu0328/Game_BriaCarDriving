import * as THREE from 'three';
import { fromGeometry, Patch } from './patch';
import { CarMaterials } from './materials';

type Section = [number, number][];

export type WheelLayer = [THREE.BufferGeometry, THREE.Material];
export type WheelFactory = (outward: 1 | -1) => THREE.Group;

const RIM_RADIUS = 0.245;
const SEGMENTS = 56;

/** Revolves an (axial x, radius) section around the axle. */
export function revolve(section: Section, segments = SEGMENTS): Patch {
  const geo = new THREE.LatheGeometry(section.map(([x, r]) => new THREE.Vector2(r, x)), segments);
  return fromGeometry(geo, new THREE.Matrix4().makeRotationZ(-Math.PI / 2));
}

/** 235/50 tyre: rounded shoulders, bulged sidewall and four circumferential grooves. */
export function tireSection(R: number): Section {
  const half: Section = [
    [0, R], [0.018, R], [0.02, R - 0.007], [0.028, R - 0.007], [0.03, R], [0.058, R - 0.001],
    [0.06, R - 0.008], [0.068, R - 0.008], [0.07, R - 0.002], [0.092, R - 0.006], [0.107, R - 0.017],
    [0.117, R - 0.038], [0.121, R - 0.062], [0.118, R - 0.09], [0.11, RIM_RADIUS + 0.008], [0.1, RIM_RADIUS - 0.002],
  ];
  // Lathe faces outwards when the section runs from inboard to outboard
  return [...half.slice(1).reverse().map(([x, r]): [number, number] => [-x, r]), ...half];
}

export const RIM_SECTION: Section = [
  [-0.1, 0.24], [-0.095, 0.226], [0.02, 0.212], [0.06, 0.216], [0.094, 0.226],
];
export const RIM_LIP: Section = [
  [0.09, 0.224], [0.104, 0.229], [0.111, 0.237], [0.11, 0.246], [0.1, 0.25],
];

/** Wheels share the layer geometry, modelled with the outer face towards +X. */
export function wheelFactory(layers: WheelLayer[], materials: CarMaterials): WheelFactory {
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
export function createCaliper(material: THREE.Material, outward: 1 | -1): THREE.Mesh {
  const geo = new THREE.TorusGeometry(0.145, 0.03, 6, 10, 0.9);
  geo.scale(1, 1, 1.1);
  geo.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.x = outward * 0.02;
  mesh.rotation.x = -0.45;
  return mesh;
}
