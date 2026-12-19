import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import survivorUrl from './unity/Assets/Characters/Survivor.glb?url';
import zombieUrl from './unity/Assets/Characters/Zombie.glb?url';
import zombieMedicUrl from './unity/Assets/Characters/ZombieMedic.glb?url';

const canonical = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');
const clipNames = {
  idle: 'Idle', zombieidle: 'Idle',
  walk: 'Walk', zombieshamble: 'Walk',
  run: 'Run', stab: 'Stab', slash: 'Slash', death: 'Death',
  ride: 'Ride', board: 'Board', alight: 'Alight',
  idleattack: 'Idle_Attack', zombieattack: 'Idle_Attack',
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

export async function loadCharacterKit() {
  const loader = new GLTFLoader();
  return Promise.all([survivorUrl, zombieUrl, zombieMedicUrl].map(async url => {
    try {
      return await loader.loadAsync(url);
    } catch (error) {
      console.warn('Character model unavailable', error);
      return null;
    }
  }));
}

export function addCharacterModel(actor, gltf, zombie) {
  if (!gltf) return;
  actor.traverse(node => { if (node.isMesh) node.visible = false; });
  const model = clone(gltf.scene);
  const suit = new THREE.Group();
  suit.rotation.y = zombie ? 0 : Math.PI;
  suit.add(model);
  actor.add(suit);
  let hand, knife, upperArm, forearm;
  const left = {};
  const legs = [{}, {}];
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
  const rig = { mixer, clips, model, hand, knife, upperArm, forearm, left, legs, active: null, name: '', oneShot: false };
  actor.userData.characterRig = rig;
  playCharacterClip(actor, 'Idle');
  mixer.update(.12);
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
  }
}

export function playCharacterClip(actor, name, once = false, speed = 1) {
  const rig = actor.userData.characterRig;
  const clip = rig?.clips.get(name);
  if (!clip || (!once && rig.name === name && rig.active?.isRunning())) return;
  const action = rig.mixer.clipAction(clip);
  // Vehicle and rider must sample the same pose even when pedalling stops.
  const cycling = ['Ride', 'Board', 'Alight'].includes(name);
  if (cycling) rig.mixer.stopAllAction();
  const gait = ['Walk', 'Run'].includes(name);
  const previousGait = ['Walk', 'Run'].includes(rig.name);
  const phase = gait && previousGait ? rig.active.time / rig.active.getClip().duration : 0;
  const blend = gait && previousGait ? .19 : once ? .075 : .14;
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

export function updateCharacterModel(actor, dt, moving, running = false, cadence = 1) {
  const rig = actor.userData.characterRig;
  if (!rig) return false;
  if (!rig.oneShot || !rig.active?.isRunning()) {
    const sprint = running && rig.clips.has('Run');
    playCharacterClip(actor, moving ? (sprint ? 'Run' : 'Walk') : 'Idle');
    if (moving) rig.active.setEffectiveTimeScale(cadence * (running && !sprint ? 1.65 : 1));
  }
  rig.mixer.update(dt);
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
  anchor.worldToLocal(hand.getWorldPosition(tool.position));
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
    const floor = treadHeight(footGoal.z);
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
