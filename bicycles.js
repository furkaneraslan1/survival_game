import { poseCar } from './car.js';
import { districtLayout } from './generation.mjs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { selectedUrl, fitModel } from './selected-models.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { bikeStops, elevation, worldLimit } from './landscape.js';
import bicycleUrl from './unity/Assets/VillageModels/Bicycle.glb?url';

import marshUrl from './assets/meshy-marshstalker.glb?url';

export const marshStop = { x: districtLayout.city.x, z: districtLayout.city.z - 104, yaw: 0 };

function marshstalker(scene) {
  const root = new THREE.Group();
  root.name = 'Marshstalker';
  scene.add(root);
  const quad = { root, stop: marshStop, quad: true, wheels: [] };
  quad.loadFrame = async () => {
    try {
      const { scene: frame } = await new GLTFLoader().loadAsync(marshUrl);
      quad.rider = frame.getObjectByName('Rider');
      quad.rider.visible = false;
      quad.wheels = ['Front', 'Rear'].map(name => frame.getObjectByName(name));
      // Close the contact surfaces exposed when hiding the seated rider.
      const rubber = new THREE.MeshStandardMaterial({ color: 0x242521, roughness: .85 });
      const seat = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), rubber);
      seat.scale.set(.16, .066, .232);
      seat.position.set(0, .835, -.471);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .69, 10), rubber);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 1.186, .326);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(.36, .05, .72), rubber);
      deck.position.set(0, .282, -.03);
      frame.add(seat, bar, deck);
      frame.traverse(n => { if (n.isMesh) n.castShadow = n.receiveShadow = true; });
      root.add(frame);
    } catch (error) {
      console.warn('Marshstalker unavailable', error);
    }
  };
  parkBicycle(quad, marshStop.x, marshStop.z, marshStop.yaw);
  return quad;
}

export async function loadBicycles(scene) {
  const asset = await new GLTFLoader().loadAsync(bicycleUrl);
  let mountain;
  return bikeStops.map(stop => {
    const model = clone(asset.scene);
    const root = new THREE.Group();
    root.add(model);
    root.name = 'Bicycle';
    function showMountainBike() {
      // Keep the original rider timing. Both stops share one download and GPU resources.
      mountain ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(selectedUrl('T2'));
      mountain.then(({ scene }) => {
        const frame = fitModel(scene, 2.03);
        frame.rotation.y = Math.PI / 2;
        // The photogrammetry scan includes a plinth below the tyres.
        frame.position.y = -.17;
        model.visible = false;
        root.add(frame);
        root.name = 'T2';
      }).catch(error => console.warn('Mountain bike unavailable', error));
    }
    root.traverse(part => {
      if (part.isMesh) part.castShadow = part.receiveShadow = true;
    });
    scene.add(root);
    const mixer = new THREE.AnimationMixer(model);
    const actions = new Map(asset.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
    const bike = { stop, root, mixer, actions, action: null, yaw: stop.yaw, speed: 0 };
    if (stop.mountain) bike.loadFrame = showMountainBike;
    parkBicycle(bike, stop.x, stop.z, stop.yaw);
    return bike;
  }).concat(marshstalker(scene));
}

export function bicycleClip(bike, name, once = false) {
  const action = bike.actions.get(name);
  if (bike.action === action) return;
  bike.action?.stop();
  action.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
  action.clampWhenFinished = once;
  action.play();
  bike.action = action;
}

export function parkBicycle(bike, x, z, yaw) {
  bike.mixer?.stopAllAction();
  bike.action = null;
  bike.yaw = yaw;
  bike.speed = 0;
  if (bike.car) {
    bike.brake.emissive.setHex(0x400000);
    for (const w of bike.wheels) w.pivot.rotation.y = 0;
    return poseCar(bike, x, z, yaw);
  }
  bike.root.rotation.set(0, yaw + Math.PI, 0);
  bike.root.position.set(x, elevation(x, z), z);
  if (bike.quad) {
    if (bike.rider) bike.rider.visible = false;
    return;
  }
  bicycleClip(bike, 'Board', true);
  bike.mixer.update(0);
}

export function driveBicycle(bike, keys, dt, blocked) {
  const steer = Number(Boolean(keys.KeyA)) - Number(Boolean(keys.KeyD));
  const limit = keys.ShiftLeft ? 17 : 13;
  const desired = keys.KeyS ? 0 : keys.KeyW ? limit : keys.KeyR ? -3 : 0;
  bike.speed = THREE.MathUtils.damp(bike.speed, desired, keys.KeyS ? 9 : desired ? 2.8 : 4.2, dt);
  if (Math.abs(bike.speed) < .06) bike.speed = 0;
  const { position } = bike.root;
  function clear(x, z, yaw) {
    const dx = Math.sin(yaw) * .68, dz = Math.cos(yaw) * .68;
    for (const end of [0, -1, 1]) {
      const px = x + dx * end, pz = z + dz * end;
      if (Math.max(Math.abs(px), Math.abs(pz)) >= worldLimit - .5 ||
          blocked(px, pz, end ? .39 : .5, elevation(px, pz))) return false;
    }
    return true;
  }
  let turn = steer * (bike.speed < 0 ? -1 : 1) * 1.8 * dt;
  if (!clear(position.x, position.z, bike.yaw + turn)) turn = 0;
  bike.yaw += turn;
  const distance = bike.speed * dt;
  const steps = Math.ceil(Math.abs(distance) / .18);
  const dx = -Math.sin(bike.yaw), dz = -Math.cos(bike.yaw);
  for (let i = 0; i < steps; i++) {
    const x = position.x + dx * distance / steps, z = position.z + dz * distance / steps;
    if (!clear(x, z, bike.yaw)) {
      bike.speed = 0;
      break;
    }
    position.set(x, elevation(x, z), z);
    if (bike.quad) for (const wheel of bike.wheels) wheel.rotation.x += distance / steps / .263;
  }
  const { x, z } = position;
  const slope = Math.atan2(elevation(x + dx * .65, z + dz * .65) -
    elevation(x - dx * .65, z - dz * .65), 1.3);
  bike.root.rotation.set(-slope, bike.yaw + Math.PI, 0, 'YXZ');
  return turn;
}
