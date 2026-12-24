import * as THREE from 'three';
import { RouteId } from './routeConfig';

export const ROAD_WIDTH = 12.0;
export const ROAD_HALF_WIDTH = ROAD_WIDTH * 0.5;
export const TRACK_SAMPLES = 2200;

export type CoastalSectorType = 'boardwalk' | 'surf_cliff' | 'cove_overlook' | 'sunlit_cliff';
export type OldStreetSectorType = 'main_street' | 'temple_plaza' | 'country_lane';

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
  /** For coastal route: +1 = ocean on right side, -1 = ocean on left, 0 = mountain route */
  seaSide: number;
  /** For coastal route: semantic scenic sector for railings, terrain & props */
  coastalSector: CoastalSectorType;
  /** For oldstreet route: semantic town sector for road pavers, shop-houses & props */
  oldStreetSector: OldStreetSectorType;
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
  /** Signed lateral offset from road centerline along sample.right (+ = right/sea side on coastal) */
  signedLateral: number;
  nearestT: number;
  coastalSector: CoastalSectorType;
  oldStreetSector?: OldStreetSectorType;
}

export interface TrackData {
  routeId: RouteId;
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

/**
 * Tai-2 Coastal Sunshine Pass (台2線・陽光海岸單車道) closed coastal peninsula loop (~3.9 km).
 * Counter-clockwise loop around a scenic coastal headland so the RIGHT side (+right)
 * ALWAYS faces the open panoramic ocean, sandy beach, surf coves & sea stacks!
 *
 * Sector 1 (t: 0.00 - 0.19): 陽光沙灘木棧道 (Beach Boardwalk, Photo 4)
 * Sector 2 (t: 0.19 - 0.45): 碧海浪花懸崖彎道 (Azure Surf Headlands, Photo 2)
 * Sector 3 (t: 0.45 - 0.72): 翠灣岬角高台展望 (Emerald Cove Overlook, Photo 3)
 * Sector 4 (t: 0.72 - 1.00): 金色陽光斷崖巡航 (Golden Sunlit Cliff Cruise, Photo 1)
 */
function buildCoastalControlPoints(): THREE.Vector3[] {
  const raw: [number, number, number][] = [
    // Sector 1: Sunny Beach Boardwalk (heading -Z, ocean on right +X, gentle y=3.6..5.5m)
    [0, 3.6, 0],
    [6, 3.6, -120],
    [18, 3.8, -245],
    [8, 4.0, -370],
    [-12, 4.8, -495],

    // Sector 2: Azure Surf Headland S-Curves (Photo 2 — grassy bluffs, open ocean & tetrapods)
    [-55, 8.5, -620],
    [-145, 13.5, -725],
    [-265, 16.5, -790],
    [-390, 18.0, -755],
    [-500, 21.5, -830],
    [-625, 25.5, -855],

    // Sector 3: Emerald Cove Overlook Ridge (Photo 3 — climbs to 52m overlooking a turquoise bay)
    [-750, 32.0, -795],
    [-845, 40.5, -695],
    [-855, 48.0, -565],
    [-765, 52.0, -455], // Indented bay overlook!
    [-685, 50.0, -345], // Deep turquoise cove view to the right (-X)
    [-755, 46.0, -225],
    [-855, 41.5, -110],
    [-870, 36.0, 25],

    // Sector 4: Golden Sunlit Coastal Cliff Downhill (Photo 1 — facing sun shimmer over sea)
    [-800, 30.5, 145],
    [-685, 25.0, 215],
    [-545, 20.5, 200],
    [-415, 16.5, 235],
    [-285, 12.5, 205],
    [-165, 8.5, 185],
    [-65, 5.5, 145],
    [-12, 4.0, 80],
  ];

  return raw.map(([x, y, z]) => new THREE.Vector3(x, y, z));
}

function getCoastalSectorForT(t: number): CoastalSectorType {
  if (t < 0.17 || t > 0.96) return 'boardwalk';
  if (t < 0.44) return 'surf_cliff';
  if (t < 0.72) return 'cove_overlook';
  return 'sunlit_cliff';
}

/**
 * Nostalgic Taiwan Old Street Loop (懷舊老街・客庄古巷) (~2.5 km).
 * Flat, authentic town elevation with gentle Hakka valley foothills surrounding the loop:
 * - Sector 1 (t: 0.00 - 0.32 & 0.88 - 1.00): 懷舊老街主街 (Dense 2-3F Taiwanese shop-houses, stone pavers, vertical signs)
 * - Sector 2 (t: 0.32 - 0.56): 古巷廟口廣場 (Historic town corners, red lanterns, banyan plaza)
 * - Sector 3 (t: 0.56 - 0.88): 客庄田園外環 (Scenic rice paddies, distant foothills, brick farmhouses)
 */
function buildOldStreetControlPoints(): THREE.Vector3[] {
  const raw: [number, number, number][] = [
    // Sector 1: Main Old Street Corridor (heading -Z, iconic straight & gentle bend)
    [0, 10.0, 0],
    [0, 10.0, -110],
    [8, 10.2, -230],
    [24, 10.5, -350],
    [16, 10.8, -470],
    [-8, 11.0, -580],

    // Sector 2: Historic Town Lanes & Temple Plaza
    [35, 11.4, -670],
    [145, 11.8, -700],
    [255, 12.2, -660],
    [330, 12.5, -575],
    [395, 12.8, -485],
    [485, 13.0, -420],
    [545, 12.6, -320],

    // Sector 3: Hakka Outskirts & Scenic Fields returning to Old Street entrance
    [530, 11.8, -200],
    [465, 10.8, -95],
    [395, 9.8, 15],
    [345, 9.4, 125],
    [245, 9.2, 200],
    [125, 9.4, 215],
    [20, 9.6, 175],
    [-18, 9.8, 95],
  ];

  return raw.map(([x, y, z]) => new THREE.Vector3(x, y, z));
}

function getOldStreetSectorForT(t: number): OldStreetSectorType {
  if (t < 0.32 || t > 0.88) return 'main_street';
  if (t < 0.56) return 'temple_plaza';
  return 'country_lane';
}

export function createTrackData(routeId: RouteId = 'tai9'): TrackData {
  const controlPoints =
    routeId === 'coastal'
      ? buildCoastalControlPoints()
      : routeId === 'oldstreet'
        ? buildOldStreetControlPoints()
        : buildRoute9ControlPoints();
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
    const t = i / TRACK_SAMPLES;
    const pos = rawPositions[i];
    const tangent = rawTangents[i];
    const flatRight = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
    const flatNormal = new THREE.Vector3().crossVectors(flatRight, tangent).normalize();

    const curv = smoothCurvature[i];
    const maxBank = routeId === 'oldstreet' ? 0.0 : routeId === 'coastal' ? 0.08 : 0.14;
    const bankAngle = THREE.MathUtils.clamp(curv * 4.2, -maxBank, maxBank);

    const right = flatRight.clone().applyAxisAngle(tangent, bankAngle).normalize();
    const normal = flatNormal.clone().applyAxisAngle(tangent, bankAngle).normalize();

    samples.push({
      index: i,
      t,
      distance: accumDist,
      position: pos,
      tangent,
      right,
      normal,
      curvature: curv,
      bankAngle,
      seaSide: routeId === 'coastal' ? 1 : 0,
      coastalSector: getCoastalSectorForT(t),
      oldStreetSector: getOldStreetSectorForT(t),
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
  ): {
    distSq: number;
    y: number;
    curv: number;
    signedLateral: number;
    t: number;
    sector: CoastalSectorType;
    oldStreetSector: OldStreetSectorType;
  } {
    const sA = samples[idx];
    const sB = samples[(idx + 1) % TRACK_SAMPLES];
    const ax = sA.position.x;
    const az = sA.position.z;
    const abx = sB.position.x - ax;
    const abz = sB.position.z - az;
    const lenSq = abx * abx + abz * abz;
    const frac =
      lenSq > 1e-6
        ? THREE.MathUtils.clamp(((x - ax) * abx + (z - az) * abz) / lenSq, 0, 1)
        : 0;
    const px = ax + abx * frac;
    const pz = az + abz * frac;
    const dx = x - px;
    const dz = z - pz;
    const rx = THREE.MathUtils.lerp(sA.right.x, sB.right.x, frac);
    const rz = THREE.MathUtils.lerp(sA.right.z, sB.right.z, frac);
    const rLen = Math.hypot(rx, rz) || 1;
    const signedLateral = (dx * rx + dz * rz) / rLen;

    return {
      distSq: dx * dx + dz * dz,
      y: THREE.MathUtils.lerp(sA.position.y, sB.position.y, frac),
      curv: THREE.MathUtils.lerp(sA.curvature, sB.curvature, frac),
      signedLateral,
      t: (idx + frac) / TRACK_SAMPLES,
      sector: sA.coastalSector,
      oldStreetSector: sA.oldStreetSector,
    };
  }

  function distanceToCenterlineXZ(x: number, z: number, out: TrackClearanceXZ): void {
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);

    let bestDistSq = Infinity;
    let bestY = 12;
    let bestCurv = 0;
    let bestLat = 0;
    let bestT = 0;
    let bestSector: CoastalSectorType = 'surf_cliff';
    let bestOldStreetSector: OldStreetSectorType = 'main_street';

    // Expand search ring until we hit at least one track bucket (fast O(1) near track)
    for (let ring = 0; ring <= 10; ring++) {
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
              bestLat = res.signedLateral;
              bestT = res.t;
              bestSector = res.sector;
              bestOldStreetSector = res.oldStreetSector;
            }
          }
        }
      }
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
                bestLat = res.signedLateral;
                bestT = res.t;
                bestSector = res.sector;
                bestOldStreetSector = res.oldStreetSector;
              }
            }
          }
        }
        break;
      }
    }

    if (bestDistSq === Infinity) {
      for (let i = 0; i < TRACK_SAMPLES; i += 4) {
        const res = evalSegmentXZ(i, x, z);
        if (res.distSq < bestDistSq) {
          bestDistSq = res.distSq;
          bestY = res.y;
          bestCurv = res.curv;
          bestLat = res.signedLateral;
          bestT = res.t;
          bestSector = res.sector;
          bestOldStreetSector = res.oldStreetSector;
        }
      }
    }

    out.dist = Math.sqrt(bestDistSq);
    out.nearestY = bestY;
    out.nearestCurv = bestCurv;
    out.signedLateral = bestLat;
    out.nearestT = bestT;
    out.coastalSector = bestSector;
    out.oldStreetSector = bestOldStreetSector;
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
    routeId,
    curve,
    samples,
    totalLength,
    checkpoints: [0.2, 0.4, 0.6, 0.8],
    sampleAtDistance,
    findClosest,
    distanceToCenterlineXZ,
  };
}
