import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { elevation, worldLimit } from './landscape.js';

const wheelRadius = .39;

// Shared geometry keeps the tread and spokes to one draw call each per wheel.
function radialBars(count, radius, width, height, depth) {
  const bars = Array.from({ length: count }, (_, i) =>
    new THREE.BoxGeometry(width, height, depth)
      .translate(0, radius, 0).rotateX(i * 2 * Math.PI / count));
  return mergeGeometries(bars);
}

export function createCar(scene, stop) {
  const root = new THREE.Group();
  root.name = 'Ranger';
  scene.add(root);
  const paint = color => new THREE.MeshStandardMaterial({ color, roughness: .54, metalness: .24 });
  const body = paint(0xc85a23), steel = paint(0x353933), trim = paint(0xa9aaa0);
  const rubber = paint(0x181a19), glass = paint(0x19303b), roof = paint(0xe4d9b9);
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
    lamps.emissive.setHex(on ? 0xffdfa2 : 0);
    lamps.emissiveIntensity = 3;
  }
  function parkLights() {
    setHeadlights(false);
    setRearLights(false, false);
    rear.visible = false;
  }
  const cube = new THREE.BoxGeometry();
  function part(material, x, y, z, w, h, d, radius = 0) {
    const mesh = new THREE.Mesh(radius ? new RoundedBoxGeometry(w,h,d,2,radius) : cube, material);
    if (!radius) mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }
  // Local +Z points towards the hood.
  part(steel,0,.48,0,1.66,.36,3.94,.08);
  part(body,0,.81,0,1.88,.64,4.12,.12);
  part(glass,0,1.37,-.39,1.73,.66,2.94,.14);
  part(roof,0,1.72,-.41,1.84,.14,3,.07);
  const hood = part(body,0,1.12,1.54,1.76,.11,.94,.05);
  part(rubber,0,.86,2.06,1.1,.32,.06);
  for (const y of [.77,.86,.95]) part(trim,0,y,2.1,1,.025,.02);
  part(roof,0,.74,-2.075,.5,.14,.03);
  part(rubber,0,1.22,-1.88,.66,.04,.035).rotation.z = .13;
  const wheels = [];
  const tread = radialBars(22, wheelRadius - .012, .32, .024, .064);
  const spokes = radialBars(5, .137, .022, .163, .044);
  const treadRubber = paint(0x363835);
  const rim = new THREE.TorusGeometry(.216, .016, 6, 32).rotateY(Math.PI / 2);
  for (const side of [-1,1]) {
    part(steel,0,.48,side*2.04,1.95,.22,.22,.05);
    part(lamps,.73*side,.86,2.055,.32,.23,.065,.03);
    const beam = new THREE.SpotLight(0xffedcf, 260, 44, .36, .73, 1.5);
    beam.position.set(.73*side, .86, 2.13);
    beam.target.position.set(1.65*side, 0, 18);
    headlights.add(beam, beam.target);
    part(brake,.76*side,.91,-2.058,.23,.25,.07,.03);
    part(reverse,.76*side,.715,-2.058,.23,.105,.07,.018);
    part(steel,.64*side,1.83,-.4,.06,.08,2.58);
    part(steel,1.01*side,1.23,.84,.27,.15,.14,.04);
    part(steel,.94*side,.64,0,.06,.1,3.84);
    for (const z of [-1.75,-.94,.08,.98]) part(body,.84*side,1.38,z,.09,.59,.1);
    for (const z of [-.81,.22]) part(steel,.95*side,1,z,.04,.05,.19);
    for (const axle of [-1,1]) {
      const pivot = new THREE.Group(), wheel = new THREE.Group();
      pivot.position.set(.92*side,wheelRadius,axle*1.32);
      root.add(pivot);
      pivot.add(wheel);
      wheels.push({ pivot, wheel, front: axle > 0 });
      part(steel,.92*side,.8,axle*1.32,.23,.12,.95,.05);
      for (const [radius,width,mat] of [[.374,.3,rubber],[.218,.31,steel],[.068,.36,trim]]) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,width,24),mat);
        disc.rotation.z = Math.PI/2;
        disc.castShadow = true;
        wheel.add(disc);
      }
      const face = new THREE.Mesh(spokes, trim);
      const ring = new THREE.Mesh(rim, trim);
      face.position.x = ring.position.x = side * .17;
      wheel.add(face, ring, new THREE.Mesh(tread, treadRubber));
    }
  }
  function setCondition(value) {
    const hp = THREE.MathUtils.clamp(Math.round(value), 0, 100);
    const dent = 1 - hp / 100;
    hood.rotation.x = .26 * dent;
    hood.position.y = 1.12 + .08 * dent;
    body.color.setHex(0xc85a23).multiplyScalar(1 - .62 * dent);
    this.condition = hp;
  }
  return { root, stop, car:true, condition:100, setCondition, wheels, brake, reverse, headlights, setHeadlights, parkLights, setRearLights, rear, speed:0, yaw:stop.yaw };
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

function obstruction(x,z,yaw,blocked,ground) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  let previousLeft, previousRight;
  // Compare adjacent samples, not bumper height against the centre.
  // Allow continuous grades up to about 45 degrees but reject sheer banks.
  for (const along of [-1.47,-.49,.49,1.47]) {
    let left;
    for (const across of [-.47,.47]) {
      const px = x + dx*along + dz*across, pz = z + dz*along - dx*across;
      if (Math.max(Math.abs(px),Math.abs(pz)) >= worldLimit-.7) return 'boundary';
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
    const hit = obstruction(x,z,yaw,blocked,ground);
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
