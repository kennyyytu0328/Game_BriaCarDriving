import * as THREE from 'three';

const BOTTLE_RADIUS = 0.035;
const BOTTLE_TUBE_GAP = 0.008; // cage back-plate thickness between tube face and bottle
const CAGE_WIRE_RADIUS = 0.0026;
const CAGE_CLEARANCE = 0.0025;

export interface BottleMount {
  tubeStart: THREE.Vector3; // lower end (bottom bracket)
  tubeEnd: THREE.Vector3; // upper end
  tubeHalfDepth: number; // tube half-depth where the cage bolts on
  distance: number; // bottle base, measured along the tube from tubeStart
  facesRear: boolean; // which side of the tube is inside the frame triangle
}

export interface BottleMaterials {
  body: THREE.Material;
  trim: THREE.Material;
  cage: THREE.Material;
}

/** Squeeze-bottle silhouette: base at y = 0, grip waist, then a wide shoulder. */
function createBottleBodyGeometry(): THREE.LatheGeometry {
  const r = BOTTLE_RADIUS;
  const profile: [number, number][] = [
    [0, 0],
    [r - 0.004, 0],
    [r, 0.005],
    [r, 0.082],
    [r - 0.0055, 0.098],
    [r - 0.0055, 0.108],
    [r, 0.122],
    [r, 0.146],
    [r - 0.003, 0.152],
  ];
  return new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    20
  );
}

function createCapGeometry(): THREE.LatheGeometry {
  const profile: [number, number][] = [
    [BOTTLE_RADIUS - 0.001, 0.15],
    [BOTTLE_RADIUS - 0.001, 0.163],
    [0.024, 0.171],
    [0.012, 0.174],
    [0.0095, 0.184],
    [0.0125, 0.187],
    [0.0115, 0.196],
    [0, 0.198],
  ];
  return new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    18
  );
}

/** One wire loop: down the tube, under the base, up the front, wrapping back round the side. */
function createCageWireGeometry(side: number): THREE.TubeGeometry {
  const r = BOTTLE_RADIUS + CAGE_WIRE_RADIUS + CAGE_CLEARANCE;
  const around = (angle: number, y: number): THREE.Vector3 =>
    new THREE.Vector3(side * Math.sin(angle) * r, y, Math.cos(angle) * r);
  const path = new THREE.CatmullRomCurve3([
    around(2.95, 0.1),
    around(2.95, 0.012),
    new THREE.Vector3(side * 0.008, -0.005, -0.022),
    new THREE.Vector3(side * 0.008, -0.005, 0.022),
    around(0.2, 0.012),
    around(0.3, 0.05),
    around(0.75, 0.074),
    around(1.5, 0.08),
    around(2.3, 0.092),
    around(2.95, 0.104),
  ]);
  return new THREE.TubeGeometry(path, 48, CAGE_WIRE_RADIUS, 6, false);
}

/** Builds bottles and cages lying parallel to their frame tubes, inside the main triangle. */
export function buildBottles(mounts: BottleMount[], materials: BottleMaterials): THREE.Group {
  const bottles = new THREE.Group();
  const bodyGeo = createBottleBodyGeometry();
  const capGeo = createCapGeometry();
  const wireGeos = [-1, 1].map(createCageWireGeometry);
  const plateGeo = new THREE.BoxGeometry(0.014, 0.1, BOTTLE_TUBE_GAP);
  plateGeo.translate(0, 0.056, -(BOTTLE_RADIUS + BOTTLE_TUBE_GAP * 0.5));

  for (const mount of mounts) {
    const axis = new THREE.Vector3().subVectors(mount.tubeEnd, mount.tubeStart).normalize();
    const bottle = new THREE.Group();
    // Local +Y runs up the tube; local -Z faces the tube.
    bottle.rotation.x = Math.atan2(axis.z, axis.y);
    if (!mount.facesRear) bottle.rotateY(Math.PI);
    bottle.position
      .copy(mount.tubeStart)
      .addScaledVector(axis, mount.distance)
      .add(
        new THREE.Vector3(0, 0, mount.tubeHalfDepth + BOTTLE_TUBE_GAP + BOTTLE_RADIUS)
          .applyQuaternion(bottle.quaternion)
      );

    const body = new THREE.Mesh(bodyGeo, materials.body);
    body.castShadow = true;
    bottle.add(
      body,
      new THREE.Mesh(capGeo, materials.trim),
      new THREE.Mesh(plateGeo, materials.cage),
      ...wireGeos.map((geo) => new THREE.Mesh(geo, materials.cage))
    );
    bottles.add(bottle);
  }
  return bottles;
}
