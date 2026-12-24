import * as THREE from 'three';

export interface ScooterRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  frontSteer: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  setBrakeIntensity: (amount: number) => void;
  setThemeColor: (isWhite: boolean) => void;
  updateAnimation: (
    dt: number,
    speed: number,
    steerAngle: number,
    leanAngle: number
  ) => void;
}

export const SCOOTER_COLORS = {
  DARK_GREY: 0x2e343b, // 黑灰色（消光鐵灰，對應 Force 2.0 實車照）
  WHITE: 0xf1f4f7, // 珍珠白
} as const;

function createPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c0e11';
  ctx.fillRect(0, 0, 256, 144);
  ctx.strokeStyle = '#2d3239';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 136);

  // Red Yamaha tuning-fork badge + bold red YAMAHA text
  ctx.fillStyle = '#e52521';
  ctx.beginPath();
  ctx.arc(44, 60, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(44, 60, 11, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#e52521';
  ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('YAMAHA', 68, 62);

  ctx.fillStyle = '#eceff2';
  ctx.font = 'italic 600 18px "Segoe UI", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Revs Your Heart', 128, 106);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0a1520';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#2ea8d6';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = '#7ce8ff';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('88', 64, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * SHOEI-style graphic full-face racing helmet texture (Photo 3):
 * Pearl white / charcoal graphic panels, sharp racing red-orange stripes & rear vent lines.
 */
function createRacingHelmetTexture(isWhiteScooter: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base shell
  ctx.fillStyle = isWhiteScooter ? '#f2f5f8' : '#e6eaef';
  ctx.fillRect(0, 0, 512, 256);

  // Dark matte charcoal racing graphic blocks (symmetric left/right & back)
  ctx.fillStyle = '#1e2228';
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.lineTo(145, 70);
  ctx.lineTo(256, 122);
  ctx.lineTo(367, 70);
  ctx.lineTo(512, 96);
  ctx.lineTo(512, 215);
  ctx.lineTo(0, 215);
  ctx.closePath();
  ctx.fill();

  // Upper crown sleek graphite stripe
  ctx.fillStyle = '#323842';
  ctx.fillRect(210, 0, 92, 118);

  // Sharp Shoei-style orange-red / teal racing accents
  ctx.strokeStyle = isWhiteScooter ? '#228eb8' : '#ea5a24';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(20, 108);
  ctx.lineTo(150, 76);
  ctx.lineTo(256, 128);
  ctx.lineTo(362, 76);
  ctx.lineTo(492, 108);
  ctx.stroke();

  // Secondary thin white graphic pin-line
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, 122);
  ctx.lineTo(154, 92);
  ctx.lineTo(256, 144);
  ctx.lineTo(358, 92);
  ctx.lineTo(482, 122);
  ctx.stroke();

  // Rear vent exhaust grille & crisp "SHOEI" style back emblem
  ctx.fillStyle = '#101216';
  ctx.fillRect(222, 152, 68, 22);
  ctx.fillStyle = '#e8edf2';
  ctx.font = 'italic 900 18px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOEI', 256, 62);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Technical two-tone motorcycle riding jacket texture:
 * Slate-charcoal shoulder yoke & spine contour + matte dark torso so 3D posture reads clearly!
 */
function createRidingJacketTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle windproof nylon fabric grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 34 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgb(${s},${s + 3},${s + 7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Lighter slate-grey upper shoulder yoke so shoulder width & lean read sharply from chase cam
  ctx.fillStyle = '#3d4654';
  ctx.fillRect(0, 0, 512, 152);

  // Ergonomic back panel seams (left/right vertical + horizontal shoulder yoke)
  ctx.strokeStyle = '#536070';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 152);
  ctx.lineTo(512, 152);
  ctx.moveTo(154, 152);
  ctx.lineTo(176, 465);
  ctx.moveTo(358, 152);
  ctx.lineTo(336, 465);
  ctx.stroke();

  // Crisp silver-white reflective piping stripe across upper back
  ctx.fillStyle = '#cfd9e3';
  ctx.fillRect(128, 148, 256, 6);

  // Lower jacket hem & subtle lumbar waist cinch
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 448, 512, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Blue distressed denim jeans texture (Photo 3 Mobile01 rider!).
 */
function createDenimTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b648c';
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal denim twill weave + light fade patches
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(135,178,216,0.22)' : 'rgba(28,50,74,0.22)';
    ctx.fillRect(x, y, 2, 1);
  }

  // Subtle washed knee highlight & stitching
  const fade = ctx.createRadialGradient(128, 128, 12, 128, 128, 105);
  fade.addColorStop(0, 'rgba(175,205,232,0.28)');
  fade.addColorStop(1, 'rgba(175,205,232,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#c89b52';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Black saddle leather texture with crisp orange contrast stitching (Photo 1 & 2).
 */
function createSeatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1e23';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const shade = 20 + Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Crisp orange double stitching along seat edges
  ctx.strokeStyle = '#d96a2b';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(22, 18, 212, 220);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTube(
  a: THREE.Vector3,
  b: THREE.Vector3,
  rBottom: number,
  rTop: number,
  material: THREE.Material,
  radialSegments = 10
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

function buildScooterWheel(
  tireRadius: number,
  tireTube: number,
  rimMat: THREE.Material,
  accentMat: THREE.Material,
  tireMat: THREE.Material,
  withBrakeDisc: boolean,
  discSide = -1
): THREE.Group {
  const wheel = new THREE.Group();

  // Chunky 130/70-13 sport scooter tire
  const tireGeo = new THREE.TorusGeometry(tireRadius - tireTube * 0.68, tireTube, 16, 30);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Sport alloy rim + orange/teal rim pinstripe (Photo 1!)
  const rimInnerR = tireRadius - tireTube * 1.45;
  const rimRingGeo = new THREE.TorusGeometry(rimInnerR, 0.018, 8, 24);
  rimRingGeo.rotateY(Math.PI / 2);
  wheel.add(new THREE.Mesh(rimRingGeo, rimMat));

  const stripeGeo = new THREE.TorusGeometry(rimInnerR + 0.008, 0.007, 6, 24);
  stripeGeo.rotateY(Math.PI / 2);
  wheel.add(new THREE.Mesh(stripeGeo, accentMat));

  // Center hub
  const hubGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12);
  hubGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubGeo, rimMat));

  // 5 sporty Y-spokes
  const spokeGeo = new THREE.BoxGeometry(0.022, rimInnerR * 0.96, 0.028);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    const angle = (i / 5) * Math.PI * 2;
    spoke.position.set(0, Math.cos(angle) * rimInnerR * 0.48, Math.sin(angle) * rimInnerR * 0.48);
    spoke.rotation.x = angle;
    wheel.add(spoke);
  }

  if (withBrakeDisc) {
    const discMat = new THREE.MeshStandardMaterial({
      color: 0xd0d8e0,
      roughness: 0.24,
      metalness: 0.88,
    });
    const discGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.01, 20);
    discGeo.rotateZ(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.x = discSide * 0.068;
    wheel.add(disc);
  }

  return wheel;
}

/**
 * High-Detail Yamaha Force 2.0 Sport Scooter + Taiwanese Touge Rider (Photos 1, 2, 3):
 * - Authentic hollow-underneath tapered sport tail exposing twin chrome rear coil shocks,
 *   chunky 13" rear tire, curved rear hugger mudguard with tubular bracket & red reflector,
 *   sculpted right-side upswept muffler with octagonal end-cap, and left-side CVT/airbox!
 * - Arched glowing red LED taillight bar, flanking clear/amber turn-signal pods,
 *   split wing passenger grab rails, and floating YAMAHA Revs Your Heart plate!
 * - Sculpted rider with SHOEI-style graphic full-face helmet + chin action-cam,
 *   black hooded riding jacket with collar hood & seams, armored gloves, blue jeans, and high-top sneakers!
 */
export function createSportScooterRig(): ScooterRig {
  const root = new THREE.Group();
  root.name = 'YamahaForce2Scooter';

  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: SCOOTER_COLORS.DARK_GREY,
    roughness: 0.34,
    metalness: 0.42,
  });
  const innerPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.76,
    metalness: 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd46b28, // Signature Force 2.0 bronze-orange accent (Photo 3)
    roughness: 0.32,
    metalness: 0.48,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    map: createSeatTexture(),
    roughness: 0.84,
    metalness: 0.04,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2eaf2,
    roughness: 0.14,
    metalness: 0.94,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xaab4be,
    roughness: 0.32,
    metalness: 0.78,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262b32,
    roughness: 0.44,
    metalness: 0.65,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171b,
    roughness: 0.9,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x1f2329,
    roughness: 0.34,
    metalness: 0.66,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd81818,
    emissive: 0xff1e10,
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.1,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf6fcff,
    emissive: 0xeaf6ff,
    emissiveIntensity: 1.5,
    roughness: 0.1,
  });
  const turnLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xff981a,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    transparent: true,
    opacity: 0.92,
  });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xd91818,
    emissive: 0xb01212,
    emissiveIntensity: 0.55,
    roughness: 0.22,
  });

  // Wheelbase dimensions (1 unit = 1 meter, forward = -Z)
  const wheelRadius = 0.275;
  const tireTube = 0.082;
  const frontWheelZ = -0.69;
  const rearWheelZ = 0.64;

  // =========================================================================
  // 1. EXPOSED REAR WHEEL, SWINGARM, TWIN CHROME SHOCKS, MUFFLER & HUGGER (Photos 1 & 2)
  // =========================================================================
  const rearWheel = buildScooterWheel(wheelRadius, tireTube, rimMat, accentMat, tireMat, true, 1);
  rearWheel.position.set(0, wheelRadius, rearWheelZ);
  leanGroup.add(rearWheel);

  // Silver aluminum lower engine crankcase + right swingarm bridge
  const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.32), alloyMat);
  crankcase.position.set(-0.08, 0.28, 0.44);
  leanGroup.add(crankcase);

  const swingArmR = createTube(
    new THREE.Vector3(0.11, 0.27, 0.38),
    new THREE.Vector3(0.13, 0.275, rearWheelZ),
    0.022,
    0.018,
    darkMetalMat,
    8
  );
  leanGroup.add(swingArmR);

  // Left-side CVT Transmission Housing + Sculpted Raised Airbox + Side Kickstand (Photo 2!)
  const cvtCase = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 10), innerPlasticMat);
  cvtCase.rotation.x = Math.PI / 2 + 0.05;
  cvtCase.scale.set(0.75, 1.0, 1.05);
  cvtCase.position.set(-0.155, 0.29, 0.48);
  cvtCase.castShadow = true;
  leanGroup.add(cvtCase);

  const airbox = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.155, 0.36), innerPlasticMat);
  airbox.position.set(-0.205, 0.45, 0.56);
  airbox.rotation.x = -0.14;
  airbox.rotation.z = 0.12;
  airbox.castShadow = true;
  leanGroup.add(airbox);

  // Side kickstand sticking slightly out on bottom-left (Photo 2!)
  leanGroup.add(
    createTube(
      new THREE.Vector3(-0.15, 0.21, 0.28),
      new THREE.Vector3(-0.26, 0.35, 0.52),
      0.011,
      0.009,
      darkMetalMat,
      6
    )
  );

  // EXPOSED TWIN CHROME COIL-SPRING REAR SHOCKS (clearly visible behind tire & plate, Photo 2!)
  for (const side of [-1, 1]) {
    const shockTop = new THREE.Vector3(side * 0.145, 0.67, 0.55);
    const shockBot = new THREE.Vector3(side * 0.142, 0.31, 0.66);
    // Black inner damper rod
    leanGroup.add(createTube(shockBot, shockTop, 0.011, 0.011, darkMetalMat, 8));
    // Upper/lower silver mounts
    const topMount = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 8), alloyMat);
    topMount.position.copy(shockTop);
    const botMount = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), alloyMat);
    botMount.position.copy(shockBot);
    leanGroup.add(topMount, botMount);
    // 9 crisp chrome spring coils!
    for (let c = 0; c < 9; c++) {
      const f = 0.14 + c * 0.088;
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 6, 14), chromeMat);
      coil.position.lerpVectors(shockBot, shockTop, f);
      coil.rotation.x = Math.PI / 2 - 0.28;
      leanGroup.add(coil);
    }
  }

  // SCULPTED RIGHT-SIDE UPSWEPT SPORT EXHAUST MUFFLER (Photos 1 & 2!)
  const mufflerGroup = new THREE.Group();
  mufflerGroup.position.set(0.245, 0.38, 0.56);
  mufflerGroup.rotation.x = 0.24;
  mufflerGroup.rotation.y = 0.07;

  // Main angled angular muffler body + matte heat shield
  const mufflerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.48, 8), darkMetalMat);
  mufflerBody.rotation.x = Math.PI / 2;
  mufflerBody.scale.set(0.88, 1.18, 1.0);
  mufflerBody.castShadow = true;
  mufflerGroup.add(mufflerBody);

  const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.42), innerPlasticMat);
  heatShield.position.set(0.048, -0.005, -0.02);
  heatShield.rotation.z = -0.14;
  heatShield.castShadow = true;
  mufflerGroup.add(heatShield);

  // Iconic thick sculpted matte-black octagonal end-cap + recessed exhaust pipe nozzle (Photo 1 & 2!)
  const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.076, 0.11, 6), innerPlasticMat);
  endCap.rotation.x = Math.PI / 2;
  endCap.scale.set(0.92, 1.16, 1.0);
  endCap.position.set(0, 0.004, 0.26);
  endCap.castShadow = true;
  mufflerGroup.add(endCap);

  const nozzleRim = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.05, 10), darkMetalMat);
  nozzleRim.rotation.x = Math.PI / 2;
  nozzleRim.position.set(0, 0.015, 0.31);
  mufflerGroup.add(nozzleRim);

  const nozzleHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.019, 0.03, 10),
    new THREE.MeshBasicMaterial({ color: 0x050506 })
  );
  nozzleHole.rotation.x = Math.PI / 2;
  nozzleHole.position.set(0, 0.015, 0.326);
  mufflerGroup.add(nozzleHole);
  leanGroup.add(mufflerGroup);

  // CURVED REAR TIRE-HUGGER MUDGUARD + TWIN TUBULAR SUPPORT ARM + RED REFLECTOR (Photos 1 & 2!)
  const huggerGroup = new THREE.Group();
  huggerGroup.position.set(0, wheelRadius, rearWheelZ);
  leanGroup.add(huggerGroup);

  // Curved fender arc wrapping closely behind the rear tire
  const huggerArc = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelRadius + 0.035, wheelRadius + 0.035, 0.155, 14, 1, true, -0.42, 1.05),
    innerPlasticMat
  );
  huggerArc.rotation.z = Math.PI / 2;
  huggerArc.rotation.y = Math.PI / 2;
  huggerArc.castShadow = true;
  huggerGroup.add(huggerArc);

  // Lower vertical splash flap + bright red rectangular reflector (Photo 2!)
  const lowerFlap = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.16, 0.022), innerPlasticMat);
  lowerFlap.position.set(0, -0.02, wheelRadius + 0.042);
  lowerFlap.rotation.x = -0.14;
  huggerGroup.add(lowerFlap);

  const huggerReflector = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.034, 0.014), reflectorMat);
  huggerReflector.position.set(0, -0.035, wheelRadius + 0.056);
  huggerReflector.rotation.x = -0.14;
  huggerGroup.add(huggerReflector);

  // Iconic twin-bar tubular bracket sweeping from right swingarm around the tire to the hugger (Photo 1 & 2!)
  huggerGroup.add(
    createTube(
      new THREE.Vector3(0.12, -0.01, -0.04),
      new THREE.Vector3(0.075, 0.1, wheelRadius + 0.035),
      0.01,
      0.01,
      darkMetalMat,
      6
    )
  );
  huggerGroup.add(
    createTube(
      new THREE.Vector3(0.12, -0.04, 0.02),
      new THREE.Vector3(0.075, 0.05, wheelRadius + 0.045),
      0.01,
      0.01,
      darkMetalMat,
      6
    )
  );

  // =========================================================================
  // 2. HOLLOW-UNDERNEATH SCULPTED SPORT BODY, HIGH TAIL & FLOATING PLATE (Photos 1 & 2)
  // =========================================================================
  // Flat floorboard / step-through deck + lower underbelly fairing
  const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.075, 0.62), innerPlasticMat);
  floorboard.position.set(0, 0.27, -0.15);
  floorboard.castShadow = true;
  floorboard.receiveShadow = true;
  leanGroup.add(floorboard);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.7), bodyMat);
    skirt.position.set(side * 0.225, 0.28, -0.13);
    skirt.rotation.z = side * 0.15;
    skirt.castShadow = true;
    leanGroup.add(skirt);
  }

  // Front angular nose fairing + smoked sport windscreen (Photo 3!)
  const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.22), bodyMat);
  frontShield.position.set(0, 0.65, -0.56);
  frontShield.rotation.x = 0.28;
  frontShield.castShadow = true;
  leanGroup.add(frontShield);

  const frontBeak = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.28), bodyMat);
  frontBeak.position.set(0, 0.58, -0.72);
  frontBeak.rotation.x = 0.42;
  frontBeak.castShadow = true;
  leanGroup.add(frontBeak);

  const innerShield = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.08), innerPlasticMat);
  innerShield.position.set(0, 0.64, -0.44);
  innerShield.rotation.x = 0.24;
  leanGroup.add(innerShield);

  // Smoked translucent sport windscreen (Photo 3!)
  const windscreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.26, 0.025),
    new THREE.MeshStandardMaterial({
      color: 0x10141a,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78,
    })
  );
  windscreen.position.set(0, 0.96, -0.62);
  windscreen.rotation.x = 0.52;
  leanGroup.add(windscreen);

  // Twin aggressive LED headlights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.05), headlightMat);
    hl.position.set(side * 0.095, 0.65, -0.82);
    hl.rotation.y = -side * 0.24;
    hl.rotation.x = 0.22;
    leanGroup.add(hl);
  }

  // HIGH-MOUNTED TAPERED SPORT TAIL COWL (leaves lower rear completely open so shocks & tire shine!)
  const upperTailFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.72), innerPlasticMat);
  upperTailFrame.position.set(0, 0.72, 0.38);
  upperTailFrame.rotation.x = 0.16;
  leanGroup.add(upperTailFrame);

  // Sculpted left & right rising sport side panels + bronze/silver boomerang intake scoop (Photo 1 & 3!)
  for (const side of [-1, 1]) {
    // Upper tapered rear side cowl
    const sideCowl = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.17, 0.66), bodyMat);
    sideCowl.position.set(side * 0.185, 0.74, 0.42);
    sideCowl.rotation.x = 0.2;
    sideCowl.rotation.y = -side * 0.09; // tapers cleanly toward tail!
    sideCowl.rotation.z = -side * 0.18;
    sideCowl.castShadow = true;
    leanGroup.add(sideCowl);

    // Lower forward boomerang air-scoop frame (bronze-orange on dark grey, teal on white — Photo 1 & 3!)
    const scoopUpper = createTube(
      new THREE.Vector3(side * 0.205, 0.7, 0.24),
      new THREE.Vector3(side * 0.23, 0.62, 0.04),
      0.018,
      0.02,
      accentMat,
      6
    );
    const scoopLower = createTube(
      new THREE.Vector3(side * 0.23, 0.62, 0.04),
      new THREE.Vector3(side * 0.215, 0.51, 0.18),
      0.018,
      0.018,
      accentMat,
      6
    );
    const scoopMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.16), innerPlasticMat);
    scoopMesh.position.set(side * 0.21, 0.61, 0.14);
    leanGroup.add(scoopUpper, scoopLower, scoopMesh);
  }

  // Stepped two-up sport seat with orange contrast stitching (Photos 1 & 2)
  const riderSeat = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.11, 0.42), seatMat);
  riderSeat.position.set(0, 0.78, 0.15);
  riderSeat.castShadow = true;
  leanGroup.add(riderSeat);

  const pillionSeat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.36), seatMat);
  pillionSeat.position.set(0, 0.86, 0.5);
  pillionSeat.rotation.x = 0.07;
  pillionSeat.castShadow = true;
  leanGroup.add(pillionSeat);

  // Split sculpted wing passenger grab rails curving cleanly outward (Photos 1 & 2!)
  for (const side of [-1, 1]) {
    const railPts = [
      new THREE.Vector3(side * 0.18, 0.85, 0.4),
      new THREE.Vector3(side * 0.21, 0.89, 0.58),
      new THREE.Vector3(side * 0.175, 0.905, 0.73),
    ];
    leanGroup.add(createTube(railPts[0], railPts[1], 0.019, 0.021, darkMetalMat, 8));
    leanGroup.add(createTube(railPts[1], railPts[2], 0.021, 0.015, darkMetalMat, 8));
  }

  // ARCHED GLOWING RED LED TAILLIGHT BAR + UPPER VISOR + LOWER PLATE LIGHT (Photo 1 & 2!)
  const tailVisor = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.032, 0.12), bodyMat);
  tailVisor.position.set(0, 0.875, 0.76);
  tailVisor.rotation.x = 0.16;
  leanGroup.add(tailVisor);

  // 3-segment curved horizontal glowing red LED bar (arches across the tail just like Photo 2!)
  const tailCenter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.044, 0.048), taillightMat);
  tailCenter.position.set(0, 0.842, 0.805);
  leanGroup.add(tailCenter);

  for (const side of [-1, 1]) {
    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.038, 0.044), taillightMat);
    tailWing.position.set(side * 0.125, 0.832, 0.785);
    tailWing.rotation.y = -side * 0.36;
    tailWing.rotation.z = -side * 0.14;
    leanGroup.add(tailWing);
  }

  // Under-tail sculpted black cowl + license plate LED illuminator pod
  const underTailPod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.12), innerPlasticMat);
  underTailPod.position.set(0, 0.785, 0.76);
  leanGroup.add(underTailPod);

  // Flanking teardrop clear/amber turn-signal pods on short stalks (Photos 1 & 2!)
  for (const side of [-1, 1]) {
    leanGroup.add(
      createTube(
        new THREE.Vector3(side * 0.12, 0.76, 0.77),
        new THREE.Vector3(side * 0.175, 0.755, 0.79),
        0.01,
        0.01,
        innerPlasticMat,
        6
      )
    );
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), turnLensMat);
    lens.scale.set(1.5, 0.78, 0.82);
    lens.position.set(side * 0.195, 0.755, 0.795);
    leanGroup.add(lens);
  }

  // FLOATING BLACK "YAMAHA Revs Your Heart" LICENSE PLATE + SIDE REFLECTORS (Photos 1 & 2!)
  const plateBracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.03), innerPlasticMat);
  plateBracket.position.set(0, 0.71, 0.76);
  plateBracket.rotation.x = -0.2;
  leanGroup.add(plateBracket);

  const plateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.23, 0.132, 0.012),
    new THREE.MeshStandardMaterial({ map: createPlateTexture(), roughness: 0.42 })
  );
  plateMesh.position.set(0, 0.655, 0.81);
  plateMesh.rotation.x = -0.18;
  plateMesh.castShadow = true;
  leanGroup.add(plateMesh);

  // Side red reflectors flanking the license plate bracket (Photo 1!)
  for (const side of [-1, 1]) {
    const sideRefl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, 0.024), reflectorMat);
    sideRefl.position.set(side * 0.122, 0.65, 0.79);
    leanGroup.add(sideRefl);
  }

  // =========================================================================
  // 3. FRONT STEERING ASSEMBLY: FORKS, WHEEL, NAKED HANDLEBAR & MIRRORS
  // =========================================================================
  const frontSteer = new THREE.Group();
  frontSteer.position.set(0, 0.86, -0.49);
  leanGroup.add(frontSteer);

  const frontWheel = buildScooterWheel(wheelRadius, tireTube, rimMat, accentMat, tireMat, true, -1);
  frontWheel.position.set(0, wheelRadius - 0.86, frontWheelZ - -0.49);
  frontSteer.add(frontWheel);

  for (const side of [-1, 1]) {
    const topPt = new THREE.Vector3(side * 0.09, -0.08, -0.02);
    const botPt = new THREE.Vector3(side * 0.09, wheelRadius - 0.86, frontWheelZ - -0.49);
    frontSteer.add(createTube(botPt, topPt, 0.022, 0.024, darkMetalMat, 8));
  }

  const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.05, 0.36), bodyMat);
  frontFender.position.set(0, wheelRadius - 0.86 + 0.28, frontWheelZ - -0.49 - 0.02);
  frontFender.rotation.x = 0.24;
  frontSteer.add(frontFender);

  // Naked street-style handlebar + risers + switch cubes + grips + brake levers (Photo 2!)
  const barCenter = new THREE.Vector3(0, 0.165, 0.0);
  const barL = new THREE.Vector3(-0.35, 0.185, 0.065);
  const barR = new THREE.Vector3(0.35, 0.185, 0.065);
  frontSteer.add(createTube(new THREE.Vector3(-0.04, 0.04, 0), new THREE.Vector3(-0.04, 0.16, 0), 0.018, 0.018, darkMetalMat, 8));
  frontSteer.add(createTube(new THREE.Vector3(0.04, 0.04, 0), new THREE.Vector3(0.04, 0.16, 0), 0.018, 0.018, darkMetalMat, 8));
  frontSteer.add(createTube(barL, barCenter, 0.014, 0.014, darkMetalMat, 8));
  frontSteer.add(createTube(barCenter, barR, 0.014, 0.014, darkMetalMat, 8));

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.12, 8), innerPlasticMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.32, 0.185, 0.065);
    frontSteer.add(grip);

    // Switchgear cube + brake fluid reservoir
    const swCube = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.05), innerPlasticMat);
    swCube.position.set(side * 0.23, 0.185, 0.055);
    frontSteer.add(swCube);

    // Brake lever
    frontSteer.add(
      createTube(
        new THREE.Vector3(side * 0.24, 0.18, 0.025),
        new THREE.Vector3(side * 0.36, 0.178, 0.01),
        0.006,
        0.005,
        chromeMat,
        6
      )
    );
  }

  // Digital LCD speedometer cluster
  const meterBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.085, 0.045), innerPlasticMat);
  meterBody.position.set(0, 0.22, -0.05);
  meterBody.rotation.x = -0.45;
  frontSteer.add(meterBody);

  const meterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.135, 0.065),
    new THREE.MeshBasicMaterial({ map: createDashTexture() })
  );
  meterScreen.position.set(0, 0.224, -0.026);
  meterScreen.rotation.x = -0.45;
  frontSteer.add(meterScreen);

  // Sleek diamond wing mirrors (Photo 2!)
  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe6f0fa,
    roughness: 0.06,
    metalness: 0.94,
  });
  for (const side of [-1, 1]) {
    const stalkBase = new THREE.Vector3(side * 0.19, 0.19, 0.04);
    const stalkMid = new THREE.Vector3(side * 0.26, 0.33, 0.03);
    const stalkTop = new THREE.Vector3(side * 0.34, 0.39, 0.02);
    frontSteer.add(createTube(stalkBase, stalkMid, 0.006, 0.006, darkMetalMat, 6));
    frontSteer.add(createTube(stalkMid, stalkTop, 0.006, 0.006, darkMetalMat, 6));

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.078, 0.022), innerPlasticMat);
    housing.position.copy(stalkTop).add(new THREE.Vector3(side * 0.045, 0.015, 0));
    housing.rotation.z = side * 0.16;
    housing.rotation.y = -side * 0.2;
    frontSteer.add(housing);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.064), mirrorGlassMat);
    glass.position.copy(housing.position).add(new THREE.Vector3(0, 0, 0.013));
    glass.rotation.copy(housing.rotation);
    frontSteer.add(glass);
  }

  // =========================================================================
  // 4. NATURAL PROPORTIONED TAIWANESE SCOOTER RIDER
  // Seated comfortably on the mid-saddle with visible denim thighs/knees flanking the leg-shield,
  // sneakers resting on the floorboard, relaxed forward scooter torso lean (~16 deg),
  // dropped natural elbows, and hands locked directly onto the handlebar grips.
  // =========================================================================
  const riderRoot = new THREE.Group();
  // Seated slightly further forward on the rider portion of the stepped saddle (z = 0.08, y = 0.80)
  riderRoot.position.set(0, 0.80, 0.08);
  leanGroup.add(riderRoot);

  let helmetTex = createRacingHelmetTexture(false);
  const helmetMat = new THREE.MeshStandardMaterial({
    map: helmetTex,
    roughness: 0.22,
    metalness: 0.18,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x090b0f,
    roughness: 0.06,
    metalness: 0.92,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    map: createRidingJacketTexture(),
    roughness: 0.74,
    metalness: 0.06,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x2c333d,
    roughness: 0.78,
  });
  const hoodMat = new THREE.MeshStandardMaterial({
    color: 0x454f5e,
    roughness: 0.8,
  });
  const denimMat = new THREE.MeshStandardMaterial({
    map: createDenimTexture(),
    roughness: 0.86,
    metalness: 0.02,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    roughness: 0.62,
  });
  const sneakerUpperMat = new THREE.MeshStandardMaterial({
    color: 0x20242a,
    roughness: 0.78,
  });
  const sneakerWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf0f2f5,
    roughness: 0.68,
  });

  // Sculpted denim-clad pelvis/hips seated firmly on the saddle (wider & clearly visible!)
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12), denimMat);
  pelvis.scale.set(1.12, 0.66, 0.96);
  pelvis.position.set(0, 0.03, 0.02);
  pelvis.castShadow = true;
  riderRoot.add(pelvis);

  // Subtle leather belt dividing jacket from jeans so waist proportion reads clearly
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.174, 0.042, 14),
    gloveMat
  );
  belt.scale.set(1.06, 1.0, 0.86);
  belt.position.set(0, 0.11, 0.0);
  riderRoot.add(belt);

  // Upper torso rig (natural ~16 deg relaxed scooter lean, pivots slightly into corners)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.12, 0.0);
  riderRoot.add(torsoGroup);

  // Realistic adult torso proportions (~0.52m from waist to shoulder top)
  const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.165, 0.28, 16), jacketMat);
  lowerTorso.scale.set(1.08, 1.0, 0.82);
  lowerTorso.position.set(0, 0.14, -0.025);
  lowerTorso.rotation.x = -0.22;
  lowerTorso.castShadow = true;
  torsoGroup.add(lowerTorso);

  const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.162, 0.30, 16), jacketMat);
  upperTorso.scale.set(1.18, 1.0, 0.78);
  upperTorso.position.set(0, 0.39, -0.085);
  upperTorso.rotation.x = -0.26;
  upperTorso.castShadow = true;
  torsoGroup.add(upperTorso);

  // Contrasting slate-grey jacket hood resting behind collar
  const jacketHood = new THREE.Mesh(new THREE.SphereGeometry(0.112, 12, 10), hoodMat);
  jacketHood.scale.set(1.22, 0.48, 0.92);
  jacketHood.position.set(0, 0.52, -0.03);
  jacketHood.rotation.x = 0.25;
  jacketHood.castShadow = true;
  torsoGroup.add(jacketHood);

  // Broad, natural jacket shoulders
  for (const side of [-1, 1]) {
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), hoodMat);
    shCap.scale.set(1.06, 0.9, 1.0);
    shCap.position.set(side * 0.22, 0.49, -0.1);
    shCap.castShadow = true;
    torsoGroup.add(shCap);
  }

  // Proportionate SHOEI Full-Face Helmet (properly sized relative to adult shoulders!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.67, -0.145);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.068, 0.10, 10), sleeveMat);
  neck.position.set(0, -0.095, 0.01);
  headGroup.add(neck);

  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 16), helmetMat);
  helmetShell.scale.set(0.94, 1.02, 1.12);
  helmetShell.rotation.y = -Math.PI / 2;
  helmetShell.castShadow = true;
  headGroup.add(helmetShell);

  const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.088, 0.125), darkMetalMat);
  chinGuard.position.set(0, -0.05, -0.075);
  headGroup.add(chinGuard);

  const actionCam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.038, 0.03), innerPlasticMat);
  actionCam.position.set(0, -0.05, -0.15);
  headGroup.add(actionCam);

  const aeroWing = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.028, 0.078), innerPlasticMat);
  aeroWing.position.set(0, 0.05, 0.124);
  aeroWing.rotation.x = 0.26;
  headGroup.add(aeroWing);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 16, 10, -Math.PI * 0.44, Math.PI * 0.88, Math.PI * 0.34, Math.PI * 0.25),
    visorMat
  );
  visor.rotation.y = Math.PI;
  visor.position.set(0, 0.01, -0.015);
  headGroup.add(visor);

  // Relaxed Taiwanese Scooter Arms: elbows drop naturally downward & slightly outward,
  // forearms reach smoothly forward directly onto the handlebar grips (world y=1.045, z=-0.425)!
  // In torsoGroup local space (world origin 0, 0.92, 0.08): grip is at (±0.32, 0.125, -0.505)
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Vector3(side * 0.225, 0.48, -0.1);
    const elbow = new THREE.Vector3(side * 0.285, 0.22, -0.22);
    const wrist = new THREE.Vector3(side * 0.32, 0.128, -0.495);

    torsoGroup.add(createTube(shoulder, elbow, 0.056, 0.048, sleeveMat, 10));
    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), sleeveMat);
    elbowPad.position.copy(elbow);
    torsoGroup.add(elbowPad);

    torsoGroup.add(createTube(elbow, wrist, 0.046, 0.036, sleeveMat, 10));

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), gloveMat);
    glove.scale.set(0.95, 0.82, 1.2);
    glove.position.set(side * 0.32, 0.126, -0.515);
    torsoGroup.add(glove);

    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.016, 0.02), darkMetalMat);
    knuckle.position.set(side * 0.32, 0.15, -0.515);
    torsoGroup.add(knuckle);
  }

  // Classic Taiwanese Scooter Leg Posture:
  // Blue denim thighs angle outward & forward around the mid-body, knees clearly visible
  // flanking the leg-shield, shins drop straight down to sneakers planted on the floorboard!
  for (const side of [-1, 1]) {
    const hip = new THREE.Vector3(side * 0.165, 0.01, -0.01);
    const knee = new THREE.Vector3(side * 0.245, -0.12, -0.34);
    const ankle = new THREE.Vector3(side * 0.225, -0.46, -0.31);

    riderRoot.add(createTube(hip, knee, 0.082, 0.066, denimMat, 12));
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), denimMat);
    kneeCap.position.copy(knee);
    riderRoot.add(kneeCap);
    riderRoot.add(createTube(knee, ankle, 0.062, 0.046, denimMat, 12));

    // High-top sneaker resting solidly on the scooter floorboard (slightly visible from behind!)
    const sneakerGroup = new THREE.Group();
    sneakerGroup.position.set(side * 0.225, -0.495, -0.36);
    sneakerGroup.rotation.y = -side * 0.14;

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.072, 0.22), sneakerUpperMat);
    upper.position.y = 0.016;
    upper.castShadow = true;
    sneakerGroup.add(upper);

    const whiteSole = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.025, 0.23), sneakerWhiteMat);
    whiteSole.position.y = -0.022;
    sneakerGroup.add(whiteSole);

    const whiteToe = new THREE.Mesh(new THREE.SphereGeometry(0.047, 8, 6), sneakerWhiteMat);
    whiteToe.scale.set(1.0, 0.62, 0.85);
    whiteToe.position.set(0, -0.002, -0.1);
    sneakerGroup.add(whiteToe);

    riderRoot.add(sneakerGroup);
  }

  // =========================================================================
  // 5. ANIMATION & THEME CONTROLS
  // =========================================================================
  let smoothedLean = 0;

  return {
    root,
    leanGroup,
    frontSteer,
    frontWheel,
    rearWheel,
    setBrakeIntensity(amount: number) {
      taillightMat.emissiveIntensity = 1.25 + THREE.MathUtils.clamp(amount, 0, 1) * 3.0;
    },
    setThemeColor(isWhite: boolean) {
      helmetTex.dispose();
      helmetTex = createRacingHelmetTexture(isWhite);
      helmetMat.map = helmetTex;
      helmetMat.needsUpdate = true;

      if (isWhite) {
        bodyMat.color.setHex(SCOOTER_COLORS.WHITE);
        bodyMat.roughness = 0.22;
        bodyMat.metalness = 0.14;
        accentMat.color.setHex(0x2885a8);
      } else {
        bodyMat.color.setHex(SCOOTER_COLORS.DARK_GREY);
        bodyMat.roughness = 0.34;
        bodyMat.metalness = 0.42;
        accentMat.color.setHex(0xd46b28);
      }
    },
    updateAnimation(dt: number, speed: number, steerAngle: number, leanAngle: number) {
      smoothedLean += (leanAngle - smoothedLean) * Math.min(1, dt * 11);
      leanGroup.rotation.z = smoothedLean;

      const speedNorm = THREE.MathUtils.clamp(Math.abs(speed) / 31.0, 0, 1);
      // Natural scooter weight-shift: subtle forward tuck at speed + upper body counter-balances / leans into corner
      torsoGroup.rotation.x = -speedNorm * 0.14;
      torsoGroup.rotation.z = smoothedLean * 0.22;
      headGroup.rotation.y = steerAngle * 0.48;
      headGroup.rotation.z = -smoothedLean * 0.32;

      frontSteer.rotation.y = steerAngle * 0.72;

      const spinDelta = (speed / wheelRadius) * dt;
      frontWheel.rotation.x -= spinDelta;
      rearWheel.rotation.x -= spinDelta;
    },
  };
}
