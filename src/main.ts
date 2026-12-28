import * as THREE from 'three';
import { AudioEngine } from './core/audio';
import { CameraRig } from './core/cameraRig';
import { InputManager } from './core/input';
import { buildCoastalOcean, CoastalOceanHandle } from './environment/ocean';
import { buildOldStreetEnvironment, OldStreetHandle } from './environment/oldStreet';
import { buildRoadsideProps } from './environment/props';
import { createProceduralSky } from './environment/sky';
import { buildVegetation } from './environment/vegetation';
import {
  ATMOSPHERE_PRESETS,
  COASTAL_LIGHT_LABELS,
  CoastalLightMode,
  getAtmospherePresetKey,
  OLDSTREET_LIGHT_LABELS,
  ROUTE_CONFIGS,
  ROUTE_ORDER,
  RouteId,
} from './track/routeConfig';
import { buildTerrain } from './track/terrain';
import { buildTrackMeshes } from './track/trackBuilder';
import { createTrackData, TrackData } from './track/trackData';
import { HudController } from './ui/hud';
import { BIKE_POSE_LABELS } from './vehicle/bikeModel';
import { CarVisualController } from './vehicle/carEffects';
import { CarPhysics } from './vehicle/carPhysics';

declare global {
  interface Window {
    loadBriaGlbOverride?: (
      url: string,
      options?: { targetLength?: number; rotateY?: number }
    ) => Promise<void>;
  }
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

function initGame(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;

  // 1. Renderer
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  // 2. Scene, Procedural Cloud & Sun-Scattering Sky Dome & Lighting
  const scene = new THREE.Scene();
  const proceduralSky = createProceduralSky();
  scene.add(proceduralSky.mesh);

  const ambientLight = new THREE.AmbientLight(0xc4d4dc, 0.42);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xdaf0ff, 0x2a4524, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d6, 1.75);
  sunLight.position.set(60, 95, 45);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  const shadowExtent = 58;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunOffset = new THREE.Vector3(48, 72, 36);

  // 3. Dynamic World Container (Route Track, Terrain, Ocean, Old Street, Props, Vegetation)
  let currentRouteId: RouteId = 'tai9';
  let routeLightMode: CoastalLightMode = 'sunny';
  let track: TrackData = createTrackData(currentRouteId);
  let worldGroup: THREE.Group | null = null;
  let coastalOcean: CoastalOceanHandle | null = null;
  let oldStreetEnv: OldStreetHandle | null = null;

  function applyAtmosphere(routeId: RouteId, lightMode: CoastalLightMode): void {
    const presetKey = getAtmospherePresetKey(routeId, lightMode);
    const preset = ATMOSPHERE_PRESETS[presetKey];

    proceduralSky.setAtmosphere(routeId, lightMode);

    scene.background = new THREE.Color(preset.fogColor);
    scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);

    ambientLight.color.setHex(preset.ambientColor);
    ambientLight.intensity = preset.ambientIntensity;
    hemiLight.color.setHex(preset.hemiSkyColor);
    hemiLight.groundColor.setHex(preset.hemiGroundColor);
    hemiLight.intensity = preset.hemiIntensity;
    sunLight.color.setHex(preset.sunColor);
    sunLight.intensity = preset.sunIntensity;
    sunOffset.set(preset.sunOffset[0], preset.sunOffset[1], preset.sunOffset[2]);
    renderer.toneMappingExposure = preset.exposure;

    if (coastalOcean && routeId === 'coastal') {
      coastalOcean.setLightMode(lightMode);
    }
    if (oldStreetEnv && routeId === 'oldstreet') {
      oldStreetEnv.setLightMode(lightMode);
    }
  }

  function rebuildWorld(nextTrack: TrackData): void {
    if (worldGroup) {
      scene.remove(worldGroup);
      disposeObjectTree(worldGroup);
      worldGroup = null;
    }
    coastalOcean = null;
    oldStreetEnv = null;

    const group = new THREE.Group();
    group.name = `World_${nextTrack.routeId}`;
    const terrain = buildTerrain(nextTrack);
    group.add(buildTrackMeshes(nextTrack));
    group.add(terrain.mesh);
    group.add(buildRoadsideProps(nextTrack));
    group.add(buildVegetation(nextTrack, terrain));

    if (nextTrack.routeId === 'coastal') {
      coastalOcean = buildCoastalOcean(nextTrack, terrain, routeLightMode);
      group.add(coastalOcean.group);
    } else if (nextTrack.routeId === 'oldstreet') {
      oldStreetEnv = buildOldStreetEnvironment(nextTrack, routeLightMode);
      group.add(oldStreetEnv.group);
    }

    worldGroup = group;
    scene.add(group);
  }

  rebuildWorld(track);
  applyAtmosphere(currentRouteId, routeLightMode);

  // 4. Vehicle Physics, Visuals & Chase Camera
  const carPhysics = new CarPhysics(track);
  const carVisual = new CarVisualController(scene);
  const cameraRig = new CameraRig(window.innerWidth / window.innerHeight, window.innerHeight);
  cameraRig.snapToCar(carPhysics.state);

  window.loadBriaGlbOverride = (url, options) => carVisual.loadBriaGlbOverride(url, options);

  // 5. Input, Audio & HUD
  const inputManager = new InputManager();
  const audioEngine = new AudioEngine();
  const hud = new HudController(track);

  const unlockAudio = () => audioEngine.unlock();
  window.addEventListener('keydown', unlockAudio, { once: true });
  window.addEventListener('pointerdown', unlockAudio, { once: true });

  // UI action buttons
  const drawerEl = document.getElementById('hud-drawer');
  const menuBtn = document.getElementById('btn-menu') as HTMLButtonElement | null;
  if (menuBtn && drawerEl) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      drawerEl.classList.toggle('open');
    });
    canvas.addEventListener('pointerdown', () => {
      drawerEl.classList.remove('open');
    });
  }

  const routeBtn = document.getElementById('btn-route') as HTMLButtonElement | null;
  const lightBtn = document.getElementById('btn-light') as HTMLButtonElement | null;
  const vehicleBtn = document.getElementById('btn-vehicle') as HTMLButtonElement | null;
  const poseBtn = document.getElementById('btn-pose') as HTMLButtonElement | null;
  const bgmBtn = document.getElementById('btn-bgm') as HTMLButtonElement | null;

  const syncRouteButtons = () => {
    if (routeBtn) {
      routeBtn.innerHTML = `路線: ${ROUTE_CONFIGS[currentRouteId].shortLabel}<span class="kb-only"> (T)</span>`;
    }
    if (lightBtn) {
      const supportsLight = currentRouteId === 'coastal' || currentRouteId === 'oldstreet';
      lightBtn.style.display = supportsLight ? '' : 'none';
      if (currentRouteId === 'oldstreet') {
        lightBtn.innerHTML = `時段: ${OLDSTREET_LIGHT_LABELS[routeLightMode]}<span class="kb-only"> (L)</span>`;
      } else {
        lightBtn.innerHTML = `陽光: ${COASTAL_LIGHT_LABELS[routeLightMode]}<span class="kb-only"> (L)</span>`;
      }
    }
  };

  const syncPoseButton = () => {
    if (!poseBtn) return;
    const isBike = carVisual.getVehicleType() === 'bike';
    poseBtn.style.display = isBike ? '' : 'none';
    if (isBike) {
      const label = BIKE_POSE_LABELS[carPhysics.state.bikePoseMode];
      poseBtn.innerHTML = `騎姿: ${label}<span class="kb-only"> (P)</span>`;
    }
  };

  const syncVehicleButton = () => {
    if (vehicleBtn) {
      vehicleBtn.innerHTML = `座駕: ${carVisual.getVehicleLabel()}<span class="kb-only"> (V)</span>`;
    }
    syncPoseButton();
  };

  const syncBgmButton = () => {
    if (bgmBtn) {
      bgmBtn.innerHTML = `BGM: ${audioEngine.bgm.getTrackLabel()}<span class="kb-only"> (M)</span>`;
    }
  };

  const switchRoute = () => {
    const idx = ROUTE_ORDER.indexOf(currentRouteId);
    currentRouteId = ROUTE_ORDER[(idx + 1) % ROUTE_ORDER.length];
    track = createTrackData(currentRouteId);
    rebuildWorld(track);
    applyAtmosphere(currentRouteId, routeLightMode);

    const cfg = ROUTE_CONFIGS[currentRouteId];
    carVisual.clearEffects();
    carVisual.setVehicleType(cfg.defaultVehicle);
    carPhysics.setVehicleType(cfg.defaultVehicle);
    carPhysics.resetToTrack(track, 0);
    cameraRig.snapToCar(carPhysics.state);
    hud.setTrack(track);
    audioEngine.setRouteMode(currentRouteId);

    syncRouteButtons();
    syncVehicleButton();
    syncBgmButton();
    drawerEl?.classList.remove('open');
    hud.showToast(`切換路線：${cfg.routeName}`, 2.2);
  };

  const toggleRouteLight = () => {
    if (currentRouteId !== 'coastal' && currentRouteId !== 'oldstreet') return;
    routeLightMode = routeLightMode === 'sunny' ? 'sunset' : 'sunny';
    applyAtmosphere(currentRouteId, routeLightMode);
    syncRouteButtons();
    if (currentRouteId === 'oldstreet') {
      hud.showToast(`老街時段：${OLDSTREET_LIGHT_LABELS[routeLightMode]}`, 1.6);
    } else {
      hud.showToast(`陽光氛圍：${COASTAL_LIGHT_LABELS[routeLightMode]}`, 1.6);
    }
  };

  const switchVehicle = () => {
    const nextType = carVisual.toggleVehicle();
    carPhysics.setVehicleType(nextType);
    syncVehicleButton();
    hud.showToast(`切換座駕：${carVisual.getVehicleLabel()}`, 1.6);
  };

  const cycleBikePose = () => {
    if (carVisual.getVehicleType() !== 'bike') return;
    const nextMode = carPhysics.cycleBikePoseMode();
    syncPoseButton();
    hud.showToast(`騎乘姿勢：${BIKE_POSE_LABELS[nextMode]}`, 1.6);
  };

  routeBtn?.addEventListener('click', switchRoute);
  lightBtn?.addEventListener('click', toggleRouteLight);
  vehicleBtn?.addEventListener('click', switchVehicle);
  poseBtn?.addEventListener('click', cycleBikePose);

  const paintBtn = document.getElementById('btn-paint') as HTMLButtonElement | null;
  paintBtn?.addEventListener('click', () => {
    const paintLabel = carVisual.togglePaintColor();
    hud.showToast(`塗裝切換：${paintLabel}`, 1.4);
  });

  bgmBtn?.addEventListener('click', () => {
    audioEngine.cycleBgmTrack();
    syncBgmButton();
    hud.showToast(`BGM：${audioEngine.bgm.getTrackLabel()}`, 1.4);
  });

  const audioBtn = document.getElementById('btn-audio') as HTMLButtonElement | null;
  audioBtn?.addEventListener('click', () => {
    audioEngine.unlock();
    const muted = audioEngine.toggleMute();
    audioBtn.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
  });

  const resetBtn = document.getElementById('btn-reset') as HTMLButtonElement | null;
  resetBtn?.addEventListener('click', () => {
    inputManager.triggerReset();
    drawerEl?.classList.remove('open');
  });

  syncRouteButtons();

  // Handle window resize
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    cameraRig.resize(w, h);
  });

  // 6. Main 60 FPS Game Loop
  let lastTime = performance.now();
  let elapsed = 0;

  function animate(now: number): void {
    requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    const input = inputManager.update(dt);
    if (input.resetPressed) {
      carPhysics.resetToTrack(track, 0);
      cameraRig.snapToCar(carPhysics.state);
      hud.resetLap();
      hud.showToast('RESET TO START', 1.4);
    }

    if (input.toggleRoutePressed) {
      switchRoute();
    }

    if (input.toggleLightPressed) {
      toggleRouteLight();
    }

    if (input.toggleColorPressed) {
      const paintLabel = carVisual.togglePaintColor();
      hud.showToast(`塗裝切換：${paintLabel}`, 1.4);
    }

    if (input.toggleVehiclePressed) {
      switchVehicle();
    }

    if (input.toggleBikePosePressed) {
      cycleBikePose();
    }

    if (input.cycleBgmPressed) {
      audioEngine.cycleBgmTrack();
      syncBgmButton();
      hud.showToast(`BGM：${audioEngine.bgm.getTrackLabel()}`, 1.4);
    }

    carPhysics.update(dt, input, track);
    if (carPhysics.state.bikePoseAutoReverted) {
      syncPoseButton();
      hud.showToast('煞車退出特技：自動騎姿', 1.4);
    }
    carVisual.update(dt, carPhysics.state);
    cameraRig.update(dt, carPhysics.state);
    audioEngine.update(dt, carPhysics.state, input.throttle);
    hud.update(dt, carPhysics.state, track);

    if (coastalOcean) {
      coastalOcean.update(elapsed, cameraRig.camera.position);
    }

    // Keep directional shadow frustum & procedural sky centered on player
    proceduralSky.update(elapsed, carPhysics.state.position);
    sunLight.position.copy(carPhysics.state.position).add(sunOffset);
    sunLight.target.position.copy(carPhysics.state.position);
    sunLight.target.updateMatrixWorld();

    renderer.render(scene, cameraRig.camera);
  }

  requestAnimationFrame(animate);
}

initGame();
