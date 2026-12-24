import * as THREE from 'three';
import { ROAD_HALF_WIDTH, TrackData } from '../track/trackData';

function createChevronTexture(pointRight: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5c400';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#141414';
  ctx.beginPath();
  if (pointRight) {
    ctx.moveTo(28, 14);
    ctx.lineTo(68, 14);
    ctx.lineTo(106, 64);
    ctx.lineTo(68, 114);
    ctx.lineTo(28, 114);
    ctx.lineTo(66, 64);
  } else {
    ctx.moveTo(100, 14);
    ctx.lineTo(60, 14);
    ctx.lineTo(22, 64);
    ctx.lineTo(60, 114);
    ctx.lineTo(100, 114);
    ctx.lineTo(62, 64);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKmMarkerTexture(routeLabel: string, kmLabel: string, shieldColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // White concrete post face
  ctx.fillStyle = '#e7ecef';
  ctx.fillRect(0, 0, 128, 256);

  // Taiwanese provincial highway shield header
  ctx.fillStyle = shieldColor;
  ctx.fillRect(14, 18, 100, 94);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 22, 92, 86);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(routeLabel, 64, 68);

  // Kilometer number
  ctx.fillStyle = '#1a2026';
  ctx.font = 'bold 42px "Segoe UI", sans-serif';
  ctx.fillText(kmLabel, 64, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Iconic Taiwanese blue circular Bikeway sign (自行車專用道).
 */
function createBikeRouteSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#0d6efd';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();

  // Simple crisp white bicycle silhouette
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(41, 78, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(87, 78, 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(41, 78);
  ctx.lineTo(59, 54);
  ctx.lineTo(80, 54);
  ctx.lineTo(87, 78);
  ctx.moveTo(59, 54);
  ctx.lineTo(63, 78);
  ctx.lineTo(41, 78);
  ctx.moveTo(76, 46);
  ctx.lineTo(84, 46);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Iconic Taiwanese Taipower yellow/black diagonal striped concrete utility pole texture.
 */
function createTaipowerPoleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c8287';
  ctx.fillRect(0, 0, 64, 256);

  ctx.fillStyle = '#f2be1a';
  ctx.fillRect(0, 192, 64, 64);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 9;
  for (let y = 186; y < 276; y += 22) {
    ctx.beginPath();
    ctx.moveTo(-10, y);
    ctx.lineTo(74, y - 28);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpeedLimitTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#15181c';
  ctx.font = 'bold 52px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('40', 64, 67);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindingWarningTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#f4f6f8';
  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.lineTo(116, 110);
  ctx.lineTo(12, 110);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#15181c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(58, 98);
  ctx.bezierCurveTo(40, 82, 84, 70, 64, 48);
  ctx.stroke();

  ctx.fillStyle = '#15181c';
  ctx.beginPath();
  ctx.moveTo(64, 34);
  ctx.lineTo(75, 52);
  ctx.lineTo(53, 52);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildRoadsideProps(track: TrackData): THREE.Group {
  if (track.routeId === 'coastal') {
    return buildCoastalProps(track);
  }
  if (track.routeId === 'oldstreet') {
    const empty = new THREE.Group();
    empty.name = 'OldStreetRoadProps';
    return empty;
  }
  return buildRoute9Props(track);
}

/**
 * Coastal Sunshine Bikeway / Tai-2 Coastal Highway Props:
 * Keeps ocean horizon uncluttered while adding authentic Taiwanese coastal charm:
 * - Blue circular Bike Route signs (自行車專用道)
 * - Route 2 coastal kilometer markers (台2線里程碑)
 * - Scenic coastal wooden overlook benches along the cove & beach
 * - Subtle amber reflectors on seaside railing posts
 */
function buildCoastalProps(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CoastalRoadProps';

  const { samples } = track;
  const n = samples.length;

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ad,
    roughness: 0.45,
    metalness: 0.6,
  });
  const signPoleGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.5, 6);
  const bikeSignMat = new THREE.MeshStandardMaterial({
    map: createBikeRouteSignTexture(),
    transparent: true,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });
  const bikeSignGeo = new THREE.PlaneGeometry(0.76, 0.76);

  // 1. Blue Bikeway Signs on the inland (-1) side so they never block the sea view
  const bikeSignStep = 140;
  for (let i = 40; i < n; i += bikeSignStep) {
    const s = samples[i];
    const signPost = new THREE.Group();
    signPost.position
      .copy(s.position)
      .addScaledVector(s.right, -(ROAD_HALF_WIDTH + 1.2));
    signPost.lookAt(signPost.position.clone().addScaledVector(s.tangent, -6));

    const pole = new THREE.Mesh(signPoleGeo, poleMat);
    pole.position.y = 1.25;
    pole.castShadow = true;
    signPost.add(pole);

    const disc = new THREE.Mesh(bikeSignGeo, bikeSignMat);
    disc.position.set(0, 2.35, 0.05);
    signPost.add(disc);

    group.add(signPost);
  }

  // 2. Route 2 Kilometer Stone Markers (台2線里程碑) on inland side
  const kmStoneGeo = new THREE.BoxGeometry(0.42, 1.05, 0.22);
  const kmSideMat = new THREE.MeshStandardMaterial({ color: 0xe2e8ec, roughness: 0.85 });
  const kmCount = 12;
  const kmStep = Math.floor(n / kmCount);

  for (let k = 0; k < kmCount; k++) {
    const idx = (k * kmStep + 80) % n;
    const s = samples[idx];
    const kmNum = `${12 + k}K`;
    const faceMat = new THREE.MeshStandardMaterial({
      map: createKmMarkerTexture('台2', kmNum, '#0b84a5'),
      roughness: 0.75,
    });
    const materials = [kmSideMat, kmSideMat, kmSideMat, kmSideMat, faceMat, faceMat];
    const stone = new THREE.Mesh(kmStoneGeo, materials);
    stone.position
      .copy(s.position)
      .addScaledVector(s.right, -(ROAD_HALF_WIDTH + 1.15))
      .addScaledVector(s.normal, 0.5);
    stone.lookAt(stone.position.clone().addScaledVector(s.tangent, -5));
    stone.castShadow = true;
    group.add(stone);
  }

  // 3. Occasional Yellow Chevron Signs on sharper coastal curves (inland/outer)
  const chevronRightMat = new THREE.MeshStandardMaterial({
    map: createChevronTexture(true),
    roughness: 0.4,
    metalness: 0.1,
  });
  const chevronLeftMat = new THREE.MeshStandardMaterial({
    map: createChevronTexture(false),
    roughness: 0.4,
    metalness: 0.1,
  });
  const chevronBoardGeo = new THREE.BoxGeometry(0.68, 0.68, 0.06);
  let lastChev = -20;
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    if (s.coastalSector === 'boardwalk') continue;
    const absCurv = Math.abs(s.curvature);
    if (absCurv > 0.0115 && i - lastChev >= 16) {
      lastChev = i;
      const outerSide = s.curvature > 0 ? 1 : -1;
      const signGroup = new THREE.Group();
      signGroup.position
        .copy(s.position)
        .addScaledVector(s.right, outerSide * (ROAD_HALF_WIDTH + 0.95));
      signGroup.lookAt(signGroup.position.clone().addScaledVector(s.tangent, -5));

      const pole = new THREE.Mesh(signPoleGeo, poleMat);
      pole.position.y = 1.05;
      signGroup.add(pole);

      const board = new THREE.Mesh(
        chevronBoardGeo,
        s.curvature < 0 ? chevronRightMat : chevronLeftMat
      );
      board.position.y = 1.8;
      signGroup.add(board);
      group.add(signGroup);
    }
  }

  // 4. Seaside Railing Reflectors (InstancedMesh)
  const reflStep = 9;
  const reflCount = Math.floor(n / reflStep);
  const reflGeo = new THREE.BoxGeometry(0.07, 0.12, 0.05);
  const reflMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffb703,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  });
  const reflectors = new THREE.InstancedMesh(reflGeo, reflMat, reflCount);
  const dummy = new THREE.Object3D();
  let rIdx = 0;
  for (let i = 0; i < n && rIdx < reflCount; i += reflStep) {
    const s = samples[i];
    dummy.position
      .copy(s.position)
      .addScaledVector(s.right, ROAD_HALF_WIDTH + 0.34)
      .addScaledVector(s.normal, s.coastalSector === 'boardwalk' ? 1.04 : 0.92);
    dummy.up.copy(s.normal);
    dummy.lookAt(
      dummy.position.x + s.tangent.x,
      dummy.position.y + s.tangent.y,
      dummy.position.z + s.tangent.z
    );
    dummy.updateMatrix();
    reflectors.setMatrixAt(rIdx++, dummy.matrix);
  }
  reflectors.instanceMatrix.needsUpdate = true;
  group.add(reflectors);

  // 5. Scenic Wooden Overlook Benches on Boardwalk & Cove Overlook shoulders
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.85 });
  const benchSeatGeo = new THREE.BoxGeometry(1.8, 0.1, 0.55);
  const benchBackGeo = new THREE.BoxGeometry(1.8, 0.45, 0.08);
  const benchLegGeo = new THREE.BoxGeometry(0.1, 0.48, 0.45);

  for (let i = 60; i < n; i += 190) {
    const s = samples[i];
    if (s.coastalSector !== 'boardwalk' && s.coastalSector !== 'cove_overlook') continue;

    const bench = new THREE.Group();
    bench.position
      .copy(s.position)
      .addScaledVector(s.right, -(ROAD_HALF_WIDTH + 1.65));
    // Face the ocean (+right)
    bench.lookAt(bench.position.clone().addScaledVector(s.right, 5));

    const seat = new THREE.Mesh(benchSeatGeo, benchWoodMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    bench.add(seat);

    const back = new THREE.Mesh(benchBackGeo, benchWoodMat);
    back.position.set(0, 0.78, -0.22);
    back.rotation.x = -0.15;
    bench.add(back);

    const legL = new THREE.Mesh(benchLegGeo, poleMat);
    legL.position.set(-0.7, 0.24, 0);
    const legR = new THREE.Mesh(benchLegGeo, poleMat);
    legR.position.set(0.7, 0.24, 0);
    bench.add(legL, legR);

    group.add(bench);
  }

  return group;
}

/**
 * Iconic Taiwanese Route 9 (北宜公路) roadside props.
 */
function buildRoute9Props(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'TaiwaneseRoadProps';

  const { samples } = track;
  const n = samples.length;

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x8f99a1,
    roughness: 0.45,
    metalness: 0.65,
  });
  const orangeRimMat = new THREE.MeshStandardMaterial({
    color: 0xff5a00,
    roughness: 0.35,
    metalness: 0.1,
  });
  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdce8f2,
    roughness: 0.08,
    metalness: 0.92,
  });
  const chevronRightMat = new THREE.MeshStandardMaterial({
    map: createChevronTexture(true),
    roughness: 0.4,
    metalness: 0.1,
  });
  const chevronLeftMat = new THREE.MeshStandardMaterial({
    map: createChevronTexture(false),
    roughness: 0.4,
    metalness: 0.1,
  });

  const signPoleGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.3, 6);
  const chevronBoardGeo = new THREE.BoxGeometry(0.75, 0.75, 0.06);

  const mirrorPoleGeo = new THREE.CylinderGeometry(0.055, 0.065, 3.0, 8);
  const mirrorRimGeo = new THREE.CylinderGeometry(0.46, 0.48, 0.14, 16);
  mirrorRimGeo.rotateX(Math.PI / 2);
  const mirrorLensGeo = new THREE.SphereGeometry(0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42);
  mirrorLensGeo.rotateX(Math.PI / 2);

  let lastMirrorSample = -30;
  let lastChevronSample = -10;

  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const absCurv = Math.abs(s.curvature);
    if (absCurv < 0.0085) continue;

    const outerSide = s.curvature > 0 ? 1 : -1;

    if (i - lastChevronSample >= 8) {
      lastChevronSample = i;
      const signGroup = new THREE.Group();
      signGroup.position
        .copy(s.position)
        .addScaledVector(s.right, outerSide * (ROAD_HALF_WIDTH + 0.95));

      const faceTarget = signGroup.position.clone().addScaledVector(s.tangent, -5);
      signGroup.lookAt(faceTarget);

      const pole = new THREE.Mesh(signPoleGeo, poleMat);
      pole.position.y = 1.15;
      signGroup.add(pole);

      const board = new THREE.Mesh(
        chevronBoardGeo,
        s.curvature < 0 ? chevronRightMat : chevronLeftMat
      );
      board.position.y = 1.95;
      board.castShadow = true;
      signGroup.add(board);

      group.add(signGroup);
    }

    if (absCurv > 0.0145 && i - lastMirrorSample >= 36) {
      lastMirrorSample = i;
      const mirrorGroup = new THREE.Group();
      mirrorGroup.position
        .copy(s.position)
        .addScaledVector(s.right, outerSide * (ROAD_HALF_WIDTH + 1.15));

      const faceTarget = mirrorGroup.position
        .clone()
        .addScaledVector(s.tangent, -8)
        .addScaledVector(s.right, -outerSide * 3);
      mirrorGroup.lookAt(faceTarget);

      const pole = new THREE.Mesh(mirrorPoleGeo, poleMat);
      pole.position.y = 1.5;
      pole.castShadow = true;
      mirrorGroup.add(pole);

      const rim = new THREE.Mesh(mirrorRimGeo, orangeRimMat);
      rim.position.set(0, 2.75, 0);
      rim.castShadow = true;
      mirrorGroup.add(rim);

      const lens = new THREE.Mesh(mirrorLensGeo, mirrorGlassMat);
      lens.position.set(0, 2.75, 0.04);
      mirrorGroup.add(lens);

      group.add(mirrorGroup);
    }
  }

  // Taiwanese Route 9 Kilometer Stone Markers
  const kmStoneGeo = new THREE.BoxGeometry(0.42, 1.05, 0.22);
  const kmSideMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe4, roughness: 0.85 });
  const kmCount = 16;
  const kmStep = Math.floor(n / kmCount);

  for (let k = 0; k < kmCount; k++) {
    const idx = (k * kmStep + 24) % n;
    const s = samples[idx];
    const kmNum = `${32 + k}K`;
    const faceMat = new THREE.MeshStandardMaterial({
      map: createKmMarkerTexture('台9', kmNum, '#1956b3'),
      roughness: 0.75,
    });
    const materials = [kmSideMat, kmSideMat, kmSideMat, kmSideMat, faceMat, faceMat];
    const stone = new THREE.Mesh(kmStoneGeo, materials);
    stone.position
      .copy(s.position)
      .addScaledVector(s.right, ROAD_HALF_WIDTH + 1.05)
      .addScaledVector(s.normal, 0.5);

    const lookPt = stone.position.clone().addScaledVector(s.tangent, -5);
    stone.lookAt(lookPt);
    stone.castShadow = true;
    group.add(stone);
  }

  // Guardrail Reflectors
  const reflStep = 6;
  const reflCount = Math.floor(n / reflStep) * 2;
  const reflGeo = new THREE.BoxGeometry(0.08, 0.14, 0.06);
  const reflMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    emissive: 0xff9f1c,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const reflectors = new THREE.InstancedMesh(reflGeo, reflMat, reflCount);
  const dummy = new THREE.Object3D();
  let rIdx = 0;

  for (let i = 0; i < n; i += reflStep) {
    const s = samples[i];
    for (let side = -1; side <= 1; side += 2) {
      if (rIdx >= reflCount) break;
      dummy.position
        .copy(s.position)
        .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 0.34))
        .addScaledVector(s.normal, 0.86);
      dummy.up.copy(s.normal);
      dummy.lookAt(
        dummy.position.x + s.tangent.x,
        dummy.position.y + s.tangent.y,
        dummy.position.z + s.tangent.z
      );
      dummy.updateMatrix();
      reflectors.setMatrixAt(rIdx++, dummy.matrix);
    }
  }
  reflectors.instanceMatrix.needsUpdate = true;
  group.add(reflectors);

  // Taiwanese Taipower Utility Poles + Overhead Power Lines + Speed 40 / Winding Signs
  const utilStep = 24;
  const utilCount = Math.floor(n / utilStep);
  const utilPoleGeo = new THREE.CylinderGeometry(0.11, 0.16, 8.2, 8);
  const utilPoleMat = new THREE.MeshStandardMaterial({
    map: createTaipowerPoleTexture(),
    roughness: 0.85,
  });
  const utilArmGeo = new THREE.BoxGeometry(1.7, 0.12, 0.12);

  const utilPoles = new THREE.InstancedMesh(utilPoleGeo, utilPoleMat, utilCount);
  const utilArms = new THREE.InstancedMesh(utilArmGeo, poleMat, utilCount);
  utilPoles.castShadow = true;

  const poleTopLeftPts: THREE.Vector3[] = [];
  const poleTopRightPts: THREE.Vector3[] = [];
  const speedLimitMat = new THREE.MeshStandardMaterial({
    map: createSpeedLimitTexture(),
    transparent: true,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const windingMat = new THREE.MeshStandardMaterial({
    map: createWindingWarningTexture(),
    transparent: true,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const speedGeo = new THREE.PlaneGeometry(0.68, 0.68);
  const windGeo = new THREE.PlaneGeometry(0.76, 0.76);

  let uIdx = 0;
  for (let i = 10; i < n && uIdx < utilCount; i += utilStep) {
    const s = samples[i];
    const basePos = s.position
      .clone()
      .addScaledVector(s.right, -(ROAD_HALF_WIDTH + 1.85));

    dummy.position.copy(basePos).addScaledVector(s.normal, 4.0);
    dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    utilPoles.setMatrixAt(uIdx, dummy.matrix);

    dummy.position.y += 3.3;
    dummy.updateMatrix();
    utilArms.setMatrixAt(uIdx, dummy.matrix);

    poleTopLeftPts.push(dummy.position.clone().addScaledVector(s.right, -0.68));
    poleTopRightPts.push(dummy.position.clone().addScaledVector(s.right, 0.68));

    if (uIdx % 4 === 1) {
      const signPost = new THREE.Group();
      signPost.position
        .copy(s.position)
        .addScaledVector(s.right, ROAD_HALF_WIDTH + 1.15);
      signPost.lookAt(signPost.position.clone().addScaledVector(s.tangent, -6));

      const pMesh = new THREE.Mesh(signPoleGeo, poleMat);
      pMesh.position.y = 1.65;
      signPost.add(pMesh);

      const speedMesh = new THREE.Mesh(speedGeo, speedLimitMat);
      speedMesh.position.set(0, 2.75, 0.05);
      signPost.add(speedMesh);

      const windMesh = new THREE.Mesh(windGeo, windingMat);
      windMesh.position.set(0, 1.98, 0.05);
      signPost.add(windMesh);

      group.add(signPost);
    }

    uIdx++;
  }
  utilPoles.instanceMatrix.needsUpdate = true;
  utilArms.instanceMatrix.needsUpdate = true;
  group.add(utilPoles, utilArms);

  const wirePositions: number[] = [];
  const wireSag = 0.75;
  const wireSubSteps = 5;
  for (const pts of [poleTopLeftPts, poleTopRightPts]) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (a.distanceToSquared(b) > 95 * 95) continue;
      for (let st = 0; st < wireSubSteps; st++) {
        const t0 = st / wireSubSteps;
        const t1 = (st + 1) / wireSubSteps;
        const sag0 = 4 * t0 * (1 - t0) * wireSag;
        const sag1 = 4 * t1 * (1 - t1) * wireSag;
        wirePositions.push(
          THREE.MathUtils.lerp(a.x, b.x, t0),
          THREE.MathUtils.lerp(a.y, b.y, t0) - sag0,
          THREE.MathUtils.lerp(a.z, b.z, t0),
          THREE.MathUtils.lerp(a.x, b.x, t1),
          THREE.MathUtils.lerp(a.y, b.y, t1) - sag1,
          THREE.MathUtils.lerp(a.z, b.z, t1)
        );
      }
    }
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x1e2226,
    transparent: true,
    opacity: 0.65,
  });
  group.add(new THREE.LineSegments(wireGeo, wireMat));

  return group;
}
