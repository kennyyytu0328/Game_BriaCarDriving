import * as THREE from 'three';
import { buildDetails } from './bria/details';
import { BriaMaterialKey, createBriaMaterials, LAMP_RED_IDLE, STOP_LAMP_IDLE } from './bria/materials';
import { buildBodyPanels, buildCabinPanels, buildLining } from './bria/panels';
import { extrude, mirrorX, PartBin, toGeometry } from './bria/patch';
import { buildCabin, buildLowerBody, WHEEL } from './bria/shape';
import { createCaliper, createWheelFactory } from './bria/wheels';

export interface CarModelOptions {
  bodyColor?: number;       // 預設為實車照的鼠尾草薄荷綠 (0xa7c4b5)
  trimColor?: number;       // 防刮輪拱 / 側裙 / 後保桿深灰黑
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

/** Soft contact shadow under the car, faded with vertex alpha. */
function createContactShadow(): THREE.Mesh {
  const rings = 8;
  const segments = 40;
  const pos: number[] = [];
  const color: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s <= segments; s++) {
      const angle = (s / segments) * Math.PI * 2;
      const c = Math.cos(angle);
      const d = Math.sin(angle);
      const squircle = (c ** 4 + d ** 4) ** -0.25;
      pos.push(c * squircle * 1.2 * t, 0, d * squircle * 2.45 * t);
      color.push(0, 0, 0, 0.62 * (1 - THREE.MathUtils.smoothstep(t, 0.55, 1)));
      if (r < rings && s < segments) {
        const a = r * (segments + 1) + s;
        const b = a + segments + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    })
  );
  mesh.position.y = 0.015;
  mesh.renderOrder = -1;
  return mesh;
}

/** Closed low-detail shell that only renders into the shadow map. */
function createShadowProxy(): THREE.Mesh {
  const shell = [buildLowerBody(2), buildCabin(2)]
    // Slightly shrunken so its facets never shade the detailed panels above them
    .map((half) => extrude(half, -0.015).top)
    .flatMap((half) => [half, mirrorX(half)]);
  const mesh = new THREE.Mesh(
    toGeometry(shell),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  mesh.castShadow = true;
  return mesh;
}


/**
 * Foxtron Bria hero car, fully modelled: every lamp, seam, letter and grille bar is geometry cut
 * from the lofted body in `./bria`, merged into one mesh per material.
 */
export function createFoxtronBriaRig(options: CarModelOptions = {}): CarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const materials = createBriaMaterials({
    body: options.bodyColor ?? 0xa7c4b5,
    trim: options.trimColor ?? 0x1d2023,
    accent: options.accentColor ?? 0xc9cfd4,
  });

  const bin = new PartBin<BriaMaterialKey>();
  buildBodyPanels(bin);
  buildCabinPanels(bin);
  buildLining(bin);
  buildDetails(bin);
  for (const key of bin.keys()) {
    const mesh = new THREE.Mesh(bin.build(key), materials[key]);
    mesh.name = `Bria_${key}`;
    mesh.receiveShadow = key === 'paint' || key === 'clad';
    bodyGroup.add(mesh);
  }
  bodyGroup.add(createShadowProxy());
  // Stays flat on the road while the body rolls and pitches
  root.add(createContactShadow());

  const makeWheel = createWheelFactory(materials);
  const mountWheel = (side: 1 | -1, z: number) => {
    const hub = new THREE.Group();
    hub.position.set(side * WHEEL.x, WHEEL.radius, z);
    const wheel = makeWheel(side);
    hub.add(wheel, createCaliper(materials, side));
    root.add(hub);
    return { hub, wheel };
  };
  const fl = mountWheel(-1, WHEEL.frontZ);
  const fr = mountWheel(1, WHEEL.frontZ);
  const rl = mountWheel(-1, WHEEL.rearZ);
  const rr = mountWheel(1, WHEEL.rearZ);

  return {
    root,
    bodyGroup,
    frontLeftSteer: fl.hub,
    frontRightSteer: fr.hub,
    wheels: { fl: fl.wheel, fr: fr.wheel, rl: rl.wheel, rr: rr.wheel },
    brakeMaterial: materials.lampRed,
    headlightMaterial: materials.lampWhite,
    setBrakeIntensity(amount: number) {
      const clamped = THREE.MathUtils.clamp(amount, 0, 1);
      materials.lampRed.emissiveIntensity = LAMP_RED_IDLE + clamped * 2.2;
      materials.stopLamp.emissiveIntensity = STOP_LAMP_IDLE + clamped * 2.6;
    },
    setBodyColor(hex: number) {
      materials.paint.color.setHex(hex);
    },
  };
}
