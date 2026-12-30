# TAI-9 DRIFT: Bei-Yi Mountain Pass (3D Taiwan Touge Driving Game)

> Language: **English** | [繁體中文](README.md)

A lightweight, pure WebGL 3D Taiwan driving & touge drifting game built with **Vite + TypeScript + Three.js** (zero heavy frameworks, targeting 60 FPS on desktop and mobile). Tear through **three iconic Taiwanese routes**—**Route 9 Bei-Yi Mountain Pass (九彎十八拐)**, **Route 2 Northeast Sunshine Coast**, and a **Nostalgic Hakka Old Street Loop**—across **4 fully modelled 3D vehicles**, paired with an AAA motorsport UI/UX, live 3D showroom, curved telemetry HUD, and zero-asset procedural audio & dynamic BGM.

| Route 9: Bei-Yi Hairpins (北宜公路) | Route 2: Sunshine Coast (陽光海岸) | Nostalgic Old Street Loop (懷舊老街) |
| :---: | :---: | :---: |
| ![Route 9 Bei-Yi Mountain Pass](public/ui/tai9.jpg) | ![Route 2 Sunshine Coast](public/ui/coastal.jpg) | ![Nostalgic Old Street Loop](public/ui/oldstreet.jpg) |
| **4.3 KM** · Misty mountain hairpins | **4.1 KM** · Pacific surf & Sunny / Sunset | **3.6 KM** · Red-brick arcades & dusk lanterns |

---

## Key Features

### 1. Three Iconic Taiwanese Routes & Dynamic Atmosphere
- **Route 9 — Bei-Yi Mountain Pass (`4.3 KM`)**: Extruded 12m-wide `CatmullRomCurve3` mountain road with dynamic corner banking, double yellow centerlines, W-beam guardrails, Taiwanese orange convex hairpin mirrors, yellow/black chevron curve signs, Route 9 km stone markers, `InstancedMesh` mountain conifers/bamboo/ferns, and `THREE.FogExp2` mountain mist.
- **Route 2 — Coastal Sunshine Pass (`4.1 KM`)**: Dramatic oceanfront cliffs, seaside wooden boardwalk, real-time animated Pacific ocean shader & rolling surf ambience, with live lighting toggle (`L`) between **Sunny Sky ↔ Golden Sunset**.
- **Nostalgic Old Street Loop (`3.6 KM`)**: Procedurally crafted Taiwanese red-brick baroque shophouse arcades, temple plaza, retro street props, and glowing overhead lanterns, with live lighting toggle (`L`) between **Afternoon Sun ↔ Dusk Lanterns**.
- **Procedural Sky Dome**: Dynamic cloud & sun-scattering sky (`sky.ts`) synchronized with per-route lighting, fog presets, and ACES Filmic tone mapping.

### 2. Four Fully Modelled 3D Vehicles & Custom Liveries
Press `V` (or open the Garage Deck) to swap vehicles on the fly, and press `C` to switch between 2 liveries per vehicle:

| Vehicle | Class | Top Speed | Liveries (`C` Key) | Highlights |
| --- | --- | --- | --- | --- |
| **Foxtron Bria** | EV Sport Hatch | `126 km/h` | Sage Mint / Aurora White | Parametric lofted 3D body panels, light-bar taillights, drop-in `.glb` override hook |
| **MG HS** | PHEV Turbo SUV | `133 km/h` | Gunmetal Grey / Pearl White | Fully lofted 3D SUV bodywork, split 3D LED taillights & dual chrome exhausts |
| **GIANT Road Bike** | Aero Carbon Road | `88 km/h` | Glacier Blue-Grey Metallic / Matte Carbon with Tan-Wall Tyres | Sculpted animated cyclist with corner leaning & **7 selectable riding poses (`P`)** (Auto / Seated / Standing / Tuck / Forearm / Supertuck / Superman) |
| **YAMAHA Scooter** | Touge Sport | `112 km/h` | Silver Grey / Pearl White | Taiwanese sport touge scooter with an animated food-delivery rider leaning & dedicated audio profile |

### 3. AAA Motorsport Desktop & Mobile UI/UX
- **Live 3D Showroom Launch Screen**: Opens with a smooth 3/4 orbital showroom camera around your actual 3D vehicle on the live road, featuring illustrated route preview cards with Best Lap readouts, vehicle performance spec bars, and instant paint swatches. Clicking `START RUN` (or pressing `Enter`) swoops seamlessly into chase cam.
- **Garage & Race Control Command Deck (`ESC`)**: Pauses physics & lap timer while orbiting your vehicle, offering 4 clean tabs (**Route**, **Garage**, **Cam & BGM**, **Controls**) with full WAI-ARIA `inert` / `aria-hidden` focus isolation, `Tab` focus trapping, and automatic focus restoration.
- **Motorsport Telemetry HUD & Screen-Space FX**:
  - **240° Curved SVG Tachometer**: 8-LED shift light bar with redline flash, animated shift-pop gear indicator, live **2D G-Force meter**, throttle/brake pressure bars, and vehicle-specific live telemetry (slip angle or bike pose & lean angle).
  - **Rally / Touge Corner Callouts**: Lookahead spline curvature scanner (25–125m) triggers authentic yellow/black chevron corner warnings (Medium / Sharp / flashing Hairpin) with live distance countdown (`65m` → `APEX!`).
  - **High-DPI Dual-Mode Radar Minimap**: `devicePixelRatio`-aware (capped at `2×`) with `ResizeObserver` support; click/tap the minimap to toggle between **Heading-Up Rotating Radar (`RADAR`)** and **Full Course Overview (`MAP`)**.
  - **Timing, Split Delta & Drift Combos**: Checkpoint progress track with live altitude (`ALT`) and slope (`SLOPE`), sector split deltas vs. best lap, `S / A / B` lap summary banner, per-route `localStorage` best lap records, high-speed radial speedlines, drift edge glow, and impact flashes.
- **Pro Mobile Touch Controls (Portrait & Landscape Responsive)**:
  - **Dual Selectable Steering Modes**: **Slide-Across Directional Pad** (continuous thumb slide left↔right with live steering gauge) or **Virtual Analog Steering Wheel** (proportional drag steering).
  - Sculpted `GAS` / `BRK` pedals + dedicated `DRIFT` trigger, optional **Auto-Gas** for effortless one-hand cruising, and **Haptic Vibration** feedback.
  - Preserves accessible browser pinch-zoom (no `user-scalable=no` lock) while scoping `touch-action: none` strictly to the WebGL canvas and touch control clusters.

### 4. Four Camera Perspectives & Zero-Asset Procedural Audio
- **4 Camera Views (`K` Key)**: Dynamic Chase / Close Action / Wide Scenic / Hood View, with speed-reactive FOV, drift horizon roll, and collision shake.
- **Layered Procedural Vehicle & UI Audio (Web Worker + Web Audio API)**: RPM-crossfaded engine loops, turbo blow-off, tire squeal & scrub, exhaust backfires, impacts, wind, coastal surf, valley reverb, plus synthesized UI micro-interaction chimes (zero external audio files).
- **3 Adaptive BGM Tracks (`M` Key)**: `Eurobeat` (154 BPM), `Synthwave` (118 BPM), `Coastal` (124 BPM), or `OFF`—dynamically opening the mix filter with driving speed and drift state.

---

## Controls

| Key / Action | Function |
| --- | --- |
| `W` / `↑` | Throttle (Accelerate) |
| `S` / `↓` | Brake / Reverse |
| `A` `D` / `←` `→` | Steer Left / Right |
| `Space` | Handbrake Drift (initiate drift & combo multiplier at speed) |
| `Enter` | Quick launch from the 3D Showroom screen |
| `ESC` | Open / close Garage & Race Control Command Deck (pauses timer) |
| `T` | Cycle Route (Route 9 ↔ Coastal Route 2 ↔ Old Street) |
| `V` | Cycle Vehicle (Foxtron Bria ↔ MG HS ↔ GIANT Road Bike ↔ YAMAHA Scooter) |
| `C` | Toggle active vehicle paint / team livery |
| `O` | Cycle rider outfit colour (6 each for the cyclist and the courier; remembered between visits) |
| `K` | Cycle Camera View (Chase / Close / Wide / Hood) |
| `L` | Toggle Time-of-Day Lighting (Coastal & Old Street routes) |
| `P` | Cycle GIANT Road Bike riding pose (7 poses) |
| `M` | Cycle BGM Radio track (Eurobeat / Synthwave / Coastal / OFF) |
| `R` | Reset vehicle to start line and restart lap timer |
| Click / Tap Minimap | Toggle Rotating `RADAR` ↔ Full Course `MAP` view |

> On touchscreens, compact HUD and sculpted mobile controls appear automatically. Switch between Slide-Across Pad and Virtual Steering Wheel or enable Auto-Gas inside **Garage → Controls**.

---

## Tech Stack & Project Structure

- **Core**: Vanilla TypeScript + Three.js (zero heavy physics or UI frameworks)
- **Bundler**: Vite 6 + TypeScript 5.7
- **Audio**: Web Audio API + Web Worker procedural sample synthesis (no shipped audio files)
- **Performance**: `InstancedMesh` batching for vegetation, street props & skid marks; zero-GC vector reuse in `requestAnimationFrame`; DPR-capped high-DPI canvases

```text
├── index.html                   # 3D showroom, garage deck, telemetry HUD & touch controls
├── public/
│   └── ui/                      # Illustrated route cards (tai9 / coastal / oldstreet)
├── src/
│   ├── main.ts                  # Main loop, dynamic route switching, lighting & UI state
│   ├── core/
│   │   ├── input.ts             # Keyboard, slide-pad, analog wheel, auto-gas & haptics
│   │   ├── cameraRig.ts         # 3D showroom orbit camera & 4 selectable driving views
│   │   ├── audio.ts             # Master audio engine (mix, SFX, surf ambience, BGM)
│   │   ├── bgm.ts               # Speed- & drift-reactive BGM player
│   │   ├── audio/               # Web Worker sample renderer, DSP, reverb & vehicle voices
│   │   └── music/               # Full song arrangements & sequencer deck
│   ├── track/
│   │   ├── routeConfig.ts       # Route metadata & atmosphere/lighting presets
│   │   ├── trackData.ts         # Splines, curvature, spatial hash clearance & checkpoints
│   │   ├── trackBuilder.ts      # Road meshes, markings, guardrails & start gantry
│   │   └── terrain.ts           # Elevation-conforming low-poly terrain & road cutting
│   ├── vehicle/
│   │   ├── carPhysics.ts        # 4-vehicle arcade physics, drift slip & leaning kinematics
│   │   ├── carEffects.ts        # Unified 4-vehicle rig controller, paint, smoke/skids & GLB hook
│   │   ├── carModel.ts / bria/  # Foxtron Bria lofted 3D vehicle model
│   │   ├── mgHsModel.ts / mghs/ # MG HS lofted 3D SUV model
│   │   ├── loft/                # Parametric surface lofting & vehicle detail utilities
│   │   ├── bikeModel.ts         # GIANT aero road bike & 7-pose animated cyclist
│   │   └── scooterModel.ts      # YAMAHA scooter assembly & animation (parts in scooter/)
│   ├── environment/
│   │   ├── sky.ts               # Procedural cloud & sun-scattering sky dome
│   │   ├── ocean.ts             # Animated Pacific ocean shader & coastal scenery
│   │   ├── oldStreet/           # Shophouse arcades, temple plaza, lanterns & street life
│   │   ├── props.ts             # Taiwanese convex mirrors, chevron signs, km markers & poles
│   │   └── vegetation.ts        # InstancedMesh mountain trees, bamboo & ferns
│   └── ui/
│       ├── styles.css           # Carbon-glass motorsport design system & responsive layouts
│       ├── catalog.ts           # Route visuals, vehicle spec bars, swatches & radio metadata
│       ├── hud.ts               # Curved SVG tachometer, corner callouts, HiDPI radar & FX
│       ├── menuController.ts    # Showroom, garage deck & WAI-ARIA inert focus management
│       └── uiSounds.ts          # Procedural Web Audio UI & race event sound effects
├── .github/workflows/deploy.yml # Automated GitHub Pages CI/CD workflow
├── vite.config.ts
├── tsconfig.json
└── package.json
```

---

## Local Development & Build

Requirements: Node.js 18+ (CI uses Node.js 22)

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

Automated deployment is already configured in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) with `base: './'` in `vite.config.ts`:

1. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
2. Every push to `main` (or manual workflow dispatch) automatically runs `npm ci && npm run build` and deploys `dist/` to GitHub Pages.
