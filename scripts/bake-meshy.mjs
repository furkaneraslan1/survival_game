// Offline only. Run with the Meshy source folders under assets/ and
// @gltf-transform/{core,functions} 4, sharp and meshoptimizer on NODE_PATH.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as T from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { read } from './read-motion.mjs';

const require = createRequire(import.meta.url);
const { Document, NodeIO } = require('@gltf-transform/core');
const { weld, simplify, prune } = require('@gltf-transform/functions');
const { MeshoptSimplifier } = require('meshoptimizer');
const sharp = require('sharp');
const io = new NodeIO();
await MeshoptSimplifier.ready;
globalThis.window = {};
T.TextureLoader.prototype.load = () => new T.Texture();
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
async function texture(doc, data, size, quality) {
  const image = await sharp(data).resize(size).jpeg({ quality }).toBuffer();
  return doc.createTexture().setImage(image).setMimeType('image/jpeg');
}
const path = 'assets/' + fs.readdirSync('assets', { recursive: true }).find(p => p.endsWith('20260502_animated_mixamo_Running.fbx'));
const source = new FBXLoader().parse(Uint8Array.from(fs.readFileSync(path)).buffer, '');
const mesh = source.getObjectByProperty('isSkinnedMesh', true);
const { bones, boneInverses } = mesh.skeleton;
const { root, bone, clip } = read('unity/Assets/Characters/Survivor');
const names = { Spine02: 'Spine', Spine01: 'Spine1', Spine: 'Spine2', neck: 'Neck', head_end: 'Head', headfront: 'Head' };
const pos = n => n.getWorldPosition(new T.Vector3());
const rot = n => n.getWorldQuaternion(new T.Quaternion());
const bind = boneInverses.map(m => m.clone().invert());
const pivot = i => new T.Vector3().setFromMatrixPosition(bind[i]).multiplyScalar(.01065);
const targets = bones.map(n => bone(names[n.name] ?? n.name));
const joints = [];
// Transform T-pose skin vertices into the bent-arm rest frame used by the
// combat, interaction, cycling and locomotion library. Keep the hand sockets.
const inverse = bones.map((n, i) => {
  const target = targets[i];
  const correction = new T.Quaternion();
  const tip = n.children.find(c => c.isBone);
  if (/Arm$|Leg$/.test(n.name) && tip) {
    const j = bones.indexOf(tip);
    correction.setFromUnitVectors(pivot(j).sub(pivot(i)).normalize(), pos(targets[j]).sub(pos(target)).normalize());
  } else if (n.name.endsWith('Hand')) {
    correction.setFromUnitVectors(new T.Vector3(n.name.startsWith('Left') ? 1 : -1, 0, 0),
      pos(bone(n.name + 'Middle1')).sub(pos(target)).normalize());
  }
  const anchor = pivot(i);
  if (n.name.startsWith('Spine') || n.name === 'Hips') anchor.copy(pos(target)).add(new T.Vector3(0, 0, .02));
  if (n.name === 'Head' || n.name === 'neck') anchor.y += .055;
  if (n.name.startsWith('head')) return null;
  const offset = new T.Quaternion().setFromRotationMatrix(bind[i]).invert()
    .multiply(correction.clone().invert()).multiply(rot(target));
  joints.push({ target, n, offset, values: [] });
  const transform = new T.Matrix4().compose(pos(target), correction, new T.Vector3(1, 1, 1));
  return target.matrixWorld.clone().invert().multiply(transform)
    .multiply(new T.Matrix4().makeTranslation(anchor.negate()));
});
const geometry = mesh.geometry.scale(.01065, .01065, .01065);
const uv = geometry.attributes.uv;
for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
const skin = geometry.attributes.skinIndex;
const head = bones.findIndex(n => n.name === 'Head');
for (let i = 0; i < skin.array.length; i++) if (!inverse[skin.array[i]]) skin.array[i] = head;
const actor = new T.SkinnedMesh(geometry, new T.MeshStandardMaterial());
actor.name = 'MeshyPortrait';
actor.normalizeSkinWeights();
actor.bind(new T.Skeleton(targets.slice(0, head + 1), inverse.slice(0, head + 1)), new T.Matrix4());
root.add(actor);

// Transfer the supplied loop in parent order and keep travel under gameplay control.
const run = source.animations[0];
const mixer = new T.AnimationMixer(source);
mixer.clipAction(run).play();
const times = [], hips = [];
for (let frame = 0; frame <= 19; frame++) {
  const time = run.duration * frame / 19;
  times.push(time);
  mixer.setTime(time);
  for (const { target, n, offset, values } of joints) {
    target.quaternion.copy(rot(target.parent).invert().multiply(rot(n)).multiply(offset).normalize());
    values.push(...target.quaternion.toArray());
  }
  const center = pos(bones[0]).multiplyScalar(.01065);
  const pelvis = bone('Hips');
  pelvis.position.set(center.x, center.y, 0);
  const floor = Math.min(...['Left', 'Right'].flatMap(side => [
    pos(bone(side + 'Foot')).y - .13, pos(bone(side + 'ToeBase')).y - .065,
  ]));
  pelvis.position.y += Math.max(-floor, 0);
  hips.push(...pelvis.position.toArray());
}
const tracks = joints.map(({ target, values }) => new T.QuaternionKeyframeTrack(target.name + '.quaternion', times, values));
tracks.push(new T.VectorKeyframeTrack('Hips.position', times, hips));
const animations = ['Idle', 'Walk', 'Slash', 'Stab', 'Death', 'Ride', 'Board', 'Alight'].map(clip);
animations.push(new T.AnimationClip('MeshyRun', run.duration, tracks));
const rest = read('unity/Assets/Characters/Survivor');
for (const { target } of joints) {
  target.position.copy(rest.bone(target.name).position);
  target.quaternion.copy(rest.bone(target.name).quaternion);
}
const raw = await new GLTFExporter().parseAsync(root, { binary: true, animations, trs: true });
const player = await io.readBinary(new Uint8Array(raw));
player.getRoot().listMaterials()[0].setBaseColorTexture(await texture(player, path.replace('.fbx', '.png'), 2048, 89))
  .setNormalTexture(await texture(player, path.replace('.fbx', '_normal.png'), 1024, 90)).setRoughnessFactor(.8);
async function save(doc, file, ratio) {
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: .003 }), prune());
  await io.write('assets/' + file + '.glb', doc);
  console.log(file, doc.getRoot().listMeshes().map(m => m.listPrimitives()[0].getIndices().getCount() / 3));
}
await save(player, 'meshy-survivor', .34);

// The seated rider and scooter are welded together. Partition by triangle
// centroid in Meshy's metre-space so the tyres rotate independently.
const marsh = await io.read('assets/Meshy_AI_Marshstalker_20260501_character.glb');
const input = marsh.getRoot().listMeshes()[0].listPrimitives()[0];
const quad = new Document(), buffer = quad.createBuffer(), scene = quad.createScene();
const paint = input.getMaterial();
const material = quad.createMaterial().setRoughnessFactor(.76).setDoubleSided(true)
  .setBaseColorTexture(await texture(quad, paint.getBaseColorTexture().getImage(), 2048, 89))
  .setNormalTexture(await texture(quad, paint.getNormalTexture().getImage(), 1024, 86));
const parts = new Map();
const indices = input.getIndices().getArray(), vertices = input.getAttribute('POSITION');
for (let i = 0; i < indices.length; i += 3) {
  const triangle = indices.subarray(i, i + 3);
  const [x, y, z] = new T.Triangle(...Array.from(triangle, k =>
    new T.Vector3().fromArray(vertices.getElement(k, [])))).getMidpoint(new T.Vector3()).toArray();
  const axle = z < 0 ? -.685 : .683;
  const wheel = Math.abs(x) > .176 && Math.hypot(z - axle, y - .263) < .276;
  const seat = y < .82 && z < -.31 && Math.abs(x) < .104;
  const chassis = y < .29 || (y < .63 && z < -.33) || (Math.abs(x) < .078 && y < .68);
  const column = z > .275 && y < 1.17 && Math.abs(x) < .1;
  const name = wheel ? (z < 0 ? 'Rear' : 'Front') : seat || chassis || column ? 'Frame' : 'Rider';
  if (!parts.has(name)) parts.set(name, []);
  parts.get(name).push(...triangle);
}
for (const [name, faces] of parts) {
  const unique = [...new Set(faces)];
  const ids = new Map(unique.map((id, index) => [id, index]));
  const primitive = quad.createPrimitive().setMaterial(material)
    .setIndices(quad.createAccessor().setType('SCALAR').setArray(Uint32Array.from(faces, id => ids.get(id))).setBuffer(buffer));
  const offset = name === 'Front' ? .683 : name === 'Rear' ? -.685 : 0;
  for (const key of ['POSITION', 'NORMAL', 'TEXCOORD_0']) {
    const attribute = input.getAttribute(key);
    const array = unique.flatMap(id => {
      const v = attribute.getElement(id, []);
      if (offset && key === 'POSITION') { v[1] -= .263; v[2] -= offset; }
      return v;
    });
    primitive.setAttribute(key, quad.createAccessor().setType(attribute.getType()).setArray(new Float32Array(array)).setBuffer(buffer));
  }
  const node = quad.createNode(name).setMesh(quad.createMesh(name).addPrimitive(primitive));
  if (offset) node.setTranslation([0, .263, offset]);
  scene.addChild(node);
}
await save(quad, 'meshy-marshstalker', .4);
