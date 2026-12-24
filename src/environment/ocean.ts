import * as THREE from 'three';
import { ATMOSPHERE_PRESETS, CoastalLightMode } from '../track/routeConfig';
import { TerrainData } from '../track/terrain';
import { ROAD_HALF_WIDTH, TrackData } from '../track/trackData';

export interface CoastalOceanHandle {
  group: THREE.Group;
  update: (elapsed: number, cameraPos: THREE.Vector3) => void;
  setLightMode: (mode: CoastalLightMode) => void;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an organic, lacy, non-uniform white sea-foam texture with soft feathered edges
 * so shoreline surf waves look like real aerated ocean spray instead of flat white circles!
 */
function createSurfFoamTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const rand = mulberry32(88421);

  // Soft wispy base wave crest
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 6, size * 0.5, size * 0.5, size * 0.46);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.45, 'rgba(240,250,255,0.42)');
  grad.addColorStop(0.78, 'rgba(225,245,255,0.12)');
  grad.addColorStop(1.0, 'rgba(225,245,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine lacy foam bubbles & spray speckles
  for (let i = 0; i < 420; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.72) * size * 0.42;
    const x = size * 0.5 + Math.cos(angle) * dist;
    const y = size * 0.5 + Math.sin(angle) * dist;
    const r = 1.5 + rand() * 5.5;
    const alpha = (1 - dist / (size * 0.45)) * (0.28 + rand() * 0.45);
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carve delicate dark-transparent foam cells for organic sea-foam lace
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 160; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * size * 0.36;
    const x = size * 0.5 + Math.cos(angle) * dist;
    const y = size * 0.5 + Math.sin(angle) * dist;
    const r = 2 + rand() * 5.5;
    ctx.fillStyle = `rgba(0,0,0,${(0.2 + rand() * 0.35).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Strictly feather outer edge to 0.0 alpha well inside the quad boundary (zero rectangular seams!)
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.18, size * 0.5, size * 0.5, size * 0.45);
  mask.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  mask.addColorStop(0.7, 'rgba(255,255,255,0.65)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Low-poly Taiwanese coastal tetrapod (消波塊) geometry for InstancedMesh (Photo 2).
 */
function createTetrapodGeometry(): THREE.BufferGeometry {
  const legDirs = [
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0.94, -0.33, 0),
    new THREE.Vector3(-0.47, -0.33, 0.81),
    new THREE.Vector3(-0.47, -0.33, -0.81),
  ];

  const nonIndexed: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();

  for (const dir of legDirs) {
    const leg = new THREE.CylinderGeometry(0.28, 0.46, 1.35, 6);
    leg.translate(0, 0.58, 0);
    quat.setFromUnitVectors(up, dir.clone().normalize());
    leg.applyQuaternion(quat);
    const ni = leg.index ? leg.toNonIndexed() : leg;
    ni.computeVertexNormals();
    nonIndexed.push(ni);
  }

  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const g of nonIndexed) {
    positions.set((g.attributes.position as THREE.BufferAttribute).array as Float32Array, offset * 3);
    normals.set((g.attributes.normal as THREE.BufferAttribute).array as Float32Array, offset * 3);
    offset += g.attributes.position.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

/**
 * Builds a high-detail animated sunlit ocean surface using multi-octave per-pixel FBM wave normals,
 * realistic sparkling sun glitter, lacy surf foam ribbons, Taiwanese concrete tetrapods, and coastal sea stacks.
 */
export function buildCoastalOcean(
  track: TrackData,
  terrain: TerrainData,
  initialMode: CoastalLightMode
): CoastalOceanHandle {
  const group = new THREE.Group();
  group.name = 'CoastalOceanScenery';

  // 1. High-Detail Procedural Ocean Water Shader (y = 0)
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.55, 0.65).normalize() },
    uDeepColor: { value: new THREE.Color(0x084a82) },
    uMidColor: { value: new THREE.Color(0x0f75a8) },
    uShallowColor: { value: new THREE.Color(0x28b5bd) },
    uSkyHorizonColor: { value: new THREE.Color(0xc5e6fb) },
    uSkyZenithColor: { value: new THREE.Color(0x3a94de) },
    uSunColor: { value: new THREE.Color(0xfff7dc) },
    uFogColor: { value: new THREE.Color(0xbde2f7) },
    uFogDensity: { value: 0.00115 },
  };

  const oceanMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vSwell;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Gentle multi-directional physical ocean swell displacement
        float w1 = sin(dot(wp.xz, vec2(0.032, 0.024)) + uTime * 1.05);
        float w2 = sin(dot(wp.xz, vec2(-0.021, 0.041)) + uTime * 1.35) * 0.6;
        float w3 = sin(dot(wp.xz, vec2(0.058, -0.047)) - uTime * 1.75) * 0.35;
        float swell = (w1 + w2 + w3) * 0.14;
        wp.y += swell;
        vSwell = swell;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyHorizonColor;
      uniform vec3 uSkyZenithColor;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;
      varying float vSwell;

      float hash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Multi-octave organic ocean surface heightfield (zero repeating linear stripes!)
      float waveHeight(vec2 p, float t) {
        float h = 0.0;
        mat2 r1 = mat2(0.80, -0.60, 0.60, 0.80);
        // Large wind swell
        h += vnoise(p * 0.085 + vec2(t * 0.22, -t * 0.16)) * 0.52;
        p = r1 * p;
        // Mid ocean chop
        h += vnoise(p * 0.21 + vec2(-t * 0.38, t * 0.29)) * 0.28;
        p = r1 * p;
        // Fine coastal ripples
        h += vnoise(p * 0.52 + vec2(t * 0.65, t * 0.48)) * 0.14;
        p = r1 * p;
        // Crisp micro capillary shimmer
        h += vnoise(p * 1.25 + vec2(-t * 0.92, -t * 0.74)) * 0.06;
        return h;
      }

      void main() {
        vec3 viewVec = cameraPosition - vWorldPos;
        float dist = length(viewVec);
        vec3 V = viewVec / max(dist, 0.0001);

        // Compute fine per-pixel normal via finite differences on the organic wave heightfield
        float eps = mix(0.28, 1.2, clamp(dist / 600.0, 0.0, 1.0));
        float hC = waveHeight(vWorldPos.xz, uTime);
        float hX = waveHeight(vWorldPos.xz + vec2(eps, 0.0), uTime);
        float hZ = waveHeight(vWorldPos.xz + vec2(0.0, eps), uTime);

        float normalStrength = mix(0.68, 0.26, clamp(dist / 550.0, 0.0, 1.0));
        vec3 N = normalize(vec3((hC - hX) * normalStrength / eps, 1.0, (hC - hZ) * normalStrength / eps));

        // Realistic coastal water depth / bay color variation:
        // Emerald cove around (-820, -370) + bright turquoise shallow beach strip along X > 25, Z in [-520, 120]
        float coveFactor = 1.0 - smoothstep(70.0, 400.0, length(vWorldPos.xz - vec2(-820.0, -370.0)));
        float beachStrip = (1.0 - smoothstep(10.0, 140.0, abs(vWorldPos.x - 45.0)))
                         * (1.0 - smoothstep(260.0, 420.0, abs(vWorldPos.z + 210.0)));
        float shallowMix = clamp(coveFactor * 0.85 + beachStrip * 0.75 + (hC - 0.5) * 0.25, 0.0, 1.0);

        vec3 waterCol = mix(uDeepColor, uMidColor, clamp(hC * 0.85 + 0.15, 0.0, 1.0));
        waterCol = mix(waterCol, uShallowColor, shallowMix);

        // Subtle subsurface turquoise scatter through wave crests facing the sun
        float sss = pow(max(dot(V, -uSunDir + N * 0.4), 0.0), 3.0) * smoothstep(0.42, 0.85, hC);
        waterCol += uShallowColor * sss * 0.35;

        // Physically grounded Fresnel reflection of the sky gradient
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizonColor, uSkyZenithColor, smoothstep(0.0, 0.55, max(R.y, 0.0)));
        float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 4.2);
        vec3 col = mix(waterCol, skyRefl, clamp(fresnel * 0.78, 0.0, 0.82));

        // Crisp sparkling sun glitter + soft sun shimmer path (Photos 1 & 2)
        vec3 H = normalize(uSunDir + V);
        float ndh = max(dot(N, H), 0.0);
        float glitter = pow(ndh, 340.0) * 2.4;
        float shimmer = pow(ndh, 36.0) * 0.42;
        col += uSunColor * (glitter + shimmer);

        // Organic lacy whitecap spray on high choppy wave crests
        float crestNoise = vnoise(vWorldPos.xz * 0.75 + vec2(uTime * 0.5, -uTime * 0.35));
        float whitecap = smoothstep(0.76, 0.93, hC + crestNoise * 0.18) * (1.0 - smoothstep(180.0, 620.0, dist));
        col = mix(col, mix(vec3(0.94, 0.98, 1.0), uSunColor, 0.18), whitecap * 0.48);

        // Smooth exponential atmospheric haze matching scene FogExp2
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const oceanGeo = new THREE.PlaneGeometry(3600, 3600, 140, 140);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(-420, 0, -320);
  group.add(oceanMesh);

  // 2. Organic Lacy Shoreline Surf Foam + Concrete Tetrapods (消波塊, Photo 2) + Sea Stacks (Photo 1)
  const rand = mulberry32(202609);
  const foamItems: {
    basePos: THREE.Vector3;
    outward: THREE.Vector3;
    rotY: number;
    sx: number;
    sz: number;
    phase: number;
  }[] = [];
  const tetrapodTransforms: { pos: THREE.Vector3; rot: THREE.Euler; sc: number }[] = [];
  const rockTransforms: { pos: THREE.Vector3; rot: THREE.Euler; sx: number; sy: number; sz: number }[] = [];

  const probe = new THREE.Vector3();
  const { samples } = track;
  const n = samples.length;

  for (let i = 0; i < n; i += 4) {
    const s = samples[i];
    let waterlineDist = -1;
    for (let d = ROAD_HALF_WIDTH + 5; d <= 96; d += 2.5) {
      probe.copy(s.position).addScaledVector(s.right, d);
      const h = terrain.getHeightAt(probe.x, probe.z);
      if (h <= 0.25) {
        waterlineDist = d;
        break;
      }
    }
    if (waterlineDist < 0) continue;

    // 2a. Multi-layered lacy surf foam (swells gently in & out along the beach/rocks!)
    for (let layer = 0; layer < 2; layer++) {
      probe.copy(s.position).addScaledVector(s.right, waterlineDist + 1.2 + layer * 4.5 + rand() * 3.0);
      foamItems.push({
        basePos: new THREE.Vector3(probe.x, 0.16 + layer * 0.03, probe.z),
        outward: s.right.clone().setY(0).normalize(),
        rotY: Math.atan2(s.tangent.x, s.tangent.z) + (rand() - 0.5) * 0.35,
        sx: 5.5 + rand() * 5.0,
        sz: 12.0 + rand() * 9.0,
        phase: i * 0.14 + layer * 2.1 + rand() * 1.5,
      });
    }

    // 2b. Taiwanese concrete tetrapods (消波塊) clustered along Sector 2 surf_cliff (Photo 2)
    if (s.coastalSector === 'surf_cliff' && i % 12 === 0 && rand() < 0.78) {
      for (let k = 0; k < 3; k++) {
        probe
          .copy(s.position)
          .addScaledVector(s.right, waterlineDist - 1.5 + rand() * 7.5)
          .addScaledVector(s.tangent, (rand() - 0.5) * 8.0);
        tetrapodTransforms.push({
          pos: new THREE.Vector3(probe.x, 0.25 + rand() * 0.7, probe.z),
          rot: new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI),
          sc: 1.15 + rand() * 0.55,
        });
      }
    }

    // 2c. Offshore sea stacks & dark coastal rocks (Photos 1 & 2)
    if (
      (s.coastalSector === 'sunlit_cliff' || s.coastalSector === 'surf_cliff') &&
      i % 24 === 0 &&
      rand() < 0.72
    ) {
      const rockOutDist = waterlineDist + 14 + rand() * 48;
      probe.copy(s.position).addScaledVector(s.right, rockOutDist);
      const isBigStack = rand() < 0.35;
      rockTransforms.push({
        pos: new THREE.Vector3(probe.x, isBigStack ? 1.5 : 0.2, probe.z),
        rot: new THREE.Euler((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2),
        sx: isBigStack ? 4.5 + rand() * 4.5 : 2.0 + rand() * 2.5,
        sy: isBigStack ? 5.0 + rand() * 6.5 : 1.4 + rand() * 2.2,
        sz: isBigStack ? 4.0 + rand() * 4.0 : 2.0 + rand() * 2.5,
      });
    }
  }

  const dummy = new THREE.Object3D();

  // Build Lacy Animated Surf Foam InstancedMesh
  let foamMat: THREE.MeshBasicMaterial | null = null;
  let foamMesh: THREE.InstancedMesh | null = null;
  if (foamItems.length > 0) {
    const foamGeo = new THREE.PlaneGeometry(1, 1);
    foamGeo.rotateX(-Math.PI / 2);
    foamMat = new THREE.MeshBasicMaterial({
      map: createSurfFoamTexture(),
      color: 0xf4fbff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    foamMesh = new THREE.InstancedMesh(foamGeo, foamMat, foamItems.length);
    for (let i = 0; i < foamItems.length; i++) {
      const f = foamItems[i];
      dummy.position.copy(f.basePos);
      dummy.rotation.set(0, f.rotY, 0);
      dummy.scale.set(f.sx, 1, f.sz);
      dummy.updateMatrix();
      foamMesh.setMatrixAt(i, dummy.matrix);
    }
    foamMesh.instanceMatrix.needsUpdate = true;
    group.add(foamMesh);
  }

  // Build Tetrapod InstancedMesh
  if (tetrapodTransforms.length > 0) {
    const tetraGeo = createTetrapodGeometry();
    const tetraMat = new THREE.MeshStandardMaterial({
      color: 0x9aa0a3,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });
    const tetraMesh = new THREE.InstancedMesh(tetraGeo, tetraMat, tetrapodTransforms.length);
    tetraMesh.receiveShadow = true;
    for (let i = 0; i < tetrapodTransforms.length; i++) {
      const t = tetrapodTransforms[i];
      dummy.position.copy(t.pos);
      dummy.rotation.copy(t.rot);
      dummy.scale.setScalar(t.sc);
      dummy.updateMatrix();
      tetraMesh.setMatrixAt(i, dummy.matrix);
    }
    tetraMesh.instanceMatrix.needsUpdate = true;
    group.add(tetraMesh);
  }

  // Build Offshore Sea Stack Rocks InstancedMesh
  if (rockTransforms.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x4b5157,
      roughness: 0.92,
      metalness: 0.05,
    });
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockTransforms.length);
    rockMesh.receiveShadow = true;
    for (let i = 0; i < rockTransforms.length; i++) {
      const r = rockTransforms[i];
      dummy.position.copy(r.pos);
      dummy.rotation.copy(r.rot);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
    }
    rockMesh.instanceMatrix.needsUpdate = true;
    group.add(rockMesh);
  }

  function setLightMode(mode: CoastalLightMode): void {
    const preset =
      mode === 'sunset' ? ATMOSPHERE_PRESETS.coastal_sunset : ATMOSPHERE_PRESETS.coastal_sunny;
    uniforms.uSunDir.value
      .set(preset.sunOffset[0], preset.sunOffset[1], preset.sunOffset[2])
      .normalize();
    uniforms.uFogColor.value.setHex(preset.fogColor);
    uniforms.uFogDensity.value = preset.fogDensity;

    if (mode === 'sunset') {
      // Deep sunlit marine blue-teal catching warm golden reflections (Photo 1!)
      uniforms.uDeepColor.value.setHex(0x0b3963);
      uniforms.uMidColor.value.setHex(0x145d82);
      uniforms.uShallowColor.value.setHex(0x289099);
      uniforms.uSkyHorizonColor.value.setHex(0xe8c49e);
      uniforms.uSkyZenithColor.value.setHex(0x3a6a9c);
      uniforms.uSunColor.value.setHex(0xffe19c);
      if (foamMat) foamMat.color.setHex(0xfff0dc);
    } else {
      // Crystal clear cobalt-azure ocean + turquoise cove (Photos 2, 3, 4!)
      uniforms.uDeepColor.value.setHex(0x074a85);
      uniforms.uMidColor.value.setHex(0x0f76ab);
      uniforms.uShallowColor.value.setHex(0x28b8bf);
      uniforms.uSkyHorizonColor.value.setHex(0xd4eefc);
      uniforms.uSkyZenithColor.value.setHex(0x2e8ad8);
      uniforms.uSunColor.value.setHex(0xfffbe0);
      if (foamMat) foamMat.color.setHex(0xf4fbff);
    }
  }

  setLightMode(initialMode);

  let foamFrame = 0;

  return {
    group,
    update(elapsed: number, _cameraPos: THREE.Vector3) {
      uniforms.uTime.value = elapsed;

      // Gently breathe surf foam in and out along the shoreline (update every 2nd frame for ultra-low CPU)
      if (foamMesh && ++foamFrame % 2 === 0) {
        for (let i = 0; i < foamItems.length; i++) {
          const f = foamItems[i];
          const surge = Math.sin(elapsed * 0.95 + f.phase);
          dummy.position.copy(f.basePos).addScaledVector(f.outward, surge * 1.45);
          dummy.rotation.set(0, f.rotY, 0);
          const stretch = 1.0 + surge * 0.14;
          dummy.scale.set(f.sx * stretch, 1, f.sz);
          dummy.updateMatrix();
          foamMesh.setMatrixAt(i, dummy.matrix);
        }
        foamMesh.instanceMatrix.needsUpdate = true;
      }
    },
    setLightMode,
  };
}
