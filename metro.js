import * as THREE from 'three';
import { selectedUrl, fitModel } from './selected-models.js';
import { streamModel } from './streaming.js';

// M3 follows the long axis of the selected M1 asset. Positive distances run north
// from the bottom landing.
export const central = { x: 16, z: -254, code: 'M3' };
export const centralLength = 64;
export function stationAt(position) {
  if (!underground(position)) return;
  return stations.find(s => Math.abs(position.x - s.x) < (s === central ? 6 : trackHalf + 1) &&
    Math.abs(position.z - s.z) < (s === central ? centralLength - platformOffset + 1 : 24));
}

export const stations = [
  { x: -112, z: -318, code: 'M1' },
  { x: 112, z: -222, code: 'M2' },
  central,
];
export const platformY = -12;
export const platformOffset = -13.5;
export const railStairs = [-17, 0, 17];
export const trackHalf = 57;
export const streetTop = 5;
export const streetFoot = -10;
const railDrop = 1.21;
const edge = 1.54;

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
    if (stop === central) {
      if (north >= -1.15 && north <= centralLength && dx >= -1.6 && dx <= 2.2) return platformY;
      continue;
    }
    if (Math.abs(dx) <= 26 && north >= -1.14 && north <= edge) return platformY;
    if (Math.abs(dx) <= trackHalf && north >= edge && north <= 5.72) {
      if (railStairs.some(mid => Math.abs(dx - mid) < 1.15)) {
        return platformY - railDrop * Math.min(1, (north - edge) / 2.1);
      }
      return platformY - railDrop;
    }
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

// Open only the rear wall where the staircase joins the imported platform.
// Material copies keep each cut local to its own station.
function openPassage(model, x, z) {
  model.updateWorldMatrix(true, true);
  const doorway = new THREE.Box3(
    new THREE.Vector3(x - 1.68, platformY + .03, z + .98),
    new THREE.Vector3(x + 1.68, Infinity, Infinity)
  );
  const bounds = new THREE.Box3();
  const planes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -x - 1.68),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), x - 1.68),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), z + .98),
    new THREE.Plane(new THREE.Vector3(0, -1, 0), platformY + .03),
  ];
  const copies = new Map();
  function cut(material) {
    if (!copies.has(material)) {
      const copy = material.clone();
      copy.clippingPlanes = planes;
      copy.clipIntersection = true;
      copies.set(material, copy);
    }
    return copies.get(material);
  }
  model.traverse(node => {
    if (!node.isMesh) return;
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    bounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);
    if (!bounds.intersectsBox(doorway)) return;
    node.material = Array.isArray(node.material) ? node.material.map(cut) : cut(node.material);
  });
  return () => copies.forEach(copy => copy.dispose());
}

function centralPlatform(stop, group, { box, solidBounds, placeChest, placeLoot, batchFurniture }, { steel, lamp }) {
  const { x, z } = group.position;
  function part(dx, y, north, w, h, d, material, solid = false) {
    box(w, h, d, material, dx, y, -north, group);
    if (solid) solidBounds(x + dx, platformY + y, z - north, w, h, d);
  }
  for (const side of [-1, 1]) {
    part(side * 3.85, 1.5, -1, 4.35, 3.4, .25, steel, true);
  }
  part(0, 1, centralLength, 13, 5, .32, steel, true);
  part(0, 3.14, 32, 13, .3, 67, steel, true);
  part(0, -.13, 31.5, 12, .24, 65, steel);
  part(0, 2.46, -1, 3.44, 1.05, .24, steel, true);
  box(2.6, .5, .07, sign('↑  M3', '#17614b'), 0, 2.4, .8, group).rotation.y = Math.PI;
  solidBounds(x - 3.5, platformY + 1.5, z - 31.5, 3.8, 3, 65);
  solidBounds(x + 4, platformY + 1.5, z - 31.5, 3.6, 3, 65);
  for (const [i, target] of stations.slice(0, 2).entries()) {
    const north = 6 + i * 7;
    box(1.9, .46, .08, sign('→  ' + target.code, '#135777'), 1.12, 2.36, -north, group);
    part(1.1, .055, north, 1.8, .04, .15, lamp);
  }
  part(1.65, .4, 52, .77, .8, 1.25, steel, true);
  placeLoot('water', x + 1.65, z - 52, platformY + .82, 'L8', .57);
  batchFurniture(group);

  // Trim the closed ends, leaving the original carriage and platform intact.
  streamModel(selectedUrl('M1'), x, z - 32, 46, source => {
    const model = fitModel(source, 112);
    model.position.set(0, -1.2, -51);
    const copies = new Map();
    const planes = [new THREE.Plane(new THREE.Vector3(0, 0, -1), z + 1),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), centralLength - z)];
    model.traverse(node => {
      if (!node.isMesh) return;
      if (!copies.has(node.material)) {
        const material = node.material.clone();
        material.clippingPlanes = planes;
        copies.set(node.material, material);
      }
      node.material = copies.get(node.material);
    });
    group.add(model);
    stop.model = model;
    stop.ready = true;
    return () => {
      group.remove(model);
      copies.forEach(m => m.dispose());
      stop.model = null;
      stop.ready = false;
    };
  }, 0, 32);

  placeChest(x + 1.5, z - 10, platformY + .04, ['knife'], -Math.PI / 2);
  placeChest(x + 1.5, z - 37, platformY + .04, ['food', 'largePack'], -Math.PI / 2);

}

export function addMetro(scene, context) {
  const { box, solidBounds, mapBuildings, placeChest, placeLoot, batchFurniture } = context;
  const steel = new THREE.MeshStandardMaterial({ color: 0x263d42 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x827e74 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe1ad42, emissive: 0x453110 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffefb2 });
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
      piece(side * 1.91, -6.05, -3.75, .42, 12.1, 17.5, stone);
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
    // Close the shaft above the doorway. The imported wall is cut up to the roof.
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
    if (stop === central) {
      centralPlatform(stop, platform, context, { steel, lamp });
      stop.platform = platform;
      return;
    }
    const lining = new THREE.MeshBasicMaterial({ color: 0x171b1e, side: THREE.BackSide });
    box(190, 13, 32, lining, -15, 3, -7, platform);
    const exit = sign('↑  ' + code, '#17614b');
    const up = sign('↑', '#17614b');
    const other = stations[1 - index];
    const train = sign('→  ' + other.code, '#135777');
    box(2.9, .52, .08, exit, 0, 2.4, 1, platform).rotation.y = Math.PI;
    box(2, .5, .06, train, 10, 1.65, 1.04, platform).rotation.y = Math.PI;
    box(2, .04, .12, lamp, 10, .03, .8, platform);
    box(2, .5, .06, sign('←  M3', '#135777'), -10, 1.65, 1.04, platform).rotation.y = Math.PI;
    box(2, .04, .12, lamp, -10, .03, .8, platform);
    for (const side of [-1, 1]) {
      solidBounds(x + side * 13.84, platformY + 1.7, az + 1.28, 24.32, 3.5, .18);
      solidBounds(x + side * 26, platformY + 1.7, az, .24, 3.5, 3);
      // The rock wall closes in where the platform ends.
      solidBounds(x + side * (trackHalf + 26) / 2, platformY + 1, az - 1.76, trackHalf - 26, 5, .38);
      box(.26, 5, 4.6, steel, side * trackHalf, 1, -3.68, platform);
      solidBounds(x + side * trackHalf, platformY + 1, az - 3.68, .26, 5, 4.6);
      for (let i = 0; i < 4; i++) {
        const dx = side * (29 + i * 8);
        box(2.8, .1, .16, lamp, dx, 2.75, -3.75, platform);
        box(.28, 4, .24, yellow, dx, .77, -1.85, platform);
        solidBounds(x + dx, platformY + .77, az - 1.85, .28, 4, .24);
      }
    }
    for (const dx of [21.55, 11.96, 2.37, -7.22, -16.81]) {
      solidBounds(x + dx, platformY + 1.7, az - .78, .68, 3.5, .52);
    }
    solidBounds(x, platformY + 2.94, az, 52, .22, 2.95);
    solidBounds(x, platformY + 1, az - 6, 115, 5, .3);
    // Back the single-sided platform lip and track bed when seen from below.
    box(52, 1.22, .18, steel, 0, -.64, -1.46, platform);
    box(114, 1.22, .18, steel, 0, -.64, -5.98, platform);
    box(114, .16, 4.55, steel, 0, -railDrop - .15, -3.74, platform);
    for (const side of [-1, 1]) {
      box(31, 4.9, .16, steel, side * 41.5, 1, -1.61, platform);
      solidBounds(x + side * 41.5, platformY + 2.98, az - 3.75, 31, .16, 4.5);
    }
    solidBounds(x, platformY + 2.98, az - 3.75, 52, .16, 4.5);
    solidBounds(x, platformY + 2.4, az + 1, 2.9, .52, .08);
    for (const dx of railStairs) {
      for (let j = 0; j < 7; j++) {
        const height = railDrop * (7 - j) / 7;
        box(2.3, height, .31, steel, dx, -railDrop + height / 2, -edge - .15 - j * .3, platform);
        box(2.3, .025, .05, yellow, dx, height - railDrop + .006, -edge - .286 - j * .3, platform);
      }
      if (dx !== 0) {
        box(1.3, .38, .06, up, dx, 2.06, -edge + .14, platform).rotation.y = Math.PI;
        box(.06, .7, .06, steel, dx, 2.57, -edge + .14, platform);
      }
    }
    // Raised maintenance lockers keep the rare pickups clear of the running rails.
    for (const dx of [-51, 53]) {
      box(1.65, .82, .8, steel, dx, .41 - railDrop, -5.23, platform);
      box(1.7, .08, .86, stone, dx, .85 - railDrop, -5.23, platform);
      box(1.58, .06, .04, yellow, dx, .69 - railDrop, -4.82, platform);
      box(.36, .09, .04, lamp, dx, .54 - railDrop, -4.82, platform);
      solidBounds(x + dx, platformY - railDrop + .44, az - 5.23, 1.65, .88, .8);
      placeLoot(dx < 0 ? 'medkit' : index ? 'axe' : 'smallPack', x + dx, az - 5.12, platformY - railDrop + .91);
    }
    batchFurniture(platform);
    placeChest(x - 22, az + .52, platformY + .04, ['food', index ? 'water' : 'bandage'], Math.PI);
    placeChest(x + 20, az + .52, platformY + .04, ['soda', 'bandage'], Math.PI);
    placeChest(x - 31, az - 5, platformY - railDrop + .04, ['water', 'food']);
    placeChest(x + 36, az - 5, platformY - railDrop + .04, ['knife']);
    streamModel(selectedUrl('M2'), x, az, 66, source => {
      const model = fitModel(source, 110 * 1.65);
      model.rotation.y = Math.PI;
      model.position.set(-10 * 1.65, -.88 * 1.65, (3.25 - 7.504) * 1.65);
      platform.add(model);
      const dispose = openPassage(model, x, az);
      stop.model = model;
      stop.ready = true;
      return () => {
        platform.remove(model);
        dispose();
        stop.model = null;
        stop.ready = false;
      };
    });
    stop.platform = platform;
  });
}

export function metroAction(position) {
  const stop = stationAt(position);
  if (!stop || Math.abs(position.y - platformY) > .4) return;
  const dx = position.x - stop.x, north = stop.z + platformOffset - position.z;
  let other;
  if (stop === central && Math.abs(dx - 1.1) < 1.8) {
    if (Math.abs(north - 6) < 1.3) other = stations[0];
    if (Math.abs(north - 13) < 1.3) other = stations[1];
  } else if (stop !== central && Math.abs(north) < 1.3) {
    if (Math.abs(dx - 10) < 1.8) other = stations.find(s => s !== stop);
    if (Math.abs(dx + 10) < 1.8) other = central;
  }
  if (other) return { key: 'metroRide', other };
}

export function showPlatform(position) {
  const current = stationAt(position);
  for (const stop of stations) {
    if (!stop.platform) continue;
    stop.entry.visible = Math.hypot(position.x - stop.x, position.z - stop.z) < 150;
    const nearEntry = Math.abs(position.x - stop.x) < 6 && Math.abs(position.z - stop.z) < 14;
    stop.platform.visible = nearEntry || current === stop;
    // From street level the stairs only need the dark backing, not the train interior.
    if (stop.model) stop.model.visible = position.y < -2.5;
  }
}
