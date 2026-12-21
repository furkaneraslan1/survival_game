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
  lamps.emissive.setHex(0xffdfa2);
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
  part(body,0,1.12,1.54,1.76,.11,.94,.05);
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
    part(brake,.76*side,.85,-2.058,.23,.37,.07,.03);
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
  return { root, stop, car:true, wheels, brake, speed:0, yaw:stop.yaw };
}

export function poseCar(car, x, z, yaw) {
  const dx = Math.sin(yaw)*1.32, dz = Math.cos(yaw)*1.32;
  const front = elevation(x-dx,z-dz), rear = elevation(x+dx,z+dz);
  car.root.position.set(x,(front+rear)/2,z);
  car.root.rotation.set(-Math.atan2(front-rear,2.64),yaw+Math.PI,0,'YXZ');
  car.yaw = yaw;
}

export function carClear(x,z,yaw,blocked) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  for (const along of [-1.47,-.49,.49,1.47]) {
    for (const across of [-.47,.47]) {
      const px = x + dx*along + dz*across, pz = z + dz*along - dx*across;
      const h = elevation(px,pz);
      if (Math.max(Math.abs(px),Math.abs(pz)) >= worldLimit-.7 ||
          Math.abs(h-elevation(x,z)) > 1 || blocked(px,pz,.68,h)) return false;
    }
  }
  return true;
}

export function driveCar(car,keys,dt,blocked) {
  const both = keys.KeyW && keys.KeyS;
  const desired = both ? 0 : keys.KeyW ? 26 : keys.KeyS ? -6 : 0;
  // Stop before engaging the opposite gear, even on a long frame.
  const braking = both || desired * car.speed < 0;
  const target = braking ? 0 : desired;
  const rate = braking ? 15 : target ? 6 : 2.8;
  car.speed += THREE.MathUtils.clamp(target-car.speed,-rate*dt,rate*dt);
  car.brake.emissive.setHex(braking ? 0xff1608 : 0x400000);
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
    if (!carClear(x,z,yaw,blocked)) {
      car.speed = 0;
      break;
    }
    poseCar(car,x,z,yaw);
    // Each axle rolls along its own arc. Blocked steps never turn the tyres.
    for (const { wheel, pivot, front } of car.wheels) {
      const travel = stride - pivot.position.x * turn;
      wheel.rotation.x += travel / (wheelRadius * (front ? Math.cos(angle) : 1));
    }
  }
  return car.yaw-initial;
}
