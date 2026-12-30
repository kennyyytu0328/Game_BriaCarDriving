import * as THREE from 'three';
import { extrude, fromGeometry, Patch } from '../loft/patch';
import { ScooterBin, ScooterMaterialKey } from './materials';

export type Point3 = readonly [number, number, number];
type Point2 = readonly [number, number];

export const vec = ([x, y, z]: Point3) => new THREE.Vector3(x, y, z);

/** Smooth bent tube through the given points. */
export function pipe(points: readonly Point3[], radius: number, segments = 24): Patch {
  const path = new THREE.CatmullRomCurve3(points.map(vec), false, 'centripetal');
  return fromGeometry(new THREE.TubeGeometry(path, segments, radius, 10, false));
}

/** Disc or drum on an axle parallel to X. */
export function drum(center: Point3, radius: number, width: number, outerRadius = radius, segments = 28): Patch {
  const m = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(...center);
  return fromGeometry(new THREE.CylinderGeometry(outerRadius, radius, width, segments), m);
}

/** Cylinder along Z (radius r0 at the front, r1 at the back). */
export function barrel(front: Point3, back: Point3, r0: number, r1 = r0, segments = 24): Patch {
  const a = vec(front);
  const b = vec(back);
  const dir = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const m = new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(a.add(b).multiplyScalar(0.5));
  return fromGeometry(new THREE.CylinderGeometry(r1, r0, dir.length(), segments), m);
}

/** Bevelled casting: a smooth closed outline in the side view (z, y), thickened from x0 to x1. */
export function casting(outline: readonly Point2[], x0: number, x1: number, bevel = 0.01): Patch {
  const shape = new THREE.Shape();
  const loop = new THREE.CatmullRomCurve3(outline.map(([z, y]) => new THREE.Vector3(-z, y, 0)), true, 'centripetal');
  shape.setFromPoints(loop.getPoints(outline.length * 6).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.abs(x1 - x0) - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  });
  // Shape X becomes -Z and extrusion depth becomes +X
  geo.translate(0, 0, bevel).rotateY(Math.PI / 2).translate(Math.min(x0, x1), 0, 0);
  return fromGeometry(geo);
}

/** Raises a panel off its surface; adds the side walls to the bin for both sides. */
export function raisePair(bin: ScooterBin, key: ScooterMaterialKey, panel: Patch, distance: number): void {
  const { top, walls } = extrude(panel, distance);
  bin.addPair(key, top);
  bin.addPair(key, walls);
}
