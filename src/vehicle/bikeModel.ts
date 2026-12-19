import * as THREE from 'three';

export interface BikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  frontSteer: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  crankGroup: THREE.Group;
  setBrakeIntensity: (amount: number) => void;
  setThemeColor: (isAlt: boolean) => void;
  updateAnimation: (
    dt: number,
    speed: number,
    steerAngle: number,
    isPedaling: boolean,
    leanAngle: number
  ) => void;
}

/**
 * Helper to create a tapered, optionally aero-flattened tube connecting point A to point B.
 */
function createAeroTube(
  a: THREE.Vector3,
  b: THREE.Vector3,
  rBottom: number,
  rTop: number,
  material: THREE.Material,
  aeroScaleX = 1.0,
  radialSegments = 10
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegments);
  if (aeroScaleX !== 1.0) {
    geo.scale(aeroScaleX, 1, 1.15);
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

/**
 * Crisp white "GIANT" down-tube logo texture.
 */
function createGiantLogoTexture(darkText = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = darkText ? '#1a1e24' : '#f1f5f9';
  ctx.font = 'italic 900 44px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GIANT', 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * High-detail pro cycling jersey texture (wrapped seamlessly around sculpted torso):
 * matte black aero fabric, subtle gold contour lines, golden shoulder badge & crisp 3 rear pockets.
 */
function createJerseyTexture(altTheme = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const base = altTheme ? '#edf1f5' : '#16191d';
  const accent = altTheme ? '#cc2424' : '#d6aa46';
  const subtle = altTheme ? 'rgba(204, 36, 36, 0.16)' : 'rgba(214, 170, 70, 0.18)';

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Aero mesh side-panel texture & topographic gold accent curves (matching illustration)
  ctx.strokeStyle = subtle;
  ctx.lineWidth = 4;
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(60 + i * 48, 130 + (i % 3) * 55, 34, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle spine zipper / aero center seam
  ctx.fillStyle = altTheme ? 'rgba(20,24,30,0.14)' : 'rgba(255,255,255,0.06)';
  ctx.fillRect(253, 0, 6, 512);

  // Horizontal golden/red waist band
  ctx.fillStyle = accent;
  ctx.fillRect(0, 326, 512, 12);

  // Upper back emblem shield + subtle "GIANT" back lettering
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(256, 84);
  ctx.lineTo(278, 100);
  ctx.lineTo(268, 124);
  ctx.lineTo(244, 124);
  ctx.lineTo(234, 100);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = altTheme ? '#1a1e24' : '#e0e6ec';
  ctx.font = 'italic 800 28px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GIANT', 256, 176);

  // Lower-back 3 pro cycling pockets with shadow seams & reflective piping
  const pocketFill = altTheme ? '#dfe5ec' : '#111316';
  const pocketBorder = altTheme ? '#9ca7b4' : '#32373f';
  for (let p = 0; p < 3; p++) {
    const px = 112 + p * 98;
    ctx.fillStyle = pocketFill;
    ctx.fillRect(px, 344, 90, 124);
    ctx.strokeStyle = pocketBorder;
    ctx.lineWidth = 4;
    ctx.strokeRect(px, 344, 90, 124);
    // Top reflective lip
    ctx.fillStyle = accent;
    ctx.fillRect(px + 10, 346, 70, 5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp vented white/black aero road helmet texture.
 */
function createHelmetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f4f7fa';
  ctx.fillRect(0, 0, 512, 256);

  // Aerodynamic sculpted black air-intake & exhaust vents
  ctx.fillStyle = '#181c21';
  for (let x = 28; x < 484; x += 56) {
    ctx.beginPath();
    ctx.roundRect(x, 34, 28, 92, 12);
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect(x + 14, 142, 26, 62, 10);
    ctx.fill();
  }

  // Gloss dark lower polycarbonate shell trim
  ctx.fillStyle = '#14171b';
  ctx.fillRect(0, 224, 512, 32);

  // Subtle reflective rear helmet safety strip
  ctx.fillStyle = '#e53935';
  ctx.fillRect(228, 228, 56, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * White ribbed aero cycling sock texture with gold/black cuff stripe.
 */
function createSockTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3f6f9';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#1a1d22';
  ctx.fillRect(0, 10, 128, 12);
  ctx.fillStyle = '#d6aa46';
  ctx.fillRect(0, 24, 128, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Detailed 700c deep-section carbon aero road wheel (radius = 0.345m)
 * with disc brake rotor, 16 fine crossed spokes, valve stem & glossy carbon rim decals!
 */
function buildRoadWheel(
  tireMat: THREE.Material,
  carbonRimMat: THREE.Material,
  decalMat: THREE.Material,
  spokeMat: THREE.Material,
  hubMat: THREE.Material,
  rotorMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();

  // Slim 700x28c rubber tire
  const tireGeo = new THREE.TorusGeometry(0.326, 0.022, 14, 36);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Deep-section 50mm aero carbon rim (ring)
  const rimGeo = new THREE.TorusGeometry(0.288, 0.026, 12, 36);
  rimGeo.rotateY(Math.PI / 2);
  rimGeo.scale(0.62, 1, 1);
  const rim = new THREE.Mesh(rimGeo, carbonRimMat);
  rim.castShadow = true;
  wheel.add(rim);

  // 3 glossy white/silver carbon rim decal arcs around circumference (looks awesome spinning!)
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const arcGeo = new THREE.TorusGeometry(0.288, 0.008, 6, 8, 0.42);
    arcGeo.rotateY(Math.PI / 2);
    const arcL = new THREE.Mesh(arcGeo, decalMat);
    arcL.position.x = -0.017;
    arcL.rotation.x = angle;
    const arcR = arcL.clone();
    arcR.position.x = 0.017;
    wheel.add(arcL, arcR);
  }

  // 16 fine bladed aero spokes
  const spokeGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.54, 4);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI;
    const sp = new THREE.Mesh(spokeGeo, spokeMat);
    sp.rotation.x = angle;
    wheel.add(sp);
  }

  // Center carbon/alloy hub + left-side 160mm disc brake rotor
  const hubGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.095, 14);
  hubGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubGeo, hubMat));

  const rotorGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.004, 20);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = -0.038;
  wheel.add(rotor);

  // Brass valve stem detail
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 6), hubMat);
  valve.position.set(0, 0.25, 0);
  wheel.add(valve);

  return wheel;
}

/**
 * Sculpted organic human torso mesh (rounded aero arched back, tapered waist, chest contours).
 */
function createSculptedTorsoGeometry(): THREE.BufferGeometry {
  // Lathe profile from hips (y=0) up to chest/shoulders (y=0.50)
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.115, 0.03),
    new THREE.Vector2(0.125, 0.12), // waist
    new THREE.Vector2(0.145, 0.25), // mid-back/ribcage
    new THREE.Vector2(0.165, 0.39), // upper back/latissimus
    new THREE.Vector2(0.145, 0.48), // collar/traps
    new THREE.Vector2(0.06, 0.52),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  // Flatten front-to-back into athletic human torso proportions & subtle arched spine
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    x *= 1.12;
    z *= 0.72;
    // Slight aero arch along the spine (+Z is back when torso is pitched forward)
    const arch = Math.sin((y / 0.52) * Math.PI) * 0.035;
    z += arch;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted muscular calf geometry (natural gastrocnemius curve tapering to slim ankle).
 */
function createSculptedCalfGeometry(len: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.032, -len * 0.5), // slim ankle
    new THREE.Vector2(0.037, -len * 0.22),
    new THREE.Vector2(0.052, len * 0.14), // athletic calf muscle peak
    new THREE.Vector2(0.048, len * 0.38),
    new THREE.Vector2(0.044, len * 0.5), // knee
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  return geo;
}

/**
 * Sleek aero white road cycling shoe with sculpted toe box, carbon outsole,
 * 3 velcro/BOA straps, and heel cup accent!
 */
function buildCyclingShoe(
  whiteShoeMat: THREE.Material,
  soleMat: THREE.Material,
  strapMat: THREE.Material,
  accentMat: THREE.Material
): THREE.Group {
  const shoe = new THREE.Group();

  // Sculpted streamlined upper body (capsule stretched along Z)
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.115, 6, 12), whiteShoeMat);
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(1.02, 1.0, 0.82);
  upper.castShadow = true;
  shoe.add(upper);

  // Thin black carbon outsole
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.014, 0.19), soleMat);
  sole.position.set(0, -0.028, 0);
  shoe.add(sole);

  // 3 sleek white/grey velcro straps across instep (matching illustration!)
  for (const sz of [-0.045, -0.008, 0.028]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.016, 0.018), strapMat);
    strap.position.set(0, 0.026, sz);
    shoe.add(strap);
  }

  // Sporty dark/gold heel stabilizer cup visible from rear chase view!
  const heelCup = new THREE.Mesh(new THREE.SphereGeometry(0.039, 10, 8), accentMat);
  heelCup.position.set(0, 0.002, 0.068);
  heelCup.scale.set(1.0, 0.85, 0.72);
  shoe.add(heelCup);

  return shoe;
}

/**
 * High-Detail GIANT Matte-Black Aero Carbon Road Bike + Sculpted Animated Road Cyclist!
 * Local coordinate system: Forward = -Z, Rear = +Z, Ground = Y = 0.
 */
export function createGiantRoadBikeRig(): BikeRig {
  const root = new THREE.Group();
  root.name = 'GiantRoadBike';

  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  // =========================================================================
  // MATERIALS
  // =========================================================================
  const frameMat = new THREE.MeshPhysicalMaterial({
    color: 0x171a1f, // Stealth Matte Carbon Black
    metalness: 0.32,
    roughness: 0.30,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.88 });
  const carbonRimMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c2026,
    metalness: 0.35,
    roughness: 0.24,
    clearcoat: 0.75,
  });
  const rimDecalMat = new THREE.MeshStandardMaterial({
    color: 0xcfd7de,
    roughness: 0.3,
    metalness: 0.5,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd4,
    metalness: 0.88,
    roughness: 0.2,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x353b42,
    metalness: 0.75,
    roughness: 0.35,
  });
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x858e96,
    metalness: 0.72,
    roughness: 0.32,
  });
  const barTapeMat = new THREE.MeshStandardMaterial({ color: 0x131518, roughness: 0.88 });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1111,
    emissiveIntensity: 1.6,
    roughness: 0.18,
  });

  // Cyclist materials
  const jerseyTexDefault = createJerseyTexture(false);
  const jerseyTexAlt = createJerseyTexture(true);
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTexDefault,
    roughness: 0.70,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.72 });
  const bibShortsMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.76 });
  const legGripperMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.55 });
  const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xd6aa46, roughness: 0.42 });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xcc2626, roughness: 0.42 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0ae88, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.82 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    map: createHelmetTexture(),
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.65,
  });
  const shadesMat = new THREE.MeshPhysicalMaterial({
    color: 0x101824,
    metalness: 0.85,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const whiteShoeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6f9,
    roughness: 0.35,
    clearcoat: 0.35,
  });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0xd9e0e6, roughness: 0.5 });
  const sockMat = new THREE.MeshStandardMaterial({ map: createSockTexture(), roughness: 0.82 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.8 });

  // =========================================================================
  // 1. GIANT AERO CARBON FRAME + DRIVETRAIN + DISC BRAKES
  // =========================================================================
  const rearAxle = new THREE.Vector3(0, 0.345, 0.53);
  const frontAxle = new THREE.Vector3(0, 0.345, -0.53);
  const bbPos = new THREE.Vector3(0, 0.29, 0.07);
  const seatCluster = new THREE.Vector3(0, 0.80, 0.22);
  const headTop = new THREE.Vector3(0, 0.85, -0.35);
  const headBottom = new THREE.Vector3(0, 0.69, -0.40);
  const saddleTop = new THREE.Vector3(0, 0.99, 0.27);

  // Flattened Kamm-tail aero carbon main triangle
  leanGroup.add(
    createAeroTube(bbPos, headBottom, 0.036, 0.030, frameMat, 0.68), // Aero down tube
    createAeroTube(seatCluster, headTop, 0.022, 0.028, frameMat, 0.78), // Sloping top tube
    createAeroTube(bbPos, seatCluster, 0.026, 0.022, frameMat, 0.72), // Aero seat tube
    createAeroTube(headBottom, headTop, 0.026, 0.025, frameMat, 0.88), // Tapered head tube
    createAeroTube(seatCluster, saddleTop, 0.019, 0.017, frameMat, 0.62) // D-Fuse aero seatpost
  );

  // Dropped aero seatstays & sculpted chainstays
  for (const side of [-1, 1]) {
    const axleSide = new THREE.Vector3(side * 0.064, rearAxle.y, rearAxle.z);
    const bbSide = new THREE.Vector3(side * 0.030, bbPos.y, bbPos.z);
    const seatStayTop = new THREE.Vector3(side * 0.020, 0.69, 0.19);
    leanGroup.add(
      createAeroTube(bbSide, axleSide, 0.018, 0.011, frameMat, 0.8, 8),
      createAeroTube(seatStayTop, axleSide, 0.011, 0.009, frameMat, 0.75, 8)
    );
  }

  // Flat-mount rear disc brake caliper (left chainstay)
  const rearCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 0.052), darkMetalMat);
  rearCaliper.position.set(-0.048, rearAxle.y + 0.045, rearAxle.z - 0.075);
  leanGroup.add(rearCaliper);

  // Rear derailleur + dual jockey pulleys (iconic road bike mechanical detail from rear!)
  const rdBody = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.042), darkMetalMat);
  rdBody.position.set(0.068, rearAxle.y - 0.055, rearAxle.z + 0.015);
  rdBody.rotation.x = 0.25;
  leanGroup.add(rdBody);

  const pulleyGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10);
  pulleyGeo.rotateZ(Math.PI / 2);
  const pulleyTop = new THREE.Mesh(pulleyGeo, barTapeMat);
  pulleyTop.position.set(0.066, rearAxle.y - 0.045, rearAxle.z + 0.008);
  const pulleyBot = new THREE.Mesh(pulleyGeo, barTapeMat);
  pulleyBot.position.set(0.066, rearAxle.y - 0.095, rearAxle.z + 0.022);
  leanGroup.add(pulleyTop, pulleyBot);

  // Visible upper & lower drive chain linking front 52T chainring to rear 11-speed cassette
  const chainTopA = new THREE.Vector3(0.058, bbPos.y + 0.092, bbPos.z);
  const chainTopB = new THREE.Vector3(0.056, rearAxle.y + 0.052, rearAxle.z);
  const chainBotA = new THREE.Vector3(0.058, bbPos.y - 0.092, bbPos.z);
  const chainBotB = new THREE.Vector3(0.064, rearAxle.y - 0.095, rearAxle.z + 0.022);
  leanGroup.add(
    createAeroTube(chainTopA, chainTopB, 0.005, 0.005, metalMat, 1, 5),
    createAeroTube(chainBotA, chainBotB, 0.005, 0.005, metalMat, 1, 5)
  );

  // "GIANT" logo decals on both sides of the down tube
  const giantLogoTexLight = createGiantLogoTexture(false);
  const giantLogoTexDark = createGiantLogoTexture(true);
  const giantLogoMat = new THREE.MeshBasicMaterial({
    map: giantLogoTexLight,
    transparent: true,
    depthWrite: false,
  });
  const downMid = new THREE.Vector3().addVectors(bbPos, headBottom).multiplyScalar(0.5);
  const downAngle = Math.atan2(headBottom.y - bbPos.y, bbPos.z - headBottom.z);
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.075), giantLogoMat);
    decal.position.set(side * 0.026, downMid.y, downMid.z);
    decal.rotation.y = side * Math.PI * 0.5;
    decal.rotation.z = side * -downAngle;
    leanGroup.add(decal);
  }

  // White/black cycling water bottle + matte carbon cage inside frame triangle
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(0, 0.49, 0.01);
  bottleGroup.rotation.x = 0.68;
  const bottleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.175, 14),
    whiteShoeMat
  );
  const bottleCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.020, 0.032, 0.048, 12),
    barTapeMat
  );
  bottleCap.position.y = 0.11;
  const bottleBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.036, 14),
    barTapeMat
  );
  const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.004, 6, 14), darkMetalMat);
  cageRing.rotation.x = Math.PI / 2;
  cageRing.position.y = 0.04;
  bottleGroup.add(bottleBody, bottleCap, bottleBand, cageRing);
  leanGroup.add(bottleGroup);

  // Sculpted aero racing saddle + titanium rails + Garmin Varia-style vertical LED radar tail light
  const saddleBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.14, 6, 12), barTapeMat);
  saddleBase.rotation.x = Math.PI / 2;
  saddleBase.scale.set(1.18, 1.0, 0.28);
  saddleBase.position.set(0, 1.005, 0.255);
  saddleBase.castShadow = true;
  leanGroup.add(saddleBase);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 6), metalMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(side * 0.022, 0.985, 0.26);
    leanGroup.add(rail);
  }

  // Sleek vertical aero radar rear safety light on back of seatpost
  const lightMount = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.088, 0.028), barTapeMat);
  lightMount.position.set(0, 0.90, 0.268);
  leanGroup.add(lightMount);

  const rearTailLight = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.014), brakeLightMat);
  rearTailLight.position.set(0, 0.90, 0.282);
  leanGroup.add(rearTailLight);

  // =========================================================================
  // 2. REAR WHEEL, 11-SPEED CASSETTE & CRANKSET
  // =========================================================================
  const rearWheel = buildRoadWheel(
    tireMat,
    carbonRimMat,
    rimDecalMat,
    spokeMat,
    metalMat,
    metalMat
  );
  rearWheel.position.copy(rearAxle);
  leanGroup.add(rearWheel);

  // Multi-cog 11-speed metallic road cassette
  const cogSizes = [0.064, 0.055, 0.047, 0.039, 0.032];
  cogSizes.forEach((r, idx) => {
    const cog = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.004, 16), metalMat);
    cog.rotation.z = Math.PI / 2;
    cog.position.set(0.036 + idx * 0.006, rearAxle.y, rearAxle.z);
    leanGroup.add(cog);
  });

  // Crankset rotating around bottom bracket
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bbPos);
  leanGroup.add(crankGroup);

  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.008, 22), darkMetalMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.x = 0.056;
  crankGroup.add(chainring);

  const innerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.008, 18), metalMat);
  innerRing.rotation.z = Math.PI / 2;
  innerRing.position.x = 0.048;
  crankGroup.add(innerRing);

  const crankLen = 0.172;
  const leftCrankArm = new THREE.Mesh(new THREE.BoxGeometry(0.015, crankLen, 0.028), frameMat);
  leftCrankArm.position.set(-0.078, -crankLen * 0.5, 0);
  const rightCrankArm = new THREE.Mesh(new THREE.BoxGeometry(0.015, crankLen, 0.028), frameMat);
  rightCrankArm.position.set(0.078, crankLen * 0.5, 0);
  crankGroup.add(leftCrankArm, rightCrankArm);

  // =========================================================================
  // 3. FRONT STEERING ASSEMBLY (Aero Fork, Drop Bars, STI Hoods, Cables & Front Wheel)
  // =========================================================================
  const frontSteer = new THREE.Group();
  frontSteer.position.copy(headBottom);
  leanGroup.add(frontSteer);

  const forkTipOffset = new THREE.Vector3().subVectors(frontAxle, headBottom);
  const stemBase = new THREE.Vector3().subVectors(headTop, headBottom);
  const stemTip = new THREE.Vector3(0, stemBase.y + 0.055, stemBase.z - 0.115);

  for (const side of [-1, 1]) {
    const forkTop = new THREE.Vector3(side * 0.022, 0.02, 0);
    const forkDrop = new THREE.Vector3(side * 0.055, forkTipOffset.y, forkTipOffset.z);
    frontSteer.add(createAeroTube(forkTop, forkDrop, 0.015, 0.024, frameMat, 0.62, 8));
  }

  // Front disc brake caliper
  const frontCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.042, 0.046), darkMetalMat);
  frontCaliper.position.set(-0.046, forkTipOffset.y + 0.05, forkTipOffset.z + 0.05);
  frontSteer.add(frontCaliper);

  // Aero stem & out-front GPS bike computer mount
  frontSteer.add(createAeroTube(stemBase, stemTip, 0.018, 0.017, frameMat, 0.85, 8));
  const computer = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.082), barTapeMat);
  computer.position.set(0, stemTip.y + 0.016, stemTip.z - 0.065);
  frontSteer.add(computer);

  const barTop = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 12), barTapeMat);
  barTop.rotation.z = Math.PI / 2;
  barTop.position.copy(stemTip);
  frontSteer.add(barTop);

  // Drop handlebars + ergonomic STI brake/shift hoods + curved brake cables
  const dropCurveGeo = new THREE.TorusGeometry(0.066, 0.013, 8, 14, Math.PI * 1.15);
  dropCurveGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const drop = new THREE.Mesh(dropCurveGeo, barTapeMat);
    drop.position.set(side * 0.21, stemTip.y - 0.066, stemTip.z - 0.03);
    drop.rotation.x = -Math.PI * 0.5;
    frontSteer.add(drop);

    const hood = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.055, 5, 8), barTapeMat);
    hood.position.set(side * 0.21, stemTip.y + 0.022, stemTip.z - 0.095);
    hood.rotation.x = 0.28;
    frontSteer.add(hood);

    // Subtle front brake/shift cable arc into headtube
    const cableCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side * 0.16, stemTip.y - 0.01, stemTip.z - 0.04),
      new THREE.Vector3(side * 0.08, stemTip.y - 0.08, stemTip.z - 0.07),
      new THREE.Vector3(side * 0.02, stemBase.y - 0.05, stemBase.z - 0.01)
    );
    frontSteer.add(
      new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 10, 0.0035, 5, false), barTapeMat)
    );
  }

  const frontWheel = buildRoadWheel(
    tireMat,
    carbonRimMat,
    rimDecalMat,
    spokeMat,
    metalMat,
    metalMat
  );
  frontWheel.position.copy(forkTipOffset);
  frontSteer.add(frontWheel);

  // =========================================================================
  // 4. SCULPTED ORGANIC ROAD CYCLIST FIGURE (Zero boxy primitives!)
  // =========================================================================
  const riderGroup = new THREE.Group();
  leanGroup.add(riderGroup);

  // Sculpted rounded pelvis / seated bib shorts
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), bibShortsMat);
  pelvis.scale.set(1.16, 0.78, 1.04);
  pelvis.position.set(0, 1.075, 0.255);
  pelvis.castShadow = true;
  riderGroup.add(pelvis);

  // Forward-leaning sculpted aero torso (arched back, tapered waist, 3D rear jersey pockets!)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.11, 0.215);
  torsoPivot.rotation.x = -0.86;
  riderGroup.add(torsoPivot);

  const torso = new THREE.Mesh(createSculptedTorsoGeometry(), jerseyMat);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // 3D sculpted rear jersey pockets sitting flush on lower back (prominent from chase camera!)
  for (const px of [-0.085, 0, 0.085]) {
    const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.065, 5, 8), bibShortsMat);
    pocket.scale.set(1.1, 1.0, 0.42);
    pocket.position.set(px, 0.115, 0.112);
    torsoPivot.add(pocket);
  }

  // Gold horizontal waist trim ribbon around lower jersey hem
  const waistTrim = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.008, 6, 18), goldAccentMat);
  waistTrim.rotation.x = Math.PI / 2;
  waistTrim.scale.set(1.12, 0.76, 1);
  waistTrim.position.set(0, 0.175, 0.01);
  torsoPivot.add(waistTrim);

  // Rounded athletic shoulder deltoids + collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.045, 12), sleeveMat);
  collar.position.set(0, 0.51, 0.01);
  torsoPivot.add(collar);

  for (const side of [-1, 1]) {
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), sleeveMat);
    deltoid.scale.set(1.0, 1.05, 0.92);
    deltoid.position.set(side * 0.185, 0.44, 0.015);
    deltoid.castShadow = true;
    torsoPivot.add(deltoid);
  }

  // Neck, Sculpted Head, Hair, Wraparound Cycling Shades & Aero Vented Helmet
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.57, 0.02);
  headPivot.rotation.x = 0.72;
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.095, 12), skinMat);
  neck.position.set(0, -0.02, 0);
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.102, 16, 14), skinMat);
  head.scale.set(0.92, 1.05, 1.0);
  head.position.set(0, 0.072, 0);
  head.castShadow = true;
  headPivot.add(head);

  // Ears & stylized dark hair at nape/sides
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
    ear.scale.set(0.45, 1.1, 0.8);
    ear.position.set(side * 0.094, 0.068, 0.005);
    headPivot.add(ear);
  }

  const hairNape = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 10), hairMat);
  hairNape.position.set(0, 0.078, 0.022);
  hairNape.scale.set(0.95, 0.88, 0.95);
  headPivot.add(hairNape);

  // Sporty wraparound cycling sunglasses
  const shades = new THREE.Mesh(
    new THREE.CylinderGeometry(0.106, 0.104, 0.042, 14, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
    shadesMat
  );
  shades.rotation.y = Math.PI;
  shades.position.set(0, 0.078, -0.008);
  headPivot.add(shades);

  // Multi-layer sculpted aero vented white & black road helmet
  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.126, 20, 14), helmetMat);
  helmetShell.position.set(0, 0.118, 0.018);
  helmetShell.scale.set(1.0, 0.82, 1.28);
  helmetShell.castShadow = true;
  headPivot.add(helmetShell);

  // 3D aero rear exhaust tail spoiler on helmet (super clean silhouette from rear!)
  const helmetTail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.11, 8), whiteShoeMat);
  helmetTail.rotation.x = Math.PI * 0.45;
  helmetTail.scale.set(1.25, 1.0, 0.52);
  helmetTail.position.set(0, 0.102, 0.145);
  headPivot.add(helmetTail);

  // Rear helmet retention cradle + dial
  const cradle = new THREE.Mesh(
    new THREE.TorusGeometry(0.078, 0.009, 6, 14, Math.PI * 0.85),
    barTapeMat
  );
  cradle.rotation.x = Math.PI / 2;
  cradle.rotation.z = Math.PI * 0.075;
  cradle.position.set(0, 0.052, 0.045);
  headPivot.add(cradle);

  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 10), barTapeMat);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, 0.052, 0.125);
  headPivot.add(dial);

  // Sculpted arms reaching from shoulders to STI hoods (with elbow joints, cuffs & fingerless gloves)
  const shoulderWorldY = 1.41;
  const shoulderWorldZ = -0.14;
  const handWorldY = headBottom.y + stemTip.y + 0.025;
  const handWorldZ = headBottom.z + stemTip.z - 0.085;

  for (const side of [-1, 1]) {
    const shPos = new THREE.Vector3(side * 0.195, shoulderWorldY, shoulderWorldZ);
    const elbowPos = new THREE.Vector3(side * 0.228, 1.22, -0.34);
    const handPos = new THREE.Vector3(side * 0.21, handWorldY, handWorldZ);

    // Tapered jersey sleeve + crisp gold/red cuff band
    riderGroup.add(createAeroTube(shPos, elbowPos, 0.042, 0.052, sleeveMat, 1, 10));
    const cuffA = new THREE.Vector3().lerpVectors(shPos, elbowPos, 0.70);
    const cuffB = new THREE.Vector3().lerpVectors(shPos, elbowPos, 0.86);
    riderGroup.add(
      createAeroTube(cuffA, cuffB, 0.046, 0.046, side > 0 ? redAccentMat : goldAccentMat, 1, 10)
    );

    // Smooth elbow joint sphere + tapered forearm
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 8), skinMat);
    elbowJoint.position.copy(elbowPos);
    riderGroup.add(elbowJoint);

    riderGroup.add(createAeroTube(elbowPos, handPos, 0.032, 0.040, skinMat, 1, 10));

    // Sculpted fingerless cycling glove gripping STI hood
    const glove = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.048, 5, 8), gloveMat);
    glove.rotation.x = Math.PI * 0.45;
    glove.position.copy(handPos);
    riderGroup.add(glove);
  }

  // =========================================================================
  // 5. SCULPTED ANIMATED 2-SEGMENT PEDALING LEGS (Bib Shorts + Gripper + Knee + Calf + Sock + Aero Shoe)
  // =========================================================================
  interface LegMeshes {
    hipPos: THREE.Vector3;
    thighBib: THREE.Mesh;
    thighSkin: THREE.Mesh;
    knee: THREE.Mesh;
    calf: THREE.Mesh;
    sock: THREE.Mesh;
    shoe: THREE.Group;
    side: number;
  }

  const thighLen = 0.43;
  const shinLen = 0.42;

  function makeLeg(side: number): LegMeshes {
    // Upper 65% of thigh = sleek black cycling bib shorts + lower gripper hem
    const thighBib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.072, thighLen * 0.66, 12),
      bibShortsMat
    );
    thighBib.castShadow = true;

    // Lower 36% of thigh = warm skin + gripper seam ring
    const thighSkin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.056, thighLen * 0.36, 12),
      skinMat
    );
    thighSkin.castShadow = true;

    // Rounded knee joint
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), skinMat);
    knee.castShadow = true;

    // Sculpted muscular calf
    const calf = new THREE.Mesh(createSculptedCalfGeometry(shinLen * 0.66), skinMat);
    calf.castShadow = true;

    // Tall pro white cycling sock with black/gold cuff bands
    const sock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.033, 0.040, shinLen * 0.38, 12),
      sockMat
    );
    sock.castShadow = true;

    // Sleek sculpted white aero road cycling shoe
    const shoe = buildCyclingShoe(whiteShoeMat, legGripperMat, strapMat, goldAccentMat);

    riderGroup.add(thighBib, thighSkin, knee, calf, sock, shoe);
    return {
      hipPos: new THREE.Vector3(side * 0.112, 1.045, 0.245),
      thighBib,
      thighSkin,
      knee,
      calf,
      sock,
      shoe,
      side,
    };
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const tmpFoot = new THREE.Vector3();
  const tmpKnee = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpMidA = new THREE.Vector3();
  const tmpMidB = new THREE.Vector3();

  function positionSegment(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    tmpDir.subVectors(b, a).normalize();
    mesh.quaternion.setFromUnitVectors(tmpUp, tmpDir);
  }

  function solveLegIK(leg: LegMeshes, pedalAngle: number): void {
    const px = leg.side * 0.116;
    const py = bbPos.y + Math.cos(pedalAngle) * crankLen + 0.036;
    const pz = bbPos.z - Math.sin(pedalAngle) * crankLen;
    tmpFoot.set(px, py, pz);

    const dz = tmpFoot.z - leg.hipPos.z;
    const dy = tmpFoot.y - leg.hipPos.y;
    const d = THREE.MathUtils.clamp(Math.hypot(dz, dy), 0.16, thighLen + shinLen - 0.02);

    const cosAlpha = THREE.MathUtils.clamp(
      (thighLen * thighLen + d * d - shinLen * shinLen) / (2 * thighLen * d),
      -1,
      1
    );
    const alpha = Math.acos(cosAlpha);
    const baseAngle = Math.atan2(dy, dz);
    const kneeAngle = baseAngle - alpha;

    const kz = leg.hipPos.z + Math.cos(kneeAngle) * thighLen;
    const ky = leg.hipPos.y + Math.sin(kneeAngle) * thighLen;
    tmpKnee.set(leg.side * 0.118, ky, kz);

    // Split thigh cleanly into bib shorts upper half + skin lower thigh
    tmpMidA.lerpVectors(leg.hipPos, tmpKnee, 0.65);
    positionSegment(leg.thighBib, leg.hipPos, tmpMidA);
    positionSegment(leg.thighSkin, tmpMidA, tmpKnee);
    leg.knee.position.copy(tmpKnee);

    // Split lower leg into sculpted muscular calf + pro white aero sock
    tmpMidB.lerpVectors(tmpKnee, tmpFoot, 0.64);
    positionSegment(leg.calf, tmpKnee, tmpMidB);
    positionSegment(leg.sock, tmpMidB, tmpFoot);

    // Subtle realistic ankle pitch through pedal stroke
    leg.shoe.position.set(px, py - 0.022, pz - 0.035);
    leg.shoe.rotation.x = 0.08 + Math.sin(pedalAngle) * 0.12;
  }

  let crankAngle = 0;
  let smoothLean = 0;
  let blinkTime = 0;
  let currentBrake = 0;
  solveLegIK(rightLeg, crankAngle);
  solveLegIK(leftLeg, crankAngle + Math.PI);

  return {
    root,
    leanGroup,
    frontSteer,
    frontWheel,
    rearWheel,
    crankGroup,
    setBrakeIntensity(amount: number) {
      currentBrake = THREE.MathUtils.clamp(amount, 0, 1);
    },
    setThemeColor(isAlt: boolean) {
      frameMat.color.setHex(isAlt ? 0xe8edf2 : 0x171a1f);
      sleeveMat.color.setHex(isAlt ? 0xedf1f5 : 0x16191d);
      jerseyMat.map = isAlt ? jerseyTexAlt : jerseyTexDefault;
      jerseyMat.needsUpdate = true;
      giantLogoMat.map = isAlt ? giantLogoTexDark : giantLogoTexLight;
      giantLogoMat.needsUpdate = true;
    },
    updateAnimation(
      dt: number,
      speed: number,
      steerAngle: number,
      isPedaling: boolean,
      leanAngle: number
    ) {
      smoothLean += (leanAngle - smoothLean) * Math.min(1, dt * 10);
      leanGroup.rotation.z = smoothLean;

      frontSteer.rotation.y = steerAngle * 0.85;

      const wheelSpin = (speed / 0.345) * dt;
      frontWheel.rotation.x -= wheelSpin;
      rearWheel.rotation.x -= wheelSpin;

      if (isPedaling && speed > 0.2) {
        const cadence = 5.6 + Math.min(speed, 22) * 0.36;
        crankAngle += cadence * dt;
      } else if (Math.abs(speed) > 0.5) {
        const targetCoast = Math.round(crankAngle / Math.PI) * Math.PI;
        crankAngle += (targetCoast - crankAngle) * Math.min(1, dt * 3.5);
      }

      crankGroup.rotation.x = -crankAngle;
      solveLegIK(rightLeg, crankAngle);
      solveLegIK(leftLeg, crankAngle + Math.PI);

      // Natural pro cycling upper-body pedaling rhythm
      const bob = isPedaling && speed > 1.5 ? Math.sin(crankAngle * 2) * 0.02 : 0;
      torsoPivot.rotation.x = -0.86 + bob;
      torsoPivot.rotation.z = isPedaling && speed > 1.5 ? Math.sin(crankAngle) * 0.048 : 0;

      // Varia-style rear radar taillight pulse / bright brake mode
      blinkTime += dt;
      const pulse = 1.0 + Math.sin(blinkTime * 7.5) * 0.5;
      brakeLightMat.emissiveIntensity = currentBrake > 0.1 ? 4.2 : pulse;
    },
  };
}
