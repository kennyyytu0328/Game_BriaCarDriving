import * as THREE from 'three';

/** Mean linear luminance of the blue fabric in the source texture. */
const FABRIC_LUMINANCE = 0.155;

export interface FabricTint {
  /** null restores the original texture colours. */
  set: (color: number | null) => void;
}

/**
 * Recolours the blue jacket and delivery box on the GPU, keeping their folds and shading.
 * Fabric is recognised by its strongly saturated blue; skin, trousers, shoes and the grey-blue
 * helmet fall outside the mask.
 */
export function applyFabricTint(material: THREE.MeshStandardMaterial): FabricTint {
  const color = { value: new THREE.Color(1, 1, 1) };
  const amount = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fabricColor = color;
    shader.uniforms.fabricAmount = amount;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 fabricColor;\nuniform float fabricAmount;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec3 base = diffuseColor.rgb;
          float saturated = 1.0 - smoothstep(0.2, 0.36, base.r / max(base.b, 0.001));
          float blue = smoothstep(0.015, 0.06, base.b - base.r);
          float shade = dot(base, vec3(0.2126, 0.7152, 0.0722)) / ${FABRIC_LUMINANCE.toFixed(3)};
          diffuseColor.rgb = mix(base, min(fabricColor * shade, vec3(1.0)), saturated * blue * fabricAmount);
        }`
      );
  };
  material.customProgramCacheKey = () => 'rider-fabric-tint';
  material.needsUpdate = true;
  return {
    set(next) {
      amount.value = next === null ? 0 : 1;
      if (next !== null) color.value.setHex(next);
    },
  };
}
