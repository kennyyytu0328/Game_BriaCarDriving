import * as THREE from 'three';

export interface CarModelOptions {
  bodyColor?: number;       // 預設可改為你偏好的墨綠/深綠或照片白
  trimColor?: number;       // 防刮飾板 / C柱深灰
  accentColor?: number;     // 下保桿飾條
  enableUnderglow?: boolean;
}

export interface CarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheels: {
    fl: THREE.Object3D;
    fr: THREE.Object3D;
    rl: THREE.Object3D;
    rr: THREE.Object3D;
  };
  brakeMaterial: THREE.MeshStandardMaterial;
  headlightMaterial: THREE.MeshStandardMaterial;
  setBrakeIntensity: (amount: number) => void;
  setBodyColor: (hex: number) => void;
}

export function createFoxtronBriaRig(options: CarModelOptions = {}): CarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

 const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: options.bodyColor ?? 0x9bb5a3, // 鼠尾草綠／薄荷灰綠
    metalness: 0.25,
    roughness: 0.32,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const trimMaterial = new THREE.MeshStandardMaterial({
    color: options.trimColor ?? 0x22262b,
    metalness: 0.15,
    roughness: 0.72,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xcfd6dc,
    metalness: 0.7,
    roughness: 0.25,
  });

  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x12161b,
    metalness: 0.85,
    roughness: 0.12,
  });

  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdff4ff,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const brakeMaterial = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xff1111,
    emissiveIntensity: 0.8,
    roughness: 0.3,
  });

  // 1. 下車身與跨界輪廓（局部座標：車頭 -Z，車尾 +Z，地面 Y=0）
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.56, 4.25), bodyMaterial);
  lowerBody.position.set(0, 0.62, 0);
  lowerBody.castShadow = true;
  bodyGroup.add(lowerBody);

  // 2. 側裙與下護板
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 3.95), trimMaterial);
  skirt.position.set(0, 0.34, 0.04);
  bodyGroup.add(skirt);

  // 3. 駕駛艙與傾斜車頂（簡化掀背／SUV 折線）
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.54, 2.25), glassMaterial);
  cabin.position.set(0, 1.12, 0.18);
  cabin.rotation.x = -0.05;
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // 雙色黑頂（配合實車照的深色玻璃車頂）
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.54, 0.1, 1.75),
    new THREE.MeshStandardMaterial({
      color: 0x161a1d,
      metalness: 0.4,
      roughness: 0.15,
    }),
  );
  roof.position.set(0, 1.38, 0.26);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // 4. 車頭貫穿式日行燈帶、下氣壩與銀飾條
  const frontLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.06, 0.08), headlightMaterial);
  frontLightBar.position.set(0, 0.84, -2.13);
  bodyGroup.add(frontLightBar);

  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 0.1), trimMaterial);
  frontGrille.position.set(0, 0.48, -2.12);
  bodyGroup.add(frontGrille);

  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.04, 0.12), accentMaterial);
  frontLip.position.set(0, 0.33, -2.13);
  bodyGroup.add(frontLip);

  // 5. 車尾貫穿式燈帶與後擾流
  const rearLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.07, 0.08), brakeMaterial);
  rearLightBar.position.set(0, 0.88, 2.13);
  bodyGroup.add(rearLightBar);

  const rearSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 0.32), bodyMaterial);
  rearSpoiler.position.set(0, 1.36, 1.24);
  rearSpoiler.rotation.x = 0.18;
  bodyGroup.add(rearSpoiler);

  // 6. 後視鏡
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.16), bodyMaterial);
    mirror.position.set(side * 1.03, 1.02, -0.58);
    bodyGroup.add(mirror);
  }

  // 7. 四輪與前輪轉向 Pivot
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.85 });

  const rimGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.27, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x8d959e, metalness: 0.8, roughness: 0.25 });

  const makeWheel = (x: number, z: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.36, z);
    const tire = new THREE.Mesh(wheelGeo, wheelMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    pivot.add(tire, rim);
    return pivot;
  };

  const frontLeftSteer = new THREE.Group();
  frontLeftSteer.position.set(-0.88, 0.36, -1.36);
  const fl = makeWheel(0, 0);
  fl.position.y = 0;
  frontLeftSteer.add(fl);

  const frontRightSteer = new THREE.Group();
  frontRightSteer.position.set(0.88, 0.36, -1.36);
  const fr = makeWheel(0, 0);
  fr.position.y = 0;
  frontRightSteer.add(fr);

  const rl = makeWheel(-0.88, 1.34);
  const rr = makeWheel(0.88, 1.34);

  root.add(frontLeftSteer, frontRightSteer, rl, rr);

  return {
    root,
    bodyGroup,
    frontLeftSteer,
    frontRightSteer,
    wheels: { fl, fr, rl, rr },
    brakeMaterial,
    headlightMaterial,
    setBrakeIntensity(amount: number) {
      const clamped = THREE.MathUtils.clamp(amount, 0, 1);
      brakeMaterial.emissiveIntensity = 0.7 + clamped * 3.2;
    },
    setBodyColor(hex: number) {
      bodyMaterial.color.setHex(hex);
    },
  };
}