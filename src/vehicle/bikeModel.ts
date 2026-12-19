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
  updateAnimation: (dt: number, speed: number, steerAngle: number, isPedaling: boolean, leanAngle: number) => void;
}

/**
 * Helper to create a tapered tube segment connecting world-local point A to point B.
 */
function createTubeBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  rBottom: number,
  rTop: number,
  material: THREE.Material,
  radialSegments = 8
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

/**
 * Crisp white "GIANT" down-tube decal texture.
 */
function createGiantLogoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = '#eef3f7';
  ctx.font = 'italic 900 44px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GIANT', 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Black & gold pro cycling jersey back/torso texture (matching the user's illustration:
 * matte black aero jersey, subtle gold geometric accents, gold sleeve bands, red right cuff & 3 rear pockets!).
 */
function createJerseyTexture(altTheme = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base jersey color
  ctx.fillStyle = altTheme ? '#eef2f5' : '#181a1d';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle geometric gold/red aero pattern
  ctx.strokeStyle = altTheme ? 'rgba(205, 38, 38, 0.25)' : 'rgba(209, 170, 74, 0.22)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(40 + i * 40, 80 + (i % 2) * 35, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Gold horizontal waist & upper chest accent stripe
  ctx.fillStyle = altTheme ? '#cc2222' : '#d4a948';
  ctx.fillRect(0, 162, 256, 8);
  ctx.fillRect(108, 48, 40, 10);

  // Classic 3 cycling rear jersey pockets (prominent from chase camera!)
  ctx.strokeStyle = altTheme ? '#b8c2cc' : '#32363c';
  ctx.lineWidth = 4;
  ctx.fillStyle = altTheme ? '#dde4ea' : '#121417';
  for (let p = 0; p < 3; p++) {
    const px = 42 + p * 60;
    ctx.fillRect(px, 174, 52, 62);
    ctx.strokeRect(px, 174, 52, 62);
  }

  // Subtle gold safety reflection pip on center pocket
  ctx.fillStyle = altTheme ? '#cc2222' : '#e5bd5a';
  ctx.fillRect(114, 180, 28, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * White & black vented aero road-cycling helmet texture (matching the illustration!).
 */
function createHelmetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2f5f8';
  ctx.fillRect(0, 0, 256, 128);

  // Bold aerodynamic black vent slots running front-to-back
  ctx.fillStyle = '#1b1f24';
  for (let x = 18; x < 240; x += 32) {
    ctx.beginPath();
    ctx.roundRect(x, 18, 16, 46, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + 8, 72, 14, 34, 5);
    ctx.fill();
  }

  // Black lower shell rim
  ctx.fillStyle = '#15181c';
  ctx.fillRect(0, 114, 256, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Detailed 700c deep-section carbon aero road wheel (radius 0.345m).
 */
function buildRoadWheel(
  tireMat: THREE.Material,
  carbonRimMat: THREE.Material,
  spokeMat: THREE.Material,
  hubMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();

  // Slim 700x28c rubber road tire
  const tireGeo = new THREE.TorusGeometry(0.325, 0.024, 12, 32);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Deep-section carbon aero rim
  const rimGeo = new THREE.TorusGeometry(0.292, 0.022, 10, 32);
  rimGeo.rotateY(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, carbonRimMat);
  rim.castShadow = true;
  wheel.add(rim);

  // Fine silver/dark aero spokes (12 spokes)
  const spokeGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.56, 4);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI;
    const sp = new THREE.Mesh(spokeGeo, spokeMat);
    sp.rotation.x = angle;
    wheel.add(sp);
  }

  // Center hub
  const hubGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.09, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, hubMat);
  wheel.add(hub);

  return wheel;
}

/**
 * Builds the GIANT Matte-Black Aero Carbon Road Bike + Animated Pedaling Road Cyclist!
 * Local coordinate system: Forward = -Z, Rear = +Z, Ground = Y = 0.
 */
export function createGiantRoadBikeRig(): BikeRig {
  const root = new THREE.Group();
  root.name = 'GiantRoadBike';

  // Everything tilts smoothly around the tire contact patch (Y = 0) when carving corners!
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  // =========================================================================
  // MATERIALS
  // =========================================================================
  const frameMat = new THREE.MeshPhysicalMaterial({
    color: 0x181b1f, // Matte Stealth Carbon Black
    metalness: 0.3,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.3,
  });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.88 });
  const carbonRimMat = new THREE.MeshStandardMaterial({
    color: 0x22262c,
    metalness: 0.45,
    roughness: 0.28,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xbac4cc,
    metalness: 0.85,
    roughness: 0.22,
  });
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x7b838a,
    metalness: 0.7,
    roughness: 0.35,
  });
  const barTapeMat = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.9 });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2020,
    emissive: 0xff1111,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Cyclist materials (matching illustration: white vented helmet, black-gold jersey, white shoes/socks)
  const jerseyTexDefault = createJerseyTexture(false);
  const jerseyTexAlt = createJerseyTexture(true);
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTexDefault,
    roughness: 0.72,
  });
  const bibShortsMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.78 });
  const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xd4a948, roughness: 0.45 });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfad87, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.85 });
  const helmetMat = new THREE.MeshStandardMaterial({
    map: createHelmetTexture(),
    roughness: 0.32,
    metalness: 0.1,
  });
  const whiteShoeMat = new THREE.MeshStandardMaterial({ color: 0xf1f4f7, roughness: 0.42 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.8 });

  // =========================================================================
  // 1. GIANT AERO CARBON FRAME GEOMETRY (Wheelbase = 1.02m, wheel radius = 0.345m)
  // =========================================================================
  const rearAxle = new THREE.Vector3(0, 0.345, 0.52);
  const frontAxle = new THREE.Vector3(0, 0.345, -0.52);
  const bbPos = new THREE.Vector3(0, 0.29, 0.08); // Bottom bracket
  const seatCluster = new THREE.Vector3(0, 0.80, 0.22);
  const headTop = new THREE.Vector3(0, 0.84, -0.34);
  const headBottom = new THREE.Vector3(0, 0.69, -0.39);
  const saddleTop = new THREE.Vector3(0, 0.99, 0.27);

  // Main diamond aero frame tubes
  leanGroup.add(
    createTubeBetween(bbPos, headBottom, 0.032, 0.028, frameMat), // Down tube
    createTubeBetween(seatCluster, headTop, 0.022, 0.026, frameMat), // Top tube
    createTubeBetween(bbPos, seatCluster, 0.024, 0.022, frameMat), // Seat tube
    createTubeBetween(headBottom, headTop, 0.025, 0.024, frameMat), // Head tube
    createTubeBetween(seatCluster, saddleTop, 0.017, 0.016, frameMat) // Aero seatpost
  );

  // Left & right chainstays and seatstays
  for (const side of [-1, 1]) {
    const axleSide = new THREE.Vector3(side * 0.062, rearAxle.y, rearAxle.z);
    const bbSide = new THREE.Vector3(side * 0.028, bbPos.y, bbPos.z);
    const seatStayTop = new THREE.Vector3(side * 0.02, 0.72, 0.20);
    leanGroup.add(
      createTubeBetween(bbSide, axleSide, 0.016, 0.011, frameMat, 6),
      createTubeBetween(seatStayTop, axleSide, 0.012, 0.010, frameMat, 6)
    );
  }

  // "GIANT" white logo decals along left & right sides of the down tube
  const giantLogoMat = new THREE.MeshBasicMaterial({
    map: createGiantLogoTexture(),
    transparent: true,
    depthWrite: false,
  });
  const downMid = new THREE.Vector3().addVectors(bbPos, headBottom).multiplyScalar(0.5);
  const downAngle = Math.atan2(headBottom.y - bbPos.y, bbPos.z - headBottom.z);
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.075), giantLogoMat);
    decal.position.set(side * 0.033, downMid.y, downMid.z);
    decal.rotation.y = side * Math.PI * 0.5;
    decal.rotation.z = side * -downAngle;
    leanGroup.add(decal);
  }

  // White/black cycling water bottle mounted inside frame triangle (from illustration!)
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(0, 0.49, 0.02);
  bottleGroup.rotation.x = 0.68;
  const bottleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.17, 12),
    whiteShoeMat
  );
  const bottleCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.032, 0.045, 12),
    barTapeMat
  );
  bottleCap.position.y = 0.105;
  const bottleBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.035, 12),
    barTapeMat
  );
  bottleGroup.add(bottleBody, bottleCap, bottleBand);
  leanGroup.add(bottleGroup);

  // Slim racing saddle + rear red safety tail light
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.032, 0.27), barTapeMat);
  saddle.position.set(0, 1.01, 0.25);
  saddle.castShadow = true;
  leanGroup.add(saddle);

  const rearTailLight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.028), brakeLightMat);
  rearTailLight.position.set(0, 0.91, 0.275);
  leanGroup.add(rearTailLight);

  // =========================================================================
  // 2. REAR WHEEL, CASSETTE & CRANKSET
  // =========================================================================
  const rearWheel = buildRoadWheel(tireMat, carbonRimMat, spokeMat, metalMat);
  rearWheel.position.copy(rearAxle);
  leanGroup.add(rearWheel);

  // Rear gear cassette & chainring
  const cassette = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.038, 0.025, 14), metalMat);
  cassette.rotation.z = Math.PI / 2;
  cassette.position.set(0.045, rearAxle.y, rearAxle.z);
  leanGroup.add(cassette);

  // Crankset rotating around bottom bracket
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bbPos);
  leanGroup.add(crankGroup);

  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.012, 18), frameMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.x = 0.058;
  crankGroup.add(chainring);

  const crankLen = 0.17;
  const leftCrankArm = new THREE.Mesh(new THREE.BoxGeometry(0.016, crankLen, 0.028), frameMat);
  leftCrankArm.position.set(-0.075, -crankLen * 0.5, 0);
  const rightCrankArm = new THREE.Mesh(new THREE.BoxGeometry(0.016, crankLen, 0.028), frameMat);
  rightCrankArm.position.set(0.075, crankLen * 0.5, 0);
  crankGroup.add(leftCrankArm, rightCrankArm);

  // =========================================================================
  // 3. FRONT STEERING ASSEMBLY (Aero Fork, Stem, Drop Handlebars, STI Hoods & Front Wheel)
  // =========================================================================
  const frontSteer = new THREE.Group();
  frontSteer.position.copy(headBottom);
  leanGroup.add(frontSteer);

  // Local coordinates relative to headBottom
  const forkTipOffset = new THREE.Vector3().subVectors(frontAxle, headBottom);
  const stemBase = new THREE.Vector3().subVectors(headTop, headBottom);
  const stemTip = new THREE.Vector3(0, stemBase.y + 0.06, stemBase.z - 0.11);

  for (const side of [-1, 1]) {
    const forkTop = new THREE.Vector3(side * 0.022, 0.02, 0);
    const forkDrop = new THREE.Vector3(side * 0.055, forkTipOffset.y, forkTipOffset.z);
    frontSteer.add(createTubeBetween(forkTop, forkDrop, 0.014, 0.022, frameMat, 6));
  }

  // Stem & horizontal handlebar tops
  frontSteer.add(createTubeBetween(stemBase, stemTip, 0.016, 0.016, frameMat, 6));

  const barTop = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 10), barTapeMat);
  barTop.rotation.z = Math.PI / 2;
  barTop.position.copy(stemTip);
  frontSteer.add(barTop);

  // Drop handlebar hooks & STI brake/shift levers (iconic road bike silhouette!)
  const dropCurveGeo = new THREE.TorusGeometry(0.065, 0.013, 8, 12, Math.PI * 1.15);
  dropCurveGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const drop = new THREE.Mesh(dropCurveGeo, barTapeMat);
    drop.position.set(side * 0.21, stemTip.y - 0.065, stemTip.z - 0.03);
    drop.rotation.x = -Math.PI * 0.5;
    frontSteer.add(drop);

    // STI Hoods + brake levers sticking up on front of drops
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.075, 0.055), barTapeMat);
    hood.position.set(side * 0.21, stemTip.y + 0.02, stemTip.z - 0.095);
    hood.rotation.x = 0.28;
    frontSteer.add(hood);
  }

  const frontWheel = buildRoadWheel(tireMat, carbonRimMat, spokeMat, metalMat);
  frontWheel.position.copy(forkTipOffset);
  frontSteer.add(frontWheel);

  // =========================================================================
  // 4. ROAD CYCLIST FIGURE (Matching illustration: white vented helmet, black-gold jersey,
  //    white cycling shoes & socks, REAL animated pedaling legs!)
  // =========================================================================
  const riderGroup = new THREE.Group();
  leanGroup.add(riderGroup);

  // Pelvis / seated bib shorts
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.24), bibShortsMat);
  pelvis.position.set(0, 1.08, 0.24);
  pelvis.castShadow = true;
  riderGroup.add(pelvis);

  // Forward-leaning aero cycling torso (black & gold jersey with 3 rear pockets!)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.12, 0.20);
  torsoPivot.rotation.x = -0.82; // Aggressive road cycling aero tuck!
  riderGroup.add(torsoPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.48, 0.19), jerseyMat);
  torso.position.set(0, 0.24, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Sculpted upper shoulders
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.12, 0.18), jerseyMat);
  shoulders.position.set(0, 0.44, 0.01);
  shoulders.castShadow = true;
  torsoPivot.add(shoulders);

  // Neck & Head + White/Black Vented Aero Cycling Helmet
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0.02);
  headPivot.rotation.x = 0.68; // Eyes looking straight ahead down Route 9!
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.09, 8), skinMat);
  neck.position.set(0, -0.02, 0);
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), skinMat);
  head.position.set(0, 0.07, 0);
  head.castShadow = true;
  headPivot.add(head);

  // Short dark hair back/sides visible under helmet
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 10), hairMat);
  hairBack.position.set(0, 0.08, 0.018);
  hairBack.scale.set(1.0, 0.92, 0.96);
  headPivot.add(hairBack);

  // Iconic white & black vented road helmet (aero teardrop profile!)
  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 12), helmetMat);
  helmetShell.position.set(0, 0.115, 0.012);
  helmetShell.scale.set(1.02, 0.84, 1.24);
  helmetShell.castShadow = true;
  headPivot.add(helmetShell);

  // Helmet rear retention dial (subtle black detail facing chase camera)
  const dial = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.03), barTapeMat);
  dial.position.set(0, 0.06, 0.125);
  headPivot.add(dial);

  // Arms reaching from shoulders to drop handlebar hoods (short jersey sleeve + gold/red cuff + skin forearm + black gloves)
  const shoulderWorldY = 1.41;
  const shoulderWorldZ = -0.14;
  const handWorldY = headBottom.y + stemTip.y + 0.03;
  const handWorldZ = headBottom.z + stemTip.z - 0.08;

  for (const side of [-1, 1]) {
    const shPos = new THREE.Vector3(side * 0.20, shoulderWorldY, shoulderWorldZ);
    const elbowPos = new THREE.Vector3(side * 0.23, 1.22, -0.34);
    const handPos = new THREE.Vector3(side * 0.21, handWorldY, handWorldZ);

    // Jersey sleeve upper arm
    riderGroup.add(createTubeBetween(shPos, elbowPos, 0.044, 0.048, jerseyMat, 8));
    // Gold sleeve cuff band (and iconic red accent on right sleeve matching illustration!)
    const cuffMid = new THREE.Vector3().lerpVectors(shPos, elbowPos, 0.72);
    const cuffEnd = new THREE.Vector3().lerpVectors(shPos, elbowPos, 0.86);
    riderGroup.add(
      createTubeBetween(cuffMid, cuffEnd, 0.047, 0.047, side > 0 ? redAccentMat : goldAccentMat, 8)
    );
    // Forearm & cycling glove gripping STI hood
    riderGroup.add(createTubeBetween(elbowPos, handPos, 0.034, 0.040, skinMat, 8));
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.085), gloveMat);
    glove.position.copy(handPos);
    riderGroup.add(glove);
  }

  // =========================================================================
  // 5. ANIMATED 2-SEGMENT PEDALING LEGS (Thigh + Calf + White Sock + White Cycling Shoe)
  // =========================================================================
  interface LegMeshes {
    hipPos: THREE.Vector3;
    thigh: THREE.Mesh;
    shin: THREE.Mesh;
    sock: THREE.Mesh;
    shoe: THREE.Mesh;
    side: number;
  }

  const thighLen = 0.43;
  const shinLen = 0.42;

  function makeLeg(side: number): LegMeshes {
    // Upper thigh (bib shorts upper half + skin lower half via two merged or layered cylinders)
    const thighGeo = new THREE.CylinderGeometry(0.054, 0.068, thighLen, 8);
    const thigh = new THREE.Mesh(thighGeo, bibShortsMat);
    thigh.castShadow = true;

    const shinGeo = new THREE.CylinderGeometry(0.036, 0.048, shinLen * 0.72, 8);
    const shin = new THREE.Mesh(shinGeo, skinMat);
    shin.castShadow = true;

    const sockGeo = new THREE.CylinderGeometry(0.038, 0.040, shinLen * 0.34, 8);
    const sock = new THREE.Mesh(sockGeo, whiteShoeMat);

    // Sleek white road cycling shoe with 3 velcro straps feel
    const shoeGeo = new THREE.BoxGeometry(0.082, 0.065, 0.21);
    const shoe = new THREE.Mesh(shoeGeo, whiteShoeMat);
    shoe.castShadow = true;

    riderGroup.add(thigh, shin, sock, shoe);
    return {
      hipPos: new THREE.Vector3(side * 0.11, 1.04, 0.24),
      thigh,
      shin,
      sock,
      shoe,
      side,
    };
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Reusable scratch vectors for 2-bone leg IK (zero GC per frame)
  const tmpFoot = new THREE.Vector3();
  const tmpKnee = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpSockTop = new THREE.Vector3();

  function positionSegment(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    tmpDir.subVectors(b, a).normalize();
    mesh.quaternion.setFromUnitVectors(tmpUp, tmpDir);
  }

  function solveLegIK(leg: LegMeshes, pedalAngle: number): void {
    // Foot target locked 1-to-1 to the spinning crank arm tip (crankGroup.rotation.x = -crankAngle)
    const px = leg.side * 0.115;
    const py = bbPos.y + Math.cos(pedalAngle) * crankLen + 0.035;
    const pz = bbPos.z - Math.sin(pedalAngle) * crankLen;
    tmpFoot.set(px, py, pz);

    // 2D law-of-cosines IK in (z, y) plane with knee bending FORWARD (-Z)
    const dz = tmpFoot.z - leg.hipPos.z;
    const dy = tmpFoot.y - leg.hipPos.y;
    const d = THREE.MathUtils.clamp(Math.hypot(dz, dy), 0.15, thighLen + shinLen - 0.02);

    const cosAlpha = THREE.MathUtils.clamp(
      (thighLen * thighLen + d * d - shinLen * shinLen) / (2 * thighLen * d),
      -1,
      1
    );
    const alpha = Math.acos(cosAlpha);
    const baseAngle = Math.atan2(dy, dz); // angle from +Z toward +Y
    // Knee bends forward (toward -Z => smaller Z, higher Y => subtract alpha in atan2(y,z))
    const kneeAngle = baseAngle - alpha;

    const kz = leg.hipPos.z + Math.cos(kneeAngle) * thighLen;
    const ky = leg.hipPos.y + Math.sin(kneeAngle) * thighLen;
    tmpKnee.set(leg.side * 0.12, ky, kz);

    positionSegment(leg.thigh, leg.hipPos, tmpKnee);

    // Split lower leg cleanly into skin calf + white cycling sock
    tmpSockTop.lerpVectors(tmpKnee, tmpFoot, 0.68);
    positionSegment(leg.shin, tmpKnee, tmpSockTop);
    positionSegment(leg.sock, tmpSockTop, tmpFoot);

    // White cycling shoe sits level on the pedal
    leg.shoe.position.set(px, py - 0.02, pz - 0.03);
    leg.shoe.rotation.x = 0.08;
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
      frameMat.color.setHex(isAlt ? 0xe8edf2 : 0x181b1f);
      jerseyMat.map = isAlt ? jerseyTexAlt : jerseyTexDefault;
      jerseyMat.needsUpdate = true;
    },
    updateAnimation(
      dt: number,
      speed: number,
      steerAngle: number,
      isPedaling: boolean,
      leanAngle: number
    ) {
      // Smoothly lean entire road bike & rider into corners!
      smoothLean += (leanAngle - smoothLean) * Math.min(1, dt * 10);
      leanGroup.rotation.z = smoothLean;

      // Steer front fork & drop handlebars
      frontSteer.rotation.y = steerAngle * 0.85;

      // Spin 700c wheels accurately (radius = 0.345m)
      const wheelSpin = (speed / 0.345) * dt;
      frontWheel.rotation.x -= wheelSpin;
      rearWheel.rotation.x -= wheelSpin;

      // Spin crankset & animated legs when pedaling (coasts with level cranks when off throttle!)
      if (isPedaling && speed > 0.2) {
        const cadence = 5.5 + Math.min(speed, 22) * 0.35; // ~75-115 RPM realistic cycling cadence
        crankAngle += cadence * dt;
      } else if (Math.abs(speed) > 0.5) {
        // Settle gently toward flat coasting pedal stance (0 / PI)
        const targetCoast = Math.round(crankAngle / Math.PI) * Math.PI;
        crankAngle += (targetCoast - crankAngle) * Math.min(1, dt * 3.5);
      }

      crankGroup.rotation.x = -crankAngle;
      solveLegIK(rightLeg, crankAngle);
      solveLegIK(leftLeg, crankAngle + Math.PI);

      // Subtle aero body bobbing rhythm when pedaling hard out of corners
      const bob = isPedaling && speed > 1.5 ? Math.sin(crankAngle * 2) * 0.018 : 0;
      torsoPivot.rotation.x = -0.82 + bob;
      torsoPivot.rotation.z = isPedaling && speed > 1.5 ? Math.sin(crankAngle) * 0.045 : 0;

      // Safety rear taillight gently pulses while cruising, blazes bright red on braking!
      blinkTime += dt;
      const pulse = 0.9 + Math.sin(blinkTime * 7.0) * 0.45;
      brakeLightMat.emissiveIntensity = currentBrake > 0.1 ? 3.8 : pulse;
    },
  };
}
