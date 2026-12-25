import * as THREE from 'three';
import { ROAD_HALF_WIDTH, TrackClearanceXZ, TrackData } from '../../track/trackData';
import { isReservedByLandmark } from './landmarks';
import { mergeGeometries, mulberry32, PlacedItem } from './types';

export interface PropsAndVehiclesResult {
  group: THREE.Group;
}

function createTransformerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9aa39f';
  ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = '#7e8884';
  ctx.fillRect(0, 0, 128, 14);
  ctx.fillRect(0, 144, 128, 16);

  ctx.strokeStyle = '#535c58';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 18, 112, 122);
  ctx.beginPath();
  ctx.moveTo(64, 18);
  ctx.lineTo(64, 140);
  ctx.stroke();

  ctx.fillStyle = '#434a47';
  for (let y = 30; y <= 62; y += 8) {
    ctx.fillRect(16, y, 40, 3);
    ctx.fillRect(72, y, 40, 3);
  }
  for (let y = 102; y <= 126; y += 8) {
    ctx.fillRect(16, y, 40, 3);
    ctx.fillRect(72, y, 40, 3);
  }

  ctx.fillStyle = '#f2c21a';
  ctx.beginPath();
  ctx.moveTo(92, 74);
  ctx.lineTo(106, 94);
  ctx.lineTo(78, 94);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1b1d1f';
  ctx.lineWidth = 2;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFarmhouseFrontTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b7b6c';
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h - 44; y += 10) {
    const stagger = (Math.floor(y / 10) % 2) * 14;
    for (let x = -14; x < w; x += 28) {
      const shade = ((x * 17 + y * 11) % 30) - 15;
      ctx.fillStyle = `rgb(${156 + shade},${72 + Math.floor(shade * 0.45)},${52 + Math.floor(shade * 0.35)})`;
      ctx.fillRect(x + stagger + 1, y + 1, 26, 8);
    }
  }

  ctx.fillStyle = '#9b978f';
  ctx.fillRect(0, h - 44, w, 44);
  ctx.fillStyle = '#7c7870';
  ctx.fillRect(0, h - 46, w, 4);
  for (let i = 0; i < 1200; i++) {
    const px = (i * 83) % w;
    const py = h - 42 + ((i * 37) % 40);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65,62,58,0.25)' : 'rgba(235,232,225,0.28)';
    ctx.fillRect(px, py, 2, 2);
  }

  const doorX = 204;
  const doorW = 104;
  const doorY = 82;
  const doorH = h - doorY;
  ctx.fillStyle = '#3b2418';
  ctx.fillRect(doorX - 6, doorY - 6, doorW + 12, doorH + 6);
  ctx.fillStyle = '#5c3824';
  ctx.fillRect(doorX, doorY, doorW, doorH);
  ctx.fillStyle = '#2a180f';
  ctx.fillRect(doorX + doorW * 0.5 - 2, doorY, 4, doorH);
  ctx.strokeStyle = '#3f2416';
  ctx.lineWidth = 4;
  ctx.strokeRect(doorX + 8, doorY + 12, doorW * 0.5 - 16, doorH * 0.42);
  ctx.strokeRect(doorX + doorW * 0.5 + 8, doorY + 12, doorW * 0.5 - 16, doorH * 0.42);

  ctx.fillStyle = '#c8231e';
  ctx.fillRect(doorX - 24, doorY + 8, 14, 108);
  ctx.fillRect(doorX + doorW + 10, doorY + 8, 14, 108);
  ctx.fillRect(doorX + 12, doorY - 22, doorW - 24, 14);
  ctx.fillStyle = '#f2c968';
  for (let cy = doorY + 20; cy < doorY + 108; cy += 16) {
    ctx.fillRect(doorX - 20, cy, 6, 8);
    ctx.fillRect(doorX + doorW + 14, cy, 6, 8);
  }

  const drawFarmWindow = (wx: number, wy: number) => {
    const ww = 88;
    const wh = 82;
    ctx.fillStyle = '#d8d2c6';
    ctx.fillRect(wx - 5, wy - 6, ww + 10, wh + 12);
    ctx.fillStyle = '#472d1e';
    ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = '#253138';
    ctx.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);
    ctx.fillStyle = '#5c3b28';
    ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
    ctx.fillRect(wx + ww * 0.25 - 1, wy, 2, wh);
    ctx.fillRect(wx + ww * 0.75 - 1, wy, 2, wh);
    ctx.fillRect(wx, wy + wh * 0.5 - 2, ww, 4);
  };
  drawFarmWindow(48, 86);
  drawFarmWindow(376, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createFarmhouseBrickTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b7b6c';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h - 44; y += 10) {
    const stagger = (Math.floor(y / 10) % 2) * 14;
    for (let x = -14; x < w; x += 28) {
      const shade = ((x * 19 + y * 13) % 28) - 14;
      ctx.fillStyle = `rgb(${154 + shade},${71 + Math.floor(shade * 0.45)},${51 + Math.floor(shade * 0.35)})`;
      ctx.fillRect(x + stagger + 1, y + 1, 26, 8);
    }
  }
  ctx.fillStyle = '#9b978f';
  ctx.fillRect(0, h - 44, w, 44);
  ctx.fillStyle = '#7c7870';
  ctx.fillRect(0, h - 46, w, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createRoofTileTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6e3b2e';
  ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#4f281f');
    grad.addColorStop(0.35, '#864938');
    grad.addColorStop(0.7, '#6d392b');
    grad.addColorStop(1, '#44221a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, h);
  }
  ctx.fillStyle = 'rgba(28,14,10,0.42)';
  for (let y = 0; y < h; y += 22) {
    ctx.fillRect(0, y, w, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds roadside parked scooters, sedans, traffic cones, Taipower transformer cabinets,
 * and rural red-brick Hakka farmhouses along the outskirts of the Old Street loop.
 */
export function buildOldStreetPropsAndVehicles(
  track: TrackData,
  buildingStepSamples: number
): PropsAndVehiclesResult {
  const group = new THREE.Group();
  group.name = 'OldStreetPropsAndVehicles';

  const rand = mulberry32(202699);
  const { samples } = track;
  const n = samples.length;

  const parkedScooters: PlacedItem[] = [];
  const parkedCars: PlacedItem[] = [];
  const trafficCones: PlacedItem[] = [];
  const transformerBoxes: PlacedItem[] = [];
  const farmhouses: PlacedItem[] = [];

  const clearance: TrackClearanceXZ = {
    dist: 0,
    nearestY: 10,
    nearestCurv: 0,
    signedLateral: 0,
    nearestT: 0,
    coastalSector: 'boardwalk',
    oldStreetSector: 'main_street',
  };

  const scooterPalette = [
    new THREE.Color(0xece6d8),
    new THREE.Color(0xc4ccd4),
    new THREE.Color(0x5a636e),
    new THREE.Color(0x376ca6),
    new THREE.Color(0xc44339),
  ];
  const carPalette = [
    new THREE.Color(0x6b727a), // metallic warm grey
    new THREE.Color(0xe2e6ea), // pearl white/silver
    new THREE.Color(0x46586b), // steel navy blue (clearly readable at dusk)
    new THREE.Color(0xb2b9c0), // bright silver
  ];

  for (let i = 10; i < n - 8; i += buildingStepSamples) {
    const s = samples[i];
    const sector = s.oldStreetSector;

    if (sector === 'country_lane') {
      if (rand() < 0.24) {
        const side = rand() < 0.5 ? -1 : 1;
        const houseDist = ROAD_HALF_WIDTH + 14 + rand() * 12;
        const hPos = s.position.clone().addScaledVector(s.right, side * houseDist);
        track.distanceToCenterlineXZ(hPos.x, hPos.z, clearance);
        if (clearance.dist > ROAD_HALF_WIDTH + 11) {
          const rotY =
            Math.atan2(s.tangent.x, s.tangent.z) +
            (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
          farmhouses.push({
            pos: new THREE.Vector3(hPos.x, s.position.y - 0.15, hPos.z),
            rotY,
            sx: 1 + rand() * 0.35,
            sy: 0.9 + rand() * 0.25,
            sz: 1 + rand() * 0.3,
          });
        }
      }
      continue;
    }

    const streetYaw = Math.atan2(s.tangent.x, s.tangent.z);

    for (const side of [-1, 1] as const) {
      // Keep entrances to the Paifang archway, hero landmarks & temple plaza completely clear!
      if (isReservedByLandmark(s.t, track.totalLength, side, true)) continue;

      const faceYaw = streetYaw + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      const curbPropOffset = ROAD_HALF_WIDTH + 1.45;
      const roll = rand();
      if (roll < 0.40) {
        const count = rand() < 0.5 ? 2 : 1;
        for (let sc = 0; sc < count; sc++) {
          const scPos = s.position
            .clone()
            .addScaledVector(s.right, side * (curbPropOffset + (rand() - 0.5) * 0.25))
            .addScaledVector(s.tangent, (sc - 0.5) * 1.45 + (rand() - 0.5) * 2.5);
          parkedScooters.push({
            pos: new THREE.Vector3(scPos.x, scPos.y + 0.16, scPos.z),
            rotY: streetYaw + (side > 0 ? -0.55 : 0.55) + (rand() - 0.5) * 0.35,
            sx: 1,
            sy: 1,
            sz: 1,
            color: scooterPalette[Math.floor(rand() * scooterPalette.length)],
          });
        }
      } else if (roll < 0.58) {
        const carPos = s.position
          .clone()
          .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 1.85))
          .addScaledVector(s.tangent, (rand() - 0.5) * 2.0);
        parkedCars.push({
          pos: new THREE.Vector3(carPos.x, carPos.y + 0.16, carPos.z),
          rotY: streetYaw + (rand() < 0.5 ? 0 : Math.PI),
          sx: 1,
          sy: 1,
          sz: 1,
          color: carPalette[Math.floor(rand() * carPalette.length)],
        });
      } else if (roll < 0.68) {
        const conePos = s.position
          .clone()
          .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 0.65))
          .addScaledVector(s.tangent, (rand() - 0.5) * 3.0);
        trafficCones.push({
          pos: new THREE.Vector3(conePos.x, conePos.y + 0.16, conePos.z),
          rotY: 0,
          sx: 1,
          sy: 1,
          sz: 1,
        });
      } else if (roll < 0.75) {
        for (let tb = 0; tb < 2; tb++) {
          const tbPos = s.position
            .clone()
            .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 2.1))
            .addScaledVector(s.tangent, tb * 1.45);
          transformerBoxes.push({
            pos: new THREE.Vector3(tbPos.x, tbPos.y + 0.16, tbPos.z),
            rotY: faceYaw,
            sx: 1,
            sy: 1,
            sz: 1,
          });
        }
      }
    }
  }

  const dummy = new THREE.Object3D();

  // Parked Scooters
  if (parkedScooters.length > 0) {
    const shield = new THREE.BoxGeometry(0.48, 0.62, 0.2);
    shield.rotateX(-0.22);
    shield.translate(0, 0.56, 0.48);
    const floorboard = new THREE.BoxGeometry(0.44, 0.12, 0.58);
    floorboard.translate(0, 0.26, 0.08);
    const rearBody = new THREE.BoxGeometry(0.48, 0.34, 0.72);
    rearBody.translate(0, 0.52, -0.34);
    const headCowl = new THREE.BoxGeometry(0.36, 0.16, 0.22);
    headCowl.translate(0, 0.94, 0.44);
    const frontFender = new THREE.BoxGeometry(0.18, 0.1, 0.32);
    frontFender.translate(0, 0.38, 0.58);
    const scooterPaintGeo = mergeGeometries([shield, floorboard, rearBody, headCowl, frontFender]);

    const fTire = new THREE.CylinderGeometry(0.22, 0.22, 0.11, 12);
    fTire.rotateZ(Math.PI / 2);
    fTire.translate(0, 0.22, 0.56);
    const rTire = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
    rTire.rotateZ(Math.PI / 2);
    rTire.translate(0, 0.22, -0.48);
    const seat = new THREE.BoxGeometry(0.38, 0.14, 0.68);
    seat.translate(0, 0.74, -0.28);
    const hBar = new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8);
    hBar.rotateZ(Math.PI / 2);
    hBar.translate(0, 0.95, 0.4);
    const mirrorL = new THREE.BoxGeometry(0.11, 0.07, 0.03);
    mirrorL.translate(-0.26, 1.12, 0.4);
    const mirrorR = new THREE.BoxGeometry(0.11, 0.07, 0.03);
    mirrorR.translate(0.26, 1.12, 0.4);
    const stalkL = new THREE.CylinderGeometry(0.01, 0.01, 0.18, 5);
    stalkL.translate(-0.22, 1.03, 0.4);
    const stalkR = new THREE.CylinderGeometry(0.01, 0.01, 0.18, 5);
    stalkR.translate(0.22, 1.03, 0.4);
    const muffler = new THREE.CylinderGeometry(0.05, 0.055, 0.52, 8);
    muffler.rotateX(Math.PI / 2 - 0.18);
    muffler.translate(0.22, 0.3, -0.44);
    const scooterDarkGeo = mergeGeometries([
      fTire, rTire, seat, hBar, mirrorL, mirrorR, stalkL, stalkR, muffler,
    ]);

    const fRim = new THREE.CylinderGeometry(0.12, 0.12, 0.125, 10);
    fRim.rotateZ(Math.PI / 2);
    fRim.translate(0, 0.22, 0.56);
    const rRim = new THREE.CylinderGeometry(0.12, 0.12, 0.135, 10);
    rRim.rotateZ(Math.PI / 2);
    rRim.translate(0, 0.22, -0.48);
    const headLamp = new THREE.BoxGeometry(0.18, 0.1, 0.05);
    headLamp.translate(0, 0.94, 0.55);
    const scooterBrightGeo = mergeGeometries([fRim, rRim, headLamp]);

    const tailLamp = new THREE.BoxGeometry(0.22, 0.08, 0.04);
    tailLamp.translate(0, 0.62, -0.71);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.24 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.82 });
    const brightMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.25, metalness: 0.65 });
    const redTailMat = new THREE.MeshStandardMaterial({ color: 0xc82420, roughness: 0.3 });

    const bodies = new THREE.InstancedMesh(scooterPaintGeo, bodyMat, parkedScooters.length);
    const darks = new THREE.InstancedMesh(scooterDarkGeo, darkMat, parkedScooters.length);
    const brights = new THREE.InstancedMesh(scooterBrightGeo, brightMat, parkedScooters.length);
    const tails = new THREE.InstancedMesh(tailLamp, redTailMat, parkedScooters.length);
    bodies.castShadow = true;
    darks.castShadow = true;

    for (let k = 0; k < parkedScooters.length; k++) {
      const it = parkedScooters[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(k, dummy.matrix);
      darks.setMatrixAt(k, dummy.matrix);
      brights.setMatrixAt(k, dummy.matrix);
      tails.setMatrixAt(k, dummy.matrix);
      if (it.color) bodies.setColorAt(k, it.color);
    }
    bodies.instanceMatrix.needsUpdate = true;
    darks.instanceMatrix.needsUpdate = true;
    brights.instanceMatrix.needsUpdate = true;
    tails.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    group.add(bodies, darks, brights, tails);
  }

  // Parked Sedans
  if (parkedCars.length > 0) {
    const mainChassis = new THREE.BoxGeometry(1.76, 0.52, 4.18);
    mainChassis.translate(0, 0.56, 0);
    const hood = new THREE.BoxGeometry(1.66, 0.16, 1.15);
    hood.rotateX(0.08);
    hood.translate(0, 0.84, 1.38);
    const trunk = new THREE.BoxGeometry(1.66, 0.16, 0.82);
    trunk.rotateX(-0.06);
    trunk.translate(0, 0.85, -1.56);
    const roof = new THREE.BoxGeometry(1.42, 0.09, 1.56);
    roof.translate(0, 1.36, -0.14);
    const mirrorL = new THREE.BoxGeometry(0.18, 0.1, 0.12);
    mirrorL.translate(-0.92, 0.94, 0.52);
    const mirrorR = new THREE.BoxGeometry(0.18, 0.1, 0.12);
    mirrorR.translate(0.92, 0.94, 0.52);
    const carPaintGeo = mergeGeometries([mainChassis, hood, trunk, roof, mirrorL, mirrorR]);

    const cabinShape = new THREE.Shape();
    cabinShape.moveTo(-1.26, 0.82);
    cabinShape.lineTo(1.06, 0.82);
    cabinShape.lineTo(0.62, 1.34);
    cabinShape.lineTo(-0.9, 1.34);
    cabinShape.closePath();
    const carGlassGeo = new THREE.ExtrudeGeometry(cabinShape, { depth: 1.44, bevelEnabled: false });
    carGlassGeo.translate(0, 0, -0.72);
    carGlassGeo.rotateY(-Math.PI / 2);

    const tireParts: THREE.BufferGeometry[] = [];
    for (const wx of [-0.84, 0.84]) {
      for (const wz of [-1.28, 1.28]) {
        const tire = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
        tire.rotateZ(Math.PI / 2);
        tire.translate(wx, 0.32, wz);
        tireParts.push(tire);
      }
    }
    const fBumper = new THREE.BoxGeometry(1.78, 0.16, 0.14);
    fBumper.translate(0, 0.32, 2.08);
    const rBumper = new THREE.BoxGeometry(1.78, 0.16, 0.14);
    rBumper.translate(0, 0.32, -2.08);
    const grille = new THREE.BoxGeometry(0.86, 0.2, 0.06);
    grille.translate(0, 0.56, 2.09);
    tireParts.push(fBumper, rBumper, grille);
    const carDarkGeo = mergeGeometries(tireParts);

    const brightParts: THREE.BufferGeometry[] = [];
    for (const wx of [-0.85, 0.85]) {
      for (const wz of [-1.28, 1.28]) {
        const rim = new THREE.CylinderGeometry(0.19, 0.19, 0.235, 12);
        rim.rotateZ(Math.PI / 2);
        rim.translate(wx, 0.32, wz);
        brightParts.push(rim);
      }
    }
    for (const lx of [-0.62, 0.62]) {
      const hl = new THREE.BoxGeometry(0.34, 0.14, 0.06);
      hl.translate(lx, 0.64, 2.09);
      brightParts.push(hl);
    }
    const fPlate = new THREE.BoxGeometry(0.38, 0.14, 0.04);
    fPlate.translate(0, 0.4, 2.13);
    const rPlate = new THREE.BoxGeometry(0.38, 0.14, 0.04);
    rPlate.translate(0, 0.52, -2.11);
    brightParts.push(fPlate, rPlate);
    const carBrightGeo = mergeGeometries(brightParts);

    const tlL = new THREE.BoxGeometry(0.42, 0.14, 0.06);
    tlL.translate(-0.62, 0.68, -2.09);
    const tlR = new THREE.BoxGeometry(0.42, 0.14, 0.06);
    tlR.translate(0.62, 0.68, -2.09);
    const carTailGeo = mergeGeometries([tlL, tlR]);

    const paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.42 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x2c3c4c, roughness: 0.14, metalness: 0.62 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf0, roughness: 0.24, metalness: 0.72 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xc92222, roughness: 0.26 });

    const bodies = new THREE.InstancedMesh(carPaintGeo, paintMat, parkedCars.length);
    const cabins = new THREE.InstancedMesh(carGlassGeo, glassMat, parkedCars.length);
    const tires = new THREE.InstancedMesh(carDarkGeo, tireMat, parkedCars.length);
    const brights = new THREE.InstancedMesh(carBrightGeo, rimMat, parkedCars.length);
    const tails = new THREE.InstancedMesh(carTailGeo, tailMat, parkedCars.length);
    bodies.castShadow = true;
    cabins.castShadow = true;

    for (let k = 0; k < parkedCars.length; k++) {
      const it = parkedCars[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(k, dummy.matrix);
      cabins.setMatrixAt(k, dummy.matrix);
      tires.setMatrixAt(k, dummy.matrix);
      brights.setMatrixAt(k, dummy.matrix);
      tails.setMatrixAt(k, dummy.matrix);
      if (it.color) bodies.setColorAt(k, it.color);
    }
    bodies.instanceMatrix.needsUpdate = true;
    cabins.instanceMatrix.needsUpdate = true;
    tires.instanceMatrix.needsUpdate = true;
    brights.instanceMatrix.needsUpdate = true;
    tails.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    group.add(bodies, cabins, tires, brights, tails);
  }

  // Traffic Cones
  if (trafficCones.length > 0) {
    const coneGeo = new THREE.ConeGeometry(0.15, 0.62, 10);
    coneGeo.translate(0, 0.35, 0);
    const baseGeo = new THREE.BoxGeometry(0.36, 0.05, 0.36);
    baseGeo.translate(0, 0.025, 0);
    const collarGeo = new THREE.CylinderGeometry(0.068, 0.098, 0.13, 10);
    collarGeo.translate(0, 0.42, 0);

    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf25c19, roughness: 0.48 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.9 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.3 });

    const cones = new THREE.InstancedMesh(coneGeo, coneMat, trafficCones.length);
    const bases = new THREE.InstancedMesh(baseGeo, baseMat, trafficCones.length);
    const collars = new THREE.InstancedMesh(collarGeo, collarMat, trafficCones.length);
    for (let k = 0; k < trafficCones.length; k++) {
      dummy.position.copy(trafficCones[k].pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cones.setMatrixAt(k, dummy.matrix);
      bases.setMatrixAt(k, dummy.matrix);
      collars.setMatrixAt(k, dummy.matrix);
    }
    cones.instanceMatrix.needsUpdate = true;
    bases.instanceMatrix.needsUpdate = true;
    collars.instanceMatrix.needsUpdate = true;
    group.add(cones, bases, collars);
  }

  // Taipower Transformer Boxes + Yellow/Black Protective Guard Bollards
  if (transformerBoxes.length > 0) {
    const tbTex = createTransformerTexture();
    const tbFrontMat = new THREE.MeshStandardMaterial({ map: tbTex, roughness: 0.65, metalness: 0.28 });
    const tbSideMat = new THREE.MeshStandardMaterial({ color: 0x8b9490, roughness: 0.7, metalness: 0.25 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0xb2b4b0, roughness: 0.92 });
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0xf2c21a, roughness: 0.45, metalness: 0.2 });

    const tbGeo = new THREE.BoxGeometry(0.92, 1.24, 0.78);
    tbGeo.translate(0, 0.78, 0);
    const plinthGeo = new THREE.BoxGeometry(1.04, 0.16, 0.9);
    plinthGeo.translate(0, 0.08, 0);

    const bL = new THREE.CylinderGeometry(0.038, 0.038, 0.78, 8);
    bL.translate(-0.56, 0.39, 0.46);
    const bR = new THREE.CylinderGeometry(0.038, 0.038, 0.78, 8);
    bR.translate(0.56, 0.39, 0.46);
    const bollardGeo = mergeGeometries([bL, bR]);

    const boxes = new THREE.InstancedMesh(
      tbGeo,
      [tbSideMat, tbSideMat, tbSideMat, tbSideMat, tbFrontMat, tbFrontMat],
      transformerBoxes.length
    );
    const plinths = new THREE.InstancedMesh(plinthGeo, plinthMat, transformerBoxes.length);
    const bollards = new THREE.InstancedMesh(bollardGeo, bollardMat, transformerBoxes.length);
    boxes.castShadow = true;
    for (let k = 0; k < transformerBoxes.length; k++) {
      const it = transformerBoxes[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boxes.setMatrixAt(k, dummy.matrix);
      plinths.setMatrixAt(k, dummy.matrix);
      bollards.setMatrixAt(k, dummy.matrix);
    }
    boxes.instanceMatrix.needsUpdate = true;
    plinths.instanceMatrix.needsUpdate = true;
    bollards.instanceMatrix.needsUpdate = true;
    group.add(boxes, plinths, bollards);
  }

  // Country Red-Brick Farmhouses
  if (farmhouses.length > 0) {
    const fhW = 9.6;
    const fhH = 3.8;
    const fhD = 6.6;

    const frontWallMat = new THREE.MeshStandardMaterial({ map: createFarmhouseFrontTexture(), roughness: 0.9 });
    const brickSideMat = new THREE.MeshStandardMaterial({ map: createFarmhouseBrickTexture(), roughness: 0.92 });
    const tileRoofMat = new THREE.MeshStandardMaterial({ map: createRoofTileTexture(), roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.88 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x964533, roughness: 0.9 });

    const bodyGeo = new THREE.BoxGeometry(fhW, fhH, fhD);
    bodyGeo.translate(0, fhH * 0.5, 0);

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-fhD * 0.5, 0);
    gableShape.lineTo(fhD * 0.5, 0);
    gableShape.lineTo(0, 2.25);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: fhW - 0.08, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-(fhW - 0.08) * 0.5, fhH, 0);

    const halfSpan = fhD * 0.5 + 0.85;
    const rise = 2.45;
    const slopeLen = Math.hypot(halfSpan, rise);
    const slopeAngle = Math.atan2(rise, halfSpan);

    const frontSlope = new THREE.BoxGeometry(fhW + 1.4, 0.22, slopeLen);
    frontSlope.rotateX(slopeAngle);
    frontSlope.translate(0, fhH + rise * 0.5 - 0.08, halfSpan * 0.5);
    const backSlope = new THREE.BoxGeometry(fhW + 1.4, 0.22, slopeLen);
    backSlope.rotateX(-slopeAngle);
    backSlope.translate(0, fhH + rise * 0.5 - 0.08, -halfSpan * 0.5);
    const porchRoof = new THREE.BoxGeometry(fhW + 0.4, 0.16, 1.85);
    porchRoof.rotateX(0.24);
    porchRoof.translate(0, 2.95, fhD * 0.5 + 0.85);
    const tiledRoofGeo = mergeGeometries([frontSlope, backSlope, porchRoof]);

    const ridgeBeam = new THREE.BoxGeometry(fhW + 1.55, 0.3, 0.34);
    ridgeBeam.translate(0, fhH + rise - 0.02, 0);

    const pillarParts: THREE.BufferGeometry[] = [];
    for (const px of [-fhW * 0.44, -fhW * 0.18, fhW * 0.18, fhW * 0.44]) {
      const pil = new THREE.BoxGeometry(0.32, 2.85, 0.32);
      pil.translate(px, 1.42, fhD * 0.5 + 1.55);
      pillarParts.push(pil);
    }
    const pillarsGeo = mergeGeometries(pillarParts);

    const walls = new THREE.InstancedMesh(
      bodyGeo,
      [brickSideMat, brickSideMat, brickSideMat, brickSideMat, frontWallMat, brickSideMat],
      farmhouses.length
    );
    const gables = new THREE.InstancedMesh(gableGeo, brickSideMat, farmhouses.length);
    const roofs = new THREE.InstancedMesh(tiledRoofGeo, tileRoofMat, farmhouses.length);
    const trims = new THREE.InstancedMesh(ridgeBeam, trimMat, farmhouses.length);
    const pillars = new THREE.InstancedMesh(pillarsGeo, pillarMat, farmhouses.length);

    walls.castShadow = true;
    walls.receiveShadow = true;
    roofs.castShadow = true;

    for (let k = 0; k < farmhouses.length; k++) {
      const it = farmhouses[k];
      dummy.position.copy(it.pos);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      walls.setMatrixAt(k, dummy.matrix);
      gables.setMatrixAt(k, dummy.matrix);
      roofs.setMatrixAt(k, dummy.matrix);
      trims.setMatrixAt(k, dummy.matrix);
      pillars.setMatrixAt(k, dummy.matrix);
    }
    walls.instanceMatrix.needsUpdate = true;
    gables.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    trims.instanceMatrix.needsUpdate = true;
    pillars.instanceMatrix.needsUpdate = true;
    group.add(walls, gables, roofs, trims, pillars);
  }

  return { group };
}
