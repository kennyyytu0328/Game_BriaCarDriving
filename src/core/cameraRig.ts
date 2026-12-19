import * as THREE from 'three';
import { CarState, PHYSICS } from '../vehicle/carPhysics';

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;

  private readonly currentPos = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  private shakeMagnitude = 0;
  private currentRoll = 0;
  private initialized = false;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.3, 420);
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  public snapToCar(state: CarState): void {
    this.computeTargets(state);
    this.currentPos.copy(this.desiredPos);
    this.currentLook.copy(this.desiredLook);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.initialized = true;
  }

  private computeTargets(state: CarState): void {
    // Behind car (-forward) + elevated chase height
    const speedRatio = THREE.MathUtils.clamp(state.speedAbs / PHYSICS.MAX_SPEED, 0, 1);
    const backDist = 6.2 + speedRatio * 1.15;
    const height = 2.65 + speedRatio * 0.25;

    // Slight lateral swing during drift to showcase the car's tail slide
    const driftSwing = state.isDrifting ? -state.slipAngle * 2.1 : 0;

    this.desiredPos
      .copy(state.position)
      .addScaledVector(state.forward, -backDist)
      .addScaledVector(state.up, height)
      .addScaledVector(state.right, driftSwing);

    this.desiredLook
      .copy(state.position)
      .addScaledVector(state.forward, 8.5)
      .addScaledVector(state.up, 1.15);
  }

  public update(dt: number, state: CarState): void {
    if (!this.initialized) {
      this.snapToCar(state);
      return;
    }

    const clampedDt = Math.min(dt, 0.05);
    this.computeTargets(state);

    // Smooth camera lag / damping
    const posLerp = 1 - Math.exp(-7.5 * clampedDt);
    const lookLerp = 1 - Math.exp(-11.0 * clampedDt);
    this.currentPos.lerp(this.desiredPos, posLerp);
    this.currentLook.lerp(this.desiredLook, lookLerp);

    // Trigger collision shake
    if (state.collisionImpact > 0.05) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, state.collisionImpact * 0.45);
    }
    this.shakeMagnitude = Math.max(0, this.shakeMagnitude - clampedDt * 1.8);

    // Apply position + shake
    this.camera.position.copy(this.currentPos);
    if (this.shakeMagnitude > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeMagnitude;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeMagnitude;
    }

    // Dynamic FOV broadening with speed
    const speedRatio = THREE.MathUtils.clamp(state.speedAbs / PHYSICS.MAX_SPEED, 0, 1);
    const targetFov = 60 + speedRatio * 17 + (state.isDrifting ? 2.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, clampedDt * 6);
      this.camera.updateProjectionMatrix();
    }

    // Slight horizon tilt on drift
    const targetRoll = state.isDrifting
      ? THREE.MathUtils.clamp(-state.slipAngle * 0.09, -0.055, 0.055)
      : 0;
    this.currentRoll += (targetRoll - this.currentRoll) * Math.min(1, clampedDt * 5);

    this.upVec.set(Math.sin(this.currentRoll), Math.cos(this.currentRoll), 0);
    this.camera.up.copy(this.upVec);
    this.camera.lookAt(this.currentLook);
  }
}
