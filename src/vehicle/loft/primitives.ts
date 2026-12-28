import * as THREE from 'three';
import { fromGeometry, gridPatch, Patch } from './patch';

const spow = (value: number, e: number) => Math.sign(value) * Math.abs(value) ** e;

/** Super-ellipsoid: `e` = 1 is an ellipsoid, towards 0 becomes a rounded box. */
export function blob(center: [number, number, number], radius: [number, number, number], e: number, seg = 18): Patch {
  return gridPatch(
    seg * 2 + 1,
    seg + 1,
    (i, j) => {
      const w = (i / seg) * Math.PI;
      const n = (j / seg - 0.5) * Math.PI;
      return [
        center[0] + radius[0] * spow(Math.cos(n), e) * spow(Math.cos(w), e),
        center[1] + radius[1] * spow(Math.sin(n), e),
        center[2] + radius[2] * spow(Math.cos(n), e) * spow(Math.sin(w), e),
        0,
        0,
      ];
    },
    center,
    false
  );
}

export function box(size: [number, number, number], position: [number, number, number], rotX = 0): Patch {
  const m = new THREE.Matrix4().makeRotationX(rotX).setPosition(...position);
  return fromGeometry(new THREE.BoxGeometry(...size), m);
}

/** Round bar between two points. */
export function rod(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1 = r0): Patch {
  const dir = to.clone().sub(from);
  const m = new THREE.Matrix4()
    .makeRotationFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
    )
    .setPosition(from.clone().add(to).multiplyScalar(0.5));
  return fromGeometry(new THREE.CylinderGeometry(r1, r0, dir.length(), 8), m);
}

export function transform(p: Patch, m: THREE.Matrix4): Patch {
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(m);
  const v = new THREE.Vector3();
  const out: Patch = { pos: [], nrm: [], uv: p.uv, idx: p.idx };
  for (let i = 0; i < p.pos.length; i += 3) {
    v.fromArray(p.pos, i).applyMatrix4(m);
    out.pos.push(v.x, v.y, v.z);
    v.fromArray(p.nrm, i).applyMatrix3(normalMatrix).normalize();
    out.nrm.push(v.x, v.y, v.z);
  }
  return out;
}
