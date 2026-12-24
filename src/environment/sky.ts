import * as THREE from 'three';
import {
  ATMOSPHERE_PRESETS,
  CoastalLightMode,
  getAtmospherePresetKey,
  RouteId,
} from '../track/routeConfig';

export interface ProceduralSkyHandle {
  mesh: THREE.Mesh;
  update: (elapsed: number, centerPos: THREE.Vector3) => void;
  setAtmosphere: (routeId: RouteId, lightMode: CoastalLightMode) => void;
}

/**
 * High-detail procedural Sky Dome with:
 * - Physical-inspired zenith-to-horizon Rayleigh gradient + directional Mie sun glow
 * - Multi-octave drifting FBM clouds (soft wispy cirrus + sunlit cumulus bands)
 * - Crisp sun disc & warm halo integrated directly into the sky (no flat color bands!)
 */
export function createProceduralSky(): ProceduralSkyHandle {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.5, 0.7).normalize() },
    uZenithColor: { value: new THREE.Color(0x1664c0) },
    uMidSkyColor: { value: new THREE.Color(0x52a8eb) },
    uHorizonColor: { value: new THREE.Color(0xd8efff) },
    uGroundColor: { value: new THREE.Color(0x7caac4) },
    uSunColor: { value: new THREE.Color(0xfff7dc) },
    uSunGlowColor: { value: new THREE.Color(0xffdfa0) },
    uCloudColor: { value: new THREE.Color(0xffffff) },
    uCloudShadowColor: { value: new THREE.Color(0xaec8dc) },
    uCloudCoverage: { value: 0.48 },
    uSunStrength: { value: 1.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunGlowColor;
      uniform vec3 uCloudColor;
      uniform vec3 uCloudShadowColor;
      uniform float uCloudCoverage;
      uniform float uSunStrength;

      varying vec3 vDir;

      // True isotropic 2D Simplex Noise (zero square/rectangular grid artifacts or Mach bands!)
      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

      float snoise(vec2 v) {
        const vec4 C = vec4(
          0.211324865405187,   // (3.0 - sqrt(3.0)) / 6.0
          0.366025403784439,   // 0.5 * (sqrt(3.0) - 1.0)
          -0.577350269189626,  // -1.0 + 2.0 * C.x
          0.024390243902439    // 1.0 / 41.0
        );
        vec2 i  = floor(v + dot(v, C.yy));
        vec2 x0 = v - i + dot(i, C.xx);
        vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        vec4 x12 = x0.xyxy + C.xxzz;
        x12.xy -= i1;
        i = mod289(i);
        vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
        vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
        m = m * m;
        m = m * m;
        vec3 x = 2.0 * fract(p * C.www) - 1.0;
        vec3 h = abs(x) - 0.5;
        vec3 ox = floor(x + 0.5);
        vec3 a0 = x - ox;
        m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
        vec3 g;
        g.x  = a0.x  * x0.x  + h.x  * x0.y;
        g.yz = a0.yz * x12.xz + h.yz * x12.yw;
        return 130.0 * dot(m, g);
      }

      // Smooth 5-octave Simplex FBM mapped to [0, 1]
      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += amp * (snoise(p) * 0.5 + 0.5);
          p = rot * p * 2.04 + vec2(13.7, 29.3);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = d.y;

        // 1. Smooth multi-band atmospheric sky gradient
        vec3 sky;
        if (elev >= 0.0) {
          float tMid = smoothstep(0.0, 0.28, elev);
          float tTop = smoothstep(0.18, 0.88, elev);
          sky = mix(uHorizonColor, uMidSkyColor, tMid);
          sky = mix(sky, uZenithColor, tTop);
        } else {
          sky = mix(uHorizonColor, uGroundColor, smoothstep(0.0, -0.35, elev));
        }

        // 2. Directional Mie sun glow (concentrated toward sun direction, keeping clouds crisp!)
        float sunCos = max(dot(d, uSunDir), 0.0);
        float broadGlow = pow(sunCos, 5.5) * 0.28 * uSunStrength;
        float tightGlow = pow(sunCos, 64.0) * 0.48 * uSunStrength;
        float horizonBoost = (1.0 - smoothstep(0.0, 0.32, abs(elev))) * pow(sunCos, 3.0) * 0.22 * uSunStrength;
        sky += uSunGlowColor * (broadGlow + horizonBoost);
        sky += uSunColor * tightGlow;

        // 3. Soft organic domain-warped coastal clouds (zero blocky/rectangular artifacts!)
        if (elev > 0.012) {
          vec2 cloudUV = d.xz / (elev + 0.16);
          vec2 drift1 = vec2(uTime * 0.011, uTime * 0.005);
          vec2 drift2 = vec2(-uTime * 0.006, uTime * 0.009);

          // Organic domain warp so cloud silhouettes billow naturally like real coastal cumulus & cirrus
          vec2 baseP = cloudUV * 0.42 + drift1;
          vec2 warp = vec2(
            fbm(baseP + vec2(1.7, 9.2)),
            fbm(baseP + vec2(8.3, 2.8))
          ) - 0.5;

          float c1 = fbm(baseP + warp * 0.85);
          float c2 = fbm(cloudUV * vec2(0.85, 0.38) + drift2 + warp * 0.55);

          float cumulus = smoothstep(1.0 - uCloudCoverage, 1.0 - uCloudCoverage + 0.36, c1);
          float cirrus = smoothstep(0.54, 0.84, c2) * 0.44;
          float cloudMask = clamp(cumulus * 0.84 + cirrus, 0.0, 1.0);

          // Fade clouds smoothly near the horizon so there's no hard seam
          cloudMask *= smoothstep(0.012, 0.18, elev);

          // Smooth sun-facing cloud illumination (soft silver/golden lining)
          float sunEdge = fbm(baseP + warp * 0.85 + uSunDir.xz * 0.14);
          float lightSide = clamp((c1 - sunEdge) * 1.9 + 0.58 + pow(sunCos, 3.0) * 0.45, 0.0, 1.0);
          vec3 cloudCol = mix(uCloudShadowColor, uCloudColor, lightSide);
          cloudCol += uSunGlowColor * pow(sunCos, 6.0) * 0.32 * uSunStrength;

          sky = mix(sky, cloudCol, cloudMask * 0.85);
        }

        // 4. Crisp glowing Sun Disc
        float sunDisc = smoothstep(0.9982, 0.9994, sunCos) * uSunStrength;
        sky = mix(sky, uSunColor * 1.45, sunDisc);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1050, 64, 40), mat);
  mesh.name = 'ProceduralSkyDome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;

  function setAtmosphere(routeId: RouteId, lightMode: CoastalLightMode): void {
    const presetKey = getAtmospherePresetKey(routeId, lightMode);
    const preset = ATMOSPHERE_PRESETS[presetKey];
    uniforms.uSunDir.value
      .set(preset.sunOffset[0], preset.sunOffset[1], preset.sunOffset[2])
      .normalize();

    if (routeId === 'tai9') {
      uniforms.uZenithColor.value.setHex(0x286eb0);
      uniforms.uMidSkyColor.value.setHex(0x6da6d4);
      uniforms.uHorizonColor.value.setHex(0xb8ccd9);
      uniforms.uGroundColor.value.setHex(0x7c92a1);
      uniforms.uSunColor.value.setHex(0xfff4d9);
      uniforms.uSunGlowColor.value.setHex(0xdce8f0);
      uniforms.uCloudColor.value.setHex(0xf2f7fa);
      uniforms.uCloudShadowColor.value.setHex(0x9fb5c4);
      uniforms.uCloudCoverage.value = 0.56;
      uniforms.uSunStrength.value = 0.45;
    } else if (routeId === 'oldstreet') {
      if (lightMode === 'sunset') {
        // Nostalgic Taiwanese Dusk / Blue-Amber Hour (黃昏點燈)
        uniforms.uZenithColor.value.setHex(0x162242);
        uniforms.uMidSkyColor.value.setHex(0x47507a);
        uniforms.uHorizonColor.value.setHex(0xe89464);
        uniforms.uGroundColor.value.setHex(0x3a2e38);
        uniforms.uSunColor.value.setHex(0xffe1b0);
        uniforms.uSunGlowColor.value.setHex(0xff8947);
        uniforms.uCloudColor.value.setHex(0xffc396);
        uniforms.uCloudShadowColor.value.setHex(0x524b6b);
        uniforms.uCloudCoverage.value = 0.54;
        uniforms.uSunStrength.value = 1.05;
      } else {
        // Bright Taiwan Afternoon Sky with soft clouds (午後晴天 — Photos 1-3)
        uniforms.uZenithColor.value.setHex(0x2773bf);
        uniforms.uMidSkyColor.value.setHex(0x69b0e8);
        uniforms.uHorizonColor.value.setHex(0xe2eef5);
        uniforms.uGroundColor.value.setHex(0x9eb2bf);
        uniforms.uSunColor.value.setHex(0xfffbe8);
        uniforms.uSunGlowColor.value.setHex(0xffeec2);
        uniforms.uCloudColor.value.setHex(0xffffff);
        uniforms.uCloudShadowColor.value.setHex(0xc2d5e3);
        uniforms.uCloudCoverage.value = 0.56;
        uniforms.uSunStrength.value = 0.88;
      }
    } else if (lightMode === 'sunset') {
      // Rich Photo 1 Golden Hour: deep azure-steel zenith transitioning to luminous warm gold near sun!
      uniforms.uZenithColor.value.setHex(0x254b7a);
      uniforms.uMidSkyColor.value.setHex(0x6d93b8);
      uniforms.uHorizonColor.value.setHex(0xf2c999);
      uniforms.uGroundColor.value.setHex(0x8a756a);
      uniforms.uSunColor.value.setHex(0xfff5cf);
      uniforms.uSunGlowColor.value.setHex(0xffb563);
      uniforms.uCloudColor.value.setHex(0xffe7c2);
      uniforms.uCloudShadowColor.value.setHex(0x9c8da1);
      uniforms.uCloudCoverage.value = 0.52;
      uniforms.uSunStrength.value = 1.2;
    } else {
      // Crisp Photo 2 & 4 Sunny Day: deep cerulean zenith, bright coastal sky, fluffy sunlit white clouds!
      uniforms.uZenithColor.value.setHex(0x1362bd);
      uniforms.uMidSkyColor.value.setHex(0x4ba6eb);
      uniforms.uHorizonColor.value.setHex(0xdbf0ff);
      uniforms.uGroundColor.value.setHex(0x6fa8c9);
      uniforms.uSunColor.value.setHex(0xfffce8);
      uniforms.uSunGlowColor.value.setHex(0xffeeb8);
      uniforms.uCloudColor.value.setHex(0xffffff);
      uniforms.uCloudShadowColor.value.setHex(0xb2cfe6);
      uniforms.uCloudCoverage.value = 0.48;
      uniforms.uSunStrength.value = 1.05;
    }
  }

  return {
    mesh,
    update(elapsed: number, centerPos: THREE.Vector3) {
      uniforms.uTime.value = elapsed;
      mesh.position.copy(centerPos);
    },
    setAtmosphere,
  };
}
