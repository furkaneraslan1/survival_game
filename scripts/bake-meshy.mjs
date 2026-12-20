// Offline only. Run with the Marshstalker GLB under assets/ and
// @gltf-transform/{core,functions} 4, sharp and meshoptimizer on NODE_PATH.
import { createRequire } from 'node:module';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { read } from './read-motion.mjs';

const require = createRequire(import.meta.url);
const { Document, NodeIO } = require('@gltf-transform/core');
const { weld, simplify, prune } = require('@gltf-transform/functions');
const { MeshoptSimplifier } = require('meshoptimizer');
const sharp = require('sharp');
const io = new NodeIO();
await MeshoptSimplifier.ready;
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
async function save(doc, file, ratio) {
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: .003 }), prune());
  await io.write('assets/' + file + '.glb', doc);
  console.log(file, doc.getRoot().listMeshes().map(m => m.listPrimitives()[0].getIndices().getCount() / 3));
}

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

// Rebuild a walking skin from the seated Marshstalker. The original rig
// weights include wheels and handlebars, so bind the isolated rider anew.
const { root, bone, clip } = read('unity/Assets/Characters/Survivor');
const vec = (x, y, z) => new T.Vector3(x, y, z);
const pos = name => bone(name).getWorldPosition(new T.Vector3());
const smooth = T.MathUtils.smoothstep;
const bones = [], transforms = new Map();
function bind(name, from, to, tip, scale = 1) {
  const target = pos(name);
  const q = new T.Quaternion().setFromUnitVectors(to.clone().sub(from).normalize(), pos(tip).sub(target).normalize());
  transforms.set(name, new T.Matrix4().compose(target, q, vec(scale, scale, scale))
    .multiply(new T.Matrix4().makeTranslation(from.clone().negate())));
  bones.push(bone(name));
}
const straight = new T.Matrix4().makeTranslation(0, 1, .005)
  .multiply(new T.Matrix4().makeRotationX(-.29)).multiply(new T.Matrix4().makeTranslation(0, -1.02, .45));
for (const name of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) {
  const tilt = new T.Matrix4().makeTranslation(0, 1.62, .04)
    .multiply(new T.Matrix4().makeRotationX(.24)).multiply(new T.Matrix4().makeTranslation(0, -1.62, -.04));
  transforms.set(name, name === 'Head' ? tilt.multiply(straight) : straight);
  bones.push(bone(name));
}
for (const side of ['Left', 'Right']) {
  const sign = side === 'Left' ? 1 : -1;
  const shoulder = vec(sign * .197, 1.49, -.302), elbow = vec(sign * .27, 1.314, -.134);
  const wrist = vec(sign * .26, 1.273, .205);
  const hip = vec(sign * .113, .989, -.46), knee = vec(sign * .156, .868, -.077);
  const ankle = vec(sign * .157, .411, -.145);
  bind(side + 'Arm', shoulder, elbow, side + 'ForeArm');
  bind(side + 'ForeArm', elbow, wrist, side + 'Hand', .81);
  bind(side + 'Hand', wrist, vec(sign * .232, 1.25, .35), side + 'HandMiddle1', .94);
  bind(side + 'UpLeg', hip, knee, side + 'Leg', 1.07);
  bind(side + 'Leg', knee, ankle, side + 'Foot');
  bind(side + 'Foot', ankle, vec(sign * .157, .362, .008), side + 'Toe_End');
}
const positions = [], normals = [], uvs = [], weights = [], joints = [], faces = [];
const ids = new Map();
const normal = input.getAttribute('NORMAL'), uv = input.getAttribute('TEXCOORD_0');
// Dark handle grips are fused to the hands. Use the albedo to isolate skin.
const pixels = await sharp(paint.getBaseColorTexture().getImage()).resize(2048).removeAlpha().raw().toBuffer();
function skinPixel(id) {
  const [u, v] = uv.getElement(id, []);
  const i = (Math.floor(v * 2048) * 2048 + Math.floor(u * 2048)) * 3;
  return pixels[i] > 95 && pixels[i] > pixels[i + 2] * 1.15;
}
function addVertex(id) {
  if (ids.has(id)) return ids.get(id);
  const p = new T.Vector3().fromArray(vertices.getElement(id, []));
  const { x, y, z } = p, side = x > 0 ? 'Left' : 'Right', width = Math.abs(x + .033);
  const w = new Map([['Hips', 1]]);
  function blend(name, amount) {
    if (amount <= 0) return;
    for (const [key, value] of w) w.set(key, value * (1 - amount));
    w.set(name, amount);
  }
  blend('Spine', smooth(y, 1, 1.13));
  blend('Spine1', smooth(y, 1.09, 1.2));
  blend('Spine2', smooth(y, 1.17, 1.36));
  blend('Neck', smooth(y, 1.52, 1.61));
  blend('Head', smooth(y, 1.59, 1.68));
  if (y > 1.12) {
    const arm = Math.max(smooth(width, .161, .216) * smooth(z, -.42, -.3) * smooth(y, 1.2, 1.32),
      smooth(z, -.193, -.11)) * (1 - smooth(y, 1.46, 1.59));
    blend(side + 'Arm', arm);
    blend(side + 'ForeArm', arm * smooth(z - y * .35, -.68, -.51));
    blend(side + 'Hand', smooth(z, .136, .233));
  } else if (y < 1.015) {
    const leg = smooth(z - y * .7, -1.19, -.9) * smooth(width, .005, .079) * (1 - smooth(y, 1.018, 1.078));
    blend(side + 'UpLeg', leg);
    blend(side + 'Leg', 1 - smooth(y - z * .8, .825, 1.03));
    blend(side + 'Foot', 1 - smooth(y, .374, .48));
  }
  const pairs = [...w].filter(([, weight]) => weight > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = pairs.reduce((s, [, v]) => s + v, 0);
  const vertex = new T.Vector3(), n = new T.Vector3();
  for (const [name, value] of pairs) {
    const matrix = transforms.get(name);
    vertex.addScaledVector(p.clone().applyMatrix4(matrix), value / sum);
    n.addScaledVector(new T.Vector3().fromArray(normal.getElement(id, [])).transformDirection(matrix), value / sum);
    joints.push(bones.indexOf(bone(name)));
    weights.push(value / sum);
  }
  while (weights.length % 4) { weights.push(0); joints.push(0); }
  const index = positions.length / 3;
  if (y > 1.015 && y < 1.16) {
    vertex.y = Math.max(.986, vertex.y);
    const rim = Math.hypot((vertex.x + .025) / .229, vertex.z / .176);
    const fit = 1 + (1 / Math.max(.5, rim) - 1) * (1 - smooth(y, 1.045, 1.15));
    vertex.x = (vertex.x + .025) * fit - .025;
    vertex.z *= fit;
  }
  if (y > 1.025 && y < 1.4 && width < .17 && z < -.16) vertex.z = Math.min(.17, vertex.z);
  if (y < .382) {
    vertex.y = Math.max(.023, vertex.y);
    vertex.z = Math.min(.215, vertex.z);
    vertex.x = Math.sign(x) * T.MathUtils.clamp(Math.abs(vertex.x), .13, .27);
  }
  positions.push(...vertex.toArray());
  normals.push(...n.normalize().toArray());
  uvs.push(...uv.getElement(id, []));
  ids.set(id, index);
  return index;
}
for (let i = 0; i < indices.length; i += 3) {
  const tri = indices.subarray(i, i + 3);
  const [x, y, z] = new T.Triangle(...Array.from(tri, k =>
    new T.Vector3().fromArray(vertices.getElement(k, [])))).getMidpoint(new T.Vector3()).toArray();
  const foot = y > .323 && Math.abs(x) > .089 && z > -.235 && z < .115;
  const thigh = y > .73 && y < 1.14 && z < .085 && z > -.62 && ((y > 1.032 && z < -.213) || z > -.191);
  const upper = y >= 1.14 && (z < .18 || (Math.abs(x) > .179 && Math.abs(x) < .317 && y > 1.207 && z < .313));
  if (upper || thigh || (y <= .73 && foot)) {
    if (z > .216 && y > 1.14 && !tri.some(skinPixel)) continue;
    const f = Array.from(tri, addVertex);
    const pts = f.map(k => new T.Vector3().fromArray(positions, k * 3));
    if (y < 1.032 && pts.some(p => p.y > .661)) continue;
    if (y < .4 && pts.some(p => Math.abs(p.x) > .28 || p.z > .219)) continue;
    if (pts.some((p, j) => p.distanceTo(pts[(j + 1) % 3]) > .139)) continue;
    faces.push(...f);
  }
}
// Patch the fabric and shoe soles where the original seat and deck were joined.
const cloth = [...ids.keys()].find(id => {
  const [x, y, z] = vertices.getElement(id, []);
  return x > .15 && y > .55 && y < .66 && z < -.08;
});
function patch(name, center, radius, sample = cloth) {
  const piece = new T.SphereGeometry(1, 20, 14).scale(...radius).translate(...center);
  const base = positions.length / 3;
  const joint = bones.indexOf(bone(name));
  for (const i of piece.index.array) faces.push(base + i);
  positions.push(...piece.attributes.position.array);
  normals.push(...piece.attributes.normal.array);
  for (let i = 0; i < piece.attributes.position.count; i++) {
    weights.push(1, 0, 0, 0);
    joints.push(joint, 0, 0, 0);
    uvs.push(...uv.getElement(sample, []));
  }
}
patch('Hips', [-.014, .95, -.005], [.213, .119, .155]);
patch('Hips', [-.022, 1.019, 0], [.213, .078, .174]);
for (const side of ['Left', 'Right']) {
  const sign = side === 'Left' ? 1 : -1;
  const hand = side + 'Hand';
  const knuckles = [...ids.keys()].find(id => {
    const [x, y, z] = vertices.getElement(id, []);
    return x * sign > .19 && y > 1.24 && z > .248 && skinPixel(id);
  });
  if (knuckles !== undefined) {
    const grip = pos(hand).lerp(pos(hand + 'Middle1'), .43);
    patch(hand, grip.toArray(), [.031, .032, .038], knuckles);
  }
  const base = positions.length / 3;
  const rings = [[1.019, .093, .085, .123], [.964, .103, .105, .149], [.89, .121, .121, .159],
    [.8, .134, .116, .133], [.69, .145, .11, .115], [.66, .147, .112, .119],
    [.629, .15, .103, .103], [.59, .15, .09, .084], [.556, .15, .072, .065]];
  for (const [j, [y, x, rx, rz]] of rings.entries()) {
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12, c = Math.cos(a), s = Math.sin(a);
      const fold = 1 + .027 * Math.sin(a * 7 + j * 1.3);
      positions.push(sign * x + rx * c * fold - (sign < 0 ? .021 : 0), y + .006 * Math.sin(a * 2 + j), .017 + rz * s * fold);
      normals.push(c, 0, s);
      const hip = smooth(y, .84, 1.04);
      weights.push(1 - hip, hip, 0, 0);
      joints.push(bones.indexOf(bone(side + 'UpLeg')), 0, 0, 0);
      uvs.push(...uv.getElement(cloth, []));
      const k = base + j * 24 + i, next = base + j * 24 + (i + 1) % 24;
      if (j) faces.push(k - 24, next - 24, k, next - 24, next, k);
    }
  }
  patch(side + 'Foot', [sign * .2, .032, .085], [.071, .031, .143]);
  patch(side + 'Foot', [sign * .2, .062, .097], [.069, .048, .125]);
}
const geometry = new T.BufferGeometry();
geometry.setIndex(faces);
for (const [name, array, size] of [['position', positions, 3], ['normal', normals, 3], ['uv', uvs, 2], ['skinWeight', weights, 4]]) {
  geometry.setAttribute(name, new T.Float32BufferAttribute(array, size));
}
geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
const actor = new T.SkinnedMesh(geometry, new T.MeshStandardMaterial({ side: T.DoubleSide }));
actor.name = 'MarshstalkerSurvivor';
root.updateMatrixWorld(true);
actor.bind(new T.Skeleton(bones));
root.add(actor);
const animations = ['Idle', 'Walk', 'Run', 'Slash', 'Stab', 'Death', 'Ride', 'Board', 'Alight'].map(clip);
const raw = await new GLTFExporter().parseAsync(root, { binary: true, animations, trs: true });
const player = await io.readBinary(new Uint8Array(raw));
player.getRoot().listMaterials()[0].setBaseColorTexture(await texture(player, paint.getBaseColorTexture().getImage(), 2048, 90))
  .setNormalTexture(await texture(player, paint.getNormalTexture().getImage(), 1024, 88)).setRoughnessFactor(.8);
await save(player, 'meshy-survivor', .8);
