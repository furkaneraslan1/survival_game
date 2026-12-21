import { poseCar } from './car.js';
import { districtLayout } from './generation.mjs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { elevation, worldLimit } from './landscape.js';

import marshUrl from './assets/meshy-marshstalker.glb?url';

export const marshStop = { x: districtLayout.city.x, z: districtLayout.city.z - 104, yaw: 0 };

export function marshstalker(scene, stop = marshStop, ground = elevation) {
  const root = new THREE.Group();
  root.name = 'Marshstalker';
  scene.add(root);
  const quad = { root, stop, quad: true, wheels: [] };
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
  parkVehicle(quad, stop.x, stop.z, stop.yaw, ground);
  return quad;
}

export function parkVehicle(vehicle, x, z, yaw, ground = elevation) {
  vehicle.yaw = yaw;
  vehicle.speed = 0;
  if (vehicle.car) {
    vehicle.braking = false;
    vehicle.parkLights();
    for (const w of vehicle.wheels) w.pivot.rotation.y = 0;
    return poseCar(vehicle, x, z, yaw, ground);
  }
  vehicle.root.rotation.set(0, yaw + Math.PI, 0);
  vehicle.root.position.set(x, ground(x, z), z);
  if (vehicle.rider) vehicle.rider.visible = false;
}

export function driveQuad(vehicle, keys, dt, blocked, ground = elevation) {
  const steer = Number(Boolean(keys.KeyA)) - Number(Boolean(keys.KeyD));
  const limit = keys.ShiftLeft ? 17 : 13;
  const desired = keys.KeyS ? 0 : keys.KeyW ? limit : keys.KeyR ? -3 : 0;
  vehicle.speed = THREE.MathUtils.damp(vehicle.speed, desired, keys.KeyS ? 9 : desired ? 2.8 : 4.2, dt);
  if (Math.abs(vehicle.speed) < .06) vehicle.speed = 0;
  const { position } = vehicle.root;
  function clear(x, z, yaw) {
    const dx = Math.sin(yaw) * .68, dz = Math.cos(yaw) * .68;
    for (const end of [0, -1, 1]) {
      const px = x + dx * end, pz = z + dz * end;
      if (Math.max(Math.abs(px), Math.abs(pz)) >= (vehicle.limit ?? worldLimit) - .5 ||
          blocked(px, pz, end ? .39 : .5, ground(px, pz))) return false;
    }
    return true;
  }
  let turn = steer * (vehicle.speed < 0 ? -1 : 1) * 1.8 * dt;
  if (!clear(position.x, position.z, vehicle.yaw + turn)) turn = 0;
  vehicle.yaw += turn;
  const distance = vehicle.speed * dt;
  const steps = Math.ceil(Math.abs(distance) / .18);
  const dx = -Math.sin(vehicle.yaw), dz = -Math.cos(vehicle.yaw);
  for (let i = 0; i < steps; i++) {
    const x = position.x + dx * distance / steps, z = position.z + dz * distance / steps;
    if (!clear(x, z, vehicle.yaw)) {
      vehicle.speed = 0;
      break;
    }
    position.set(x, ground(x, z), z);
    if (vehicle.quad) for (const wheel of vehicle.wheels) wheel.rotation.x += distance / steps / .263;
  }
  const { x, z } = position;
  const slope = Math.atan2(ground(x + dx * .65, z + dz * .65) -
    ground(x - dx * .65, z - dz * .65), 1.3);
  vehicle.root.rotation.set(-slope, vehicle.yaw + Math.PI, 0, 'YXZ');
  return turn;
}
