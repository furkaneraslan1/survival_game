import { prepareDoctors } from './doctors.js';
import { fitHarness } from './survivors.js';
import { prepareInfected } from './infected-kit.js';
import infectedUrl from './assets/infected-kit.glb?url';
import * as THREE from 'three';
import motionUrl from './assets/selected-motions.json?url';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import survivorMotions from './assets/survivor-motions.glb?url';
import survivorUrl from './assets/pinstripe-survivor.glb?url';
import zombieUrl from './unity/Assets/Characters/Zombie.glb?url';
import zombieMedicUrl from './unity/Assets/Characters/ZombieMedic.glb?url';

const canonical = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');
const clipNames = {
  recover: 'Recover', eat: 'Eat', drink: 'Drink', bandage: 'Bandage',
  pickup: 'Pickup', openchest: 'OpenChest', chop: 'Chop', climb: 'Climb',
  hit: 'Hit', idle: 'Idle', zombieidle: 'Idle',
  walk: 'Walk', zombieshamble: 'Walk',
  run: 'Run', sprint: 'Sprint', stab: 'Stab', slash: 'Slash', death: 'Death',
  jump: 'Jump', fall: 'Fall', land: 'Land',
  drive: 'Drive', ride: 'Ride', board: 'Board', alight: 'Alight',
  idleattack: 'Idle_Attack', zombieattack: 'Idle_Attack',
  jog: 'Run', search: 'OpenChest', crouch: 'Crouch', crouchidle: 'CrouchIdle',
  patrol: 'Patrol', wave: 'Wave', cross: 'Cross', hook: 'Hook',
  repair: 'Repair', carry: 'Carry', throw: 'Throw',
};
const shoulderPosition = new THREE.Vector3();
const elbowPosition = new THREE.Vector3();
const bindDirection = new THREE.Vector3();
const wantedDirection = new THREE.Vector3();
const desiredHand = new THREE.Vector3();
const aimRotation = new THREE.Quaternion();
const parentRotation = new THREE.Quaternion();
const toolRotation = new THREE.Quaternion();
const modelDimensions = new WeakMap();

export async function loadCharacterKit(survivorOnly = false, survivor = null) {
  const loader = new GLTFLoader();
  const survivorPack = !survivor && loader.loadAsync(survivorMotions).catch(error => {
    console.warn('Using base survivor clips', error);
    return null;
  });
  const equipment = !survivorOnly && loader.loadAsync(infectedUrl).catch(error => {
    console.warn('Using standard infected', error);
    return null;
  });
  const motionsReady = fetch(motionUrl).then(response => response.json()).catch(error => {
    console.warn('Using bundled animations', error);
    return {};
  });
  const urls = survivorOnly ? [survivorUrl] : [survivorUrl, zombieUrl, zombieMedicUrl];
  const kit = await Promise.all(urls.map(async (url, i) => {
    if (!i && survivor) return survivor;
    try {
      return await loader.loadAsync(url);
    } catch (error) {
      console.warn('Character model unavailable', error);
      return null;
    }
  }));
  const selected = await motionsReady;
  for (const [i, key] of ['Survivor', 'Zombie', 'ZombieMedic'].entries()) {
    if ((!i && survivor) || !kit[i] || !selected[key]) continue;
    // AnimationMixer caches by UUID. The deterministic bake omits generated IDs.
    const clips = selected[key].map(data =>
      THREE.AnimationClip.parse({ ...data, uuid: THREE.MathUtils.generateUUID() }));
    kit[i].animations = [...clips, ...kit[i].animations.filter(old => !clips.some(c => c.name === old.name))];
  }
  const authored = await survivorPack;
  if (kit[0] && authored) kit[0].animations.unshift(...authored.animations);
  if (import.meta.env.DEV && !survivor) {
    const motions = import.meta.glob('./assets/local/motions.json', { import: 'default' });
    const load = motions['./assets/local/motions.json'];
    if (kit[0] && load && (!authored || new URLSearchParams(location.search).has('localMotions'))) {
      try {
        const clips = (await load()).filter(clip => ['Jump', 'Fall', 'Land'].includes(clip.name)).map(data => THREE.AnimationClip.parse(data));
        kit[0].animations.unshift(...clips);
      } catch (error) {
        console.warn('Using bundled survivor animations', error);
      }
    }
  }
  const pack = await equipment;
  kit.infected = pack ? prepareInfected(kit, pack) : [];
  kit.doctors = prepareDoctors(kit.infected);
  return kit;
}

// Keep silhouettes and attack poses intact. Skip small accessories and shadow
// submissions once their projected size is too small to read.
export function updateInfectedDetail(actor, distanceSq) {
  const detail = actor.userData.characterRig?.detail;
  if (!detail) return;
  const tier = distanceSq < 9 ** 2 ? 0 : distanceSq < 18 ** 2 ? 1 : 2;
  if (tier === detail.tier) return;
  detail.tier = tier;
  for (const node of detail.fine) node.visible = tier === 0;
  for (const node of detail.surfaces) node.castShadow = tier < 2;
}

export function addCharacterModel(actor, gltf, zombie) {
  if (!gltf) return;
  actor.traverse(node => { if (node.isMesh) node.visible = false; });
  const model = clone(gltf.scene);
  let harness;
  if (gltf.survivorId) {
    const spine = model.getObjectByName('Spine2');
    harness = new THREE.Group();
    harness.quaternion.copy(spine.getWorldQuaternion(new THREE.Quaternion()).invert());
    spine.add(harness);
    fitHarness(model, harness);
    harness.visible = false;
  }
  const suit = new THREE.Group();
  suit.rotation.y = zombie ? 0 : Math.PI;
  suit.add(model);
  actor.add(suit);
  let hand, knife, upperArm, forearm;
  const left = {};
  const legs = [{}, {}];
  const surfaces = [], fine = [];
  const smallPart = /^(Mouth|Skin details|Eyebrows|Eyelashes|Teeth|Tongue|Jeans topstitch|Epaulettes|Reflective vest binding|Resort shirt white buttons|Sneaker laces)$/;
  model.traverse(node => {
    const name = canonical(node.name);
    const leg = legs[name.startsWith('left') ? 0 : 1];
    if (name.endsWith('upleg')) leg.hip = node;
    else if (name.endsWith('leg')) leg.knee = node;
    if (name.endsWith('foot')) leg.ankle = node;
    if (name === 'lefthand') left.hand = node;
    if (name === 'leftarm') left.upperArm = node;
    if (name === 'leftforearm') left.forearm = node;
    if (name === 'knife') {
      knife = node;
      knife.visible = false;
    }
    if (name === 'righthand' || name === 'mixamorigrighthand') hand = node;
    if (name === 'rightarm' || name === 'mixamorigrightarm') upperArm = node;
    if (name === 'rightforearm' || name === 'mixamorigrightforearm') forearm = node;
    if (node.isMesh) {
      if (gltf.survivorId && node.name === 'Hair') {
        node.material.alphaTest = .35;
        node.material.depthWrite = true;
      }
      if (zombie && node.visible) {
        surfaces.push(node);
        if (node.material.name === 'Clinical detail' || smallPart.test(node.material.name)) fine.push(node);
      }
      node.userData.sharedCharacterMesh = true;
      node.castShadow = true;
      node.receiveShadow = true;
      // The imported idle bounds exclude extended limbs in the attack clips.
      if (node.isSkinnedMesh) node.frustumCulled = false;
    }
  });
  const mixer = new THREE.AnimationMixer(model);
  const clips = new Map();
  for (const clip of gltf.animations) {
    const name = clipNames[canonical(clip.name.split('|').at(-1))];
    if (name && !clips.has(name)) clips.set(name, clip);
  }
  const rig = { mixer, clips, model, hand, knife, upperArm, forearm, left, legs, active: null, name: '', oneShot: false,
    survivorId: gltf.survivorId, harness };
  if (zombie) rig.detail = { surfaces, fine, tier: 0 };
  rig.spine = model.getObjectByName('Spine');
  rig.head = model.getObjectByName('Head');
  rig.suit = suit;
  const layered = [rig.spine, rig.head];
  if (!zombie) {
    layered.push(upperArm, forearm, left.upperArm, left.forearm);
    for (const { hip, knee, ankle } of legs) layered.push(hip, knee, ankle);
  }
  rig.poseBase = layered.filter(Boolean).map(bone => ({ bone, rotation: bone.quaternion.clone() }));
  rig.bank = rig.lift = 0;
  actor.userData.characterRig = rig;
  playCharacterClip(actor, 'Idle');
  sampleCharacterPose(rig, .12);
  if (!modelDimensions.has(gltf)) {
    actor.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    model.traverse(node => {
      if (node.isSkinnedMesh && node.visible) {
        node.skeleton.update();
        bounds.expandByObject(node, true);
      }
    });
    modelDimensions.set(gltf, { height: bounds.max.y - bounds.min.y, bottom: bounds.min.y });
  }
  const { height, bottom } = modelDimensions.get(gltf);
  if (height > 0 && Number.isFinite(height)) {
    const scale = THREE.MathUtils.clamp(height, 1.7, 1.93) / height;
    suit.scale.setScalar(scale);
    suit.position.y = -bottom * scale;
    rig.restHeight = suit.position.y;
  }
}

// Three skips writes for constant tracks. Restore the clean sample before
// mixing so an additive pose never becomes the next frame's starting pose.
export function sampleCharacterPose(rig, dt) {
  if (!rig) return;
  for (const { bone, rotation } of rig.poseBase) bone.quaternion.copy(rotation);
  rig.mixer.update(dt);
  for (const { bone, rotation } of rig.poseBase) rotation.copy(bone.quaternion);
}

export function playCharacterClip(actor, name, once = false, speed = 1) {
  const rig = actor.userData.characterRig;
  const clip = rig?.clips.get(name);
  if (!clip || (!once && rig.name === name && rig.active?.isRunning())) return;
  const action = rig.mixer.clipAction(clip);
  // Vehicle and rider must sample the same pose even when pedalling stops.
  const cycling = ['Ride', 'Drive', 'Board', 'Alight'].includes(name);
  if (cycling || name === 'Death') {
    rig.suit.position.y = rig.restHeight ?? 0;
    rig.suit.rotation.z = 0;
  }
  if (cycling) rig.mixer.stopAllAction();
  const gait = ['Walk', 'Run', 'Sprint'].includes(name);
  const previousGait = rig.active && ['Walk', 'Run', 'Sprint'].includes(rig.name);
  const phase = gait && previousGait ? rig.active.time / rig.active.getClip().duration : 0;
  const blend = gait && previousGait ? .16 : once || rig.name === 'Land' ? .075 : .14;
  if (!cycling && rig.active !== action) rig.active?.fadeOut(blend);
  action.reset().setEffectiveWeight(1).setEffectiveTimeScale(speed);
  action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
  action.clampWhenFinished = once;
  action.time = phase * clip.duration;
  if (!cycling) action.fadeIn(blend);
  action.play();
  rig.active = action;
  rig.name = name;
  rig.oneShot = once;
}

export function updateCharacterModel(actor, dt, moving, running = false, cadence = 1, airborne = false, landing = 0, speed = 0, exhausted = false) {
  const rig = actor.userData.characterRig;
  if (!rig) return false;
  if (moving && rig.name === 'Wave') rig.oneShot = false;
  // Blend back to the stride early when landing at speed.
  const recover = speed > 2 && landing > 0 && landing < .13;
  const flight = (airborne || (landing > 0 && !recover)) && rig.clips.has('Jump');
  if (recover && rig.name === 'Land') rig.oneShot = false;
  if (flight && (!rig.oneShot || rig.name === 'Jump' || rig.name === 'Fall' || rig.name === 'Land' || !rig.active.isRunning())) {
    if (airborne) {
      if (rig.name !== 'Fall' && (rig.name !== 'Jump' || !rig.active.isRunning())) playCharacterClip(actor, 'Fall', true);
    } else if (rig.name !== 'Land') {
      playCharacterClip(actor, 'Land', true, rig.clips.get('Land').duration / (speed > 2 ? .16 : .24));
    }
  } else if (moving && speed && rig.clips.has('Run') && (!rig.oneShot || !rig.active.isRunning())) {
    // Measured stance speeds of the retargeted clips in metres per second.
    // Hysteresis keeps stamina and shallow turns from alternating gaits.
    const sprint = rig.clips.has('Sprint') && speed > (rig.name === 'Sprint' ? 4.75 : 5.15);
    const jog = rig.survivorId ? speed > (rig.name === 'Run' ? 2.3 : 2.55) : speed > (rig.name === 'Run' ? 3.65 : 3.85);
    const gait = sprint ? 'Sprint' : jog ? 'Run' : 'Walk';
    playCharacterClip(actor, gait);
    const strideSpeed = rig.survivorId ? (sprint ? 6.2 : jog ? 3.45 : 1.2) : jog ? 7.2 : 1.05;
    rig.active.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / strideSpeed, .48, 1.85));
  } else if (!rig.oneShot || !rig.active?.isRunning()) {
    const sprint = running && rig.clips.has('Run');
    const rest = exhausted && rig.clips.has('Recover') ? 'Recover' : 'Idle';
    playCharacterClip(actor, moving ? (sprint ? 'Run' : 'Walk') : rest);
    if (moving) rig.active.setEffectiveTimeScale(cadence * (running && !sprint ? 1.65 : 1));
  }
  sampleCharacterPose(rig, dt);
  if (rig.kind && !rig.oneShot) {
    const phase = rig.active.time / rig.active.getClip().duration * Math.PI * 2;
    const sway = rig.kind === 'brute' ? .055 : rig.kind === 'ambusher' ? .04 : .022;
    rig.suit.rotation.z = sway * Math.sin(phase);
    rig.spine?.rotateX(rig.kind === 'ambusher' ? .12 : rig.kind === 'medic' ? .055 : 0);
    rig.head?.rotateZ(rig.kind === 'howler' ? -.32 : .09 * Math.cos(phase));
  }
  return true;
}

function aimJoint(origin, end, target, weight) {
  origin.getWorldPosition(shoulderPosition);
  end.getWorldPosition(elbowPosition);
  bindDirection.subVectors(elbowPosition, shoulderPosition).normalize();
  wantedDirection.subVectors(target, shoulderPosition).normalize();
  aimRotation.setFromUnitVectors(bindDirection, wantedDirection);
  origin.getWorldQuaternion(parentRotation);
  aimRotation.multiply(parentRotation);
  origin.parent.getWorldQuaternion(parentRotation).invert();
  aimRotation.premultiply(parentRotation);
  origin.quaternion.slerp(aimRotation, weight);
  origin.updateWorldMatrix(false, true);
}

export function poseHeldTool(actor, reach, windup) {
  const { upperArm, forearm, hand } = actor.userData.characterRig || {};
  if (!upperArm || !forearm || !hand) return;
  const weight = .31 + .48 * Math.max(reach, windup);
  desiredHand.set(.35 - reach * .10, 1.04 + windup * .54 + reach * .14, -.08 - reach * .61 + windup * .23);
  actor.localToWorld(desiredHand);
  aimJoint(upperArm, forearm, desiredHand, weight);
  aimJoint(forearm, hand, desiredHand, weight);
}

export function alignHeldTool(tool, anchor, hand, grip) {
  // The imported hand origin sits at the wrist. Seat the grip in the palm.
  const knuckle = hand.getObjectByName('RightHandMiddle1');
  hand.getWorldPosition(tool.position);
  if (knuckle) tool.position.lerp(knuckle.getWorldPosition(desiredHand), .76);
  anchor.worldToLocal(tool.position);
  hand.getWorldQuaternion(toolRotation);
  anchor.getWorldQuaternion(parentRotation).invert();
  tool.quaternion.copy(parentRotation.multiply(toolRotation)).multiply(grip);
}

const rootPoint = new THREE.Vector3(), bendPoint = new THREE.Vector3(), tipPoint = new THREE.Vector3();
const axis = new THREE.Vector3(), pole = new THREE.Vector3();
const footGoal = new THREE.Vector3(), ankleRotation = new THREE.Quaternion();

// The pole determines which way the elbow or knee bends.
function solveLimb(root, joint, tip, target, weight) {
  root.getWorldPosition(rootPoint);
  joint.getWorldPosition(bendPoint);
  tip.getWorldPosition(tipPoint);
  const a = rootPoint.distanceTo(bendPoint), b = bendPoint.distanceTo(tipPoint);
  axis.subVectors(target, rootPoint);
  const length = THREE.MathUtils.clamp(axis.length(), Math.abs(a - b) + .001, a + b - .001);
  axis.normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const projection = (a * a + length * length - b * b) / (2 * length);
  bendPoint.copy(rootPoint).addScaledVector(axis, projection)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - projection * projection)));
  aimJoint(root, joint, bendPoint, weight);
  aimJoint(joint, tip, target, weight);
}

export function reachHandle(actor, target, weight, useLeft = false) {
  const rig = actor.userData.characterRig;
  const { upperArm, forearm, hand } = (useLeft ? rig?.left : rig) || {};
  if (!upperArm || !forearm || !hand || weight <= 0) return;
  pole.set(useLeft ? -.55 : .55, -1, .22).applyQuaternion(actor.quaternion);
  solveLimb(upperArm, forearm, hand, target, weight);
}

export function liftFeet(actor, treadHeight) {
  const rig = actor.userData.characterRig;
  if (!rig) return;
  for (const { hip, knee, ankle } of rig.legs) {
    if (!hip || !knee || !ankle) continue;
    ankle.getWorldPosition(footGoal);
    const floor = treadHeight(footGoal.z, footGoal.x);
    if (footGoal.y >= floor + .11) continue;
    // Leave the swing phase intact and preserve the shoe's world orientation.
    footGoal.y = floor + .11;
    ankle.getWorldQuaternion(ankleRotation);
    pole.set(0, 0, -1).applyQuaternion(actor.quaternion);
    solveLimb(hip, knee, ankle, footGoal, 1);
    ankle.parent.getWorldQuaternion(parentRotation).invert();
    ankle.quaternion.copy(parentRotation.multiply(ankleRotation));
  }
}


// Layer weight transfer and a two-leg jump over the imported walk/run cycle.
export function poseMovement(actor, dt, speed, velocity, airborne, verticalSpeed, landing) {
  const rig = actor.userData.characterRig;
  if (!rig?.spine) return;
  const lateral = velocity.x * Math.cos(actor.rotation.y) - velocity.z * Math.sin(actor.rotation.y);
  rig.bank = THREE.MathUtils.damp(rig.bank, THREE.MathUtils.clamp(lateral * .07, -.19, .19), 9, dt);
  rig.lift = THREE.MathUtils.damp(rig.lift, airborne ? 1 : 0, 17, dt);
  if (rig.clips.has('Jump')) {
    // Tuck on ascent, then extend before contact. Running jumps lead with one knee.
    const tuck = rig.lift * THREE.MathUtils.smoothstep(verticalSpeed, -5, 1);
    const reach = THREE.MathUtils.smoothstep(speed, 1, 5);
    if (tuck > .001 && (rig.name === 'Jump' || rig.name === 'Fall')) {
      rig.spine.rotateX(.16 * tuck);
      rig.head?.rotateX(-.11 * tuck);
      for (let i = 0; i < 2; i++) {
        const { hip, knee, ankle } = rig.legs[i];
        if (!hip || !knee || !ankle) continue;
        const side = i ? 1 : -1;
        footGoal.set(side * .16, .44 - side * reach * .09, .12 + side * reach * .35);
        actor.localToWorld(footGoal);
        pole.set(0, 0, -1).applyQuaternion(actor.quaternion);
        solveLimb(hip, knee, ankle, footGoal, tuck * .76);
        const arm = i ? rig : rig.left;
        if (!arm.upperArm || !arm.forearm || !arm.hand) continue;
        desiredHand.set(side * (.52 - .24 * reach), 1.25 + side * .19 * reach, -.17 - side * .36 * reach);
        actor.localToWorld(desiredHand);
        pole.set(side * .38, -.75, 1).applyQuaternion(actor.quaternion);
        solveLimb(arm.upperArm, arm.forearm, arm.hand, desiredHand, tuck * .89);
      }
    }
    rig.suit.position.y = rig.restHeight ?? 0;
    rig.suit.rotation.z = rig.bank;
    rig.head?.rotateZ(-.5 * rig.bank);
    return;
  }
  const compress = Math.sin(Math.PI * landing / .24);

  rig.suit.rotation.z = rig.bank;
  rig.suit.position.y = (rig.restHeight ?? 0) - compress * .14;
  rig.spine.rotateX(.12 * rig.lift + .27 * compress);
  rig.head?.rotateZ(-.5 * rig.bank);
  if (rig.lift < .01 && !landing) return;
  const tuck = THREE.MathUtils.smoothstep(verticalSpeed, -6, 2);
  for (let i = 0; i < 2; i++) {
    const { hip, knee, ankle } = rig.legs[i];
    if (!hip || !knee || !ankle) continue;
    const lead = i === 0;
    footGoal.set(lead ? -.14 : .14, .11 + rig.lift * (.11 + tuck * (lead ? .36 : .16)),
      (lead ? -.23 : .27) * rig.lift);
    actor.localToWorld(footGoal);
    pole.set(0, 0, -1).applyQuaternion(actor.quaternion);
    solveLimb(hip, knee, ankle, footGoal, Math.max(rig.lift, compress));
    const arm = lead ? rig.left : rig;
    if (!arm.upperArm || !arm.hand) continue;
    desiredHand.set(lead ? -.52 : .52, 1.08 + tuck * .23, lead ? .28 : -.48);
    actor.localToWorld(desiredHand);
    aimJoint(arm.upperArm, arm.forearm, desiredHand, rig.lift * .8);
    aimJoint(arm.forearm, arm.hand, desiredHand, rig.lift * .6);
  }
}
