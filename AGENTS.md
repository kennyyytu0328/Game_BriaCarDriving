# AGENTS.md

## Project Vision & Scope
- **Project Name:** Tai-9 Drift: Bei-Yi Mountain Pass (北宜九彎十八拐 3D 跑山遊戲)
- **Goal:** Build a playable 3D browser touge driving game prototype on Taiwan's scenic Route 9 (北宜公路) / Route 7 (北橫公路) within 7 days.
- **Environment:** Antigravity / Gemini Neon development workflow.
- **Tech Stack:** Vite + TypeScript + Three.js (Vanilla WebGL, zero heavy dependencies).
- **Core Experience:** Third-person arcade car handling, drifting mechanics, authentic winding mountain hairpins, iconic Taiwanese roadside assets (orange convex mirrors, yellow chevron signs, road markers, mountain mist).

---

## Agent Instructions & Persona
You are a senior WebGL / Three.js game engineer, specialized in lightweight browser physics, procedural geometry, and game loops.
- **Strict Architecture:** Vanilla TypeScript + Three.js. Do NOT introduce React, Cannon.js, or heavy frameworks unless explicitly asked.
- **Performance First:** Target 60 FPS on standard laptops/mobile. Use `InstancedMesh` for trees, low-poly geometry, single render pass.
- **Code Style:** Modularity, strongly typed interfaces, vector reuse (`Vector3.addScaledVector`, avoiding garbage collection spikes in `requestAnimationFrame`).
- **Development Philosophy:** Iterative progression from track spline -> car physics -> camera -> environmental details -> sound & UI.

---

## Directory Structure

```text
pass-hunter-3d/
├── index.html             # Fullscreen canvas and minimal HUD overlay
├── src/
│   ├── main.ts            # Entry point, Game Loop, Scene initialization
│   ├── core/
│   │   ├── input.ts       # Keyboard (WASD/Arrows/Space) & Mobile touch controls
│   │   ├── cameraRig.ts   # Chase camera with damping, drift shake, dynamic FOV
│   │   └── audio.ts       # Web Audio API procedural engine synthesizer & tire skid sounds
│   ├── track/
│   │   ├── trackData.ts   # Route 9 hairpin spline points (GPS/procedural coordinates)
│   │   ├── trackBuilder.ts# Extrudes CatmullRomCurve3 into road, banking, guardrails, line markings
│   │   └── terrain.ts     # Heightfield / low-poly mountain terrain & road cutting
│   ├── vehicle/
│   │   ├── carPhysics.ts  # Arcade driving physics: steering, traction, drift, slip angle, terrain snap
│   │   └── carModel.ts    # Procedural or GLTF vehicle mesh with steering wheels, brake lights
│   ├── environment/
│   │   ├── props.ts       # Taiwanese orange mirrors, yellow arrows, mileage markers, utility poles
│   │   └── vegetation.ts  # InstancedMesh Taiwanese mountain trees, bamboo, mist / FogExp2
│   └── ui/
│       └── hud.ts         # Speedometer, drift multiplier, lap timer, 2D mini-map canvas
├── package.json
├── tsconfig.json
└── AGENTS.md
```

---

## Development Milestones (7-Day Sprint Blueprint)

### Day 1: Track Geometry & Spline Generation (`src/track/`)
- Define `CatmullRomCurve3` for Route 9 (九彎十八拐) winding mountain curves in `trackData.ts`.
- `trackBuilder.ts`: Procedurally generate road mesh with varying banking, double yellow lines, white shoulders, and metal guardrails.
- Generate rough terrain mesh conforming to the track elevation profile.

### Day 2: Arcade Car Physics (`src/vehicle/carPhysics.ts`)
- Implement 2.5D/3D arcade vehicle kinematics: velocity, acceleration, braking, friction, turning radius as a function of speed.
- Realistic drift mechanism: Triggered via Space (Handbrake) + hard steering; creates drift slip angle, counter-steering recovery, and tire friction attenuation.
- Normal snapping to the road spline / terrain slopes.

### Day 3: Vehicle Model & Camera Rig (`src/vehicle/carModel.ts`, `src/core/cameraRig.ts`)
- Build low-poly car mesh (or load GLTF/GLB model provided by user). Add steering front wheels, glowing brake lights, tire exhaust / skid smoke particles.
- Responsive chase camera: Smooth lerp, camera lag/damping, dynamic FOV broadening with speed, slight tilt on drift, and collision shake.

### Day 4: Roadside Assets & Mountain Atmosphere (`src/environment/`)
- Implement `InstancedMesh` for lush mountain trees, ferns, and bamboo.
- Scatter Taiwanese mountain road props: Orange convex mirrors (反光鏡), yellow/black chevron warning signs (彎道警告牌), kilometer stone markers (台9線里程碑), guardrail reflectors.
- Set up `THREE.FogExp2` for authentic Bei-Yi mountain fog.

### Day 5: Game Loop, Scoring & HUD (`src/ui/hud.ts`, `src/main.ts`)
- Timer (lap / checkpoint), Current speed (km/h), Gear indicator, Drift point counter & multiplier.
- 2D Canvas top-right mini-map plotting the spline and player dot.
- Start line / Finish line checkpoint triggers.

### Day 6: Audio Synthesizer & Visual Juice (`src/core/audio.ts`)
- Procedural Web Audio API synth: Engine rev pitch modulation tied to RPM/speed, frequency filtering for drift tire screech, exhaust backfires.
- Drift tire marks left on pavement, particle effects, speedometer shake.

### Day 7: Polish, Mobile Controls & Build
- Touchscreen virtual steering/pedals for mobile.
- Best Lap record save to `localStorage`.
- Vite build and deployment configuration (`vite build`).

---

## Technical Specifications & Constants
- **Coordinate System:** Three.js standard Y-up. Forward = `-Z` in car local space.
- **Track Scale:** 1 unit = 1 meter. Typical road width = `8.5m`.
- **Physics Constants:**
  - Max Speed: ~`35 m/s` (~126 km/h)
  - Acceleration: ~`5.5 m/s²`
  - Brake Force: ~`12.0 m/s²`
  - Handbrake Drift Threshold: Speed > `12 m/s`, turn angle > `0.25 rad`.
- **Visuals:**
  - `DirectionalLight` (Dawn/Misty sun, shadow maps enabled on car/road).
  - `AmbientLight`: Low intensity + `HemisphereLight` sky light.
  - Fog: `THREE.FogExp2(0x8a9ba8, 0.008)` to simulate mountain pass mist.


