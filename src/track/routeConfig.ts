import { VehicleType } from '../vehicle/carPhysics';

export type RouteId = 'tai9' | 'coastal' | 'oldstreet';
export type CoastalLightMode = 'sunny' | 'sunset';
export type AtmospherePresetKey =
  | 'tai9'
  | 'coastal_sunny'
  | 'coastal_sunset'
  | 'oldstreet_sunny'
  | 'oldstreet_sunset';

export interface AtmospherePreset {
  skyStops: [number, string][];
  fogColor: number;
  fogDensity: number;
  ambientColor: number;
  ambientIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunOffset: [number, number, number];
  exposure: number;
  showSunDisc: boolean;
  sunDiscColor: number;
  sunGlowColor: number;
}

export interface RouteConfig {
  id: RouteId;
  shortLabel: string;
  badgeText: string;
  badgeColor: string;
  routeName: string;
  routeSub: string;
  minimapCaption: string;
  bestLapStorageKey: string;
  defaultVehicle: VehicleType;
  bannerTitle: string;
}

export const ROUTE_CONFIGS: Record<RouteId, RouteConfig> = {
  tai9: {
    id: 'tai9',
    shortLabel: '北宜台9',
    badgeText: '台9',
    badgeColor: '#1956b3',
    routeName: '北宜公路・九彎十八拐',
    routeSub: 'Tai-9 Drift: Bei-Yi Mountain Pass',
    minimapCaption: 'ROUTE 9 HAIRPINS',
    bestLapStorageKey: 'tai9_drift_best_lap_ms',
    defaultVehicle: 'bria',
    bannerTitle: '台9線  TAI-9 START',
  },
  coastal: {
    id: 'coastal',
    shortLabel: '陽光海岸',
    badgeText: '台2',
    badgeColor: '#0b84a5',
    routeName: '台2線・陽光海岸單車道',
    routeSub: 'Tai-2 Coastal Sunshine Pass',
    minimapCaption: 'COASTAL SUNSHINE',
    bestLapStorageKey: 'tai2_coastal_best_lap_ms',
    defaultVehicle: 'bike',
    bannerTitle: '台2線  SUNSHINE COAST',
  },
  oldstreet: {
    id: 'oldstreet',
    shortLabel: '懷舊老街',
    badgeText: '老街',
    badgeColor: '#b84a39',
    routeName: '懷舊老街・客庄古巷',
    routeSub: 'Nostalgic Taiwan Old Street Loop',
    minimapCaption: 'OLD STREET LOOP',
    bestLapStorageKey: 'oldstreet_best_lap_ms',
    defaultVehicle: 'scooter',
    bannerTitle: '懷舊老街  OLD STREET',
  },
};

export const ROUTE_ORDER: RouteId[] = ['tai9', 'coastal', 'oldstreet'];

export const COASTAL_LIGHT_LABELS: Record<CoastalLightMode, string> = {
  sunny: '晴空藍天',
  sunset: '金色夕陽',
};

export const OLDSTREET_LIGHT_LABELS: Record<CoastalLightMode, string> = {
  sunny: '午後晴天',
  sunset: '黃昏點燈',
};

export function getAtmospherePresetKey(
  routeId: RouteId,
  lightMode: CoastalLightMode
): AtmospherePresetKey {
  if (routeId === 'tai9') return 'tai9';
  if (routeId === 'coastal') {
    return lightMode === 'sunset' ? 'coastal_sunset' : 'coastal_sunny';
  }
  return lightMode === 'sunset' ? 'oldstreet_sunset' : 'oldstreet_sunny';
}

export const ATMOSPHERE_PRESETS: Record<AtmospherePresetKey, AtmospherePreset> = {
  tai9: {
    skyStops: [
      [0.0, '#2c76b8'],
      [0.32, '#6ca9d9'],
      [0.54, '#bdd0dd'],
      [0.65, '#9ab0bf'],
      [1.0, '#7c92a1'],
    ],
    fogColor: 0x9ab0bf,
    fogDensity: 0.0052,
    ambientColor: 0xc4d4dc,
    ambientIntensity: 0.42,
    hemiSkyColor: 0xdaf0ff,
    hemiGroundColor: 0x2a4524,
    hemiIntensity: 0.85,
    sunColor: 0xfff0d6,
    sunIntensity: 1.75,
    sunOffset: [48, 72, 36],
    exposure: 1.08,
    showSunDisc: false,
    sunDiscColor: 0xfff5d6,
    sunGlowColor: 0xffe4a0,
  },
  coastal_sunny: {
    skyStops: [
      [0.0, '#1368c4'],
      [0.24, '#3a9ae8'],
      [0.46, '#87cbf7'],
      [0.54, '#d8f0ff'],
      [0.64, '#a6d6f0'],
      [1.0, '#5a9ec4'],
    ],
    fogColor: 0xbde2f7,
    fogDensity: 0.00115,
    ambientColor: 0xd8eefc,
    ambientIntensity: 0.52,
    hemiSkyColor: 0xe6f6ff,
    hemiGroundColor: 0x2c6e8a,
    hemiIntensity: 1.05,
    sunColor: 0xfff6df,
    sunIntensity: 2.05,
    sunOffset: [95, 78, -65],
    exposure: 1.14,
    showSunDisc: true,
    sunDiscColor: 0xfffbe6,
    sunGlowColor: 0xffeeb8,
  },
  coastal_sunset: {
    skyStops: [
      [0.0, '#294978'],
      [0.24, '#5e7da6'],
      [0.44, '#d49d72'],
      [0.52, '#ffcf86'],
      [0.60, '#f5b26b'],
      [0.72, '#c88d68'],
      [1.0, '#735a58'],
    ],
    fogColor: 0xe3b488,
    fogDensity: 0.00145,
    ambientColor: 0xffd7b0,
    ambientIntensity: 0.48,
    hemiSkyColor: 0xffddb5,
    hemiGroundColor: 0x3b4d5c,
    hemiIntensity: 0.92,
    sunColor: 0xffb866,
    sunIntensity: 2.2,
    sunOffset: [125, 24, -75],
    exposure: 1.12,
    showSunDisc: true,
    sunDiscColor: 0xfff0c2,
    sunGlowColor: 0xff9f45,
  },
  oldstreet_sunny: {
    skyStops: [
      [0.0, '#2a77c4'],
      [0.28, '#66aee8'],
      [0.52, '#cde6f7'],
      [0.64, '#e2ebf0'],
      [1.0, '#aebcc4'],
    ],
    fogColor: 0xd6e6f0,
    fogDensity: 0.00145,
    ambientColor: 0xe6e4dc,
    ambientIntensity: 0.56,
    hemiSkyColor: 0xe8f4ff,
    hemiGroundColor: 0x6f5a4a,
    hemiIntensity: 1.0,
    sunColor: 0xfff5e0,
    sunIntensity: 1.95,
    sunOffset: [75, 88, 52],
    exposure: 1.12,
    showSunDisc: true,
    sunDiscColor: 0xfffbe8,
    sunGlowColor: 0xffecc2,
  },
  oldstreet_sunset: {
    skyStops: [
      [0.0, '#24355e'],
      [0.24, '#4e608a'],
      [0.46, '#c27768'],
      [0.56, '#f6ae6f'],
      [0.70, '#a66e60'],
      [1.0, '#4a3d4e'],
    ],
    fogColor: 0x7c6572,
    fogDensity: 0.00175,
    ambientColor: 0xd6bfc4,
    ambientIntensity: 0.82,
    hemiSkyColor: 0xf2c2a2,
    hemiGroundColor: 0x7d5d4a,
    hemiIntensity: 1.18,
    sunColor: 0xffba78,
    sunIntensity: 1.62,
    sunOffset: [108, 42, -62],
    exposure: 1.22,
    showSunDisc: true,
    sunDiscColor: 0xffe8bd,
    sunGlowColor: 0xff9a52,
  },
};
