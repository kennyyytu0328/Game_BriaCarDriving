import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BikeRig, createGiantRoadBikeRig } from './bikeModel';
import { WHEEL } from './bria/shape';
import { CarModelOptions, CarRig, createFoxtronBriaRig } from './carModel';
import { CarState, VehicleType } from './carPhysics';
import { createMgHsRig } from './mgHsModel';
import { WHEEL as MGHS_WHEEL } from './mghs/shape';
import {
  COURIER_OUTFITS,
  CYCLIST_OUTFITS,
  hasRider,
  loadOutfitIndex,
  outfitsFor,
  type RiderVehicle,
  saveOutfitIndex,
} from './outfits';
import { createSportScooterRig, SCOOTER_REAR_Z, ScooterRig } from './scooterModel';

export const BRIA_COLORS = {
  SAGE_MINT: 0xa7c4b5, // 實車照鼠尾草薄荷綠（預設）
  WHITE: 0xf2f4f7, // 極光白
} as const;

export const MGHS_COLORS = {
  GUNMETAL: 0x565a62, // 實車照電幻鐵灰（預設）
  PEARL_WHITE: 0xf0f2f5, // 珍珠白
} as const;

interface SmokeParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

/**
 * Unified 3-Vehicle Visual Controller:
 * 1. Foxtron Bria (default hero car, with `loadBriaGlbOverride(url)` hook)
 * 2. MG HS (Metallic Gunmetal Sport SUV with split 3D LED taillights & dual chrome exhausts)
 * 3. GIANT Aero Carbon Road Bike + Sculpted Animated Cyclist
 *
 * Press `V` to cycle vehicles seamlessly, `C` to switch paint/team livery!
 */
export class CarVisualController {
  public readonly rig: CarRig;
  public readonly mgHsRig: CarRig;
  public readonly bikeRig: BikeRig;
  public readonly scooterRig: ScooterRig;

  private activeVehicle: VehicleType = 'bria';
  private isBriaWhite = false;
  private isMgHsWhite = false;
  private isBikeAltTheme = false;
  private isScooterWhite = false;
  private readonly outfitIndex: Record<RiderVehicle, number> = { bike: 0, scooter: 0 };

  private glbOverrideGroup: THREE.Group | null = null;
  private glbFrontWheels: THREE.Object3D[] = [];
  private glbAllWheels: THREE.Object3D[] = [];

  private readonly briaRearWheelOffsets: [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(-WHEEL.x, 0.08, WHEEL.rearZ),
    new THREE.Vector3(WHEEL.x, 0.08, WHEEL.rearZ),
  ];
  private readonly mgHsRearWheelOffsets: [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(-MGHS_WHEEL.x, 0.08, MGHS_WHEEL.rearZ),
    new THREE.Vector3(MGHS_WHEEL.x, 0.08, MGHS_WHEEL.rearZ),
  ];
  private readonly bikeRearWheelOffset = new THREE.Vector3(0, 0.06, 0.49);
  private readonly scooterRearWheelOffset = new THREE.Vector3(0, 0.07, SCOOTER_REAR_Z);

  // Smoke / dust particle pool (world space)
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
    // 1. Foxtron Bria
    this.rig = createFoxtronBriaRig({
      bodyColor: BRIA_COLORS.SAGE_MINT,
      ...options,
    });
    this.rig.root.name = 'FoxtronBria';
    scene.add(this.rig.root);

    // 2. MG HS (hidden until switched via Key V)
    this.mgHsRig = createMgHsRig({
      bodyColor: MGHS_COLORS.GUNMETAL,
    });
    this.mgHsRig.root.visible = false;
    scene.add(this.mgHsRig.root);

    // 3. GIANT Aero Carbon Road Bike + Cyclist (hidden until switched via Key V)
    this.bikeRig = createGiantRoadBikeRig();
    this.bikeRig.root.visible = false;
    scene.add(this.bikeRig.root);

    // 4. Yamaha Sport Scooter + Rider (hidden until switched via Key V)
    this.scooterRig = createSportScooterRig();
    this.scooterRig.root.visible = false;
    scene.add(this.scooterRig.root);
    for (const vehicle of ['bike', 'scooter'] as const) {
      const saved = loadOutfitIndex(vehicle);
      if (saved > 0) this.applyOutfit(vehicle, saved);
    }

    // Initialize smoke/dust particle pool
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
    const skidGeo = new THREE.PlaneGeometry(0.26, 0.72);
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

  public getVehicleType(): VehicleType {
    return this.activeVehicle;
  }

  public getVehicleLabel(): string {
    if (this.activeVehicle === 'mghs') return 'MG HS';
    if (this.activeVehicle === 'bike') return 'GIANT 公路車';
    if (this.activeVehicle === 'scooter') return 'YAMAHA 機車';
    return 'Foxtron Bria';
  }

  public setVehicleType(type: VehicleType): void {
    this.activeVehicle = type;
    this.rig.root.visible = type === 'bria';
    this.mgHsRig.root.visible = type === 'mghs';
    this.bikeRig.root.visible = type === 'bike';
    this.scooterRig.root.visible = type === 'scooter';
  }

  public clearEffects(): void {
    this.tmpDummy.scale.set(0, 0, 0);
    this.tmpDummy.updateMatrix();
    for (let i = 0; i < this.maxSkidMarks; i++) {
      this.skidMesh.setMatrixAt(i, this.tmpDummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidCursor = 0;
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      p.active = false;
      p.mesh.visible = false;
    }
  }

  public toggleVehicle(): VehicleType {
    const order: VehicleType[] = ['bria', 'mghs', 'bike', 'scooter'];
    const next = order[(order.indexOf(this.activeVehicle) + 1) % order.length];
    this.setVehicleType(next);
    return next;
  }

  /**
   * Returns true if the active vehicle is currently using its alternate paint/livery.
   */
  public isAltPaint(type: VehicleType = this.activeVehicle): boolean {
    if (type === 'scooter') return this.isScooterWhite;
    if (type === 'bike') return this.isBikeAltTheme;
    if (type === 'mghs') return this.isMgHsWhite;
    return this.isBriaWhite;
  }

  /**
   * Directly sets primary (false) or alternate (true) paint/team theme for active vehicle.
   */
  public setPaintAlt(isAlt: boolean): string {
    if (this.activeVehicle === 'scooter') {
      this.isScooterWhite = isAlt;
      this.scooterRig.setThemeColor(this.isScooterWhite);
      return this.isScooterWhite ? 'YAMAHA 珍珠白' : 'YAMAHA 銀灰';
    }
    if (this.activeVehicle === 'bike') {
      this.isBikeAltTheme = isAlt;
      this.bikeRig.setThemeColor(this.isBikeAltTheme);
      return this.isBikeAltTheme ? 'GIANT TCR 消光碳纖黑・膚邊胎' : 'GIANT TCR 冰川藍灰金屬漆';
    }
    if (this.activeVehicle === 'mghs') {
      this.isMgHsWhite = isAlt;
      this.mgHsRig.setBodyColor(
        this.isMgHsWhite ? MGHS_COLORS.PEARL_WHITE : MGHS_COLORS.GUNMETAL
      );
      return this.isMgHsWhite ? 'MG HS 珍珠白' : 'MG HS 電幻鐵灰';
    }
    this.isBriaWhite = isAlt;
    this.rig.setBodyColor(this.isBriaWhite ? BRIA_COLORS.WHITE : BRIA_COLORS.SAGE_MINT);
    return this.isBriaWhite ? 'FOXTRON BRIA 極光白' : 'FOXTRON BRIA 鼠尾草薄荷綠';
  }

  /** Outfit index of the active vehicle's rider (0 for cars). */
  public getOutfitIndex(): number {
    return hasRider(this.activeVehicle) ? this.outfitIndex[this.activeVehicle] : 0;
  }

  /** Dresses the active vehicle's rider and remembers the choice; returns its name, or null for cars. */
  public setOutfit(index: number): string | null {
    const vehicle = this.activeVehicle;
    const outfit = outfitsFor(vehicle)[index];
    if (!hasRider(vehicle) || !outfit) return null;
    this.applyOutfit(vehicle, index);
    saveOutfitIndex(vehicle, index);
    return outfit.name;
  }

  public cycleOutfit(): string | null {
    const count = outfitsFor(this.activeVehicle).length;
    return count ? this.setOutfit((this.getOutfitIndex() + 1) % count) : null;
  }

  private applyOutfit(vehicle: RiderVehicle, index: number): void {
    this.outfitIndex[vehicle] = index;
    if (vehicle === 'bike') this.bikeRig.setKit(CYCLIST_OUTFITS[index].kit);
    else this.scooterRig.setRiderTint(COURIER_OUTFITS[index].tint);
  }

  /**
   * Toggle paint/team theme for whichever vehicle is currently active (bound to Key C).
   */
  public togglePaintColor(): string {
    return this.setPaintAlt(!this.isAltPaint());
  }

  /**
   * Reserved drop-in `.glb` model override interface for Foxtron Bria.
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

    if (this.glbOverrideGroup) {
      this.rig.root.remove(this.glbOverrideGroup);
    }
    // Hide the whole built-in car: body, wheels, calipers and contact shadow
    for (const part of this.rig.root.children) {
      part.visible = false;
    }
    this.glbOverrideGroup = new THREE.Group();
    this.glbOverrideGroup.name = 'BriaGlbOverride';
    this.glbOverrideGroup.add(model);
    this.rig.root.add(this.glbOverrideGroup);

    const halfW = Math.min(0.92, (scaledBox.max.x - scaledBox.min.x) * 0.44);
    const rearZ = (scaledBox.max.z - scaledBox.min.z) * 0.31;
    this.briaRearWheelOffsets[0].set(-halfW, 0.08, rearZ);
    this.briaRearWheelOffsets[1].set(halfW, 0.08, rearZ);
  }

  private updateCarRig(
    rig: CarRig,
    dt: number,
    state: CarState,
    wheelRadius: number,
    brakeIntensity: number,
    overrideTiltTarget?: THREE.Object3D
  ): void {
    rig.root.position.copy(state.position);
    rig.root.quaternion.copy(state.quaternion);

    const targetRoll = THREE.MathUtils.clamp(-state.steerAngle * state.speedAbs * 0.0085, -0.095, 0.095);
    const targetPitch = state.isBraking ? 0.032 : -Math.min(0.02, state.speedAbs * 0.0005);
    const tiltTarget = overrideTiltTarget ?? rig.bodyGroup;
    tiltTarget.rotation.z += (targetRoll - tiltTarget.rotation.z) * Math.min(1, dt * 10);
    tiltTarget.rotation.x += (targetPitch - tiltTarget.rotation.x) * Math.min(1, dt * 8);

    rig.frontLeftSteer.rotation.y = state.steerAngle;
    rig.frontRightSteer.rotation.y = state.steerAngle;

    const spinDelta = (state.speed / wheelRadius) * dt;
    rig.wheels.fl.rotation.x -= spinDelta;
    rig.wheels.fr.rotation.x -= spinDelta;
    rig.wheels.rl.rotation.x -= spinDelta;
    rig.wheels.rr.rotation.x -= spinDelta;

    rig.setBrakeIntensity(brakeIntensity);
  }

  public update(dt: number, state: CarState): void {
    const brakeIntensity = state.isBraking ? 1.0 : state.isDrifting ? 0.85 : 0.0;

    if (state.vehicleType === 'bike') {
      this.bikeRig.root.position.copy(state.position);
      this.bikeRig.root.quaternion.copy(state.quaternion);
      this.bikeRig.setBrakeIntensity(brakeIntensity);
      this.bikeRig.updateAnimation(
        dt,
        state.speed,
        state.steerAngle,
        state.isPedaling,
        state.leanAngle,
        state.activeBikePose
      );
    } else if (state.vehicleType === 'scooter') {
      this.scooterRig.root.position.copy(state.position);
      this.scooterRig.root.quaternion.copy(state.quaternion);
      this.scooterRig.setBrakeIntensity(brakeIntensity);
      this.scooterRig.updateAnimation(dt, state.speed, state.steerAngle, state.leanAngle);
    } else if (state.vehicleType === 'mghs') {
      this.updateCarRig(this.mgHsRig, dt, state, MGHS_WHEEL.radius, brakeIntensity);
    } else {
      this.updateCarRig(
        this.rig,
        dt,
        state,
        0.36,
        brakeIntensity,
        this.glbOverrideGroup ?? this.rig.bodyGroup
      );
      for (let i = 0; i < this.glbFrontWheels.length; i++) {
        this.glbFrontWheels[i].rotation.y = state.steerAngle;
      }
      const spinDelta = (state.speed / 0.36) * dt;
      for (let i = 0; i < this.glbAllWheels.length; i++) {
        this.glbAllWheels[i].rotation.x -= spinDelta;
      }
    }

    this.updateDriftEffects(dt, state);
  }

  private updateDriftEffects(dt: number, state: CarState): void {
    const isBike = state.vehicleType === 'bike';
    const isScooter = state.vehicleType === 'scooter';
    const isTwoWheeler = isBike || isScooter;
    const minEffectSpeed = isTwoWheeler ? 6.5 : 8.0;
    const carOffsets =
      state.vehicleType === 'mghs' ? this.mgHsRearWheelOffsets : this.briaRearWheelOffsets;
    const twoWheelOffset = isScooter ? this.scooterRearWheelOffset : this.bikeRearWheelOffset;

    if (state.isDrifting && state.speedAbs > minEffectSpeed) {
      this.smokeSpawnTimer += dt;
      if (this.smokeSpawnTimer >= 0.035) {
        this.smokeSpawnTimer = 0;
        if (isTwoWheeler) {
          this.spawnSmoke(twoWheelOffset, state, isScooter ? 0.85 : 0.72);
        } else {
          for (let w = 0; w < 2; w++) {
            this.spawnSmoke(carOffsets[w], state, 1.0);
          }
        }
      }

      this.skidTimer += dt;
      if (this.skidTimer >= 0.025) {
        this.skidTimer = 0;
        if (isTwoWheeler) {
          this.stampSkidMark(twoWheelOffset, state, 0.35);
        } else {
          for (let w = 0; w < 2; w++) {
            this.stampSkidMark(carOffsets[w], state, 1.0);
          }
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
      p.mesh.scale.setScalar(0.55 + progress * 2.1);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - progress) * 0.42;
    }
  }

  private spawnSmoke(localOffset: THREE.Vector3, state: CarState, scaleMult: number): void {
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.48 + Math.random() * 0.25;

      this.tmpPos.copy(localOffset).applyQuaternion(state.quaternion).add(state.position);
      p.mesh.position.copy(this.tmpPos);
      p.mesh.scale.setScalar(0.5 * scaleMult);
      p.mesh.visible = true;

      p.velocity
        .set((Math.random() - 0.5) * 1.4, 1.0 + Math.random() * 0.7, (Math.random() - 0.5) * 1.4)
        .addScaledVector(state.velocity, 0.12);
      return;
    }
  }

  private stampSkidMark(localOffset: THREE.Vector3, state: CarState, widthScale: number): void {
    this.tmpPos.copy(localOffset).applyQuaternion(state.quaternion).add(state.position);
    this.tmpPos.addScaledVector(state.up, -0.02);

    this.tmpDummy.position.copy(this.tmpPos);
    this.tmpDummy.up.copy(state.up);
    this.tmpLook.copy(this.tmpPos).add(state.velocity);
    this.tmpDummy.lookAt(this.tmpLook);
    this.tmpDummy.scale.set(widthScale, 1, 1);
    this.tmpDummy.updateMatrix();

    this.skidMesh.setMatrixAt(this.skidCursor, this.tmpDummy.matrix);
    this.skidCursor = (this.skidCursor + 1) % this.maxSkidMarks;
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }
}
