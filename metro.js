import * as THREE from 'three';
import { selectedUrl, fitModel } from './selected-models.js';
import { streamModel } from './streaming.js';

export const stations = [
  { x: -112, z: -318, code: 'M1' },
  { x: 112, z: -222, code: 'M2' },
];
export const platformY = -12;
export const underground = position => position.y < -8;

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

export function addMetro(scene, { box, solidBounds, mapBuildings, placeLoot }) {
  const steel = new THREE.MeshStandardMaterial({ color: 0x263d42 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x827e74 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffefb2 });
  stations.forEach((stop, index) => {
    const { x, z, code } = stop;
    const other = stations[1 - index];
    const entry = new THREE.Group();
    entry.position.set(x, 0, z);
    scene.add(entry);
    const gate = new THREE.MeshStandardMaterial({ color: 0x687472, metalness: .4, roughness: .5 });
    const board = sign(code + '  METRO', '#135777');
    mapBuildings.push({ x, z, metro: code, width: 6, depth: 5, enterable: true });
    function piece(dx, y, dz, w, h, d, material) {
      box(w, h, d, material, dx, y, dz, entry);
      solidBounds(x + dx, y, z + dz, w, h, d);
    }
    piece(0, 3.4, 0, 6.5, .28, 5.6, steel);
    piece(0, 1.65, -2.35, 6, 3.3, .3, stone);
    for (const side of [-1, 1]) {
      piece(side * 2.8, 1.65, 0, .35, 3.3, 5, steel);
      piece(side * 2, .59, 1, 1.25, 1.18, 3, stone);
      box(4.8, .85, .06, board, 0, 2.93, side * 2.74, entry);
      box(.19, 2.55, .12, lamp, side * 1.15, 1.35, -.55, entry);
    }
    piece(0, 1.4, -.85, 2.6, 2.8, .4, steel);
    for (const side of [-1, 1]) {
      box(1.05, 2.4, .09, gate, side * .54, 1.25, -.6, entry);
      box(.65, .46, .1, steel, side * .54, 1.72, -.53, entry);
      box(.68, .04, 2.8, steel, side * 2, 1.2, 1, entry);
      box(.42, .06, .36, lamp, side * 2, 1.24, 2.1, entry);
      for (let j = 0; j < 4; j++) box(.16, .08, .16, lamp, side * 2.8, 2.7, j - 1.5, entry);
    }
    box(2, .34, .05, board, 0, 2.59, -.55, entry);

    // M2's north platform is at y=.88, z=3.25 in the 110-unit source bounds.
    const scale = 1.65;
    const platform = new THREE.Group();
    platform.position.set(x, platformY, z);
    platform.visible = false;
    scene.add(platform);
    // Enclose the open edges of the imported set so the sky cannot show through.
    const lining = new THREE.MeshBasicMaterial({ color: 0x171b1e, side: THREE.BackSide });
    const tunnel = box(190, 13, 32, lining, 15, 3, 7, platform);
    tunnel.castShadow = tunnel.receiveShadow = false;
    const exit = sign('↑  ' + code, '#17614b');
    const train = sign('→  ' + other.code, '#135777');
    for (const [dx, material] of [[0, exit], [10, train]]) {
      box(2, .5, .06, material, dx, 1.65, -1.07, platform);
      box(2, .04, .12, lamp, dx, .03, -.82, platform);
    }
    for (const side of [-1, 1]) {
      solidBounds(x, platformY + 1.7, z + side * 1.42, 48, 3.5, .18);
      solidBounds(x + side * 24, platformY + 1.7, z, .24, 3.5, 3);
    }
    for (const dx of [-21.55, -11.96, -2.37, 7.22, 16.81]) {
      solidBounds(x + dx, platformY + 1.7, z + .78, .68, 3.5, .52);
    }
    solidBounds(x, platformY + 3.45, z, 48, .2, 3);
    placeLoot(index ? 'water' : 'bandage', x - 5, z, platformY + .08);
    streamModel(selectedUrl('M2'), x, z, 55, source => {
      const model = fitModel(source, 110 * scale);
      model.position.set(10 * scale, -.88 * scale, (7.504 - 3.25) * scale);
      platform.add(model);
      stop.ready = true;
      return () => {
        platform.remove(model);
        stop.ready = false;
      };
    });
    stop.platform = platform;
  });
}

export function metroAction(position) {
  for (const stop of stations) {
    const dx = position.x - stop.x, dz = position.z - stop.z;
    const other = stations.find(s => s !== stop);
    if (!underground(position)) {
      if (Math.abs(position.y) < .5 && Math.abs(dx) < 1.22 && dz > -.6 && dz < 2.5) {
        return { key: stop.ready ? 'metroEnter' : 'metroWait', stop };
      }
    } else if (Math.abs(dz) < 2) {
      if (Math.abs(dx) < 1.5) return { key: 'metroExit', stop };
      if (Math.abs(dx - 10) < 1.8) return { key: 'metroRide', stop, other };
    }
  }
}

export function showPlatform(position) {
  for (const stop of stations) {
    if (stop.platform) stop.platform.visible = underground(position) && Math.abs(position.x - stop.x) < 30;
  }
}
