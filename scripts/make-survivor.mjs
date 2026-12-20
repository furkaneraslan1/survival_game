import { writeFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { read } from './read-motion.mjs';

const { root, bone, clip } = read('unity/Assets/Characters/Survivor');
const rest = clip('Idle').tracks.map(track => [track, track.createInterpolant()]);
const fingers = /^RightHand(Thumb|Index|Middle|Ring|Pinky)[123]\./;
const grasp = clip('Ride').tracks.filter(track => fingers.test(track.name)).map(track =>
  [bone(track.name.split('.')[0]), new T.Quaternion().fromArray(track.values)]);
const point = joint => joint.getWorldPosition(new T.Vector3());
const v = (x, y, z) => new T.Vector3(x, y, z);
const smooth = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
const hold = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));

function aim(joint, tip, target) {
  const origin = point(joint);
  const delta = new T.Quaternion().setFromUnitVectors(
    point(tip).sub(origin).normalize(), target.clone().sub(origin).normalize());
  const parent = joint.parent.getWorldQuaternion(new T.Quaternion());
  joint.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent)).normalize();
}

// Solve in model space. Blend joint orientations so the elbow never flips
// as the wrist pulls away from the hip and crosses the chest.
function reach(side, target, pole, weight, leg = false) {
  const [a, b, c] = (leg ? ['UpLeg', 'Leg', 'Foot'] : ['Arm', 'ForeArm', 'Hand']).map(n => bone(side + n));
  const qa = a.quaternion.clone(), qb = b.quaternion.clone();
  const origin = point(a), l = point(b).distanceTo(origin), r = point(c).distanceTo(point(b));
  const dir = target.clone().sub(origin);
  const d = T.MathUtils.clamp(dir.length(), Math.abs(l - r) + .002, l + r - .002);
  dir.normalize();
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const along = (l * l + d * d - r * r) / (2 * d);
  aim(a, b, origin.addScaledVector(dir, along).addScaledVector(pole, Math.sqrt(l * l - along * along)));
  aim(b, c, target);
  a.quaternion.slerp(qa, 1 - weight);
  b.quaternion.slerp(qb, 1 - weight);
}

function pose(name, t) {
  const phase = 2 * Math.PI * t;
  const spine = bone('Spine'), head = bone('Head'), chest = bone('Spine2');
  const breath = Math.sin(phase);
  if (['Drink', 'Eat', 'Bandage'].includes(name)) {
    const grip = hold(t, .02, .18, .81, .96) * (name === 'Drink' ? .82 : .63);
    for (const [joint, rotation] of grasp) joint.quaternion.slerp(rotation, grip);
  }
  if (name === 'Idle') {
    head.rotateY(.46 * hold(t, .08, .19, .31, .44) - .35 * hold(t, .5, .67, .74, .92));
    chest.rotateY(.09 * breath);
    spine.rotateX(.022 * Math.sin(phase * 2));
  } else if (name === 'Recover') {
    spine.rotateX(.38 + .065 * breath);
    chest.rotateX(.12 + .05 * Math.sin(phase - .6));
    head.rotateX(.19 - .08 * breath);
    for (const s of [-1, 1]) reach(s < 0 ? 'Right' : 'Left', v(.18 * s, .8, .18), v(s, 0, -.7), .93);
  } else if (name === 'Hit') {
    const recoil = hold(t, 0, .19, .2, .68);
    spine.rotateX(-.29 * recoil + .16 * hold(t, .3, .65, .67, 1));
    chest.rotateY(.4 * recoil);
    head.rotateZ(-.3 * hold(t, .08, .26, .31, .76));
    reach('Left', v(-.09, 1.41, .26), v(1, -1, 0), hold(t, .06, .37, .53, 1));
  } else if (name === 'Bandage') {
    const w = hold(t, 0, .25, .8, 1);
    head.rotateX(.57 * w);
    chest.rotateX(.18 * w);
    reach('Left', v(-.095, 1.17, .38), v(1, -1, -.5), w);
    reach('Right', v(-.04, 1.21 + .05 * Math.cos(phase * 4), .32 + .075 * Math.sin(phase * 4)), v(-1, -1, 0), w);
  } else if (name === 'Eat' || name === 'Drink') {
    const drink = name === 'Drink';
    const w = hold(t, .02, .36, .67, .98);
    const sip = hold(t, .33, .5, .6, .75);
    head.rotateX(drink ? -.31 * sip : .16 * w);
    chest.rotateY(-.12 * w);
    const wrist = point(head).add(v(-.075, (drink ? .01 + .056 * sip : -.045), .218));
    reach('Right', wrist, v(-.65, -1, .42), w);
    aim(bone('RightHand'), bone('RightHandMiddle1'), point(bone('RightHand')).add(v(.06, .04, -.09)));
    bone('RightHand').quaternion.slerp(restHand, 1 - w);
    bone('Jaw').rotateX(.16 * w * Math.abs(Math.sin(phase * 3)));
  } else {
    const land = name === 'Land', jump = name === 'Jump';
    const tuck = jump ? smooth(t, 0, 1) : land ? 0 : 1 - smooth(t, 0, .95);
    const compression = land ? hold(t, 0, .28, .31, 1) : 0;
    bone('Hips').position.y -= compression * .16;
    spine.rotateX(.16 * tuck + .39 * compression);
    head.rotateX(-.15 * compression);
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'Right' : 'Left';
      const ankle = bone(side + 'Foot');
      const sole = ankle.getWorldQuaternion(new T.Quaternion());
      reach(side, v(.15 * s, .101 + (.3 + .09 * s) * tuck, (.23 * s + .04) * tuck), v(0, 0, 1), Math.max(tuck, compression), true);
      if (land) ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(sole));
      reach(side, v(.37 * s, 1.24, .17 - .36 * s), v(s, -1, -1), tuck + compression * .75);
    }
  }
}

const restHand = new T.Quaternion();
const durations = { Idle: 6.4, Recover: 1.6, Hit: .53, Eat: 1.3, Drink: 1.6, Bandage: 2, Jump: .34, Fall: .42, Land: .28 };
const animations = [];
for (const [name, duration] of Object.entries(durations)) {
  const frames = Math.ceil(duration * 30);
  const times = [], tracks = new Map();
  for (let i = 0; i <= frames; i++) {
    const t = i / frames;
    for (const [track, sample] of rest) {
      const [joint, key] = track.name.split('.');
      bone(joint)[key].fromArray(sample.evaluate(name === 'Idle' ? (duration * t) % 3.2 : 0));
    }
    restHand.copy(bone('RightHand').quaternion);
    pose(name, t);
    times.push(duration * t);
    for (const [track] of rest) {
      const [joint, key] = track.name.split('.');
      const gripping = ['Drink', 'Eat', 'Bandage'].includes(name) && fingers.test(track.name);
      if (!gripping && /Thumb|Index|Middle|Ring|Pinky|Eye/.test(joint)) continue;
      if (!tracks.has(track.name)) tracks.set(track.name, []);
      tracks.get(track.name).push(...bone(joint)[key].toArray());
    }
  }
  animations.push(new T.AnimationClip(name, duration, Array.from(tracks, ([key, values]) => {
    const Track = key.endsWith('position') ? T.VectorKeyframeTrack : T.QuaternionKeyframeTrack;
    return new Track(key, times, values).optimize();
  })));
}
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const glb = await new GLTFExporter().parseAsync(bone('Armature'), { binary: true, animations, trs: true });
await writeFile('assets/survivor-motions.glb', new Uint8Array(glb));
console.log(animations.length, 'survivor clips,', glb.byteLength, 'bytes');
