// Offline dependencies match bake-meshy.mjs. Preserve the game's bind pose and clips.
import { createRequire } from 'node:module';
import * as T from 'three';
import { read } from './read-motion.mjs';

const require = createRequire(import.meta.url);
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { copyToDocument, weld, simplify, prune, unpartition } = require('@gltf-transform/functions');
const { MeshoptSimplifier } = require('meshoptimizer');
const sharp = require('sharp');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read('assets/meshy-survivor.glb');
const portrait = await io.read('assets/Pinstripe.glb');
const actor = doc.getRoot().listNodes().find(n => n.getSkin());
const skin = actor.getSkin();
const joints = skin.listJoints().map(n => n.getName());
actor.setMesh(null).setSkin(null).setName('Pinstripe');
const { root, bone, clip } = read('unity/Assets/Characters/Survivor');
const pos = name => bone(name).getWorldPosition(new T.Vector3());
const smooth = T.MathUtils.smoothstep;

// The right hand ends inside the pocket. Reflect the complete hand and nails,
// reversing triangle winding so both sides remain front-facing.
function pairHands(mesh) {
  for (const primitive of mesh.listPrimitives()) {
    const positions = primitive.getAttribute('POSITION').getArray();
    const ids = primitive.getIndices().getArray();
    const remap = new Map(), faces = [];
    for (let i = 0; i < ids.length; i += 3) {
      if (positions[ids[i] * 3] < 0) continue;
      for (const id of ids.subarray(i, i + 3)) {
        if (!remap.has(id)) remap.set(id, remap.size);
        faces.push(remap.get(id));
      }
    }
    if (!faces.length) {
      mesh.removePrimitive(primitive);
      continue;
    }
    const count = remap.size;
    for (const key of ['POSITION', 'NORMAL']) {
      const attribute = primitive.getAttribute(key), source = attribute.getArray();
      const out = new Float32Array(6 * count);
      for (const [id, index] of remap) {
        const xyz = source.subarray(3 * id, 3 * id + 3);
        out.set(xyz, index * 3);
        out.set([-xyz[0], xyz[1], xyz[2]], (index + count) * 3);
      }
      attribute.setArray(out);
    }
    primitive.getIndices().setArray(new Uint16Array([...faces, ...faces.reverse().map(id => count + id)]));
  }
}

function rig(part, primitive) {
  const v = primitive.getAttribute('POSITION');
  const normals = primitive.getAttribute('NORMAL');
  const indices = new Uint16Array(v.getCount() * 4);
  const weights = new Float32Array(indices.length);

  primitive.setAttribute('TANGENT', null);
  for (let i = 0; i < v.getCount(); i++) {
    const [x, y, z] = v.getElement(i, []);
    const sign = x > 0 ? 1 : -1, side = x > 0 ? 'Left' : 'Right';
    const point = new T.Vector3(x, y, z);
    const normal = new T.Vector3().fromArray(normals.getElement(i, []));
    let influences;
    function chain(names, a, b) {
      influences = [[names[0], 1 - a], [names[1], a * (1 - b)], [names[2], a * b]];
    }
    if (['Head', 'Lens', 'Hairline'].includes(part) || (part === 'Neck' && y > 1.56)) {
      const head = smooth(y, 1.56, 1.63);
      influences = [['Neck', 1 - head], ['Head', head]];
    } else if (part === 'Hand in pocket' || part === 'Sleeve') {
      const names = ['Arm', 'ForeArm', 'Hand'].map(n => side + n);
      const shoulder = pos(names[0]), elbow = pos(names[1]), wrist = pos(names[2]);
      const t = (1.488 - y) / .232, u = (1.256 - y) / .198;
      const center = t < 1 ? shoulder.clone().lerp(elbow, t) : elbow.clone().lerp(wrist, u);
      const bend = smooth(t, .73, 1.32);
      const axis = shoulder.clone().sub(elbow).normalize().lerp(elbow.clone().sub(wrist).normalize(), bend).normalize();
      const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
      const attach = smooth(y, 1.38, 1.515);
      // Undo the asymmetric pocket pose before aligning both cuffs to the grip.
      const wristMix = smooth(1.25 - y, 0, .25);
      const cx = part === 'Hand in pocket' ? sign * (.229 - .024 * wristMix) : sign > 0 ? .229 - .024 * wristMix : -.249 + .087 * wristMix;
      const cz = T.MathUtils.lerp(sign > 0 || part === 'Hand in pocket' ? .01 : -.03, .047, wristMix);
      const offset = new T.Vector3(x - cx, 0, z - cz);
      if (part === 'Hand in pocket' && sign < 0) {
        // Curl the fingertips back toward the palm on the tool hand.
        const curl = smooth(1.022 - y, 0, .073);
        offset.x += .016 * curl;
        offset.y += .037 * curl;
      }
      offset.applyQuaternion(rotation);
      point.lerp(center.add(offset), 1 - attach);
      normal.applyQuaternion(rotation).normalize();
      chain(names, smooth(t, .75, 1.24), smooth(u, .82, 1.09));
      influences[0][1] -= attach;
      influences.push(['Spine2', attach]);
    } else if (part === 'Neck' || part === 'Waistcoat body' || part === 'Coat half') {
      const torso = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck'];
      const levels = [.94, 1.025, 1.09, 1.18, 1.56];
      const j = Math.min(3, levels.filter(h => h < y).length - 1);
      const k = Math.max(j, 0);
      const mix = smooth(y, k === 3 ? 1.51 : levels[k], levels[k + 1]);
      influences = [[torso[k], 1 - mix], [torso[k + 1], mix]];
    } else if (part === 'Pleated wool' || part === 'Heel') {
      const thigh = smooth(.94 - y, 0, .158);
      const knee = smooth(.59 - y, 0, .15);
      const foot = part === 'Heel' ? 1 : smooth(.191 - y, 0, .102);

      point.x += sign * (.084 - .051 * smooth(y, .12, .56)) * thigh;
      point.z += (sign > 0 ? -.04 : .05) * knee;
      influences = [['Hips', 1 - thigh], [side + 'UpLeg', thigh * (1 - knee)],
        [side + 'Leg', knee * (1 - foot)], [side + 'Foot', foot]];
    } else throw Error(part);
    v.setElement(i, point.toArray());
    normals.setElement(i, normal.toArray());
    influences.forEach(([name, w], k) => {
      const id = joints.indexOf(name);
      if (id < 0 || w < 0) throw Error(name);
      indices[i * 4 + k] = id;
      weights[i * 4 + k] = w;
    });
  }
  for (const [name, array] of [['JOINTS_0', indices], ['WEIGHTS_0', weights]]) {
    primitive.setAttribute(name, doc.createAccessor().setType('VEC4').setArray(array));
  }
}

const meshes = portrait.getRoot().listMeshes();
const copied = copyToDocument(doc, portrait, meshes);
for (const source of meshes) {
  const mesh = copied.get(source);
  if (mesh.getName() === 'Hand in pocket') pairHands(mesh);
  for (const primitive of mesh.listPrimitives()) rig(mesh.getName(), primitive);
  actor.addChild(doc.createNode('Pinstripe ' + mesh.getName()).setMesh(mesh).setSkin(skin));
}
// The scooter has fixed footrests and a higher handlebar than the bicycle.
const mixer = new T.AnimationMixer(root);
const ride = clip('Ride');
mixer.clipAction(ride).play();
mixer.update(0);
const hips = bone('Hips');
hips.position.copy(hips.parent.worldToLocal(new T.Vector3(0, .972, -.39)));
function aim(name, end, x, y, z) {
  const joint = bone(name);
  const from = pos(end).sub(pos(name)).normalize();
  const to = new T.Vector3(x, y, z).sub(pos(name)).normalize();
  const parent = joint.parent.getWorldQuaternion(new T.Quaternion());
  const delta = new T.Quaternion().setFromUnitVectors(from, to);
  joint.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
}
for (const [side, s] of [['Left', 1], ['Right', -1]]) {
  aim(side + 'Arm', side + 'ForeArm', .32 * s, 1.15, .03);
  aim(side + 'ForeArm', side + 'Hand', .26 * s, 1.19, .27);
  aim(side + 'Hand', side + 'HandMiddle1', .26 * s, 1.18, .38);
  aim(side + 'UpLeg', side + 'Leg', .175 * s, .84, .018);
  aim(side + 'Leg', side + 'Foot', .155 * s, .39, -.068);
  aim(side + 'Foot', side + 'Toe_End', .155 * s, .335, .125);
}
const drive = doc.createAnimation('Drive');
const times = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, 1]));
for (const track of ride.tracks) {
  const [name, key] = track.name.split('.');
  const values = bone(name)[key].toArray();
  const data = doc.createAccessor().setType('VEC' + values.length).setArray(new Float32Array([...values, ...values]));
  const sampler = doc.createAnimationSampler().setInput(times).setOutput(data);
  const node = doc.getRoot().listNodes().find(n => n.getName() === name);
  const channel = doc.createAnimationChannel().setSampler(sampler).setTargetNode(node)
    .setTargetPath(key === 'position' ? 'translation' : 'rotation');
  drive.addSampler(sampler).addChannel(channel);
}
for (const texture of doc.getRoot().listTextures()) {
  const image = sharp(texture.getImage());
  if ((await image.stats()).isOpaque) {
    texture.setImage(await image.jpeg({ quality: 92 }).toBuffer()).setMimeType('image/jpeg');
  }
}
await MeshoptSimplifier.ready;
await doc.transform(unpartition(), prune({ keepLeaves: true }), weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: .14, error: .008 }));
await io.write('assets/pinstripe-survivor.glb', doc);
