import * as THREE from 'three';
import {
  createAgedPlasterPbr,
  createArcadeFloorTexture,
  createCorrugatedMetalPbr,
  createRedBrickPbr,
  createRoofTilePbr,
  createShopfrontOpenTexture,
  createShutterDetailedTexture,
  createTerrazzoPbr,
  createVintageTilePbr,
} from './textures';
import {
  applyBoxTriplanarUVs,
  BuildingLot,
  mergeGeometries,
  ShophouseArchetype,
} from './types';

export const CANONICAL_LOT_WIDTH = 9.6;
export const CANONICAL_LOT_DEPTH = 8.4;

export interface ShophouseBuildResult {
  group: THREE.Group;
  setLightMode: (isDusk: boolean) => void;
}

interface ArchetypeGeometries {
  mainWall: THREE.BufferGeometry;
  trimStone: THREE.BufferGeometry;
  darkMetal: THREE.BufferGeometry;
  woodFrame: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  accentMetal: THREE.BufferGeometry;
  arcadeFloor: THREE.BufferGeometry;
  arcadeLight: THREE.BufferGeometry;
  clayRoof?: THREE.BufferGeometry;
}

/**
 * Helper: creates a BoxGeometry positioned by its min/max bounds in local building space.
 * Local space: x in [-W/2, +W/2], y=0 at sidewalk top, z=0 at front arcade line (extends toward -Z).
 */
function makeBox(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  uvScale = 0
): THREE.BufferGeometry {
  const w = Math.abs(x1 - x0);
  const h = Math.abs(y1 - y0);
  const d = Math.abs(z1 - z0);
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  return uvScale > 0 ? applyBoxTriplanarUVs(geo, uvScale, uvScale) : geo;
}

/**
 * Helper: creates a CylinderGeometry between two 3D points (for struts, pipes, cage bars).
 */
function makeTube(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  radius: number,
  radialSegments = 6
): THREE.BufferGeometry {
  const start = new THREE.Vector3(ax, ay, az);
  const end = new THREE.Vector3(bx, by, bz);
  const dir = end.clone().sub(start);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  geo.applyQuaternion(quat);
  geo.translate((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  return geo;
}

/**
 * Builds a facade floor band with genuinely recessed 3D window openings (no flat sticker windows!).
 * The main backing wall sits at z = -recessDepth, while outer masonry piers/spandrels sit at z = [-recessDepth, 0].
 */
function addRecessedWindowStory(
  opts: {
    width: number;
    depth: number;
    yFloor: number;
    storyH: number;
    recessDepth: number;
    windows: { cx: number; w: number; yRel0: number; yRel1: number }[];
    uvScale: number;
    addSunHood?: boolean;
    addIronGrille?: boolean;
    grilleRainCap?: boolean;
    archedLintel?: boolean;
  },
  buckets: {
    mainWall: THREE.BufferGeometry[];
    trimStone: THREE.BufferGeometry[];
    darkMetal: THREE.BufferGeometry[];
    woodFrame: THREE.BufferGeometry[];
    glass: THREE.BufferGeometry[];
    accentMetal: THREE.BufferGeometry[];
  }
): void {
  const { width, depth, yFloor, storyH, recessDepth, windows, uvScale } = opts;
  const hw = width * 0.5;
  const yTop = yFloor + storyH;

  // 1. Solid backing structural mass behind the front recess plane
  buckets.mainWall.push(makeBox(-hw, hw, yFloor, yTop, -depth, -recessDepth, uvScale));

  // Compute shared vertical window band bounds for clean horizontal spandrel/header strips
  let minWinY = yTop;
  let maxWinY = yFloor;
  for (const win of windows) {
    minWinY = Math.min(minWinY, yFloor + win.yRel0);
    maxWinY = Math.max(maxWinY, yFloor + win.yRel1);
  }

  // Lower spandrel wall & upper header wall flush to z = 0
  if (minWinY > yFloor + 0.02) {
    buckets.mainWall.push(makeBox(-hw, hw, yFloor, minWinY, -recessDepth, 0, uvScale));
  }
  if (maxWinY < yTop - 0.02) {
    buckets.mainWall.push(makeBox(-hw, hw, maxWinY, yTop, -recessDepth, 0, uvScale));
  }

  // Sort windows left-to-right to build solid vertical piers between openings
  const sorted = [...windows].sort((a, b) => a.cx - b.cx);
  let cursorX = -hw;
  for (const win of sorted) {
    const wx0 = win.cx - win.w * 0.5;
    const wx1 = win.cx + win.w * 0.5;
    const wy0 = yFloor + win.yRel0;
    const wy1 = yFloor + win.yRel1;

    if (wx0 > cursorX + 0.02) {
      buckets.mainWall.push(makeBox(cursorX, wx0, minWinY, maxWinY, -recessDepth, 0, uvScale));
    }
    // Fill any per-window vertical padding if window is shorter than shared band
    if (wy0 > minWinY + 0.01) {
      buckets.mainWall.push(makeBox(wx0, wx1, minWinY, wy0, -recessDepth, 0, uvScale));
    }
    if (wy1 < maxWinY - 0.01) {
      buckets.mainWall.push(makeBox(wx0, wx1, wy1, maxWinY, -recessDepth, 0, uvScale));
    }
    cursorX = wx1;

    // 2. Recessed glass pane + 3D mullions inside the masonry pocket
    const zGlass = -recessDepth + 0.02;
    const zFrame0 = -recessDepth + 0.01;
    const zFrame1 = -recessDepth + 0.09;
    buckets.glass.push(makeBox(wx0 + 0.05, wx1 - 0.05, wy0 + 0.05, wy1 - 0.05, zGlass - 0.01, zGlass + 0.01));

    // Outer wooden/aluminum window frame
    const ft = 0.075;
    buckets.woodFrame.push(
      makeBox(wx0, wx1, wy0, wy0 + ft, zFrame0, zFrame1),
      makeBox(wx0, wx1, wy1 - ft, wy1, zFrame0, zFrame1),
      makeBox(wx0, wx0 + ft, wy0 + ft, wy1 - ft, zFrame0, zFrame1),
      makeBox(wx1 - ft, wx1, wy0 + ft, wy1 - ft, zFrame0, zFrame1),
      // Central vertical mullion & upper transom bar
      makeBox(win.cx - 0.032, win.cx + 0.032, wy0 + ft, wy1 - ft, zFrame0, zFrame1),
      makeBox(wx0 + ft, wx1 - ft, wy1 - 0.44, wy1 - 0.38, zFrame0, zFrame1)
    );
    if (win.w > 1.75) {
      // Extra quarter mullions for wide Taiwanese sliding windows
      buckets.woodFrame.push(
        makeBox(win.cx - win.w * 0.25 - 0.02, win.cx - win.w * 0.25 + 0.02, wy0 + ft, wy1 - 0.44, zFrame0, zFrame1),
        makeBox(win.cx + win.w * 0.25 - 0.02, win.cx + win.w * 0.25 + 0.02, wy0 + ft, wy1 - 0.44, zFrame0, zFrame1)
      );
    }

    // 3. Projecting stone/concrete window sill & header lintel
    buckets.trimStone.push(
      makeBox(wx0 - 0.10, wx1 + 0.10, wy0 - 0.11, wy0 + 0.01, -recessDepth, 0.15)
    );
    if (opts.archedLintel) {
      // Stepped classical stone lintel + central keystone
      buckets.trimStone.push(
        makeBox(wx0 - 0.10, wx1 + 0.10, wy1, wy1 + 0.15, -0.02, 0.12),
        makeBox(win.cx - 0.14, win.cx + 0.14, wy1 - 0.02, wy1 + 0.24, -0.02, 0.17)
      );
    } else if (opts.addSunHood) {
      // Classic Taiwanese cantilevered concrete sun-hood (混凝土遮陽雨庇)
      buckets.trimStone.push(
        makeBox(wx0 - 0.16, wx1 + 0.16, wy1 + 0.02, wy1 + 0.15, -0.04, 0.38),
        // Subtle side concrete fin brackets
        makeBox(wx0 - 0.16, wx0 - 0.06, wy1 - 0.24, wy1 + 0.02, -0.02, 0.28),
        makeBox(wx1 + 0.06, wx1 + 0.16, wy1 - 0.24, wy1 + 0.02, -0.02, 0.28)
      );
    }

    // 4. Genuine 3D Protruding Taiwanese Iron Security Grille (外推立體花鐵窗)
    if (opts.addIronGrille) {
      const gx0 = wx0 - 0.06;
      const gx1 = wx1 + 0.06;
      const gy0 = wy0 - 0.04;
      const gy1 = wy1 + 0.02;
      const gDepth = 0.34;
      const bar = 0.022;

      // Outer rectangular cage perimeter (top/bottom front + side returns)
      buckets.darkMetal.push(
        makeBox(gx0, gx1, gy0, gy0 + 0.035, gDepth - 0.03, gDepth),
        makeBox(gx0, gx1, gy1 - 0.035, gy1, gDepth - 0.03, gDepth),
        makeBox(gx0, gx1, (gy0 + gy1) * 0.5 - 0.015, (gy0 + gy1) * 0.5 + 0.015, gDepth - 0.025, gDepth),
        // Left & right horizontal returns to wall
        makeBox(gx0, gx0 + 0.03, gy0, gy0 + 0.035, 0, gDepth),
        makeBox(gx1 - 0.03, gx1, gy0, gy0 + 0.035, 0, gDepth),
        makeBox(gx0, gx0 + 0.03, gy1 - 0.035, gy1, 0, gDepth),
        makeBox(gx1 - 0.03, gx1, gy1 - 0.035, gy1, 0, gDepth),
        // Bottom plant-pot rack slats (花盆置物底架)
        makeBox(gx0, gx1, gy0, gy0 + 0.025, 0.08, 0.13),
        makeBox(gx0, gx1, gy0, gy0 + 0.025, 0.20, 0.25)
      );

      // Vertical grille bars across the protruding front plane
      const count = Math.max(5, Math.round((gx1 - gx0) / 0.22));
      for (let i = 0; i <= count; i++) {
        const bx = gx0 + ((gx1 - gx0) * i) / count;
        buckets.darkMetal.push(makeBox(bx - bar * 0.5, bx + bar * 0.5, gy0, gy1, gDepth - bar, gDepth));
      }
      // Side return vertical bars
      buckets.darkMetal.push(
        makeBox(gx0, gx0 + bar, gy0, gy1, gDepth * 0.5 - bar * 0.5, gDepth * 0.5 + bar * 0.5),
        makeBox(gx1 - bar, gx1, gy0, gy1, gDepth * 0.5 - bar * 0.5, gDepth * 0.5 + bar * 0.5)
      );

      // Optional sloped miniature corrugated rain cap on top of iron cage (鐵窗小雨遮)
      if (opts.grilleRainCap) {
        const cap = new THREE.BoxGeometry(gx1 - gx0 + 0.14, 0.04, gDepth + 0.16);
        cap.rotateX(0.24);
        cap.translate(win.cx, gy1 + 0.06, (gDepth + 0.06) * 0.5);
        buckets.accentMetal.push(applyBoxTriplanarUVs(cap, 1.4, 1.4));
      }
    }
  }

  if (cursorX < hw - 0.02) {
    buckets.mainWall.push(makeBox(cursorX, hw, minWinY, maxWinY, -recessDepth, 0, uvScale));
  }
}

/**
 * Shared 1F Recessed Arcade Base (真正內縮騎樓: floor slab, foundation skirt, ceiling soffit,
 * cross beams, glowing ceiling light strip, and recessed rear structural block).
 */
function addArcadeCore(
  width: number,
  depth: number,
  arcadeDepth: number,
  h1: number,
  uvScale: number,
  buckets: {
    mainWall: THREE.BufferGeometry[];
    trimStone: THREE.BufferGeometry[];
    arcadeFloor: THREE.BufferGeometry[];
    arcadeLight: THREE.BufferGeometry[];
  }
): void {
  const hw = width * 0.5;

  // Embedded ground foundation skirt (prevents floating edges on gentle street grades)
  buckets.trimStone.push(makeBox(-hw, hw, -0.60, 0.01, -depth, 0.04));

  // Recessed 1F main building core behind the open arcade corridor
  buckets.mainWall.push(makeBox(-hw, hw, 0, h1, -depth, -arcadeDepth, uvScale));

  // Tiled arcade walkable floor slab
  buckets.arcadeFloor.push(
    applyBoxTriplanarUVs(makeBox(-hw, hw, -0.02, 0.04, -arcadeDepth, 0.02), 1.6, 1.6)
  );

  // Arcade overhead ceiling slab & structural cross-beams
  buckets.trimStone.push(
    makeBox(-hw, hw, h1 - 0.22, h1, -arcadeDepth, 0),
    makeBox(-hw + 0.04, -hw + 0.42, h1 - 0.46, h1 - 0.20, -arcadeDepth, -0.10),
    makeBox(-0.20, 0.20, h1 - 0.46, h1 - 0.20, -arcadeDepth, -0.10),
    makeBox(hw - 0.42, hw - 0.04, h1 - 0.46, h1 - 0.20, -arcadeDepth, -0.10)
  );

  // Recessed arcade ceiling fluorescent light tubes (glow warmly in sunset/dusk mode!)
  buckets.arcadeLight.push(
    makeBox(-hw * 0.55, -hw * 0.22, h1 - 0.26, h1 - 0.21, -arcadeDepth * 0.56, -arcadeDepth * 0.44),
    makeBox(hw * 0.22, hw * 0.55, h1 - 0.26, h1 - 0.21, -arcadeDepth * 0.56, -arcadeDepth * 0.44)
  );
}

/**
 * Adds a sloped corrugated metal rain awning (鐵皮雨遮) with diagonal steel wall struts.
 */
function addSlopedAwning(
  width: number,
  yMount: number,
  protrusion: number,
  buckets: {
    darkMetal: THREE.BufferGeometry[];
    accentMetal: THREE.BufferGeometry[];
  }
): void {
  const awW = width - 0.36;
  const slopeAngle = 0.24;
  const panel = new THREE.BoxGeometry(awW, 0.06, protrusion);
  panel.rotateX(slopeAngle);
  panel.translate(0, yMount - Math.sin(slopeAngle) * protrusion * 0.5, protrusion * 0.5);
  buckets.accentMetal.push(applyBoxTriplanarUVs(panel, 1.6, 1.6));

  // Front drip lip & steel mounting fascia
  const frontY = yMount - Math.sin(slopeAngle) * protrusion;
  buckets.darkMetal.push(
    makeBox(-awW * 0.5, awW * 0.5, frontY - 0.07, frontY + 0.03, protrusion - 0.04, protrusion + 0.02),
    makeBox(-awW * 0.5, awW * 0.5, yMount - 0.06, yMount + 0.04, -0.02, 0.04)
  );

  // 4 diagonal steel support struts anchored down onto the arcade columns/header
  const xs = [-awW * 0.46, -awW * 0.16, awW * 0.16, awW * 0.46];
  for (const sx of xs) {
    buckets.darkMetal.push(
      makeTube(sx, yMount - 0.62, 0.02, sx, frontY + 0.02, protrusion * 0.78, 0.024, 5),
      makeTube(sx, yMount - 0.02, 0.02, sx, frontY + 0.02, protrusion * 0.94, 0.022, 5)
    );
  }
}

/**
 * Adds a vertical exterior PVC rainwater downpipe (排水管) with mounting brackets.
 */
function addDrainPipe(
  xPos: number,
  yBottom: number,
  yTop: number,
  zFace: number,
  buckets: { darkMetal: THREE.BufferGeometry[] }
): void {
  buckets.darkMetal.push(makeTube(xPos, yBottom, zFace + 0.07, xPos, yTop, zFace + 0.07, 0.048, 7));
  for (let y = yBottom + 1.2; y < yTop - 0.4; y += 1.9) {
    buckets.darkMetal.push(makeBox(xPos - 0.07, xPos + 0.07, y - 0.03, y + 0.03, zFace, zFace + 0.12));
  }
}

/**
 * PROTOTYPE 1: 紅磚拱廊牌樓厝 (Baroque Red-Brick Arcade Shophouse)
 * Iconic Daxi / Beipu / Sanxia red-brick twin-arch arcade, 3-bay recessed 2F timber windows,
 * fluted brick pilasters, curved baroque stepped gable pediment, and pitched clay-tile roof!
 */
function buildBaroqueBrickArchetype(): ArchetypeGeometries {
  const W = CANONICAL_LOT_WIDTH;
  const D = CANONICAL_LOT_DEPTH;
  const hw = W * 0.5;
  const arcadeDepth = 2.25;
  const h1 = 3.55;
  const h2 = 3.55;
  const yRoof = h1 + h2; // 7.10m
  const uv = 2.2;

  const mainWall: THREE.BufferGeometry[] = [];
  const trimStone: THREE.BufferGeometry[] = [];
  const darkMetal: THREE.BufferGeometry[] = [];
  const woodFrame: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const accentMetal: THREE.BufferGeometry[] = [];
  const arcadeFloor: THREE.BufferGeometry[] = [];
  const arcadeLight: THREE.BufferGeometry[] = [];
  const clayRoof: THREE.BufferGeometry[] = [];

  // 1F Recessed Arcade Base
  addArcadeCore(W, D, arcadeDepth, h1, uv, { mainWall, trimStone, arcadeFloor, arcadeLight });

  // 3 Substantial Red-Brick Arcade Piers + Stepped Washed-Stone Plinths & Capitals
  const pierXs = [-hw + 0.34, 0, hw - 0.34];
  const pierW = 0.62;
  const pierD = 0.58;
  for (const px of pierXs) {
    // Stepped stone plinth base (洗石子柱腳)
    trimStone.push(
      makeBox(px - pierW * 0.5 - 0.06, px + pierW * 0.5 + 0.06, 0.0, 0.58, -pierD - 0.05, 0.06),
      makeBox(px - pierW * 0.5 - 0.03, px + pierW * 0.5 + 0.03, 0.58, 0.72, -pierD - 0.03, 0.03)
    );
    // Main brick pier shaft
    mainWall.push(makeBox(px - pierW * 0.5, px + pierW * 0.5, 0.72, 2.38, -pierD, 0, uv));
    // Molded stone capital ring where arch springs
    trimStone.push(
      makeBox(px - pierW * 0.5 - 0.06, px + pierW * 0.5 + 0.06, 2.38, 2.54, -pierD - 0.04, 0.06)
    );
  }

  // Twin True 3D Extruded Brick Arches spanning between the 3 piers!
  const archSpanCenters = [-hw * 0.5 + 0.17, hw * 0.5 - 0.17];
  const clearSpan = hw - 0.34 - pierW; // ~3.84m between pier faces
  const archRadius = clearSpan * 0.5;
  const archSpringY = 2.46;
  const archTopY = h1;

  for (const acx of archSpanCenters) {
    const shape = new THREE.Shape();
    const halfW = clearSpan * 0.5 + 0.04;
    shape.moveTo(-halfW, archSpringY);
    // Semicircular/segmental arch curve (gentle flattened arch so headroom stays generous)
    const segs = 14;
    const archRise = 0.78;
    for (let s = 0; s <= segs; s++) {
      const a = Math.PI - (s / segs) * Math.PI;
      shape.lineTo(Math.cos(a) * archRadius, archSpringY + Math.sin(a) * archRise);
    }
    shape.lineTo(halfW, archSpringY);
    shape.lineTo(halfW, archTopY);
    shape.lineTo(-halfW, archTopY);
    shape.closePath();

    const spandrel = new THREE.ExtrudeGeometry(shape, { depth: pierD, bevelEnabled: false });
    spandrel.translate(acx, 0, -pierD);
    mainWall.push(applyBoxTriplanarUVs(spandrel, uv, uv));

    // Protruding Stone Keystone (拱心石) at crown of each arch!
    trimStone.push(
      makeBox(acx - 0.16, acx + 0.16, archSpringY + archRise - 0.06, archSpringY + archRise + 0.24, -pierD - 0.02, 0.12)
    );
  }

  // Continuous Stone Belt Course / Stringcourse between 1F & 2F (水平腰帶線板)
  trimStone.push(
    makeBox(-hw - 0.02, hw + 0.02, h1 - 0.16, h1 + 0.12, -0.06, 0.18),
    makeBox(-hw - 0.02, hw + 0.02, h1 + 0.12, h1 + 0.20, -0.04, 0.10)
  );

  // 2F Recessed 3-Bay Classical Windows
  addRecessedWindowStory(
    {
      width: W,
      depth: D,
      yFloor: h1,
      storyH: h2,
      recessDepth: 0.26,
      uvScale: uv,
      archedLintel: true,
      windows: [
        { cx: -2.85, w: 1.55, yRel0: 0.92, yRel1: 2.72 },
        { cx: 0.0, w: 1.72, yRel0: 0.92, yRel1: 2.82 },
        { cx: 2.85, w: 1.55, yRel0: 0.92, yRel1: 2.72 },
      ],
    },
    { mainWall, trimStone, darkMetal, woodFrame, glass, accentMetal }
  );

  // Fluted Vertical Brick Pilasters (壁柱) dividing the 2F bays
  for (const px of [-hw + 0.28, -1.48, 1.48, hw - 0.28]) {
    mainWall.push(makeBox(px - 0.22, px + 0.22, h1 + 0.20, yRoof - 0.15, -0.02, 0.12, uv));
    trimStone.push(
      makeBox(px - 0.26, px + 0.26, yRoof - 0.30, yRoof - 0.14, -0.02, 0.17)
    );
  }

  // Heavy Projecting Multi-Stepped Classical Roof Cornice (女兒牆線腳)
  trimStone.push(
    makeBox(-hw - 0.04, hw + 0.04, yRoof - 0.14, yRoof + 0.08, -0.10, 0.22),
    makeBox(-hw - 0.06, hw + 0.06, yRoof + 0.08, yRoof + 0.28, -0.14, 0.32)
  );

  // Baroque Curved-Shoulder Stepped Gable Parapet (巴洛克山牆牌樓!)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-hw, 0);
  gableShape.lineTo(-hw, 0.85);
  gableShape.lineTo(-2.55, 0.85);
  gableShape.quadraticCurveTo(-1.85, 0.95, -1.45, 1.85);
  gableShape.quadraticCurveTo(0, 2.75, 1.45, 1.85);
  gableShape.quadraticCurveTo(1.85, 0.95, 2.55, 0.85);
  gableShape.lineTo(hw, 0.85);
  gableShape.lineTo(hw, 0);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.42, bevelEnabled: false });
  gableGeo.translate(0, yRoof + 0.28, -0.34);
  mainWall.push(applyBoxTriplanarUVs(gableGeo, uv, uv));

  // Decorative Stone Coping Trim, Central Oval Plaque Cartouche & Corner Finial Balls
  trimStone.push(
    makeBox(-hw - 0.03, -2.50, yRoof + 1.12, yRoof + 1.26, -0.38, 0.16),
    makeBox(2.50, hw + 0.03, yRoof + 1.12, yRoof + 1.26, -0.38, 0.16),
    // Corner parapet finial piers
    makeBox(-hw + 0.02, -hw + 0.56, yRoof + 0.28, yRoof + 1.56, -0.38, 0.16),
    makeBox(hw - 0.56, hw - 0.02, yRoof + 0.28, yRoof + 1.56, -0.38, 0.16),
    // Central nameplate recessed stone frame (堂號/商號牌匾框)
    makeBox(-1.18, 1.18, yRoof + 0.72, yRoof + 1.52, 0.04, 0.18)
  );
  // Decorative stone finial spheres on left, right, and gable crown
  for (const [fx, fy] of [
    [-hw + 0.29, yRoof + 1.72],
    [hw - 0.29, yRoof + 1.72],
    [0, yRoof + 2.74],
  ]) {
    const ball = new THREE.SphereGeometry(0.20, 10, 8);
    ball.translate(fx, fy, -0.12);
    trimStone.push(ball);
  }

  // Real Pitched Clay-Tile Roof hidden neatly behind the Baroque parapet
  const roofSpan = (D - 0.8) * 0.5;
  const roofRise = 1.65;
  const slopeLen = Math.hypot(roofSpan, roofRise);
  const slopeAng = Math.atan2(roofRise, roofSpan);
  const frontRoof = new THREE.BoxGeometry(W - 0.12, 0.16, slopeLen);
  frontRoof.rotateX(slopeAng);
  frontRoof.translate(0, yRoof + roofRise * 0.5 + 0.1, -0.6 - roofSpan * 0.5);
  const backRoof = new THREE.BoxGeometry(W - 0.12, 0.16, slopeLen);
  backRoof.rotateX(-slopeAng);
  backRoof.translate(0, yRoof + roofRise * 0.5 + 0.1, -0.6 - roofSpan * 1.5);
  clayRoof.push(
    applyBoxTriplanarUVs(frontRoof, 2.2, 2.2),
    applyBoxTriplanarUVs(backRoof, 2.2, 2.2)
  );
  trimStone.push(makeBox(-hw, hw, yRoof + roofRise + 0.02, yRoof + roofRise + 0.24, -0.6 - roofSpan - 0.14, -0.6 - roofSpan + 0.14));

  // Decorative dark-iron central medallion relief inside gable plaque
  darkMetal.push(makeBox(-0.96, 0.96, yRoof + 0.86, yRoof + 1.38, 0.16, 0.21));
  addDrainPipe(hw - 0.16, 0.05, yRoof + 0.1, 0.0, { darkMetal });

  return {
    mainWall: mergeGeometries(mainWall),
    trimStone: mergeGeometries(trimStone),
    darkMetal: mergeGeometries(darkMetal),
    woodFrame: mergeGeometries(woodFrame),
    glass: mergeGeometries(glass),
    accentMetal: mergeGeometries(accentMetal),
    arcadeFloor: mergeGeometries(arcadeFloor),
    arcadeLight: mergeGeometries(arcadeLight),
    clayRoof: mergeGeometries(clayRoof),
  };
}

/**
 * PROTOTYPE 2: 洗石子懷舊老透天 (3F Washed-Terrazzo Townhouse)
 * 1F arcade + sloped corrugated iron awning with steel struts,
 * 2F deeply recessed windows with 3D protruding Taiwanese iron security cages (外推花鐵窗),
 * 3F cantilevered concrete balcony with retro iron railing,
 * plus rooftop concrete parapet & detailed 4-legged stainless steel water tower!
 */
function buildTerrazzoTownhouseArchetype(): ArchetypeGeometries {
  const W = CANONICAL_LOT_WIDTH;
  const D = CANONICAL_LOT_DEPTH;
  const hw = W * 0.5;
  const arcadeDepth = 2.20;
  const h1 = 3.45;
  const h2 = 3.25;
  const h3 = 3.15;
  const y2 = h1;
  const y3 = h1 + h2;
  const yRoof = h1 + h2 + h3; // 9.85m
  const uv = 2.6;

  const mainWall: THREE.BufferGeometry[] = [];
  const trimStone: THREE.BufferGeometry[] = [];
  const darkMetal: THREE.BufferGeometry[] = [];
  const woodFrame: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const accentMetal: THREE.BufferGeometry[] = [];
  const arcadeFloor: THREE.BufferGeometry[] = [];
  const arcadeLight: THREE.BufferGeometry[] = [];

  // 1F Recessed Arcade
  addArcadeCore(W, D, arcadeDepth, h1, uv, { mainWall, trimStone, arcadeFloor, arcadeLight });

  // 3 Square Terrazzo Arcade Columns with Dark Granite Kickplates
  for (const px of [-hw + 0.32, 0, hw - 0.32]) {
    trimStone.push(makeBox(px - 0.30, px + 0.30, 0.0, 0.52, -0.58, 0.03));
    mainWall.push(makeBox(px - 0.27, px + 0.27, 0.52, h1 - 0.42, -0.54, 0, uv));
  }
  // Arcade overhead fascia beam
  mainWall.push(makeBox(-hw, hw, h1 - 0.48, h1, -0.54, 0, uv));
  trimStone.push(makeBox(-hw, hw, h1 - 0.14, h1 + 0.06, -0.04, 0.14));

  // Iconic Sloped Corrugated Metal Awning with 4 Diagonal Steel Struts
  addSlopedAwning(W, h1 - 0.18, 1.38, { darkMetal, accentMetal });

  // 2F Recessed Twin Wide Windows + Concrete Sun-Hoods + 3D Protruding Iron Grilles (花鐵窗!)
  addRecessedWindowStory(
    {
      width: W,
      depth: D,
      yFloor: y2,
      storyH: h2,
      recessDepth: 0.24,
      uvScale: uv,
      addSunHood: true,
      addIronGrille: true,
      grilleRainCap: true,
      windows: [
        { cx: -2.35, w: 2.35, yRel0: 0.85, yRel1: 2.38 },
        { cx: 2.35, w: 2.35, yRel0: 0.85, yRel1: 2.38 },
      ],
    },
    { mainWall, trimStone, darkMetal, woodFrame, glass, accentMetal }
  );

  // Horizontal Concrete Slab Band between 2F & 3F
  trimStone.push(makeBox(-hw, hw, y3 - 0.12, y3 + 0.10, -0.06, 0.16));

  // 3F Recessed Balcony Doors + Cantilevered 3F Front Balcony
  addRecessedWindowStory(
    {
      width: W,
      depth: D,
      yFloor: y3,
      storyH: h3,
      recessDepth: 0.26,
      uvScale: uv,
      addSunHood: false,
      addIronGrille: false,
      windows: [
        { cx: -2.2, w: 2.1, yRel0: 0.12, yRel1: 2.30 },
        { cx: 2.2, w: 2.1, yRel0: 0.12, yRel1: 2.30 },
      ],
    },
    { mainWall, trimStone, darkMetal, woodFrame, glass, accentMetal }
  );

  // Cantilevered 3F Balcony Floor Slab, Low Concrete Curb, Retro Vertical Iron Railing & Roof Overhang
  const balcDepth = 0.88;
  const balcW = W - 0.56;
  trimStone.push(
    // Balcony floor slab + low toe curb
    makeBox(-balcW * 0.5, balcW * 0.5, y3 - 0.14, y3 + 0.08, -0.04, balcDepth),
    makeBox(-balcW * 0.5, balcW * 0.5, y3 + 0.08, y3 + 0.24, balcDepth - 0.12, balcDepth),
    // Side concrete privacy wing walls
    makeBox(-balcW * 0.5, -balcW * 0.5 + 0.14, y3 + 0.08, y3 + 1.05, 0, balcDepth),
    makeBox(balcW * 0.5 - 0.14, balcW * 0.5, y3 + 0.08, y3 + 1.05, 0, balcDepth),
    // Projecting 3F roof eave canopy shading the balcony
    makeBox(-hw, hw, yRoof - 0.18, yRoof + 0.04, -0.10, balcDepth + 0.16)
  );
  // Retro Taiwanese vertical metal balusters + top/mid rails
  const railY0 = y3 + 0.24;
  const railY1 = y3 + 1.06;
  darkMetal.push(
    makeBox(-balcW * 0.5 + 0.14, balcW * 0.5 - 0.14, railY1 - 0.04, railY1, balcDepth - 0.08, balcDepth - 0.02),
    makeBox(-balcW * 0.5 + 0.14, balcW * 0.5 - 0.14, railY1 - 0.22, railY1 - 0.19, balcDepth - 0.07, balcDepth - 0.03)
  );
  const balCount = 26;
  for (let i = 1; i < balCount; i++) {
    const bx = -balcW * 0.5 + 0.16 + ((balcW - 0.32) * i) / balCount;
    darkMetal.push(makeBox(bx - 0.015, bx + 0.015, railY0, railY1 - 0.03, balcDepth - 0.065, balcDepth - 0.035));
  }

  // Roof Perimeter Concrete Parapet Wall + Coping Cap
  const paraH = 0.88;
  mainWall.push(
    makeBox(-hw, hw, yRoof, yRoof + paraH, -0.34, 0, uv),
    makeBox(-hw, -hw + 0.30, yRoof, yRoof + paraH, -D, -0.34, uv),
    makeBox(hw - 0.30, hw, yRoof, yRoof + paraH, -D, -0.34, uv),
    makeBox(-hw, hw, yRoof, yRoof + paraH, -D, -D + 0.30, uv)
  );
  trimStone.push(
    makeBox(-hw - 0.03, hw + 0.03, yRoof + paraH, yRoof + paraH + 0.10, -0.38, 0.05)
  );

  // Detailed Rooftop Stainless Steel Water Tower on a 4-Legged Steel Frame (水塔含腳架與圓頂!)
  const wtX = 1.65;
  const wtZ = -3.4;
  const wtBaseY = yRoof;
  const standH = 1.05;
  const legSpread = 0.56;
  for (const [lx, lz] of [
    [-legSpread, -legSpread],
    [legSpread, -legSpread],
    [-legSpread, legSpread],
    [legSpread, legSpread],
  ]) {
    darkMetal.push(makeTube(wtX + lx, wtBaseY, wtZ + lz, wtX + lx * 0.82, wtBaseY + standH, wtZ + lz * 0.82, 0.036, 5));
  }
  // Cross-bracing ring on water tower stand
  darkMetal.push(
    makeBox(wtX - legSpread, wtX + legSpread, wtBaseY + 0.45, wtBaseY + 0.50, wtZ - legSpread, wtZ - legSpread + 0.04),
    makeBox(wtX - legSpread, wtX + legSpread, wtBaseY + 0.45, wtBaseY + 0.50, wtZ + legSpread - 0.04, wtZ + legSpread),
    makeBox(wtX - legSpread, wtX - legSpread + 0.04, wtBaseY + 0.45, wtBaseY + 0.50, wtZ - legSpread, wtZ + legSpread),
    makeBox(wtX + legSpread - 0.04, wtX + legSpread, wtBaseY + 0.45, wtBaseY + 0.50, wtZ - legSpread, wtZ + legSpread)
  );
  // Stainless cylindrical water tank + conical lid + top vent cap
  const tankBody = new THREE.CylinderGeometry(0.68, 0.68, 1.55, 14);
  tankBody.translate(wtX, wtBaseY + standH + 0.78, wtZ);
  const tankCone = new THREE.ConeGeometry(0.71, 0.34, 14);
  tankCone.translate(wtX, wtBaseY + standH + 1.55 + 0.17, wtZ);
  const tankCap = new THREE.CylinderGeometry(0.16, 0.18, 0.14, 10);
  tankCap.translate(wtX, wtBaseY + standH + 1.92, wtZ);
  accentMetal.push(tankBody, tankCone, tankCap);

  // Exterior Vertical Drainpipe
  addDrainPipe(-hw + 0.16, 0.05, yRoof + 0.05, 0.0, { darkMetal });

  return {
    mainWall: mergeGeometries(mainWall),
    trimStone: mergeGeometries(trimStone),
    darkMetal: mergeGeometries(darkMetal),
    woodFrame: mergeGeometries(woodFrame),
    glass: mergeGeometries(glass),
    accentMetal: mergeGeometries(accentMetal),
    arcadeFloor: mergeGeometries(arcadeFloor),
    arcadeLight: mergeGeometries(arcadeLight),
  };
}

/**
 * PROTOTYPE 3: 復古二丁掛磁磚騎樓屋 (3F Vintage Glazed Tile Arcade Shophouse)
 * Pale mint-blue ceramic tile facade, 1F tiled arcade piers,
 * 2F full-width cantilevered tiled balcony with metal top rail & sliding doors,
 * 3F recessed windows with 3D protruding iron grilles, plus rooftop concrete stairhead house!
 */
function buildVintageTileArcadeArchetype(): ArchetypeGeometries {
  const W = CANONICAL_LOT_WIDTH;
  const D = CANONICAL_LOT_DEPTH;
  const hw = W * 0.5;
  const arcadeDepth = 2.20;
  const h1 = 3.50;
  const h2 = 3.25;
  const h3 = 3.15;
  const y2 = h1;
  const y3 = h1 + h2;
  const yRoof = h1 + h2 + h3; // 9.90m
  const uv = 2.2;

  const mainWall: THREE.BufferGeometry[] = [];
  const trimStone: THREE.BufferGeometry[] = [];
  const darkMetal: THREE.BufferGeometry[] = [];
  const woodFrame: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const accentMetal: THREE.BufferGeometry[] = [];
  const arcadeFloor: THREE.BufferGeometry[] = [];
  const arcadeLight: THREE.BufferGeometry[] = [];

  // 1F Recessed Arcade
  addArcadeCore(W, D, arcadeDepth, h1, uv, { mainWall, trimStone, arcadeFloor, arcadeLight });

  // 3 Ceramic-Tiled Front Arcade Piers with Cream Stone Kickplates
  for (const px of [-hw + 0.34, 0, hw - 0.34]) {
    trimStone.push(makeBox(px - 0.31, px + 0.31, 0.0, 0.45, -0.58, 0.03));
    mainWall.push(makeBox(px - 0.28, px + 0.28, 0.45, h1 - 0.48, -0.54, 0, uv));
  }
  // Horizontal fascia beam above arcade (ready for horizontal shop signs in Round 2!)
  mainWall.push(makeBox(-hw, hw, h1 - 0.52, h1, -0.54, 0, uv));
  trimStone.push(makeBox(-hw, hw, h1 - 0.56, h1 - 0.44, -0.02, 0.10));

  // 2F Recessed Sliding Balcony Doors + Full-Width Projecting Tiled Balcony
  addRecessedWindowStory(
    {
      width: W,
      depth: D,
      yFloor: y2,
      storyH: h2,
      recessDepth: 0.24,
      uvScale: uv,
      windows: [
        { cx: -2.25, w: 2.55, yRel0: 0.14, yRel1: 2.38 },
        { cx: 2.25, w: 2.55, yRel0: 0.14, yRel1: 2.38 },
      ],
    },
    { mainWall, trimStone, darkMetal, woodFrame, glass, accentMetal }
  );

  const bDepth = 0.94;
  // Projecting 2F balcony slab + tiled waist parapet + cream stone cap + bronze rail
  trimStone.push(makeBox(-hw, hw, y2 - 0.14, y2 + 0.10, -0.04, bDepth + 0.04));
  mainWall.push(
    makeBox(-hw + 0.06, hw - 0.06, y2 + 0.10, y2 + 0.92, bDepth - 0.16, bDepth, uv),
    makeBox(-hw + 0.06, -hw + 0.22, y2 + 0.10, y2 + 0.92, 0, bDepth - 0.16, uv),
    makeBox(hw - 0.22, hw - 0.06, y2 + 0.10, y2 + 0.92, 0, bDepth - 0.16, uv)
  );
  // Contrasting cream stone horizontal relief stripes & coping cap on the 2F balcony wall
  trimStone.push(
    makeBox(-hw + 0.04, hw - 0.04, y2 + 0.92, y2 + 1.02, bDepth - 0.19, bDepth + 0.05),
    makeBox(-hw + 0.04, hw - 0.04, y2 + 0.46, y2 + 0.56, bDepth - 0.02, bDepth + 0.04)
  );
  // Top bronze metal handrail raised 16cm above the parapet cap
  darkMetal.push(
    makeBox(-hw + 0.12, hw - 0.12, y2 + 1.16, y2 + 1.20, bDepth - 0.10, bDepth - 0.04)
  );
  for (let i = 0; i <= 6; i++) {
    const px = -hw + 0.24 + ((W - 0.48) * i) / 6;
    darkMetal.push(makeBox(px - 0.02, px + 0.02, y2 + 1.02, y2 + 1.18, bDepth - 0.09, bDepth - 0.05));
  }

  // Projecting horizontal cream architectural cornice band between 2F and 3F
  trimStone.push(makeBox(-hw, hw, y3 - 0.16, y3 + 0.10, -0.04, bDepth + 0.10));

  // 3F Recessed Windows + Concrete Sun-Visor + 3D Protruding Iron Window Cages (花鐵窗)
  addRecessedWindowStory(
    {
      width: W,
      depth: D,
      yFloor: y3,
      storyH: h3,
      recessDepth: 0.24,
      uvScale: uv,
      addSunHood: true,
      addIronGrille: true,
      grilleRainCap: false,
      windows: [
        { cx: -2.35, w: 2.25, yRel0: 0.85, yRel1: 2.34 },
        { cx: 2.35, w: 2.25, yRel0: 0.85, yRel1: 2.34 },
      ],
    },
    { mainWall, trimStone, darkMetal, woodFrame, glass, accentMetal }
  );

  // Decorative vertical tiled corner pilasters on 3F
  for (const px of [-hw + 0.22, 0, hw - 0.22]) {
    trimStone.push(makeBox(px - 0.18, px + 0.18, y3 + 0.10, yRoof - 0.10, -0.02, 0.10));
  }

  // Roof Parapet + Rooftop Concrete Stairhead Penthouse (台式屋頂樓梯間水箱屋)
  const paraH = 0.95;
  mainWall.push(
    makeBox(-hw, hw, yRoof, yRoof + paraH, -0.34, 0, uv),
    makeBox(-hw, -hw + 0.30, yRoof, yRoof + paraH, -D, -0.34, uv),
    makeBox(hw - 0.30, hw, yRoof, yRoof + paraH, -D, -0.34, uv)
  );
  trimStone.push(
    makeBox(-hw - 0.04, hw + 0.04, yRoof - 0.14, yRoof + 0.06, -0.06, 0.24),
    makeBox(-hw - 0.02, hw + 0.02, yRoof + paraH, yRoof + paraH + 0.10, -0.38, 0.06)
  );

  // Rooftop stairhouse structure (slightly set back from front parapet)
  const shY0 = yRoof;
  const shY1 = yRoof + 2.45;
  mainWall.push(makeBox(-2.2, 2.2, shY0, shY1, -D + 0.8, -3.2, uv));
  trimStone.push(makeBox(-2.45, 2.45, shY1, shY1 + 0.18, -D + 0.55, -2.95));
  // Small metal access door on stairhouse
  darkMetal.push(makeBox(-0.45, 0.45, shY0 + 0.05, shY0 + 1.95, -3.22, -3.14));

  // Side-wall louver stairwell windows (so alley corners look inhabited and realistic!)
  for (const sideSign of [-1, 1]) {
    const sx = sideSign * (hw + 0.01);
    for (const wy of [y2 + 1.3, y3 + 1.3]) {
      woodFrame.push(makeBox(sx - 0.04, sx + 0.04, wy, wy + 1.15, -5.2, -4.1));
      glass.push(makeBox(sx - 0.05, sx + 0.05, wy + 0.08, wy + 1.07, -5.12, -4.18));
    }
  }

  addDrainPipe(hw - 0.16, 0.05, yRoof + 0.05, 0.0, { darkMetal });

  return {
    mainWall: mergeGeometries(mainWall),
    trimStone: mergeGeometries(trimStone),
    darkMetal: mergeGeometries(darkMetal),
    woodFrame: mergeGeometries(woodFrame),
    glass: mergeGeometries(glass),
    accentMetal: mergeGeometries(accentMetal),
    arcadeFloor: mergeGeometries(arcadeFloor),
    arcadeLight: mergeGeometries(arcadeLight),
  };
}

/**
 * PROTOTYPE 4: 老水泥粉光二樓＋台式波浪鐵皮頂樓加蓋 (Aged Plaster 2F + 3F Corrugated Iron Rooftop Shed)
 * Classic rural-town Taiwanese shophouse: aged cream plaster 1F/2F with recessed arcade,
 * sloped corrugated awning, wall-mounted utility meter box, 2F protruding iron cages,
 * and an unmistakable pitched-roof 3F Taiwanese corrugated metal extension (頂樓加蓋)!
 */
function buildPlasterIronshedArchetype(): ArchetypeGeometries {
  const W = CANONICAL_LOT_WIDTH;
  const D = CANONICAL_LOT_DEPTH;
  const hw = W * 0.5;
  const arcadeDepth = 2.15;
  const h1 = 3.40;
  const h2 = 3.30;
  const y2 = h1;
  const yRoof = h1 + h2; // 6.70m
  const uv = 2.8;

  const mainWall: THREE.BufferGeometry[] = [];
  const trimStone: THREE.BufferGeometry[] = [];
  const darkMetal: THREE.BufferGeometry[] = [];
  const woodFrame: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const accentMetal: THREE.BufferGeometry[] = [];
  const arcadeFloor: THREE.BufferGeometry[] = [];
  const arcadeLight: THREE.BufferGeometry[] = [];

  // 1F Recessed Arcade
  addArcadeCore(W, D, arcadeDepth, h1, uv, { mainWall, trimStone, arcadeFloor, arcadeLight });

  // 3 Weathered Plaster Arcade Columns with Concrete Plinths
  for (const px of [-hw + 0.32, 0, hw - 0.32]) {
    trimStone.push(makeBox(px - 0.30, px + 0.30, 0.0, 0.48, -0.56, 0.03));
    mainWall.push(makeBox(px - 0.26, px + 0.26, 0.48, h1 - 0.44, -0.52, 0, uv));
  }
  mainWall.push(makeBox(-hw, hw, h1 - 0.46, h1, -0.52, 0, uv));

  // Wall-mounted metallic electrical meter box on left arcade column (台式電表箱)
  darkMetal.push(
    makeBox(-hw + 0.14, -hw + 0.50, 1.48, 2.04, 0.0, 0.16),
    makeTube(-hw + 0.32, 2.04, 0.08, -hw + 0.32, h1 - 0.25, 0.08, 0.022, 5)
  );

  // Sloped Corrugated Iron Rain Awning with Diagonal Steel Struts
  addSlopedAwning(W, h1 - 0.16, 1.45, { darkMetal, accentMetal });

  // Horizontal weathered concrete belt molding
  trimStone.push(makeBox(-hw, hw, y2 - 0.10, y2 + 0.08, -0.04, 0.12));

  // 2F Recessed Twin Windows + Protruding 3D Iron Cages with Miniature Rain Canopies
  addRecessedWindowStory(
    {
      width: W,
      depth: D,
      yFloor: y2,
      storyH: h2,
      recessDepth: 0.24,
      uvScale: uv,
      addSunHood: false,
      addIronGrille: true,
      grilleRainCap: true,
      windows: [
        { cx: -2.25, w: 2.15, yRel0: 0.86, yRel1: 2.38 },
        { cx: 2.25, w: 2.15, yRel0: 0.86, yRel1: 2.38 },
      ],
    },
    { mainWall, trimStone, darkMetal, woodFrame, glass, accentMetal }
  );

  // 2F Roof Concrete Slab Cornice + Low Concrete Curb Parapet
  trimStone.push(
    makeBox(-hw - 0.03, hw + 0.03, yRoof - 0.14, yRoof + 0.08, -0.08, 0.20),
    makeBox(-hw, hw, yRoof + 0.08, yRoof + 0.46, -0.26, 0.0)
  );

  // 3F Iconic Taiwanese Corrugated Metal Rooftop Extension (台式波浪鐵皮頂樓加蓋!)
  const shedW = W - 0.64;
  const shedHW = shedW * 0.5;
  const shedZFront = -0.36;
  const shedZBack = -D + 0.55;
  const shedH = 2.65;
  const yShedTop = yRoof + shedH;

  // Corrugated steel exterior shed walls (accentMetal receives corrugated PBR + per-lot sage/slate/maroon tint!)
  accentMetal.push(
    makeBox(-shedHW, shedHW, yRoof + 0.06, yShedTop, shedZBack, shedZFront, 2.0)
  );

  // Twin aluminum sliding windows + rain hoods set on the front corrugated shed wall
  for (const wx of [-2.05, 2.05]) {
    const ww = 1.68;
    const wy0 = yRoof + 1.05;
    const wy1 = yRoof + 2.18;
    woodFrame.push(
      makeBox(wx - ww * 0.5, wx + ww * 0.5, wy0, wy1, shedZFront - 0.02, shedZFront + 0.07)
    );
    glass.push(
      makeBox(wx - ww * 0.5 + 0.08, wx + ww * 0.5 - 0.08, wy0 + 0.08, wy1 - 0.08, shedZFront + 0.05, shedZFront + 0.08)
    );
    darkMetal.push(
      makeBox(wx - 0.025, wx + 0.025, wy0 + 0.06, wy1 - 0.06, shedZFront + 0.06, shedZFront + 0.10),
      // Miniature metal window rain hood
      makeBox(wx - ww * 0.5 - 0.08, wx + ww * 0.5 + 0.08, wy1 + 0.02, wy1 + 0.07, shedZFront, shedZFront + 0.28)
    );
  }

  // True Pitched Overhanging Corrugated Iron Shed Roof with Steel Purlins & Front Gutter!
  const shedDepth = shedZFront - shedZBack;
  const roofHalfSpan = shedDepth * 0.5 + 0.65;
  const roofRise = 1.05;
  const slopeLen = Math.hypot(roofHalfSpan, roofRise);
  const slopeAng = Math.atan2(roofRise, roofHalfSpan);
  const shedMidZ = (shedZFront + shedZBack) * 0.5;

  const frontSlope = new THREE.BoxGeometry(shedW + 0.72, 0.09, slopeLen);
  frontSlope.rotateX(slopeAng);
  frontSlope.translate(0, yShedTop + roofRise * 0.5 - 0.08, shedMidZ + roofHalfSpan * 0.5);

  const backSlope = new THREE.BoxGeometry(shedW + 0.72, 0.09, slopeLen);
  backSlope.rotateX(-slopeAng);
  backSlope.translate(0, yShedTop + roofRise * 0.5 - 0.08, shedMidZ - roofHalfSpan * 0.5);

  accentMetal.push(
    applyBoxTriplanarUVs(frontSlope, 2.0, 2.0),
    applyBoxTriplanarUVs(backSlope, 2.0, 2.0)
  );

  // Steel ridge cap + exposed steel C-channel purlins under the front roof eave
  darkMetal.push(
    makeBox(-shedHW - 0.38, shedHW + 0.38, yShedTop + roofRise - 0.14, yShedTop + roofRise + 0.02, shedMidZ - 0.12, shedMidZ + 0.12),
    // Front roof eave gutter trim
    makeBox(-shedHW - 0.36, shedHW + 0.36, yShedTop - 0.24, yShedTop - 0.12, shedZFront + 0.54, shedZFront + 0.64)
  );
  for (const px of [-shedHW + 0.2, 0, shedHW - 0.2]) {
    darkMetal.push(
      makeTube(px, yShedTop - 0.52, shedZFront + 0.02, px, yShedTop - 0.16, shedZFront + 0.52, 0.028, 5)
    );
  }

  addDrainPipe(hw - 0.16, 0.05, yRoof + 0.05, 0.0, { darkMetal });

  return {
    mainWall: mergeGeometries(mainWall),
    trimStone: mergeGeometries(trimStone),
    darkMetal: mergeGeometries(darkMetal),
    woodFrame: mergeGeometries(woodFrame),
    glass: mergeGeometries(glass),
    accentMetal: mergeGeometries(accentMetal),
    arcadeFloor: mergeGeometries(arcadeFloor),
    arcadeLight: mergeGeometries(arcadeLight),
  };
}

/**
 * Builds all 3D sculpted Taiwanese shophouses from planned building lots using
 * batched InstancedMeshes per prototype & material layer (maintains 60 FPS!).
 */
export function buildShophouses(lots: BuildingLot[]): ShophouseBuildResult {
  const group = new THREE.Group();
  group.name = 'OldStreetShophouses';

  // High-resolution procedural PBR texture sets
  const redBrickPbr = createRedBrickPbr();
  const terrazzoPbr = createTerrazzoPbr();
  const vintageTilePbr = createVintageTilePbr();
  const plasterPbr = createAgedPlasterPbr();
  const corrugatedPbr = createCorrugatedMetalPbr();
  const clayRoofPbr = createRoofTilePbr();
  const arcadeFloorTex = createArcadeFloorTexture();
  const shopOpenTex = createShopfrontOpenTexture();
  const shutterTex = createShutterDetailedTexture();

  // Shared materials (with dynamic dusk glow support!)
  const trimStoneMat = new THREE.MeshStandardMaterial({
    map: terrazzoPbr.map,
    bumpMap: terrazzoPbr.bumpMap,
    bumpScale: 0.035,
    color: 0xd6d1c6,
    roughness: 0.88,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x353b40,
    roughness: 0.52,
    metalness: 0.62,
  });

  const woodFrameMat = new THREE.MeshStandardMaterial({
    color: 0x4b3222,
    roughness: 0.72,
    metalness: 0.12,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x263542,
    emissive: 0xffc472,
    emissiveIntensity: 0.05,
    roughness: 0.14,
    metalness: 0.62,
  });

  const accentMetalMat = new THREE.MeshStandardMaterial({
    map: corrugatedPbr.map,
    bumpMap: corrugatedPbr.bumpMap,
    bumpScale: 0.055,
    roughnessMap: corrugatedPbr.roughnessMap,
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.42,
  });

  const arcadeFloorMat = new THREE.MeshStandardMaterial({
    map: arcadeFloorTex,
    roughness: 0.88,
    metalness: 0.04,
  });

  const arcadeLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dc,
    emissive: 0xffd27d,
    emissiveIntensity: 0.25,
    roughness: 0.25,
  });

  const clayRoofMat = new THREE.MeshStandardMaterial({
    map: clayRoofPbr.map,
    bumpMap: clayRoofPbr.bumpMap,
    bumpScale: 0.06,
    roughnessMap: clayRoofPbr.roughnessMap,
    roughness: 0.85,
  });

  const shopOpenMat = new THREE.MeshStandardMaterial({
    map: shopOpenTex,
    emissive: 0xffd699,
    emissiveMap: shopOpenTex,
    emissiveIntensity: 0.12,
    roughness: 0.42,
  });

  const shutterMat = new THREE.MeshStandardMaterial({
    map: shutterTex,
    roughness: 0.62,
    metalness: 0.38,
  });

  const wallMaterials: Record<ShophouseArchetype, THREE.MeshStandardMaterial> = {
    baroque_brick: new THREE.MeshStandardMaterial({
      map: redBrickPbr.map,
      bumpMap: redBrickPbr.bumpMap,
      bumpScale: 0.065,
      roughnessMap: redBrickPbr.roughnessMap,
      color: 0xffffff,
      roughness: 0.9,
    }),
    terrazzo_townhouse: new THREE.MeshStandardMaterial({
      map: terrazzoPbr.map,
      bumpMap: terrazzoPbr.bumpMap,
      bumpScale: 0.045,
      roughnessMap: terrazzoPbr.roughnessMap,
      color: 0xffffff,
      roughness: 0.88,
    }),
    vintage_tile_arcade: new THREE.MeshStandardMaterial({
      map: vintageTilePbr.map,
      bumpMap: vintageTilePbr.bumpMap,
      bumpScale: 0.04,
      roughnessMap: vintageTilePbr.roughnessMap,
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.08,
    }),
    plaster_ironshed: new THREE.MeshStandardMaterial({
      map: plasterPbr.map,
      bumpMap: plasterPbr.bumpMap,
      bumpScale: 0.04,
      roughnessMap: plasterPbr.roughnessMap,
      color: 0xffffff,
      roughness: 0.92,
    }),
  };

  // Build the 4 canonical 3D prototype geometry sets once
  const prototypes: Record<ShophouseArchetype, ArchetypeGeometries> = {
    baroque_brick: buildBaroqueBrickArchetype(),
    terrazzo_townhouse: buildTerrazzoTownhouseArchetype(),
    vintage_tile_arcade: buildVintageTileArcadeArchetype(),
    plaster_ironshed: buildPlasterIronshedArchetype(),
  };

  // Partition lots by archetype
  const byType: Record<ShophouseArchetype, BuildingLot[]> = {
    baroque_brick: [],
    terrazzo_townhouse: [],
    vintage_tile_arcade: [],
    plaster_ironshed: [],
  };
  const openShopLots: BuildingLot[] = [];
  const shutterLots: BuildingLot[] = [];

  for (const lot of lots) {
    byType[lot.archetype].push(lot);
    if (lot.isShopOpen) {
      openShopLots.push(lot);
    } else {
      shutterLots.push(lot);
    }
  }

  const dummy = new THREE.Object3D();

  // Helper to instantiate a geometry bucket for an archetype's lots
  const addInstancedLayer = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    bucketLots: BuildingLot[],
    castShadow: boolean,
    receiveShadow: boolean,
    colorPicker?: (lot: BuildingLot) => THREE.Color
  ) => {
    if (bucketLots.length === 0 || !geo.attributes.position || geo.attributes.position.count === 0) {
      return;
    }
    const mesh = new THREE.InstancedMesh(geo, mat, bucketLots.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    for (let i = 0; i < bucketLots.length; i++) {
      const lot = bucketLots[i];
      dummy.position.copy(lot.wallPos);
      dummy.rotation.set(0, lot.faceYaw, 0);
      dummy.scale.set(lot.sx, lot.sy, lot.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (colorPicker) {
        mesh.setColorAt(i, colorPicker(lot));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  };

  const archetypes: ShophouseArchetype[] = [
    'baroque_brick',
    'terrazzo_townhouse',
    'vintage_tile_arcade',
    'plaster_ironshed',
  ];

  for (const arch of archetypes) {
    const archLots = byType[arch];
    if (archLots.length === 0) continue;
    const proto = prototypes[arch];

    addInstancedLayer(proto.mainWall, wallMaterials[arch], archLots, true, true, (l) => l.wallTint);
    addInstancedLayer(proto.trimStone, trimStoneMat, archLots, true, true);
    addInstancedLayer(proto.darkMetal, darkMetalMat, archLots, true, false);
    addInstancedLayer(proto.woodFrame, woodFrameMat, archLots, false, true);
    addInstancedLayer(proto.glass, glassMat, archLots, false, false);
    addInstancedLayer(
      proto.accentMetal,
      accentMetalMat,
      archLots,
      true,
      true,
      (l) => l.accentTint
    );
    addInstancedLayer(proto.arcadeFloor, arcadeFloorMat, archLots, false, true);
    addInstancedLayer(proto.arcadeLight, arcadeLightMat, archLots, false, false);
    if (proto.clayRoof) {
      addInstancedLayer(proto.clayRoof, clayRoofMat, archLots, true, true);
    }
  }

  // Recessed 1F Storefronts (Open Lit Shopfront vs. Rolled Metal Shutter sitting at z = -2.14m inside the arcade!)
  const storefrontGeo = new THREE.PlaneGeometry(CANONICAL_LOT_WIDTH - 1.1, 3.05);
  storefrontGeo.translate(0, 1.56, -2.12);

  if (openShopLots.length > 0) {
    addInstancedLayer(storefrontGeo, shopOpenMat, openShopLots, false, true);
  }
  if (shutterLots.length > 0) {
    addInstancedLayer(storefrontGeo.clone(), shutterMat, shutterLots, false, true);
  }

  function setLightMode(isDusk: boolean): void {
    arcadeLightMat.emissiveIntensity = isDusk ? 2.2 : 0.22;
    shopOpenMat.emissiveIntensity = isDusk ? 0.95 : 0.12;
    glassMat.emissiveIntensity = isDusk ? 0.42 : 0.04;
  }

  return { group, setLightMode };
}
