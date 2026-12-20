import fs from 'node:fs';
import * as T from 'three';

// These GLB exports use packed float animation tracks. Mesh data stays offline.
export function read(file) {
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
    const tracks = source.channels.filter(c => ['translation', 'rotation'].includes(c.target.path)).map(({ sampler, target }) => {
      const q = target.path === 'rotation';
      const Track = q ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
      const { input, output } = source.samplers[sampler];
      return new Track(bones[target.node].name + (q ? '.quaternion' : '.position'), values(input), values(output));
    });
    return new T.AnimationClip(name, -1, tracks);
  }
  return { root, clip, bone: n => root.getObjectByName(n) };
}
