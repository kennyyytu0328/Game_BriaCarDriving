import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CarModelOptions, CarRig, createFoxtronBriaRig } from './carModel';
import { CarState } from './carPhysics';

export const BRIA_COLORS = {
  SAGE_MINT: 0xa7c4b5, // 實車照鼠尾草薄荷綠（預設）
  WHITE: 0xf2f4f7, // 極光白
} as const;

interface SmokeParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

/**
 * Connects `createFoxtronBriaRig()` to `CarPhysics`:
 * - Default white body with `togglePaintColor()` (Key C) to switch to deep green.
 * - Updates `frontLeftSteer` / `frontRightSteer`, spins all 4 wheels, drives `setBrakeIntensity()` on brake or drift.
 * - Reserves `loadBriaGlbOverride(url)` for future `.glb` model drop-in replacement.
 */
export class CarVisualController {
  public readonly rig: CarRig;

  private isWhitePaint = false;
  private glbOverrideGroup: THREE.Group | null = null;
  private glbFrontWheels: THREE.Object3D[] = [];
  private glbAllWheels: THREE.Object3D[] = [];

  private readonly rearWheelOffsets: [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(-0.88, 0.08, 1.34),
    new THREE.Vector3(0.88, 0.08, 1.34),
  ];

  // Smoke particle pool (world space)
  private readonly smokeGroup = new THREE.Group();
  private readonly smokePool: SmokeParticle[] = [];
  private smokeSpawnTimer = 0;

  // Skid marks (world space instanced quads)
  private readonly maxSkidMarks = 520;
  private readonly skidMesh: THREE.InstancedMesh;
  private skidCursor = 0;
  private skidTimer = 0;

  // Reusable scratch objects (zero GC in render loop)
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpDummy = new THREE.Object3D();
  private readonly tmpLook = new THREE.Vector3();

  constructor(scene: THREE.Scene, options?: CarModelOptions) {
    this.rig = createFoxtronBriaRig({
      bodyColor: BRIA_COLORS.SAGE_MINT,
      ...options,
    });
    this.rig.root.name = 'FoxtronBria';
    scene.add(this.rig.root);

    // Initialize smoke particle pool
    this.smokeGroup.name = 'TireSmoke';
    scene.add(this.smokeGroup);
    const smokeGeo = new THREE.DodecahedronGeometry(0.28, 0);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdce4ec,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      this.smokeGroup.add(mesh);
      this.smokePool.push({
        mesh,
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 0.65,
        active: false,
      });
    }

    // Initialize pavement drift skid marks (InstancedMesh)
    const skidGeo = new THREE.PlaneGeometry(0.28, 0.72);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x15171a,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.maxSkidMarks);
    this.skidMesh.frustumCulled = false;
    this.tmpDummy.scale.set(0, 0, 0);
    this.tmpDummy.updateMatrix();
    for (let i = 0; i < this.maxSkidMarks; i++) {
      this.skidMesh.setMatrixAt(i, this.tmpDummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.skidMesh);
  }

  /**
   * Toggle between signature Sage Mint (photo color) and Pearl White (bound to Key C).
   * Returns the human-readable label of the active paint.
   */
  public togglePaintColor(): string {
    this.isWhitePaint = !this.isWhitePaint;
    this.rig.setBodyColor(this.isWhitePaint ? BRIA_COLORS.WHITE : BRIA_COLORS.SAGE_MINT);
    return this.isWhitePaint ? '極光白' : '鼠尾草薄荷綠';
  }

  /**
   * Reserved drop-in `.glb` model override interface.
   * Loads an external GLB/GLTF car, normalizes length (~4.25m) & grounds bottom to Y = 0,
   * hides the procedural Foxtron Bria mesh, and auto-binds wheel nodes if named accordingly.
   */
  public async loadBriaGlbOverride(
    url: string,
    options?: { targetLength?: number; rotateY?: number }
  ): Promise<void> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    const model = gltf.scene;

    if (options?.rotateY) {
      model.rotation.y = options.rotateY;
    }

    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetLen = options?.targetLength ?? 4.25;
    const longestAxis = Math.max(size.x, size.z, 0.001);
    model.scale.multiplyScalar(targetLen / longestAxis);

    model.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= scaledBox.min.y;

    this.glbFrontWheels = [];
    this.glbAllWheels = [];
    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
      const lower = obj.name.toLowerCase();
      if (lower.includes('wheel') || lower.includes('tire')) {
        this.glbAllWheels.push(obj);
        if (lower.includes('front') || lower.includes('fl') || lower.includes('fr')) {
          this.glbFrontWheels.push(obj);
        }
      }
    });

    // Hide procedural Bria parts and mount GLB override
    this.rig.bodyGroup.visible = false;
    this.rig.frontLeftSteer.visible = false;
    this.rig.frontRightSteer.visible = false;
    this.rig.wheels.rl.visible = false;
    this.rig.wheels.rr.visible = false;

    if (this.glbOverrideGroup) {
      this.rig.root.remove(this.glbOverrideGroup);
    }
    this.glbOverrideGroup = new THREE.Group();
    this.glbOverrideGroup.name = 'BriaGlbOverride';
    this.glbOverrideGroup.add(model);
    this.rig.root.add(this.glbOverrideGroup);

    // Update rear tire smoke/skid emitter offsets to match GLB dimensions
    const halfW = Math.min(0.92, (scaledBox.max.x - scaledBox.min.x) * 0.44);
    const rearZ = (scaledBox.max.z - scaledBox.min.z) * 0.31;
    this.rearWheelOffsets[0].set(-halfW, 0.08, rearZ);
    this.rearWheelOffsets[1].set(halfW, 0.08, rearZ);
  }

  public update(dt: number, state: CarState): void {
    // Sync root transform
    this.rig.root.position.copy(state.position);
    this.rig.root.quaternion.copy(state.quaternion);

    // Subtle body roll & pitch suspension feel
    const targetRoll = THREE.MathUtils.clamp(-state.steerAngle * state.speedAbs * 0.008, -0.09, 0.09);
    const targetPitch = state.isBraking ? 0.032 : -Math.min(0.02, state.speedAbs * 0.0005);
    const tiltTarget = this.glbOverrideGroup ?? this.rig.bodyGroup;
    tiltTarget.rotation.z += (targetRoll - tiltTarget.rotation.z) * Math.min(1, dt * 10);
    tiltTarget.rotation.x += (targetPitch - tiltTarget.rotation.x) * Math.min(1, dt * 8);

    // Front wheel steering
    this.rig.frontLeftSteer.rotation.y = state.steerAngle;
    this.rig.frontRightSteer.rotation.y = state.steerAngle;
    for (let i = 0; i < this.glbFrontWheels.length; i++) {
      this.glbFrontWheels[i].rotation.y = state.steerAngle;
    }

    // Wheel spin (radius = 0.36m)
    const spinDelta = (state.speed / 0.36) * dt;
    this.rig.wheels.fl.rotation.x -= spinDelta;
    this.rig.wheels.fr.rotation.x -= spinDelta;
    this.rig.wheels.rl.rotation.x -= spinDelta;
    this.rig.wheels.rr.rotation.x -= spinDelta;
    for (let i = 0; i < this.glbAllWheels.length; i++) {
      this.glbAllWheels[i].rotation.x -= spinDelta;
    }

    // Brake light glow on braking OR drifting
    const brakeIntensity = state.isBraking ? 1.0 : state.isDrifting ? 0.85 : 0.0;
    this.rig.setBrakeIntensity(brakeIntensity);

    // Drift smoke & skid marks
    this.updateDriftEffects(dt, state);
  }

  private updateDriftEffects(dt: number, state: CarState): void {
    if (state.isDrifting && state.speedAbs > 8) {
      this.smokeSpawnTimer += dt;
      if (this.smokeSpawnTimer >= 0.035) {
        this.smokeSpawnTimer = 0;
        for (let w = 0; w < 2; w++) {
          this.spawnSmoke(this.rearWheelOffsets[w], state);
        }
      }

      this.skidTimer += dt;
      if (this.skidTimer >= 0.025) {
        this.skidTimer = 0;
        for (let w = 0; w < 2; w++) {
          this.stampSkidMark(this.rearWheelOffsets[w], state);
        }
      }
    }

    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const progress = p.life / p.maxLife;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.velocity.multiplyScalar(0.95);
      p.mesh.scale.setScalar(0.6 + progress * 2.2);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - progress) * 0.42;
    }
  }

  private spawnSmoke(localOffset: THREE.Vector3, state: CarState): void {
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.48 + Math.random() * 0.25;

      this.tmpPos.copy(localOffset).applyQuaternion(state.quaternion).add(state.position);
      p.mesh.position.copy(this.tmpPos);
      p.mesh.scale.setScalar(0.55);
      p.mesh.visible = true;

      p.velocity
        .set((Math.random() - 0.5) * 1.4, 1.1 + Math.random() * 0.8, (Math.random() - 0.5) * 1.4)
        .addScaledVector(state.velocity, 0.12);
      return;
    }
  }

  private stampSkidMark(localOffset: THREE.Vector3, state: CarState): void {
    this.tmpPos.copy(localOffset).applyQuaternion(state.quaternion).add(state.position);
    this.tmpPos.addScaledVector(state.up, -0.02);

    this.tmpDummy.position.copy(this.tmpPos);
    this.tmpDummy.up.copy(state.up);
    this.tmpLook.copy(this.tmpPos).add(state.velocity);
    this.tmpDummy.lookAt(this.tmpLook);
    this.tmpDummy.scale.set(1, 1, 1);
    this.tmpDummy.updateMatrix();

    this.skidMesh.setMatrixAt(this.skidCursor, this.tmpDummy.matrix);
    this.skidCursor = (this.skidCursor + 1) % this.maxSkidMarks;
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }
}
