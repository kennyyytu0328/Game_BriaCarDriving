import * as THREE from 'three';
import {
  createChainringTexture,
  createDiscRotorTexture,
  createGiantWordmarkTexture,
  createSlrRimSidewallTexture,
  createTopTubeBadgeTexture,
} from './textures';

/**
 * Exact GIANT TCR Advanced Disc (Size M) reference geometry coordinates (meters).
 * Local space: Forward = -Z, Rear = +Z, Up = +Y, Drive Side (Right) = +X, Ground = Y = 0.
 */
export const TCR_GEO = {
  WHEEL_RADIUS: 0.34, // 700x28c outer radius (680mm diameter)
  TIRE_RADIUS: 0.0145, // 28mm sleek road tire
  RIM_OUTER_R: 0.326,
  RIM_INNER_R: 0.284, // 42mm SLR deep-section carbon rim
  CRANK_LEN: 0.172,
  REAR_AXLE: new THREE.Vector3(0, 0.34, 0.49),
  FRONT_AXLE: new THREE.Vector3(0, 0.34, -0.49),
  BB_POS: new THREE.Vector3(0, 0.27, 0.088),
  SEAT_CLUSTER: new THREE.Vector3(0, 0.718, 0.22),
  SADDLE_TOP: new THREE.Vector3(0, 0.942, 0.285),
  HEAD_BOTTOM: new THREE.Vector3(0, 0.658, -0.352),
  HEAD_TOP: new THREE.Vector3(0, 0.802, -0.308),
  // In frontSteer local space (origin = HEAD_BOTTOM):
  STEM_BASE_LOCAL: new THREE.Vector3(0, 0.144, 0.044),
  STEM_TIP_LOCAL: new THREE.Vector3(0, 0.168, -0.064),
  BAR_HALF_WIDTH: 0.205, // 410mm compact pro road handlebar
} as const;

export const TCR_COLORS = {
  SLATE_BLUE: 0x526478, // Image 1: GIANT TCR Advanced Pro Metallic Slate Blue-Grey
  STEALTH_CARBON: 0x24282e, // Images 3-5: GIANT TCR Advanced Matte UD Carbon
} as const;

/**
 * Generates a sculpted tapered Kamm-tail / rounded-rectangle aero carbon tube between `a` and `b`.
 * Cross-section smoothly interpolates width (X) and depth (Z in tube local frame) with rounded corners,
 * creating authentic modern monocoque carbon tubes instead of plain round pipes!
 */
function createLoftedCarbonTube(
  a: THREE.Vector3,
  b: THREE.Vector3,
  halfWidthA: number,
  halfDepthA: number,
  halfWidthB: number,
  halfDepthB: number,
  material: THREE.Material,
  segments = 14,
  rings = 6,
  superPower = 2.6 // >2 gives flat-sided aero rectangular-oval cross-section!
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const unitY = dir.clone().normalize();
  const worldX = new THREE.Vector3(1, 0, 0);
  // Build consistent local frame: side = X, depth = perpendicular in YZ plane
  const sideAxis = new THREE.Vector3().crossVectors(unitY, new THREE.Vector3(0, 0, 1));
  if (sideAxis.lengthSq() < 1e-4) sideAxis.copy(worldX);
  else sideAxis.normalize();
  const depthAxis = new THREE.Vector3().crossVectors(sideAxis, unitY).normalize();

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const v = r / rings;
    // Slight smooth end flare where carbon tubes blend into frame junctions
    const hw = THREE.MathUtils.lerp(halfWidthA, halfWidthB, v);
    const hd = THREE.MathUtils.lerp(halfDepthA, halfDepthB, v);
    const cx = a.x + unitY.x * len * v;
    const cy = a.y + unitY.y * len * v;
    const cz = a.z + unitY.z * len * v;

    for (let s = 0; s <= segments; s++) {
      const u = s / segments;
      const theta = u * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      // Superellipse formula for crisp flat-sided carbon aero tube profile
      const sx = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / superPower) * hw;
      const sz = Math.sign(st) * Math.pow(Math.abs(st), 2 / superPower) * hd;

      const px = cx + sideAxis.x * sx + depthAxis.x * sz;
      const py = cy + sideAxis.y * sx + depthAxis.y * sz;
      const pz = cz + sideAxis.z * sx + depthAxis.z * sz;
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  const stride = segments + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const i0 = r * stride + s;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1);
      indices.push(i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Helper to place a beveled 2D profile extruded cleanly along the bike's X symmetry plane (YZ silhouette).
 */
function createExtrudedFrameGusset(
  pointsYZ: [number, number][],
  halfThicknessX: number,
  bevel: number,
  material: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  pointsYZ.forEach(([z, y], idx) => {
    // Shape X = -z, Shape Y = y; after rotateY(+PI/2), Shape X maps to -Z? Let's map Shape X = z, then rotateY(-PI/2) -> +X_shape becomes +Z!
    if (idx === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  });
  shape.closePath();

  const depth = Math.max(0.004, (halfThicknessX - bevel) * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth * 0.5);
  // Rotate so shape's X axis becomes world +Z and extrusion Z becomes world X
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds an ultra-realistic GIANT SLR 42mm Deep-Section Carbon Wheel:
 * - Sleek 700x28c road tire (with optional tanwall sidewall rings toggled by livery)
 * - LatheGeometry 42mm aero U-profile carbon rim
 * - High-res SLR sidewall decal rings on both flanks
 * - 24 fine bladed stainless spokes with realistic hub flange dish
 * - Centerlock hub + slotted stainless steel 160mm disc brake rotor
 */
function buildSlrCarbonWheel(params: {
  tireMat: THREE.Material;
  tanwallMat: THREE.Material;
  carbonRimMat: THREE.Material;
  rimSidewallMat: THREE.Material;
  spokeMat: THREE.Material;
  hubMat: THREE.Material;
  rotorMat: THREE.Material;
  isRear: boolean;
}): { group: THREE.Group; tanwallMeshes: THREE.Mesh[] } {
  const {
    tireMat,
    tanwallMat,
    carbonRimMat,
    rimSidewallMat,
    spokeMat,
    hubMat,
    rotorMat,
    isRear,
  } = params;

  const wheel = new THREE.Group();
  const tanwallMeshes: THREE.Mesh[] = [];

  // 1. Sleek 700x28c road tire
  const tireGeo = new THREE.TorusGeometry(TCR_GEO.RIM_OUTER_R, TCR_GEO.TIRE_RADIUS, 16, 48);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Subtle tanwall / gumwall tire flank strips (visible on Stealth Carbon livery, hidden on Slate Blue CADEX!)
  const tanRingGeo = new THREE.RingGeometry(0.323, 0.334, 48);
  tanRingGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const tanFlank = new THREE.Mesh(tanRingGeo, tanwallMat);
    tanFlank.position.x = side * 0.0132;
    if (side < 0) tanFlank.rotation.y = Math.PI;
    tanFlank.visible = false;
    wheel.add(tanFlank);
    tanwallMeshes.push(tanFlank);
  }

  // 2. Sculpted 42mm deep-section aero carbon rim (Lathe around Y then rotated so axle = X)
  const rimProfile = [
    new THREE.Vector2(TCR_GEO.RIM_INNER_R, 0.0),
    new THREE.Vector2(TCR_GEO.RIM_INNER_R + 0.004, 0.0085),
    new THREE.Vector2(TCR_GEO.RIM_INNER_R + 0.018, 0.0128),
    new THREE.Vector2(TCR_GEO.RIM_OUTER_R - 0.002, 0.0122),
    new THREE.Vector2(TCR_GEO.RIM_OUTER_R - 0.002, -0.0122),
    new THREE.Vector2(TCR_GEO.RIM_INNER_R + 0.018, -0.0128),
    new THREE.Vector2(TCR_GEO.RIM_INNER_R + 0.004, -0.0085),
    new THREE.Vector2(TCR_GEO.RIM_INNER_R, 0.0),
  ];
  const rimLatheGeo = new THREE.LatheGeometry(rimProfile, 48);
  rimLatheGeo.rotateZ(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimLatheGeo, carbonRimMat);
  rimMesh.castShadow = true;
  wheel.add(rimMesh);

  // 3. Crisp SLR 42mm Carbon Sidewall Rings (with bold white SLR logos at 12 & 6 o'clock!)
  const swGeo = new THREE.RingGeometry(TCR_GEO.RIM_INNER_R + 0.003, TCR_GEO.RIM_OUTER_R - 0.002, 48);
  // Remap RingGeometry UVs cleanly to full circular 0..1 texture space
  const posAttr = swGeo.attributes.position as THREE.BufferAttribute;
  const uvAttr = swGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvAttr.setXY(
      i,
      0.5 + x / (TCR_GEO.RIM_OUTER_R * 2),
      0.5 + y / (TCR_GEO.RIM_OUTER_R * 2)
    );
  }
  uvAttr.needsUpdate = true;

  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(swGeo, rimSidewallMat);
    sw.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    sw.position.x = side * 0.0132;
    wheel.add(sw);
  }

  // 4. 24 ultra-fine bladed aero spokes with realistic hub flange dish
  const spokeCount = 24;
  const hubFlangeR = 0.024;
  const rimBedR = TCR_GEO.RIM_INNER_R + 0.003;
  const spokePositions: number[] = [];
  const spokeIndices: number[] = [];
  // Build all 24 thin spokes merged into ONE single BufferGeometry for ultra-high FPS!
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const perp = new THREE.Vector3();
  const rSpoke = 0.0014;

  for (let i = 0; i < spokeCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const flangeX = side * (isRear ? 0.026 : 0.024);
    const rimAngle = (i / spokeCount) * Math.PI * 2;
    // Slight 2-cross lacing tangent offset at hub flange
    const hubAngle = rimAngle + (i % 4 < 2 ? 0.36 : -0.36);

    pA.set(flangeX, Math.sin(hubAngle) * hubFlangeR, Math.cos(hubAngle) * hubFlangeR);
    pB.set(0, Math.sin(rimAngle) * rimBedR, Math.cos(rimAngle) * rimBedR);

    dir.subVectors(pB, pA).normalize();
    perp.set(1, 0, 0).cross(dir);
    if (perp.lengthSq() < 1e-4) perp.set(0, 1, 0);
    perp.normalize().multiplyScalar(rSpoke);

    const base = spokePositions.length / 3;
    spokePositions.push(
      pA.x - perp.x, pA.y - perp.y, pA.z - perp.z,
      pA.x + perp.x, pA.y + perp.y, pA.z + perp.z,
      pB.x + perp.x, pB.y + perp.y, pB.z + perp.z,
      pB.x - perp.x, pB.y - perp.y, pB.z - perp.z
    );
    spokeIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const spokeGeo = new THREE.BufferGeometry();
  spokeGeo.setAttribute('position', new THREE.Float32BufferAttribute(spokePositions, 3));
  spokeGeo.setIndex(spokeIndices);
  spokeGeo.computeVertexNormals();
  wheel.add(new THREE.Mesh(spokeGeo, spokeMat));

  // 5. Centerlock alloy hub shell + flanges
  const hubWidth = isRear ? 0.112 : 0.088;
  const hubCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, hubWidth, 16),
    hubMat
  );
  hubCore.rotation.z = Math.PI / 2;
  wheel.add(hubCore);

  for (const side of [-1, 1]) {
    const flange = new THREE.Mesh(
      new THREE.CylinderGeometry(hubFlangeR, hubFlangeR, 0.005, 16),
      hubMat
    );
    flange.rotation.z = Math.PI / 2;
    flange.position.x = side * (isRear ? 0.026 : 0.024);
    wheel.add(flange);
  }

  // 6. Slotted stainless-steel 160mm Centerlock Disc Brake Rotor (Left side)
  const rotorPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.156, 0.156), rotorMat);
  rotorPlane.rotation.y = Math.PI / 2;
  rotorPlane.position.x = isRear ? -0.044 : -0.036;
  wheel.add(rotorPlane);

  // 7. Slim Presta valve stem
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.036, 6), hubMat);
  valve.position.set(0, TCR_GEO.RIM_INNER_R - 0.015, 0);
  wheel.add(valve);

  return { group: wheel, tanwallMeshes };
}

export interface TcrFrameHandle {
  frontSteer: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  crankGroup: THREE.Group;
  brakeLightMat: THREE.MeshStandardMaterial;
  setThemeColor: (isAlt: boolean) => void;
}

/**
 * Builds the complete high-detail GIANT TCR Advanced Pro Disc carbon road bike.
 */
export function buildGiantTcrFrame(leanGroup: THREE.Group): TcrFrameHandle {
  // =========================================================================
  // MATERIALS
  // =========================================================================
  const frameMat = new THREE.MeshPhysicalMaterial({
    color: TCR_COLORS.SLATE_BLUE,
    metalness: 0.48,
    roughness: 0.28,
    clearcoat: 0.78,
    clearcoatRoughness: 0.18,
  });

  const carbonMatteMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1d22,
    metalness: 0.22,
    roughness: 0.36,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
  });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.86 });
  const tanwallMat = new THREE.MeshStandardMaterial({
    color: 0xa68963, // GAVIA classic gumwall/tanwall (Images 3-5)
    roughness: 0.76,
    side: THREE.DoubleSide,
  });

  const slrTexBright = createSlrRimSidewallTexture(false);
  const slrTexStealth = createSlrRimSidewallTexture(true);
  const rimSidewallMat = new THREE.MeshPhysicalMaterial({
    map: slrTexBright,
    metalness: 0.2,
    roughness: 0.28,
    clearcoat: 0.65,
    side: THREE.FrontSide,
  });

  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x262b32,
    metalness: 0.75,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });

  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x1f2329,
    metalness: 0.78,
    roughness: 0.26,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e0,
    metalness: 0.9,
    roughness: 0.18,
  });

  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x242830,
    metalness: 0.68,
    roughness: 0.34,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    map: createDiscRotorTexture(),
    transparent: true,
    alphaTest: 0.35,
    metalness: 0.86,
    roughness: 0.22,
    side: THREE.DoubleSide,
  });

  const chainringMat = new THREE.MeshStandardMaterial({
    map: createChainringTexture(),
    transparent: true,
    alphaTest: 0.35,
    metalness: 0.72,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });

  const barTapeMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.72 });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1111,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });

  // =========================================================================
  // 1. MONOCOQUE GIANT TCR CARBON MAIN FRAME
  // =========================================================================
  const { REAR_AXLE, FRONT_AXLE, BB_POS, SEAT_CLUSTER, SADDLE_TOP, HEAD_BOTTOM, HEAD_TOP } =
    TCR_GEO;

  // Sculpted flat-sided Kamm-tail carbon main triangle
  leanGroup.add(
    // Massive sculpted TCR Down Tube (wider near BB86 PowerCore, aero blade mid-span)
    createLoftedCarbonTube(BB_POS, HEAD_BOTTOM, 0.029, 0.032, 0.022, 0.029, frameMat, 16, 8, 2.8),
    // Iconic GIANT TCR Steep Sloping Top Tube (broad at head tube, slim & tapered at seat cluster)
    createLoftedCarbonTube(
      new THREE.Vector3(0, HEAD_TOP.y - 0.022, HEAD_TOP.z + 0.008),
      new THREE.Vector3(0, SEAT_CLUSTER.y - 0.015, SEAT_CLUSTER.z - 0.005),
      0.021,
      0.020,
      0.015,
      0.014,
      frameMat,
      14,
      8,
      2.7
    ),
    // Aero D-shaped Seat Tube
    createLoftedCarbonTube(BB_POS, SEAT_CLUSTER, 0.022, 0.022, 0.015, 0.018, frameMat, 14, 6, 2.5),
    // OverDrive Aero Tapered Head Tube
    createLoftedCarbonTube(HEAD_BOTTOM, HEAD_TOP, 0.024, 0.026, 0.022, 0.024, frameMat, 16, 6, 2.2)
  );

  // Sculpted Monocoque Carbon Junction Gussets (eliminates raw tube-end seams!)
  // A. Head Tube / Top Tube / Down Tube smooth carbon neck
  leanGroup.add(
    createExtrudedFrameGusset(
      [
        [HEAD_TOP.z - 0.022, HEAD_TOP.y],
        [HEAD_TOP.z + 0.068, HEAD_TOP.y - 0.018],
        [HEAD_BOTTOM.z + 0.095, HEAD_BOTTOM.y + 0.045],
        [HEAD_BOTTOM.z - 0.02, HEAD_BOTTOM.y - 0.004],
      ],
      0.0215,
      0.008,
      frameMat
    )
  );

  // B. Integrated Seat Cluster Collar + Top Tube / Seatstay gusset
  leanGroup.add(
    createExtrudedFrameGusset(
      [
        [SEAT_CLUSTER.z - 0.055, SEAT_CLUSTER.y + 0.002],
        [SEAT_CLUSTER.z + 0.016, SEAT_CLUSTER.y + 0.018],
        [SEAT_CLUSTER.z + 0.024, SEAT_CLUSTER.y - 0.052],
        [SEAT_CLUSTER.z - 0.032, SEAT_CLUSTER.y - 0.058],
      ],
      0.016,
      0.006,
      frameMat
    )
  );

  // C. Oversized PowerCore BB86 Shell
  const bbShell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.086, 20), frameMat);
  bbShell.rotation.z = Math.PI / 2;
  bbShell.position.copy(BB_POS);
  bbShell.castShadow = true;
  leanGroup.add(bbShell);

  // Variant D-Shaped Matte Carbon Seatpost + Saddle Clamp
  leanGroup.add(
    createLoftedCarbonTube(
      new THREE.Vector3(0, SEAT_CLUSTER.y - 0.01, SEAT_CLUSTER.z),
      new THREE.Vector3(0, SADDLE_TOP.y - 0.028, SADDLE_TOP.z - 0.006),
      0.0125,
      0.0165,
      0.012,
      0.016,
      carbonMatteMat,
      12,
      4,
      2.8
    )
  );

  // Pencil-thin GIANT TCR Seatstays & Asymmetric Tapered Chainstays
  for (const side of [-1, 1]) {
    const axleDrop = new THREE.Vector3(side * 0.062, REAR_AXLE.y, REAR_AXLE.z);
    const bbSide = new THREE.Vector3(side * 0.034, BB_POS.y - 0.004, BB_POS.z + 0.01);
    const seatStayAnchor = new THREE.Vector3(side * 0.013, SEAT_CLUSTER.y - 0.034, SEAT_CLUSTER.z + 0.012);
    leanGroup.add(
      // Muscular chainstay tapering to sleek dropout
      createLoftedCarbonTube(bbSide, axleDrop, 0.011, 0.017, 0.0065, 0.009, frameMat, 10, 6, 2.5),
      // Razor-thin TCR pencil seatstay
      createLoftedCarbonTube(seatStayAnchor, axleDrop, 0.0055, 0.0085, 0.005, 0.007, frameMat, 10, 4, 2.4)
    );
    // Clean through-axle dropout cap
    const dropCap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12), darkAlloyMat);
    dropCap.rotation.z = Math.PI / 2;
    dropCap.position.set(side * 0.066, REAR_AXLE.y, REAR_AXLE.z);
    leanGroup.add(dropCap);
  }

  // GIANT Down-Tube Wordmark (both flat flanks) + TCR ADVANCED Top-Tube Badge
  const giantTexLight = createGiantWordmarkTexture('#edf3f9');
  const giantTexSilver = createGiantWordmarkTexture('#bcc5cf');
  const giantLogoMat = new THREE.MeshBasicMaterial({
    map: giantTexLight,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const downVec = new THREE.Vector3().subVectors(HEAD_BOTTOM, BB_POS);
  const downMid = new THREE.Vector3().addVectors(BB_POS, HEAD_BOTTOM).multiplyScalar(0.5);
  const downAngle = Math.atan2(downVec.y, -downVec.z); // positive upward slope toward -Z
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.072), giantLogoMat);
    decal.position.set(side * 0.0265, downMid.y + 0.002, downMid.z);
    decal.rotation.y = side * Math.PI * 0.5;
    decal.rotation.z = side * downAngle;
    leanGroup.add(decal);
  }

  const topBadgeMat = new THREE.MeshBasicMaterial({
    map: createTopTubeBadgeTexture(),
    transparent: true,
    depthWrite: false,
  });
  const topMid = new THREE.Vector3().lerpVectors(HEAD_TOP, SEAT_CLUSTER, 0.25);
  const topSlope = Math.atan2(HEAD_TOP.y - SEAT_CLUSTER.y, SEAT_CLUSTER.z - HEAD_TOP.z);
  for (const side of [-1, 1]) {
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.024), topBadgeMat);
    badge.position.set(side * 0.0205, topMid.y - 0.02, topMid.z);
    badge.rotation.y = side * Math.PI * 0.5;
    badge.rotation.z = side * topSlope;
    leanGroup.add(badge);
  }

  // Front Head-Tube GIANT vertical wordmark (matching illustration!)
  const headMid = new THREE.Vector3().addVectors(HEAD_BOTTOM, HEAD_TOP).multiplyScalar(0.5);
  const headLogo = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.022), giantLogoMat);
  headLogo.position.set(0, headMid.y, headMid.z - 0.0265);
  headLogo.rotation.y = Math.PI;
  headLogo.rotation.z = -Math.PI * 0.5;
  leanGroup.add(headLogo);

  // Royal-Blue Pro Cycling Water Bottle + Carbon Cage inside frame triangle (matching 8113a303.jpg!)
  const bottleMat = new THREE.MeshPhysicalMaterial({ color: 0x1653a0, roughness: 0.32, clearcoat: 0.35 });
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(0, 0.445, -0.025);
  bottleGroup.rotation.x = 0.72;
  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.165, 16), bottleMat);
  const bottleStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0342, 0.0342, 0.026, 16), barTapeMat);
  const bottleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.031, 0.044, 14), barTapeMat);
  bottleCap.position.y = 0.102;
  const bottleNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.018, 10), barTapeMat);
  bottleNozzle.position.y = 0.13;
  const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.0355, 0.0035, 6, 16), carbonMatteMat);
  cageRing.rotation.x = Math.PI / 2;
  cageRing.position.y = 0.032;
  bottleGroup.add(bottleBody, bottleStripe, bottleCap, bottleNozzle, cageRing);
  leanGroup.add(bottleGroup);

  // =========================================================================
  // 2. SHORT-NOSE CUTOUT RACING SADDLE (Image 5) + RADAR TAILLIGHT
  // =========================================================================
  const saddleShape = new THREE.Shape();
  // 2D top-down profile (X = width, Y = Z along bike; nose at -0.145, tail at +0.105)
  saddleShape.moveTo(0, -0.145);
  saddleShape.bezierCurveTo(0.022, -0.142, 0.028, -0.06, 0.068, 0.035);
  saddleShape.bezierCurveTo(0.076, 0.075, 0.062, 0.106, 0.028, 0.106);
  saddleShape.lineTo(0.012, 0.092);
  saddleShape.lineTo(-0.012, 0.092);
  saddleShape.lineTo(-0.028, 0.106);
  saddleShape.bezierCurveTo(-0.062, 0.106, -0.076, 0.075, -0.068, 0.035);
  saddleShape.bezierCurveTo(-0.028, -0.06, -0.022, -0.142, 0, -0.145);

  // Central ergonomic relief cutout hole!
  const cutout = new THREE.Path();
  cutout.moveTo(0, -0.07);
  cutout.bezierCurveTo(0.014, -0.065, 0.018, 0.02, 0, 0.045);
  cutout.bezierCurveTo(-0.018, 0.02, -0.014, -0.065, 0, -0.07);
  saddleShape.holes.push(cutout);

  const saddleGeo = new THREE.ExtrudeGeometry(saddleShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  saddleGeo.rotateX(Math.PI / 2);
  const saddleMesh = new THREE.Mesh(saddleGeo, saddleMat);
  saddleMesh.position.set(0, SADDLE_TOP.y + 0.006, SADDLE_TOP.z - 0.015);
  saddleMesh.castShadow = true;
  leanGroup.add(saddleMesh);

  // Twin steel/carbon saddle rails + seatpost clamp head
  const clampHead = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.042), darkAlloyMat);
  clampHead.position.set(0, SADDLE_TOP.y - 0.022, SADDLE_TOP.z - 0.008);
  leanGroup.add(clampHead);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.135, 6), chromeMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(side * 0.021, SADDLE_TOP.y - 0.014, SADDLE_TOP.z - 0.015);
    leanGroup.add(rail);
  }

  // Sleek slim vertical rear radar safety light flush on Variant seatpost
  const radarMount = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.022), darkAlloyMat);
  radarMount.position.set(0, SADDLE_TOP.y - 0.105, SADDLE_TOP.z - 0.012);
  radarMount.rotation.x = -0.28;
  const radarLens = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.056, 0.008), brakeLightMat);
  radarLens.position.set(0, 0, 0.011);
  radarMount.add(radarLens);
  leanGroup.add(radarMount);

  // =========================================================================
  // 3. DRIVETRAIN: 12-SPEED CASSETTE, DERAILLEURS, 2x CRANKSET & CHAIN
  // =========================================================================
  const rearWheelRes = buildSlrCarbonWheel({
    tireMat,
    tanwallMat,
    carbonRimMat: carbonMatteMat,
    rimSidewallMat,
    spokeMat,
    hubMat,
    rotorMat,
    isRear: true,
  });
  const rearWheel = rearWheelRes.group;
  rearWheel.position.copy(REAR_AXLE);
  leanGroup.add(rearWheel);

  // Flat-mount rear hydraulic disc brake caliper
  const rearCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.048), darkAlloyMat);
  rearCaliper.position.set(-0.046, REAR_AXLE.y + 0.038, REAR_AXLE.z - 0.068);
  leanGroup.add(rearCaliper);

  // 12-Speed Metallic Stepped Cassette (10-33T realistic tapered stack!)
  const cogRadii = [0.066, 0.059, 0.053, 0.047, 0.042, 0.037, 0.033, 0.029, 0.025, 0.022];
  cogRadii.forEach((r, idx) => {
    const cog = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.0024, 22), chromeMat);
    cog.rotation.z = Math.PI / 2;
    cog.position.set(0.026 + idx * 0.0034, REAR_AXLE.y, REAR_AXLE.z);
    leanGroup.add(cog);
  });

  // Rear Derailleur (SRAM Force AXS / Ultegra Di2 silhouette + dual jockey pulley cage)
  const rdGroup = new THREE.Group();
  rdGroup.position.set(0.064, REAR_AXLE.y - 0.032, REAR_AXLE.z + 0.008);
  const rdKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.038, 0.036), darkAlloyMat);
  const rdCage = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.088, 0.026), carbonMatteMat);
  rdCage.position.set(-0.003, -0.046, 0.006);
  rdCage.rotation.x = 0.28;
  const pulleyGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.007, 14);
  pulleyGeo.rotateZ(Math.PI / 2);
  const pTop = new THREE.Mesh(pulleyGeo, barTapeMat);
  pTop.position.set(-0.004, -0.022, 0.0);
  const pBot = new THREE.Mesh(pulleyGeo, barTapeMat);
  pBot.position.set(-0.004, -0.078, 0.018);
  rdGroup.add(rdKnuckle, rdCage, pTop, pBot);
  leanGroup.add(rdGroup);

  // Front Derailleur mounted on seat tube above chainring
  const fdBody = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.052, 0.046), darkAlloyMat);
  fdBody.position.set(0.036, BB_POS.y + 0.118, BB_POS.z + 0.025);
  leanGroup.add(fdBody);

  // Rotating 2x Crankset (50/34T machined cutout chainrings + hollow sculpted crank arms + pedals)
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(BB_POS);
  leanGroup.add(crankGroup);

  const outerRing = new THREE.Mesh(new THREE.PlaneGeometry(0.194, 0.194), chainringMat);
  outerRing.rotation.y = Math.PI / 2;
  outerRing.position.x = 0.052;
  crankGroup.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.PlaneGeometry(0.138, 0.138), chainringMat);
  innerRing.rotation.y = Math.PI / 2;
  innerRing.position.x = 0.044;
  crankGroup.add(innerRing);

  // Sculpted hollow crank arms (Force / Ultegra profile)
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, TCR_GEO.CRANK_LEN, 0.032),
      darkAlloyMat
    );
    arm.position.set(side * 0.068, side * TCR_GEO.CRANK_LEN * 0.5, 0);
    arm.castShadow = true;
    crankGroup.add(arm);

    // Clipless road pedal spindle & body
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.012, 0.046), darkAlloyMat);
    pedal.position.set(side * 0.098, side * TCR_GEO.CRANK_LEN, 0);
    crankGroup.add(pedal);
  }

  // Continuous Metallic Drive Chain (top run + lower tension run through derailleur jockey pulley)
  const chainTop = new THREE.LineCurve3(
    new THREE.Vector3(0.051, BB_POS.y + 0.092, BB_POS.z),
    new THREE.Vector3(0.048, REAR_AXLE.y + 0.048, REAR_AXLE.z)
  );
  const chainBot = new THREE.LineCurve3(
    new THREE.Vector3(0.051, BB_POS.y - 0.092, BB_POS.z),
    new THREE.Vector3(0.060, REAR_AXLE.y - 0.112, REAR_AXLE.z + 0.026)
  );
  leanGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(chainTop, 6, 0.0036, 6, false), chromeMat),
    new THREE.Mesh(new THREE.TubeGeometry(chainBot, 6, 0.0036, 6, false), chromeMat)
  );

  // =========================================================================
  // 4. FRONT STEERING ASSEMBLY: AERO FORK, INTEGRATED STEM, COMPACT DROP BARS & STI HOODS
  // =========================================================================
  const frontSteer = new THREE.Group();
  frontSteer.position.copy(HEAD_BOTTOM);
  leanGroup.add(frontSteer);

  const forkTipOffset = new THREE.Vector3().subVectors(FRONT_AXLE, HEAD_BOTTOM);
  const stemBase = TCR_GEO.STEM_BASE_LOCAL;
  const stemTip = TCR_GEO.STEM_TIP_LOCAL;

  // Flush Aero Fork Crown seamlessly joining head tube bottom
  const forkCrown = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.048), frameMat);
  forkCrown.position.set(0, -0.008, -0.002);
  forkCrown.rotation.x = 0.29;
  frontSteer.add(forkCrown);

  // Bladed Straight TCR Aero Carbon Fork Legs
  for (const side of [-1, 1]) {
    const fTop = new THREE.Vector3(side * 0.021, -0.006, -0.002);
    const fDrop = new THREE.Vector3(side * 0.050, forkTipOffset.y, forkTipOffset.z);
    frontSteer.add(
      createLoftedCarbonTube(fTop, fDrop, 0.0085, 0.024, 0.0055, 0.011, frameMat, 12, 6, 2.8)
    );
  }

  // Front flat-mount disc brake caliper (left fork leg)
  const frontCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.038, 0.042), darkAlloyMat);
  frontCaliper.position.set(-0.042, forkTipOffset.y + 0.055, forkTipOffset.z + 0.042);
  frontSteer.add(frontCaliper);

  // Integrated Aero Spacers & Contact SL Horizontal Stem
  const spacer = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.022, 0.024, 14), carbonMatteMat);
  spacer.position.set(0, stemBase.y + 0.01, stemBase.z - 0.004);
  spacer.rotation.x = 0.29;
  frontSteer.add(spacer);

  frontSteer.add(
    createLoftedCarbonTube(
      new THREE.Vector3(0, stemBase.y + 0.018, stemBase.z - 0.004),
      stemTip,
      0.017,
      0.018,
      0.016,
      0.016,
      carbonMatteMat,
      12,
      4,
      2.6
    )
  );

  // Out-front slim GPS bike computer mount
  const gps = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.076), darkAlloyMat);
  gps.position.set(0, stemTip.y + 0.012, stemTip.z - 0.058);
  frontSteer.add(gps);

  // Continuous Compact Road Drop Handlebar (single smooth CatmullRom TubeGeometry per side!)
  const hw = TCR_GEO.BAR_HALF_WIDTH;
  for (const side of [-1, 1]) {
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, stemTip.y, stemTip.z),
      new THREE.Vector3(side * (hw * 0.62), stemTip.y, stemTip.z - 0.004),
      new THREE.Vector3(side * hw, stemTip.y - 0.002, stemTip.z - 0.016),
      new THREE.Vector3(side * hw, stemTip.y - 0.014, stemTip.z - 0.082), // forward reach to hoods
      new THREE.Vector3(side * hw, stemTip.y - 0.068, stemTip.z - 0.112), // curved drop front
      new THREE.Vector3(side * hw, stemTip.y - 0.122, stemTip.z - 0.075), // bottom drop curve
      new THREE.Vector3(side * hw, stemTip.y - 0.128, stemTip.z + 0.018), // rear drop tail
    ]);
    const barMesh = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 26, 0.0135, 10, false), barTapeMat);
    barMesh.castShadow = true;
    frontSteer.add(barMesh);

    // Ergonomic STI Dual-Control Shift/Brake Hood (tall sculpted horn + curved carbon brake lever!)
    const hoodGroup = new THREE.Group();
    hoodGroup.position.set(side * hw, stemTip.y - 0.008, stemTip.z - 0.095);
    hoodGroup.rotation.y = side * 0.06; // subtle pro inward cant

    const hoodBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.048, 6, 10), barTapeMat);
    hoodBase.rotation.x = Math.PI * 0.42;
    hoodBase.position.set(0, 0.01, -0.012);

    const hoodHorn = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.044, 6, 10), barTapeMat);
    hoodHorn.rotation.x = -0.35;
    hoodHorn.position.set(0, 0.044, -0.036);

    // Sleek curved carbon brake lever blade hanging cleanly in front of drop
    const leverCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.025, -0.042),
      new THREE.Vector3(side * 0.006, -0.035, -0.062),
      new THREE.Vector3(side * 0.010, -0.098, -0.048)
    );
    const lever = new THREE.Mesh(new THREE.TubeGeometry(leverCurve, 10, 0.0055, 6, false), darkAlloyMat);

    hoodGroup.add(hoodBase, hoodHorn, lever);
    frontSteer.add(hoodGroup);
  }

  // Front SLR 42mm Carbon Wheel
  const frontWheelRes = buildSlrCarbonWheel({
    tireMat,
    tanwallMat,
    carbonRimMat: carbonMatteMat,
    rimSidewallMat,
    spokeMat,
    hubMat,
    rotorMat,
    isRear: false,
  });
  const frontWheel = frontWheelRes.group;
  frontWheel.position.copy(forkTipOffset);
  frontSteer.add(frontWheel);

  const allTanwalls = [...frontWheelRes.tanwallMeshes, ...rearWheelRes.tanwallMeshes];

  return {
    frontSteer,
    frontWheel,
    rearWheel,
    crankGroup,
    brakeLightMat,
    setThemeColor(isAlt: boolean) {
      // Default (false): Metallic Slate Blue-Grey TCR Advanced Pro + All-Black CADEX + Bright SLR logos
      // Alt (true): Matte Stealth UD Carbon TCR Advanced + Classic Tanwall GAVIA tires + Dark SLR logos
      frameMat.color.setHex(isAlt ? TCR_COLORS.STEALTH_CARBON : TCR_COLORS.SLATE_BLUE);
      frameMat.metalness = isAlt ? 0.25 : 0.48;
      frameMat.roughness = isAlt ? 0.36 : 0.28;
      frameMat.clearcoat = isAlt ? 0.38 : 0.78;

      giantLogoMat.map = isAlt ? giantTexSilver : giantTexLight;
      giantLogoMat.needsUpdate = true;

      rimSidewallMat.map = isAlt ? slrTexStealth : slrTexBright;
      rimSidewallMat.needsUpdate = true;

      allTanwalls.forEach((m) => {
        m.visible = isAlt;
      });
    },
  };
}
