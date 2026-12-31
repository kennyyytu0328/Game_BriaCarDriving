import * as THREE from 'three';

interface SideLight {
  /** Direction from the face to the light in head space: +x rider's right, +y up, -z forward. */
  direction: THREE.Vector3;
  color: THREE.Color;
}

/** Warm key from the front right, with a weaker cool rim from the left. */
const SIDE_LIGHTS: SideLight[] = [
  {
    direction: new THREE.Vector3(0.84, 0.24, -0.49).normalize(),
    color: new THREE.Color(0xffe1bd).multiplyScalar(1.38),
  },
  {
    direction: new THREE.Vector3(-0.95, 0.24, 0.16).normalize(),
    color: new THREE.Color(0xb6d4ff).multiplyScalar(0.82),
  },
];

const glslVec3 = (v: number[]): string => `vec3(${v.map((n) => n.toFixed(4)).join(', ')})`;

/**
 * Adds head-space side lights plus lightweight skin Subsurface Scattering (SSS) wrap diffuse
 * and warm grazing translucency, softening the shadow terminator so skin looks alive instead
 * of grey clay. Meshes using this must not rotate independently of the head.
 */
export function addFaceSideLight<T extends THREE.MeshStandardMaterial>(
  material: T,
  options: { sss?: boolean } = {}
): T {
  const sss = options.sss ?? true;
  material.customProgramCacheKey = () => (sss ? 'cyclist-face-side-sss-v2' : 'cyclist-face-side-v2');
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

    const sssBlock = sss
      ? `
          // Warm dermal subsurface scatter across the shadow terminator
          vec3 sssTint = vec3(1.0, 0.34, 0.16);
          float keyNL = dot(geometryNormal, normalize(vSideLight0));
          float keyWrap = smoothstep(-0.42, 0.10, keyNL) * (1.0 - smoothstep(0.06, 0.56, keyNL));
          reflectedLight.directDiffuse += ${glslVec3(SIDE_LIGHTS[0].color.toArray())} * material.diffuseColor * sssTint * keyWrap * 0.24;
          #if NUM_DIR_LIGHTS > 0
            float sunNL = dot(geometryNormal, directionalLights[0].direction);
            float sunWrap = smoothstep(-0.40, 0.10, sunNL) * (1.0 - smoothstep(0.06, 0.54, sunNL));
            reflectedLight.directDiffuse += directionalLights[0].color * material.diffuseColor * sssTint * sunWrap * 0.20;
          #endif
          // Subtle warm rim glow & peach-fuzz velvet lift at grazing edges (ears, cheeks, nose ridge)
          float fresnelSkin = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.2);
          reflectedLight.indirectDiffuse += material.diffuseColor * vec3(0.95, 0.52, 0.36) * fresnelSkin * 0.16;
        `
      : '';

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
        ).join('\n')}\n${sssBlock}`
      );
  };
  return material;
}

/**
 * Adds crisp view-space sky/key catchlights onto the wet corneal clearcoat of the eyeballs.
 * Because the light directions stay in view space rather than eyeball-local space, catchlights
 * glide realistically across the curved cornea as the eyes track corners and glance around.
 */
export function addEyeCatchLight<T extends THREE.MeshPhysicalMaterial>(material: T): T {
  material.customProgramCacheKey = () => 'cyclist-eye-catchlight-v1';
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      `#include <lights_fragment_begin>
      {
        // Primary upper-right sky/sun catchlight
        IncidentLight catchLightA;
        catchLightA.color = vec3(2.8, 2.72, 2.58);
        catchLightA.direction = normalize(vec3(0.42, 0.56, 0.71));
        catchLightA.visible = true;
        RE_Direct(catchLightA, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);

        // Secondary subtle lower-left bounce catchlight for wet depth
        IncidentLight catchLightB;
        catchLightB.color = vec3(0.62, 0.74, 0.88);
        catchLightB.direction = normalize(vec3(-0.55, -0.22, 0.80));
        catchLightB.visible = true;
        RE_Direct(catchLightB, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      }`
    );
  };
  return material;
}
