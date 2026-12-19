import * as THREE from 'three';
import { ROAD_HALF_WIDTH, ROAD_WIDTH, TrackData } from './trackData';

/**
 * Generates a procedural Taiwanese mountain asphalt texture:
 * weathered dark gray tarmac, crisp white outer edge lines, and double yellow center lines.
 */
function createRoadTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Base weathered asphalt
  ctx.fillStyle = '#33383e';
  ctx.fillRect(0, 0, width, height);

  // Subtle asphalt aggregate noise
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const shade = 40 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Tire-track subtle darkening along each lane
  const leftLane = ctx.createLinearGradient(width * 0.14, 0, width * 0.42, 0);
  leftLane.addColorStop(0, 'rgba(0,0,0,0)');
  leftLane.addColorStop(0.5, 'rgba(12,14,18,0.22)');
  leftLane.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftLane;
  ctx.fillRect(width * 0.14, 0, width * 0.28, height);

  const rightLane = ctx.createLinearGradient(width * 0.58, 0, width * 0.86, 0);
  rightLane.addColorStop(0, 'rgba(0,0,0,0)');
  rightLane.addColorStop(0.5, 'rgba(12,14,18,0.22)');
  rightLane.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rightLane;
  ctx.fillRect(width * 0.58, 0, width * 0.28, height);

  // White shoulder edge lines (10cm-15cm scale)
  ctx.fillStyle = '#e5e9ed';
  ctx.fillRect(width * 0.045, 0, width * 0.022, height);
  ctx.fillRect(width * 0.933, 0, width * 0.022, height);

  // Taiwanese double solid yellow center lines
  ctx.fillStyle = '#f2b705';
  ctx.fillRect(width * 0.474, 0, width * 0.018, height);
  ctx.fillRect(width * 0.508, 0, width * 0.018, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStartBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#143b73';
  ctx.fillRect(0, 0, 512, 128);

  // Checkered top/bottom border
  const sq = 16;
  for (let x = 0; x < 512; x += sq) {
    ctx.fillStyle = (x / sq) % 2 === 0 ? '#ffffff' : '#111111';
    ctx.fillRect(x, 0, sq, 14);
    ctx.fillRect(x, 114, sq, 14);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('台9線  TAI-9 START', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTrackMeshes(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Route9Track';

  const { samples, totalLength } = track;
  const n = samples.length;

  // 1. Road Surface Mesh (ribbon with subtle curb shoulder skirt)
  const roadPositions: number[] = [];
  const roadNormals: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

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
      roadIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);

      const sBase = i * 4;
      // Left retaining wall
      skirtIndices.push(sBase, sBase + 4, sBase + 1, sBase + 1, sBase + 4, sBase + 5);
      // Right retaining wall
      skirtIndices.push(sBase + 2, sBase + 3, sBase + 6, sBase + 3, sBase + 7, sBase + 6);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);

  const roadMat = new THREE.MeshStandardMaterial({
    map: createRoadTexture(),
    roughness: 0.85,
    metalness: 0.05,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeo.setAttribute('normal', new THREE.Float32BufferAttribute(skirtNormals, 3));
  skirtGeo.setIndex(skirtIndices);

  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x5b6166,
    roughness: 0.95,
    metalness: 0.02,
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // 2. Metal W-Beam Guardrails (both sides, ribbon mesh + instanced posts)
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
      // Inward facing normal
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

  // Guardrail vertical support posts (InstancedMesh)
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

  // 3. Start / Finish Gantry at sample 0
  const startSample = samples[0];
  const gantry = new THREE.Group();
  gantry.position.copy(startSample.position);
  const lookTarget = startSample.position.clone().add(startSample.tangent);
  gantry.up.copy(startSample.normal);
  gantry.lookAt(lookTarget);

  const pillarGeo = new THREE.CylinderGeometry(0.22, 0.26, 6.2, 8);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xd9e0e6,
    roughness: 0.4,
    metalness: 0.6,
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
    map: createStartBannerTexture(),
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
