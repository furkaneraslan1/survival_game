// Offline only. See assets/casting/README.md for sources and reproduction.
import * as T from 'three';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { read } from './read-motion.mjs';

const require = createRequire(new URL('../assets/local/casting/tools.cjs', import.meta.url));
const { NodeIO, Logger } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { prune, resample, dedup } = require('@gltf-transform/functions');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const dir = 'assets/local/casting/';
const output = 'assets/casting/';
fs.mkdirSync(output, { recursive: true });
for (const name of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) fs.copyFileSync(dir + name, output + name);

const sources = [1, 2].map((n) => read(dir + 'UAL' + n + '_Standard'));
const playerRig = read('assets/pinstripe-survivor');
const authored = read('assets/survivor-motions');
const actions = [
  ['Walk_Loop', 'Patrol'],
  ['Jog_Fwd_Loop', 'Jog'],
  ['Sprint_Loop', 'Sprint'],
  ['Crouch_Fwd_Loop', 'Crouch'],
  ['PickUp_Table', 'Pickup'],
  ['Punch_Cross', 'Cross'],
  ['Hit_Chest', 'Hit'],
  ['Fixing_Kneeling', 'Repair'],
  ['Melee_Hook', 'Hook', 1],
  ['Chest_Open', 'Search', 1],
  ['OverhandThrow', 'Throw', 1],
  ['TreeChopping_Loop', 'Chop', 1],
  ['Walk_Carry_Loop', 'Carry', 1],
  ['Crouch_Idle_Loop', 'CrouchIdle'],
  ['ClimbUp_1m', 'Climb', 1],
  ['Death01', 'Death'],
  ...['Slash', 'Stab', 'Board', 'Ride', 'Alight', 'Drive'].map((name) => [name, name, playerRig]),
  ...['Recover', 'Eat', 'Drink', 'Bandage', 'Jump', 'Fall', 'Land'].map((name) => [name, name, authored]),
];
const keys = {
  Hips: 'pelvis',
  Spine: 'spine_01',
  Spine1: 'spine_02',
  Spine2: 'spine_03',
  Neck: 'neck_01',
  Head: 'Head',
};
const tips = {};
for (const side of ['Left', 'Right']) {
  const suffix = '_' + side[0].toLowerCase();
  for (const [part, source] of Object.entries({
    Shoulder: 'clavicle',
    Arm: 'upperarm',
    ForeArm: 'lowerarm',
    Hand: 'hand',
    UpLeg: 'thigh',
    Leg: 'calf',
    Foot: 'foot',
    ToeBase: 'ball',
  }))
    keys[side + part] = source + suffix;
  for (const [part, tip] of Object.entries({
    Arm: 'ForeArm',
    ForeArm: 'Hand',
    Hand: 'HandMiddle1',
    UpLeg: 'Leg',
    Leg: 'Foot',
    Foot: 'ToeBase',
  }))
    tips[side + part] = side + tip;
  for (const finger of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
    for (let i = 1; i <= 3; i++) {
      const key = side + 'Hand' + finger + i;
      keys[key] = finger.toLowerCase() + '_0' + i + suffix;
      if (i < 3) tips[key] = side + 'Hand' + finger + (i + 1);
    }
  }
}

const pos = (joint) => joint.getWorldPosition(new T.Vector3());
const rot = (joint) => joint.getWorldQuaternion(new T.Quaternion());
const dirTo = (a, b) => pos(b).sub(pos(a)).normalize();

// Preserve the original handlebar and pedal contacts on shorter limbs. Solve
// in the plane of the sampled elbow/knee and keep the hand/foot orientation.
function fitContact(root, mid, end, goal) {
  const a = pos(root),
    b = pos(mid),
    c = pos(end),
    rotation = rot(end);
  const upper = a.distanceTo(b),
    lower = b.distanceTo(c);
  const axis = goal.clone().sub(a);
  const distance = T.MathUtils.clamp(axis.length(), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
  axis.normalize();
  const pole = b.clone().sub(a);
  pole.addScaledVector(axis, -pole.dot(axis));
  if (pole.lengthSq() < 1e-8) return;
  const x = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const target = a
    .clone()
    .addScaledVector(axis, x)
    .addScaledVector(pole.normalize(), Math.sqrt(Math.max(0, upper * upper - x * x)));
  function aim(joint, child, p) {
    const delta = new T.Quaternion().setFromUnitVectors(
      dirTo(joint, child),
      p.clone().sub(pos(joint)).normalize()
    );
    joint.quaternion.copy(rot(joint.parent).invert().multiply(delta).multiply(rot(joint))).normalize();
  }
  aim(root, mid, target);
  aim(mid, end, goal);
  end.quaternion.copy(rot(mid).invert().multiply(rotation)).normalize();
}

// Transfer world-space joint deltas from the mannequin's T pose to each A pose.
// Resolve parents first, so local rotations remain correct down to the fingers.
function retarget(doc, target, original, label, pack = 0) {
  const legacy = typeof pack === 'object';
  const source = legacy ? pack : sources[pack];
  const from = (name) => source.bone(legacy ? name : keys[name]);
  const body = target.root.clone();
  const bone = (name) => body.getObjectByName('mixamorig:' + name);
  const nodes = new Map(
    doc
      .getRoot()
      .listNodes()
      .map((node) => [node.getName(), node])
  );
  const joints = Object.keys(keys).map((name) => {
    const dst = bone(name),
      src = from(name);
    const alignment = new T.Quaternion();
    const tip = tips[name];
    if (tip) alignment.setFromUnitVectors(dirTo(dst, bone(tip)), dirTo(src, from(tip)));
    return { src, dst, offset: rot(src).invert().multiply(alignment).multiply(rot(dst)), values: [] };
  });
  const pelvis = from('Hips'),
    hips = bone('Hips');
  const start = pos(pelvis),
    scale = hips.position.y / start.y;
  const soles = ['LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase'].map((name) => ({
    joint: bone(name),
    height: pos(bone(name)).y,
  }));
  const clip = source.clip(original);
  const mixer = new T.AnimationMixer(source.root);
  const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const count = Math.round(clip.duration * 30);
  const positions = [],
    times = [];
  const riding = ['Board', 'Ride', 'Drive', 'Alight'].includes(label);
  for (let i = 0; i <= count; i++) {
    const time = (i * clip.duration) / count;
    mixer.setTime(time);
    times.push(time);
    for (const { src, dst, offset } of joints) {
      dst.quaternion.copy(rot(dst.parent).invert().multiply(rot(src)).multiply(offset).normalize());
    }
    const p = pos(pelvis);
    if (riding) {
      hips.position.copy(p);
      const seated = label === 'Board' ? i / count : label === 'Alight' ? 1 - i / count : 1;
      hips.position.y -= 0.04 * seated + (1 - seated) * (start.y - scale * start.y);
      hips.position.z += 0.04 * seated;
      for (const side of ['Left', 'Right']) {
        for (const [upper, lower, tip] of [
          ['UpLeg', 'Leg', 'Foot'],
          ['Arm', 'ForeArm', 'Hand'],
        ]) {
          fitContact(bone(side + upper), bone(side + lower), bone(side + tip), pos(from(side + tip)));
        }
      }
    } else hips.position.set(p.x * scale, p.y * scale, (p.z - start.z) * scale);
    const floor = Math.min(...soles.map(({ joint, height }) => pos(joint).y - height));
    if (label === 'Death') hips.position.y += Math.max(0, 0.13 - hips.position.y, -floor);
    else if (!riding && !['Climb', 'Jump', 'Fall', 'Land'].includes(label))
      hips.position.y -= ['Jog', 'Sprint'].includes(label) ? Math.min(floor, 0) : floor;
    for (const { dst, values } of joints) values.push(...dst.quaternion.toArray());
    positions.push(...hips.position.toArray());
  }
  mixer.stopAllAction();
  const animation = doc.createAnimation(label);
  const buffer = doc.getRoot().listBuffers()[0];
  const floats = (type, data) =>
    doc.createAccessor().setBuffer(buffer).setType(type).setArray(Float32Array.from(data));
  const input = floats('SCALAR', times);
  function channel(joint, path, values) {
    const sampler = doc
      .createAnimationSampler()
      .setInput(input)
      .setOutput(floats(path === 'rotation' ? 'VEC4' : 'VEC3', values));
    animation
      .addSampler(sampler)
      .addChannel(
        doc
          .createAnimationChannel()
          .setTargetNode(nodes.get(joint.name))
          .setTargetPath(path)
          .setSampler(sampler)
      );
  }
  for (const { dst, values } of joints) channel(dst, 'rotation', values);
  channel(hips, 'translation', positions);
}

for (const file of fs.readdirSync(dir).filter((f) => /_(casual|smart)\.glb$/.test(f))) {
  const name = file.split('_')[0];
  const doc = await io.read(dir + file);
  doc.setLogger(new Logger(Logger.Verbosity.WARN));
  const root = doc.getRoot();
  for (const node of root.listNodes()) {
    if (node.getMesh() && !['Body', 'Hair', 'Outfit_original', 'Skin_original'].includes(node.getName()))
      node.dispose();
  }
  // Facial blend shapes and extra outfits stay in the local source files.
  for (const mesh of root.listMeshes()) {
    mesh.setWeights([]).setExtras({});
    for (const primitive of mesh.listPrimitives()) {
      for (const target of primitive.listTargets()) primitive.removeTarget(target);
    }
  }
  for (const anim of root.listAnimations()) {
    if (!['Idle', 'Walk', 'Wave'].includes(anim.getName())) {
      for (const sampler of anim.listSamplers()) sampler.dispose();
      anim.dispose();
      continue;
    }
    for (const c of anim.listChannels()) {
      const joint = c.getTargetNode().getName();
      if (c.getTargetPath() === 'rotation' && joint.startsWith('mixamorig:')) continue;
      if (c.getTargetPath() === 'translation' && joint === 'mixamorig:Hips') continue;
      c.getSampler().dispose();
      c.dispose();
    }
    if (anim.getName() !== 'Walk') continue;
    // Remove path travel while retaining the lateral sway and vertical bounce.
    const hips = anim
      .listChannels()
      .find((c) => c.getTargetPath() === 'translation' && c.getTargetNode().getName() === 'mixamorig:Hips');
    const arr = hips.getSampler().getOutput().getArray();
    for (const axis of [0, 2]) {
      const start = arr[axis],
        end = arr[arr.length - 3 + axis];
      for (let i = 0; i < arr.length; i += 3) arr[i + axis] -= start + ((end - start) * i) / (arr.length - 3);
    }
  }
  const target = read(dir + file.slice(0, -4));
  for (const action of actions) retarget(doc, target, ...action);
  for (const node of root.listNodes()) node.setName(node.getName().replace(/^mixamorig:/, ''));
  await doc.transform(prune(), resample(), dedup(), prune());
  await io.write(output + name + '.glb', doc);
  console.log(name, root.listAnimations().length, fs.statSync(output + name + '.glb').size);
}
