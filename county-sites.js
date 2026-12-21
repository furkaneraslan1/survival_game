// County survey exteriors. All dimensions use atlas metres. One opaque draw per
// occupied chunk, including signs, masonry, glazing, and architectural trim.
import * as T from 'three';
import { landmarks } from './atlas/geography.mjs';
import { heightAt, roadDistance, biomeAt } from './county-land.mjs';
import { buildDistrict } from './chapter-scene.js';

const steel = 0x39464a,
  slate = 0x536064,
  chalk = 0xf1eddc,
  copper = 0xbb6640,
  clay = 0xd19272,
  teal = 0x437876,
  red = 0xd13529,
  yellow = 0xf5bd56,
  pi = Math.PI;
const labels = [
  ['ST. ALDEN   /   HOSPITAL', '#195651'],
  ['✚   EMERGENCY', '#a42e23'],
  ['07    WATERWORKS', '#174e54'],
  ['02    IRONHAVEN', '#843f27'],
  ['03    THE CITADEL', '#262f37'],
  ['04    EDEN', '#2c6046'],
];

function facadeAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1536;
  const c = canvas.getContext('2d');
  let seed = 12431;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function paint(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  for (let tile = 0; tile < 16; tile++) {
    c.save();
    c.translate((tile % 4) * 384 + 12, Math.floor(tile / 4) * 384 + 12);
    paint('#f4f1e9', -12, -12, 384, 384);
    if (tile >= 1 && tile <= 3) {
      // Four-storey elevations. Trim the UV range for shorter buildings.
      for (let y = 0; y < 360; y += 90)
        for (let x = 0; x < 360; x += 90) {
          const pad = [0, 9, 18, 1][tile],
            top = tile === 3 ? 5 : 17;
          const w = 90 - 2 * pad,
            h = tile === 3 ? 81 : 52;
          paint('#58534890', x, y, 90, 2);
          paint('#b3ab9848', x + 1, y + 2, 1, 88);
          paint('#5b524665', x + pad + 1, y + top + 5, w, h);
          paint('#293237', x + pad, y + top, w, h);
          const glass = c.createLinearGradient(0, y + top, 0, y + top + h);
          glass.addColorStop(0, random() < 0.13 ? '#414549' : '#819192');
          glass.addColorStop(1, '#28343a');
          paint(glass, x + pad + 3, y + top + 4, w - 6, h - 7);
          if (random() < 0.35) paint('#1b2428b5', x + pad + 4, y + top + 4, w / 2 - 5, h - 8);
          if (random() < 0.28) paint('#c5b99588', x + pad + 3, y + top + 3, w - 6, 9 + random() * 14);
          paint('#303537', x + 44, y + top, 3, h);
          paint('#303537', x + pad, y + top + 15, w, 2);
          paint('#ccc6ae', x + pad - 1, y + top + h, w + 2, 3);
        }
    } else if (tile === 4) {
      for (let x = 0; x < 360; x += 12) {
        paint('#7a7a78', x, 0, 4, 360);
        paint('#a8a6a1', x + 4, 0, 3, 360);
      }
    } else if (tile === 5) {
      paint('#666761', -12, -12, 384, 384);
      c.strokeStyle = '#e9dbad';
      c.lineWidth = 9;
      c.beginPath();
      c.arc(180, 180, 158, 0, 2 * pi);
      c.stroke();
      paint('#f3e7d4', 108, 87, 31, 188);
      paint('#f3e7d4', 221, 87, 31, 188);
      paint('#f3e7d4', 132, 163, 99, 31);
    } else if (tile >= 6 && tile < 12) {
      const [text, bg] = labels[tile - 6];
      paint(bg, -12, -12, 384, 384);
      c.scale(1, 5);
      c.strokeStyle = '#e6d9ac';
      c.lineWidth = 1.4;
      c.strokeRect(4, 4, 352, 64);
      c.fillStyle = '#fff6db';
      c.font = 'bold 42px Arial';
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.fillText(text, 180, 38, 327);
    }
    for (let i = 0; i < 1800; i++) {
      const x = random() * 360,
        y = random() * 360;
      paint('#322d2413', x, y, 1 + random() * 2, random() * 7);
      if (i % 35 === 0) paint('#413a2813', x, y, random() * 4, random() * 54);
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  // Keep the windows in the same atlas as the facades for a single draw.
  const lights = document.createElement('canvas');
  lights.width = lights.height = 768;
  const l = lights.getContext('2d');
  l.scale(0.5, 0.5);
  l.fillStyle = '#000000';
  l.fillRect(0, 0, 1536, 1536);
  for (const [type, col, row, tone] of [
    [1, 0, 1, '#ffb355'],
    [1, 2, 2, '#eea659'],
    [1, 1, 3, '#ecddae'],
    [2, 3, 1, '#f9b773'],
    [2, 0, 3, '#f7a453'],
    [3, 1, 1, '#ffd582'],
  ]) {
    const pad = [0, 9, 18, 1][type];
    const x = type * 384 + 12 + col * 90,
      y = 12 + row * 90 + (type === 3 ? 5 : 17);
    l.fillStyle = tone;
    for (const dx of [pad + 4, 48]) {
      l.fillRect(x + dx, y + 4, 40 - pad, 10);
      l.fillRect(x + dx, y + 18, 40 - pad, type === 3 ? 57 : 29);
    }
  }
  for (let i = 0; i < 3; i++) {
    l.fillStyle = ['#fff2cd', '#ffb54d', '#ee2812'][i];
    l.fillRect(i * 384, 1152, 384, 384);
  }
  const emissiveMap = new T.CanvasTexture(lights);
  emissiveMap.colorSpace = T.SRGBColorSpace;
  return { map, emissiveMap };
}

export function createSites({ story = false } = {}) {
  // Story keeps both sites alive for interactive doors. In free flight, attach
  // the same buildings on demand and open the two hospital doors for tours.
  const tours = new Map();
  function attachSite(group, x, y, z, waterworks) {
    if (story) return;
    if (!tours.has(waterworks)) {
      const site = new T.Group();
      site.rotation.y = waterworks ? 0 : Math.PI;
      site.position.set(x, y + (waterworks ? 0.085 : 0.082), z + (waterworks ? 91 : -15.5));
      const district = buildDistrict(site, null, { survey: true, waterworks });
      if (!waterworks)
        for (const door of district.doors) {
          door.open = true;
          door.update(1);
        }
      tours.set(waterworks, { site, district });
    }
    const { site } = tours.get(waterworks);
    group.add(site);
    group.addEventListener('removed', () => group.remove(site));
  }
  function update(p) {
    for (const [waterworks, { site, district }] of tours)
      if (site.parent) {
        const s = waterworks ? 1 : -1;
        district.illuminate({ x: (p.x - site.position.x) * s, z: (p.z - site.position.z) * s });
      }
  }
  const { map, emissiveMap } = facadeAtlas();
  const material = new T.MeshLambertMaterial({
    map,
    emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
    vertexColors: true,
  });
  const cube = new T.BoxGeometry();
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 16);
  const funnel = new T.CylinderGeometry(0.5, 0.18, 1, 16);
  const roof = new T.CylinderGeometry(0.03, 0.5, 1, 16);
  const dome = new T.SphereGeometry(0.5, 16, 6, 0, 2 * pi, 0, pi / 2);
  const plane = new T.PlaneGeometry();
  const leaf = new T.IcosahedronGeometry(0.5);
  leaf.setIndex(Array.from({ length: leaf.attributes.position.count }, (_, i) => i));
  const transform = new T.Object3D(),
    normalMatrix = new T.Matrix3();
  const p = new T.Vector3(),
    n = new T.Vector3(),
    tint = new T.Color();

  function build(group, bounds, detail) {
    const near = detail === 0;
    const positions = [],
      normals = [],
      colors = [],
      uvs = [],
      indices = [];
    let ox, oy, oz;
    function part(shape, x, y, z, w, h, d, color, tile = 0, rx = 0, ry = 0, rz = 0) {
      // Only ground-level solids participate in gameplay. Match wall rotation.
      if (
        near &&
        group.userData.solid &&
        (shape === cube || shape === cylinder || shape === funnel) &&
        y - h / 2 < 1.78 &&
        y + h / 2 > 0.28
      ) {
        const depth = rx ? Math.abs(Math.sin(rx)) * h + Math.abs(Math.cos(rx)) * d : d;
        if (shape !== cube && !rx && !rz) group.userData.circle(ox + x, oz + z, w, y + h / 2);
        else group.userData.solid(ox + x, oz + z, w, depth, y + h / 2, ry);
      }
      transform.position.set(ox + x, oy + y, oz + z);
      transform.scale.set(w, h, d);
      transform.rotation.set(rx, ry, rz);
      transform.updateMatrix();
      normalMatrix.getNormalMatrix(transform.matrix);
      tint.setHex(color);
      const offset = positions.length / 3,
        a = shape.attributes;
      for (let i = 0; i < a.position.count; i++) {
        p.fromBufferAttribute(a.position, i).applyMatrix4(transform.matrix);
        n.fromBufferAttribute(a.normal, i).applyNormalMatrix(normalMatrix);
        const cap = shape === cube && Math.abs(a.normal.getY(i)) > 0.9;
        const face = cap && tile < 12 ? 0 : tile;
        const u = a.uv.getX(i),
          v = a.uv.getY(i);
        const ao = cap ? 0.89 : 0.78 + 0.22 * v;
        positions.push(p.x, p.y, p.z);
        normals.push(n.x, n.y, n.z);
        colors.push(tint.r * ao, tint.g * ao, tint.b * ao);
        const rows = face >= 1 && face <= 3 ? Math.max(1, Math.min(4, Math.round(h / 3.3))) / 4 : 1;
        uvs.push(
          ((face % 4) * 384 + 12 + u * 360) / 1536,
          1 - (Math.floor(face / 4) * 384 + 12 + (1 - v) * 360 * rows) / 1536
        );
      }
      for (const i of shape.index.array) indices.push(i + offset);
    }
    const box = (...args) => part(cube, ...args);
    const tube = (x, y, z, d, h, color) => part(cylinder, x, y, z, d, h, d, color);
    function board(tile, x, y, z, w, angle = 0) {
      box(x, y, z, w + 0.14, w / 5 + 0.1, 0.22, steel, 0, 0, angle);
      part(
        plane,
        x + 0.122 * Math.sin(angle),
        y,
        z + 0.122 * Math.cos(angle),
        w,
        w / 5,
        1,
        0xffffff,
        tile,
        0,
        angle
      );
    }
    function block(x, z, w, d, h, color, tile = 1, base = 0) {
      box(x, base - 0.95, z, w + 0.26, 2.4, d + 0.26, slate);
      const levels = Math.ceil(h / 14);
      for (let i = 0; i < levels; i++)
        box(x, base + ((i + 0.5) * h) / levels, z, w, h / levels, d, color, tile);
      box(x, base + h, z, w + 0.56, 0.44, d + 0.56, steel);
      if (!near) return;
      for (const s of [-1, 1])
        for (const q of [-1, 1]) box(x + (s * w) / 2, base + h / 2, z + (q * d) / 2, 0.32, h, 0.32, color);
      box(x + 0.16 * w, base + h + 0.88, z - 0.09 * d, w * 0.35, 1.4, d * 0.42, slate, 4);
      box(x + 0.16 * w, base + h + 1.6, z - 0.09 * d, w * 0.37, 0.12, d * 0.44, steel);
    }
    function antenna(x, y, z, h) {
      tube(x, y + h / 2, z, 0.24, h, steel);
      for (let i = 0; i < 4; i++) box(x, y + h * (0.6 + i * 0.1), z, 3.8 - i * 0.66, 0.14, 0.17, chalk);
      part(cylinder, x, y + h, z, 0.53, 0.76, 0.53, red, 14);
    }
    function planter(x, z, w) {
      box(x, 0.31, z, w, 0.62, 1.52, 0xa69783);
      box(x, 0.61, z, w - 0.19, 0.06, 1.35, 0x684d38);
      for (let i = 0; i < w * 2; i++) {
        part(
          leaf,
          x - w / 2 + 0.24 + i * 0.5,
          0.92,
          z + 0.21 * Math.cos(i),
          1.1,
          1 + Math.sin(i * 3.4) * 0.5,
          1.34,
          [0x52632e, 0x68843f, 0x365335][i % 3],
          0,
          0,
          i
        );
      }
    }
    function crate(x, z, n = 1) {
      for (let i = 0; i < n; i++) {
        const y = 0.58 + i * 1.17;
        box(x, y, z, 1.45, 1.14, 1.25, 0xc79969, 4);
        for (const s of [-1, 1]) box(x + s * 0.45, y, z, 0.09, 1.17, 1.27, steel);
        box(x, y, z + 0.64, 0.58, 0.35, 0.025, chalk);
      }
    }
    function mast(x, z) {
      tube(x, 3.8, z, 0.18, 7.6, steel);
      box(x, 7.48, z, 1.63, 0.37, 0.31, slate);
      box(x, 7.48, z + 0.18, 1.48, 0.24, 0.082, chalk, 12);
      tube(x, 0.48, z, 0.51, 0.96, slate);
    }
    function reliefTent(x, z) {
      box(x, 1, z, 6, 2, 7, 0xbda577);
      for (const s of [-1, 1]) {
        box(x + s * 1.54, 2.52, z, 3.59, 0.18, 7.7, 0xe6cc98, 4, 0, 0, -s * 0.35);
        box(x + s * 2.83, 1, z + 3.6, 0.12, 2.26, 0.12, steel);
      }
      box(x, 2.26, z, 2.52, 1.11, 7, 0xbda577);
      box(x, 1, z + 3.55, 1.79, 2, 0.14, 0x302a23);
      box(x + 1.79, 1.4, z + 3.57, 0.84, 0.28, 0.18, red);
      box(x + 1.79, 1.4, z + 3.57, 0.28, 0.84, 0.19, red);
      box(x, 2, z + 3.68, 0.78, 0.13, 0.14, chalk, 13);
    }
    function wreck(x, z, color) {
      box(x, 0.67, z, 4.7, 0.76, 2.11, color);
      box(x, 1.22, z, 2.65, 0.67, 1.94, steel);
      box(x, 1.59, z, 2.63, 0.14, 2, color);
      box(x, 1.22, z, 0.13, 0.71, 2.02, color);
      box(x - 1.85, 1.44, z, 1.28, 0.09, 2, color, 0, 0, 0, -0.8);
      box(x - 1.86, 1.06, z, 0.83, 0.09, 1.8, steel);
      for (const side of [-1, 1]) {
        part(cylinder, x + 1.49 * side, 0.36, z, 0.75, 2.18, 0.75, 0x262524, 0, pi / 2);
        box(x + 2.36, 0.74, z + side * 0.66, 0.08, 0.19, 0.52, red);
      }
      for (let i = 0; i < 28; i++)
        box(
          x + Math.sin(i * 4.2) * 3.31,
          0.05,
          z + Math.cos(i) * 2.2,
          0.25,
          0.08,
          0.14,
          i % 4 ? slate : chalk,
          0,
          0,
          i
        );
    }
    function hospital() {
      if (!near) {
        if (story) return;
        block(0, -38.5, 50, 30, 12, chalk);
        block(0, -38.5, 18, 30, 22, chalk);
        block(0, -28, 11, 8, 25, teal, 3);
        board(6, 0, 16, -23, 16);
        return;
      }
      attachSite(group, ox, oy, oz, false);
      // Car park and overflow tents to the east of the ambulance queue.
      box(29, 0.005, -6, 32, 0.16, 12, 0x666762);
      for (let x = 14; x <= 43; x += 3) box(x, 0.096, -6, 0.1, 0.016, 8, chalk);
      wreck(21, -7, 0xbb613e);
      wreck(34, -5, 0x70858d);
      planter(19, 1, 7);
      planter(36, 1, 8);
      mast(28, -2);
      mast(44, -10);
      reliefTent(32, -21);
      reliefTent(40, -21);
      crate(39, -16, 2);
      crate(37, -16);
      for (const x of [30, 34]) box(x, 1.33, -34, 3.7, 2.65, 11, x === 30 ? copper : teal, 4);
    }

    function walls(color) {
      // The exits follow the surveyed roads, including the branching approaches.
      const count = 40,
        radius = 48,
        run = 2 * radius * Math.tan(pi / count);
      for (let i = 0; i < count; i++) {
        const a = (i * 2 * pi) / count;
        const x = radius * Math.sin(a),
          z = radius * Math.cos(a);
        if (roadDistance(ox + x, oz + z) < run * 0.5 + 1) continue;
        box(x, 1.7, z, run + 0.12, 5.6, 0.91, color, 4, 0, a);
        box(x, 4.49, z, run + 0.19, 0.24, 1.22, steel, 0, 0, a);
        if (!near) continue;
        box(x, 2.38, z, 0.58, 5.08, 1.28, slate, 0, 0, a);
        box(x, 3.8, z, run + 0.16, 0.32, 1.01, yellow, 0, 0, a);
      }
    }
    function waterworks() {
      if (!near) {
        if (story) return;
        block(-14, 0, 10, 26, 4, 0x9d8c6f);
        block(14, 0, 10, 26, 4, 0x9d8c6f);
        tube(-5, 15, -13, 8, 6.5, teal);
        board(8, -5, 15, -8.8, 8);
        return;
      }
      attachSite(group, ox, oy, oz, true);
      // Settling tanks and pipework behind the secured intake.
      for (const x of [-14, 3, 20]) {
        tube(x, 3, -33, 12, 6, teal);
        for (const y of [0.6, 5.9]) tube(x, y, -33, 12.4, 0.33, steel);
        part(roof, x, 6.74, -33, 12.4, 1.56, 12.4, chalk);
        tube(x, 6.8, -33, 0.6, 2, slate);
        part(cylinder, x, 1.12, -26, 0.6, 5, 0.6, copper, 0, pi / 2);
      }
      for (const z of [-8, 1, 10]) reliefTent(31, z);
      mast(25, 14);
      mast(-25, -20);
      for (let i = 0; i < 5; i++) crate(34 + i * 1.6, 15, 1 + (i % 3));
      planter(25, 0, 4);
      planter(25, 9, 4);
    }
    function ironhaven() {
      walls(clay);
      block(14, -22, 27, 17, 12, clay, 2);
      block(-23, 17, 18, 22, 10, 0xc9a489, 4);
      board(9, 14, 9, -13.25, 15);
      for (const [x, z, h] of [
        [11, -33, 34],
        [20, -33, 41],
        [-28, 11, 30],
      ]) {
        part(funnel, x, 3, z, 5.3, 7, 5.3, steel);
        tube(x, h / 2, z, 4.2, h, 0x9f4f39);
        for (let i = 0; i < 3; i++) tube(x, h - 2 - i * 5, z, 4.3, 2.4, chalk);
        tube(x, h, z, 4.63, 0.65, steel);
        tube(x, h + 0.35, z, 3.75, 0.08, 0x171716);
      }
      for (const x of [-30, -21]) {
        tube(x, 7, -6, 8.35, 15, 0xaaa99a);
        for (const y of [1, 8, 14.4]) tube(x, y, -6, 8.57, 0.48, copper);
        part(roof, x, 15.6, -6, 8.7, 2.4, 8.7, steel);
      }
      for (const z of [-19, -17]) part(cylinder, -2, 10, z, 1.46, 41, 1.46, copper, 0, 0, 0, pi / 2);
      for (const x of [-32, -26, -9, -2]) box(x, 5, -18, 0.55, 10, 3.5, steel);
    }
    function citadel() {
      walls(0xb9ae8e);
      for (const side of [-1, 1]) {
        const x = side * 26;
        block(x, -11, 19, 26, 38, 0xc7c8b7, 3);
        block(x, -11, 13, 16, 14, chalk, 3, 38);
        block(x, -11, 8, 10, 6, 0xc7c8b7, 4, 52);
        antenna(x, 58, -11, 13);
        for (const off of [-7, -4, 4, 7]) box(x + off, 19, 2, 0.61, 39, 0.63, chalk);
        block(x, 12, 16, 17, 12, 0xb7ac96);
        box(x, 8, 20.72, 4, 8, 0.28, teal);
        box(x, 8, 20.88, 0.8, 6, 0.1, yellow);
      }
      box(0, 12, 9, 39, 4, 5, steel, 3);
      box(0, 14.14, 9, 38, 0.51, 5.6, chalk);
      board(10, 0, 12, 11.72, 17);
    }
    function eden() {
      walls(teal);
      for (const [x, z, d] of [
        [-13, -15, 29],
        [17, -20, 17],
        [-17, 16, 19],
        [15, 19, 15],
      ]) {
        const base = d * 0.29;
        tube(x, base / 2 - 0.6, z, d, base + 1.2, 0xd7d1b6);
        for (const y of [1, base]) tube(x, y, z, d + 1.1, 0.75, teal);
        part(dome, x, base, z, d, d, d, 0x86c8c0);
        // Aluminium arches over greenhouse glass.
        if (near)
          for (let i = 0; i < 8; i++) {
            const a = (i * pi) / 8;
            for (let j = 0; j < 12; j++) {
              const b = ((j + 0.5) * pi) / 12;
              const r = d * 0.5 * Math.cos(b);
              part(
                cube,
                x + r * Math.cos(a),
                base + d * 0.5 * Math.sin(b),
                z - r * Math.sin(a),
                0.23,
                d * 0.135,
                0.22,
                chalk,
                0,
                a,
                b
              );
            }
          }
      }
      block(1, -31, 17, 9, 8, teal);
      antenna(1, 8, -31, 29);
      board(11, -13, 4.2, 0.01, 11);
    }
    for (const hub of landmarks) {
      const { x, z, id } = hub;
      if (x < bounds.x || x >= bounds.x + bounds.size || z < bounds.z || z >= bounds.z + bounds.size)
        continue;

      ox = x;
      oz = z;
      oy = heightAt(x, z);
      ({ hospital, first: waterworks, second: ironhaven, third: citadel, final: eden })[id]();
    }
    // A sparse street grid outside the hand-built compounds. Keep the same lots
    // and heights when switching LOD or approaching from a neighbouring chunk.
    for (let x = Math.ceil(bounds.x / 48) * 48; x < bounds.x + bounds.size; x += 48) {
      for (let z = Math.ceil(bounds.z / 48) * 48; z < bounds.z + bounds.size; z += 48) {
        const region = biomeAt(x, z);
        if (region !== 'city' && region !== 'zone') continue;
        if (landmarks.some((h) => Math.hypot(x - h.x, z - h.z) < 74)) continue;
        const hash = Math.imul(x >> 3, 73856093) ^ Math.imul(z >> 3, 19349663);
        const seed = (hash ^ (hash >>> 16)) >>> 0;
        if (seed % 10 < (region === 'zone' ? 7 : 4) || roadDistance(x, z) < 16) continue;
        const y = heightAt(x, z);
        if (
          y < 1 ||
          [-1, 1].some((s) => [-1, 1].some((q) => Math.abs(y - heightAt(x + s * 10, z + q * 10)) > 1.92))
        )
          continue;
        ox = x;
        oy = y;
        oz = z;
        const color = [clay, 0xbab5a5, 0xd2c7af, 0xe2d7c7, 0xa9aeac][(seed >>> 8) % 5];
        const floors = 2 + ((seed >>> 12) % (region === 'zone' ? 3 : 7));
        block(
          0,
          0,
          12 + ((seed >>> 16) % 8),
          11 + ((seed >>> 22) % 8),
          floors * 3.35,
          color,
          1 + ((seed >>> 18) % 2)
        );
      }
    }
    if (!indices.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const mesh = new T.Mesh(geometry, material);
    mesh.name = 'County exteriors';
    mesh.castShadow = near;
    mesh.receiveShadow = near;
    group.add(mesh);
  }
  function dispose() {
    const resources = new Set();
    for (const { site } of tours.values())
      site.traverse((obj) => {
        if (obj.isInstancedMesh || obj.isLight) resources.add(obj);
        if (obj.geometry) resources.add(obj.geometry);
        if (obj.material) {
          resources.add(obj.material);
          if (obj.material.map) resources.add(obj.material.map);
        }
      });
    for (const obj of resources) obj.dispose();
    for (const shape of [cube, cylinder, funnel, roof, dome, plane, leaf]) shape.dispose();
    emissiveMap.dispose();
    map.dispose();
    material.dispose();
  }
  return { build, update, dispose };
}
