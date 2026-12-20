import * as THREE from 'three';
import { stationModel, stationTexture } from './station-studies.js';

export const platformY = -12;
export const platformOffset = -13.5;
export const streetTop = 5;
export const streetFoot = -10;
export const railStairs = [12, 24, 36, 48];
export const platformWidth = 8;
export const halfStation = 8.4;
export const transferNorth = 6;
const edge = platformWidth / 2;
const railDrop = 1.19;
// The MT11 mesh is 56 m long. Its south wall meets the original landing.
const centerNorth = 26.9;
export const stationLength = centerNorth + 27.5;
export const stations = [
  { x: -112, z: -318, code: 'M1' },
  { x: 112, z: -222, code: 'M2' },
  { x: 16, z: -254, code: 'M3' },
];
export function stationAt(position) {
  if (!underground(position)) return;
  return stations.find(s => Math.abs(position.x - s.x) < halfStation + .2 &&
    position.z <= s.z + streetTop && position.z >= s.z + platformOffset - stationLength - .2);
}
export function transfers(stop) {
  return stations.filter(s => s !== stop);
}

export function metroStair(x, z, y = 0) {
  // The sidewalk behind the railing sits above the enclosed half of the flight.
  const start = y >= -.5 ? -2 : streetFoot;
  return stations.find(s => Math.abs(x - s.x) < 1.7 && z >= s.z + start && z <= s.z + streetTop);
}

// The same plan is used for the street opening, walking surface and camera.
export function metroFloor(x, z, y) {
  const stair = metroStair(x, z, y);
  if (stair) return platformY * (stair.z + streetTop - z) / (streetTop - streetFoot);
  if (y > -7) return null;
  for (const stop of stations) {
    const dx = x - stop.x, north = stop.z + platformOffset - z;
    if (Math.abs(dx) < 1.7 && north >= platformOffset - streetFoot && north < -1) return platformY;
    if (north < -1 || north > stationLength || Math.abs(dx) > halfStation) continue;
    const distance = Math.abs(dx) - edge;
    if (distance <= 0) return platformY;
    if (railStairs.some(mid => Math.abs(north - mid) < 1.15)) {
      return platformY - railDrop * Math.min(1, distance / 1.89);
    }
    return platformY - railDrop;
  }
  return null;
}

export function underground(position) {
  return position.y < -7 || (position.y < -.01 && !!metroStair(position.x, position.z, position.y));
}

function sign(label, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 78px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(label, 256, 92);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map });
}

export function addMetro(scene, context) {
  const { box, solidBounds, mapBuildings, placeLoot, batchFurniture } = context;
  const steel = new THREE.MeshStandardMaterial({ color: 0x263d42 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x827e74 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe1ad42, emissive: 0x453110 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffefb2 });
  const tile = stationTexture('tiles').clone();
  tile.repeat.set(4.375, 3);
  tile.needsUpdate = true;
  const lining = new THREE.MeshStandardMaterial({ color: 0xc0d1c0, map: tile });
  const enamel = new THREE.MeshStandardMaterial({ color: 0x106763 });
  let hall;
  stations.forEach((stop, index) => {
    const { x, z, code } = stop;
    const entry = new THREE.Group();
    entry.position.set(x, 0, z);
    scene.add(entry);
    mapBuildings.push({ x, z: z + streetTop, metro: code, width: 6, depth: 6, enterable: true });
    function piece(dx, y, dz, w, h, d, material) {
      box(w, h, d, material, dx, y, dz, entry);
      solidBounds(x + dx, y, z + dz, w, h, d);
    }
    // Only the guarded stair opening breaks the pavement.
    piece(0, .53, -2.11, 4.1, 1.04, .22, stone);
    box(4.17, .1, .27, steel, 0, 1.08, -2.11, entry);
    for (const side of [-1, 1]) {
      piece(side * 1.91, -6.05, -3.75, .42, 12.1, 17.5, lining);
      box(.035, .39, 17.2, enamel, side * 1.69, -5.61, -4.3, entry).rotation.x = -.675;
      piece(side * 1.91, .53, 1.45, .42, 1.04, 7.1, stone);
      box(.46, .1, 7.15, steel, side * 1.91, 1.08, 1.45, entry);
      box(.15, .14, 19.2, yellow, side * 1.52, -5, -2.5, entry).rotation.x = -.675;
      for (let i = 0; i <= 5; i++) {
        box(.12, 1, .12, steel, side * 1.52, .48 - i * 2.4, 5 - i * 3, entry);
      }
    }
    const steps = 60;
    for (let j = 0; j < steps; j++) {
      const dz = streetTop - (j + .5) * .25;
      box(3.44, .28, .255, stone, 0, -.2 * j - .21, dz, entry);
      box(3.42, .02, .045, j % 5 ? steel : yellow, 0, -.2 * j - .065, dz - .1, entry);
    }
    box(3.44, .2, 2.6, stone, 0, platformY - .1, -11.29, entry);
    box(3.44, .16, 10, stone, 0, -.1, -7, entry);
    // A solid ceiling below the pavement prevents a camera looking through the street.
    solidBounds(x, -.03, z - 7, 3.4, .16, 10);
    // Close the shaft above the doorway. The vault starts at the south landing.
    piece(0, -4.5, -12.42, 3.44, 9, .22, stone);
    piece(0, -1.05, -2.06, 3.44, 2.1, .18, steel);
    box(3.43, .23, 10.35, steel, 0, -5.09, -6, entry).rotation.x = -.675;
    for (let j = 0; j < 10; j++) {
      const dz = -2.4 - j * .8;
      const ceiling = (dz - streetTop) * .8 + 3.65;
      solidBounds(x, ceiling + .4, z + dz, 3.44, .8, .81);
      if (j % 3 === 0) box(2.5, .06, .15, lamp, 0, ceiling - .18, dz, entry).rotation.x = -.675;
    }
    piece(0, -8.45, -11.25, 3.44, 1.1, 2.6, steel);
    batchFurniture(entry);
    stop.entry = entry;

    const platform = new THREE.Group();
    const az = z + platformOffset;
    platform.position.set(x, platformY, az);
    platform.visible = false;
    scene.add(platform);
    const block = (dx, y, north, w, h, d) =>
      solidBounds(x + dx, platformY + y, az - north, w, h, d);
    block(0, 2.5, stationLength + .15, 17, 8, .3);
    block(0, 5.5, -.95, 3.4, 5.02, .3);
    for (const side of [-1, 1]) {
      block(side * 5.4, 2.5, -.95, 7.4, 9, .3);
      block(side * 8.6, 2.5, centerNorth, .36, 9, 56);
      for (const north of railStairs) {
        for (let j = 0; j < 7; j++) {
          const h = railDrop * (7 - j) / 7;
          const dx = side * (edge + (j + .5) * .27);
          box(.274, h, 2.3, steel, dx, h / 2 - railDrop, -north, platform);
          box(.052, .022, 2.3, yellow, dx + side * .104, h - railDrop + .008, -north, platform);
        }
      }
      const north = side < 0 ? 17 : 43;
      const dx = side * 7.82;
      box(.82, .86, 1.65, steel, dx, .43 - railDrop, -north, platform);
      box(.86, .07, 1.7, stone, dx, .895 - railDrop, -north, platform);
      box(.04, .08, 1.54, yellow, dx - side * .415, .71 - railDrop, -north, platform);
      block(dx, .46 - railDrop, north, .84, .92, 1.65);
      const type = side < 0 ? 'medkit' : index === 0 ? 'smallPack' : index === 1 ? 'axe' : 'water';
      placeLoot(type, x + dx - side * .16, az - north, platformY - railDrop + .94,
        type === 'axe' ? 'KIT2' : type === 'water' ? 'L9' : undefined, .34);
    }
    for (let j = -4; j <= 4; j++) {
      const north = centerNorth - j * 6;
      for (const side of [-1, 1]) block(side * 2.55, 3.2, north, .7, 7, .7);
      if (j % 2) block(-1.15, .47, north - 1, 2.62, 1, .59);
      if (j % 2 === 0 && j !== -4) block(0, 3.06, north, 4.49, .86, .24);
    }
    transfers(stop).forEach((dest, i) => {
      const dx = i ? 1.65 : -1.65;
      const panel = sign('E   ' + dest.code, '#135777');
      box(1.46, .48, .12, panel, dx, 2.24, -transferNorth, platform);
      box(.04, 2.45, .04, steel, dx, 3.7, -transferNorth, platform);
      block(dx, 2.24, transferNorth, 1.46, .48, .12);
    });
    batchFurniture(platform);
    // Cloned stops share all batched geometry and textures, including the vault.
    stop.loadHall = () => {
      hall ??= stationModel('MT11');
      const model = hall.clone();
      model.position.z = -centerNorth;
      platform.add(model);
      stop.loadHall = null;
    };
    for (const north of [6, 18, 30, 42, 52]) {
      const light = new THREE.PointLight(0xbce9ee, 26, 11);
      light.position.set(0, 3.45, -north);
      platform.add(light);
    }
    stop.platform = platform;
    stop.ready = true;
  });
}

export function metroAction(position) {
  const stop = stationAt(position);
  if (!stop || Math.abs(position.y - platformY) > .4) return;
  const dx = position.x - stop.x, north = stop.z + platformOffset - position.z;
  if (Math.abs(north - transferNorth) < 1.35 && Math.abs(Math.abs(dx) - 1.65) < 1.18) {
    return { key: 'metroRide', other: transfers(stop)[Number(dx > 0)] };
  }
}

export function showPlatform(position) {
  const current = stationAt(position);
  for (const stop of stations) {
    if (!stop.platform) continue;
    stop.entry.visible = Math.hypot(position.x - stop.x, position.z - stop.z) < 150;
    const nearby = Math.hypot(position.x - stop.x, position.z - stop.z) < 32;
    if (nearby || current === stop) stop.loadHall?.();
    stop.platform.visible = current === stop;
  }
}
