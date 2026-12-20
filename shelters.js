import { forestPlans } from './generation.mjs';
import { readShelters } from './shelter-settings.js';
import { fitModel, selectedUrl } from './selected-models.js';
import * as THREE from 'three';
import { streamModel } from './streaming.js';
import shelterUrl from './assets/forest-shelters.glb?url';

// The stairwell spans exactly two 2.5 m terrain cells. Its origin is the bottom landing.
const locations = [[36.25, 185], [-38.75, 275], [38.75, 300]];
const layouts = readShelters();
const uniqueStyles = new Set(layouts.map(([style]) => style)).size === locations.length;
export const shelters = layouts.map(([style, basement], site) => {
  const [x, z] = locations[site];
  return { x, z, style: uniqueStyles ? style : site, site, basement, cellar: basement > 0,
    bay: basement === 1 ? -4 : -6, supplies: basement === 1 ? 'medkit' : 'smallPack' };
});
export const lodges = forestPlans();
shelters.push(...lodges);
const depth = 3.6;
export function nearShelter(x, z) {
  return shelters.some(s => Math.abs(x - s.x) < 8 && z > s.z - 12 && z < s.z + 20);
}

export function stairwell(x, z) {
  return shelters.find(s => s.cellar && Math.abs(x - s.x) < 1.25 && z >= s.z && z <= s.z + 5);
}

export function cellarAt(x, z, y) {
  if (y >= -.15) return;
  return shelters.find(s => s.cellar && Math.abs(x - s.x) < 5.1 && z > s.z - 10.1 && z < s.z + 5);
}

export function shelterFloor(x, z, previous) {
  const stair = stairwell(x, z);
  if (stair) return -depth + (z - stair.z) * depth / 5;
  const cellar = cellarAt(x, z, previous);
  if (cellar && z < cellar.z) return -depth;
  return null;
}

export function addShelters(scene, { box, gabledRoof, solidBounds, batchFurniture, mapBuildings, addCollider,
  placeLoot, masonry, floorboards, furnitureWood, shingles, tileRoof, clue }) {
  const beam = furnitureWood.clone();
  beam.color.setHex(0x85634b);
  const stone = masonry.clone();
  stone.color.setHex(0x9c998c);
  const sites = shelters.map(hut => {
    const { x, z, cellar, bay, supplies, style: i, site, basement } = hut;
    const shell = new THREE.Group();
    shell.position.set(x, 0, z);
    scene.add(shell);
    const rear = hut.rear ?? (cellar ? -2 : 1);
    const mid = (8 + rear) / 2;
    const half = hut.half ?? (i === 1 ? 4.5 : i === 2 ? (cellar ? 3.65 : 3) : 4);
    const wood = floorboards.clone();
    wood.color.setHex([0xb98c68, 0x829589, 0x9c7361][i]);
    const props = [];
    function piece(px, y, pz, w, h, d, mat, solid = true) {
      box(w, h, d, mat, px, y, pz, shell);
      if (solid) solidBounds(x + px, y, z + pz, w, h, d);
    }
    function prop(name, px, y, pz, scale = 1, angle = 0) {
      props.push({ name, px, y, pz, scale, angle });
    }
    mapBuildings.push({ x, z: z + mid, width: half * 2, depth: 8 - rear, enterable: true, hut: true, cellar });

    const cap = new THREE.Group();
    gabledRoof(0, mid, half * 2, 8 - rear, 3.15, cap, i === 1 ? tileRoof : shingles, wood);
    solidBounds(x, 3.28, z + mid, half * 2, .2, 8 - rear);
    // Fit the plank floor around the stair opening, leaving the steps exposed.
    if (cellar) {
      for (const side of [-1, 1]) piece(side * (half + 1.25) / 2, -.04, 2.5, half - 1.25, .12, 5, wood, false);
      piece(0, -.04, -1, half * 2, .12, 2, wood, false);
      piece(0, -.04, 6.5, half * 2, .12, 3, wood, false);
    } else piece(0, -.04, mid, half * 2, .12, 8 - rear, wood, false);
    piece(0, 1.57, rear, half * 2, 3.14, .18, wood);
    piece(0, 2.74, 8, 2.2, .82, .2, wood);
    for (const side of [-1, 1]) {
      const windowX = side * (half + 1) / 2;
      const jamb = (half - 2.32) / 2;
      for (const sign of [-1, 1]) piece(windowX + sign * (.66 + jamb / 2), 1.57, 8, jamb, 3.14, .2, wood);
      piece(windowX, .61, 8, 1.32, 1.22, .2, wood);
      piece(windowX, 2.7, 8, 1.32, .88, .2, wood);
      piece(windowX, 1.22, 8, 1.6, .11, .44, beam, false);
      piece(windowX, 1.74, 8, .065, 1.04, .12, beam, false);
      if (i === 2) {
        for (const sign of [-1, 1]) box(1.56, .17, .06, beam, windowX, 1.75, 8.16, shell).rotation.z = sign * .42;
      }
      const edge = half * side;
      for (const pz of [rear, mid, 8]) piece(edge, 1.59, pz, .31, 3.18, .32, beam);
      // The high openings admit daylight while the sill stops the player.
      for (const end of [-1, 1]) {
        const span = (8 - rear) / 2 - 1;
        piece(edge, 1.57, mid + end * (span / 2 + 1), .18, 3.14, span, wood);
      }
      piece(edge, .59, mid, .18, 1.18, 2, wood);
      piece(edge, 2.72, mid, .18, .84, 2, wood);
      piece(edge, 1.18, mid, .38, .09, 2.28, beam);
      piece(edge, 1.76, mid, .1, 1.12, .09, beam);
      for (const py of [.24, 2.97]) piece(edge, py, mid, .24, .16, 8 - rear, beam, false);
      piece(side * 1.03, 1.19, 8, .16, 2.38, .3, beam);
    }
    if (hut.generated) {
      // Both rooms share a 1.8 m opening. Keep furnishings past the turning space.
      for (const side of [-1, 1]) {
        const end = hut.gap + side * .9;
        piece((side * half + end) / 2, 1.57, mid, half - side * end, 3.14, .14, wood);
        piece(end, 1.2, mid, .13, 2.4, .21, beam);
      }
      piece(hut.gap, 2.77, mid, 1.8, .74, .14, wood);
      prop('bed_floor', half - 1.55, 0, rear + 1.58, .9);
      solidBounds(x + half - 1.55, .28, z + rear + 1.58, 1.75, .56, 2.3);
    }
    prop('DoorFrame_Flat_WoodDark', 0, .02, 8.08, [1.39, 1.06, 1]);
    prop('Prop_Chimney', -half * .55, 2.6, rear + 1.4, i === 1 ? .98 : .82);
    piece(-1.29, 2.02, 8.31, .19, .33, .2, clue, false);
    piece(-1.29, 2.22, 8.31, .31, .08, .34, beam, false);
    prop('Roof_FrontSupports', 0, 3.08, 8, [half / 2.68, 1, 1]);
    if (i !== 2) {
      piece(0, 2.72, 9, 5.6, .15, 2.45, beam, false);
      for (const side of [-1, 1]) {
        piece(side * 2.6, 1.35, 10, .16, 2.7, .16, beam);
        prop('Prop_WoodenFence_Single', side * 2.6, 0, 9, 1, Math.PI / 2);
        solidBounds(x + side * 2.6, .43, z + 9, .15, .86, 2);
      }
    }
    if (i === 0) {
      prop('Prop_Wagon', half + 1.7, .02, 6, .9);
      solidBounds(x + half + 1.7, .7, z + 5, 1.7, 1.4, 3.4);
    }
    const table = half - 1;
    prop('table_medium', table, 0, 6.2, .84);
    solidBounds(x + table, .42, z + 6.2, 1.62, .84, 1.62);
    placeLoot(hut.generated ? supplies : ['water', 'food', 'axe'][site], x + table - .4, z + 6.2, .88);
    prop(i === 2 ? 'bed_floor' : 'crates_stacked', -table, 0, rear + 1.6, .75);
    solidBounds(x - table, .55, z + rear + 1.6, 1.45, 1.1, 1.7);
    if (cellar) {
      for (const side of [-1, 1]) {
        piece(side * 1.34, -1.34, 2.5, .18, 4.52, 5, stone);
        piece(side * 1.34, .95, 2.5, .24, .12, 5.1, beam);
        piece(side * 5, -1.88, -5, .3, 3.76, 10, stone);
        piece(side * 3.15, -1.88, 0, 3.8, 3.76, .25, stone);
      }
      piece(0, .33, -.08, 2.65, 1.25, .2, beam);
      piece(0, -1.9, -10, 10, 3.8, .3, stone);
      piece(0, -.19, -5, 10, .34, 10, beam);
      piece(0, -depth - .1, -5, 10, .2, 10, masonry, false);
      for (let j = 0; j < 20; j++) {
        piece(0, -depth + j * .18, (j + .5) * .25, 2.5, .18, .26, wood, false);
      }
      // The central arch separates the entry bay from the stores.
      for (const side of [-1, 1]) {
        piece(side * 3.27, -1.9, bay, 3.46, 3.4, .42, stone);
        piece(side * 1.52, -1.9, bay, .25, 3.4, .74, beam);
        prop('torch_mounted', side * 1.52, -1.7, bay + .39, .7);
        piece(side * 1.52, -1.33, bay + .66, .12, .22, .12, clue, false);
      }
      piece(0, -.76, bay, 3.25, .87, .74, beam);
      prop('wall_arched', 2.15, -depth, -9.73, [1.05, .84, .49]);
      prop('wall_shelves', -2.45, -depth, -9.52, [.88, .84, .63]);
      prop('shelf_small_candles', 2.6, -1.95, -9.41);
      prop('barrel_small_stack', -3.6, -depth, -2.1, .89);
      const clinic = basement === 1;
      streamModel(selectedUrl(clinic ? 'I9' : 'I10'), x, z, 38, source => {
        const prop = fitModel(source, 2.2);
        prop.position.set(3.45, -depth, -2.4);
        if (!clinic) prop.rotation.y = Math.PI / 2;
        shell.add(prop);
        return () => shell.remove(prop);
      });
      prop('chest', 3.75, -depth, -8.55, .69);
      prop('table_medium', 0, -depth, -8.51, .85);
      solidBounds(x, -depth + .425, z - 8.51, 1.7, .85, 1.7);
      for (const [px, pz, w, d] of [[-3.6,-2.1,1.7,1],[3.45,-2.4,1.55,2.7],
        [-2.45,-9.3,3.6,.9],[3.75,-8.55,1.15,1]]) solidBounds(x + px, -3, z + pz, w, 1.2, d);
      placeLoot(supplies, x - .32, z - 8.1, -depth + .93);
    }
    batchFurniture(shell);
    shell.add(cap);
    const hinge = new THREE.Group();
    hinge.position.set(-.925, .02, 8);
    shell.add(hinge);
    const door = box(1.85, 2.28, .105, wood, .925, 1.14, 0, hinge);
    for (const h of [.27, 1.94]) box(1.82, .15, .15, beam, .925, h, 0, hinge);
    box(.11, .11, .22, clue, 1.66, 1.05, 0, hinge);
    hut.entry = { front: x, z: z + 8, hinge, door, base: 0, swing: 1, normal: { x: 0, z: 1 },
      open: false, doorBounds: addCollider(door) };
    streamModel(shelterUrl, x, z, 128, models => {
      const decor = new THREE.Group();
      for (const { name, px, y, pz, scale, angle } of props) {
        const node = models.getObjectByName(name).clone();
        node.position.set(px, y, pz);
        node.rotation.y = angle;
        if (Array.isArray(scale)) node.scale.fromArray(scale);
        else node.scale.setScalar(scale);
        node.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
        decor.add(node);
      }
      shell.add(decor);
      return () => shell.remove(decor);
    });
    return { x, z, rear, half, shell };
  });
  return position => {
    let inside = false;
    for (const { shell, x, z, half, rear } of sites) {
      shell.visible = shell.position.distanceToSquared(position) < 140 ** 2;
      if (Math.abs(position.x - x) < half && position.z > z + rear && position.z < z + 8) inside = true;
    }
    return inside;
  };
}
