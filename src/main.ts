import * as THREE from 'three';
import { AudioEngine } from './core/audio';
import { CameraRig } from './core/cameraRig';
import { InputManager } from './core/input';
import { buildRoadsideProps } from './environment/props';
import { buildMountainVegetation } from './environment/vegetation';
import { buildMountainTerrain } from './track/terrain';
import { buildTrackMeshes } from './track/trackBuilder';
import { createTrackData } from './track/trackData';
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

  // 2. Scene, Sunlit Mountain Sky & Authentic Bei-Yi Mountain Mist
  const scene = new THREE.Scene();
  const fogColor = 0x9ab0bf;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, 0.0052);

  // Subtle gradient sky dome (bright blue mountain sky fading into misty horizon clouds)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d')!;
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#2c76b8');
  skyGrad.addColorStop(0.32, '#6ca9d9');
  skyGrad.addColorStop(0.54, '#bdd0dd');
  skyGrad.addColorStop(0.65, '#9ab0bf');
  skyGrad.addColorStop(1.0, '#7c92a1');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 4, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(360, 20, 14),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  scene.add(skyDome);

  // Warm Taiwanese Mountain Sun + Forest Bounce Lighting
  const ambientLight = new THREE.AmbientLight(0xc4d4dc, 0.42);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xdaf0ff, 0x2a4524, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d6, 1.75);
  sunLight.position.set(60, 95, 45);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 220;
  const shadowExtent = 54;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 3. Track, Terrain, Roadside Props & Lush Subtropical Forest
  const track = createTrackData();
  const terrain = buildMountainTerrain(track);
  scene.add(buildTrackMeshes(track));
  scene.add(terrain.mesh);
  scene.add(buildRoadsideProps(track));
  scene.add(buildMountainVegetation(track, terrain));

  // 4. Vehicle Physics, Foxtron Bria Model (default white) & Chase Camera
  const carPhysics = new CarPhysics(track);
  const carVisual = new CarVisualController(scene);
  const cameraRig = new CameraRig(window.innerWidth / window.innerHeight, window.innerHeight);
  cameraRig.snapToCar(carPhysics.state);

  // Reserved drop-in GLB replacement hook (accessible in console or future asset loader)
  window.loadBriaGlbOverride = (url, options) => carVisual.loadBriaGlbOverride(url, options);

  // 5. Input, Audio & HUD
  const inputManager = new InputManager();
  const audioEngine = new AudioEngine();
  const hud = new HudController(track);

  // Unlock Web Audio on first gesture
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

  const vehicleBtn = document.getElementById('btn-vehicle') as HTMLButtonElement | null;
  const poseBtn = document.getElementById('btn-pose') as HTMLButtonElement | null;
  const syncPoseButton = () => {
    if (!poseBtn) return;
    const isBike = carVisual.getVehicleType() === 'bike';
    poseBtn.style.display = isBike ? '' : 'none';
    if (isBike) {
      const label = BIKE_POSE_LABELS[carPhysics.state.bikePoseMode];
      poseBtn.innerHTML = `騎姿: ${label}<span class="kb-only"> (P)</span>`;
    }
  };

  const switchVehicle = () => {
    const nextType = carVisual.toggleVehicle();
    carPhysics.setVehicleType(nextType);
    if (vehicleBtn) {
      vehicleBtn.innerHTML = `座駕: ${carVisual.getVehicleLabel()}<span class="kb-only"> (V)</span>`;
    }
    syncPoseButton();
    hud.showToast(`切換座駕：${carVisual.getVehicleLabel()}`, 1.6);
  };
  if (vehicleBtn) {
    vehicleBtn.addEventListener('click', switchVehicle);
  }

  const cycleBikePose = () => {
    if (carVisual.getVehicleType() !== 'bike') return;
    const nextMode = carPhysics.cycleBikePoseMode();
    syncPoseButton();
    hud.showToast(`騎乘姿勢：${BIKE_POSE_LABELS[nextMode]}`, 1.6);
  };
  if (poseBtn) {
    poseBtn.addEventListener('click', cycleBikePose);
  }

  const paintBtn = document.getElementById('btn-paint') as HTMLButtonElement | null;
  if (paintBtn) {
    paintBtn.addEventListener('click', () => {
      const paintLabel = carVisual.togglePaintColor();
      hud.showToast(`塗裝切換：${paintLabel}`, 1.4);
    });
  }

  const bgmBtn = document.getElementById('btn-bgm') as HTMLButtonElement | null;
  const syncBgmButton = () => {
    if (bgmBtn) {
      bgmBtn.innerHTML = `BGM: ${audioEngine.bgm.getTrackLabel()}<span class="kb-only"> (M)</span>`;
    }
  };
  if (bgmBtn) {
    bgmBtn.addEventListener('click', () => {
      audioEngine.cycleBgmTrack();
      syncBgmButton();
      hud.showToast(`BGM：${audioEngine.bgm.getTrackLabel()}`, 1.4);
    });
  }

  const audioBtn = document.getElementById('btn-audio') as HTMLButtonElement | null;
  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      audioEngine.unlock();
      const muted = audioEngine.toggleMute();
      audioBtn.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
    });
  }

  const resetBtn = document.getElementById('btn-reset') as HTMLButtonElement | null;
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      inputManager.triggerReset();
      drawerEl?.classList.remove('open');
    });
  }

  // Handle window resize
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    cameraRig.resize(w, h);
  });

  // 6. Main 60 FPS Game Loop
  const sunOffset = new THREE.Vector3(48, 72, 36);
  let lastTime = performance.now();

  function animate(now: number): void {
    requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    const input = inputManager.update(dt);
    if (input.resetPressed) {
      carPhysics.resetToTrack(track, 0);
      cameraRig.snapToCar(carPhysics.state);
      hud.resetLap();
      hud.showToast('RESET TO START', 1.4);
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
    audioEngine.update(dt, carPhysics.state);
    hud.update(dt, carPhysics.state, track);

    // Keep directional shadow frustum & sky dome centered on player car
    skyDome.position.copy(carPhysics.state.position);
    sunLight.position.copy(carPhysics.state.position).add(sunOffset);
    sunLight.target.position.copy(carPhysics.state.position);
    sunLight.target.updateMatrixWorld();

    renderer.render(scene, cameraRig.camera);
  }

  requestAnimationFrame(animate);
}

initGame();
