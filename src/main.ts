import * as THREE from 'three';
import { AudioEngine } from './core/audio';
import { BgmTrackId } from './core/bgm';
import { CAMERA_VIEW_LABELS, CameraRig, CameraViewMode } from './core/cameraRig';
import { InputManager, MobileSteerMode } from './core/input';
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
import { GarageTab, MenuController, MenuSnapshot } from './ui/menuController';
import './ui/styles.css';
import { UiSoundEngine } from './ui/uiSounds';
import { BIKE_POSE_LABELS, BikePoseMode } from './vehicle/bikeModel';
import { hasRider } from './vehicle/outfits';
import { CarVisualController } from './vehicle/carEffects';
import { CarPhysics, VehicleType } from './vehicle/carPhysics';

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

  // 4. Vehicle Physics, Visuals & Cinematic Chase/Showroom Camera
  const carPhysics = new CarPhysics(track);
  const carVisual = new CarVisualController(scene);
  const cameraRig = new CameraRig(window.innerWidth / window.innerHeight, window.innerHeight);
  cameraRig.setShowroomMode(true, true);
  cameraRig.snapToCar(carPhysics.state);

  window.loadBriaGlbOverride = (url, options) => carVisual.loadBriaGlbOverride(url, options);

  // 5. Input, Audio, UI Sound Synth, HUD & Showroom/Garage Menu
  const inputManager = new InputManager();
  inputManager.setDrivingBlocked(true);

  const audioEngine = new AudioEngine();
  const uiSounds = new UiSoundEngine();

  const unlockAudio = () => {
    audioEngine.unlock();
    uiSounds.unlock();
  };
  window.addEventListener('keydown', unlockAudio, { once: true });
  window.addEventListener('pointerdown', unlockAudio, { once: true });

  let menuController!: MenuController;

  const getMenuSnapshot = (): MenuSnapshot => ({
    routeId: currentRouteId,
    lightMode: routeLightMode,
    vehicleType: carVisual.getVehicleType(),
    isAltPaint: carVisual.isAltPaint(),
    outfitIndex: carVisual.getOutfitIndex(),
    bikePoseMode: carPhysics.state.bikePoseMode,
    cameraViewMode: cameraRig.getViewMode(),
    bgmTrackId: audioEngine.bgm.getTrackId(),
    sfxMuted: audioEngine.isMuted(),
    uiSoundEnabled: uiSounds.isEnabled(),
    mobileSteerMode: inputManager.getMobileSteerMode(),
    autoGas: inputManager.getAutoGas(),
    hapticsEnabled: inputManager.getHapticsEnabled(),
  });

  const syncMenu = () => {
    menuController?.sync(getMenuSnapshot());
  };

  const hud = new HudController(track, uiSounds, syncMenu);

  // Action handlers shared between Keyboard, Quick Dock, Launch Showroom & Garage Deck
  const selectRoute = (nextRouteId: RouteId, showNotification = true) => {
    if (nextRouteId === currentRouteId) return;
    currentRouteId = nextRouteId;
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

    syncMenu();
    if (showNotification && menuController.getUiState() === 'driving') {
      hud.showToast(`切換路線：${cfg.routeName}`, 2.0);
    }
  };

  const cycleRoute = () => {
    const idx = ROUTE_ORDER.indexOf(currentRouteId);
    selectRoute(ROUTE_ORDER[(idx + 1) % ROUTE_ORDER.length], true);
  };

  const selectLight = (mode: CoastalLightMode) => {
    if (currentRouteId !== 'coastal' && currentRouteId !== 'oldstreet') return;
    routeLightMode = mode;
    applyAtmosphere(currentRouteId, routeLightMode);
    syncMenu();
    if (menuController.getUiState() === 'driving') {
      const label =
        currentRouteId === 'oldstreet'
          ? `老街時段：${OLDSTREET_LIGHT_LABELS[routeLightMode]}`
          : `陽光氛圍：${COASTAL_LIGHT_LABELS[routeLightMode]}`;
      hud.showToast(label, 1.6);
    }
  };

  const toggleRouteLight = () => {
    if (currentRouteId !== 'coastal' && currentRouteId !== 'oldstreet') return;
    selectLight(routeLightMode === 'sunny' ? 'sunset' : 'sunny');
  };

  const selectVehicle = (type: VehicleType, showNotification = true) => {
    carVisual.setVehicleType(type);
    carPhysics.setVehicleType(type);
    syncMenu();
    if (showNotification && menuController.getUiState() === 'driving') {
      hud.showToast(`切換座駕：${carVisual.getVehicleLabel()}`, 1.6);
    }
  };

  const cycleVehicle = () => {
    const nextType = carVisual.toggleVehicle();
    carPhysics.setVehicleType(nextType);
    syncMenu();
    hud.showToast(`切換座駕：${carVisual.getVehicleLabel()}`, 1.6);
  };

  const selectPaint = (isAlt: boolean) => {
    const paintLabel = carVisual.setPaintAlt(isAlt);
    syncMenu();
    if (menuController.getUiState() === 'driving') {
      hud.showToast(`塗裝切換：${paintLabel}`, 1.4);
    }
  };

  const cyclePaint = () => {
    const paintLabel = carVisual.togglePaintColor();
    syncMenu();
    hud.showToast(`塗裝切換：${paintLabel}`, 1.4);
  };

  const selectOutfit = (index: number) => {
    const name = carVisual.setOutfit(index);
    syncMenu();
    if (name && menuController.getUiState() === 'driving') {
      hud.showToast(`騎士服裝：${name}`, 1.4);
    }
  };

  const cycleOutfit = () => {
    const name = carVisual.cycleOutfit();
    if (!name) return;
    syncMenu();
    hud.showToast(`騎士服裝：${name}`, 1.4);
  };

  const selectBikePose = (mode: BikePoseMode) => {
    if (carVisual.getVehicleType() !== 'bike') return;
    carPhysics.setBikePoseMode(mode);
    syncMenu();
    if (menuController.getUiState() === 'driving') {
      hud.showToast(`騎乘姿勢：${BIKE_POSE_LABELS[mode]}`, 1.6);
    }
  };

  const cycleBikePose = () => {
    if (carVisual.getVehicleType() !== 'bike') return;
    const nextMode = carPhysics.cycleBikePoseMode();
    syncMenu();
    hud.showToast(`騎乘姿勢：${BIKE_POSE_LABELS[nextMode]}`, 1.6);
  };

  const selectCamera = (mode: CameraViewMode) => {
    cameraRig.setViewMode(mode);
    syncMenu();
    if (menuController.getUiState() === 'driving') {
      hud.showToast(`駕駛視角：${CAMERA_VIEW_LABELS[mode]}`, 1.4);
    }
  };

  const cycleCamera = () => {
    const next = cameraRig.cycleViewMode();
    syncMenu();
    hud.showToast(`駕駛視角：${CAMERA_VIEW_LABELS[next]}`, 1.4);
  };

  const selectBgm = (id: BgmTrackId) => {
    audioEngine.unlock();
    audioEngine.bgm.setTrack(id);
    syncMenu();
    if (menuController.getUiState() === 'driving') {
      hud.showToast(`BGM：${audioEngine.bgm.getTrackLabel()}`, 1.4);
    }
  };

  const cycleBgm = () => {
    audioEngine.cycleBgmTrack();
    syncMenu();
    hud.showToast(`BGM：${audioEngine.bgm.getTrackLabel()}`, 1.4);
  };

  const resetLap = () => {
    carPhysics.resetToTrack(track, 0);
    cameraRig.snapToCar(carPhysics.state);
    hud.resetLap();
    hud.showToast('RESET TO START', 1.4);
  };

  const enterDrivingMode = (isFirstStart: boolean) => {
    unlockAudio();
    menuController.setUiState('driving');
    cameraRig.setShowroomMode(false);
    inputManager.setDrivingBlocked(false);
    hud.resizeCanvases();
    if (isFirstStart) {
      hud.resetLap();
      hud.showToast(`GO! ${ROUTE_CONFIGS[currentRouteId].routeName}`, 2.0);
    }
  };

  const openGarage = (tab?: GarageTab) => {
    menuController.setUiState('garage', tab);
    cameraRig.setShowroomMode(true);
    inputManager.setDrivingBlocked(true);
    syncMenu();
  };

  menuController = new MenuController(
    {
      onStartRun: () => enterDrivingMode(true),
      onResume: () => enterDrivingMode(false),
      onOpenGarage: (tab) => openGarage(tab),
      onSelectRoute: (r) => selectRoute(r, false),
      onSelectVehicle: (v) => selectVehicle(v, false),
      onSelectPaint: (alt) => selectPaint(alt),
      onSelectOutfit: (index) => selectOutfit(index),
      onSelectLight: (m) => selectLight(m),
      onSelectBikePose: (p) => selectBikePose(p),
      onSelectCamera: (c) => selectCamera(c),
      onSelectBgm: (b) => selectBgm(b),
      onToggleSfx: () => {
        audioEngine.unlock();
        audioEngine.toggleMute();
        syncMenu();
      },
      onToggleUiSound: () => {
        uiSounds.setEnabled(!uiSounds.isEnabled());
        syncMenu();
      },
      onResetLap: () => resetLap(),
      onSelectMobileSteerMode: (mode: MobileSteerMode) => {
        inputManager.setMobileSteerMode(mode);
        syncMenu();
      },
      onToggleAutoGas: () => {
        inputManager.setAutoGas(!inputManager.getAutoGas());
        syncMenu();
      },
      onToggleHaptics: () => {
        inputManager.setHapticsEnabled(!inputManager.getHapticsEnabled());
        syncMenu();
      },
      onCycleCamera: cycleCamera,
      onCycleBikePose: cycleBikePose,
      onCyclePaint: cyclePaint,
      onCycleOutfit: cycleOutfit,
      onCycleBgm: cycleBgm,
      onCycleVehicle: cycleVehicle,
      onCycleRoute: cycleRoute,
      onToggleLight: toggleRouteLight,
    },
    uiSounds
  );
  syncMenu();

  // Handle window resize
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    cameraRig.resize(w, h);
    hud.resizeCanvases();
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
    const uiState = menuController.getUiState();

    // Launch screen quick-confirm via Enter
    if (uiState === 'launch' && input.confirmPressed) {
      uiSounds.playLaunch();
      enterDrivingMode(true);
    }

    // ESC / Tab toggles Garage Command Deck
    if (input.toggleMenuPressed) {
      if (uiState === 'driving') {
        uiSounds.playClick();
        openGarage();
      } else if (uiState === 'garage') {
        uiSounds.playLaunch();
        enterDrivingMode(false);
      }
    }

    // Active driving hotkeys
    if (uiState === 'driving') {
      if (input.resetPressed) {
        uiSounds.playClick();
        resetLap();
      }
      if (input.toggleRoutePressed) {
        uiSounds.playSelect();
        cycleRoute();
      }
      if (input.toggleLightPressed) {
        uiSounds.playClick();
        toggleRouteLight();
      }
      if (input.toggleColorPressed) {
        uiSounds.playClick();
        cyclePaint();
      }
      if (input.cycleOutfitPressed && hasRider(carVisual.getVehicleType())) {
        uiSounds.playClick();
        cycleOutfit();
      }
      if (input.toggleVehiclePressed) {
        uiSounds.playSelect();
        cycleVehicle();
      }
      if (input.toggleBikePosePressed) {
        uiSounds.playClick();
        cycleBikePose();
      }
      if (input.cycleCameraPressed) {
        uiSounds.playClick();
        cycleCamera();
      }
      if (input.cycleBgmPressed) {
        uiSounds.playClick();
        cycleBgm();
      }
    }

    const isPaused = uiState !== 'driving';

    if (!isPaused) {
      carPhysics.update(dt, input, track);
      if (carPhysics.state.bikePoseAutoReverted) {
        syncMenu();
        hud.showToast('煞車退出特技：自動騎姿', 1.4);
      }
      if (carPhysics.state.collisionImpact > 0.35) {
        inputManager.vibrate([18, 22, 14]);
      }
    }

    carVisual.update(isPaused ? 0 : dt, carPhysics.state);
    cameraRig.update(dt, carPhysics.state);
    audioEngine.update(dt, carPhysics.state, isPaused ? 0 : input.throttle);
    hud.update(dt, carPhysics.state, track, input, isPaused);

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
