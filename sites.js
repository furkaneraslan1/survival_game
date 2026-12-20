import * as THREE from 'three';
import { fitModel, selectedUrl } from './selected-models.js';
import { streamModel } from './streaming.js';
import walls from './assets/site-walls.json';

// Measured in metres after fitting each model. The last value is its ground-floor offset.
const buildings = [
  ['B1', -16, 222, 6, 4, .38], ['B2', -21, 251, 7, 4.9, .23],
  ['B4', -22, 323, 7.8, 10, 1.12], ['B6', 23, 375, 7, 6.2, .61],
  ['V1', -19, 437, 13, 12.3, .15], ['V2', 18, 439, 10, 9.7, .12],
  ['V3', 22, 490, 14, 7, .42], ['V4', -21, 469, 6, 10, .72],
  ['V5', 22, 464, 12, 12, .02], ['V6', -20, 499, 11.3, 12, .05],
  ['V8', 23, 518, 10, 8, .21],
];
// Local bounds of the original door leaves and thresholds. The same rectangles
// clear the rendered entrance and the rasterised collision grid.
const openings = {
  B1: [-2.52, -1.27, -.14, 1.86],
  B2: [1.34, 2.54, 1.44, 2.5],
  B4: [1.48, 2.52, -.66, .66],
  B6: [-1.18, .08, .24, 3.18],
  V1: [-1.39, -.18, 1.23, 2.32],
  V2: [-1.96, -.62, 2.89, 3.9],
  V3: [-2.96, -1.68, 2.45, 3.5],
  V4: [.85, 2.11, 1.96, 5.2],
  V5: [2.15, 3.42, 1.95, 5.02],
};
function openDoor(model, x, z, [left, right, back, front]) {
  const planes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -x - right),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), x + left),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -z - front),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), z + back),
    new THREE.Plane(new THREE.Vector3(0, 1, 0), -2.17),
    new THREE.Plane(new THREE.Vector3(0, -1, 0), .04),
  ];
  const materials = [];
  model.traverse(node => {
    if (!node.isMesh) return;
    const material = node.material.clone();
    material.side = THREE.DoubleSide;
    material.clipIntersection = material.clipShadows = true;
    material.clippingPlanes = planes;
    node.material = material;
    materials.push(material);
  });
  return () => materials.forEach(m => m.dispose());
}

export const hospital = { x: -16, z: -254, width: 21, depth: 6 };
export const tours = {
  bus: [-18, 420], bike: [6, -420], clinic: [hospital.x + 15, hospital.z, Math.PI / 2],
  bunker: [-22, 371], farms: [-19, 511], cabins: [-16, 232],
  avenue: [-53, -383], refuge: [15, 354], tools: [-10, 475], groves: [34, 227],
  ridgeTrees: [-41, 357], rocks: [43, 477], lights: [-55, -410],
};
for (const [code, x, z, , depth] of buildings) {
  const door = openings[code];
  const offset = door ? (door[0] + door[1]) / 2 : code === 'V8' ? -.35 : .8;
  tours[code] = code === 'B4' ? [x + 7, z, Math.PI / 2] : [x + offset, z + depth / 2 + 4];
}
// V7 is a photogrammetry scan including the yard. Coordinates mark the porch.
export const forestFarms = [[-94, 189], [-89, 302]];
tours.V7 = [forestFarms[0][0], forestFarms[0][1] + 11];
tours.V7b = [forestFarms[1][0], forestFarms[1][1] + 11];
export function forestGrade(x, z) {
  if (x < -124 || x > -62 || z < 150 || z > 330) return 1;
  let grade = 1;
  for (const [cx, cz] of forestFarms) {
    const edge = Math.max(Math.abs(x - cx) - 14, Math.abs(z - cz + 4) - 11);
    grade = Math.min(grade, THREE.MathUtils.smoothstep(edge, 0, 12));
  }
  return grade;
}

// Remove stray ground and collapsed scan triangles only in the walkable room.
// Keep the photographed porch, siding and roof, with the original entrance axis.
function clearScan(model, x, z) {
  const materials = [];
  model.traverse(node => {
    if (!node.isMesh) return;
    const mat = node.material = node.material.clone();
    materials.push(mat);
    mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = shader => {
      shader.uniforms.porch = { value: new THREE.Vector2(x, z) };
      shader.vertexShader = 'varying vec3 scanPoint;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\nscanPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = 'varying vec3 scanPoint; uniform vec2 porch;\n' + shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec2 p = scanPoint.xz - porch;
        if (p.x < -10.3 || p.x > 10.9 || p.y < -11.2 || p.y > 4.2) discard;
        if (scanPoint.y < 0.1 || (p.y > 0.65 && scanPoint.y < 1.95)) discard;
        if (scanPoint.y < 2.48 && p.y > -5.4 && p.y < -0.08 && abs(p.x) < 6.2) discard;
        if (scanPoint.y < 2.19 && abs(p.x) < 0.81 && p.y > -1.0) discard;`);
    };
    node.castShadow = false;
  });
  return () => materials.forEach(m => m.dispose());
}

export function loadingHeight(x, z) {
  if (x >= -13.5 && x < -10.5 && Math.abs(z - 466) <= .7) return (x + 13.5) * .7;
  if (x >= -10.5 && x <= -7.1 && Math.abs(z - 466) <= 1.55) return 2.1;
  return null;
}

export function insideSites(x, z) {
  return forestFarms.some(([cx, cz]) => Math.abs(x - cx) < 6.2 && z <= cz && z > cz - 5.4) ||
    Math.abs(x - hospital.x) < hospital.width / 2 && Math.abs(z - hospital.z) < 2 ||
    (z > 215 && z < 525 && buildings.some(([, bx, bz, w, d]) =>
      Math.abs(x - bx) < w / 2 && Math.abs(z - bz) < d / 2));
}

export function northGrade(x, z) {
  return THREE.MathUtils.smoothstep(Math.max(Math.abs(x + 55) - 54, Math.abs(z + 440) - 64), 0, 23);
}

export function nearSites(x, z) {
  return forestFarms.some(([cx, cz]) => Math.abs(x - cx + 1.5) < 13 && z > cz - 13 && z < cz + 6) ||
    (Math.abs(x - 36) < 16 && Math.abs(z - 217) < 9) ||
    (Math.abs(x + 41) < 18 && Math.abs(z - 346) < 10) ||
    (x > -104 && x < 1 && z < -380 && z > -505) ||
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

export function addSites(scene, { solidBounds, mapBuildings, placeChest, placeLoot, box, masonry, floorboards, batchFurniture }) {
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
      const x0 = (i - .5) * .16, x1 = x0 + w * .16;
      const z0 = (j - .5) * .16, z1 = z0 + d * .16;
      const piece = (a, b, c, e) => {
        if (b > a && e > c) wall(x + (a + b) / 2, z + (c + e) / 2, b - a, e - c, 2.6, y);
      };
      const gap = openings[code];
      if (!gap || x1 <= gap[0] || x0 >= gap[1] || z1 <= gap[2] || z0 >= gap[3]) {
        piece(x0, x1, z0, z1);
        continue;
      }
      const [left, right, back, front] = gap;
      piece(x0, left, z0, z1);
      piece(right, x1, z0, z1);
      piece(Math.max(x0, left), Math.min(x1, right), z0, back);
      piece(Math.max(x0, left), Math.min(x1, right), front, z1);
    }
  }
  function marker(x, z, width, depth, enterable = false) {
    mapBuildings.push({ x, z, width, depth, enterable });
  }
  for (const [code, x, z, w, d, floor] of buildings) {
    const gap = openings[code];
    prop(code, x, z, Math.max(w, d), .025 - floor, 0, 111,
      gap ? model => openDoor(model, x, z, gap) : undefined);
    marker(x, z, w, d, true);
    if (code === 'V8') {
      wall(x - .4, z - 3.1, 7.7, .19);
      for (const side of [-1, 1]) {
        wall(x - .4 + side * 3.85, z - .05, .19, 6.1);
        wall(x - .4 + side * 2.2, z + 3, 3.2, .19);
      }
    } else footprint(code, x, z);
  }
  for (const [x, z] of forestFarms) {
    prop('V7', x + 4.9, z - 6.08, 42, -1.82, 0, 96, model => clearScan(model, x, z));
    mapBuildings.push({ code: 'V7', x: x + .25, z: z - 5.25, width: 20.5, depth: 10.5, enterable: true });
    const room = new THREE.Group();
    room.position.set(x, 0, z);
    scene.add(room);
    box(12.4, .1, 5.6, floorboards, 0, -.01, -2.66, room);
    box(12.4, .14, 5.6, floorboards, 0, 2.47, -2.66, room);
    function panel(dx, dz, w, d) {
      box(w, 2.4, d, floorboards, dx, 1.2, dz, room);
      wall(x + dx, z + dz, w, d, 2.4);
    }
    panel(0, -5.3, 12.4, .18);
    for (const side of [-1, 1]) {
      panel(side * 6.1, -2.7, .18, 5.4);
      panel(side * 3.5, -.26, 5.4, .16);
      wall(x + side * 3.5, z, 5.4, .5);
    }
    wall(x - 7.9, z - 5, 3.4, 10);
    wall(x + 8.1, z - 5, 3.8, 10);
    wall(x, z - 7.85, 12.4, 5);
    box(1.65, .24, .24, floorboards, 0, 2.29, -.22, room);
    box(5.8, .12, 3.5, floorboards, 0, -.015, 1.6, room);
    for (const side of [-1, 1]) {
      box(.16, 2.44, .32, steel, side * .89, 1.22, .42, room);
      box(.16, 2.85, .16, steel, side * 2.74, 1.425, 3.16, room);
      wall(x + side * 2.74, z + 3.16, .16, .16);
      box(.16, 2.4, .16, steel, side * 2.85, 1.2, -5.14, room);
    }
    box(1.93, .2, .31, steel, 0, 2.27, .42, room);
    box(5.8, .17, .22, steel, 0, 2.78, 3.16, room);
    batchFurniture(room);
    placeChest(x - 4.6, z - 4, .05, ['apple', 'bandage', 'salvage']);
    prop('I3', x + 3.5, z - 3.5, 1.95, .05);
    wall(x + 3.5, z - 3.5, 1.95, .84, .8);
    placeLoot('apple', x + 3.5, z - 3.5, .9);
  }
  // Floors and furnishings for the open-backed farm shells.
  const rooms = new THREE.Group();
  scene.add(rooms);
  box(4.35, .1, 6.68, floorboards, 16.75, -.015, 439, rooms);
  box(13.25, .1, 5.04, floorboards, 21.9, -.015, 490.34, rooms);
  box(2.24, .1, 6.96, floorboards, -19.44, -.015, 467.8, rooms);
  box(1.6, .75, .65, floorboards, -22.5, .38, 249.65, rooms);
  wall(-22.5, 249.65, 1.6, .65, .76);
  placeLoot('food', -22.5, 249.65, .77, 'L6', .58);
  prop('I3', 25, 489.1, 1.95, .045);
  wall(25, 489.1, 1.95, .95, .83);
  placeLoot('food', 25, 489.1, .89);
  prop('I1', 16.1, 437, 2.1, .045, Math.PI / 2);
  wall(16.1, 437, 1, 2.1, .94);
  batchFurniture(rooms);
  // North approach.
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
  // Park parallel to the curbs. Keep crossings and station approaches clear.
  for (const [code, x, z, turn] of [
    ['T5', -29.4, -280, false], ['T4', 34.7, -247, false], ['T9', 49, -235, true],
    ['T5', -45, -267.3, true], ['T4', 61.4, -210, false], ['T5', 98.6, -306, false],
    ['T4', -110, -299, true], ['T5', -93.4, -248, false], ['T5', 14, -203, true],
    ['T4', -61.4, -344, false], ['T9', -49, -331, true], ['T4', 112, -203, true],
  ]) {
    const bus = code === 'T9';
    const length = bus ? 9.8 : 4.55;
    const width = bus ? 2.55 : 1.95;
    prop(code, x, z, length, .04, turn !== bus ? Math.PI / 2 : 0, bus ? 90 : 66);
    wall(x, z, turn ? length : width, turn ? width : length, bus ? 3 : 1.55);
  }
  // Fit the original east-facing hospital corridor inside the 24 m city block.
  const { x: hx, z: hz, width } = hospital;
  const front = hx + width / 2;
  prop('S9', hx, hz, 30, .07, 0, 102, model => { model.scale.x *= width / 30; });
  mapBuildings.push({ ...hospital, enterable: true, hospital: true });
  const clinicWall = new THREE.MeshStandardMaterial({ color:0xbab7a9, roughness:.9 });
  const clinicPane = new THREE.MeshStandardMaterial({ color:0x38484d, roughness:.35 });
  const red = new THREE.MeshStandardMaterial({ color: 0x9b3029 });
  const white = new THREE.MeshBasicMaterial({ color: 0xfff7df });
  trim(hx, 3.54, hz, width + .6, .28, 6.6);
  trim(front, 3.13, hz, .5, .8, 6.24, red);
  trim(front + .27, 3.13, hz, .06, .58, .16, white);
  trim(front + .27, 3.13, hz, .06, .16, .58, white);
  for (const side of [-1, 1]) {
    trim(front, 1.4, hz + side * 2.25, .25, 2.72, 1.54, clinicWall);
    trim(front, 1.4, hz + side * 1.5, .36, 2.7, .16);
    wall(hx, hz + side * 2.25, width, 1.5);
    trim(hx, 1.75, hz + side * 3, width, 3.4, .16, clinicWall);
    for (let bay=-3;bay<=3;bay++) {
      const bx=hx+bay*2.89;
      trim(bx,1.7,hz+side*3.1,2.32,1.64,.14);
      trim(bx,1.7,hz+side*3.19,2.17,1.5,.06,clinicPane);
      trim(bx,1.7,hz+side*3.24,.075,1.5,.07,clinicWall);
      trim(bx,2,hz+side*3.24,2.17,.075,.07,clinicWall);
      trim(bx,.86,hz+side*3.15,2.52,.12,.39,clinicWall);
    }
    trim(hx, 3.13, hz + side * 3.1, width, .48, .12, red);
    trim(hx, 3.13, hz + side * 3.18, .4, .1, .05, white);
    trim(hx, 3.13, hz + side * 3.18, .1, .4, .05, white);
  }
  wall(hx - width / 2, hz, .25, 6);
  trim(hx - width / 2, 1.75, hz, .25, 3.4, 6, clinicWall);
  solidBounds(hx, 2.84, hz, width, .2, 6);
  prop('I6', front - 2.1, hz + .95, 1.18, .11, -.9);
  wall(front - 2.1, hz + .95, .85, .7, 1);
  prop('I3', hx - 7, hz, 1.95, .11);
  wall(hx - 7, hz, 1.95, .95, .91);
  prop('L3', hx - 7.45, hz, .65, .93);
  placeLoot('medkit', hx - 6.5, hz, .94, 'L1', .38);
  placeLoot('bandage', hx - 7, hz + .24, .94, 'L4', .34);
  placeLoot('crowbar', hx - 7, hz - .29, .96);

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
  marker(-10.3, 466, 6.4, 3.1, true);
  prop('C11', -8.8, 468, 2.9, 0, Math.PI, 112);
  wall(-8.8, 467.89, 2.9, .64, 2.1);
  prop('I10', -12, 468, 2.2);
  wall(-12, 468, 2.2, .69, 1.2);
  prop('I3', -19, 495.4, 1.95, .045);
  wall(-19, 495.4, 1.95, .95, .83);
  placeLoot('bat', -19, 495.4, .89);
  placeChest(-14.6, 221.1, .04, ['axe', 'bandage']);
  placeChest(-19.1, 249.94, .04, ['food', 'water', 'knife']);
  placeChest(-23, 321, .06, ['water', 'smallPack']);
  placeChest(24.3, 373.5, .05, ['bandage', 'food']);
  prop('I3', 16, 468, 1.95);
  wall(16, 468, 1.95, .95, .8);
  placeLoot('food', 16, 468, .84, 'L10', .87);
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
  return position => {
    rooms.visible = Math.abs(position.x) < 140 && Math.abs(position.z - 465) < 135;
    dock.visible = Math.abs(position.x + 10) < 112 && Math.abs(position.z - 466) < 112;
    exterior.visible = Math.abs(position.x - hx) < 155 && Math.abs(position.z - hz) < 155;
    if (bunker.model) bunker.model.visible = inBunker(position.x, position.z, position.y);
  };
}
