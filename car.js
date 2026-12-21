import * as THREE from 'three';
import { buildRanger } from './ranger-model.js';
import { elevation, worldLimit } from './landscape.js';

const wheelRadius = .39;

export function createCar(scene, stop) {
  const root = new THREE.Group();
  root.name = 'Ranger';
  scene.add(root);
  const paint = color => new THREE.MeshStandardMaterial({ color, roughness: .54, metalness: .24 });
  const brake = paint(0xb20f06), lamps = paint(0xffedbf);
  const reverse = paint(0x939a9e);
  const headlights = new THREE.Group();
  headlights.visible = false;
  root.add(headlights);
  // Keep one rear beam while driving so braking doesn't recompile scene shaders.
  const rear = new THREE.SpotLight(0xff210b, 0, 8, 1.05, .82, 1.6);
  rear.position.set(0, .84, -2.16);
  rear.target.position.set(0, 0, -5);
  rear.visible = false;
  root.add(rear, rear.target);
  function setRearLights(braking, reversing) {
    brake.emissive.setHex(braking ? 0xff1907 : headlights.visible ? 0x970800 : 0);
    brake.emissiveIntensity = braking ? 3 : 1;
    reverse.emissive.setHex(reversing ? 0xeaf5ff : 0);
    reverse.emissiveIntensity = 2;
    rear.color.setHex(reversing ? 0xeaf5ff : 0xff210b);
    rear.intensity = reversing ? 17 : braking ? 7 : headlights.visible ? .7 : 0;
  }
  function setHeadlights(on) {
    headlights.visible = on;
    for (const glow of lamps.userData.halos) glow.visible = on;
    lamps.emissive.setHex(on ? 0xffdfa2 : 0);
    lamps.emissiveIntensity = 3;
  }
  function parkLights() {
    setHeadlights(false);
    setRearLights(false, false);
    rear.visible = false;
  }
  const { wheels, weather, reflect } = buildRanger(root, brake, reverse, lamps);
  for (const side of [-1,1]) {
    const beam = new THREE.SpotLight(0xffedcf, 260, 44, .36, .73, 1.5);
    beam.position.set(.715*side, .866, 2.18);
    beam.target.position.set(1.65*side, 0, 18);
    headlights.add(beam, beam.target);
  }
  function setCondition(value) {
    const hp = THREE.MathUtils.clamp(Math.round(value), 0, 100);
    weather(1 - hp / 100);
    this.condition = hp;
  }
  return { root, stop, car:true, condition:100, setCondition, reflect, wheels, brake, reverse, headlights, setHeadlights, parkLights, setRearLights, rear, speed:0, yaw:stop.yaw };
}

// Sample both axles across the track, so a cross-slope also rolls the chassis.
export function poseCar(car, x, z, yaw, ground = elevation) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const sample = (along, side) => ground(x - dx*along - dz*side, z - dz*along + dx*side);
  const fl = sample(1.32,-.92), fr = sample(1.32,.92);
  const rl = sample(-1.32,-.92), rr = sample(-1.32,.92);
  const pitch = Math.atan2(fl + fr - rl - rr, 5.28);
  const roll = Math.atan2(fr + rr - fl - rl, 3.68);
  car.root.position.set(x, Math.max((fl+fr+rl+rr)/4, ground(x,z)-.22), z);
  car.root.rotation.set(-pitch,yaw+Math.PI,roll,'YXZ');
  car.yaw = yaw;
}

function obstruction(x,z,yaw,blocked,ground,limit = worldLimit) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  let previousLeft, previousRight;
  // Compare adjacent samples, not bumper height against the centre.
  // Allow continuous grades up to about 45 degrees but reject sheer banks.
  for (const along of [-1.47,-.49,.49,1.47]) {
    let left;
    for (const across of [-.47,.47]) {
      const px = x + dx*along + dz*across, pz = z + dz*along - dx*across;
      if (Math.max(Math.abs(px),Math.abs(pz)) >= limit-.7) return 'boundary';
      const h = ground(px,pz);
      const previous = across < 0 ? previousLeft : previousRight;
      if ((previous !== undefined && Math.abs(h-previous) > 1) ||
          (across > 0 && Math.abs(h-left) > .94)) return 'bank';
      if (across < 0) left = previousLeft = h;
      else previousRight = h;
      const hit = blocked(px,pz,.68,h);
      if (hit) return hit;
    }
  }
  return null;
}

export function carClear(x,z,yaw,blocked) {
  return !obstruction(x,z,yaw,blocked,elevation);
}

export function driveCar(car,keys,dt,blocked,onImpact,ground = elevation,onTravel) {
  const both = keys.KeyW && keys.KeyS;
  const desired = both ? 0 : keys.KeyW ? 26 : keys.KeyS ? -6 : 0;
  // Stop before engaging the opposite gear, even on a long frame.
  const braking = both || desired * car.speed < 0;
  const target = braking || !car.condition ? 0 : desired * (.55 + .45 * car.condition/100);
  const rate = braking ? 15 : target ? 6 : 2.8;
  car.speed += THREE.MathUtils.clamp(target-car.speed,-rate*dt,rate*dt);
  car.rear.visible = true;
  const steer = Number(!!keys.KeyA)-Number(!!keys.KeyD);
  const angle = steer*.54/(1+Math.abs(car.speed)*.084);
  for (const w of car.wheels) if (w.front) w.pivot.rotation.y = angle;
  const distance = car.speed*dt, steps = Math.max(1,Math.ceil(Math.abs(distance)/.16));
  const stride = distance/steps, turn = stride*Math.tan(angle)/2.64;
  const initial = car.yaw;
  for (let i=0; i<steps && stride; i++) {
    const yaw = car.yaw+turn;
    const x = car.root.position.x-Math.sin(yaw)*stride;
    const z = car.root.position.z-Math.cos(yaw)*stride;
    const hit = obstruction(x,z,yaw,blocked,ground,car.limit);
    if (hit) {
      const speed = Math.abs(car.speed);
      car.speed = 0;
      // A held throttle against a wall must not cause repeated damage.
      if (speed >= 2 && hit !== 'boundary' && hit !== 'water') {
        const damage = Math.ceil(speed * speed / 8);
        car.setCondition(car.condition - damage);
        onImpact?.(hit, speed, damage);
      }
      break;
    }
    poseCar(car,x,z,yaw,ground);
    onTravel?.(car);
    // Each axle rolls along its own arc. Blocked steps never turn the tyres.
    for (const { wheel, pivot, front } of car.wheels) {
      const travel = stride - pivot.position.x * turn;
      wheel.rotation.x += travel / (wheelRadius * (front ? Math.cos(angle) : 1));
    }
    if (!car.condition) { car.speed = 0; break; }
  }
  car.braking = braking;
  car.setRearLights(braking, car.speed < 0);
  return car.yaw-initial;
}
