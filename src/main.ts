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

  // 2. Scene & Bei-Yi Mountain Mist Atmosphere (per AGENTS.md)
  const scene = new THREE.Scene();
  const fogColor = 0x8a9ba8;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, 0.008);

  // Dawn/Misty Mountain Lighting
  const ambientLight = new THREE.AmbientLight(0xb8c8d4, 0.45);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xd9e8f5, 0x2f4332, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe1be, 1.55);
  sunLight.position.set(60, 95, 45);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 220;
  const shadowExtent = 48;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 3. Track, Terrain, Roadside Props & Vegetation
  const track = createTrackData();
  scene.add(buildTrackMeshes(track));
  scene.add(buildMountainTerrain(track));
  scene.add(buildRoadsideProps(track));
  scene.add(buildMountainVegetation(track));

  // 4. Vehicle Physics, Foxtron Bria Model (default white) & Chase Camera
  const carPhysics = new CarPhysics(track);
  const carVisual = new CarVisualController(scene);
  const cameraRig = new CameraRig(window.innerWidth / window.innerHeight);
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
  const audioBtn = document.getElementById('btn-audio') as HTMLButtonElement | null;
  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      audioEngine.unlock();
      const muted = audioEngine.toggleMute();
      audioBtn.textContent = muted ? 'Sound: OFF' : 'Sound: ON';
    });
  }

  const resetBtn = document.getElementById('btn-reset') as HTMLButtonElement | null;
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      inputManager.triggerReset();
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
      hud.showToast(`FOXTRON BRIA 塗裝：${paintLabel}`, 1.4);
    }

    carPhysics.update(dt, input, track);
    carVisual.update(dt, carPhysics.state);
    cameraRig.update(dt, carPhysics.state);
    audioEngine.update(carPhysics.state);
    hud.update(dt, carPhysics.state, track);

    // Keep directional shadow frustum centered on player car
    sunLight.position.copy(carPhysics.state.position).add(sunOffset);
    sunLight.target.position.copy(carPhysics.state.position);
    sunLight.target.updateMatrixWorld();

    renderer.render(scene, cameraRig.camera);
  }

  requestAnimationFrame(animate);
}

initGame();
