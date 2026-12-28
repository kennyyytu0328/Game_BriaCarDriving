# Tai-9 Drift: Bei-Yi Mountain Pass (3D Touge Driving Game)

> Language: **English** | [繁體中文](README.md)

A lightweight 3D browser touge drifting game prototype built with **Vite + TypeScript + Three.js**. Drive the **Foxtron Bria** through the misty hairpins of Taiwan's iconic **Provincial Highway 9 (Bei-Yi Mountain Pass / 九彎十八拐)** with smooth 60 FPS arcade drifting physics and authentic Taiwanese mountain road scenery.

## Features

- **Procedural Route 9 Mountain Pass**: Extruded 8.5m-wide winding road along a `CatmullRomCurve3` spline with dynamic corner banking, procedural asphalt textures (double yellow center lines & white shoulder lines), W-beam metal guardrails, start/finish gantry, and elevation-conforming low-poly mountain terrain.
- **Foxtron Bria Hero Vehicle & Paint Switch**:
  - Defaults to pearl white paint; press `C` anytime to toggle to deep forest green.
  - Responsive front-wheel steering, 4-wheel rotation, body roll/pitch suspension tilt, glowing brake/drift taillights, rear tire drift smoke particles, and pavement skid marks.
  - Includes a reserved `loadBriaGlbOverride(url)` hook for drop-in `.glb` / `.gltf` vehicle model replacement.
- **Arcade Touge Drift Physics**: Speed-sensitive steering, handbrake (`Space`) drift initiation with slip angle & counter-steering recovery, road surface normal snapping, and guardrail collision feedback.
- **Taiwanese Mountain Atmosphere & Props**: Orange convex hairpin mirrors, yellow/black chevron warning signs, Route 9 kilometer stone markers, guardrail reflectors, utility poles, `InstancedMesh` mountain conifers/bamboo/ferns, and `THREE.FogExp2` mountain mist.
- **HUD, Minimap & Procedural Audio**:
  - Live speedometer, gear indicator, RPM bar, drift score & combo multiplier, lap timer, checkpoint notifications, `localStorage` best lap persistence, and a 2D top-right track minimap.
  - Layered procedural sound effects: RPM-crossfaded engine loops, turbo blow-off, tire squeal and scrub, backfires, collisions, wind and valley echo (zero external audio files).
  - Three fully arranged BGM tracks (Eurobeat / Synthwave / Coastal Breeze) that react to speed and drifting.
- **Mobile Support**: Built-in virtual touch controls for steering, throttle, brake, and drift on touchscreens.

## Controls

| Key / Input | Action |
| --- | --- |
| `W` / `↑` | Throttle (Accelerate) |
| `S` / `↓` | Brake / Reverse |
| `A` `D` / `←` `→` | Steer Left / Right |
| `Space` | Handbrake Drift (triggered at speed > 43 km/h with sharp steering) |
| `C` | Toggle Foxtron Bria Paint (White ↔ Deep Green) |
| `R` | Reset car to start line and restart lap timer |

> On phones and tablets, virtual touch controls appear automatically at the bottom of the screen.

## Tech Stack & Architecture

- **Core**: Vanilla TypeScript + Three.js (no heavy physics frameworks)
- **Bundler**: Vite 6
- **Audio**: Web Audio API procedural synthesizer
- **Performance**: `InstancedMesh` batching for vegetation & skid marks, zero-GC vector reuse in `requestAnimationFrame`

```text
├── index.html                   # Fullscreen canvas, HUD overlay & mobile touch controls
├── src/
│   ├── main.ts                  # Main game loop, dawn lighting & mountain fog setup
│   ├── core/
│   │   ├── input.ts             # Keyboard & mobile touch input manager
│   │   ├── cameraRig.ts         # Chase camera with damping, dynamic FOV, drift tilt & shake
│   │   ├── audio.ts             # Audio engine (mix, sound effects, BGM)
│   │   ├── bgm.ts               # BGM player
│   │   ├── audio/               # Sample synthesis (Web Worker), engine & vehicle sounds
│   │   └── music/               # Song arrangements and playback
│   ├── track/
│   │   ├── trackData.ts         # Route 9 hairpin spline & spatial closest-point queries
│   │   ├── trackBuilder.ts      # Road surface, double yellow lines, guardrails & start gantry
│   │   └── terrain.ts           # Elevation-conforming low-poly mountain valley terrain
│   ├── vehicle/
│   │   ├── carPhysics.ts        # Arcade kinematics, drift slip angle & road normal snapping
│   │   ├── carModel.ts          # Procedural Foxtron Bria 3D rig (createFoxtronBriaRig)
│   │   └── carEffects.ts        # Wheel animation, paint switch, drift smoke/skids & GLB override
│   ├── environment/
│   │   ├── props.ts             # Taiwanese convex mirrors, chevron signs, km markers & poles
│   │   └── vegetation.ts        # InstancedMesh mountain trees, bamboo & ferns
│   └── ui/
│       └── hud.ts               # Speedometer, drift scoring, best lap & 2D minimap
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## Local Development & Build

Requirements: Node.js 18+

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Type-check and build production static assets (outputs to dist/)
npm run build

# Preview production build
npm run preview
```

## Loading a Custom `.glb` Car Model

Use the reserved `loadBriaGlbOverride(url, options?)` interface after placing your `.glb` file inside `public/models/`:

```ts
// Call from browser DevTools console or src/main.ts:
await window.loadBriaGlbOverride?.('./models/bria.glb', {
  targetLength: 4.25, // Automatically normalizes car length (meters)
  rotateY: 0,         // Optional Y-axis rotation (e.g. Math.PI) if model forward != -Z
});
```

## Deploying to GitHub Pages

`vite.config.ts` is already configured with `base: './'`, making it ready for static hosting on GitHub Pages:

1. Push this repository to GitHub (e.g. `main` branch).
2. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Add a `.github/workflows/deploy.yml` workflow that runs `npm ci && npm run build` and deploys the `dist/` directory.
