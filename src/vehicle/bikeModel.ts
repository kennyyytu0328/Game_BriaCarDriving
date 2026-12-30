import * as THREE from 'three';
import { buildProRoadCyclist } from './bike/cyclist';
import { buildGiantTcrFrame, TCR_GEO } from './bike/frame';
import type { CyclistKit } from './outfits';

export type ActiveBikePose =
  | 'seated'
  | 'standing'
  | 'tuck'
  | 'forearm'
  | 'supertuck'
  | 'superman';

export type BikePoseMode = 'auto' | ActiveBikePose;

export const BIKE_POSE_LABELS: Record<BikePoseMode, string> = {
  auto: '自動 (坐/搖/趴)',
  seated: '坐姿踩踏',
  standing: '站姿搖車',
  tuck: '低趴滑行',
  forearm: '前臂支撐',
  supertuck: '上管坐姿',
  superman: '水平飛行',
};

export interface BikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  frontSteer: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  crankGroup: THREE.Group;
  setBrakeIntensity: (amount: number) => void;
  setThemeColor: (isAlt: boolean) => void;
  setKit: (kit: CyclistKit) => void;
  updateAnimation: (
    dt: number,
    speed: number,
    steerAngle: number,
    isPedaling: boolean,
    leanAngle: number,
    pose?: ActiveBikePose
  ) => void;
}

/**
 * GIANT TCR Advanced Pro Disc Carbon Road Bike + Sculpted Pro Road Cyclist.
 * Local coordinate system: Forward = -Z, Rear = +Z, Up = +Y, Ground = Y = 0.
 */
export function createGiantRoadBikeRig(): BikeRig {
  const root = new THREE.Group();
  root.name = 'GiantTcrRoadBike';

  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const frame = buildGiantTcrFrame(leanGroup);
  const cyclist = buildProRoadCyclist(leanGroup);

  let crankAngle = 0;
  let smoothLean = 0;
  let blinkTime = 0;
  let currentBrake = 0;
  let cachedForceCoast = false;
  let cachedRockAmp = 0;

  return {
    root,
    leanGroup,
    frontSteer: frame.frontSteer,
    frontWheel: frame.frontWheel,
    rearWheel: frame.rearWheel,
    crankGroup: frame.crankGroup,
    setBrakeIntensity(amount: number) {
      currentBrake = THREE.MathUtils.clamp(amount, 0, 1);
    },
    setThemeColor(isAlt: boolean) {
      frame.setThemeColor(isAlt);
    },
    setKit: cyclist.setKit,
    updateAnimation(
      dt: number,
      speed: number,
      steerAngle: number,
      isPedaling: boolean,
      leanAngle: number,
      pose: ActiveBikePose = 'seated'
    ) {
      const steerYaw = steerAngle * 0.85;
      frame.frontSteer.rotation.y = steerYaw;

      const wheelSpin = (speed / TCR_GEO.WHEEL_RADIUS) * dt;
      frame.frontWheel.rotation.x -= wheelSpin;
      frame.rearWheel.rotation.x -= wheelSpin;

      const activePedaling = isPedaling && !cachedForceCoast && speed > 0.2;
      if (activePedaling) {
        const cadence = (pose === 'standing' ? 4.8 : 5.6) + Math.min(speed, 22) * 0.36;
        crankAngle += cadence * dt;
      } else if (cachedForceCoast) {
        // Lock crank horizontally (3 o'clock / 9 o'clock) during aero tucks
        const k = Math.round((crankAngle - Math.PI * 0.5) / Math.PI);
        const targetHoriz = Math.PI * 0.5 + k * Math.PI;
        crankAngle += (targetHoriz - crankAngle) * Math.min(1, dt * 6.0);
      } else if (Math.abs(speed) > 0.5) {
        const k = Math.round((crankAngle - Math.PI * 0.5) / Math.PI);
        const targetCoast = Math.PI * 0.5 + k * Math.PI;
        crankAngle += (targetCoast - crankAngle) * Math.min(1, dt * 3.5);
      }

      frame.crankGroup.rotation.x = -crankAngle;

      // Out-of-the-saddle frame rocking synced to pedaling stroke + corner lean
      const rockAngle =
        activePedaling && cachedRockAmp > 0.002 ? Math.sin(crankAngle) * cachedRockAmp : 0;
      smoothLean += (leanAngle - smoothLean) * Math.min(1, dt * 10);
      leanGroup.rotation.z = smoothLean + rockAngle;

      const stateOut = cyclist.update(
        dt,
        speed,
        steerYaw,
        crankAngle,
        activePedaling,
        rockAngle,
        pose
      );
      cachedForceCoast = stateOut.forceCoast;
      cachedRockAmp = stateOut.rockAmp;

      // Rear radar taillight pulse / bright brake mode
      blinkTime += dt;
      const pulse = 1.0 + Math.sin(blinkTime * 7.5) * 0.5;
      frame.brakeLightMat.emissiveIntensity = currentBrake > 0.1 ? 4.2 : pulse;
    },
  };
}
