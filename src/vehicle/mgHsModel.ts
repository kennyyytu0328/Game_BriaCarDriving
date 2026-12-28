import type { CarModelOptions, CarRig } from './carModel';
import { CarMaterialKey, createCarMaterials } from './loft/materials';
import { PartBin } from './loft/patch';
import { assembleRig } from './loft/rig';
import { buildDetails } from './mghs/details';
import { buildBodyPanels, buildCabinPanels, buildLining } from './mghs/panels';
import { surfaces, WHEEL } from './mghs/shape';
import { createWheelFactory } from './mghs/wheels';

const GRILLE_BAND_COLOR = 0x33363a;

/**
 * MG HS PHEV, fully modelled: grille blades, lamps, badges and seams are geometry cut from the
 * lofted body in `./mghs`, merged into one mesh per material.
 */
export function createMgHsRig(options: CarModelOptions = {}): CarRig {
  const materials = createCarMaterials({
    body: options.bodyColor ?? 0x565a62,
    trim: options.trimColor ?? 0x17191c,
    accent: options.accentColor ?? 0xc9cfd4,
  });
  // The satin panel around the grille is dark gunmetal on this car
  materials.pillar.color.setHex(GRILLE_BAND_COLOR);

  const bin = new PartBin<CarMaterialKey>();
  buildBodyPanels(bin);
  buildCabinPanels(bin);
  buildLining(bin);
  buildDetails(bin);
  return assembleRig({
    name: 'MgHs', bin, materials, surfaces, wheel: WHEEL,
    makeWheel: createWheelFactory(materials),
    caliper: materials.caliper,
  });
}
