import * as THREE from 'three';

export interface CarModelOptions {
  bodyColor?: number;       // 預設為實車照的鼠尾草薄荷綠 (0xa7c4b5)
  trimColor?: number;       // 防刮輪拱 / 側裙 / 飾板深灰黑
  accentColor?: number;     // 金屬飾條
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

function createLicensePlateTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5f7f9';
  ctx.fillRect(0, 0, 256, 112);

  // Subtle green top bar for Taiwan EV plate feel + crisp border
  ctx.fillStyle = '#2e7d4f';
  ctx.fillRect(0, 0, 256, 12);
  ctx.strokeStyle = '#22262a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 106);

  ctx.fillStyle = '#14181d';
  ctx.font = 'bold 48px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrilleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111418';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#272d34';
  ctx.lineWidth = 2;

  // Honeycomb / diamond mesh pattern
  const step = 12;
  for (let y = -step; y < 64 + step; y += step) {
    for (let x = -step; x < 128 + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y);
      ctx.lineTo(x + step, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper to extrude a 2D (z, y) side-view THREE.Shape along the X axis
 * so that local -Z is front, +Z is rear, +Y is up, and X is centered on 0.
 */
function extrudeSideProfile(
  shape: THREE.Shape,
  width: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments = 4
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 16,
  });

  // ExtrudeGeometry builds shape in (X, Y) and extrudes along +Z.
  // Center Z extrusion around 0, then rotateY(-PI/2) so shape X -> +Z (length) and extrusion Z -> -X (width).
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/**
 * Sculpted lower body geometry matching the Foxtron Bria's sleek aero crossover profile.
 */
function buildSculptedBodyGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Side profile in (z, y): front = -2.14, rear = +2.12
  s.moveTo(-2.06, 0.28);
  // Front lower chin & shark-nose bumper
  s.quadraticCurveTo(-2.18, 0.36, -2.18, 0.62);
  // Upper nose curving smoothly onto the low aero hood
  s.quadraticCurveTo(-2.16, 0.78, -1.90, 0.84);
  s.quadraticCurveTo(-1.45, 0.91, -1.06, 0.96);
  // Dynamic rising beltline along the doors
  s.lineTo(0.45, 1.03);
  s.quadraticCurveTo(1.38, 1.07, 1.88, 1.06);
  // Sculpted rear hatch lip & tail
  s.quadraticCurveTo(2.12, 1.02, 2.14, 0.84);
  s.quadraticCurveTo(2.16, 0.56, 2.08, 0.38);
  // Rear diffuser tuck & flat underbody
  s.lineTo(1.92, 0.27);
  s.lineTo(-2.06, 0.28);

  const geo = extrudeSideProfile(s, 1.56, 0.16, 0.11, 4);

  // Sculpt aerodynamic plan-view taper (rounded nose, tapered tail, gentle shoulder tumblehome)
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Front nose aerodynamic taper
    if (z < -1.35) {
      const t = THREE.MathUtils.clamp((-1.35 - z) / 0.92, 0, 1);
      x *= 1 - t * t * 0.16;
    }
    // Rear bumper taper
    if (z > 1.45) {
      const t = THREE.MathUtils.clamp((z - 1.45) / 0.80, 0, 1);
      x *= 1 - t * t * 0.13;
    }
    // Gentle inward shoulder curve above beltline
    if (y > 0.76) {
      const t = THREE.MathUtils.clamp((y - 0.76) / 0.45, 0, 1);
      x *= 1 - t * 0.08;
    }
    // Tuck lower rocker panel slightly inward for athletic stance
    if (y < 0.38) {
      const t = THREE.MathUtils.clamp((0.38 - y) / 0.20, 0, 1);
      x *= 1 - t * 0.06;
    }

    pos.setX(i, x);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted fastback panoramic greenhouse matching the Foxtron Bria's sleek coupe-SUV roofline.
 */
function buildGreenhouseGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Starts at base of raked windshield, arches over panoramic roof, slopes down fastback hatch
  s.moveTo(-1.12, 0.90);
  s.quadraticCurveTo(-0.72, 1.24, -0.26, 1.46);
  s.quadraticCurveTo(0.32, 1.53, 0.98, 1.44);
  s.quadraticCurveTo(1.48, 1.33, 1.92, 1.02);
  s.lineTo(1.86, 0.92);
  s.lineTo(-1.12, 0.90);

  const geo = extrudeSideProfile(s, 1.26, 0.12, 0.07, 4);

  // Strong modern crossover tumblehome (roof narrower than beltline) + windshield/rear taper
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const h = THREE.MathUtils.clamp((y - 0.90) / 0.62, 0, 1);
    x *= 1 - h * 0.22;

    if (z < -0.60) {
      const t = THREE.MathUtils.clamp((-0.60 - z) / 0.65, 0, 1);
      x *= 1 - t * 0.08;
    }
    if (z > 1.20) {
      const t = THREE.MathUtils.clamp((z - 1.20) / 0.80, 0, 1);
      x *= 1 - t * 0.14;
    }

    pos.setX(i, x);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Body-colored side roof arches (A-pillar to C-pillar) framing the black panoramic glass roof.
 */
function buildRoofArchGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.97, -1.06),
    new THREE.Vector3(0, 1.28, -0.60),
    new THREE.Vector3(0, 1.49, -0.15),
    new THREE.Vector3(0, 1.52, 0.45),
    new THREE.Vector3(0, 1.44, 1.06),
    new THREE.Vector3(0, 1.24, 1.58),
    new THREE.Vector3(0, 1.06, 1.88),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.055, 8, false);
}

/**
 * Detailed 5-twin-spoke dark gunmetal alloy wheel + rounded rubber tire.
 */
function buildAlloyWheelMesh(
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  hubMat: THREE.Material,
  discMat: THREE.Material,
  caliperMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();

  // Tire outer tread + rounded sidewalls
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Sidewall bevel rings
  const sidewallGeo = new THREE.TorusGeometry(0.30, 0.055, 10, 24);
  sidewallGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sidewallGeo, tireMat);
    sw.position.x = side * 0.095;
    wheel.add(sw);
  }

  // Outer alloy rim barrel
  const rimRingGeo = new THREE.TorusGeometry(0.245, 0.022, 8, 24);
  rimRingGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(rimRingGeo, rimMat);
    ring.position.x = side * 0.115;
    wheel.add(ring);
  }

  // Inner dark wheel barrel
  const barrelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.20, 18);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, discMat);
  wheel.add(barrel);

  // 5-twin-spoke sporty alloy spokes
  const spokeGeo = new THREE.BoxGeometry(0.032, 0.22, 0.026);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    for (const pairOffset of [-0.14, 0.14]) {
      const a = angle + pairOffset;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(0.112, Math.cos(a) * 0.12, Math.sin(a) * 0.12);
      spoke.rotation.x = a;
      wheel.add(spoke);

      const innerSpoke = spoke.clone();
      innerSpoke.position.x = -0.112;
      wheel.add(innerSpoke);
    }
  }

  // Center alloy hub cap
  const hubGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.255, 14);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, hubMat);
  wheel.add(hub);

  // Subtle brake caliper accent
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.06), caliperMat);
  caliper.position.set(0, 0.10, 0.11);
  wheel.add(caliper);

  return wheel;
}

export function createFoxtronBriaRig(options: CarModelOptions = {}): CarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Signature Foxtron Bria Sage Mint / Pale Celadon Green pearlescent paint
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: options.bodyColor ?? 0xa7c4b5,
    metalness: 0.28,
    roughness: 0.24,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });

  const trimMaterial = new THREE.MeshStandardMaterial({
    color: options.trimColor ?? 0x1a1d22,
    metalness: 0.22,
    roughness: 0.52,
  });

  const glossBlackMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0f1216,
    metalness: 0.35,
    roughness: 0.14,
    clearcoat: 0.9,
  });

  const grilleMaterial = new THREE.MeshStandardMaterial({
    map: createGrilleTexture(),
    roughness: 0.65,
    metalness: 0.2,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xd8dfe5,
    metalness: 0.78,
    roughness: 0.2,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0d141c,
    metalness: 0.25,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f7ff,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  const brakeMaterial = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1111,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  // 1. Sculpted Main Crossover Body
  const mainBody = new THREE.Mesh(buildSculptedBodyGeometry(), bodyMaterial);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  // 2. Sculpted Fastback Panoramic Glass Cabin
  const cabin = new THREE.Mesh(buildGreenhouseGeometry(), glassMaterial);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  bodyGroup.add(cabin);

  // Body-colored A-to-C pillar roof arches flanking the black panoramic glass roof
  const archGeo = buildRoofArchGeometry();
  for (const side of [-1, 1]) {
    const arch = new THREE.Mesh(archGeo, bodyMaterial);
    arch.position.x = side * 0.61;
    arch.scale.set(1.15, 1, 1);
    arch.castShadow = true;
    bodyGroup.add(arch);
  }

  // 3. Signature Foxtron Bria Front Fascia
  // Full-width gloss-black visor housing across the nose
  const visorBar = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.11, 0.14), glossBlackMaterial);
  visorBar.position.set(0, 0.75, -2.19);
  bodyGroup.add(visorBar);

  // Sleek full-width white LED DRL light bar
  const frontLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.036, 0.05), headlightMaterial);
  frontLightBar.position.set(0, 0.76, -2.25);
  bodyGroup.add(frontLightBar);

  // Recessed angular LED projector headlights under outer ends of DRL bar
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.12), glossBlackMaterial);
    housing.position.set(side * 0.66, 0.65, -2.18);
    housing.rotation.y = side * -0.18;
    bodyGroup.add(housing);

    const projector = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.05), headlightMaterial);
    projector.position.set(side * 0.68, 0.66, -2.23);
    projector.rotation.y = side * -0.18;
    bodyGroup.add(projector);
  }

  // Trapezoidal black honeycomb lower front air intake grille
  const lowerGrille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.25, 0.12), grilleMaterial);
  lowerGrille.position.set(0, 0.39, -2.18);
  lowerGrille.rotation.x = 0.12;
  bodyGroup.add(lowerGrille);

  // Sharp dark lower chin splitter lip
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 0.16), trimMaterial);
  frontSplitter.position.set(0, 0.25, -2.18);
  bodyGroup.add(frontSplitter);

  // Center front subtle silver emblem bar
  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.02), accentMaterial);
  emblem.position.set(0, 0.60, -2.26);
  bodyGroup.add(emblem);

  // Taiwanese EV License Plate (front & rear)
  const plateMat = new THREE.MeshStandardMaterial({
    map: createLicensePlateTexture('EBH-9253'),
    roughness: 0.35,
  });
  const plateGeo = new THREE.BoxGeometry(0.38, 0.16, 0.02);
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, 0.37, -2.26);
  frontPlate.rotation.x = 0.08;
  bodyGroup.add(frontPlate);

  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, 0.56, 2.24);
  bodyGroup.add(rearPlate);

  // 4. Gloss-Black Wheel Arch Claddings & Sculpted Side Skirts
  const archRingGeo = new THREE.TorusGeometry(0.42, 0.048, 8, 18, Math.PI * 1.06);
  archRingGeo.rotateY(Math.PI / 2);

  const wheelArchPositions: [number, number][] = [
    [-0.90, -1.36],
    [0.90, -1.36],
    [-0.90, 1.34],
    [0.90, 1.34],
  ];
  for (const [ax, az] of wheelArchPositions) {
    const fenderArch = new THREE.Mesh(archRingGeo, glossBlackMaterial);
    fenderArch.position.set(ax, 0.36, az);
    fenderArch.rotation.x = -0.03;
    bodyGroup.add(fenderArch);
  }

  // Dark side rocker skirts connecting front and rear wheel arches
  const sideSkirtGeo = new THREE.BoxGeometry(0.09, 0.13, 2.15);
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(sideSkirtGeo, trimMaterial);
    skirt.position.set(side * 0.91, 0.27, -0.01);
    bodyGroup.add(skirt);
  }

  // 5. Sleek Sculpted Side Mirrors (body-colored cap + dark stem)
  for (const side of [-1, 1]) {
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), glossBlackMaterial);
    mirrorStem.position.set(side * 0.89, 1.01, -0.62);
    bodyGroup.add(mirrorStem);

    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.15), bodyMaterial);
    mirrorCap.position.set(side * 0.99, 1.04, -0.58);
    mirrorCap.rotation.y = side * -0.15;
    mirrorCap.castShadow = true;
    bodyGroup.add(mirrorCap);
  }

  // 6. Rear Fascia: Full-Width LED Taillight Bar, Fastback Roof Spoiler & Diffuser
  const rearVisor = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.11, 0.10), glossBlackMaterial);
  rearVisor.position.set(0, 0.91, 2.18);
  bodyGroup.add(rearVisor);

  const rearLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.048, 0.05), brakeMaterial);
  rearLightBar.position.set(0, 0.91, 2.23);
  bodyGroup.add(rearLightBar);

  // Integrated fastback roof rear spoiler
  const rearSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.28), glossBlackMaterial);
  rearSpoiler.position.set(0, 1.41, 1.38);
  rearSpoiler.rotation.x = 0.22;
  rearSpoiler.castShadow = true;
  bodyGroup.add(rearSpoiler);

  // Rear dark aero diffuser
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.16, 0.18), trimMaterial);
  rearDiffuser.position.set(0, 0.30, 2.12);
  bodyGroup.add(rearDiffuser);

  // 7. Four Detailed 5-Twin-Spoke Alloy Wheels & Front Steering Pivots
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.86 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x707882,
    metalness: 0.82,
    roughness: 0.22,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7de,
    metalness: 0.85,
    roughness: 0.2,
  });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x2a2f35, metalness: 0.6, roughness: 0.5 });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ad,
    metalness: 0.7,
    roughness: 0.3,
  });

  const makeWheel = () => buildAlloyWheelMesh(tireMat, rimMat, hubMat, discMat, caliperMat);

  const frontLeftSteer = new THREE.Group();
  frontLeftSteer.position.set(-0.88, 0.36, -1.36);
  const fl = makeWheel();
  frontLeftSteer.add(fl);

  const frontRightSteer = new THREE.Group();
  frontRightSteer.position.set(0.88, 0.36, -1.36);
  const fr = makeWheel();
  frontRightSteer.add(fr);

  const rl = makeWheel();
  rl.position.set(-0.88, 0.36, 1.34);

  const rr = makeWheel();
  rr.position.set(0.88, 0.36, 1.34);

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
      brakeMaterial.emissiveIntensity = 0.75 + clamped * 3.4;
    },
    setBodyColor(hex: number) {
      bodyMaterial.color.setHex(hex);
    },
  };
}
