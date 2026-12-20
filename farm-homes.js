import { villagePlan, shuffled } from './generation.mjs';
import * as THREE from 'three';
import { fitModel, selectedUrl } from './selected-models.js';
import { streamModel } from './streaming.js';

// Plan coordinates use a ten-unit longest edge, matching fitModel.
// An opening is a pair of offsets along a wall. The same plan drives
// camera obstruction, navigation, loot and the visit links.
const designs = {
  F1: { scale: 1.2, floor: .61, entry: [0, 2.8], chest: [3.4, -2.7], width: 9.1, depth: 8 },
  F2: { scale: 1.1, floor: .29, entry: [-4.6, -.59], chest: [3.6, 2.25], width: 9.4, depth: 6.4 },
  F3: { scale: .93, floor: .55, entry: [3.33, 1.8], chest: [.48, 3.2], width: 9, depth: 8.4 },
  F4: { scale: .63, floor: .34, entry: [1.34, 4.3], chest: [-1.7, -3], width: 7, depth: 8.6 },
  F5: { scale: 1.03, floor: .64, entry: [3.22, .8], chest: [-1.8, -1.7], width: 10, depth: 5.6 },
  G8: { scale: .79, floor: .08, entry: [0, 4.9], width: 9, depth: 10 },
};

export const farmVisits = {};
// Bucket houses once. Camera and character movement sample floors several times per frame.
const buildings = new Map();
const cellKey = (x, z) => Math.floor(x/16)*1000 + Math.floor(z/16);
const details = [];
export function updateFarmDetails(position) {
  for (const group of details) group.visible = group.position.distanceToSquared(position) < 70 ** 2;
}
export const cellars = [];
const depth = 4.25;
const level = .12;

export function planFarms(towns, lots) {
  const village = ['F4', 'F5', 'F2', 'F1', 'F3', 'F4', 'F1', 'F2', 'F5'];
  for (const lot of lots) {
    if (!lot.town) lot.model = village[lot.homeId];
  }
  for (const [i, town] of towns.entries()) {
    const group = lots.filter(lot => lot.town === town.id);
    const plans = villagePlan(town.id);
    const supplies = shuffled(group.map(lot => lot.loot), 'supplies:' + town.id);
    for (const [slot, lot] of group.entries()) {
      lot.model = plans[slot];
      lot.loot = supplies[slot];
      // Align entrances to the nearest lane and keep footprints off the square.
      const offset = [-34, -14, -10, 14, 14, 34][slot];
      lot.x = town.x + offset;
      lot.side = Math.sign(lot.x - lot.lane);
      lot.z = town.z + [-14, 13, -13, 17, -13, 12][slot];
      if (slot === 5) {
        const x = Math.round((lot.x - 1.25) / 2.5) * 2.5 + 1.25;
        const z = Math.round((town.z + 19) / 2.5) * 2.5;
        cellars.push({ x, z, room: shuffled(['U1', 'U2', 'U6', 'U8', 'U10'], 'cellars')[i % 5],
          entrance: i % 2 ? 'U5' : 'U4', farm: true });
      }
    }
    lots.push({ model: 'G8', x: town.x - 35, z: town.z + 9, side: -1 });
  }
}

export function farmSteps(x, z) {
  return cellars.find(c => Math.abs(x - c.x) < 1.25 && z >= c.z && z <= c.z + 5);
}
export function farmBasement(x, z, y) {
  if (y >= -.1) return;
  return cellars.find(c => Math.abs(x - c.x) < 5.6 && z > c.z - 14 && z <= c.z + 5);
}
export function farmInside(x, z) {
  return buildings.get(cellKey(x, z))?.find(h => Math.abs(x - h.x) < h.width / 2 && Math.abs(z - h.z) < h.depth / 2);
}
export function farmFloor(x, z, previous) {
  const step = farmSteps(x, z);
  if (step) return -depth + (z - step.z) * depth / 5;
  if (farmBasement(x, z, previous)) return -depth;
  const h = farmInside(x, z);
  if (!h) return null;
  const [a, b] = h.local(x, z);
  if (h.code === 'F1') {
    if (a > -4.32 && a < -2.68 && b >= -2.4 && b < 1.95)
      return level + h.rise * (1.95 - b) / 4.35;
    if (previous > level + h.rise - .35) return level + h.rise;
  }
  if (h.code === 'F5') {
    if (b > .87 && b < 2.83 && a < 1.7)
      return level + h.rise * THREE.MathUtils.clamp((1.7 - a) / 4.55, 0, 1);
    if (previous > level + h.rise - .35) return level + h.rise;
  }
  return level;
}

function stream(scene, code, x, z, y, rotation, sx, sy = sx, sz = sx, range = 88) {
  streamModel(selectedUrl(code), x, z, range, source => {
    const mesh = fitModel(source, 10);
    mesh.rotation.y = rotation;
    mesh.scale.multiply(new THREE.Vector3(sx, sy, sz));
    mesh.position.set(x, y, z);
    mesh.name = code;
    scene.add(mesh);
    return () => scene.remove(mesh);
  });
}

export function addFarm(scene, lot, ctx) {
  const { solidBounds, box, floorboards, furnitureWood, batchFurniture, mapBuildings, placeChest, placeLoot } = ctx;
  const { x, z, side, model: code } = lot;
  const { scale: s, floor, entry, chest, width, depth: length } = designs[code];
  const lateral = code === 'F2';
  const angle = lateral ? (side > 0 ? 0 : Math.PI) : -side * Math.PI / 2;
  const cos = Math.round(Math.cos(angle)), sin = Math.round(Math.sin(angle));
  const point = (a, b) => [x + s * (a*cos + b*sin), z + s * (b*cos - a*sin)];
  const local = (px, pz) => [((px-x)*cos - (pz-z)*sin)/s, ((px-x)*sin + (pz-z)*cos)/s];
  const rise = (code === 'F1' ? 2.26 : 2.71) * s;
  const marker = { x, z, code, local, point, rise, enterable: true,
    width: (cos ? width : length)*s, depth: (cos ? length : width)*s };
  for (let a = x - 8; a <= x + 8; a += 16) {
    for (let b = z - 8; b <= z + 8; b += 16) {
      const key = cellKey(a, b);
      if (!buildings.has(key)) buildings.set(key, []);
      buildings.get(key).push(marker);
    }
  }
  mapBuildings.push(marker);
  const [dx, dz] = point(...entry);
  marker.visit = [dx - side * 2.65, dz, -side * Math.PI / 2];
  farmVisits[code] ??= marker.visit;
  stream(scene, code, x, z, level - floor*s, angle, s, s, s, 88);
  const decor = new THREE.Group();
  decor.position.set(x, level, z);
  decor.rotation.y = angle;
  function block(a, b, w, d, y = 0, h = 2.65) {
    const [px, pz] = point(a, b);
    solidBounds(px, level + y + h/2, pz, (cos ? w : d)*s, h, (cos ? d : w)*s);
  }
  function wall(vertical, fixed, start, end, gaps) {
    for (const [lo, hi] of [...gaps, [end, end]]) {
      const mid = (start + lo)/2;
      if (lo > start) {
        if (vertical) block(fixed, mid, .16, lo-start);
        else block(mid, fixed, lo-start, .16);
      }
      start = hi;
    }
  }
  const across = (b, a, end, ...gaps) => wall(false, b, a, end, gaps);
  const along = (a, b, end, ...gaps) => wall(true, a, b, end, gaps);
  if (code === 'F1') {
    across(-3.76, -4.5, 4.5);
    across(2.8, -4.5, 4.5, [-.68, .68]);
    for (const a of [-4.5, 4.5]) along(a, -3.76, 2.8);
    for (const a of [-4.5, 4.5]) block(a, -.48, .16, 6.6, rise, 2.2);
    for (const b of [-3.76, 2.8]) block(0, b, 9, .16, rise, 2.2);
    block(.91, -.48, 7.18, 6.55, rise-.08, .08);
    block(-3.5, -3.23, 1.65, 1.06, rise-.08, .08);
    for (let i = 0; i < 16; i++) {
      box(1.61*s, rise/16, .28*s, floorboards, -3.5*s, (i+.5)*rise/16,
        (1.95-(i+.5)*4.35/16)*s, decor);
    }
    block(-2.68, -.24, .11, 4.32, 0, rise+.8);
    for (const b of [-2.35, -1.3, -.25, .8, 1.85]) {
      box(.09, .81, .09, furnitureWood, -2.68*s, rise+.4, b*s, decor);
    }
    box(.1, rise, .1, furnitureWood, -2.68*s, rise/2, 1.9*s, decor);
    box(.12, .11, 4.3*s, furnitureWood, -2.68*s, rise+.77, -.24*s, decor);
    // The two-wall office vignette fits against the upper corner.
    const [ox, oz] = point(2.8, -2.2);
    stream(scene, 'G7', ox, oz, level+rise-.02, angle+Math.PI, .32, .23, .32, 32);
    farmVisits.G7 ??= farmVisits.F1;
    block(2.8, -2.2, 1.3, 1.3, rise, .86);
    placeLoot('medkit', ...point(-.5, -1.7), level+rise+.94);
    box(1.55, .91, .82, furnitureWood, -.5*s, rise+.455, -1.7*s, decor);
    block(-.5, -1.7, 1.55/s, .82/s, rise, .91);
  } else if (code === 'F2') {
    along(-4.58, -2.7, .96, [-1.28, .1]);
    along(-1.58, -3.12, 3.1, [-1.27, .11]);
    for (const b of [-2.67, .94]) across(b, -4.6, -1.6);
    for (const b of [-3.12, 3.1]) across(b, -1.6, 4.62);
    along(4.62, -3.1, 3.1);
    along(.68, -3.1, -.64);
    across(-.64, .68, 4.62, [1.85, 3.21]);
    along(1.45, -.64, .66);
    across(.66, -1.6, 2.3, [-.9, .45]);
    along(2.3, .66, 3.1, [1.1, 2.46]);
  } else if (code === 'F3') {
    across(-4, -4.4, 4.4);
    across(4.08, -4.4, 2.2);
    along(-4.4, -4, 4.1);
    along(4.4, -4, 1.75);
    along(-1.15, -4, 4.1, [-.35, 1.1]);
    along(2.18, -4, 4.1, [-.37, 1.05]);
    across(1.76, 2.18, 4.4, [2.6, 4.05]);
    across(-1.93, 2.18, 4.4, [2.68, 4]);
    across(1.76, -4.4, -1.15, [-3.48, -2]);
    across(-1.05, -1.15, 2.18, [-.38, 1.1]);
  } else if (code === 'F4') {
    across(-4.3, -3.46, 3.46);
    across(4.3, -3.46, 3.46, [.08, 2.61]);
    for (const a of [-3.46, 3.46]) along(a, -4.3, 4.3);
  } else if (code === 'F5') {
    across(.8, -2.85, 4.78, [2.57, 3.85]);
    across(-2.5, -2.85, 4.78);
    for (const a of [-2.85, 4.78]) along(a, -2.5, .8);
    block(.94, -.84, 7.66, 3.3, rise-.1, .1);
    for (const b of [-2.5, .8]) block(.96, b, 7.65, .13, rise, 2.6);
    block(4.78, -.84, .15, 3.32, rise, 2.6);
    block(-2.85, -2.11, .15, .8, rise, 2.6);
    block(-2.85, .43, .15, .73, rise, 2.6);
    block(-4.95, .04, .12, 5.58, rise, 1);
    block(-3.9, -2.55, 2.1, .13, rise, 1);
    block(-1.76, 2.79, 6.35, .13, 0, rise+1);
    block(-1.8, 1.02, 1.92, .25, 0, rise);
  } else {
    for (const a of [-2.98, 2.98]) along(a, -4.85, 3.4);
    across(-4.85, -3, 3);
    across(-.3, -3, 3, [-1.4, 1.4]);
    across(3.4, -4.55, 4.55, [-2.85, 2.85]);
  }
  if (code === 'G8') {
    box(1.65, .9, .84, furnitureWood, 0, .45, -3*s, decor);
    block(0, -3, 1.65/s, .84/s, 0, .9);
    placeLoot('water', ...point(0, -3), level+.93);
  }
  if (chest) {
    // Rotate the specialist tools between settlements. Keep starter supplies intact.
    const variants = ['KN01', 'AX03', 'KN13', 'AX05', 'AX01'];
    const contents = lot.loot.map(type => {
      if (!lot.town || (type !== 'axe' && type !== 'knife')) return type;
      const district = Math.floor((lot.homeId - 9) / 6);
      return variants[(district * 2 + Number(type === 'axe')) % variants.length];
    });
    contents.push(lot.homeId % 2 ? 'water' : 'bread');
    placeChest(...point(...chest), level, contents, angle);
  }
  if (decor.children.length) {
    batchFurniture(decor);
    scene.add(decor);
    details.push(decor);
  }
}

// Street stairs replace two terrain cells. A short landing connects
// both scanned entrances to the original opening cut in the room.
export function addFarmCellars(scene, ctx) {
  const { solidBounds, box, masonry, batchFurniture, mapBuildings, placeChest, clue } = ctx;
  for (const { x, z, room, entrance } of cellars) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const entry = entrance === 'U4';
    const width = room === 'U1' ? 5.5 : room === 'U2' ? 5.3 : room === 'U10' ? 8.25 : 10;
    const offset = room === 'U2' ? .7 : 0;
    const back = room === 'U2' ? -8.65 : -12;
    const visit = [x, z + 6.5, 0];
    farmVisits[room] ??= visit;
    farmVisits[entrance] ??= visit;
    mapBuildings.push({ x, z: z + 2.5, width: 2.6, depth: 5, cellar: true, enterable: true });
    if (entry) stream(scene, 'U4', x-.1, z+2.05, -depth-.16, Math.PI, .78, 1, .82, 55);
    else stream(scene, 'U5', x, z+2.12, -depth-.09, -Math.PI/2, .71, .8, 1.05, 55);
    const shell = room === 'U8' ? 'U6' : room;
    const [floor, height] = { U1: [.13, 1.18], U2: [0, 1], U6: [0, .86], U10: [.11, .87] }[shell];
    stream(scene, shell, x, z-7.05, -depth-floor*height, 0, 1, height, 1, 27);
    if (room === 'U8') stream(scene, room, x, z-9.7, -depth-.36, 0, .89, .37, .5, 25);
    const wall = (a, b, w, d, h, y) => solidBounds(x+a, y, z+b, w, h, d);
    const piece = (a, b, w, d, h, y, mat = masonry) => box(w, h, d, mat, a, y, b, group);
    for (const sign of [-1, 1]) {
      piece(sign*1.35, 1.4, .2, 7.55, 4.16, -2.22);
      piece(sign*1.35, 2.5, .2, 5, .63, .1);
      wall(sign*1.35, 2.5, .2, 5, 5.3, -1.62);
      piece(sign*1.35, 2.5, .23, 5, .09, .45, clue);
      piece(sign*1.35, 4.93, .24, .24, .84, .42);
      wall(sign*1.05, 1.46, .14, 7.15, 4.3, -2.26);
      wall(offset+sign*width/2, (back-2)/2, .22, -back-2, 4, -2.25);
      wall(sign*(width/4+.5)+offset/2, -2, width/2-1+sign*offset, .35, 4, -2.25);
    }
    wall(offset, back, width, .18, 4, -2.25);
    wall(0, -7, 10, 10, .22, -.49);
    wall(0, -1, 2.6, 2, .22, -.49);
    piece(0, -1, 2.6, 2.3, .16, -depth-.08);
    piece(0, -1, 2.6, 2.2, .45, -.24);
    piece(0, 0, 2.6, .25, .8, .15);
    wall(0, 0, 2.6, .25, 1, .12);
    piece(0, 5.09, 2.6, .18, 4.3, -2.15);
    piece(0, -1, 1.25, .14, .06, -.49, clue);
    if (room === 'U8') {
      wall(0, -9.8, 10, 3.8, 3, -2.7);
      for (const sign of [-1, 1]) piece(sign*3.12, -8.05, 3.8, .32, 3.48, -2.52);
      piece(0, -8.05, 3, .32, 1.15, -1.35);
    }
    if (room === 'U1') wall(-2, -9.7, 1.46, 4.6, 3, -2.7);
    if (room === 'U10') {
      for (const sign of [-1, 1]) wall(sign*3.06, -7, 1.9, 9, 1.5, -3.5);
    }
    placeChest(x+1.45, z-5.5, -depth+.04, ['bandage', room === 'U10' ? 'largePack' : 'food']);
    batchFurniture(group);
    scene.add(group);
    details.push(group);
  }
}
