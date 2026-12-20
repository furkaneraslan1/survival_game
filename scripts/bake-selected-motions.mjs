import fs from 'node:fs';
import * as T from 'three';

// Quaternius Universal Animation Libraries 1 and 2, Standard (CC0).
// These GLB exports use packed float animation tracks. Mesh data stays offline.
function read(file) {
  const data = fs.readFileSync(file + '.glb');
  const end = 20 + data.readUInt32LE(12);
  const doc = JSON.parse(data.subarray(20, end));
  const bones = doc.nodes.map(n => {
    const bone = new T.Bone();
    bone.name = n.name;
    if (n.translation) bone.position.fromArray(n.translation);
    if (n.rotation) bone.quaternion.fromArray(n.rotation);
    if (n.scale) bone.scale.fromArray(n.scale);
    return bone;
  });
  doc.nodes.forEach((node, i) => node.children?.forEach(child => bones[i].add(bones[child])));
  const root = new T.Group();
  doc.scenes[0].nodes.forEach(i => root.add(bones[i]));
  function values(id) {
    const a = doc.accessors[id], view = doc.bufferViews[a.bufferView];
    if (a.componentType !== 5126 || view.byteStride) throw Error('Expected packed float tracks in ' + file);
    const offset = end + 8 + (view.byteOffset || 0) + (a.byteOffset || 0);
    return new Float32Array(data.buffer, data.byteOffset + offset, a.count * ({ SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]));
  }
  function clip(name) {
    const source = doc.animations.find(a => a.name === name);
    const tracks = source.channels.filter(c => c.target.path !== 'scale').map(({ sampler, target }) => {
      const q = target.path === 'rotation';
      const Track = q ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
      const { input, output } = source.samplers[sampler];
      return new Track(bones[target.node].name + (q ? '.quaternion' : '.position'), values(input), values(output));
    });
    return new T.AnimationClip(name, -1, tracks);
  }
  return { root, clip, bone: n => root.getObjectByName(n) };
}
const pos = joint => joint.getWorldPosition(new T.Vector3());
const rot = joint => joint.getWorldQuaternion(new T.Quaternion());

const sources = [1, 2].map(i => read(process.argv[2] + '/UAL' + i + '_Standard'));
const links = { Hips: 'pelvis', Spine: 'spine_01', Spine1: 'spine_02', Spine2: 'spine_03', Neck: 'neck_01', Head: 'Head' };
for (const side of ['Left', 'Right']) {
  for (const [bone, key] of Object.entries({
    Shoulder: 'clavicle', Arm: 'upperarm', ForeArm: 'lowerarm', Hand: 'hand',
    UpLeg: 'thigh', Leg: 'calf', Foot: 'foot', ToeBase: 'ball',
  })) links[side + bone] = key + '_' + side[0].toLowerCase();
}

// Match the source T pose to each target's bent elbows and wider stance.
// Store local rotations in parent-first order, leaving gameplay in charge of travel.
function bake(target, source, clipName, name) {
  const body = target.root.clone();
  const bone = key => body.getObjectByName(key);
  const direction = (a, b) => pos(b).sub(pos(a)).normalize();
  const joints = Object.entries(links).map(([key, original]) => {
    const joint = bone(key), from = source.bone(original);
    const next = { Arm: 'ForeArm', ForeArm: 'Hand', Hand: 'HandMiddle1', UpLeg: 'Leg', Leg: 'Foot', Foot: 'ToeBase' };
    const side = key.startsWith('Left') ? 'Left' : 'Right';
    const tip = next[key.slice(side.length)];
    const align = new T.Quaternion();
    if (tip) {
      const end = side + tip;
      const other = links[end] ?? 'middle_01_' + side[0].toLowerCase();
      align.setFromUnitVectors(direction(joint, bone(end)), direction(from, source.bone(other)));
    }
    return { joint, from, offset: rot(from).invert().multiply(align).multiply(rot(joint)), values: [] };
  });
  const hip = bone('Hips'), pelvis = source.bone('pelvis');
  const origin = pos(pelvis), ratio = hip.position.y / origin.y;
  const clip = source.clip(clipName);
  const mixer = new T.AnimationMixer(source.root);
  const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const count = Math.round(clip.duration * 24);
  const times = [], positions = [];
  for (let i = 0; i <= count; i++) {
    const time = clip.duration * i / count;
    mixer.setTime(time);
    times.push(time);
    for (const { joint, from, offset, values } of joints) {
      joint.quaternion.copy(rot(joint.parent).invert().multiply(rot(from)).multiply(offset).normalize());
      values.push(...joint.quaternion.toArray());
    }
    const p = pos(pelvis);
    hip.position.set(p.x, p.y * ratio, p.z - origin.z);
    const floor = Math.min(...['Left', 'Right'].flatMap(side => [
      pos(bone(side + 'Foot')).y - .095, pos(bone(side + 'ToeBase')).y - .06,
    ]));
    if (name === 'Death') hip.position.y += Math.max(0, .12 - hip.position.y, -floor);
    else if (name !== 'Climb') hip.position.y -= name === 'Run' ? Math.min(0, floor) : floor;
    positions.push(...hip.position.toArray());
  }
  mixer.stopAllAction();
  const tracks = joints.map(({ joint, values }) => new T.QuaternionKeyframeTrack(joint.name + '.quaternion', times, values));
  tracks.push(new T.VectorKeyframeTrack('Hips.position', times, positions));
  const result = new T.AnimationClip(name, clip.duration, tracks);
  if (!result.validate()) throw Error(clipName);
  const json = T.AnimationClip.toJSON(result.optimize());
  delete json.uuid;
  return json;
}

const picks = JSON.parse(fs.readFileSync('public/catalog/motions/clips.json'));
const result = {};
for (const rig of ['Survivor', 'Zombie', 'ZombieMedic']) {
  const target = read('unity/Assets/Characters/' + rig);
  const moves = rig === 'Survivor'
    ? { AN01: 'Walk', AN03: 'Run', AN08: 'Pickup', AN17: 'Climb', AN19: 'OpenChest', AN21: 'Chop' }
    : { AN28: 'Walk', AN30: 'Idle' };
  result[rig] = Object.entries({ ...moves, AN13: 'Death' }).map(([id, name]) => {
    const { pack, clips } = picks.find(m => m.code === id);
    return bake(target, sources[pack === 'Q1' ? 0 : 1], clips[0], name);
  });
}
fs.writeFileSync('assets/selected-motions.json', JSON.stringify(result, (_, v) =>
  typeof v === 'number' ? +v.toFixed(5) : v) + '\n');
