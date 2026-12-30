import type { VehicleType } from './carPhysics';

/** Vehicles whose rider can change clothes. */
export type RiderVehicle = Extract<VehicleType, 'bike' | 'scooter'>;

export interface CyclistKit {
  fabric: string;
  /** Scrollwork, piping and zip. */
  accent: string;
  /** Upper sleeve band and lower sleeve cuff. */
  band: string;
  cuff: string;
}

interface Outfit {
  id: string;
  name: string;
  /** Swatch colours shown in the menus. */
  hex: string;
  accentHex: string;
}

export interface CyclistOutfit extends Outfit {
  kit: CyclistKit;
}

export interface CourierOutfit extends Outfit {
  /** Jacket and box colour; null keeps the colours painted on the model. */
  tint: number | null;
}

const cyclistOutfit = (id: string, name: string, kit: CyclistKit): CyclistOutfit => ({
  id,
  name,
  hex: kit.fabric,
  accentHex: kit.accent,
  kit,
});

const courierOutfit = (id: string, name: string, hex: string, isOriginal = false): CourierOutfit => ({
  id,
  name,
  hex,
  accentHex: '#1d1d1f',
  tint: isOriginal ? null : Number.parseInt(hex.slice(1), 16),
});

/** The first entry of each list is the default. */
export const CYCLIST_OUTFITS: readonly CyclistOutfit[] = [
  cyclistOutfit('black-gold', '黑金', { fabric: '#1a1a1e', accent: '#c79a45', band: '#c22a2c', cuff: '#ead9ae' }),
  cyclistOutfit('white-blue', '白藍', { fabric: '#e9edf1', accent: '#1f5fb4', band: '#1f5fb4', cuff: '#17305c' }),
  cyclistOutfit('red-white', '紅白', { fabric: '#b81f27', accent: '#f4e9e2', band: '#f2f3f5', cuff: '#1a1a1e' }),
  cyclistOutfit('yellow', '亮黃', { fabric: '#f0c419', accent: '#2a2a2e', band: '#1a1a1e', cuff: '#f2f3f5' }),
  cyclistOutfit('teal', '湖綠', { fabric: '#0e7f7a', accent: '#f0dfb4', band: '#f0dfb4', cuff: '#0a3f45' }),
  cyclistOutfit('pink', '粉紅', { fabric: '#e0628f', accent: '#fbe6ee', band: '#2b2b45', cuff: '#fbe6ee' }),
];

export const COURIER_OUTFITS: readonly CourierOutfit[] = [
  courierOutfit('blue', '海藍', '#2f74a8', true),
  courierOutfit('green', '草綠', '#1f9d4d'),
  courierOutfit('pink', '桃紅', '#d81b6a'),
  courierOutfit('orange', '亮橘', '#f07a13'),
  courierOutfit('red', '正紅', '#c01f26'),
  courierOutfit('charcoal', '炭黑', '#34373c'),
];

const OUTFITS: Record<RiderVehicle, readonly Outfit[]> = { bike: CYCLIST_OUTFITS, scooter: COURIER_OUTFITS };
const STORAGE_KEYS: Record<RiderVehicle, string> = {
  bike: 'tai9_outfit_cyclist',
  scooter: 'tai9_outfit_courier',
};

export const hasRider = (vehicle: VehicleType): vehicle is RiderVehicle =>
  vehicle === 'bike' || vehicle === 'scooter';

/** Outfits on offer for a vehicle; empty for cars. */
export const outfitsFor = (vehicle: VehicleType): readonly Outfit[] => (hasRider(vehicle) ? OUTFITS[vehicle] : []);

/** Index of the player's saved choice, or 0. */
export function loadOutfitIndex(vehicle: RiderVehicle): number {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS[vehicle]);
    return Math.max(0, OUTFITS[vehicle].findIndex((outfit) => outfit.id === saved));
  } catch {
    return 0; // Storage may be blocked
  }
}

export function saveOutfitIndex(vehicle: RiderVehicle, index: number): void {
  try {
    localStorage.setItem(STORAGE_KEYS[vehicle], OUTFITS[vehicle][index].id);
  } catch {
    // Storage may be blocked; the choice still applies to this session
  }
}
