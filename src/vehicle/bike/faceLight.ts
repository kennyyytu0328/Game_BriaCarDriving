import * as THREE from 'three';

interface SideLight {
  /** Direction from the face to the light in head space: +x rider's right, +y up, -z forward. */
  direction: THREE.Vector3;
  color: THREE.Color;
}

/** Warm key from the front right, with a weaker cool rim from the left. */
const SIDE_LIGHTS: SideLight[] = [
  {
    direction: new THREE.Vector3(0.86, 0.2, -0.46).normalize(),
    color: new THREE.Color(0xffdfba).multiplyScalar(1.5),
  },
  {
    direction: new THREE.Vector3(-0.96, 0.22, 0.14).normalize(),
    color: new THREE.Color(0xb4d2ff).multiplyScalar(0.9),
  },
];

const glslVec3 = (v: number[]): string => `vec3(${v.map((n) => n.toFixed(4)).join(', ')})`;

/**
 * Adds side lights that turn with the head and touch only this material. A scene light would also
 * spill onto the jersey, bike and road. Meshes using it must not be rotated far from the head.
 */
export function addFaceSideLight<T extends THREE.MeshStandardMaterial>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${SIDE_LIGHTS.map((_, i) => `varying vec3 vSideLight${i};`).join('\n')}`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${SIDE_LIGHTS.map(
          ({ direction }, i) => `vSideLight${i} = normalMatrix * ${glslVec3(direction.toArray())};`
        ).join('\n')}`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${SIDE_LIGHTS.map((_, i) => `varying vec3 vSideLight${i};`).join('\n')}`
      )
      .replace(
        '#include <lights_fragment_begin>',
        `#include <lights_fragment_begin>\n${SIDE_LIGHTS.map(
          ({ color }, i) => `{
            IncidentLight sideLight;
            sideLight.color = ${glslVec3(color.toArray())};
            sideLight.direction = normalize(vSideLight${i});
            sideLight.visible = true;
            RE_Direct(sideLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          }`
        ).join('\n')}`
      );
  };
  return material;
}
