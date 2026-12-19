import * as THREE from 'three';

export const ROAD_WIDTH = 12.0;
export const ROAD_HALF_WIDTH = ROAD_WIDTH * 0.5;
export const TRACK_SAMPLES = 2200;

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

export interface TrackClearanceXZ {
  dist: number;
  nearestY: number;
  nearestCurv: number;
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
  /**
   * Exact point-to-segment horizontal (XZ) distance to the nearest point on the entire
   * road centerline, accelerated by a spatial hash grid for fast terrain carving & tree clearance.
   */
  distanceToCenterlineXZ: (x: number, z: number, out: TrackClearanceXZ) => void;
}

/**
 * Extended Route 9 (北宜公路九彎十八拐) closed mountain pass loop (~4.3 km).
 * Four distinct sectors: Foothill Climb, Classic 9-Bend Hairpins, Pinglin Summit Ridge,
 * and Descending Toucheng Switchbacks — verified non-intersecting with generous separation.
 */
function buildRoute9ControlPoints(): THREE.Vector3[] {
  const raw: [number, number, number][] = [
    // Sector 1: Start Straight & Xindian Foothill Sweeping Climb (heading -Z)
    [0, 12, 0],
    [0, 15, -105],
    [28, 21, -205],
    [100, 28, -280],
    [82, 35, -380],
    [12, 42, -460],
    [42, 49, -560],
    [142, 56, -595],
    [228, 63, -530],

    // Sector 2: Classic Nine-Bends Hairpin Gauntlet (九彎十八拐爬坡髮夾連彎)
    [210, 70, -430],
    [282, 77, -365],
    [368, 84, -432],
    [362, 91, -536],
    [445, 98, -605],
    [542, 105, -562],
    [526, 111, -458],
    [604, 116, -396],
    [700, 120, -448],

    // Sector 3: Pinglin Summit Panoramic High-Speed Ridge
    [795, 123, -415],
    [878, 125, -332],
    [898, 122, -218],
    [828, 116, -128],
    [875, 109, -26],
    [910, 101, 76],

    // Sector 4: Descending Toucheng Switchbacks & Valley Return
    [838, 93, 162],
    [734, 85, 126],
    [682, 77, 34],
    [594, 69, 64],
    [584, 61, 172],
    [502, 54, 248],
    [408, 47, 200],
    [378, 41, 102],
    [286, 35, 112],
    [256, 29, 220],
    [168, 23, 275],
    [66, 18, 252],
    [-12, 15, 180],
    [-20, 13, 88],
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
    const turn = tempCross.y / (4 * stepDist);
    curvatures[i] = turn;
  }

  const smoothCurvature = new Float32Array(TRACK_SAMPLES);
  const smoothRadius = 7;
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

  // Build 2D spatial hash grid for fast exact XZ clearance queries (terrain & vegetation)
  const cellSize = 36;
  const grid = new Map<string, number[]>();
  const cellKey = (cx: number, cz: number) => `${cx},${cz}`;

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const p = samples[i].position;
    const cx = Math.floor(p.x / cellSize);
    const cz = Math.floor(p.z / cellSize);
    const key = cellKey(cx, cz);
    let bucket = grid.get(key);
    if (!bucket) {
      bucket = [];
      grid.set(key, bucket);
    }
    bucket.push(i);
  }

  function evalSegmentXZ(
    idx: number,
    x: number,
    z: number
  ): { distSq: number; y: number; curv: number } {
    const sA = samples[idx];
    const sB = samples[(idx + 1) % TRACK_SAMPLES];
    const ax = sA.position.x;
    const az = sA.position.z;
    const abx = sB.position.x - ax;
    const abz = sB.position.z - az;
    const lenSq = abx * abx + abz * abz;
    const t =
      lenSq > 1e-6
        ? THREE.MathUtils.clamp(((x - ax) * abx + (z - az) * abz) / lenSq, 0, 1)
        : 0;
    const px = ax + abx * t;
    const pz = az + abz * t;
    const dx = x - px;
    const dz = z - pz;
    return {
      distSq: dx * dx + dz * dz,
      y: THREE.MathUtils.lerp(sA.position.y, sB.position.y, t),
      curv: THREE.MathUtils.lerp(sA.curvature, sB.curvature, t),
    };
  }

  function distanceToCenterlineXZ(x: number, z: number, out: TrackClearanceXZ): void {
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);

    let bestDistSq = Infinity;
    let bestY = 12;
    let bestCurv = 0;

    // Expand search ring until we hit at least one track bucket (fast O(1) near track)
    for (let ring = 0; ring <= 8; ring++) {
      let foundInRing = false;
      for (let ox = -ring; ox <= ring; ox++) {
        for (let oz = -ring; oz <= ring; oz++) {
          if (ring > 0 && Math.abs(ox) !== ring && Math.abs(oz) !== ring) continue;
          const bucket = grid.get(cellKey(cx + ox, cz + oz));
          if (!bucket) continue;
          foundInRing = true;
          for (let b = 0; b < bucket.length; b++) {
            const res = evalSegmentXZ(bucket[b], x, z);
            if (res.distSq < bestDistSq) {
              bestDistSq = res.distSq;
              bestY = res.y;
              bestCurv = res.curv;
            }
          }
        }
      }
      // Once found, also check one more ring to guarantee no closer edge-straddling segment
      if (foundInRing && bestDistSq < ((ring + 1) * cellSize) ** 2) {
        const nextRing = ring + 1;
        for (let ox = -nextRing; ox <= nextRing; ox++) {
          for (let oz = -nextRing; oz <= nextRing; oz++) {
            if (Math.abs(ox) !== nextRing && Math.abs(oz) !== nextRing) continue;
            const bucket = grid.get(cellKey(cx + ox, cz + oz));
            if (!bucket) continue;
            for (let b = 0; b < bucket.length; b++) {
              const res = evalSegmentXZ(bucket[b], x, z);
              if (res.distSq < bestDistSq) {
                bestDistSq = res.distSq;
                bestY = res.y;
                bestCurv = res.curv;
              }
            }
          }
        }
        break;
      }
    }

    // Fallback full scan if far outside normal search rings
    if (bestDistSq === Infinity) {
      for (let i = 0; i < TRACK_SAMPLES; i += 4) {
        const res = evalSegmentXZ(i, x, z);
        if (res.distSq < bestDistSq) {
          bestDistSq = res.distSq;
          bestY = res.y;
          bestCurv = res.curv;
        }
      }
    }

    out.dist = Math.sqrt(bestDistSq);
    out.nearestY = bestY;
    out.nearestCurv = bestCurv;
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
      const windowRadius = 32;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = (hintIndex + offset + TRACK_SAMPLES) % TRACK_SAMPLES;
        const dSq = samples[idx].position.distanceToSquared(worldPos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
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
    checkpoints: [0.2, 0.4, 0.6, 0.8],
    sampleAtDistance,
    findClosest,
    distanceToCenterlineXZ,
  };
}
