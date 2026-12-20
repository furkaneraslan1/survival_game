import { districtLayout } from './generation.mjs';
import * as T from 'three';
import { seed } from './terrain-designs.js';
import { stationTexture } from './station-studies.js';

export const hospital = { ...districtLayout.hospital, width: 19, depth: 18, code: 'HC01', hospital: true, enterable: true };
export const ground = .14, rise = 3.6;
export const clinicEntrance = [hospital.x + 16, hospital.z, Math.PI / 2];

export function inHospital(x, z) {
  return Math.abs(x - hospital.x) < 9.5 && Math.abs(z - hospital.z) < 9;
}
export function clinicStairs(x, z) {
  return x > hospital.x - 9.5 && x < hospital.x - 6.5 && Math.abs(z - hospital.z) < 3;
}
export function clinicFloor(x, z, y) {
  if (!inHospital(x, z)) return null;
  if (clinicStairs(x, z)) return ground + (hospital.z + 3 - z) * rise / 6;
  return ground + (y >= ground + rise / 2 ? rise : 0);
}

export function addHospital(scene, { box, solidBounds, mapBuildings, placeLoot, batchFurniture }) {
  mapBuildings.push(hospital);
  const shell = new T.Group(), floors = [new T.Group(), new T.Group()];
  shell.name = 'HC01';
  shell.position.set(hospital.x, ground, hospital.z);
  scene.add(shell);
  const mat = (color, kind) => new T.MeshStandardMaterial({ color, roughness: .82,
    map: kind ? stationTexture(kind) : null });
  const plaster = mat(0xdad6c5, 'stone'), cream = mat(0xc5c7b9), tile = mat(0xb4c3b8, 'tiles');
  const frame = mat(0x364343), glass = mat(0x39525b), steel = mat(0x85908b);
  const teal = mat(0x387875), red = mat(0x9d312f), rust = mat(0x774e39);
  const sheets = mat(0xb7c6bc, 'stone'), blue = mat(0x376473), black = mat(0x1c282c);
  const bulb = new T.MeshBasicMaterial({ color: 0xfff0cb });
  const signs = new Map();
  // Soft plaster keeps the tiled strips and painted door codes legible.
  plaster.emissive.setHex(0x383832);
  plaster.emissiveIntensity = .65;
  const blood = mat(0x57241c);
  const rng = seed(8421);
  let parent = shell, level = 0;
  // Coordinates are relative to the middle of each floor. Only solid objects
  // register bounds, so handles, instruments and wall trim don't snag players.
  function part(x, y, z, w, h, d, material, solid = false) {
    if (solid) solidBounds(hospital.x + x, ground + level + y, hospital.z + z, w, h, d);
    const mesh = box(w, h, d, material, x, y, z, parent);
    if (material.map && !material.isMeshBasicMaterial) {
      const uv = mesh.geometry.attributes.uv;
      for (let i = 0; i < 24; i++) {
        const [a, b] = i < 8 ? [d, h] : i < 16 ? [w, d] : [w, h];
        uv.setXY(i, uv.getX(i) * a / 4, uv.getY(i) * b / 4);
      }
    }
    return mesh;
  }
  function sign(text, x, y, z, w, h, rotation = 0, color = '#175554') {
    if (!signs.has(text)) {
      const c = document.createElement('canvas');
      c.width = 768;
      c.height = Math.round(768 * h / w);
      const ctx = c.getContext('2d');
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = ctx.fillStyle = '#f9f3de';
      ctx.lineWidth = 4;
      ctx.strokeRect(7, 7, 754, c.height - 14);
      ctx.textAlign = 'center';
      ctx.font = 'bold ' + Math.floor(c.height * .61) + 'px Arial';
      ctx.fillText(text, 384, c.height * .73, 720);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      signs.set(text, new T.MeshBasicMaterial({ map }));
    }
    part(x, y, z, w, h, .035, signs.get(text)).rotation.y = rotation;
  }
  function wall(x, z, w, d, finish = plaster) {
    part(x, 1.7, z, w, 3.4, d, finish, true);
    part(x, .61, z, w + .018, 1.22, d + .018, level ? blue : teal);
    part(x, .17, z, w + .04, .13, d + .04, frame);
    part(x, 1.21, z, w + .039, .06, d + .039, steel);
  }
  function bed(x, z, surgery = false) {
    part(x, .68, z, 1.02, .18, 2.14, steel);
    part(x, .32, z, .66, .48, 1.12, frame);
    solidBounds(hospital.x + x, ground + level + .53, hospital.z + z, 1.15, 1.06, 2.18);
    for (const end of [-1, 1]) part(x, .19, z + end * .91, 1.02, .068, .13, steel);
    part(x, .83, z, 1.12, .18, 2.22, surgery ? teal : sheets);
    part(x, .964, z + Math.sign(z) * .74, .84, .12, .43, cream);
    part(x, .956, z - Math.sign(z) * .35, 1.14, .085, 1.38, surgery ? blue : teal);
    for (const side of [-1, 1]) {
      part(x + side * .565, 1.12, z, .042, .048, 1.74, steel);
      for (const end of [-1, 1]) {
        part(x + side * .565, .95, z + end * .84, .044, .38, .04, steel);
        part(x + side * .45, .09, z + end * .93, .13, .18, .15, black);
      }
    }
    part(x + .84, 1.06, z, .034, 2.1, .034, steel);
    part(x + .84, 2.11, z, .39, .03, .04, steel);
    part(x + .99, 1.93, z, .14, .29, .1, cream);
    part(x + .99, 1.91, z, .15, .07, .11, red);
  }
  function monitor(x, y, z) {
    part(x, y, z, .73, .5, .15, black);
    part(x, y - .29, z, .09, .21, .09, steel);
    for (let i = 0; i < 14; i++) {
      const pulse = i === 6 ? .19 : i === 7 ? -.24 : i === 8 ? .05 : 0;
      part(x - .26 + i * .04, y + pulse / 3, z + .079, .045, .014 + Math.abs(pulse), .01, bulb);
    }
  }
  function supplies(x, z, items) {
    part(x, .49, z, 3.44, .98, .83, cream, true);
    part(x, .998, z, 3.51, .075, .9, steel);
    for (let j = -1; j <= 1; j++) {
      part(x + j * 1.12, .49, z - Math.sign(z) * .422, 1.07, .86, .03, teal);
      part(x + j * 1.12, .78, z - Math.sign(z) * .47, .3, .045, .055, steel);
    }
    items.forEach((id, i) => placeLoot(id, hospital.x + x + (i - (items.length - 1) / 2) * .96,
      hospital.z + z - Math.sign(z) * .11, ground + level + 1.05));
  }
  const labels = [['PHARMACY', 'TRIAGE', 'WARD 01', 'RECEPTION'], ['RECOVERY', 'OPERATING ROOM', 'WARD 02', 'WARD 03']];
  for (let i = 0; i < 2; i++) {
    level = i * rise;
    parent = floors[i];
    parent.name = 'HC01-' + (i + 1);
    parent.position.y = level;
    if (i === 0) part(0, -.06, 0, 19, .12, 18, tile);
    else {
      part(1.5, -.1, 0, 16, .2, 18, tile, true);
      part(-8, -.1, 6, 3, .2, 6, tile, true);
      part(-8, -.1, -6, 3, .2, 6, tile);
      // Leave toe clearance where the ramp meets the upper landing.
      solidBounds(hospital.x - 8, ground + rise - .1, hospital.z - 6.15, 3, .2, 5.7);
    }
    wall(-9.38, 0, .24, 18);
    for (const s of [-1, 1]) {
      wall(0, s * 8.88, 19, .24);
      wall(9.38, s * 5.2, .24, 7.6);
      wall(1.7, s * 5.54, .15, 6.56);
      wall(-4.74, s * 5.54, .16, 6.56);
      for (const x of [-7.65, -4.6, -1.55, 1.5, 4.55, 7.6]) {
        part(x, 1.88, s * 9.02, 2.43, 1.86, .13, cream);
        part(x, 1.88, s * 9.11, 2.24, 1.67, .074, glass);
        part(x, 1.9, s * 9.16, .08, 1.76, .04, frame);
        part(x, 2.17, s * 9.16, 2.28, .07, .04, frame);
        part(x, .94, s * 9.12, 2.61, .11, .36, steel);
        if (x === -4.6 && !i) for (let k = 0; k < 3; k++) {
          part(x, 1.48 + k * .39, s * (9.21 + k * .03), 2.64, .21, .054, rust).rotation.z = k * .21 - .27;
        }
      }
      for (const z of [3.2, 5.5, 7.8]) {
        part(9.53, 1.84, s * z, .12, 1.9, 1.83, frame);
        part(9.61, 1.84, s * z, .06, 1.72, 1.67, glass);
        part(9.66, 1.84, s * z, .05, 1.81, .055, cream);
        part(9.66, 2.16, s * z, .05, .08, 1.7, cream);
      }
      part(0, 3.34, s * 9.06, 19.14, .37, .18, red);
      part(9.55, 3.29, s * 5.1, .15, .47, 7.8, red);
      // The reception bay opens directly onto the entrance lobby.
      const open = !i && s > 0;
      for (const [a, b] of [[-4.8, -2.72], [-.64, 1.72], ...open ? [] : [[1.72, 3.98], [6.38, 9.34]]]) {
        wall((a + b) / 2, s * 2.3, b - a, .17);
      }
      for (const [j, x] of [-1.68, 5.18].entries()) {
        const name = labels[i][j + (s > 0 ? 2 : 0)];
        part(x, 2.96, s * 2.3, 2.46, .82, .19, cream, true);
        sign(name, x, 2.92, s * 2.17, 2.39, .46, s > 0 ? Math.PI : 0, name === 'OPERATING ROOM' ? '#93332c' : '#175554');
        for (const dx of [-1, 1]) part(x + dx * (j ? 1.2 : 1.04), 1.28, s * 2.3, .09, 2.56, .21, frame);
      }
      for (const x of [-1.6, 5.2]) part(x, 3.34, s * 5.44, 1.9, .06, .54, bulb);
    }
    // Worn corridor, room number plates and oxidised wall rails.
    for (let n = 0; n < 50; n++) {
      const x = rng() * 12 - 4, z = rng() * 3.9 - 1.95;
      const paper = n % 3 === 0;
      part(x, .015 + n * .0001, z, paper ? .22 : .04 + rng() * .12, .004,
        paper ? .31 : .09 + rng() * .11, paper ? cream : blood).rotation.y = rng() * 4;
    }
    for (const s of [-1, 1]) {
      for (const x of [-3.78, .48, 2.78, 7.98]) {
        if (!i && s > 0 && x > 1) continue;
        part(x, .92, s * 2.15, 1.73, .078, .075, steel);
        part(x, .95, s * 2.14, 1.77, .03, .08, cream);
      }
      for (const x of [-1.47, 5.38]) {
        if (!i && s > 0 && x > 1) continue;
        sign('✚   MEDICAL SUPPLIES', x, 1.89, s * 8.71, 2.41, .39, s > 0 ? Math.PI : 0, '#853132');
        part(x, 1.67, s * 8.68, 2.66, .04, .11, steel);
      }
    }
    if (i) wall(9.38, 0, .24, 2.8);
    else part(9.38, 2.99, 0, .24, .86, 2.85, plaster, true);
    for (const x of [-5, 0, 5]) part(x, 3.32, 0, 1.68, .07, .38, bulb);
    part(0, .006, -.78, 13, .01, .092, i ? red : teal);
    part(-6.5, 1.53, 0, .16, 3.1, 6.03, plaster, true);
    part(-8, .56, i ? 3 : -3, 2.85, 1.12, .14, steel, true);
    sign(i ? '←  DOWN   /   EXIT' : 'UP   /   SURGERY  →', -6.395, 1.86, 0, 3.46, .59, Math.PI / 2);
    sign(i ? '02' : '01', -9.23, 1.65, i ? -4.8 : 4.8, 1.1, .89, Math.PI / 2);
    bed(-3.31, 5.08);
    bed(.28, 5.08);
    supplies(-1.47, 8.12, ['bandage', 'medkit', 'bandage']);
    supplies(-1.47, -8.12, i ? ['medkit', 'bandage'] : ['medkit', 'bandage', 'medkit']);
    supplies(5.38, -8.12, i ? ['medkit', 'bandage', 'medkit'] : ['bandage', 'crowbar']);
    if (i) {
      bed(-3.18, -5.23);
      bed(3.25, 5.1);
      bed(7.37, 5.1);
      supplies(5.38, 8.12, ['bandage', 'medkit', 'bandage']);
      bed(5.21, -5.31, true);
      part(5.21, 2.96, -5.31, .07, .97, .07, steel);
      for (const s of [-1, 1]) {
        part(5.21 + s * .52, 2.52, -5.31, 1.06, .084, .085, steel);
        part(5.21 + s * .83, 2.34, -5.31, .06, .36, .06, steel);
        const dome = new T.Mesh(new T.CylinderGeometry(.27, .44, .21, 24), steel);
        dome.position.set(5.21 + s * .83, 2.16, -5.31);
        parent.add(dome);
        for (let k = 0; k < 8; k++) part(5.21 + s * .83 + Math.cos(k * .785) * .28, 2.05,
          -5.31 + Math.sin(k * .785) * .28, .105, .034, .105, bulb);
      }
      part(7.44, .64, -6.12, 1.04, 1.28, .64, cream, true);
      monitor(7.44, 1.67, -6.12);
      sign('OR  02', 5.28, 2.69, -8.71, 2.82, .64, 0, '#8c302a');
      for (let k = 0; k < 18; k++) {
        const stain = new T.Mesh(new T.CircleGeometry(.036 + rng() * .09, 8), blood);
        stain.rotation.x = -Math.PI / 2;
        stain.position.set(5.2 + rng() * .42 - .21, 1.003 + k * .0001, -5.13 + rng() * .55);
        parent.add(stain);
      }
      for (let k = 0; k < 15; k++) {
        part(2.48 + .052 * Math.sin(k * 2), 1.52, -6.48 + k * .2, .084, 2.33, .214, k % 2 ? teal : blue);
      }
      part(2.5, 2.74, -5.07, .083, .061, 3.47, steel);
      solidBounds(hospital.x + 2.5, ground + level + 1.52, hospital.z - 5.07, .16, 2.4, 3.1);
      part(0, 3.53, 0, 19.45, .25, 18.4, plaster, true);
    } else {
      bed(3.11, -5.43);
      bed(7.4, -5.43);
      for (let j = 0; j < 4; j++) {
        part(-3.92, .38 + j * .56, -5.23, .78, .064, 3.53, steel, true);
        for (let k = 0; k < 9; k++) part(-3.88, .54 + j * .56, -6.6 + k * .33, .33, .25, .24, (j + k) % 3 ? cream : teal);
      }
      part(4.8, .57, 3.55, 4.52, 1.14, .8, teal, true);
      part(4.8, 1.16, 3.55, 4.63, .11, .91, cream);
      sign('RECEPTION', 4.8, .74, 3.115, 2.94, .48, Math.PI);
      monitor(4.03, 1.58, 3.56);
      for (let k = 0; k < 5; k++) {
        part(3.17 + k * 1.11, .48, 7.71, .97, .19, .69, blue, true);
        part(3.17 + k * 1.11, .81, 8.05, .97, .79, .13, blue);
        part(3.17 + k * 1.11, .22, 7.73, .1, .44, .11, steel);
      }
    }
    for (const side of [-1, 1]) {
      // Painted steel window frames and frosted panes on the room side.
      for (const x of [-3.36, .34, 3.17, 7.47]) {
        part(x, 2.11, side * 8.735, 1.16, 1.32, .057, frame);
        part(x, 2.11, side * 8.69, 1, 1.15, .066, glass);
        for (let k = 0; k < 7; k++) part(x, 2.54 - k * .123, side * 8.62, 1.05, .045, .083, steel);
      }
    }
    batchFurniture(parent);
  }
  level = 0;
  parent = shell;
  for (let i = 0; i < 20; i++) {
    const h = (i + 1) * rise / 20;
    part(-8, h - .1, 2.85 - i * .3, 2.86, .2, .306, plaster);
    part(-8, h + .003, 2.97 - i * .3, 2.86, .01, .041, frame);
  }
  for (const s of [-1, 1]) {
    part(-8 + s * 1.23, 2.81, 0, .084, .085, 7.04, steel).rotation.x = Math.atan2(rise, 6);
    part(9.94, 1.41, s * 2.09, .24, 2.82, .24, cream, true);
    sign('NORTH CITY   /   HOSPITAL', 0, 5.45, s * 9.32, 9.2, 1.01, s < 0 ? Math.PI : 0, '#902e2c');
  }
  part(10.33, 2.98, 0, 2.22, .33, 5.61, frame, true);
  sign('EMERGENCY', 11.47, 2.98, 0, 5.59, .67, Math.PI / 2, '#972826');
  for (const side of [-1, 1]) {
    for (const z of [2.08, 4.38, 6.68, 8.82]) part(9.57, 3.46, side * z, .19, 6.94, .17, cream);
    for (let i = 0; i < 15; i++) {
      const h = .34 + rng() * 1.92;
      part(9.66, 6.72 - h / 2, side * (1.97 + rng() * 6.73), .04, h, .025, rust);
    }
  }
  part(9.58, 5.32, 0, .36, 4.14, 3.48, red);
  part(9.79, 5.46, 0, .09, 2.47, .73, bulb);
  part(9.79, 5.46, 0, .09, .73, 2.47, bulb);
  part(-2, 7.72, 2, 5.5, 1.12, 3.4, frame);
  for (let j = 0; j < 9; j++) part(.78, 7.29 + j * .11, 2, .08, .044, 3.2, steel);
  batchFurniture(shell);
  shell.add(...floors);
  return position => {
    shell.visible = Math.abs(position.x - hospital.x) < 155 && Math.abs(position.z - hospital.z) < 155;
  };
}
