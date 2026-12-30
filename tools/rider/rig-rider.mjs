/**
 * Rigs the static `food-delivery-rider.glb` (standing courier, phone in the right hand) so the
 * game can seat it on the scooter. No dependencies; run from the project root:
 *
 *   node tools/rider/rig-rider.mjs
 *
 * - replaces the phone hand with a mirrored copy of the open left hand
 * - adds a skeleton with smoothed skin weights
 * - swaps the 2048 px textures for the 1024 px copies in tools/rider/textures
 * - writes public/models/delivery-rider.glb
 *
 * Model space: +Y up, facing +Z, so the rider's left is +X.
 */
import fs from 'node:fs';

const SOURCE = 'tools/rider/food-delivery-rider.glb';
const TEXTURES = 'tools/rider/textures';
const TARGET = 'public/models/delivery-rider.glb';

/** name: [parent, joint position]. Order defines the joint index. */
const JOINTS = {
  hips: [null, [0, -0.07, 0]],
  spine: ['hips', [0, 0.04, -0.01]],
  head: ['spine', [0, 0.66, 0.01]],
  upperArmL: ['spine', [0.178, 0.52, 0]],
  foreArmL: ['upperArmL', [0.275, 0.24, 0.005]],
  handL: ['foreArmL', [0.318, 0, 0.055]],
  upperArmR: ['spine', [-0.178, 0.52, 0]],
  foreArmR: ['upperArmR', [-0.29, 0.225, -0.005]],
  handR: ['foreArmR', [-0.31, 0.281, 0.288]],
  thighL: ['hips', [0.1, -0.07, 0.005]],
  shinL: ['thighL', [0.147, -0.48, 0.03]],
  footL: ['shinL', [0.165, -0.84, 0.0]],
  thighR: ['hips', [-0.1, -0.07, 0.005]],
  shinR: ['thighR', [-0.147, -0.48, 0.03]],
  footR: ['shinR', [-0.165, -0.84, 0.0]],
};
const NAMES = Object.keys(JOINTS);
const at = (name) => JOINTS[name][1];

const smooth = (a, b, t) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => a.map((v) => v / Math.hypot(...a));

// ---------------------------------------------------------------- read
const file = fs.readFileSync(SOURCE);
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
const bin = file.subarray(28 + jsonLength);

function readAccessor(index, width) {
  const accessor = gltf.accessors[index];
  const start = (gltf.bufferViews[accessor.bufferView].byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const isFloat = accessor.componentType === 5126;
  if (!isFloat && accessor.componentType !== 5125) throw new Error('Unsupported component type');
  return Array.from({ length: accessor.count }, (_, i) =>
    Array.from({ length: width }, (_, k) => {
      const offset = start + (i * width + k) * 4;
      return isFloat ? bin.readFloatLE(offset) : bin.readUInt32LE(offset);
    })
  );
}

const primitive = gltf.meshes[0].primitives[0];
const vertices = readAccessor(primitive.attributes.POSITION, 3);
const normals = readAccessor(primitive.attributes.NORMAL, 3);
const uvs = readAccessor(primitive.attributes.TEXCOORD_0, 2);
const flat = readAccessor(primitive.indices, 1).map(([i]) => i);
let triangles = Array.from({ length: flat.length / 3 }, (_, t) => flat.slice(t * 3, t * 3 + 3));

// ---------------------------------------------------------------- hands
const CUFF_Y = -0.012;
/** Below the fingertips; everything lower belongs to the legs. */
const HAND_BOTTOM_Y = -0.25;
const isLeftHand = ([x, y]) => x > 0.24 && y < CUFF_Y && y > HAND_BOTTOM_Y;

/** Cut plane just inside the right cuff; positive on the phone side. */
const CUFF_NORMAL = unit([0, 0.386, 1]);
const CUFF_POINT = [-0.31, 0.325, 0.256];
const beyondCuff = (p) => (p[0] < -0.2 && p[2] > 0.18 ? dot(sub(p, CUFF_POINT), CUFF_NORMAL) : -1);

const leftHand = triangles.filter((t) => t.every((i) => isLeftHand(vertices[i])));
triangles = triangles.filter((t) => t.some((i) => beyondCuff(vertices[i]) <= 0));
// Pull the remaining overhang back onto the plane for a clean cuff edge
for (const i of new Set(triangles.flat())) {
  const distance = beyondCuff(vertices[i]);
  if (distance > 0) vertices[i] = vertices[i].map((v, k) => v - CUFF_NORMAL[k] * distance);
}

const mirroredHand = new Set();
{
  const shift = [at('handR')[0] + at('handL')[0], at('handR')[1] - at('handL')[1], at('handR')[2] - at('handL')[2]];
  const remap = new Map();
  const copy = (i, lift = 0) => {
    const [x, y, z] = vertices[i];
    const centre = at('handL');
    // Lifted vertices also taper, so the wrist stub stays inside the sleeve
    const k = lift ? 0.8 : 1;
    vertices.push([-(centre[0] + (x - centre[0]) * k) + shift[0], y + lift + shift[1], centre[2] + (z - centre[2]) * k + shift[2]]);
    normals.push([-normals[i][0], normals[i][1], normals[i][2]]);
    uvs.push([...uvs[i]]);
    mirroredHand.add(vertices.length - 1);
    return vertices.length - 1;
  };
  const mapped = (i) => {
    if (!remap.has(i)) remap.set(i, copy(i));
    return remap.get(i);
  };
  const edges = new Set(leftHand.flatMap(([a, b, c]) => [`${a},${b}`, `${b},${c}`, `${c},${a}`]));
  for (const [a, b, c] of leftHand) triangles.push([mapped(a), mapped(c), mapped(b)]);
  // Extend the open wrist edge into the sleeve
  for (const edge of edges) {
    const [a, b] = edge.split(',').map(Number);
    if (edges.has(`${b},${a}`) || Math.max(vertices[a][1], vertices[b][1]) < CUFF_Y - 0.03) continue;
    const [la, lb] = [copy(a, 0.05), copy(b, 0.05)];
    triangles.push([mapped(a), mapped(b), lb], [mapped(a), lb, la]);
  }
}

// ---------------------------------------------------------------- weights
/** Gap between the torso and the hanging arms, as |x| by height. */
const ARM_GAP = [[-0.2, 0.25], [-0.1, 0.235], [0, 0.228], [0.1, 0.212], [0.2, 0.193], [0.35, 0.2], [0.43, 0.178], [0.6, 0.14]];
function armGap(y) {
  if (y <= ARM_GAP[0][0]) return ARM_GAP[0][1];
  for (let i = 1; i < ARM_GAP.length; i++) {
    const [y0, x0] = ARM_GAP[i - 1];
    const [y1, x1] = ARM_GAP[i];
    if (y <= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
  }
  return ARM_GAP.at(-1)[1];
}

/** The shoulders end and the rigid helmet starts here; nothing above follows the arms. */
const HELMET_Y = 0.68;

/** 0 before the joint, 1 after it, blended over the plane that halves the bend. */
function pastJoint(p, from, joint, to, blend) {
  const a = unit(sub(at(joint), at(from)));
  const b = to ? unit(sub(at(to), at(joint))) : a;
  const n = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  return smooth(-blend, blend, dot(sub(p, at(joint)), n));
}

function initialWeights(index) {
  const p = vertices[index];
  const [x, y, z] = p;
  const w = new Array(NAMES.length).fill(0);
  const add = (name, value) => (w[NAMES.indexOf(name)] += value);
  if (mirroredHand.has(index)) {
    add('handR', 1);
    return w;
  }
  if (y > HELMET_Y) {
    add('head', 1);
    return w;
  }
  const side = x >= 0 ? 'L' : 'R';
  const isBox = z < -0.1 && y > 0.05 && Math.abs(x) < 0.19;

  const spread = y > 0.36 ? 0.045 : 0.004;
  const gap = armGap(y);
  const isForearmInFront = side === 'R' && z > 0.1 && x < -0.2;
  const reach = isBox || (y < 0.13 && side === 'R') || y < HAND_BOTTOM_Y ? 0 : isForearmInFront ? 1 : smooth(gap - spread, gap + spread, Math.abs(x));
  const arm = reach * smooth(HELMET_Y, HELMET_Y - 0.05, y);
  if (arm > 0) {
    const fore = y > 0.42 ? 0 : pastJoint(p, `upperArm${side}`, `foreArm${side}`, `hand${side}`, 0.05);
    const hand = side === 'L' ? fore * smooth(0.012, -0.018, y) : 0;
    add(`upperArm${side}`, arm * (1 - fore));
    add(`foreArm${side}`, arm * (fore - hand));
    add(`hand${side}`, arm * hand);
  }
  const body = 1 - arm;
  if (isBox) {
    add('spine', 1);
  } else if (y > 0.58) {
    const head = smooth(0.615, 0.69, y) * smooth(0.15, 0.12, Math.abs(x));
    add('head', body * head);
    add('spine', body * (1 - head));
  } else if (y > -0.02) {
    const spine = smooth(-0.02, 0.13, y);
    add('spine', body * spine);
    add('hips', body * (1 - spine));
  } else {
    const thigh = smooth(-0.02, -0.13, y);
    const shin = smooth(-0.42, -0.54, y);
    const foot = smooth(-0.815, -0.865, y);
    add('hips', body * (1 - thigh));
    add(`thigh${side}`, body * thigh * (1 - shin));
    add(`shin${side}`, body * shin * (1 - foot));
    add(`foot${side}`, body * foot);
  }
  return w;
}

// Relax the weights over the surface; UV seams are welded so both copies move together
const SMOOTHING_PASSES = 6;
const used = [...new Set(triangles.flat())];
const weldOf = new Map();
const groups = new Map();
for (const i of used) {
  const key = vertices[i].map((v) => Math.round(v * 1e5)).join() + (mirroredHand.has(i) ? 'm' : '');
  if (!groups.has(key)) groups.set(key, groups.size);
  weldOf.set(i, groups.get(key));
}
let weights = new Array(groups.size);
for (const i of used) weights[weldOf.get(i)] ??= initialWeights(i);
const isHelmet = [];
for (const i of used) isHelmet[weldOf.get(i)] = vertices[i][1] > HELMET_Y;
const neighbours = weights.map(() => new Set());
for (const t of triangles) {
  const [a, b, c] = t.map((i) => weldOf.get(i));
  neighbours[a].add(b).add(c);
  neighbours[b].add(a).add(c);
  neighbours[c].add(a).add(b);
}
for (let pass = 0; pass < SMOOTHING_PASSES; pass++) {
  weights = weights.map((own, i) => {
    if (isHelmet[i]) return own;
    const ring = [...neighbours[i]];
    return own.map((v, k) => 0.5 * v + (0.5 * ring.reduce((sum, n) => sum + weights[n][k], 0)) / ring.length);
  });
}

// ---------------------------------------------------------------- write
const order = new Map(used.map((i, k) => [i, k]));
const jointData = [];
const weightData = [];
for (const i of used) {
  const top = weights[weldOf.get(i)]
    .map((w, k) => [w, k])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 4);
  const total = top.reduce((sum, [w]) => sum + w, 0);
  jointData.push(...top.map(([w, k]) => (w > 0 ? k : 0)));
  weightData.push(...top.map(([w]) => w / total));
}

const chunks = [];
const bufferViews = [];
const accessors = [];
let length = 0;
function addView(data, target) {
  const buffer = Buffer.from(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength);
  const padding = (4 - (buffer.length % 4)) % 4;
  bufferViews.push({ buffer: 0, byteOffset: length, byteLength: buffer.length, ...(target && { target }) });
  chunks.push(buffer, Buffer.alloc(padding));
  length += buffer.length + padding;
  return bufferViews.length - 1;
}
function addAccessor(data, componentType, type, count, target, extra = {}) {
  accessors.push({ bufferView: addView(data, target), componentType, count, type, ...extra });
  return accessors.length - 1;
}

const usedPositions = used.map((i) => vertices[i].map(Math.fround));
const bounds = (pick) => [0, 1, 2].map((k) => pick(usedPositions.map((p) => p[k])));
const extent = {
  min: bounds((v) => v.reduce((a, b) => Math.min(a, b))),
  max: bounds((v) => v.reduce((a, b) => Math.max(a, b))),
};
const count = used.length;
const attributes = {
  POSITION: addAccessor(new Float32Array(usedPositions.flat()), 5126, 'VEC3', count, 34962, extent),
  NORMAL: addAccessor(new Float32Array(used.flatMap((i) => normals[i])), 5126, 'VEC3', count, 34962),
  TEXCOORD_0: addAccessor(new Float32Array(used.flatMap((i) => uvs[i])), 5126, 'VEC2', count, 34962),
  JOINTS_0: addAccessor(new Uint8Array(jointData), 5121, 'VEC4', count, 34962),
  WEIGHTS_0: addAccessor(new Float32Array(weightData), 5126, 'VEC4', count, 34962),
};
const indexData = triangles.flat().map((i) => order.get(i));
const indices = addAccessor(new Uint16Array(indexData), 5123, 'SCALAR', indexData.length, 34963);
if (count > 65535) throw new Error('Too many vertices for 16-bit indices');
const inverseBind = NAMES.flatMap((name) => {
  const [x, y, z] = at(name);
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1];
});
const inverseBindMatrices = addAccessor(new Float32Array(inverseBind), 5126, 'MAT4', NAMES.length);
const images = gltf.images.map((image) => {
  return { ...image, bufferView: addView(fs.readFileSync(`${TEXTURES}/${image.name}.jpg`)) };
});

const FIRST_JOINT = 1;
const nodes = [
  { name: 'rider', mesh: 0, skin: 0 },
  ...NAMES.map((name) => {
    const [parent, position] = JOINTS[name];
    const children = NAMES.flatMap((child, k) => (JOINTS[child][0] === name ? [k + FIRST_JOINT] : []));
    return { name, translation: parent ? sub(position, at(parent)) : position, ...(children.length && { children }) };
  }),
];
const output = {
  asset: { version: '2.0', generator: 'rig-rider.mjs' },
  scene: 0,
  scenes: [{ nodes: [0, FIRST_JOINT] }],
  nodes,
  skins: [{ inverseBindMatrices, skeleton: FIRST_JOINT, joints: NAMES.map((_, k) => k + FIRST_JOINT) }],
  meshes: [{ name: 'rider', primitives: [{ attributes, indices, material: 0 }] }],
  materials: gltf.materials,
  textures: gltf.textures,
  ...(gltf.samplers && { samplers: gltf.samplers }),
  images,
  accessors,
  bufferViews,
  buffers: [{ byteLength: length }],
};

const text = JSON.stringify(output);
const json = Buffer.from(text.padEnd(text.length + ((4 - (Buffer.byteLength(text) % 4)) % 4), ' '));
const header = Buffer.alloc(20);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + json.length + length, 8);
header.writeUInt32LE(json.length, 12);
header.writeUInt32LE(0x4e4f534a, 16);
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(length, 0);
binHeader.writeUInt32LE(0x004e4942, 4);
fs.mkdirSync('public/models', { recursive: true });
fs.writeFileSync(TARGET, Buffer.concat([header, json, binHeader, ...chunks]));
process.stdout.write(`${TARGET}: ${count} vertices, ${triangles.length} triangles, ${NAMES.length} joints\n`);
