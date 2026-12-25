import * as THREE from 'three';
import { CoastalLightMode } from '../../track/routeConfig';
import { ROAD_HALF_WIDTH, TrackClearanceXZ, TrackData } from '../../track/trackData';
import { buildArcadeLife } from './arcadeLife';
import { buildOldStreetLandmarks, isReservedByLandmark } from './landmarks';
import { buildOverheadAndDetails } from './overheadAndDetails';
import { buildOldStreetPropsAndVehicles } from './propsAndVehicles';
import { buildShophouses, CANONICAL_LOT_DEPTH } from './shophouses';
import {
  BuildingLot,
  mulberry32,
  OldStreetHandle,
  ShophouseArchetype,
} from './types';

export type { OldStreetHandle } from './types';

const ARCHETYPES: ShophouseArchetype[] = [
  'baroque_brick',
  'terrazzo_townhouse',
  'vintage_tile_arcade',
  'plaster_ironshed',
];

const ARCHETYPE_HEIGHTS: Record<ShophouseArchetype, number> = {
  baroque_brick: 9.8,
  terrazzo_townhouse: 11.4,
  vintage_tile_arcade: 11.2,
  plaster_ironshed: 10.6,
};

// Authentic subtle per-house tint variations so adjacent buildings never look copy-pasted
const WALL_TINTS: Record<ShophouseArchetype, number[]> = {
  baroque_brick: [0xffffff, 0xf2dfd6, 0xead5c8, 0xf8eae2],
  terrazzo_townhouse: [0xffffff, 0xedeae2, 0xe4e7ea, 0xf4ece0],
  vintage_tile_arcade: [0xffffff, 0xd8eef0, 0xf2ead6, 0xe0e8ec],
  plaster_ironshed: [0xffffff, 0xf5ecd8, 0xeadfc8, 0xe8e5db],
};

// Corrugated metal awning & rooftop shed colors (classic Taiwanese sage green, galvanized grey, faded brick-red)
const ACCENT_METAL_TINTS = [
  0x5f7d69, // classic Taiwanese sage green corrugated iron (台式綠鐵皮)
  0x7e8a90, // weathered galvanized steel
  0x8e4a3d, // faded terracotta/maroon iron shed
  0x5a6d78, // muted slate blue-grey steel
  0x7a766c, // aged zinc-brown metal
];

/**
 * Plans all street-front building lots along the Old Street spline, guaranteeing:
 * - Sidewalk-aligned front arcade line (`z = 0` at `ROAD_HALF_WIDTH + 3.25m`)
 * - Curve clearance on both front & rear building corners (no road clipping!)
 * - Organic architectural variety (avoiding repetitive identical neighbors)
 */
function planBuildingLots(track: TrackData, buildingStepSamples: number): BuildingLot[] {
  const rand = mulberry32(202609);
  const { samples } = track;
  const n = samples.length;
  const lots: BuildingLot[] = [];

  const clearance: TrackClearanceXZ = {
    dist: 0,
    nearestY: 10,
    nearestCurv: 0,
    signedLateral: 0,
    nearestT: 0,
    coastalSector: 'boardwalk',
    oldStreetSector: 'main_street',
  };

  const lastArchBySide: Record<string, ShophouseArchetype | null> = {
    '-1': null,
    '1': null,
  };

  const frontOffset = ROAD_HALF_WIDTH + 3.25;

  for (let i = 10; i < n - 8; i += buildingStepSamples) {
    const s = samples[i];
    const sector = s.oldStreetSector;
    if (sector === 'country_lane') continue;

    const isPlaza = sector === 'temple_plaza';
    const streetYaw = Math.atan2(s.tangent.x, s.tangent.z);

    for (const side of [-1, 1] as const) {
      // Reserve clean space for Round 4 Hero Landmarks (Entrance Paifang, Flagship Bakery, Baroque Mansion, Temple Plaza)
      if (isReservedByLandmark(s.t, track.totalLength, side, true)) continue;

      // Intentional Taiwanese alley gaps (巷口) & broader open temple plaza frontage
      if (isPlaza && rand() < 0.28) continue;
      if (!isPlaza && rand() < 0.08) continue;

      const sx = 0.94 + rand() * 0.12;
      const sy = 0.94 + rand() * 0.11;
      const sz = 0.94 + rand() * 0.14;
      const actualDepth = CANONICAL_LOT_DEPTH * sz;

      // Check building center & rear edge against spline centerline to guard tight inner curves
      const centerPos = s.position
        .clone()
        .addScaledVector(s.right, side * (frontOffset + actualDepth * 0.5));
      track.distanceToCenterlineXZ(centerPos.x, centerPos.z, clearance);
      if (clearance.dist < ROAD_HALF_WIDTH + 6.4) continue;

      const rearPos = s.position
        .clone()
        .addScaledVector(s.right, side * (frontOffset + actualDepth));
      track.distanceToCenterlineXZ(rearPos.x, rearPos.z, clearance);
      if (clearance.dist < ROAD_HALF_WIDTH + 7.2) continue;

      // Pick archetype with rich Taiwanese old-street rhythm (more Baroque brick near temple_plaza!)
      let archetype: ShophouseArchetype;
      const prevArch = lastArchBySide[String(side)];
      for (let attempt = 0; attempt < 4; attempt++) {
        if (isPlaza && rand() < 0.45) {
          archetype = 'baroque_brick';
        } else {
          archetype = ARCHETYPES[Math.floor(rand() * ARCHETYPES.length)];
        }
        if (archetype !== prevArch || attempt === 3) {
          lastArchBySide[String(side)] = archetype;
          break;
        }
      }
      archetype = lastArchBySide[String(side)]!;

      const wallPos = s.position
        .clone()
        .addScaledVector(s.right, side * frontOffset);
      wallPos.y = s.position.y + 0.16;

      const faceYaw = streetYaw + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      const wallPalette = WALL_TINTS[archetype];
      const wallTint = new THREE.Color(wallPalette[Math.floor(rand() * wallPalette.length)]);
      const accentTint = new THREE.Color(
        ACCENT_METAL_TINTS[Math.floor(rand() * ACCENT_METAL_TINTS.length)]
      );

      lots.push({
        archetype,
        wallPos,
        tangent: s.tangent.clone(),
        right: s.right.clone(),
        side,
        faceYaw,
        streetYaw,
        sx,
        sy,
        sz,
        approxHeight: ARCHETYPE_HEIGHTS[archetype] * sy,
        isShopOpen: rand() < 0.64,
        wallTint,
        accentTint,
        isPlaza,
      });
    }
  }

  return lots;
}

export function buildOldStreetEnvironment(
  track: TrackData,
  initialLightMode: CoastalLightMode
): OldStreetHandle {
  const group = new THREE.Group();
  group.name = 'OldStreetEnvironment';

  const stepDist = track.totalLength / track.samples.length;
  const buildingStepSamples = Math.max(4, Math.round(10.4 / stepDist));

  // 1. Plan building lots along the Old Street spline
  const lots = planBuildingLots(track, buildingStepSamples);

  // 2. Round 1: Sculpted 3D Taiwanese Shophouse Prototypes
  const shophouses = buildShophouses(lots);
  group.add(shophouses.group);

  // 3. Round 2: Ground-Floor Arcade & Storefront Life (橫招、吊掛燈箱、紅白帆布攤車、騎樓桌椅與盆栽)
  const arcadeLife = buildArcadeLife(lots);
  group.add(arcadeLife.group);

  // 4. Round 3: Overhead Signage Trusses, AC Brackets, Catenary Wires, Sculpted Lanterns & Cast-Iron Streetlamps
  const overheadAndDetails = buildOverheadAndDetails(track, lots, buildingStepSamples);
  group.add(overheadAndDetails.group);

  // 5. Round 4: Core Landmarks (老街入口大牌樓、新美珍旗艦老店、和順巴洛克洋樓、客庄慈天宮廟埕建築群)
  const landmarks = buildOldStreetLandmarks(track);
  group.add(landmarks.group);

  // 6. Roadside Vehicles, Transformers & Rural Farmhouses
  const propsAndVehicles = buildOldStreetPropsAndVehicles(track, buildingStepSamples);
  group.add(propsAndVehicles.group);

  function setLightMode(mode: CoastalLightMode): void {
    const isDusk = mode === 'sunset';
    shophouses.setLightMode(isDusk);
    arcadeLife.setLightMode(isDusk);
    overheadAndDetails.setLightMode(isDusk);
    landmarks.setLightMode(isDusk);
  }

  setLightMode(initialLightMode);
  return { group, setLightMode };
}
