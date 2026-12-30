import * as THREE from 'three';
import { CarState, PHYSICS } from '../vehicle/carPhysics';

export type CameraViewMode = 'chase' | 'close' | 'wide' | 'hood';

export const CAMERA_VIEW_ORDER: CameraViewMode[] = ['chase', 'close', 'wide', 'hood'];

export const CAMERA_VIEW_LABELS: Record<CameraViewMode, string> = {
  chase: '動態追尾',
  close: '低角競速',
  wide: '全景廣角',
  hood: '車頭視角',
};

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;

  private readonly smoothedForward = new THREE.Vector3(0, 0, -1);
  private readonly smoothedRight = new THREE.Vector3(1, 0, 0);
  private readonly smoothedUp = new THREE.Vector3(0, 1, 0);
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private readonly showroomPos = new THREE.Vector3();
  private readonly showroomLook = new THREE.Vector3();
  private readonly showroomDir = new THREE.Vector3();
  private readonly showroomScreenRight = new THREE.Vector3();
  private readonly finalPos = new THREE.Vector3();
  private readonly finalLook = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  private shakeMagnitude = 0;
  private currentRoll = 0;
  private smoothedDriftSwing = 0;
  private smoothedSpeedRatio = 0;
  private bikeCameraBlend = 0; // 0 = SUV/Car, 1 = GIANT Road Bike
  private suvCameraBlend = 0; // 0 = Bria/Bike, 1 = taller MG HS SUV
  private viewportHeight = 800;
  private initialized = false;

  // Selectable camera view mode
  private viewMode: CameraViewMode = 'chase';

  // Live 3D Showroom cinematic orbit state (Launch & Garage)
  private showroomActive = false;
  private showroomBlend = 0;
  private showroomAngle = 0.58; // flattering front-right 3/4 hero angle

  constructor(aspect: number, viewportHeight = 800) {
    this.viewportHeight = Math.max(1, viewportHeight);
    this.camera = new THREE.PerspectiveCamera(this.getBaseFov(aspect), aspect, 0.3, 1400);
  }

  public getViewMode(): CameraViewMode {
    return this.viewMode;
  }

  public getViewLabel(): string {
    return CAMERA_VIEW_LABELS[this.viewMode];
  }

  public setViewMode(mode: CameraViewMode): void {
    this.viewMode = mode;
  }

  public cycleViewMode(): CameraViewMode {
    const idx = CAMERA_VIEW_ORDER.indexOf(this.viewMode);
    this.viewMode = CAMERA_VIEW_ORDER[(idx + 1) % CAMERA_VIEW_ORDER.length];
    return this.viewMode;
  }

  public setShowroomMode(active: boolean, immediate = false): void {
    this.showroomActive = active;
    if (immediate) {
      this.showroomBlend = active ? 1 : 0;
    }
  }

  public isShowroomMode(): boolean {
    return this.showroomActive;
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
    const portrait = this.getPortraitFactor(aspect);
    const viewOffset =
      this.viewMode === 'wide' ? 9 : this.viewMode === 'close' ? 3 : this.viewMode === 'hood' ? 8 : 0;
    return 56 + portrait * 16 + viewOffset;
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

  private computeDriveCamera(state: CarState): void {
    const portrait = this.getPortraitFactor(this.camera.aspect);
    const compactLandscape = this.getCompactLandscapeFactor();

    if (this.viewMode === 'hood') {
      const fwdOffset = THREE.MathUtils.lerp(0.65, 0.25, this.bikeCameraBlend);
      const hoodHeight =
        THREE.MathUtils.lerp(1.22, 1.38, this.bikeCameraBlend) + this.suvCameraBlend * 0.22;
      this.desiredPos
        .copy(state.position)
        .addScaledVector(this.smoothedForward, fwdOffset)
        .addScaledVector(this.smoothedUp, hoodHeight);
      this.desiredLook
        .copy(state.position)
        .addScaledVector(this.smoothedForward, 26)
        .addScaledVector(this.smoothedUp, hoodHeight - 0.15);
      return;
    }

    let backScale = 1.0;
    let heightDelta = 0.0;
    let lookDelta = 0.0;
    if (this.viewMode === 'close') {
      backScale = 0.78;
      heightDelta = -0.34;
      lookDelta = -0.22;
    } else if (this.viewMode === 'wide') {
      backScale = 1.32;
      heightDelta = 0.52;
      lookDelta = 0.15;
    }

    const baseBack =
      (THREE.MathUtils.lerp(5.45, 3.45, this.bikeCameraBlend) +
        this.suvCameraBlend * 0.35 +
        portrait * 1.45 +
        compactLandscape * 0.35) *
      backScale;
    const baseHeight =
      THREE.MathUtils.lerp(2.02, 1.72, this.bikeCameraBlend) +
      this.suvCameraBlend * 0.16 +
      portrait * 0.42 +
      compactLandscape * 0.1 +
      heightDelta;
    const baseLookHeight =
      THREE.MathUtils.lerp(2.18, 1.78, this.bikeCameraBlend) +
      this.suvCameraBlend * 0.16 -
      portrait * 0.65 -
      compactLandscape * 0.14 +
      lookDelta;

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
  }

  private computeShowroomCamera(state: CarState): void {
    const portrait = this.getPortraitFactor(this.camera.aspect);
    const radius =
      THREE.MathUtils.lerp(5.4, 3.6, this.bikeCameraBlend) +
      this.suvCameraBlend * 0.55 +
      portrait * 1.9;
    const orbitHeight =
      THREE.MathUtils.lerp(1.65, 1.42, this.bikeCameraBlend) +
      this.suvCameraBlend * 0.2 +
      portrait * 0.18 +
      Math.sin(this.showroomAngle * 1.7) * 0.18;

    const sinA = Math.sin(this.showroomAngle);
    const cosA = Math.cos(this.showroomAngle);

    const lookY = THREE.MathUtils.lerp(0.85, 0.78, this.bikeCameraBlend) - portrait * 0.65;

    this.showroomPos
      .copy(state.position)
      .addScaledVector(this.smoothedForward, cosA * radius)
      .addScaledVector(this.smoothedRight, sinA * radius)
      .addScaledVector(this.smoothedUp, orbitHeight);

    this.showroomLook
      .copy(state.position)
      .addScaledVector(this.smoothedUp, lookY);

    // On widescreen desktop, offset look target along the camera's OWN screen-left vector
    // so the hero car/bike stays framed cleanly in the open right half throughout the entire 360° orbit!
    if (portrait < 0.35) {
      this.showroomDir.subVectors(this.showroomLook, this.showroomPos).normalize();
      this.showroomScreenRight.crossVectors(this.showroomDir, this.worldUp).normalize();
      const shiftLeft = THREE.MathUtils.lerp(1.15, 0.72, this.bikeCameraBlend) * (1 - portrait / 0.35);
      this.showroomLook.addScaledVector(this.showroomScreenRight, -shiftLeft);
    }
  }

  private applyRigTransform(state: CarState): void {
    this.computeDriveCamera(state);

    if (this.showroomBlend > 0.001) {
      this.computeShowroomCamera(state);
      // Smoothstep curve for cinematic swoop transition
      const t = this.showroomBlend * this.showroomBlend * (3 - 2 * this.showroomBlend);
      this.finalPos.lerpVectors(this.desiredPos, this.showroomPos, t);
      this.finalLook.lerpVectors(this.desiredLook, this.showroomLook, t);
    } else {
      this.finalPos.copy(this.desiredPos);
      this.finalLook.copy(this.desiredLook);
    }

    this.camera.position.copy(this.finalPos);
    if (this.shakeMagnitude > 0.002 && this.showroomBlend < 0.2) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeMagnitude;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeMagnitude;
    }

    const activeRoll = this.currentRoll * (1 - this.showroomBlend);
    this.upVec
      .copy(this.worldUp)
      .multiplyScalar(Math.cos(activeRoll))
      .addScaledVector(this.smoothedRight, Math.sin(activeRoll))
      .normalize();
    this.camera.up.copy(this.upVec);
    this.camera.lookAt(this.finalLook);
  }

  public update(dt: number, state: CarState): void {
    if (!this.initialized) {
      this.snapToCar(state);
      return;
    }

    const clampedDt = Math.min(dt, 0.05);

    // Smooth showroom orbit blend & gentle rotation
    const targetShowroom = this.showroomActive ? 1 : 0;
    const blendRate = this.showroomActive ? 3.2 : 5.4;
    this.showroomBlend += (targetShowroom - this.showroomBlend) * (1 - Math.exp(-blendRate * clampedDt));
    if (Math.abs(this.showroomBlend - targetShowroom) < 0.001) {
      this.showroomBlend = targetShowroom;
    }
    if (this.showroomBlend > 0.001) {
      this.showroomAngle += clampedDt * 0.22;
    }

    // Smooth heading & road pitch
    const dirLerp = 1 - Math.exp(-8.5 * clampedDt);
    this.smoothedForward.lerp(state.forward, dirLerp).normalize();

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
    const targetDriftSwing =
      state.isDrifting && this.viewMode !== 'hood'
        ? THREE.MathUtils.clamp(-state.slipAngle * 1.45, -0.85, 0.85)
        : 0;
    this.smoothedDriftSwing +=
      (targetDriftSwing - this.smoothedDriftSwing) * (1 - Math.exp(-6.5 * clampedDt));

    // Collision shake
    if (state.collisionImpact > 0.05) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, state.collisionImpact * 0.35);
    }
    this.shakeMagnitude = Math.max(0, this.shakeMagnitude - clampedDt * 2.0);

    // Dynamic FOV (tighter cinematic portrait/studio lens during showroom, widens dynamically at speed)
    const driveFov =
      this.getBaseFov(this.camera.aspect) + this.smoothedSpeedRatio * 8.5 + (state.isDrifting ? 1.8 : 0);
    const showroomFov = 46 + this.getPortraitFactor(this.camera.aspect) * 14;
    const targetFov = THREE.MathUtils.lerp(driveFov, showroomFov, this.showroomBlend);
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
