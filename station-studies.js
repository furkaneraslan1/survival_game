import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seed } from './terrain-designs.js';

export const studies = [
  ['PD11', 'Old Central', 'A two-storey brick precinct with a broken parapet, a clock over the entrance and barred cells.'],
  ['PD12', 'Pine Watch', 'A timber post with a damaged metal porch, a radio mast and boarded windows.'],
  ['PD13', 'East Block', 'A concrete checkpoint with a watchtower, shuttered motor pool and open reception.'],
  ['MT11', 'Kingsway', 'A tiled island platform with a barrel vault, worn columns and a flooded track bed.'],
  ['MT12', 'Foundry', 'A brick service station with rusting beams, exposed pipes and a sealed maintenance gate.'],
  ['MT13', 'Glasshouse', 'Daylight reaches the underground concourse through a collapsed ventilation shaft.'],
];
const pi = Math.PI, maps = new Map();
function canvas(w, h) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d');
}
function texture(ctx) {
  const t = new T.CanvasTexture(ctx.canvas);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function surface(kind) {
  const r = seed(73), ctx = canvas(512, 512);
  ctx.fillStyle = '#888480';
  ctx.fillRect(0, 0, 512, 512);
  const [w, h] = ({ brick: [64, 16], tiles: [32, 32], wood: [256, 16],
    slab: [128, 128], tin: [16, 512] })[kind] ?? [512, 512];
  for (let j = 0; j < 512 / h; j++) for (let i = -1; i < 512 / w; i++) {
    const x = i * w + (['brick', 'wood'].includes(kind) ? j % 2 * w / 2 : 0);
    ctx.fillStyle = 'hsl(35 8% ' + (70 + r() * 27) + '%)';
    ctx.fillRect(x, j * h, w - 1.6, h - 1.6);
    ctx.fillStyle = '#28221144';
    ctx.fillRect(x, j * h, w, 2);
    if (kind === 'wood') for (let k = 0; k < 16; k++) ctx.fillRect(x + r() * w, j * h + r() * h, r() * 75, .55);
  }
  for (let scale = 8; scale <= 512; scale *= 2) {
    const tile = canvas(scale, scale);
    const pixels = tile.createImageData(scale, scale);
    for (let i = 0; i < pixels.data.length; i += 4) pixels.data.set([30, 29, 19, r() ** 3 * (scale === 512 ? 126 : 79)], i);
    tile.putImageData(pixels, 0, 0);
    ctx.drawImage(tile.canvas, 0, 0, 512, 512);
  }
  ctx.fillStyle = '#281e0c15';
  for (let i = 0; i < 260; i++) ctx.fillRect(512 * r(), 512 * r(), r() * 7, r() * 115);
  return texture(ctx);
}
// Gameplay reuses the selected architecture without its gallery backdrop.
export function stationTexture(kind) {
  if (!maps.has(kind)) maps.set(kind, surface(kind));
  return maps.get(kind);
}

export function stationModel(code) {
  const index = studies.findIndex(([id]) => id === code);
  const { scene } = buildStudy(index, true);
  const model = new T.Group();
  model.name = code;
  model.add(...scene.children.filter(child => child.isMesh));
  return model;
}

export function buildStudy(index, playable = false) {
  const scene = new T.Scene(), random = seed(index * 891 + 971);
  const metro = index >= 3, v = index % 3;
  const materials = new Map(), batches = new Map();
  function material(color, kind = 'stone') {
    const key = color + kind;
    if (!materials.has(key)) {
      const map = stationTexture(kind);
      materials.set(key, new T.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale: .024, roughness: .86, side: T.DoubleSide }));
    }
    return materials.get(key);
  }
  const stone = material(0xb4aea0), floor = material(0x948f81, 'slab'), iron = material(0x434747);
  const rust = material(0x995c38), dark = material(0x242c2e), wood = material(0x96653d, 'wood');
  const stripe = material(0xffbe36), green = material(0x61773c);
  const glow = new T.MeshBasicMaterial({ color: 0xffedbf });
  function add(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  }
  function box(x, y, z, w, h, d, mat, rx, ry, rz) {
    const geo = new T.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < 24; i++) {
      const [a, b] = i < 8 ? [d, h] : i < 16 ? [w, d] : [w, h];
      uv.setXY(i, uv.getX(i) * a / 4, uv.getY(i) * b / 4);
    }
    add(geo, mat, x, y, z, rx, ry, rz);
  }
  function tube(x, y, z, radius, h, mat, rx = 0, rz = 0) {
    add(new T.CylinderGeometry(radius, radius, h, 12), mat, x, y, z, rx, 0, rz);
  }
  function sign(text, x, y, z, width, height, color, angle = 0) {
    const ctx = canvas(768, Math.ceil(768 * height / width));
    const h = ctx.canvas.height;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 768, h);
    ctx.strokeStyle = ctx.fillStyle = '#f4edcf';
    ctx.lineWidth = 4;
    ctx.strokeRect(7, 7, 754, h - 14);
    ctx.textAlign = 'center';
    ctx.font = '900 ' + Math.floor(h * .66) + 'px Arial';
    ctx.fillText(text, 384, h * .74, 702);
    ctx.fillStyle = '#171a1680';
    for (let i = 0; i < 800; i++) ctx.fillRect(random() * 768, random() * h, random() * 7, random() * 3);
    const mat = new T.MeshStandardMaterial({ map: texture(ctx), side: T.DoubleSide, emissive: 0xffffff, emissiveIntensity: .16 });
    mat.emissiveMap = mat.map;
    add(new T.PlaneGeometry(width, height), mat, x, y, z, 0, angle);
  }
  function light(x, y, z, color, power, distance = 10) {
    if (playable) return;
    const lamp = new T.PointLight(color, power, distance);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  function rubble(x, z, radius, y = .01, count = 75) {
    for (let n = 0; n < count; n++) {
      const a = random() * pi * 2, r = random() * radius;
      const size = .033 + random() ** 3 * .31 * (1 - r / radius);
      box(x + Math.sin(a) * r, y + size * .16, z + Math.cos(a) * r, size * 1.7, size * .68, size,
        [stone, iron, floor, rust][n % 4], random() * .61, random() * 6, random() * .5);
    }
  }
  function vine(x, y, z, length) {
    for (let i = 0; i < length * 16; i++) {
      const a = Math.sin(i * .8) * .07 + random() * .13;
      add(new T.OctahedronGeometry(.064 + random() * .084), i % 3 ? green : material(0x36431e),
        x + a, y - i / 16, z + random() * .08, i, a, i * .7);
    }
  }
  function bench(x, z) {
    for (const s of [-1, 1]) box(x + s * 1.04, .225, z, .09, .45, .51, iron);
    for (let i = 0; i < 4; i++) box(x, .466, z - .2 + i * .135, 2.62, .06, .12, wood);
    for (let i = 0; i < 3; i++) box(x, .61 + i * .139, z - .24, 2.62, .12, .065, wood);
    for (const s of [-1, 1]) box(x + s * 1.04, .73, z - .28, .065, .6, .05, iron);
  }
  const views = [];
  const view = (label, eye, target, fov = 54) => views.push({ label, eye, target, fov });
  if (!metro) {
    const tint = ['#143961', '#334d3c', '#254e62'][v];
    const wall = [material(0xad5944, 'brick'), material(0x915839, 'wood'), material(0xb4b3a7)][v];
    const trim = material(v === 1 ? 0x463929 : 0xe4d9bf), paint = material(tint, 'tin');
    const roof = material(v === 1 ? 0x476357 : 0x3b4346, 'tin');
    const height = [7.5, 3.85, 4.3][v];
    const sky = [0xc0cbc9, 0xabb7aa, 0xc5b8a5][v];
    scene.background = new T.Color(sky);
    scene.fog = new T.FogExp2(sky, .024);
    scene.add(new T.HemisphereLight(0xc8ddff, 0xffd2a5, 1.55));
    const sun = new T.DirectionalLight(0xffdfac, 3.25);
    sun.position.set(-9, 15, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: .1, far: 55 });
    sun.shadow.normalBias = .018;
    scene.add(sun);
    if (!playable) {
      box(0, -.17, 0, 150, .3, 150, material(v === 1 ? 0x64573b : 0x585954));
      box(0, .01, 0, 23, .16, 16, floor);
      for (let i = -6; i <= 6; i++) box(i * 3, -.002, 13, 1.52, .02, .095, stripe);
      for (let i = 0; i < 75; i++) {
        const x = random() * 66 - 33, z = -11 - random() * 21;
        const h = 4 + random() * 13;
        if (v !== 1 && i % 2) {
          box(x, h / 2, z, 6, h, 6, iron);
          for (let j = 2; j < h; j += 2) box(x, j, z + 3.01, 5, .78, .05, dark);
        } else {
          tube(x, h / 2, z, .14, h, wood);
          for (let j = 0; j < 5; j++) add(new T.ConeGeometry((5 - j) * .49, 3.7, 9), material(0x30422c), x, h * .42 + j * h * .14, z);
        }
      }
    }
    box(0, .18, 0, 16, .26, 10.4, stone);
    for (let i = 0; i < 2; i++) box(0, .13 + .085 * i, 5.7 - .18 * i, 4.8, .1, 1.12, stone);
    box(0, height / 2, -5, 16, height, .35, wall);
    box(0, 3.68, 0, 16.64, .24, 10.6, trim);
    for (const s of [-1, 1]) {
      box(s * 7.84, height / 2, 0, .32, height, 10, wall);
      box(s * 4.59, height / 2, 5, 6.82, height, .32, wall);
      box(s * 4.59, .55, 5.06, 6.82, .64, .41, stone);
      tube(s * 7.52, 1.9, 5.32, .066, 3.75, rust);
      box(s * 1.19, 1.6, 5.15, .115, 2.6, .22, iron);
      for (let i = 0; i < 3; i++) box(s * 6.24 + i * .45, 1.26, -4.43, .433, 1.9, .61, paint);
    }
    box(0, (height + 2.88) / 2, 5, 2.38, height - 2.88, .32, wall);
    box(0, height, 0, 16.43, .24, 10.57, trim);
    function windowAt(x, y, broken) {
      box(x, y, 5.18, 1.75, 1.94, .08, trim);
      box(x, y - .95, 5.29, 1.99, .13, .42, stone);
      for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) {
        box(x + s * .401, y + i * .58, 5.25, .746, .531, .08, broken && i === 0 ? dark : material(0x45565b));
      }
      if (broken) for (let k = 0; k < 3; k++) {
        box(x + random() * .25, y + (k - 1) * .37, 5.36 + k * .04, 1.99, .19, .072, wood, 0, 0, random() - .45);
      }
    }
    for (const x of [-6.25, -3.65, 3.65, 6.25]) {
      windowAt(x, 2, x === -6.25 || x === 3.65);
      if (!v) windowAt(x, 5.62, x === 6.25);
    }
    // Interior booking desk, files, evidence boxes and lock-up.
    box(-1, .87, 1.18, 4.82, 1.14, .7, paint);
    box(-1, 1.48, 1.18, 5, .09, .86, wood);
    sign('RECEPTION', -1, 1, 1.55, 2, .39, tint);
    box(-2, 1.82, 1.23, .7, .48, .13, dark);
    box(-2, 1.59, 1.23, .11, .21, .13, iron);
    for (let j = 0; j < 8; j++) box(-.32, 1.55 + j * .022, 1.28, .33, .018, .26, trim, 0, random(), 0);
    for (let j = 0; j < 27; j++) tube(2.9 + j * .18, 1.91, -.84, .027, 3.23, iron);
    for (const y of [.42, 1.36, 3.43]) box(5.25, y, -.84, 4.85, .085, .09, iron);
    for (let j = 0; j < 12; j++) box(-6.5 + j % 4 * .8, .65 + Math.floor(j / 4) * .69, -2, .76, .68, .65, wood);
    sign('POLICE   /   09', 0, 2.3, -4.78, 3.3, .64, tint);
    box(0, 3.49, 0, 2, .05, .29, glow);
    light(0, 2.95, 1, 0xffd7a3, 28);
    // Give each precinct its own interior, including visible signs of abandonment.
    light(5, 2.61, -2.02, [0xe0f1ff, 0xffb661, 0xff452a][v], 18);
    sign(['HOLDING  /  A', 'RECORDS', 'RESTRICTED'][v], 5.12, 2.97, -.78, 2.2, .45, tint);
    for (let i = 0; i < 34; i++) {
      box(random() * 7 - 3, .318 + random() * .013, random() * 4, .22, .004, .31, trim, 0, random() * 6);
    }
    rubble(3.18, .03, .9, .31);
    if (v === 0) {
      for (const x of [3.68, 6.82]) {
        for (const y of [.84, 1.92]) {
          box(x, y, -3.37, 1.01, .18, 2.23, iron);
          box(x, y + .13, -3.37, .95, .14, 2.14, stone);
          box(x, y + .24, -4.08, .78, .12, .4, trim);
        }
        for (const offset of [-.5, .5]) tube(x + offset, 1.31, -2.27, .036, 2, iron);
      }
      for (let i = -19; i <= 19; i++) {
        if (i > 7 && i < 13) continue;
        box(i * .4, 7.82, 5, .39, .52, .4, wall);
        box(i * .4, 8.1, 5, .4, .1, .52, stone);
      }
      for (const s of [-1, 1]) {
        tube(s * 1.85, 1.77, 6.2, .21, 3.22, trim);
        box(s * 1.85, .5, 6.2, .65, .74, .65, stone);
        box(s * 2.16, 5.74, 5.3, .43, 4.36, .46, trim);
      }
      box(0, 3.24, 6, 5.13, .75, 2.36, paint);
      box(0, 5.81, 5.23, 3.71, 4.1, .37, wall);
      tube(0, 6, 5.51, 1.22, .15, trim, pi / 2);
      tube(0, 6, 5.6, 1.09, .06, iron, pi / 2);
      for (let i = 0; i < 12; i++) {
        const a = i * pi / 6;
        box(Math.sin(a) * .9, 6 + Math.cos(a) * .9, 5.65, .047, .2, .04, trim, 0, 0, -a);
      }
      box(.27, 6.24, 5.7, .07, .79, .045, trim, 0, 0, -.85);
      box(-.18, 6.07, 5.71, .05, .54, .04, stripe, 0, 0, 1.2);
      sign('P O L I C E', 0, 3.24, 7.2, 4.95, .69, tint);
      rubble(4.3, 6.46, 1.45, .1, 145);
    } else if (v === 1) {
      for (const z of [-3, 0, 3]) box(0, 3.38, z, 15.8, .23, .24, wood);
      for (let i = 0; i < 20; i++) {
        const x = 3.51 + i % 5 * .83, y = .64 + Math.floor(i / 5) * .6;
        box(x, y, -3.6, .79, .57, 1, wood);
        box(x, y, -3.09, .18, .083, .03, trim);
      }
      for (const s of [-1, 1]) {
        box(0, 5.04, s * 2.85, 17.67, .22, 6.72, roof, s * .43);

      }
      box(0, 3.29, 6.32, 17.42, .14, 3.19, roof, .16);
      for (let i = -8; i <= 8; i += 2) {
        if (i) box(i, 1.59, 7.25, .19, 3.12, .2, wood, 0, 0, i === 6 ? .24 : 0);
      }
      for (let i = 0; i < 12; i++) box(0, 3.95 + i * .21, 0, 16, .22, 11 - i * .91, wall);
      box(0, 3, 7.36, 17, .28, .22, wood);
      sign('★  COUNTY POLICE', 0, 3.54, 7.47, 5.8, 1.01, tint);
      tube(5.4, 6.8, 1, .053, 8.7, iron);
      for (let j = 0; j < 5; j++) box(5.4, 9.2 + j * .4, 1, 2.6 - j * .36, .05, .06, iron);
      for (let j = 0; j < 30; j++) vine(random() * 6 - 8, 3.06, 7.52, random() * 2.2);
      for (let j = 0; j < 6; j++) box(5, .24 + j * .048, 7, 2.91, .13, .3, wood, 0, random(), 0);
    } else {
      for (let i = 0; i < 4; i++) {
        tube(-3.42 + i * 1.55, 2.5, 1.52, .039, 2.14, iron);
        box(-2.71 + i * 1.54, 2.42, 1.52, 1.35, .12, .13, iron);
      }
      box(4.76, 3.37, -2.72, 2.77, .07, .24, glow);
      for (let j = 0; j < 10; j++) box(4 + j % 3, .52 + Math.floor(j / 3) * .45, -3.42, .95, .43, .72, iron, 0, random() * .21);
      box(-5.23, 5.64, .3, 5.66, 4.35, 8.9, stone);
      box(-5.23, 7.83, .3, 6.45, .44, 9.75, iron);
      for (let i = 0; i < 6; i++) box(-7.44 + i * .89, 6.53, 4.83, .84, 1.43, .2, dark);
      box(0, 3.54, 5.69, 16.5, 1.2, 1.45, paint);
      sign('09   /   POLICE', -3.3, 3.55, 6.45, 7.62, .91, tint);
      for (let j = 0; j < 19; j++) box(5, .42 + j * .15, 5.58, 5.6, .139, .13, iron);
      for (let j = 0; j < 9; j++) {
        tube(-7.7 + j * 1.87, 4.81, 5.06, .033, 1.2, rust);
        box(-7.7 + j * 1.87, 5.32, 5.06, 1.9, .034, .039, rust);
      }
      for (let i = 0; i < 26; i++) add(new T.TorusGeometry(.318, .014, 5, 20), rust, -7.6 + i * .6, 4.84, 5.1, 0, .94);
      for (let j = 0; j < 10; j++) vine(-7 + random() * 2, 7.9, 5.22, random() * 3);
    }
    for (const s of [-1, 1]) {
      box(5 * s, .43, 9, 3.41, .86, .55, stone);
      for (let i = 0; i < 5; i++) box(5 * s + i * .61 - 1.22, .45, 9.29, .28, .79, .02, stripe, 0, 0, -.49);
      rubble(6 * s, 9.57, 1.47);
    }
    for (let i = 0; i < 21; i++) vine(-7.84 + random() * 2, height, 5.5, random() * 2.86);
    view('Street', [9, 4.3, 22], [0, height * .47, 2], 43);
    view('Entrance', [-2, 1.8, 12], [0, 2.1, 5], 66);
    view('Booking desk', [1.01, 1.93, 4.22], [-.12, 1.49, .4], 76);
    view(['Holding cells', 'Records', 'Storage'][v], [3.83, 1.86, 3.94], [5, 1.4, -1.2], 66);
  } else {
    const tint = ['#106763', '#992c18', '#344c2b'][v], accent = material(tint);
    const wall = [material(0xd6dfca, 'tiles'), material(0x914637, 'brick'), stone][v];
    scene.background = new T.Color(v === 2 ? 0xc5d5cb : 0x101921);
    scene.fog = new T.FogExp2([0x142d33, 0x2c1a14, 0x3f544e][v], .041);
    scene.add(new T.HemisphereLight(0xcde4ec, 0x947d69, v === 2 ? 1.12 : .76));
    const width = v === 1 ? 5.3 : 4;
    const edge = width + 4.6;
    // Close the tunnel ends and hang a damaged cable run over the platform.
    const black = new T.MeshBasicMaterial({ color: 0x080c0e, fog: false });
    box(0, 3, -27.8, 22, 10, .3, black);
    if (playable) {
      for (const side of [-1, 1]) box(side * 5.4, 3, 27.85, 7.4, 10, .3, wall);
      box(0, 5.61, 27.85, 3.4, 5.25, .3, wall);
      // The real exit opens into the shaft at the south end.
      sign('EXIT   ↑', 0, 3.47, 27.66, 2.81, .69, tint, pi);
    } else box(0, 3, 27.8, 22, 10, .3, black);
    for (let k = 0; k < 3; k++) {
      const cable = new T.CatmullRomCurve3([
        new T.Vector3(-3, 5, 6), new T.Vector3(-1, 3.59 + k * .14, 5.8),
        new T.Vector3(1.65, 4.2, 6), new T.Vector3(2.78, 4.86, 6),
      ]);
      add(new T.TubeGeometry(cable, 20, .018, 6), dark, 0, 0, 0);
    }
    box(0, -.7, 0, width * 2, 1.4, 56, floor);
    box(0, -1.45, 0, edge * 2, .3, 58, iron);
    const water = new T.MeshStandardMaterial({ color: 0x173231, roughness: .18, metalness: .35 });
    for (const s of [-1, 1]) {
      box(s * edge, 3.09, 0, .36, 9.2, 58, wall);
      box(s * (edge - .2), 1.8, 0, .11, .44, 57, accent);
      box(s * (width - .33), .014, 0, .37, .023, 56, stripe);
      box(s * width, -.22, 0, .15, .44, 56, stone);
      const track = s * (width + 2.21);
      for (const offset of [-.78, .78]) {
        box(track + offset, -.98, 0, .12, .19, 56, rust);
        box(track + offset, -.872, 0, .144, .042, 56, material(0xbbb5ac));
      }
      for (let i = -38; i <= 38; i++) box(track, -1.195, i * .72, 2.82, .15, .24, wood);
      if (v !== 1) box(track, -1.078, 0, 4.36, .012, 56, water);
      for (let j = 0; j < 4; j++) tube(s * (edge - .36), .13 + j * .19, 0, .06, 56, j === 1 ? rust : dark, pi / 2);
      for (let j = -2; j <= 2; j++) {
        sign(studies[index][1].toUpperCase(), s * (edge - .29), 1.8, j * 10, 4.2, .78, tint, -s * pi / 2);
        box(s * (edge - .31), 3.31, j * 10, .22, .14, 2.38, glow);
        light(s * (edge - 1), 2.84, j * 10, v === 1 ? 0xff682f : 0xb6faff, 15);
      }
    }
    for (let j = -4; j <= 4; j++) {
      const z = j * 6;
      if (v === 0) {
        for (let k = 0; k < 16; k++) {
          const a = (k + .5) * pi / 16;
          box(8.7 * Math.cos(a), 2.85 + 4.82 * Math.sin(a), z, 1.76, .33, 6.01, wall,
            0, 0, Math.atan2(-4.82 * Math.cos(a), 8.7 * Math.sin(a)));
          box(8.51 * Math.cos(a), 2.8 + 4.61 * Math.sin(a), z, 1.74, .27, .43, accent,
            0, 0, Math.atan2(-4.61 * Math.cos(a), 8.51 * Math.sin(a)));
        }
        for (const s of [-1, 1]) {
          tube(s * 2.55, 3.55, z, .3, 7.1, wall);
          tube(s * 2.55, .66, z, .34, 1.32, accent);
          for (const y of [.14, 1.34, 6.55, 6.9]) tube(s * 2.55, y, z, .423, .19, stone);
        }
      } else {
        if (v === 1 || Math.abs(j) > 1) box(0, 5.33, z, 20, .51, 6, iron);
        else for (const s of [-1, 1]) box(s * 6.16, 5.33, z, 5.6, .54, 6, floor);
        for (const s of [-1, 1]) {
          const x = s * (v === 1 ? 3.5 : 2.23);
          box(x, 2.51, z, .55, 5, .51, v === 1 ? rust : stone);
          box(x, .54, z, .61, 1.08, .57, v === 1 ? stripe : accent);
          box(x, 4.41, z, 3.5, .32, .61, v === 1 ? rust : stone, 0, 0, s * .38);
          if (v === 1) {
            for (let i = 0; i < 10; i++) box(x, 1.27 + i * .35, z + .262, .12, .12, .04, iron);
            for (let k = 0; k < 3; k++) tube(s * (6.1 + k * .55), 4.28, z, .212, 6.01, k ? iron : rust, pi / 2);
          } else if (Math.abs(j) < 2) {
            for (let k = 0; k < 14; k++) vine(s * (2 + random() * 2.2), 5, z + random() * 2, random() * 4);
          }
        }
        box(0, 4.89, z, edge * 2, .53, .6, v === 1 ? rust : floor);
      }
      if (j % 2 === 0 && j !== -4) {
        for (const s of [-1, 1]) tube(s * 1.85, 4.19, z, .025, 2.83, iron);
        box(0, 3.06, z, 4.49, .86, .24, iron);
        sign(j === 0 ? studies[index][1].toUpperCase() : playable ? '↓ EXIT      /      LINE  01' : '↑ EXIT      /      LINE  0' + (v + 1), 0, 3.07, z + .13, 4.35, .77, tint);
        if (playable) sign('↑ EXIT     /     KINGSWAY', 0, 3.07, z - .13, 4.35, .77, tint, pi);
        box(0, 2.59, z, 3.65, .06, .21, glow);
        light(0, 2.42, z + .95, v === 1 ? 0xffac60 : 0xffe3ac, 22);
      } else {
        for (const s of [-1, 1]) {
          box(s * 1.72, 4, z, .17, .085, 3.76, glow);
          tube(s * 1.72, 5.41, z, .023, 2.82, iron);
        }
        light(0, 3.64, z, 0xbbe5ff, 33);
      }
      if (j % 2) bench(-1.15, z + 1);
      if (j === 1) {
        rubble(-.36, 5.9, 1.32, .015, 112);
        for (let i = 0; i < 26; i++) box(random() * 4 - 1.9, .012, 3.5 + random() * 5, .22, .005, .33, stone, 0, random() * pi);
      }
      rubble(width - 1.24, z - .5, 1.1, .02, 37);
    }
    if (v === 2) {
      const sun = new T.DirectionalLight(0xffefca, 3.3);
      sun.position.set(-4, 13, 4);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: .1, far: 45 });
      sun.shadow.normalBias = .015;
      scene.add(sun);
      rubble(-1, 2, 2.72, .06, 225);
      for (let j = 0; j < 11; j++) box(-2 + random(), .32, 3 + random() * 2, 2, .37, 1, stone, random(), random(), random());
      for (let i = 0; i < 380; i++) {
        const x = -2 + random() * 3, z = random() * 7;
        box(x, .23, z, .07, .18 + random() * .68, .035, green, random(), random(), random() - .5);
      }
    }
    if (!playable) {
      for (let i = 0; i < 22; i++) box(0, i * .18, -16 - i * .32, 3.38, .32, .35, floor);
      for (const s of [-1, 1]) {
        tube(s * 1.64, 2.96, -19.42, .048, 8.16, stripe, -1.057);
        for (let i = 0; i < 6; i++) tube(s * 1.64, .62 + i * .72, -16 - i * 1.28, .032, 1.1, iron);
      }
      light(0, 4.61, -22, 0xffebc2, 80);
    }
    if (v === 1) {
      box(2.74, 1.68, -8.42, 4.65, 3.36, .34, wall);
      for (let i = 0; i < 22; i++) box(2.71, .08 + i * .121, -8.22, 3.51, .11, .19, iron);
      sign('SERVICE   /   CLOSED', 2.7, 2.95, -8.21, 3.84, .48, tint);
      light(2.57, 2.72, -7.3, 0xff330d, 16);
    }
    view('Platform', [width - 2.6, 1.65, 10.4], [-.4, 2.21, -.86], 75);
    view('Track bed', [width + 2.07, .43, 8], [width - .4, 1.13, -2], 72);
    view('Exit stairs', [-.69, 1.63, -8.14], [0, 2, -17], 70);
    view('Structure', [-width - 1, .57, 4.7], [.05, 3.22, -.36], 78);
  }
  for (const [mat, geometries] of batches) {
    const mesh = new T.Mesh(mergeGeometries(geometries), mat);
    mesh.castShadow = mesh.receiveShadow = !(metro && playable) && !mat.isMeshBasicMaterial;
    scene.add(mesh);
  }
  function dispose() {
    scene.traverse(node => {
      node.geometry?.dispose();
      node.shadow?.dispose();
    });
    for (const mat of batches.keys()) {
      mat.emissiveMap?.dispose();
      mat.dispose();
    }
  }
  return { scene, views, dispose };
}
