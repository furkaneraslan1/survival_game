import fs from 'node:fs';
import * as T from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

// Only sample skeletons. Ignore the dummy mesh's external textures.
globalThis.window = { innerWidth: 1, innerHeight: 1 };
T.TextureLoader.prototype.load = () => new T.Texture();
function read(name) {
  const bytes = fs.readFileSync(process.argv[2] + '/HumanM' + name + '.fbx');
  return new FBXLoader().parse(Uint8Array.from(bytes).buffer, '');
}

const bin = fs.readFileSync('unity/Assets/Characters/Survivor.glb');
const doc = JSON.parse(bin.subarray(20, 20 + bin.readUInt32LE(12)));
const bones = doc.nodes.map(node => {
  const bone = new T.Bone();
  bone.name = node.name;
  if (node.translation) bone.position.fromArray(node.translation);
  if (node.rotation) bone.quaternion.fromArray(node.rotation);
  if (node.scale) bone.scale.fromArray(node.scale);
  return bone;
});
doc.nodes.forEach((node, i) => node.children?.forEach(child => bones[i].add(bones[child])));
const target = name => bones.find(b => b.name === name);
const model = read('_Model');
const source = name => model.getObjectByName('B-' + name);
const pos = bone => bone.getWorldPosition(new T.Vector3());
const rot = bone => bone.getWorldQuaternion(new T.Quaternion());
const direction = (a, b) => pos(b).sub(pos(a)).normalize();
const links = { Hips: 'hips', Spine: 'spine', Spine2: 'chest', Neck: 'neck', Head: 'head' };
const align = {};
for (const side of ['Left', 'Right']) {
  for (const [bone, original] of Object.entries({
    Shoulder: 'shoulder', Arm: 'upperArm', ForeArm: 'forearm', Hand: 'hand',
    UpLeg: 'thigh', Leg: 'shin', Foot: 'foot', ToeBase: 'toe',
  })) links[side + bone] = original + side[0];
  // The survivor's bind pose has bent elbows. Match the dummy's T pose first.
  for (const [a, b] of [['Arm', 'ForeArm'], ['ForeArm', 'Hand'], ['UpLeg', 'Leg'], ['Leg', 'Foot']]) {
    align[side + a] = new T.Quaternion().setFromUnitVectors(
      direction(target(side + a), target(side + b)),
      direction(source(links[side + a]), source(links[side + b])));
  }
  const hand = side + 'Hand';
  align[hand] = new T.Quaternion().setFromUnitVectors(
    direction(target(hand), target(hand + 'Middle1')),
    direction(source(links[hand]), source('middleFinger01' + side[0])));
  const fingers = { Index: 'indexFinger', Middle: 'middleFinger', Ring: 'ringFinger', Pinky: 'pinky', Thumb: 'thumb' };
  for (const [finger, key] of Object.entries(fingers)) {
    for (let i = 1; i <= 3; i++) {
      links[hand + finger + i] = key + '0' + i + side[0];
      align[hand + finger + i] = align[hand];
    }
  }
}
const joints = Object.entries(links).map(([name, key]) => {
  const bone = target(name);
  const offset = rot(source(key)).invert().multiply(align[name] ?? new T.Quaternion()).multiply(rot(bone));
  return { bone, key, offset };
});

// FBXLoader applies an extra rotation when the sole FBX root is the armature.
// Sample the authored Z-up tracks on the model and convert once to Y-up.
model.rotation.x = -Math.PI / 2;
function bake(name, file, start = 0, end) {
  const clip = read('@' + file).animations[0];
  const mixer = new T.AnimationMixer(model);
  const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const duration = (end ?? clip.duration) - start;
  const count = Math.round(duration * 30);
  const times = [], hips = [], values = joints.map(() => []);
  for (let i = 0; i <= count; i++) {
    const t = duration * i / count;
    times.push(t);
    mixer.setTime(start + t);
    joints.forEach(({ bone, key, offset }, j) => {
      const q = rot(bone.parent).invert().multiply(rot(source(key))).multiply(offset).normalize();
      bone.quaternion.copy(q);
      // Keep a relaxed grip per motion without sampling every finger at 30 Hz.
      if (!/Hand\w/.test(bone.name) || i === 0) values[j].push(...q.toArray());
    });
    const p = pos(source('hips')).multiplyScalar(.01);
    const hip = target('Hips');
    hip.position.set(p.x, p.y, p.z - .02);
    // Respect the survivor's leg length and sole thickness during planted frames.
    if (name !== 'Jump' && name !== 'Fall') {
      const floor = Math.min(...['Left', 'Right'].flatMap(side => [
        pos(target(side + 'Foot')).y - .1, pos(target(side + 'ToeBase')).y - .065,
      ]));
      // During the flight phase neither foot is planted. Pulling a foot down
      // here makes the pelvis dip sharply at the fastest part of each stride.
      const running = name === 'Run' || name === 'Sprint';
      hip.position.y += running ? Math.max(-floor, .012) : -floor;
    }
    hips.push(...hip.position.toArray());
  }
  mixer.stopAllAction();
  const tracks = joints.map(({ bone }, j) =>
    new T.QuaternionKeyframeTrack(bone.name + '.quaternion', values[j].length === 4 ? [0] : times, values[j]));
  tracks.push(new T.VectorKeyframeTrack('Hips.position', times, hips));
  const result = new T.AnimationClip(name, duration, tracks);
  if (!result.validate()) throw Error('Invalid animation ' + name);
  return T.AnimationClip.toJSON(result.optimize());
}

const clips = [
  bake('Idle', 'Idle01'), bake('Walk', 'Walk01_Forward'), bake('Run', 'Run01_Forward'),
  bake('Sprint', 'Sprint01_Forward'), bake('Jump', 'Jump01', .2, .93), bake('Fall', 'Fall01'), bake('Land', 'Jump01', .93),
];
fs.mkdirSync('assets/local', { recursive: true });
fs.writeFileSync('assets/local/motions.json', JSON.stringify(clips, (_, v) =>
  typeof v === 'number' ? +v.toFixed(6) : v));
console.log('Prepared local survivor motions:', clips.map(c => c.name).join(', '));
