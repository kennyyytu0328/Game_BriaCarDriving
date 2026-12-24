import * as THREE from 'three';
import { ROUTE_CONFIGS } from './routeConfig';
import { ROAD_HALF_WIDTH, ROAD_WIDTH, TrackData } from './trackData';

/**
 * Generates a procedural Taiwanese mountain asphalt texture:
 * weathered dark gray tarmac, crisp white outer edge lines, and double yellow center lines.
 */
function createRoadTexture(isCoastal: boolean): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Base weathered asphalt (coastal tarmac is slightly sun-bleached warm grey)
  ctx.fillStyle = isCoastal ? '#42484f' : '#33383e';
  ctx.fillRect(0, 0, width, height);

  // Subtle asphalt aggregate noise
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const base = isCoastal ? 54 : 40;
    const shade = base + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Tire-track subtle darkening along each lane
  const leftLane = ctx.createLinearGradient(width * 0.14, 0, width * 0.42, 0);
  leftLane.addColorStop(0, 'rgba(0,0,0,0)');
  leftLane.addColorStop(0.5, 'rgba(12,14,18,0.18)');
  leftLane.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftLane;
  ctx.fillRect(width * 0.14, 0, width * 0.28, height);

  const rightLane = ctx.createLinearGradient(width * 0.58, 0, width * 0.86, 0);
  rightLane.addColorStop(0, 'rgba(0,0,0,0)');
  rightLane.addColorStop(0.5, 'rgba(12,14,18,0.18)');
  rightLane.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rightLane;
  ctx.fillRect(width * 0.58, 0, width * 0.28, height);

  // Crisp white shoulder edge lines
  ctx.fillStyle = '#eef2f5';
  ctx.fillRect(width * 0.045, 0, width * 0.022, height);
  ctx.fillRect(width * 0.933, 0, width * 0.022, height);

  if (isCoastal) {
    // Coastal highway white dashed center line (Photos 2 & 3)
    ctx.fillStyle = '#f2f5f7';
    ctx.fillRect(width * 0.488, height * 0.08, width * 0.024, height * 0.36);
    ctx.fillRect(width * 0.488, height * 0.58, width * 0.024, height * 0.36);
  } else {
    // Taiwanese Route 9 double solid yellow center lines
    ctx.fillStyle = '#f2b705';
    ctx.fillRect(width * 0.474, 0, width * 0.018, height);
    ctx.fillRect(width * 0.508, 0, width * 0.018, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Light sunlit concrete/boardwalk deck texture for the Coastal Beach Bikeway sector (Photo 4).
 */
function createBoardwalkTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cfc7b8';
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const shade = 188 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${shade},${shade - 6},${shade - 16})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle expansion joints across the concrete bikeway slab
  ctx.fillStyle = 'rgba(95, 86, 72, 0.35)';
  for (let y = 0; y < height; y += 128) {
    ctx.fillRect(0, y, width, 4);
  }

  // Soft dark timber edge curb strips
  ctx.fillStyle = '#5c402c';
  ctx.fillRect(0, 0, width * 0.04, height);
  ctx.fillRect(width * 0.96, 0, width * 0.04, height);

  // Subtle center bikeway lane dash
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillRect(width * 0.492, height * 0.1, width * 0.016, height * 0.32);
  ctx.fillRect(width * 0.492, height * 0.6, width * 0.016, height * 0.32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStartBannerTexture(title: string, bgColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  // Checkered top/bottom border
  const sq = 16;
  for (let x = 0; x < 512; x += sq) {
    ctx.fillStyle = (x / sq) % 2 === 0 ? '#ffffff' : '#111111';
    ctx.fillRect(x, 0, sq, 14);
    ctx.fillRect(x, 114, sq, 14);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTrackMeshes(track: TrackData): THREE.Group {
  const isCoastal = track.routeId === 'coastal';
  const cfg = ROUTE_CONFIGS[track.routeId];
  const group = new THREE.Group();
  group.name = isCoastal ? 'CoastalSunshineTrack' : 'Route9Track';

  const { samples, totalLength } = track;
  const n = samples.length;

  // 1. Road Surface Mesh (ribbon with curb shoulder skirt)
  const roadPositions: number[] = [];
  const roadNormals: number[] = [];
  const roadUvs: number[] = [];
  const asphaltIndices: number[] = [];
  const boardwalkIndices: number[] = [];

  const skirtPositions: number[] = [];
  const skirtNormals: number[] = [];
  const skirtIndices: number[] = [];

  const leftPt = new THREE.Vector3();
  const rightPt = new THREE.Vector3();
  const leftSkirtPt = new THREE.Vector3();
  const rightSkirtPt = new THREE.Vector3();

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const dist = i === n ? totalLength : s.distance;
    const vCoord = dist / 12.0;

    leftPt.copy(s.position).addScaledVector(s.right, -ROAD_HALF_WIDTH);
    rightPt.copy(s.position).addScaledVector(s.right, ROAD_HALF_WIDTH);

    roadPositions.push(leftPt.x, leftPt.y, leftPt.z, rightPt.x, rightPt.y, rightPt.z);
    roadNormals.push(
      s.normal.x,
      s.normal.y,
      s.normal.z,
      s.normal.x,
      s.normal.y,
      s.normal.z
    );
    roadUvs.push(0, vCoord, 1, vCoord);

    // Roadbed foundation skirt (prevents floating edges over steep cliffs)
    leftSkirtPt.copy(leftPt).addScaledVector(s.right, -0.7).addScaledVector(s.normal, -2.8);
    rightSkirtPt.copy(rightPt).addScaledVector(s.right, 0.7).addScaledVector(s.normal, -2.8);

    skirtPositions.push(
      leftPt.x,
      leftPt.y - 0.02,
      leftPt.z,
      leftSkirtPt.x,
      leftSkirtPt.y,
      leftSkirtPt.z,
      rightPt.x,
      rightPt.y - 0.02,
      rightPt.z,
      rightSkirtPt.x,
      rightSkirtPt.y,
      rightSkirtPt.z
    );

    skirtNormals.push(
      -s.right.x,
      -s.right.y,
      -s.right.z,
      -s.right.x,
      -s.right.y,
      -s.right.z,
      s.right.x,
      s.right.y,
      s.right.z,
      s.right.x,
      s.right.y,
      s.right.z
    );

    if (i < n) {
      const base = i * 2;
      const targetIndices =
        isCoastal && s.coastalSector === 'boardwalk' ? boardwalkIndices : asphaltIndices;
      targetIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);

      const sBase = i * 4;
      skirtIndices.push(sBase, sBase + 4, sBase + 1, sBase + 1, sBase + 4, sBase + 5);
      skirtIndices.push(sBase + 2, sBase + 3, sBase + 6, sBase + 3, sBase + 7, sBase + 6);
    }
  }

  const posAttr = new THREE.Float32BufferAttribute(roadPositions, 3);
  const normAttr = new THREE.Float32BufferAttribute(roadNormals, 3);
  const uvAttr = new THREE.Float32BufferAttribute(roadUvs, 2);

  if (asphaltIndices.length > 0) {
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', posAttr);
    roadGeo.setAttribute('normal', normAttr);
    roadGeo.setAttribute('uv', uvAttr);
    roadGeo.setIndex(asphaltIndices);

    const roadMat = new THREE.MeshStandardMaterial({
      map: createRoadTexture(isCoastal),
      roughness: 0.85,
      metalness: 0.05,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);
  }

  if (boardwalkIndices.length > 0) {
    const bwGeo = new THREE.BufferGeometry();
    bwGeo.setAttribute('position', posAttr.clone());
    bwGeo.setAttribute('normal', normAttr.clone());
    bwGeo.setAttribute('uv', uvAttr.clone());
    bwGeo.setIndex(boardwalkIndices);

    const bwMat = new THREE.MeshStandardMaterial({
      map: createBoardwalkTexture(),
      roughness: 0.88,
      metalness: 0.02,
    });
    const bwMesh = new THREE.Mesh(bwGeo, bwMat);
    bwMesh.receiveShadow = true;
    group.add(bwMesh);
  }

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeo.setAttribute('normal', new THREE.Float32BufferAttribute(skirtNormals, 3));
  skirtGeo.setIndex(skirtIndices);

  const skirtMat = new THREE.MeshStandardMaterial({
    color: isCoastal ? 0x7b7870 : 0x5b6166,
    roughness: 0.95,
    metalness: 0.02,
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // 2. Guardrails / Coastal Railings
  if (isCoastal) {
    buildCoastalRailings(track, group);
  } else {
    buildMountainGuardrails(track, group);
  }

  // 3. Start / Finish Gantry at sample 0
  const startSample = samples[0];
  const gantry = new THREE.Group();
  gantry.position.copy(startSample.position);
  const lookTarget = startSample.position.clone().add(startSample.tangent);
  gantry.up.copy(startSample.normal);
  gantry.lookAt(lookTarget);

  const pillarGeo = new THREE.CylinderGeometry(0.22, 0.26, 6.2, 8);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: isCoastal ? 0xeaf4fa : 0xd9e0e6,
    roughness: 0.4,
    metalness: 0.55,
  });

  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-ROAD_HALF_WIDTH - 0.8, 3.1, 0);
  leftPillar.castShadow = true;
  gantry.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(ROAD_HALF_WIDTH + 0.8, 3.1, 0);
  rightPillar.castShadow = true;
  gantry.add(rightPillar);

  const bannerGeo = new THREE.BoxGeometry(ROAD_WIDTH + 2.2, 1.35, 0.35);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: createStartBannerTexture(cfg.bannerTitle, cfg.badgeColor),
    roughness: 0.45,
    metalness: 0.15,
  });
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 5.6, 0);
  banner.castShadow = true;
  gantry.add(banner);

  group.add(gantry);

  return group;
}

/**
 * Standard Taiwanese W-Beam metal guardrails for Route 9 mountain pass.
 */
function buildMountainGuardrails(track: TrackData, group: THREE.Group): void {
  const { samples } = track;
  const n = samples.length;
  const railOffset = ROAD_HALF_WIDTH + 0.35;
  const railBottom = 0.42;
  const railTop = 0.78;

  const railPositions: number[] = [];
  const railNormals: number[] = [];
  const railIndices: number[] = [];

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();

  for (let side = -1; side <= 1; side += 2) {
    const vertStart = railPositions.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = samples[i % n];
      p0.copy(s.position)
        .addScaledVector(s.right, side * railOffset)
        .addScaledVector(s.normal, railBottom);
      p1.copy(s.position)
        .addScaledVector(s.right, side * railOffset)
        .addScaledVector(s.normal, railTop);

      railPositions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      railNormals.push(
        -side * s.right.x,
        -side * s.right.y,
        -side * s.right.z,
        -side * s.right.x,
        -side * s.right.y,
        -side * s.right.z
      );

      if (i < n) {
        const b = vertStart + i * 2;
        if (side > 0) {
          railIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        } else {
          railIndices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
    }
  }

  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
  railGeo.setAttribute('normal', new THREE.Float32BufferAttribute(railNormals, 3));
  railGeo.setIndex(railIndices);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0xc8d0d6,
    roughness: 0.42,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });

  const railMesh = new THREE.Mesh(railGeo, railMat);
  railMesh.castShadow = true;
  railMesh.receiveShadow = true;
  group.add(railMesh);

  const postStep = 3;
  const postCount = Math.floor(n / postStep) * 2;
  const postGeo = new THREE.BoxGeometry(0.12, 0.85, 0.12);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x7c858c,
    roughness: 0.6,
    metalness: 0.5,
  });
  const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
  posts.castShadow = true;

  const dummy = new THREE.Object3D();
  let postIdx = 0;
  for (let i = 0; i < n; i += postStep) {
    const s = samples[i];
    for (let side = -1; side <= 1; side += 2) {
      if (postIdx >= postCount) break;
      dummy.position
        .copy(s.position)
        .addScaledVector(s.right, side * (railOffset + 0.08))
        .addScaledVector(s.normal, 0.42);
      dummy.up.copy(s.normal);
      dummy.lookAt(
        dummy.position.x + s.tangent.x,
        dummy.position.y + s.tangent.y,
        dummy.position.z + s.tangent.z
      );
      dummy.updateMatrix();
      posts.setMatrixAt(postIdx++, dummy.matrix);
    }
  }
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);
}

/**
 * Coastal Sunshine Railings:
 * - Sector 1 (boardwalk, Photo 4): Warm dark-brown timber railings on both sides
 * - Sectors 2-4 (Photos 1, 2, 3): Open twin-bar slim steel cable/railings on the ocean side (+1)
 *   so the sea, surf, and bay views stay completely unobstructed!
 */
function buildCoastalRailings(track: TrackData, group: THREE.Group): void {
  const { samples } = track;
  const n = samples.length;
  const railOffset = ROAD_HALF_WIDTH + 0.32;

  const woodPos: number[] = [];
  const woodNorm: number[] = [];
  const woodIdx: number[] = [];

  const steelPos: number[] = [];
  const steelNorm: number[] = [];
  const steelIdx: number[] = [];

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();

  function addRibbonBand(
    targetPos: number[],
    targetNorm: number[],
    targetIdx: number[],
    side: number,
    yLow: number,
    yHigh: number,
    predicate: (idx: number) => boolean
  ): void {
    const baseVert = targetPos.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = samples[i % n];
      p0.copy(s.position)
        .addScaledVector(s.right, side * railOffset)
        .addScaledVector(s.normal, yLow);
      p1.copy(s.position)
        .addScaledVector(s.right, side * railOffset)
        .addScaledVector(s.normal, yHigh);
      targetPos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      targetNorm.push(
        -side * s.right.x,
        -side * s.right.y,
        -side * s.right.z,
        -side * s.right.x,
        -side * s.right.y,
        -side * s.right.z
      );
      if (i < n && predicate(i)) {
        const b = baseVert + i * 2;
        if (side > 0) {
          targetIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        } else {
          targetIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
    }
  }

  // Timber railings (top + mid bar) on both sides of the boardwalk sector (Photo 4)
  for (const side of [-1, 1]) {
    addRibbonBand(woodPos, woodNorm, woodIdx, side, 0.86, 1.0, (i) => samples[i].coastalSector === 'boardwalk');
    addRibbonBand(woodPos, woodNorm, woodIdx, side, 0.44, 0.54, (i) => samples[i].coastalSector === 'boardwalk');
  }

  // Open slim twin steel cables/rails on the ocean side (+1) of coastal cliff sectors (Photos 2 & 3)
  addRibbonBand(steelPos, steelNorm, steelIdx, 1, 0.78, 0.86, (i) => samples[i].coastalSector !== 'boardwalk');
  addRibbonBand(steelPos, steelNorm, steelIdx, 1, 0.44, 0.51, (i) => samples[i].coastalSector !== 'boardwalk');

  if (woodIdx.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(woodPos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(woodNorm, 3));
    geo.setIndex(woodIdx);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x4f3524,
      roughness: 0.86,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  if (steelIdx.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(steelPos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(steelNorm, 3));
    geo.setIndex(steelIdx);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xd0d9e0,
      roughness: 0.36,
      metalness: 0.7,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    group.add(mesh);
  }

  // Instanced posts (timber posts for boardwalk, slim steel posts for coastal highway)
  const woodPostTransforms: { pos: THREE.Vector3; up: THREE.Vector3; target: THREE.Vector3 }[] = [];
  const steelPostTransforms: { pos: THREE.Vector3; up: THREE.Vector3; target: THREE.Vector3 }[] = [];

  for (let i = 0; i < n; i += 3) {
    const s = samples[i];
    if (s.coastalSector === 'boardwalk') {
      for (const side of [-1, 1]) {
        const pos = s.position
          .clone()
          .addScaledVector(s.right, side * (railOffset + 0.05))
          .addScaledVector(s.normal, 0.5);
        woodPostTransforms.push({
          pos,
          up: s.normal.clone(),
          target: pos.clone().add(s.tangent),
        });
      }
    } else {
      const pos = s.position
        .clone()
        .addScaledVector(s.right, railOffset + 0.05)
        .addScaledVector(s.normal, 0.45);
      steelPostTransforms.push({
        pos,
        up: s.normal.clone(),
        target: pos.clone().add(s.tangent),
      });
    }
  }

  const dummy = new THREE.Object3D();

  if (woodPostTransforms.length > 0) {
    const geo = new THREE.BoxGeometry(0.14, 1.02, 0.14);
    const mat = new THREE.MeshStandardMaterial({ color: 0x452d1e, roughness: 0.9 });
    const mesh = new THREE.InstancedMesh(geo, mat, woodPostTransforms.length);
    mesh.castShadow = true;
    for (let i = 0; i < woodPostTransforms.length; i++) {
      const item = woodPostTransforms[i];
      dummy.position.copy(item.pos);
      dummy.up.copy(item.up);
      dummy.lookAt(item.target);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  if (steelPostTransforms.length > 0) {
    const geo = new THREE.CylinderGeometry(0.05, 0.055, 0.92, 6);
    const mat = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.45, metalness: 0.65 });
    const mesh = new THREE.InstancedMesh(geo, mat, steelPostTransforms.length);
    mesh.castShadow = true;
    for (let i = 0; i < steelPostTransforms.length; i++) {
      const item = steelPostTransforms[i];
      dummy.position.copy(item.pos);
      dummy.up.copy(item.up);
      dummy.lookAt(item.target);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }
}
