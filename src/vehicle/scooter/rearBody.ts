import { curve, lerp, smooth } from '../loft/curves';
import { CENTER } from '../loft/cutting';
import { carve, convexUY, gridPatch, Patch, split } from '../loft/patch';
import { blob, box } from '../loft/primitives';
import { ScooterBin } from './materials';
import { pipe, Point3, raisePair } from './parts';
import {
  bandBottomY, bandHalfWidth, bandTopY, bodyHalfWidth, bodySquareness, bodyTopY, TAIL_Z,
} from './shape';

const FRONT_Z = -0.335;

/** Z stations, packed around the steep front face of the seat pod. */
const STATIONS: number[] = [
  ...Array.from({ length: 12 }, (_, i) => lerp(FRONT_Z, -0.01, i / 11)),
  ...Array.from({ length: 24 }, (_, i) => lerp(0, 0.07, i / 23)),
  ...Array.from({ length: 60 }, (_, i) => lerp(0.08, TAIL_Z, i / 59)),
];

/** Upper body point at section angle (0 = boomerang edge, PI/2 = crest). */
function upperPoint(z: number, angle: number): [number, number] {
  const e = 2 / bodySquareness(z);
  const base = bandTopY(z);
  const cos = Math.max(0, Math.cos(angle));
  return [
    angle >= Math.PI / 2 - 1e-6 ? 0 : bodyHalfWidth(z) * cos ** e,
    base + Math.max(0, bodyTopY(z) - base) * Math.sin(angle) ** e,
  ];
}

/** Seat pod, side covers and tail as one skin; surface coordinate u = z. */
function buildUpperSkin(): Patch {
  const rows = 44;
  return gridPatch(
    STATIONS.length,
    rows,
    (i, j) => {
      const z = STATIONS[i];
      const [x, y] = upperPoint(z, (j / (rows - 1)) * (Math.PI / 2));
      return [x, y, z, z, y];
    },
    [0, 0.3, 0.35]
  );
}

function addUpperBody(bin: ScooterBin): void {
  // Painted wedge: starts as a point beside the seat pod and widens towards the tail
  const wedge = split(buildUpperSkin(), (_x, y, z) => Math.max(0.44 + (z - 0.125) * 0.36 - y, 0.125 + (y - 0.44) - z, 0.142 - z));
  raisePair(bin, 'paint', wedge.inside, 0.004);

  let pod = wedge.outside;
  for (let k = 0; k < 3; k++) {
    const y = 0.365 + k * 0.034;
    const z = 0.043 + k * 0.004;
    const slot = carve(pod, convexUY([[z, y], [z + 0.068, y + 0.014], [z + 0.074, y + 0.025], [z + 0.004, y + 0.013]]));
    bin.addPair('gap', slot.inside);
    pod = slot.outside;
  }
  bin.addPair('clad', pod);
}

/** Raised boomerang running along the footboard and up to the tail, with a rolled lip. */
function addBoomerang(bin: ScooterBin): void {
  const wallRows = 9;
  const rows = wallRows + 4;
  bin.addPair('clad', gridPatch(
    STATIONS.length,
    rows,
    (i, j) => {
      const z = STATIONS[i];
      const y0 = bandBottomY(z);
      const y1 = bandTopY(z);
      const width = bandHalfWidth(z);
      if (j < wallRows) {
        const t = j / (wallRows - 1);
        return [width - 0.03 * (1 - t) ** 2 - 0.004 * t ** 6, lerp(y0, y1 - 0.004, t), z, z, t];
      }
      const t = (j - wallRows + 1) / 4;
      return [lerp(width - 0.004, bodyHalfWidth(z) - 0.004, t), y1 - 0.004 * (1 - Math.sin(t * Math.PI * 0.5)), z, z, 1 + t];
    },
    [0, 0.2, 0.2]
  ));
  // Belly pan closing the footboard from below
  bin.addPair('plastic', gridPatch(2, 20, (i, j) => {
    const z = lerp(FRONT_Z - 0.05, 0.22, j / 19);
    return [i * (bandHalfWidth(z) - 0.028), bandBottomY(z) + 0.004, z, 0, 0];
  }, [0, 0.5, 0]));
}

const seatHalfWidth = curve([[-0.045, 0.012], [-0.03, 0.06], [-0.01, 0.092], [0.05, 0.112], [0.15, 0.134], [0.28, 0.146], [0.42, 0.138], [0.55, 0.112], [0.63, 0.08], [0.665, 0.03]]);
const seatTopY = curve([[-0.045, 0.638], [-0.03, 0.682], [-0.01, 0.712], [0.05, 0.742], [0.13, 0.752], [0.24, 0.758], [0.33, 0.785], [0.43, 0.813], [0.54, 0.82], [0.63, 0.806], [0.665, 0.785]]);
const seatBaseY = (z: number) => Math.max(0.612, bodyTopY(z) - 0.022 - 0.035 * smooth(0.45, 0.2, z));

/** One-piece two-up saddle: narrow nose, rider dip and raised pillion pad. */
function addSeat(bin: ScooterBin): void {
  const rows = 20;
  const start = -0.045;
  const end = 0.665;
  const at = (i: number) => lerp(start, end, 0.5 - 0.5 * Math.cos((i / 47) * Math.PI));
  bin.addPair('seat', gridPatch(48, rows, (i, j) => {
    const z = at(i);
    const angle = (j / (rows - 1)) * (Math.PI / 2);
    const base = seatBaseY(z);
    const x = j === rows - 1 ? 0 : seatHalfWidth(z) * Math.cos(angle) ** 0.62;
    return [x, base + (seatTopY(z) - base) * Math.sin(angle) ** 0.8, z, z, j];
  }, [0, 0.6, 0.3]));
  // Front and rear end caps
  for (const z of [start, end]) {
    bin.add('seat', blob([0, (seatBaseY(z) + seatTopY(z)) / 2, z], [seatHalfWidth(z), (seatTopY(z) - seatBaseY(z)) / 2, 0.006], 0.7, 8));
  }
  // Piping around the lower edge
  const edge = Array.from({ length: 16 }, (_, k): Point3 => {
    const z = lerp(0, 0.62, k / 15);
    return [seatHalfWidth(z) + 0.001, seatBaseY(z) + 0.004, z];
  });
  bin.addPair('plastic', pipe(edge, 0.005, 40));
}

const TAIL_BOTTOM = bandTopY(TAIL_Z);
const TAIL_TOP = bodyTopY(TAIL_Z);

/** Pear-shaped tail lamp closing the end of the body: red centre over a clear housing. */
function addTailLamp(bin: ScooterBin): void {
  const cols = 45;
  const rows = 40;
  const face = gridPatch(cols, rows, (i, j) => {
    const angle = (j / (rows - 1)) * (Math.PI / 2);
    const [edge, y] = upperPoint(TAIL_Z, angle);
    const w = i / (cols - 1);
    const height = (y - TAIL_BOTTOM) / (TAIL_TOP - TAIL_BOTTOM);
    const bulge = 0.034 * (1 - w ** 2.6) * (0.75 + 0.9 * height * (1 - height));
    // Prism ribs moulded into the lens
    const prism = 0.0022 * Math.abs(Math.sin(edge * w * 230)) + 0.0012 * Math.abs(Math.sin(y * 260));
    return [edge * w, y, TAIL_Z + 0.002 + bulge + prism * (1 - w ** 8), edge * w, y];
  }, [0, 0.68, 0.6]);
  const red = carve(face, convexUY([[CENTER, 0.79], [0.036, 0.785], [0.068, 0.728], [0.05, 0.668], [CENTER, 0.66]]));
  raisePair(bin, 'lampRed', red.inside, 0.005);
  bin.addPair('lens', red.outside);
  bin.add('chrome', blob([0, 0.652, TAIL_Z + 0.034], [0.056, 0.0035, 0.006], 0.5, 8));
  // Indicator bulbs showing faintly through the clear part
  bin.addPair('amber', blob([0.084, 0.63, TAIL_Z + 0.0265], [0.007, 0.009, 0.006], 1, 8));
}

/** Dark under-tail panel with reflector, number plate mount and long splash flap. */
function addUnderTail(bin: ScooterBin): void {
  bin.addPair('clad', gridPatch(10, 12, (i, j) => {
    const w = i / 9;
    const t = j / 11;
    const width = lerp(bandHalfWidth(TAIL_Z) - 0.006, 0.108, t);
    return [width * w, lerp(TAIL_BOTTOM + 0.004, 0.45, t), TAIL_Z + 0.02 * (1 - w ** 3) - 0.012 * t, 0, 0];
  }, [0, 0.52, 0.5]));
  bin.add('gloss', box([0.088, 0.034, 0.008], [0, 0.545, TAIL_Z + 0.019], 0.06));
  bin.add('reflector', box([0.076, 0.024, 0.008], [0, 0.545, TAIL_Z + 0.023], 0.06));

  const flapWidth = curve([[0, 0.07], [0.7, 0.062], [0.92, 0.054], [1, 0.042]]);
  for (const back of [0, 0.006]) {
    bin.addPair('clad', gridPatch(8, 16, (i, j) => {
      const w = i / 7;
      const t = j / 15;
      return [flapWidth(t) * w, lerp(0.47, 0.215, t), TAIL_Z + 0.004 + 0.085 * t - 0.012 * w * w - back, 0, 0];
    }, [0, 0.35, back ? 1.2 : 0.4]));
  }
}

/** Bent-tube pillion grab rail: outer hoop plus the inner mounting loop. */
function addGrabRail(bin: ScooterBin): void {
  const half: Point3[] = [[0.146, 0.688, 0.4], [0.15, 0.722, 0.45], [0.144, 0.772, 0.56], [0.126, 0.82, 0.68], [0.088, 0.846, 0.77], [0.035, 0.856, 0.803]];
  const mirrored = half.map(([x, y, z]): Point3 => [-x, y, z]).reverse();
  bin.add('silver', pipe([...half, ...mirrored], 0.0095, 72));
  const inner: Point3[] = [[0.112, 0.835, 0.72], [0.098, 0.8, 0.68], [0.07, 0.785, 0.655], [0.03, 0.788, 0.7], [0, 0.79, 0.715]];
  bin.add('silver', pipe([...inner, ...inner.slice(0, -1).map(([x, y, z]): Point3 => [-x, y, z]).reverse()], 0.008, 48));
  bin.addPair('chrome', blob([0.07, 0.796, 0.655], [0.009, 0.006, 0.009], 0.5, 6));
  bin.addPair('plastic', blob([0.145, 0.688, 0.4], [0.012, 0.012, 0.018], 0.7, 8));
}

export function addRearBody(bin: ScooterBin): void {
  addUpperBody(bin);
  addBoomerang(bin);
  addSeat(bin);
  addTailLamp(bin);
  addUnderTail(bin);
  addGrabRail(bin);
}
