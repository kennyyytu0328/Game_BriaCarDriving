import * as THREE from 'three';
import { InputState } from '../core/input';
import { ClosestTrackResult, ROAD_HALF_WIDTH, TrackData } from '../track/trackData';
import { ActiveBikePose, BikePoseMode } from './bikeModel';

export type VehicleType = 'bria' | 'mghs' | 'bike' | 'scooter';

/**
 * Technical Physics Constants (per AGENTS.md)
 * Forward in vehicle local space = -Z, Y-up.
 */
export const PHYSICS = {
  MAX_SPEED: 35.0, // ~126 km/h (Foxtron Bria)
  MGHS_MAX_SPEED: 37.0, // ~133 km/h (MG HS PHEV Turbo-Hybrid)
  BIKE_MAX_SPEED: 24.5, // ~88 km/h (Pro arcade downhill/sprint road bike)
  SCOOTER_MAX_SPEED: 31.0, // ~112 km/h (155cc Taiwanese sport touge scooter)
  MAX_REVERSE: 10.0,
  ACCELERATION: 5.5, // m/s^2
  LAUNCH_BOOST: 3.0, // extra low-end torque at low speeds
  BRAKE_FORCE: 12.0, // m/s^2
  COAST_DRAG: 1.4,
  AERO_DRAG: 0.0018,
  DRIFT_MIN_SPEED: 12.0, // m/s
  DRIFT_MIN_STEER_RAD: 0.25, // rad
  MAX_STEER_ANGLE: 0.52, // rad (~30 deg)
  CAR_HALF_WIDTH: 0.95,
  BIKE_HALF_WIDTH: 0.48,
  SCOOTER_HALF_WIDTH: 0.56,
} as const;

export interface CarState {
  vehicleType: VehicleType;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  forward: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  speed: number; // signed forward speed (m/s)
  speedAbs: number;
  steerAngle: number; // visual/physical front wheel angle (rad)
  leanAngle: number; // road-bike lean into corner (rad)
  slipAngle: number; // drift slip angle (rad)
  isDrifting: boolean;
  driftIntensity: number; // 0..1
  isBraking: boolean;
  isPedaling: boolean;
  bikePoseMode: BikePoseMode;
  activeBikePose: ActiveBikePose;
  bikePoseAutoReverted: boolean;
  rpm: number; // 0..1 normalized (RPM for car, cadence intensity for bike)
  gear: number; // car: 0=R, 1..5 | bike: 0=R, 1..11
  collisionImpact: number; // 0..1 instantaneous wall hit
  trackT: number; // 0..1 progress along spline
  trackSampleIndex: number;
  lateralOffset: number;
  backfireTriggered: boolean;
}

export class CarPhysics {
  public readonly state: CarState;

  private heading = 0; // yaw in radians (0 => facing -Z)
  private prevGear = 1;
  private prevThrottle = 0;

  // Reusable scratch objects (zero GC in update loop)
  private readonly closest: ClosestTrackResult = {
    sampleIndex: 0,
    t: 0,
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    normal: new THREE.Vector3(0, 1, 0),
    lateralOffset: 0,
    distanceSq: 0,
    curvature: 0,
  };
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpDelta = new THREE.Vector3();
  private readonly tmpMat = new THREE.Matrix4();
  private readonly targetQuat = new THREE.Quaternion();
  private readonly smoothNormal = new THREE.Vector3(0, 1, 0);

  constructor(track: TrackData) {
    this.state = {
      vehicleType: 'bria',
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      forward: new THREE.Vector3(0, 0, -1),
      right: new THREE.Vector3(1, 0, 0),
      up: new THREE.Vector3(0, 1, 0),
      speed: 0,
      speedAbs: 0,
      steerAngle: 0,
      leanAngle: 0,
      slipAngle: 0,
      isDrifting: false,
      driftIntensity: 0,
      isBraking: false,
      isPedaling: false,
      bikePoseMode: 'auto',
      activeBikePose: 'seated',
      bikePoseAutoReverted: false,
      rpm: 0.15,
      gear: 1,
      collisionImpact: 0,
      trackT: 0,
      trackSampleIndex: 0,
      lateralOffset: 0,
      backfireTriggered: false,
    };

    this.resetToTrack(track, 0);
  }

  public setVehicleType(type: VehicleType): void {
    this.state.vehicleType = type;
    const maxSpd =
      type === 'bike'
        ? PHYSICS.BIKE_MAX_SPEED
        : type === 'mghs'
          ? PHYSICS.MGHS_MAX_SPEED
          : PHYSICS.MAX_SPEED;
    if (this.state.speedAbs > maxSpd) {
      this.state.velocity.setLength(maxSpd);
    }
  }

  public setBikePoseMode(mode: BikePoseMode): void {
    this.state.bikePoseMode = mode;
  }

  public cycleBikePoseMode(): BikePoseMode {
    const order: BikePoseMode[] = [
      'auto',
      'seated',
      'standing',
      'tuck',
      'forearm',
      'supertuck',
      'superman',
    ];
    const next = order[(order.indexOf(this.state.bikePoseMode) + 1) % order.length];
    this.state.bikePoseMode = next;
    return next;
  }

  public resetToTrack(track: TrackData, sampleIndex = 0): void {
    const s = track.samples[sampleIndex % track.samples.length];
    this.state.position.copy(s.position).addScaledVector(s.normal, 0.05);
    this.state.velocity.set(0, 0, 0);
    this.state.speed = 0;
    this.state.speedAbs = 0;
    this.state.steerAngle = 0;
    this.state.slipAngle = 0;
    this.state.isDrifting = false;
    this.state.driftIntensity = 0;
    this.state.collisionImpact = 0;
    this.state.trackSampleIndex = sampleIndex;
    this.state.trackT = s.t;
    this.state.lateralOffset = 0;
    this.smoothNormal.copy(s.normal);

    // Align heading so local -Z points along track tangent
    this.heading = Math.atan2(-s.tangent.x, -s.tangent.z);
    this.updateOrientation(0);
  }

  public update(dt: number, input: InputState, track: TrackData): void {
    const clampedDt = Math.min(dt, 0.05);
    this.state.collisionImpact = 0;
    this.state.backfireTriggered = false;
    this.state.bikePoseAutoReverted = false;

    // 1. Compute car horizontal forward & right basis from heading (forward = -Z)
    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    this.tmpForward.set(-sinH, 0, -cosH).normalize();
    this.tmpRight.set(cosH, 0, -sinH).normalize();

    // Project onto current road slope normal
    this.tmpForward.addScaledVector(
      this.smoothNormal,
      -this.tmpForward.dot(this.smoothNormal)
    );
    this.tmpForward.normalize();
    this.tmpRight.crossVectors(this.tmpForward, this.smoothNormal).normalize();

    // Decompose current velocity into forward & lateral components
    let forwardSpeed = this.state.velocity.dot(this.tmpForward);
    let lateralSpeed = this.state.velocity.dot(this.tmpRight);
    const absForward = Math.abs(forwardSpeed);

    const isBike = this.state.vehicleType === 'bike';
    const isScooter = this.state.vehicleType === 'scooter';
    const isTwoWheeler = isBike || isScooter;
    const isMgHs = this.state.vehicleType === 'mghs';
    const maxSpeed = isBike
      ? PHYSICS.BIKE_MAX_SPEED
      : isScooter
        ? PHYSICS.SCOOTER_MAX_SPEED
        : isMgHs
          ? PHYSICS.MGHS_MAX_SPEED
          : PHYSICS.MAX_SPEED;
    const maxReverse = isTwoWheeler ? 3.5 : PHYSICS.MAX_REVERSE;
    const baseAccel = isBike ? 4.8 : isScooter ? 5.8 : isMgHs ? 5.9 : PHYSICS.ACCELERATION;
    const launchBoost = isBike ? 3.8 : isScooter ? 4.2 : isMgHs ? 3.4 : PHYSICS.LAUNCH_BOOST;
    const brakeForce = isBike ? 11.0 : isScooter ? 11.8 : PHYSICS.BRAKE_FORCE;
    const driftMinSpeed = isTwoWheeler ? 9.0 : PHYSICS.DRIFT_MIN_SPEED;

    // 2. Steering angle (nimble carving on two-wheelers, stable at top speed on car)
    const speedNorm = THREE.MathUtils.clamp(absForward / maxSpeed, 0, 1);
    const speedSteerScale = THREE.MathUtils.lerp(1.0, isTwoWheeler ? 0.64 : 0.58, speedNorm);
    const steerAngle = input.steer * PHYSICS.MAX_STEER_ANGLE * speedSteerScale;
    this.state.steerAngle = steerAngle;

    // Bike dynamic riding posture state machine & aero drag (CdA) calculation
    let poseAeroMult = 1.0;
    let standingTorqueMult = 1.0;
    if (isBike) {
      const isStuntPose =
        this.state.bikePoseMode === 'forearm' ||
        this.state.bikePoseMode === 'supertuck' ||
        this.state.bikePoseMode === 'superman';
      if (isStuntPose && (input.brake > 0 || input.handbrake)) {
        this.state.bikePoseMode = 'auto';
        this.state.bikePoseAutoReverted = true;
      }

      if (this.state.bikePoseMode === 'auto') {
        const isUphill = this.tmpForward.y > 0.025;
        if (
          input.throttle > 0 &&
          forwardSpeed > 1.2 &&
          ((isUphill && forwardSpeed < 16.5) || forwardSpeed < 10.5)
        ) {
          this.state.activeBikePose = 'standing';
        } else if (
          forwardSpeed > 12.0 &&
          input.throttle === 0 &&
          input.brake === 0 &&
          !input.handbrake
        ) {
          this.state.activeBikePose = 'tuck';
        } else {
          this.state.activeBikePose = 'seated';
        }
      } else {
        this.state.activeBikePose = this.state.bikePoseMode;
      }

      switch (this.state.activeBikePose) {
        case 'standing':
          poseAeroMult = 1.28;
          standingTorqueMult = 1.12;
          break;
        case 'tuck':
          poseAeroMult = 0.71;
          break;
        case 'forearm':
          poseAeroMult = 0.76;
          break;
        case 'supertuck':
          poseAeroMult = 0.64;
          break;
        case 'superman':
          poseAeroMult = 0.55;
          break;
        default:
          poseAeroMult = 1.0;
          break;
      }
    } else {
      this.state.activeBikePose = 'seated';
    }

    const isAeroCoastPose =
      this.state.activeBikePose === 'tuck' ||
      this.state.activeBikePose === 'forearm' ||
      this.state.activeBikePose === 'supertuck' ||
      this.state.activeBikePose === 'superman';
    this.state.isPedaling = isBike && input.throttle > 0 && !isAeroCoastPose;

    // 3. Longitudinal acceleration / braking (with subtle gravity slope feel on bike!)
    let accel = 0;
    let isBraking = false;

    if (input.throttle > 0) {
      const lowEnd = Math.max(0, 1 - absForward / (isBike ? 13 : 18)) * launchBoost;
      accel += input.throttle * (baseAccel + lowEnd) * standingTorqueMult;
    }

    if (input.brake > 0) {
      if (forwardSpeed > 0.5) {
        accel -= input.brake * brakeForce;
        isBraking = true;
      } else {
        accel -= input.brake * (baseAccel * 0.65);
      }
    }

    // Subtle downhill speed bonus on road bike for authentic mountain pass thrill!
    if (isBike && absForward > 0.5) {
      const slopeGravity = -this.tmpForward.y * 5.2;
      accel += slopeGravity;
    }

    // Natural rolling & aerodynamic drag (CdA scaled dynamically by riding posture!)
    if (absForward > 0.05) {
      const coastDrag = isBike ? 0.85 : PHYSICS.COAST_DRAG;
      const aeroDrag = (isBike ? 0.0024 : PHYSICS.AERO_DRAG) * poseAeroMult;
      const drag = coastDrag + aeroDrag * forwardSpeed * forwardSpeed;
      accel -= Math.sign(forwardSpeed) * drag;
    } else if (input.throttle === 0 && input.brake === 0) {
      forwardSpeed = 0;
    }

    // 4. Drift / Rear-Wheel Skid state machine
    const wantsDrift =
      input.handbrake &&
      forwardSpeed > driftMinSpeed &&
      Math.abs(steerAngle) > PHYSICS.DRIFT_MIN_STEER_RAD;

    const currentSlip =
      absForward > 1.5 ? Math.atan2(lateralSpeed, absForward) : 0;

    if (wantsDrift) {
      this.state.isDrifting = true;
    } else if (this.state.isDrifting) {
      const sustained =
        forwardSpeed > (isBike ? 6.5 : 9.0) &&
        (Math.abs(currentSlip) > 0.14 || (input.handbrake && Math.abs(steerAngle) > 0.15));
      if (!sustained) {
        this.state.isDrifting = false;
      }
    }

    // Handbrake slows slightly and kicks out the tail
    if (input.handbrake && forwardSpeed > 1.0) {
      accel -= this.state.isDrifting ? 2.4 : 6.5;
      isBraking = true;
    }

    forwardSpeed += accel * clampedDt;
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -maxReverse, maxSpeed);

    // 5. Yaw rotation, two-wheeler corner lean & lateral grip
    const dirSign = forwardSpeed >= -0.1 ? 1 : -1;
    const turnSpeedFactor = THREE.MathUtils.clamp(absForward / (isTwoWheeler ? 4.0 : 5.5), 0, 1);

    let yawRate = steerAngle * (isTwoWheeler ? 2.82 : 2.55) * turnSpeedFactor * dirSign;
    if (this.state.isDrifting) {
      yawRate *= 1.32;
      const driftKick = -steerAngle * forwardSpeed * (isTwoWheeler ? 0.92 : 1.15);
      lateralSpeed += driftKick * clampedDt;
    }

    this.heading += yawRate * clampedDt;

    // Two-wheeler lean angle into the turn (+steerAngle is left turn => lean left around -Z => +rotZ)
    this.state.leanAngle = isTwoWheeler
      ? THREE.MathUtils.clamp(
          steerAngle * turnSpeedFactor * (isScooter ? 0.72 + speedNorm * 0.48 : 0.65 + speedNorm * 0.45),
          -0.46,
          0.46
        )
      : 0;

    // Lateral tire friction attenuation during drift vs crisp grip normally
    const lateralGrip = this.state.isDrifting ? 1.85 : 8.5;
    lateralSpeed *= Math.exp(-lateralGrip * clampedDt);
    lateralSpeed = THREE.MathUtils.clamp(lateralSpeed, -16, 16);

    // Recompute world velocity from new heading
    const newSin = Math.sin(this.heading);
    const newCos = Math.cos(this.heading);
    this.tmpForward.set(-newSin, 0, -newCos).normalize();
    this.tmpForward.addScaledVector(
      this.smoothNormal,
      -this.tmpForward.dot(this.smoothNormal)
    );
    this.tmpForward.normalize();
    this.tmpRight.crossVectors(this.tmpForward, this.smoothNormal).normalize();

    this.state.velocity
      .copy(this.tmpForward)
      .multiplyScalar(forwardSpeed)
      .addScaledVector(this.tmpRight, lateralSpeed);

    // 6. Integrate position
    this.state.position.addScaledVector(this.state.velocity, clampedDt);

    // 7. Snap to Route 9 road surface & enforce guardrail boundaries
    track.findClosest(this.state.position, this.closest, this.state.trackSampleIndex);
    this.state.trackSampleIndex = this.closest.sampleIndex;
    this.state.trackT = this.closest.t;

    const halfWidth = isBike
      ? PHYSICS.BIKE_HALF_WIDTH
      : isScooter
        ? PHYSICS.SCOOTER_HALF_WIDTH
        : PHYSICS.CAR_HALF_WIDTH;
    const maxLateral = ROAD_HALF_WIDTH - halfWidth;
    let lat = this.closest.lateralOffset;

    if (Math.abs(lat) > maxLateral) {
      const side = Math.sign(lat);
      const penetration = Math.abs(lat) - maxLateral;
      lat = side * maxLateral;

      // Project velocity against guardrail normal (pointing inward)
      const outwardSpeed = this.state.velocity.dot(this.closest.right) * side;
      if (outwardSpeed > 0) {
        this.state.velocity.addScaledVector(
          this.closest.right,
          -side * outwardSpeed * 1.35
        );
        // Scrape speed penalty
        this.state.velocity.multiplyScalar(0.86);
        this.state.collisionImpact = THREE.MathUtils.clamp(
          (outwardSpeed + penetration * 4) / 14,
          0.15,
          1.0
        );
      }
    }

    this.state.lateralOffset = lat;

    // Smoothly snap ONLY height along road normal (and clamp lateral only if hitting guardrail)
    // so longitudinal motion stays 100% jitter-free.
    this.tmpDelta.subVectors(this.state.position, this.closest.position);
    const normalOffset = this.tmpDelta.dot(this.closest.normal);
    const desiredNormalCorrection = 0.04 - normalOffset;
    this.state.position.addScaledVector(this.closest.normal, desiredNormalCorrection);

    const lateralCorrection = lat - this.closest.lateralOffset;
    if (Math.abs(lateralCorrection) > 1e-5) {
      this.state.position.addScaledVector(this.closest.right, lateralCorrection);
    }

    // Smoothly align road surface normal
    this.smoothNormal.lerp(this.closest.normal, Math.min(1, clampedDt * 8)).normalize();

    // Update final state metrics
    const finalForwardSpeed = this.state.velocity.dot(this.tmpForward);
    const finalLatSpeed = this.state.velocity.dot(this.tmpRight);

    this.state.speed = finalForwardSpeed;
    this.state.speedAbs = Math.abs(finalForwardSpeed);
    this.state.isBraking = isBraking;
    this.state.slipAngle =
      this.state.speedAbs > 1.5
        ? Math.atan2(finalLatSpeed, Math.max(1.5, Math.abs(finalForwardSpeed)))
        : 0;

    this.state.driftIntensity = this.state.isDrifting
      ? THREE.MathUtils.clamp(Math.abs(this.state.slipAngle) / 0.55, 0.2, 1.0)
      : 0;

    // 8. Automatic 5-speed transmission & RPM calculation
    this.updateGearAndRpm(input.throttle);

    // 9. Update car orientation quaternion (with subtle body visual slip)
    this.updateOrientation(this.state.slipAngle * 0.35);
  }

  private updateGearAndRpm(throttle: number): void {
    const kmh = this.state.speed * 3.6;

    if (this.state.vehicleType === 'bike') {
      // 11-speed road bike cassette (1..11) + cadence normalized bar
      if (this.state.speed < -0.2) {
        this.state.gear = 0;
        this.state.rpm = 0.2;
      } else {
        const gear = THREE.MathUtils.clamp(Math.floor(kmh / 8) + 1, 1, 11);
        this.state.gear = gear;
        const cadenceNorm = this.state.isPedaling
          ? THREE.MathUtils.clamp(0.35 + (kmh % 8) / 10 + (kmh / 90) * 0.35, 0.25, 1.0)
          : 0.1;
        this.state.rpm = cadenceNorm;
      }
      this.state.backfireTriggered = false;
      this.prevGear = this.state.gear;
      this.prevThrottle = throttle;
      return;
    }

    if (this.state.vehicleType === 'scooter') {
      // Smooth CVT automatic transmission (displays D/1..5 speed band + smooth CVT RPM ramp)
      const absKmh = Math.abs(kmh);
      if (this.state.speed < -0.2) {
        this.state.gear = 0;
        this.state.rpm = 0.25;
      } else {
        this.state.gear = THREE.MathUtils.clamp(Math.floor(absKmh / 24) + 1, 1, 5);
        const speedFrac = THREE.MathUtils.clamp(absKmh / 112, 0, 1);
        const targetRpm = throttle > 0
          ? THREE.MathUtils.clamp(0.32 + speedFrac * 0.68, 0.22, 1.0)
          : THREE.MathUtils.clamp(0.14 + speedFrac * 0.42, 0.14, 0.65);
        this.state.rpm += (targetRpm - this.state.rpm) * 0.18;
      }
      if (this.prevThrottle > 0.5 && throttle === 0 && this.state.rpm > 0.65 && absKmh > 35) {
        this.state.backfireTriggered = true;
      }
      this.prevGear = this.state.gear;
      this.prevThrottle = throttle;
      return;
    }

    let gear = 1;
    let gearMin = 0;
    let gearMax = 30;

    if (this.state.speed < -0.5) {
      gear = 0; // Reverse
      gearMin = 0;
      gearMax = 36;
    } else if (kmh < 28) {
      gear = 1;
      gearMin = 0;
      gearMax = 30;
    } else if (kmh < 54) {
      gear = 2;
      gearMin = 24;
      gearMax = 58;
    } else if (kmh < 82) {
      gear = 3;
      gearMin = 48;
      gearMax = 88;
    } else if (kmh < 108) {
      gear = 4;
      gearMin = 74;
      gearMax = 114;
    } else {
      gear = 5;
      gearMin = 98;
      gearMax = 135;
    }

    const absKmh = Math.abs(kmh);
    const rawRpm = (absKmh - gearMin) / Math.max(1, gearMax - gearMin);
    this.state.rpm = THREE.MathUtils.clamp(0.16 + rawRpm * 0.84, 0.14, 1.0);

    // Trigger exhaust backfire on high-RPM upshift or sudden throttle lift
    if (
      (gear > this.prevGear && this.prevGear >= 1 && absKmh > 25) ||
      (this.prevThrottle > 0.5 && throttle === 0 && this.state.rpm > 0.72)
    ) {
      this.state.backfireTriggered = true;
    }

    this.state.gear = gear;
    this.prevGear = gear;
    this.prevThrottle = throttle;
  }

  private updateOrientation(visualYawOffset: number): void {
    const yaw = this.heading + visualYawOffset;
    const sinH = Math.sin(yaw);
    const cosH = Math.cos(yaw);

    this.tmpForward.set(-sinH, 0, -cosH).normalize();
    this.tmpUp.copy(this.smoothNormal);
    this.tmpForward.addScaledVector(this.tmpUp, -this.tmpForward.dot(this.tmpUp)).normalize();
    this.tmpRight.crossVectors(this.tmpForward, this.tmpUp).normalize();
    this.tmpUp.crossVectors(this.tmpRight, this.tmpForward).normalize();

    // Basis matrix where local -Z is forward (so +Z column = -tmpForward)
    this.tmpMat.makeBasis(
      this.tmpRight,
      this.tmpUp,
      this.tmpForward.clone().negate()
    );
    this.targetQuat.setFromRotationMatrix(this.tmpMat);
    this.state.quaternion.copy(this.targetQuat);

    this.state.forward.copy(this.tmpForward);
    this.state.right.copy(this.tmpRight);
    this.state.up.copy(this.tmpUp);
  }
}
