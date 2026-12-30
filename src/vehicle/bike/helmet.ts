import * as THREE from 'three';
import { weldSeamNormals } from './riderLoft';

const HALF_WIDTH = 0.101;
const HEIGHT = 0.1;
const FRONT = 0.116;
const REAR = 0.13;

const VENT_COLUMN_STEP = 0.35;
const VENT_HALF_WIDTH = 0.128;
/** Gap between the shell and the dark liner seen through the vents. */
const LINER_INSET = 0.005;
/** Vent rows as [centre, half length], radians from crown (+ is toward the brow). */
const VENT_ROWS = [
  [0.7, 0.36],
  [-0.04, 0.29],
  [-0.72, 0.3],
] as const;

/** Unit direction on the shell; azimuth 0 is the rear, PI the brow. */
function shellDirection(azimuth: number, t: number, out: THREE.Vector3): THREE.Vector3 {
  // The edge sits high over the brow and drops behind the ears
  const rear = 0.5 + 0.5 * Math.cos(azimuth);
  const edge = Math.acos(THREE.MathUtils.lerp(0.08, -0.4, rear * rear));
  const polar = t * edge;
  return out.set(
    Math.sin(polar) * Math.sin(azimuth),
    Math.cos(polar),
    Math.sin(polar) * Math.cos(azimuth)
  );
}

/** Distance from the nearest vent slot, normalised so its outline is at 1. */
function ventDistance(dir: THREE.Vector3): number {
  const across = Math.atan2(dir.x, dir.y);
  const along = Math.asin(THREE.MathUtils.clamp(-dir.z, -1, 1));
  const column = THREE.MathUtils.clamp(Math.round(across / VENT_COLUMN_STEP), -3, 3);
  const dx = (across - column * VENT_COLUMN_STEP) / VENT_HALF_WIDTH;
  let nearest = Infinity;
  for (const [centre, half] of VENT_ROWS) {
    const dy = Math.max(0, Math.abs(along - centre) - (half - 0.12)) / 0.12;
    nearest = Math.min(nearest, Math.hypot(dx, dy));
  }
  return nearest;
}

function placeOnShell(dir: THREE.Vector3, inset: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set(
    dir.x * (HALF_WIDTH - inset),
    dir.y * (HEIGHT - inset),
    dir.z * ((dir.z < 0 ? FRONT : REAR) - inset)
  );
}

function createShellGeometry(inset: number): THREE.BufferGeometry {
  const columns = 72;
  const rows = 30;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const dir = new THREE.Vector3();
  const point = new THREE.Vector3();
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= columns; c++) {
      shellDirection((c / columns) * Math.PI * 2, r / rows, dir);
      placeOnShell(dir, inset, point);
      positions.push(point.x, point.y, point.z);
      uvs.push(c / columns, 1 - r / rows);
    }
  }
  const stride = columns + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const a = r * stride + c;
      indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  weldSeamNormals(geo, rows + 1, stride);
  return geo;
}

/** White shell; alpha is cut away inside the vents. */
function createShellTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h);
  const dir = new THREE.Vector3();
  for (let y = 0; y < h; y++) {
    const t = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      shellDirection(((x + 0.5) / w) * Math.PI * 2, t, dir);
      const d = ventDistance(dir);
      // Shaded lip suggests the foam thickness around each opening
      const lip = THREE.MathUtils.smoothstep(d, 0.92, 1.18);
      const value = 128 + 114 * lip;
      const i = (y * w + x) * 4;
      image.data[i] = value;
      image.data[i + 1] = value;
      image.data[i + 2] = Math.min(255, value + 3);
      image.data[i + 3] = 255 * THREE.MathUtils.smoothstep(d, 0.84, 0.96);
    }
  }
  ctx.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** White multi-vent road helmet. Origin is the centre of the shell ellipsoid. */
export function createHelmet(trimMat: THREE.Material): THREE.Group {
  const helmet = new THREE.Group();
  const shellMat = new THREE.MeshPhysicalMaterial({
    map: createShellTexture(),
    alphaTest: 0.5,
    roughness: 0.38,
    clearcoat: 0.4,
    clearcoatRoughness: 0.3,
  });
  const shell = new THREE.Mesh(createShellGeometry(0), shellMat);
  shell.castShadow = true;
  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x0d0e11,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  helmet.add(shell, new THREE.Mesh(createShellGeometry(LINER_INSET), linerMat));

  const rim: THREE.Vector3[] = [];
  const dir = new THREE.Vector3();
  for (let i = 0; i < 40; i++) {
    shellDirection((i / 40) * Math.PI * 2, 1, dir);
    rim.push(placeOnShell(dir, 0.003, new THREE.Vector3()));
  }
  const rimCurve = new THREE.CatmullRomCurve3(rim, true);
  helmet.add(new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 80, 0.0042, 6, true), trimMat));
  return helmet;
}
