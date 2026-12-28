import * as THREE from 'three';
import type { CarRig } from '../carModel';
import { Bin, WheelSpec } from './cutting';
import { CarMaterials, LAMP_RED_IDLE, STOP_LAMP_IDLE } from './materials';
import { extrude, mirrorX, toGeometry } from './patch';
import { Surfaces } from './surface';
import { createCaliper, WheelFactory } from './wheelParts';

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
function createShadowProxy(s: Surfaces): THREE.Mesh {
  const shell = [s.buildLowerBody(2), s.buildCabin(2)]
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

export interface RigSpec {
  /** Prefix of the mesh names. */
  name: string;
  bin: Bin;
  materials: CarMaterials;
  surfaces: Surfaces;
  wheel: WheelSpec;
  makeWheel: WheelFactory;
  caliper: THREE.Material;
}

/** Assembles the cut panels, shadows and wheels into a drivable rig. */
export function assembleRig(spec: RigSpec): CarRig {
  const { bin, materials } = spec;
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  for (const key of bin.keys()) {
    const mesh = new THREE.Mesh(bin.build(key), materials[key]);
    mesh.name = `${spec.name}_${key}`;
    mesh.receiveShadow = key === 'paint' || key === 'clad';
    bodyGroup.add(mesh);
  }
  bodyGroup.add(createShadowProxy(spec.surfaces));
  // Stays flat on the road while the body rolls and pitches
  root.add(createContactShadow());

  const mountWheel = (side: 1 | -1, z: number) => {
    const hub = new THREE.Group();
    hub.position.set(side * spec.wheel.x, spec.wheel.radius, z);
    const wheel = spec.makeWheel(side);
    hub.add(wheel, createCaliper(spec.caliper, side));
    root.add(hub);
    return { hub, wheel };
  };
  const fl = mountWheel(-1, spec.wheel.frontZ);
  const fr = mountWheel(1, spec.wheel.frontZ);
  const rl = mountWheel(-1, spec.wheel.rearZ);
  const rr = mountWheel(1, spec.wheel.rearZ);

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
