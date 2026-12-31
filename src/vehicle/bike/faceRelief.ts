import * as THREE from 'three';
import { bell } from './riderLoft';

/** Half-width, in metres, of the square region covered by the face textures. */
export const FACE_HALF_SPAN = 0.11;

/** Nose ridge, brow to lip, in millimetres. Rows: y, projection, half width. */
const NOSE_ROWS = [
  [16, 0, 9],
  [8, 4.2, 6.8],
  [-3, 11.4, 6.8],
  [-13, 18.0, 7.6],
  [-24, 23.6, 9.4],
  [-29.5, 24.8, 10.6],
  [-34.5, 19.2, 10.8],
  [-39.5, 5.2, 9.5],
  [-44, 0, 8.8],
];

function noseAt(y: number, ax: number): number {
  for (let i = 0; i < NOSE_ROWS.length - 1; i++) {
    const [y0, h0, w0] = NOSE_ROWS[i];
    const [y1, h1, w1] = NOSE_ROWS[i + 1];
    if (y <= y0 && y >= y1) {
      const t = (y0 - y) / (y0 - y1);
      const width = THREE.MathUtils.lerp(w0, w1, t);
      return THREE.MathUtils.lerp(h0, h1, t) * Math.exp(-Math.pow(ax / width, 2.5));
    }
  }
  return 0;
}

/**
 * Forward displacement (mm) of the facial features at signed x, y (mm from the head centre,
 * where +x is the rider's right and +y is up). Drives both the sculpted surface and the
 * cavity shading baked into the skin texture.
 */
export function featureDepth(x: number, y: number): number {
  const ax = Math.abs(x);
  const side = x >= 0 ? 1 : -1;

  // Subtle organic asymmetry (millimetre fractions) breaks the mirrored mannequin look
  const browY = y - side * 0.55;
  const mouthLift = (x / 24) * 0.55; // very slight confident right-corner lift
  const noseShiftX = x - 0.35 * bell(y, -24, 16);

  let d = noseAt(y, Math.abs(noseShiftX));
  // Defined nasal tip & subtle columella base
  d += bell(noseShiftX, 0, 5.2) * bell(y, -29.5, 4.2) * 2.2;
  // Nostril wings + alar crease separating the wing from the cheek
  d += bell(ax, 12.2, 4.8) * bell(y, -31.2, 5.0) * 8.2;
  d -= bell(ax, 16.5, 2.4) * bell(y, -31.5, 5.2) * 2.1;

  // Brow ridge (supraorbital arch) + glabella + subtle concentration furrow
  d += bell(ax, 25.5, 20) * bell(browY, 17.8, 6.2) * 8.4;
  d += bell(ax, 0, 10) * bell(y, 19.2, 7.5) * 3.1;
  d -= bell(ax, 4.2, 1.8) * bell(y, 17.2, 5.2) * 0.85;

  // Deep eye sockets + inner corners + soft lower-lid tear trough
  d -= bell(ax, 33, 15.5) * bell(y, 1, 9.5) * 8.5;
  d -= bell(ax, 19, 6.8) * bell(y, 2, 8.2) * 13.4;
  d -= bell(ax, 31, 13) * bell(y, -11.5, 3.4) * 1.4;

  // Cheekbones (malar eminence) + hollow underneath + nasolabial fold
  d += bell(ax, 47.5, 13.5) * bell(y, -15.5, 8.8) * 8.0;
  d -= bell(ax, 45, 15) * bell(y, -43, 13) * 4.6;
  d -= bell(ax, 25.5, 4.8) * bell(y, -41.5, 10.5) * 3.5;

  // Muzzle (dental cylinder)
  d += bell(ax, 0, 25) * bell(y, -51.5, 13) * 5.2;

  // Philtrum dimple flanked by subtle philtrum columns
  d -= bell(ax, 0, 2.6) * bell(y, -43.2, 3.2) * 1.7;
  d += bell(ax, 4.5, 2.2) * bell(y, -43.5, 3.4) * 0.9;

  // Sculpted upper lip with Cupid's bow peaks around |x| = 4.5mm
  const ym = y - mouthLift;
  const cupidLift = bell(ax, 4.8, 3.6) * 1.25 - bell(ax, 0, 2.5) * 0.7;
  d += bell(ax, 0, 17.5) * bell(ym, -48.2 + cupidLift, 2.9) * 3.6;
  d += bell(ax, 4.8, 4.0) * bell(ym, -47.8, 2.2) * 1.1;

  // Parting line + subtle oral commissure (mouth corner) tuck into cheeks
  const mouthCurveY = -53.0 + (ax / 21) ** 2 * 0.9 - bell(ax, 0, 5) * 0.5;
  d -= bell(ax, 0, 22.5) * bell(ym, mouthCurveY, 1.75) * 3.9;
  d -= bell(ax, 21.8, 3.2) * bell(ym, -52.6, 3.2) * 2.4;

  // Fuller central lower lip + labiomental crease above the chin
  d += bell(ax, 0, 14.5) * bell(ym, -57.6, 3.6) * 4.4;
  d += bell(ax, 0, 8.5) * bell(ym, -57.2, 2.5) * 1.1;
  d -= bell(ax, 0, 20.5) * bell(y, -66.2, 4.4) * 4.8;

  // Broad athletic chin + subtle cleft + defined mandibular corner
  d += bell(ax, 0, 22.5) * bell(y, -80.5, 9.5) * 9.8;
  d -= bell(ax, 0, 2.8) * bell(y, -83.5, 6.8) * 1.3;
  d += bell(ax, 50.5, 11.5) * bell(y, -71.5, 12) * 3.4;

  return d;
}

export type ExpressionName = 'effort' | 'squint' | 'smile';

/**
 * Facial morph displacement (mm) in head space (+x right, +y up, -z forward) for a given expression.
 * `out` is overwritten with the delta in millimetres.
 */
export function expressionDelta(
  expression: ExpressionName,
  x: number,
  y: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const ax = Math.abs(x);
  const sign = x >= 0 ? 1 : -1;
  out.set(0, 0, 0);

  if (expression === 'effort') {
    // Hard climb / sprint: furrowed inner brows, flared nostrils, tensed/slightly parted breathing mouth
    const innerBrow = bell(ax, 15, 13) * bell(y, 17, 7);
    out.x -= sign * innerBrow * 1.6;
    out.y -= innerBrow * 2.1;
    out.z -= innerBrow * 0.8;

    const furrow = bell(ax, 0, 5) * bell(y, 16, 6);
    out.z += furrow * 1.2;

    const nostril = bell(ax, 13, 6) * bell(y, -31.5, 5.5);
    out.x += sign * nostril * 1.4;
    out.y += nostril * 0.7;
    out.z -= nostril * 0.8;

    const upperLip = bell(ax, 0, 17) * bell(y, -48.5, 4.2);
    out.y += upperLip * 1.1;
    out.z -= upperLip * 0.7;

    const lowerLipJaw = bell(ax, 0, 24) * bell(y, -62, 11);
    out.y -= lowerLipJaw * 2.2;
    out.z += lowerLipJaw * 0.5;

    const cornerPull = bell(ax, 21, 7) * bell(y, -53, 5);
    out.x += sign * cornerPull * 1.5;
    out.y -= cornerPull * 0.9;
    out.z += cornerPull * 1.2;
  } else if (expression === 'squint') {
    // High-speed aero tuck / wind glare: lower cheeks lift, outer brows drop to shield eyes
    const cheekLift = bell(ax, 34, 17) * bell(y, -13, 9);
    out.y += cheekLift * 2.2;
    out.z -= cheekLift * 0.9;

    const browShield = bell(ax, 28, 18) * bell(y, 17, 7);
    out.y -= browShield * 1.8;
    out.z -= browShield * 1.1;

    const bridgeScrunch = bell(ax, 0, 12) * bell(y, 6, 8);
    out.y += bridgeScrunch * 0.8;
    out.z -= bridgeScrunch * 0.6;
  } else if (expression === 'smile') {
    // Subtle confident flow-state smile: lifted mouth corners & warm cheek rise
    const corner = bell(ax, 20, 8.5) * bell(y, -53, 6.5);
    out.x += sign * corner * 1.9;
    out.y += corner * 2.3;
    out.z += corner * 1.6;

    const cheek = bell(ax, 39, 16) * bell(y, -24, 13);
    out.y += cheek * 1.6;
    out.z -= cheek * 1.1;

    const outerEye = bell(ax, 44, 11) * bell(y, -4, 7);
    out.y += outerEye * 1.0;
  }

  return out;
}
