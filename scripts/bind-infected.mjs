// Convert the full-body AAB FBX to the existing infected animation skeleton.
import fs from 'node:fs';
import path from 'node:path';
import * as T from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const source = name => fs.readFileSync(path.join(process.argv[2], name));
const file = source('ZombieMale_AAB.fbx');
// The FBX references authoring paths. Read only the selected package textures below.
globalThis.window = { innerWidth: 1, innerHeight: 1 };
T.TextureLoader.prototype.load = () => new T.Texture();
const model = new FBXLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '');
model.updateMatrixWorld();
const bin = fs.readFileSync('unity/Assets/Characters/ZombieMedic.glb');
const doc = JSON.parse(bin.subarray(20, 20 + bin.readUInt32LE(12)));
const joints = doc.nodes.map(node => {
  const bone = new T.Bone();
  bone.name = node.name;
  if (node.rotation) bone.quaternion.fromArray(node.rotation);
  if (node.translation) bone.position.fromArray(node.translation);
  return bone;
});
doc.nodes.forEach((node, i) => node.children?.forEach(child => joints[i].add(joints[child])));
joints[1].updateMatrixWorld(true);
const bones = doc.skins[0].joints.map(i => joints[i]);
const pos = node => node.getWorldPosition(new T.Vector3());
const links = {
  pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', head: 'Head',
};
for (const [side, name] of [['l', 'Left'], ['r', 'Right']]) {
  const limbs = { clavicle: 'Shoulder', upperarm: 'Arm', lowerarm: 'ForeArm', hand: 'Hand',
    thigh: 'UpLeg', calf: 'Leg', foot: 'Foot', ball: 'ToeBase' };
  for (const [part, joint] of Object.entries(limbs)) links[part + '_' + side] = name + joint;
}
const slots = Object.fromEntries(Object.entries(links).map(([key, name]) => [key, bones.findIndex(b => b.name === name)]));
function mapJoint(name) {
  if (name.startsWith('unreal')) return slots.head;
  if (/^(index|ring|middle|pinky|thumb)/.test(name)) return slots['hand_' + name.at(-1)];
  return slots[name.replace('_twist_01', '')] ?? slots.pelvis;
}

// Fit limb segments between the bind poses. Preserve the original head and torso shape.
const transforms = new Map();
for (const [key, slot] of Object.entries(slots)) {
  const start = pos(model.getObjectByName(key)).multiplyScalar(.01);
  const end = pos(bones[slot]);
  const rotation = new T.Quaternion();
  const next = { upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' }[key.split('_')[0]];
  if (next) {
    const child = next + '_' + key.at(-1);
    rotation.setFromUnitVectors(pos(model.getObjectByName(child)).multiplyScalar(.01).sub(start).normalize(),
      pos(bones[slots[child]]).sub(end).normalize());
  }
  const offset = ['Spine', 'Spine1', 'Spine2'].includes(links[key]) ? new T.Vector3(0, -.015, .012) :
    end.sub(start.applyQuaternion(rotation));
  transforms.set(slot, new T.Matrix4().makeRotationFromQuaternion(rotation).setPosition(offset));
}

const output = { asset: { version: '2.0' }, scene: 0, scenes: doc.scenes, nodes: doc.nodes, skins: doc.skins,
  buffers: [{ byteLength: 0 }], accessors: [], bufferViews: [], meshes: [{ primitives: [] }],
  images: [], textures: [], materials: [] };
const chunks = [];
function append(data) {
  const buffer = output.buffers[0];
  const index = output.bufferViews.push({ buffer: 0, byteOffset: buffer.byteLength, byteLength: data.byteLength }) - 1;
  const padding = Buffer.alloc((4 - data.byteLength % 4) % 4);
  chunks.push(data, padding);
  buffer.byteLength += data.byteLength + padding.length;
  return index;
}
function accessor(array, type, count, extra = {}) {
  const bufferView = append(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  const componentType = array instanceof Float32Array ? 5126 : array instanceof Uint32Array ? 5125 : 5123;
  return output.accessors.push({ bufferView, componentType, type, count, ...extra }) - 1;
}
const inverse = bones.flatMap(b => b.matrixWorld.clone().invert().toArray());
output.skins[0].inverseBindMatrices = accessor(new Float32Array(inverse), 'MAT4', bones.length);
const names = ['Shirt', 'Body', 'LowerBody', 'Head', 'Eyes', 'Teeth'];
for (const name of names) {
  const pbr = { metallicFactor: 0, roughnessFactor: .82 };
  if (name === 'Teeth') pbr.baseColorFactor = [.45, .36, .26, 1];
  else {
    const bufferView = append(source(name + '.jpg'));
    const image = output.images.push({ bufferView, mimeType: 'image/jpeg' }) - 1;
    pbr.baseColorTexture = { index: output.textures.push({ source: image }) - 1 };
  }
  output.materials.push({ name, pbrMetallicRoughness: pbr, doubleSided: name === 'Shirt' });
}
const parts = names.map(() => []);
model.traverse(mesh => {
  if (!mesh.isSkinnedMesh) return;
  const g = mesh.geometry;
  const { position, normal, skinWeight, skinIndex } = g.attributes;
  const ids = mesh.skeleton.bones.map(b => mapJoint(b.name));
  const p = new T.Vector3(), n = new T.Vector3(), delta = new T.Vector3();
  const result = new T.Vector3(), direction = new T.Vector3();
  mesh.normalizeSkinWeights();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    g.morphAttributes.position?.forEach((attr, j) => p.addScaledVector(delta.fromBufferAttribute(attr, i), j ? .85 : .5));
    p.multiplyScalar(.01);
    result.setScalar(0);
    direction.setScalar(0);
    for (let j = 0; j < 4; j++) {
      const id = ids[skinIndex.getComponent(i, j)];
      skinIndex.setComponent(i, j, id);
      const weight = skinWeight.getComponent(i, j);
      if (!weight) continue;
      result.addScaledVector(delta.copy(p).applyMatrix4(transforms.get(id)), weight);
      direction.addScaledVector(delta.copy(n).transformDirection(transforms.get(id)), weight);
    }
    result.toArray(position.array, i * 3);
    direction.normalize().toArray(normal.array, i * 3);
  }
  const groups = g.groups.length ? g.groups : [{ start: 0, count: position.count, materialIndex: 0 }];
  for (const { start, count, materialIndex } of groups) {
    const mat = Array.isArray(mesh.material) ? mesh.material[materialIndex] : mesh.material;
    const slot = names.findIndex(name => mat.name.includes('_' + name + '_'));
    for (let i = start; i < start + count; i++) parts[slot].push([g.attributes, i]);
  }
});
for (const [material, vertices] of parts.entries()) {
  const g = new T.BufferGeometry();
  const attributes = {};
  const keys = { position: 'POSITION', normal: 'NORMAL', uv: 'TEXCOORD_0', skinIndex: 'JOINTS_0', skinWeight: 'WEIGHTS_0' };
  for (const key of Object.keys(keys)) {
    const size = vertices[0][0][key].itemSize;
    const array = new (key === 'skinIndex' ? Uint16Array : Float32Array)(vertices.length * size);
    for (const [i, [attrs, v]] of vertices.entries()) {
      for (let j = 0; j < size; j++) array[i * size + j] = attrs[key].getComponent(v, j);
      if (key === 'uv') array[i * 2 + 1] = 1 - array[i * 2 + 1];
    }
    g.setAttribute(key, new T.BufferAttribute(array, size));
  }
  const indexed = mergeVertices(g, .00001);
  indexed.computeBoundingBox();
  for (const [key, tag] of Object.entries(keys)) {
    const attr = indexed.attributes[key];
    const { min, max } = indexed.boundingBox;
    const extra = key === 'position' ? { min: min.toArray(), max: max.toArray() } : {};
    attributes[tag] = accessor(attr.array, 'VEC' + attr.itemSize, attr.count, extra);
  }
  const indices = accessor(indexed.index.array, 'SCALAR', indexed.index.count);
  output.meshes[0].primitives.push({ attributes, indices, material });
}
const header = Buffer.from(JSON.stringify(output));
const json = Buffer.concat([header, Buffer.alloc((4 - header.length % 4) % 4, 32)]);
const binary = Buffer.concat(chunks);
const words = (...values) => Buffer.from(new Uint32Array(values).buffer);
const glb = Buffer.concat([words(0x46546c67, 2, 28 + json.length + binary.length, json.length, 0x4e4f534a),
  json, words(binary.length, 0x004e4942), binary]);
fs.mkdirSync('assets/local', { recursive: true });
fs.writeFileSync('assets/local/infected.glb', glb);
console.log('Prepared local infected model', glb.length, 'bytes');
