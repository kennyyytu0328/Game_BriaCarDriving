import * as THREE from 'three';

export const ROAD_WIDTH = 8.5;
export const ROAD_HALF_WIDTH = ROAD_WIDTH * 0.5;
export const TRACK_SAMPLES = 900;

export interface TrackSample {
  index: number;
  t: number;
  distance: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  curvature: number;
  bankAngle: number;
}

export interface ClosestTrackResult {
  sampleIndex: number;
  t: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  lateralOffset: number;
  distanceSq: number;
  curvature: number;
}

export interface TrackData {
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  checkpoints: number[];
  sampleAtDistance: (distance: number, out: ClosestTrackResult) => void;
  findClosest: (
    worldPos: THREE.Vector3,
    out: ClosestTrackResult,
    hintIndex?: number
  ) => void;
}

/**
 * Procedural Route 9 (北宜公路九彎十八拐) inspired closed mountain pass loop.
 * Coordinates in meters (Y-up). Designed with sweeping S-bends, hairpins,
 * and elevation climbs/descents without self-intersection.
 */
function buildRoute9ControlPoints(): THREE.Vector3[] {
  const raw: [number, number, number][] = [
    // Start straight (heading -Z)
    [0, 12, 0],
    [0, 13, -70],
    [12, 16, -135],
    // Hairpin 1 (Right switchback climbing)
    [55, 21, -175],
    [108, 26, -165],
    [130, 31, -120],
    // Mid-ridge fast S-bend
    [98, 35, -72],
    [76, 38, -22],
    [112, 42, 32],
    // Hairpin 2 (Left switchback climbing to summit)
    [172, 47, 56],
    [224, 52, 24],
    [232, 56, -34],
    [195, 59, -86],
    // Summit panoramic sweep
    [214, 62, -150],
    [275, 63, -182],
    [332, 60, -148],
    // Hairpin 3 (Bei-Yi classic 9-bend descent)
    [340, 54, -84],
    [292, 48, -36],
    [282, 43, 28],
    [325, 38, 86],
    // Hairpin 4 (Deep canyon turn)
    [292, 32, 146],
    [224, 27, 152],
    [172, 24, 114],
    // Flowing valley return
    [116, 20, 138],
    [58, 17, 154],
    [8, 14, 122],
    [-10, 12, 62],
  ];

  return raw.map(([x, y, z]) => new THREE.Vector3(x, y, z));
}

export function createTrackData(): TrackData {
  const controlPoints = buildRoute9ControlPoints();
  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();

  const worldUp = new THREE.Vector3(0, 1, 0);
  const rawPositions: THREE.Vector3[] = [];
  const rawTangents: THREE.Vector3[] = [];

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const t = i / TRACK_SAMPLES;
    rawPositions.push(curve.getPointAt(t));
    rawTangents.push(curve.getTangentAt(t).normalize());
  }

  // Compute signed horizontal curvature and smooth banking angles
  const curvatures = new Float32Array(TRACK_SAMPLES);
  const tempCross = new THREE.Vector3();
  const stepDist = totalLength / TRACK_SAMPLES;

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const prev = rawTangents[(i - 2 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const next = rawTangents[(i + 2) % TRACK_SAMPLES];
    tempCross.crossVectors(prev, next);
    // Positive Y cross => left turn; negative => right turn
    const turn = tempCross.y / (4 * stepDist);
    curvatures[i] = turn;
  }

  // Smooth curvature over a small window for clean road banking
  const smoothCurvature = new Float32Array(TRACK_SAMPLES);
  const smoothRadius = 6;
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    let sum = 0;
    for (let k = -smoothRadius; k <= smoothRadius; k++) {
      sum += curvatures[(i + k + TRACK_SAMPLES) % TRACK_SAMPLES];
    }
    smoothCurvature[i] = sum / (smoothRadius * 2 + 1);
  }

  const samples: TrackSample[] = [];
  let accumDist = 0;

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    if (i > 0) {
      accumDist += rawPositions[i].distanceTo(rawPositions[i - 1]);
    }
    const pos = rawPositions[i];
    const tangent = rawTangents[i];
    const flatRight = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
    const flatNormal = new THREE.Vector3().crossVectors(flatRight, tangent).normalize();

    // Bank gently into the corner (max ~8 degrees)
    const curv = smoothCurvature[i];
    const bankAngle = THREE.MathUtils.clamp(curv * 4.5, -0.14, 0.14);

    const right = flatRight.clone().applyAxisAngle(tangent, bankAngle).normalize();
    const normal = flatNormal.clone().applyAxisAngle(tangent, bankAngle).normalize();

    samples.push({
      index: i,
      t: i / TRACK_SAMPLES,
      distance: accumDist,
      position: pos,
      tangent,
      right,
      normal,
      curvature: curv,
      bankAngle,
    });
  }

  // Scratch vectors for findClosest (avoiding per-frame allocation)
  const delta = new THREE.Vector3();
  const segVec = new THREE.Vector3();
  const projA = new THREE.Vector3();
  const projB = new THREE.Vector3();

  function projectToSegment(
    idxA: number,
    idxB: number,
    worldPos: THREE.Vector3,
    outPos: THREE.Vector3
  ): { along: number; distSq: number } {
    const a = samples[idxA].position;
    const b = samples[idxB].position;
    segVec.subVectors(b, a);
    const lenSq = segVec.lengthSq();
    delta.subVectors(worldPos, a);
    const along = lenSq > 1e-6 ? THREE.MathUtils.clamp(delta.dot(segVec) / lenSq, 0, 1) : 0;
    outPos.copy(a).addScaledVector(segVec, along);
    return { along, distSq: outPos.distanceToSquared(worldPos) };
  }

  function fillFromSample(
    idx: number,
    worldPos: THREE.Vector3,
    out: ClosestTrackResult
  ): void {
    const prevIdx = (idx - 1 + TRACK_SAMPLES) % TRACK_SAMPLES;
    const nextIdx = (idx + 1) % TRACK_SAMPLES;

    // Evaluate both adjacent segments [prev, idx] and [idx, next] for C0-continuous projection
    const prevRes = projectToSegment(prevIdx, idx, worldPos, projA);
    const nextRes = projectToSegment(idx, nextIdx, worldPos, projB);

    let idxA: number;
    let idxB: number;
    let along: number;
    if (prevRes.distSq < nextRes.distSq) {
      idxA = prevIdx;
      idxB = idx;
      along = prevRes.along;
      out.position.copy(projA);
      out.distanceSq = prevRes.distSq;
    } else {
      idxA = idx;
      idxB = nextIdx;
      along = nextRes.along;
      out.position.copy(projB);
      out.distanceSq = nextRes.distSq;
    }

    const sA = samples[idxA];
    const sB = samples[idxB];

    out.sampleIndex = idxA;
    out.t = ((idxA + along) / TRACK_SAMPLES) % 1;
    out.tangent.lerpVectors(sA.tangent, sB.tangent, along).normalize();
    out.right.lerpVectors(sA.right, sB.right, along).normalize();
    out.normal.lerpVectors(sA.normal, sB.normal, along).normalize();
    out.curvature = THREE.MathUtils.lerp(sA.curvature, sB.curvature, along);

    delta.subVectors(worldPos, out.position);
    out.lateralOffset = delta.dot(out.right);
  }

  function findClosest(
    worldPos: THREE.Vector3,
    out: ClosestTrackResult,
    hintIndex?: number
  ): void {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined && hintIndex >= 0) {
      // Local search window around previous frame's sample index
      const windowRadius = 28;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = (hintIndex + offset + TRACK_SAMPLES) % TRACK_SAMPLES;
        const dSq = samples[idx].position.distanceToSquared(worldPos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      // Fallback to full scan if far from track
      if (bestDistSq > 45 * 45) {
        for (let i = 0; i < TRACK_SAMPLES; i++) {
          const dSq = samples[i].position.distanceToSquared(worldPos);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < TRACK_SAMPLES; i++) {
        const dSq = samples[i].position.distanceToSquared(worldPos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    fillFromSample(bestIdx, worldPos, out);
  }

  function sampleAtDistance(distance: number, out: ClosestTrackResult): void {
    const wrapped = ((distance % totalLength) + totalLength) % totalLength;
    const exactIdx = (wrapped / totalLength) * TRACK_SAMPLES;
    const idx = Math.floor(exactIdx) % TRACK_SAMPLES;
    const frac = exactIdx - Math.floor(exactIdx);
    const nextIdx = (idx + 1) % TRACK_SAMPLES;
    const s = samples[idx];
    const sNext = samples[nextIdx];

    out.sampleIndex = idx;
    out.t = (idx + frac) / TRACK_SAMPLES;
    out.position.lerpVectors(s.position, sNext.position, frac);
    out.tangent.lerpVectors(s.tangent, sNext.tangent, frac).normalize();
    out.right.lerpVectors(s.right, sNext.right, frac).normalize();
    out.normal.lerpVectors(s.normal, sNext.normal, frac).normalize();
    out.curvature = THREE.MathUtils.lerp(s.curvature, sNext.curvature, frac);
    out.lateralOffset = 0;
    out.distanceSq = 0;
  }

  return {
    curve,
    samples,
    totalLength,
    checkpoints: [0.25, 0.5, 0.75],
    sampleAtDistance,
    findClosest,
  };
}
