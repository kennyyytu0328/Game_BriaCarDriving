import * as THREE from 'three';
import { CarState, PHYSICS } from '../vehicle/carPhysics';

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;

  private readonly smoothedForward = new THREE.Vector3(0, 0, -1);
  private readonly smoothedRight = new THREE.Vector3(1, 0, 0);
  private readonly smoothedUp = new THREE.Vector3(0, 1, 0);
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  private shakeMagnitude = 0;
  private currentRoll = 0;
  private smoothedDriftSwing = 0;
  private smoothedSpeedRatio = 0;
  private bikeCameraBlend = 0; // 0 = SUV/Car, 1 = GIANT Road Bike
  private suvCameraBlend = 0; // 0 = Bria/Bike, 1 = taller MG HS SUV
  private viewportHeight = 800;
  private initialized = false;

  constructor(aspect: number, viewportHeight = 800) {
    this.viewportHeight = Math.max(1, viewportHeight);
    this.camera = new THREE.PerspectiveCamera(this.getBaseFov(aspect), aspect, 0.3, 1400);
  }

  private getPortraitFactor(aspect: number): number {
    // 0 on standard desktop landscape (>= 1.12), ramps smoothly to 1 on narrow mobile portrait (~0.5)
    return THREE.MathUtils.clamp((1.12 - aspect) / 0.62, 0, 1);
  }

  private getCompactLandscapeFactor(): number {
    // 1 on short mobile landscape screens (e.g. 844x390), 0 on desktop monitors
    if (this.camera.aspect <= 1.12) return 0;
    return THREE.MathUtils.clamp((540 - this.viewportHeight) / 140, 0, 1);
  }

  private getBaseFov(aspect: number): number {
    // Widen vertical FOV on portrait phones so horizontal FOV shows the full car & both lanes
    return 56 + this.getPortraitFactor(aspect) * 16;
  }

  public resize(width: number, height: number): void {
    this.viewportHeight = Math.max(1, height);
    this.camera.aspect = width / this.viewportHeight;
    this.camera.fov = this.getBaseFov(this.camera.aspect);
    this.camera.updateProjectionMatrix();
  }

  public snapToCar(state: CarState): void {
    this.smoothedForward.copy(state.forward).normalize();
    this.smoothedUp.copy(state.up).lerp(this.worldUp, 0.55).normalize();
    this.smoothedRight.crossVectors(this.smoothedForward, this.smoothedUp).normalize();
    this.smoothedDriftSwing = 0;
    this.bikeCameraBlend =
      state.vehicleType === 'bike' ? 1 : state.vehicleType === 'scooter' ? 0.85 : 0;
    this.suvCameraBlend = state.vehicleType === 'mghs' ? 1 : 0;
    const maxSpd =
      state.vehicleType === 'bike'
        ? PHYSICS.BIKE_MAX_SPEED
        : state.vehicleType === 'scooter'
          ? PHYSICS.SCOOTER_MAX_SPEED
          : state.vehicleType === 'mghs'
            ? PHYSICS.MGHS_MAX_SPEED
            : PHYSICS.MAX_SPEED;
    this.smoothedSpeedRatio = THREE.MathUtils.clamp(state.speedAbs / maxSpd, 0, 1);
    this.shakeMagnitude = 0;
    this.currentRoll = 0;

    this.applyRigTransform(state);
    this.initialized = true;
  }

  private applyRigTransform(state: CarState): void {
    // Anchor camera directly to vehicle position using damped heading basis.
    // Smoothly adapts framing for vehicle size AND mobile portrait/landscape aspect ratios
    // so the car stays unobstructed above thumb controls with full lane visibility.
    const portrait = this.getPortraitFactor(this.camera.aspect);
    const compactLandscape = this.getCompactLandscapeFactor();

    const baseBack =
      THREE.MathUtils.lerp(5.45, 3.45, this.bikeCameraBlend) +
      this.suvCameraBlend * 0.35 +
      portrait * 1.45 +
      compactLandscape * 0.35;
    const baseHeight =
      THREE.MathUtils.lerp(2.02, 1.72, this.bikeCameraBlend) +
      this.suvCameraBlend * 0.16 +
      portrait * 0.42 +
      compactLandscape * 0.1;
    const baseLookHeight =
      THREE.MathUtils.lerp(2.18, 1.78, this.bikeCameraBlend) +
      this.suvCameraBlend * 0.16 -
      portrait * 0.65 -
      compactLandscape * 0.14;

    const backDist = baseBack + this.smoothedSpeedRatio * 0.42;
    const height = baseHeight + this.smoothedSpeedRatio * 0.08;

    this.desiredPos
      .copy(state.position)
      .addScaledVector(this.smoothedForward, -backDist)
      .addScaledVector(this.smoothedUp, height)
      .addScaledVector(this.smoothedRight, this.smoothedDriftSwing);

    const lookAhead = 12.5;
    const lookHeight = baseLookHeight + this.smoothedSpeedRatio * 0.2;
    this.desiredLook
      .copy(state.position)
      .addScaledVector(this.smoothedForward, lookAhead)
      .addScaledVector(this.smoothedUp, lookHeight);

    this.camera.position.copy(this.desiredPos);
    if (this.shakeMagnitude > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeMagnitude;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeMagnitude;
    }

    this.upVec
      .copy(this.worldUp)
      .multiplyScalar(Math.cos(this.currentRoll))
      .addScaledVector(this.smoothedRight, Math.sin(this.currentRoll))
      .normalize();
    this.camera.up.copy(this.upVec);
    this.camera.lookAt(this.desiredLook);
  }

  public update(dt: number, state: CarState): void {
    if (!this.initialized) {
      this.snapToCar(state);
      return;
    }

    const clampedDt = Math.min(dt, 0.05);

    // Smooth heading & road pitch (gives fluid corner follow without longitudinal lag)
    const dirLerp = 1 - Math.exp(-8.5 * clampedDt);
    this.smoothedForward.lerp(state.forward, dirLerp).normalize();

    // Blend car slope normal with worldUp so crests/dips feel natural without pitching the car off-center
    const targetUp = this.upVec.copy(state.up).lerp(this.worldUp, 0.55).normalize();
    this.smoothedUp.lerp(targetUp, 1 - Math.exp(-6.0 * clampedDt)).normalize();
    this.smoothedRight.crossVectors(this.smoothedForward, this.smoothedUp).normalize();
    this.smoothedUp.crossVectors(this.smoothedRight, this.smoothedForward).normalize();

    const maxSpd =
      state.vehicleType === 'bike'
        ? PHYSICS.BIKE_MAX_SPEED
        : state.vehicleType === 'scooter'
          ? PHYSICS.SCOOTER_MAX_SPEED
          : state.vehicleType === 'mghs'
            ? PHYSICS.MGHS_MAX_SPEED
            : PHYSICS.MAX_SPEED;
    const speedRatio = THREE.MathUtils.clamp(state.speedAbs / maxSpd, 0, 1);
    this.smoothedSpeedRatio += (speedRatio - this.smoothedSpeedRatio) * (1 - Math.exp(-5.0 * clampedDt));

    const targetBikeBlend =
      state.vehicleType === 'bike' ? 1 : state.vehicleType === 'scooter' ? 0.85 : 0;
    const targetSuvBlend = state.vehicleType === 'mghs' ? 1 : 0;
    this.bikeCameraBlend += (targetBikeBlend - this.bikeCameraBlend) * (1 - Math.exp(-6.5 * clampedDt));
    this.suvCameraBlend += (targetSuvBlend - this.suvCameraBlend) * (1 - Math.exp(-6.5 * clampedDt));

    // Gentle lateral showcase swing during drift
    const targetDriftSwing = state.isDrifting
      ? THREE.MathUtils.clamp(-state.slipAngle * 1.45, -0.85, 0.85)
      : 0;
    this.smoothedDriftSwing +=
      (targetDriftSwing - this.smoothedDriftSwing) * (1 - Math.exp(-6.5 * clampedDt));

    // Collision shake
    if (state.collisionImpact > 0.05) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, state.collisionImpact * 0.35);
    }
    this.shakeMagnitude = Math.max(0, this.shakeMagnitude - clampedDt * 2.0);

    // Subtle dynamic FOV (widens smoothly with speed & adapts base FOV to portrait aspect)
    const targetFov =
      this.getBaseFov(this.camera.aspect) + this.smoothedSpeedRatio * 7.5 + (state.isDrifting ? 1.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.03) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6.0 * clampedDt));
      this.camera.updateProjectionMatrix();
    }

    // Subtle horizon tilt on drift
    const targetRoll = state.isDrifting
      ? THREE.MathUtils.clamp(-state.slipAngle * 0.075, -0.045, 0.045)
      : 0;
    this.currentRoll += (targetRoll - this.currentRoll) * (1 - Math.exp(-6.0 * clampedDt));

    this.applyRigTransform(state);
  }
}
