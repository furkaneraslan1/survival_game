import * as THREE from 'three';
import { fitModel, selectedUrl } from './selected-models.js';
import { streamModel } from './streaming.js';
import walls from './assets/site-walls.json';

// Measured in metres after fitting each model. The last value is its ground-floor offset.
const buildings = [
  ['B1', -16, 222, 6, 4, .38], ['B2', 20, 251, 7, 4.9, .23],
  ['B4', -22, 323, 7.8, 10, 1.12], ['B6', 23, 375, 7, 6.2, .61],
  ['V1', -19, 437, 13, 12.3, .15], ['V2', 18, 439, 10, 9.7, .12],
  ['V3', 22, 490, 14, 7, .42], ['V4', -21, 469, 6, 10, .72],
  ['V5', 22, 464, 12, 12, .02], ['V6', -20, 499, 11.3, 12, .05],
  ['V7', 23, 518, 28, 17.5, .88],
];
export const tours = {
  bus: [-18, 420], depot: [23, -423], bike: [6, -420], train: [11, -424], clinic: [-36, -481, Math.PI / 2],
  bunker: [-22, 371], farms: [-19, 511], cabins: [-16, 232],
  avenue: [-53, -383], refuge: [15, 354], tools: [-10, 475], groves: [34, 227],
  ridgeTrees: [-41, 357], rocks: [43, 477], lights: [-55, -410], tunnel: [11, -474],
};
for (const [code, x, z, , depth] of buildings) tours[code] = [x, z + depth / 2 + 6];

export function loadingHeight(x, z) {
  if (x >= -13.5 && x < -10.5 && Math.abs(z - 466) <= .7) return (x + 13.5) * .7;
  if (x >= -10.5 && x <= -7.1 && Math.abs(z - 466) <= 1.55) return 2.1;
  return null;
}

export function insideSites(x, z) {
  return Math.abs(x + 53) < 15 && Math.abs(z + 481) < 2 ||
    Math.abs(x - 23) < 4 && z < -430 && z > -521 ||
    Math.abs(x + 19) < 3.7 && Math.abs(z - 498) < 4.5;
}

export function northGrade(x, z) {
  return THREE.MathUtils.smoothstep(Math.max(Math.abs(x + 31) - 78, Math.abs(z + 458) - 86), 0, 23);
}

export function nearSites(x, z) {
  return (Math.abs(x - 36) < 16 && Math.abs(z - 217) < 9) ||
    (Math.abs(x + 41) < 18 && Math.abs(z - 346) < 10) ||
    (x > -104 && x < 38 && z < -380 && z > -541) ||
    (Math.abs(x) < 40 && z > 425 && z < 531) ||
    (Math.abs(x + 22) < 8 && Math.abs(z - 364) < 9) ||
    buildings.some(([, bx, bz, w, d]) => Math.abs(x - bx) < w / 2 + 3 && z > bz - d / 2 - 3 && z < bz + d / 2 + 14);
}

export const bunker = { x: -22, z: 364, y: -6.4, ready: false };
export function inBunker(x, z, y) {
  return y < -3 && Math.abs(x - bunker.x) < 4 && Math.abs(z - bunker.z) < 7;
}
export function bunkerAction(p) {
  if (inBunker(p.x, p.z, p.y)) {
    if (Math.hypot(p.x - bunker.x, p.z - bunker.z - 4) < 1.8) return 'leaveBunker';
  } else if (Math.hypot(p.x - bunker.x, p.z - bunker.z) < 2.5) {
    return bunker.ready ? 'enterBunker' : 'bunkerWait';
  }
}
export function useBunker(p) {
  const action = bunkerAction(p);
  if (!action) return false;
  if (action === 'enterBunker') p.set(bunker.x, bunker.y, bunker.z + 4);
  if (action === 'leaveBunker') p.set(bunker.x, 0, bunker.z + 2.7);
  return true;
}

export function addSites(scene, { solidBounds, mapBuildings, placeLoot, box, masonry, floorboards, batchFurniture }) {
  const steel = new THREE.MeshStandardMaterial({ color: 0x304047, roughness: .83 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xe1aa49, emissive: 0x503308 });
  const exterior = new THREE.Group();
  scene.add(exterior);
  function trim(x, y, z, w, h, d, material = steel) {
    box(w, h, d, material, x, y, z, exterior);
  }
  function prop(code, x, z, length, y = 0, angle = 0, radius = 60, setup) {
    streamModel(selectedUrl(code), x, z, radius, source => {
      const model = fitModel(source, length);
      model.name = code;
      model.position.set(x, y, z);
      model.rotation.y = angle;
      const dispose = setup?.(model);
      scene.add(model);
      return () => {
        scene.remove(model);
        dispose?.();
      };
    });
  }
  function wall(x, z, w, d, h = 3, y = 0) {
    solidBounds(x, y + h / 2, z, w, h, d);
  }
  // Rasterised horizontal mesh slices at shin, chest and eye height, merged into rectangles.
  function footprint(code, x, z, y = 0) {
    for (const [i, j, w, d] of walls[code]) {
      wall(x + (i + (w - 1) / 2) * .16, z + (j + (d - 1) / 2) * .16, w * .16, d * .16, 2.6, y);
    }
  }
  function marker(x, z, width, depth, enterable = false) {
    mapBuildings.push({ x, z, width, depth, enterable });
  }
  for (const [code, x, z, w, d, floor] of buildings) {
    prop(code, x, z, Math.max(w, d), .025 - floor, 0, 111);
    marker(x, z, w, d, code === 'V6');
    if (code === 'V7') wall(x, z, 23, 10);
    else footprint(code, x, z);
  }
  // North approach, field hospital and closed rail line.
  prop('P9', -58, -440, 115, .052, 0, 170, model => { model.scale.y *= .025; });
  prop('P1', -59, -424, 75, -1.45, 0, 115, model => {
    // Exclude the artist's presentation disc and title.
    model.traverse(node => {
      if (node.isMesh && /^(Cylinder025|Text001)/.test(node.name)) node.visible = false;
    });
  });
  prop('T5', -55, -398, 4.6, .08, -.26, 85);
  wall(-55, -398, 2.35, 4.4, 1.5);
  prop('P4', -60, -412, 1.7, .08, .14);
  wall(-60, -412, 1.65, 1.1, 1.6);
  prop('T4', -65, -437, 4.4, .06, .75, 85);
  wall(-65, -437, 3.2, 3.3, 1.5);
  prop('T9', -78, -451, 10, .07, 0, 105);
  wall(-78, -451, 10, 2.8, 3);
  prop('S9', -53, -481, 30, -.006, 0, 98);
  marker(-53, -481, 30, 6, true);
  trim(-53, 3.48, -481, 31, .28, 6.6);
  trim(-38, 2.98, -481, .4, .6, 6.24);
  trim(-37.78, 3, -481, .05, .38, .11, amber);
  trim(-37.78, 3, -481, .05, .11, .38, amber);
  for (const side of [-1, 1]) {
    trim(-38, 1.34, -481 + side * 2.25, .25, 2.68, 1.54, masonry);
    trim(-38, 1.32, -481 + side * 1.5, .36, 2.64, .16);
  }
  for (const side of [-1, 1]) {
    wall(-53, -481 + side * 2.25, 30, 1.5);
    box(30, 3.4, .16, masonry, -53, 1.7, -481 + side * 3);
  }
  wall(-68, -481, .2, 6);
  box(.25, 3.4, 6, masonry, -68, 1.7, -481);
  solidBounds(-53, 2.77, -481, 30, .2, 6);
  prop('I6', -41, -480.05, 1.18, .04, -.9);
  wall(-41, -480.05, .85, .7, 1);
  prop('I3', -63, -481, 1.95, .04);
  wall(-63, -481, 1.95, .95, .82);
  prop('L3', -63.45, -481, .65, .86);
  placeLoot('medkit', -62.5, -481, .87, 'L1', .38);
  placeLoot('bandage', -48, -480.6, .08, 'L4', .4);
  placeLoot('crowbar', -43, -481.6, .06);

  // The disused station has an end wall. Trim the final service bay to expose the platform.
  prop('M1', 23, -480, 112, -1.2, 0, 145, model => {
    const copies = new Map();
    const end = new THREE.Plane(new THREE.Vector3(0, 0, -1), -430);
    model.traverse(node => {
      if (!node.isMesh) return;
      if (!copies.has(node.material)) {
        const material = node.material.clone();
        material.clippingPlanes = [end];
        copies.set(node.material, material);
      }
      node.material = copies.get(node.material);
    });
    return () => copies.forEach(material => material.dispose());
  });
  marker(23, -483, 12, 106, true);
  trim(23, 4.16, -482, 12.6, .32, 109);
  trim(23, 3.46, -429.85, 12.3, 1.18, .45);
  trim(23, 3, -429.59, 12.28, .12, .1, amber);
  const board = document.createElement('canvas');
  board.width = 512;
  board.height = 96;
  const label = board.getContext('2d');
  label.fillStyle = '#12485a';
  label.fillRect(0, 0, 512, 96);
  label.fillStyle = '#fff7dd';
  label.font = 'bold 66px Arial';
  label.textAlign = 'center';
  label.fillText('M1   •   01   ↑', 256, 72);
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  trim(23, 3.51, -429.57, 4.2, .79, .05, new THREE.MeshBasicMaterial({ map }));
  trim(23, .017, -425, 5, .04, 10, masonry);
  trim(11, .013, -453, 3.1, .035, 54, steel);
  trim(23, 1.4, -536, 12, 3.2, .3, masonry);
  for (const side of [-1, 1]) {
    for (let bay = 0; bay < 13; bay++) {
      trim(23 + side * 6, 2, -434 - bay * 8, .25, 4, 8, masonry);
    }
    trim(23 + side * 6, 2, -535, .25, 4, 2, masonry);
    trim(23 + side * 4.23, 1.46, -429.9, 3.66, 2.92, .28, masonry);
    trim(23 + side * 2.45, 1.46, -429.7, .28, 2.92, .46);
    for (let i = 0; i < 9; i++) trim(23 + side * 6.18, 2, -430 - i * 13, .22, 4, .4);
    prop('P5', 23 + side * 4, -427, 2.8, 0, Math.PI / 2);
    wall(23 + side * 4, -427, 2.8, .75, .68);
  }
  prop('I11', 27.6, -424.5, 2.1);
  wall(27.6, -424.5, 1.3, 2, .84);
  wall(19.6, -483, 3.6, 106);
  wall(27.55, -483, 3, 106);
  wall(23, -528.5, 12, 15);
  solidBounds(23, 2.94, -475.5, 11.8, .18, 91);
  placeLoot('water', 23, -440, .075, 'L8', .57);
  placeLoot('food', 23, -495, .06, 'L6', .69);
  placeLoot('largePack', 23, -517, .08);
  // One shared track mesh per sleeper section. Merge the static line into one instanced draw.
  streamModel(selectedUrl('Y6'), 11, -453, 115, source => {
    const root = fitModel(source, 3);
    root.rotation.y = Math.PI / 2;
    root.updateMatrixWorld(true);
    const group = new THREE.Group();
    root.traverse(part => {
      if (!part.isMesh) return;
      const batch = new THREE.InstancedMesh(part.geometry, part.material, 18);
      const m = new THREE.Matrix4();
      for (let i = 0; i < 18; i++) batch.setMatrixAt(i, m.makeTranslation(11, -.16, -427 - i * 3).multiply(part.matrixWorld));
      group.add(batch);
    });
    group.name = 'Y6';
    scene.add(group);
    return () => { scene.remove(group); group.children.forEach(batch => batch.dispose()); };
  });
  prop('Y7', 11, -444, 17, .1, 0, 109);
  wall(11, -444, 3.1, 17, 3.7);
  marker(11, -444, 3.1, 17);
  prop('Y9', 10.6, -485, 12, -1.36, 0, 104);
  prop('Y9', 11.4, -485, 12, -1.36, Math.PI, 104);
  trim(11, 5.51, -485, 2.7, .39, 12.08);
  trim(11, 2.85, -491.1, 7.2, 5.9, .25, masonry);
  wall(11, -491.1, 7.2, .3, 5.8);
  wall(14, -485, 1.2, 12, 5);
  wall(8, -485, 1.2, 12, 5);
  placeLoot('knife', 11, -485, .18);
  prop('P5', 11, -491, 2.8, 0, Math.PI / 2);
  wall(11, -491, 2.8, .75, .75);

  // South farms and forest stores.
  prop('D2', 36, 217, 27, -.18, .3, 95);
  prop('D3', -41, 346, 32, -.15, -.3, 95);
  prop('D7', 43, 465, 13, -.45, .2, 85);
  wall(43, 465, 9, 6, 1.5);
  // C6 rises from west to east. Keep the southern doors against the loading dock.
  const dock = new THREE.Group();
  scene.add(dock);
  prop('C6', -12, 466, 3, 0, 0, 112);
  box(3.4, 2, 3.1, floorboards, -8.8, 1, 466, dock);
  box(3.5, .1, 3.2, floorboards, -8.8, 2.05, 466, dock);
  wall(-8.6, 466, 3, 3.1, 2.1);
  for (const side of [-1, 1]) {
    wall(-12, 466 + side * .68, 2.85, .06, 2.85);
    for (const dx of [-10.4, -7.2]) box(.12, .98, .12, steel, dx, 2.59, 466 + side * 1.45, dock);
    box(3.35, .1, .1, amber, -8.8, 3.04, 466 + side * 1.45, dock);
    wall(-8.8, 466 + side * 1.45, 3.35, .1, 1, 2.1);
  }
  box(.1, .1, 3, amber, -7.2, 3.04, 466, dock);
  wall(-7.2, 466, .1, 3, 1, 2.1);
  batchFurniture(dock);
  marker(-10.3, 466, 6.4, 3.1);
  prop('C11', -8.8, 468, 2.9, 0, Math.PI, 112);
  wall(-8.8, 467.89, 2.9, .64, 2.1);
  placeLoot('smallPack', -8.6, 466, 2.15);
  prop('I10', -12, 468, 2.2);
  wall(-12, 468, 2.2, .69, 1.2);
  placeLoot('salvage', -11, 470, .05);
  placeLoot('bat', -19, 499, .07);
  placeLoot('axe', -13, 225, .04);
  placeLoot('food', 16, 254, .06, 'L6', .63);
  placeLoot('water', -17, 328, .06, 'L8', .6);
  placeLoot('bandage', 18, 377, .06, 'L4', .35);
  prop('I3', 16, 468, 1.95);
  wall(16, 468, 1.95, .95, .8);
  placeLoot('food', 16, 468, .84, 'L10', .87);
  placeLoot('smallPack', 13, 444, .05);
  placeLoot('medkit', 20, 496, .05, 'L1', .35);
  placeLoot('food', 16, 529, .06);
  placeLoot('water', -12, 440, .06);

  prop('Y2', -22, 364, 3, -2.78);
  const dark = new THREE.MeshBasicMaterial({ color: 0x101316 });
  box(1.85, .06, 1.65, dark, -22, .055, 364);
  for (const side of [-1, 1]) box(.1, .6, .1, amber, -22 + side * .94, .28, 365);
  batchFurniture(exterior);
  wall(-22, 364, 2.3, 2, .22);
  mapBuildings.push({ x: -22, z: 364, width: 3, depth: 3, cellar: true, enterable: true });
  prop('Y1', -22, 364, 14, bunker.y - .03, 0, 32, model => {
    bunker.model = model;
    bunker.ready = true;
    return () => { bunker.ready = false; bunker.model = null; };
  });
  footprint('Y1', -22, 364, bunker.y);
  solidBounds(-22, bunker.y + 3.3, 364, 8, .2, 14);
  placeLoot('medkit', -22, 361, bunker.y + .1);
  placeLoot('largePack', -21.4, 363, bunker.y + .1);
  return position => {
    dock.visible = Math.abs(position.x + 10) < 112 && Math.abs(position.z - 466) < 112;
    exterior.visible = Math.abs(position.x) < 220 && Math.abs(position.z + 475) < 205;
    if (bunker.model) bunker.model.visible = inBunker(position.x, position.z, position.y);
  };
}
