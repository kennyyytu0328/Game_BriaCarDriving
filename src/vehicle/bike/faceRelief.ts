import * as THREE from 'three';
import { bell } from './riderLoft';

/** Half-width, in metres, of the square region covered by the face textures. */
export const FACE_HALF_SPAN = 0.11;

/** Nose ridge, brow to lip, in millimetres. Rows: y, projection, half width. */
const NOSE_ROWS = [
  [16, 0, 9],
  [8, 4, 7],
  [-3, 11, 7],
  [-13, 17.5, 8],
  [-24, 23, 10],
  [-30, 24, 12],
  [-35, 18, 11.5],
  [-40, 4, 10],
  [-44, 0, 9],
];

function noseAt(y: number, ax: number): number {
  for (let i = 0; i < NOSE_ROWS.length - 1; i++) {
    const [y0, h0, w0] = NOSE_ROWS[i];
    const [y1, h1, w1] = NOSE_ROWS[i + 1];
    if (y <= y0 && y >= y1) {
      const t = (y0 - y) / (y0 - y1);
      const width = THREE.MathUtils.lerp(w0, w1, t);
      return THREE.MathUtils.lerp(h0, h1, t) * Math.exp(-Math.pow(ax / width, 2.6));
    }
  }
  return 0;
}

/**
 * Forward displacement (mm) of the facial features at |x|, y (mm from the head centre).
 * Drives both the sculpted surface and the cavity shading baked into its texture.
 */
export function featureDepth(ax: number, y: number): number {
  let d = noseAt(y, ax);
  d += bell(ax, 12.5, 5) * bell(y, -31, 5.5) * 8; // nostril wings
  d += bell(ax, 26, 21) * bell(y, 17.5, 6.5) * 8; // brow ridge
  d += bell(ax, 0, 11) * bell(y, 19, 8) * 3; // glabella
  d -= bell(ax, 33, 16) * bell(y, 1, 9.5) * 8; // eye sockets
  d -= bell(ax, 19, 7) * bell(y, 2, 8.5) * 13; // inner corners beside the bridge
  d += bell(ax, 48, 14) * bell(y, -16, 9) * 7.5; // cheekbones
  d -= bell(ax, 45, 15) * bell(y, -43, 13) * 4.4; // hollows under the cheekbones
  d -= bell(ax, 26, 5.5) * bell(y, -42, 10) * 3.2; // nasolabial fold
  d += bell(ax, 0, 25) * bell(y, -51, 13) * 5; // muzzle
  d -= bell(ax, 0, 3) * bell(y, -43.5, 3) * 1.4; // philtrum
  d += bell(ax, 0, 18) * bell(y, -48.5, 3.2) * 3; // upper lip
  d -= bell(ax, 0, 24) * bell(y, -53, 1.9) * 3.4; // mouth line
  d += bell(ax, 0, 15) * bell(y, -57.8, 3.8) * 3.8; // lower lip
  d -= bell(ax, 0, 21) * bell(y, -66.5, 4.5) * 4.5; // crease above the chin
  d += bell(ax, 0, 23) * bell(y, -81, 9.5) * 9.5; // broad chin
  d -= bell(ax, 0, 3) * bell(y, -84, 7) * 1.2; // chin cleft
  d += bell(ax, 50, 12) * bell(y, -72, 12) * 3; // front edge of the jaw
  return d;
}
