import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { selectedUrl, fitModel } from './selected-models.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { bikeStops, elevation, worldLimit } from './landscape.js';
import bicycleUrl from './unity/Assets/VillageModels/Bicycle.glb?url';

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
  });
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
  bike.mixer.stopAllAction();
  bike.action = null;
  bike.yaw = yaw;
  bike.speed = 0;
  bike.root.rotation.set(0, yaw + Math.PI, 0);
  bike.root.position.set(x, elevation(x, z), z);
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
  }
  const { x, z } = position;
  const slope = Math.atan2(elevation(x + dx * .65, z + dz * .65) -
    elevation(x - dx * .65, z - dz * .65), 1.3);
  bike.root.rotation.set(-slope, bike.yaw + Math.PI, 0, 'YXZ');
  return turn;
}
