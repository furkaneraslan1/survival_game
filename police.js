import * as THREE from 'three';
import { selectedUrl } from './selected-models.js';
import { streamModel } from './streaming.js';

export const precinct = { x: 112, z: -318, width: 13.2, depth: 20.5, police: true, enterable: true, code: 'PS08' };

export function insidePrecinct(x, z) {
  return Math.abs(x - precinct.x) < 6.5 && Math.abs(z - precinct.z) < 10.15;
}

export function addPrecinct(parent, { box, solidBounds, batchFurniture, mapBuildings, placeChest }, concrete) {
  const { x, z } = precinct;
  mapBuildings.push(precinct);
  const shell = new THREE.Group();
  shell.position.set(x, .12, z);
  parent.add(shell);
  const blue = new THREE.MeshStandardMaterial({ color: 0x1a3950 });
  const plaster = new THREE.MeshStandardMaterial({ color: 0xbcb9aa });
  const block = (cx, cz, w, d, h = 3.26, base = 0) =>
    solidBounds(x + cx, .12 + base + h / 2, z + cz, w, h, d);
  function wall(cx, cz, w, d, material = concrete) {
    box(w, 3.28, d, material, cx, 1.64, cz, shell);
    block(cx, cz, w, d);
  }
  // PS08 is an interior. Enclose the reception wing around its twin open doors.
  box(13.2, .08, 20.4, concrete, 0, -.04, 0, shell);
  for (const side of [-1, 1]) wall(side * 6.48, 0, .24, 20.4);
  wall(0, -10.08, 13.2, .24);
  wall(-4.05, 10.06, 5.1, .18);
  wall(.84, 10.06, .72, .18, blue);
  wall(4.95, 10.06, 3.3, .18);
  box(13.6, .3, 20.9, blue, 0, 3.42, 0, shell);
  block(0, 0, 13.6, 20.9, .3, 3.27);
  box(13.45, .82, .38, blue, 0, 2.94, 10.22, shell);
  block(0, 10.22, 13.45, .38, .82, 2.53);
  for (const side of [-1, 1]) {
    block(.84 + side * 2.68, 10.27, .83, .65);
    block(side * 5.88, 4.1, 1, 9.65, 1.34);
  }
  block(-4.79, -2.3, 1.59, .97, .59);
  block(-3, -8.65, 6.55, 2.24, 1.21);
  block(-.95, -6.61, 2.5, 1.82, .78);
  // PD02 opens towards reception. Leave the centre aisle clear of the chairs.
  for (const edge of [.57, 5.62]) block(edge, -7.15, .14, 4.45);
  block(3.1, -9.36, 5.08, .14);
  block(2.05, -8.57, 2.44, 1.36, 1.26);
  block(3.55, -6.74, 2.45, 3.23, 1.18);
  wall(3.97, -4.94, 3.31, .14, plaster);
  box(5.1, .87, .14, plaster, 3.1, 2.83, -4.94, shell);
  const ceiling = new THREE.MeshStandardMaterial({ color: 0x888b88, roughness: .9 });
  const tube = new THREE.MeshBasicMaterial({ color: 0xfff9e4 });
  box(13, .04, 20.1, ceiling, 0, 3.25, 0, shell);
  for (const cz of [-3, 1, 5, 9]) {
    box(2, .05, .29, tube, 0, 3.2, cz, shell);
  }
  batchFurniture(shell);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#193951';
  ctx.fillRect(0, 0, 512, 80);
  ctx.fillStyle = '#f3f5ec';
  ctx.font = 'bold 57px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('POLİS  /  POLICE', 256, 61);
  const sign = new THREE.CanvasTexture(canvas);
  sign.colorSpace = THREE.SRGBColorSpace;
  box(4.86, .76, .04, new THREE.MeshBasicMaterial({ map: sign }), .84, 2.94, 10.43, shell);
  for (const code of ['PS08', 'PD02']) {
    streamModel(selectedUrl(code), x, z, 62, model => {
      model.name = code;
      shell.add(model);
      return () => shell.remove(model);
    });
  }
  placeChest(x - 5.5, z - 4.3, .12, ['KN01', 'bandage'], Math.PI / 2);
  placeChest(x + 5.55, z - 2.5, .12, ['AX01', 'water'], -Math.PI / 2);
}
