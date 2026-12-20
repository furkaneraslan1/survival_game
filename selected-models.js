import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { streamModel } from './streaming.js';

const urls = import.meta.glob(['./assets/selected/*.glb', '!./assets/selected/Z2.glb'], { eager: true, query: '?url', import: 'default' });
export const selectedUrl = code => urls['./assets/selected/' + code + '.glb'];

export function fitModel(source, length = 1) {
  const model = clone(source);
  const bounds = new THREE.Box3().setFromObject(model, true);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.sub(center);
  model.position.y += size.y / 2;
  const root = new THREE.Group();
  root.add(model);
  root.scale.setScalar(length / Math.max(size.x, size.y, size.z));
  return root;
}

export function nearOutpost(x, z) {
  return Math.abs(x - 15) < 9 && Math.abs(z - 343) < 10 ||
    Math.abs(x - 10) < 15 && Math.abs(z - 405) < 24 ||
    Math.abs(x + 18) < 9 && Math.abs(z - 411) < 10;
}

export function insideOutpost(x, z) {
  return Math.abs(x - 14) < 2.6 && Math.abs(z - 343) < 3 ||
    Math.abs(x - 10) < 5.5 && Math.abs(z - 410) < 4 ||
    Math.abs(x - 9.6) < 4 && Math.abs(z - 392) < 3.4;
}

export function addOutpost(scene, { solidBounds, mapBuildings, placeLoot }) {
  function prop(code, x, z, length, angle = 0, y = 0, radius = 56) {
    streamModel(selectedUrl(code), x, z, radius, source => {
      const mesh = fitModel(source, length);
      mesh.position.set(x, y, z);
      mesh.rotation.y = angle;
      mesh.name = code;
      scene.add(mesh);
      return () => scene.remove(mesh);
    });
  }
  function wall(x, z, w, d, h = 3.5) {
    solidBounds(x, h / 2, z, w, h, d);
  }
  // Split the south wall at each mesh's original doorway.
  function building(x, z, w, d, left, right) {
    mapBuildings.push({ x, z, width: w, depth: d, enterable: true });
    wall(x, z - d / 2, w, .19);
    for (const side of [-1, 1]) wall(x + side * w / 2, z, .19, d);
    const west = x - w / 2, east = x + w / 2;
    wall((west + left) / 2, z + d / 2, left - west, .19);
    wall((east + right) / 2, z + d / 2, east - right, .19);
  }
  prop('B3', 15, 343, 8, 0, -.04, 120);
  building(14, 343.35, 4.55, 5.42, 13.4, 14.45);
  wall(15.25, 341.9, 1, 1.94, .53);
  wall(13.9, 343.34, .2, .2);
  placeLoot('food', 14.9, 342.74, .57);
  prop('I5', 12.5, 342.4, 1.08, Math.PI / 2);
  wall(12.5, 342.4, .5, .45, 1);
  prop('I10', 13, 407, 2.2);
  wall(13, 407, 2.2, .68, 1.2);
  placeLoot('largePack', 11.9, 408.7, .03);
  prop('D6', 19, 348, 2.6, .2, -.13);
  wall(19, 348, 1.55, 1.9, .55);
  prop('T4', 4, 401, 4.4, .12, -.04, 84);
  wall(4, 401, 2.4, 4.16, 1.5);
  prop('T5', -19, 404, 4.6, -.17, -.04, 84);
  wall(-19, 404, 2.36, 4.36, 1.55);
  prop('V9', 10, 410, 12, 0, -.13, 128);
  building(10, 409.75, 10.6, 7.45, 7.5, 9.65);
  for (const x of [6.15, 13]) for (const z of [407, 408.5, 411.5]) wall(x, z, .29, .29);
  prop('I3', 10, 407, 1.95);
  wall(10, 407, 1.95, .95, .8);
  placeLoot('axe', 10, 407, .82);
  prop('I11', 12, 412, 2.2);
  wall(12, 412, 1.32, 2, .83);
  prop('I9', 14.2, 409, 2.1);
  wall(14.2, 409, 1.24, 2.1, 1.1);
  prop('V8', 10, 392, 10, 0, -.21, 128);
  building(9.6, 391.95, 7.7, 6.1, 9.11, 10.2);
  prop('I1', 7, 392, 2.1, Math.PI / 2);
  wall(7, 392, 1, 2.1, .94);
  prop('I4', 10, 390, 2.1);
  wall(10, 390, 2.1, 1.45, .85);
  placeLoot('water', 10, 390, .87);
  prop('P4', 4, 395, 1.55);
  wall(4, 395, 1.55, 1, 1.5);
  prop('T9', -18, 411, 11, Math.PI / 2, -.06, 90);
  wall(-18, 411, 3.2, 11, 2.8);
  for (const z of [407, 411, 415]) {
    prop('P5', -14, z, 2.8);
    wall(-14, z, .75, 2.8, .68);
  }
  placeLoot('bandage', -15.6, 413, .06);
  for (let i = 0; i < 12; i++) {
    prop('D8', i % 2 ? 3.5 : 16.7, 389 + i * 2.3, 2 + Math.sin(i), i, -.04, 35);
  }
}
