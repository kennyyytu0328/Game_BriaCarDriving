import { BgmTrackId } from '../core/bgm';
import { RouteId } from '../track/routeConfig';
import { VehicleType } from '../vehicle/carPhysics';

export interface RouteMeta {
  id: RouteId;
  image: string;
  lengthLabel: string;
  difficulty: string;
  difficultyLevel: 1 | 2 | 3;
  tag: string;
  description: string;
  accent: string;
  accent2: string;
  accentRgb: string;
  supportsLight: boolean;
}

export interface PaintSwatch {
  isAlt: boolean;
  name: string;
  hex: string;
  accentHex?: string;
}

export interface VehicleMeta {
  id: VehicleType;
  name: string;
  brand: string;
  category: string;
  topSpeedKmh: number;
  stats: {
    speed: number; // 0..100
    handling: number; // 0..100
    drift: number; // 0..100
  };
  paints: [PaintSwatch, PaintSwatch];
  iconSvg: string;
}

export interface BgmMeta {
  id: BgmTrackId;
  title: string;
  subtitle: string;
  bpm: string;
}

export const ROUTE_META: Record<RouteId, RouteMeta> = {
  tai9: {
    id: 'tai9',
    image: './ui/tai9.jpg',
    lengthLabel: '4.3 KM',
    difficulty: 'HARD・髮夾連彎',
    difficultyLevel: 3,
    tag: 'MOUNTAIN TOUGE',
    description: '經典北宜九彎十八拐，霧嵐山稜與連續髮夾彎的極致甩尾考驗。',
    accent: '#ff9f1c',
    accent2: '#00e5ff',
    accentRgb: '255, 159, 28',
    supportsLight: false,
  },
  coastal: {
    id: 'coastal',
    image: './ui/coastal.jpg',
    lengthLabel: '4.1 KM',
    difficulty: 'MEDIUM・海風高速',
    difficultyLevel: 2,
    tag: 'PACIFIC COAST',
    description: '台2線東北角蔚藍太平洋海岸，懸崖木棧道與海浪相伴的暢快奔馳。',
    accent: '#00d2ff',
    accent2: '#ffd166',
    accentRgb: '0, 210, 255',
    supportsLight: true,
  },
  oldstreet: {
    id: 'oldstreet',
    image: './ui/oldstreet.jpg',
    lengthLabel: '3.6 KM',
    difficulty: 'TECH・古巷穿行',
    difficultyLevel: 2,
    tag: 'HERITAGE LOOP',
    description: '紅磚亭仔腳與大紅燈籠高掛的懷舊客庄老街，感受台味慢活與彎道節奏。',
    accent: '#ff5e3a',
    accent2: '#ffc857',
    accentRgb: '255, 94, 58',
    supportsLight: true,
  },
};

export const VEHICLE_ORDER: VehicleType[] = ['bria', 'mghs', 'bike', 'scooter'];

export const VEHICLE_META: Record<VehicleType, VehicleMeta> = {
  bria: {
    id: 'bria',
    name: 'Foxtron Bria',
    brand: 'FOXTRON',
    category: 'EV SPORT HATCH',
    topSpeedKmh: 126,
    stats: { speed: 88, handling: 92, drift: 94 },
    paints: [
      { isAlt: false, name: '鼠尾草薄荷綠', hex: '#a7c4b5' },
      { isAlt: true, name: '極光白', hex: '#f2f4f7' },
    ],
    iconSvg: `<svg viewBox="0 0 64 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 20h48l-2-6-9-2-8-6H21l-8 6-5 2z"/><circle cx="17" cy="21" r="4"/><circle cx="47" cy="21" r="4"/><path d="M23 12h16"/></svg>`,
  },
  mghs: {
    id: 'mghs',
    name: 'MG HS',
    brand: 'MG MOTOR',
    category: 'PHEV TURBO SUV',
    topSpeedKmh: 133,
    stats: { speed: 96, handling: 82, drift: 86 },
    paints: [
      { isAlt: false, name: '電幻鐵灰', hex: '#565a62' },
      { isAlt: true, name: '珍珠白', hex: '#f0f2f5' },
    ],
    iconSvg: `<svg viewBox="0 0 64 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20h52l-2-8-6-1-7-7H18l-6 7-6 2z"/><circle cx="17" cy="21" r="4.5"/><circle cx="48" cy="21" r="4.5"/><path d="M20 11h22"/></svg>`,
  },
  bike: {
    id: 'bike',
    name: 'GIANT TCR',
    brand: 'GIANT TCR ADVANCED',
    category: 'CARBON ROAD DISC',
    topSpeedKmh: 88,
    stats: { speed: 68, handling: 98, drift: 62 },
    paints: [
      { isAlt: false, name: '冰川藍灰金屬', hex: '#526478', accentHex: '#dce7f2' },
      { isAlt: true, name: '消光碳纖膚邊', hex: '#24282e', accentHex: '#a68963' },
    ],
    iconSvg: `<svg viewBox="0 0 64 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="19" r="6.5"/><circle cx="48" cy="19" r="6.5"/><path d="M16 19l11-11h13l8 11M27 8l5 11H16M40 8l3-3h5"/></svg>`,
  },
  scooter: {
    id: 'scooter',
    name: 'YAMAHA 機車',
    brand: 'YAMAHA 155',
    category: 'TOUGE SPORT SCOOTER',
    topSpeedKmh: 112,
    stats: { speed: 80, handling: 95, drift: 88 },
    paints: [
      { isAlt: false, name: '消光黑灰', hex: '#262b33', accentHex: '#ff6b35' },
      { isAlt: true, name: '珍珠白', hex: '#edf1f5', accentHex: '#00b4d8' },
    ],
    iconSvg: `<svg viewBox="0 0 64 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="20" r="5"/><circle cx="48" cy="20" r="5"/><path d="M16 20h15l8-9h8l-4-6h-5M21 15l-4-4h13l3 4"/></svg>`,
  },
};

export const BGM_META: BgmMeta[] = [
  { id: 'eurobeat', title: 'EUROBEAT', subtitle: '北宜山道熱血節拍', bpm: '154 BPM' },
  { id: 'synthwave', title: 'SYNTHWAVE', subtitle: '霓虹復古夜巡合成', bpm: '118 BPM' },
  { id: 'coastal', title: 'COASTAL', subtitle: '太平洋海風輕快旋律', bpm: '124 BPM' },
  { id: 'off', title: 'RADIO OFF', subtitle: '純享引擎與環境原音', bpm: 'MUTE' },
];
