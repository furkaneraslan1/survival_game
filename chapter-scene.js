import * as T from 'three';
import { ward, exit, gate, refuge, newDistrict } from './chapter-layout.mjs';
import { apron } from './chapter-avenue.js';
import { campusKit, hospitalWings, forecourt, streetInteriors } from './chapter-campus.js';

const pi = Math.PI;
function painted(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildDistrict(scene, assets, { survey = false, waterworks = false } = {}) {
  const district = newDistrict();
  const { solid } = district;
  let seed = 62031;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grit = painted(256, 256, (c) => {
    c.fillStyle = '#edeae1';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 16000; i++) {
      c.fillStyle = i % 2 ? '#17171121' : '#ffffff66';
      c.fillRect(rand() * 256, rand() * 256, rand() * 3, rand() * 2);
    }
    for (let i = 0; i < 35; i++) {
      const x = rand() * 256,
        y = rand() * 256;
      const g = c.createRadialGradient(x, y, 0, x, y, 32);
      g.addColorStop(0, '#46372822');
      g.addColorStop(1, '#46372800');
      c.fillStyle = g;
      c.fillRect(x - 32, y - 32, 64, 64);
    }
  });
  grit.wrapS = grit.wrapT = T.RepeatWrapping;
  const matte = new T.MeshStandardMaterial({ map: grit, roughness: 0.86 });
  const glow = new T.MeshBasicMaterial();
  const cube = new T.BoxGeometry();
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 16);
  const batches = new Map();
  const transform = new T.Object3D();
  // Batch fixed details by district block so buildings outside the view are culled.
  function part(geometry, material, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    const key = [geometry.id, material.id, Math.floor(z / 32), Math.floor(x / 28)].join('/');
    if (!batches.has(key)) batches.set(key, { geometry, material, instances: [] });
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.set(rx, ry, rz);
    transform.updateMatrix();
    batches.get(key).instances.push([transform.matrix.clone(), new T.Color(color)]);
  }
  const box = (x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0) =>
    part(cube, matte, x, y, z, w, h, d, color, rx, ry, rz);
  const lightBox = (x, y, z, w, h, d, color) => part(cube, glow, x, y, z, w, h, d, color);
  const tube = (x, y, z, d, h, color, rz = 0) => part(cylinder, matte, x, y, z, d, h, d, color, 0, 0, rz);
  function wall(x, z, w, d, h, color) {
    box(x, h / 2, z, w, h, d, color);
    solid(x, z, w, d, h);
  }
  function prop(id, x, z, size, y = 0, turn = 0) {
    if (!assets) return;
    const mesh = assets[id];
    const s = mesh.scale;
    part(mesh.geometry, mesh.material, x, y, z, s.x * size, s.y * size, s.z * size, 0xffffff, 0, turn);
  }
  function sign(text, x, y, z, w, h, bg = '#114b46', ink = '#e7ffd8', angle = 0, parent = scene) {
    const map = painted(Math.round((100 * w) / h), 100, (c, width) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, width, 100);
      c.strokeStyle = ink;
      c.lineWidth = 2;
      c.strokeRect(5, 5, width - 10, 90);
      c.fillStyle = ink;
      c.font = 'bold 61px Arial';
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.fillText(text, width / 2, 54, width - 28);
    });
    const panel = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
    panel.position.set(x, y, z);
    panel.rotation.y = angle;
    parent.add(panel);
    return panel;
  }
  // Keep the number of shader lights fixed as more rooms are added.
  const fixtures = [];
  function lamp(x, y, z, color, intensity, reach) {
    fixtures.push({ x, y, z, color, intensity, reach });
  }
  function finish() {
    for (const { geometry, material, instances } of batches.values()) {
      const mesh = new T.InstancedMesh(geometry, material, instances.length);
      instances.forEach(([matrix, color], index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color);
      });
      mesh.receiveShadow = mesh.castShadow = material !== glow;
      scene.add(mesh);
    }
    const lights = Array.from({ length: waterworks ? 1 : survey ? 2 : 5 }, () => new T.PointLight());
    scene.add(...lights);
    function illuminate({ x, z }) {
      const dist = (f) => (x - f.x) ** 2 + (z - f.z) ** 2;
      fixtures.sort((a, b) => dist(a) - dist(b));
      lights.forEach((light, i) => {
        const f = fixtures[i];
        light.position.set(f.x, f.y, f.z);
        light.color.setHex(f.color);
        light.distance = f.reach;
        light.intensity =
          f.intensity * (1 - T.MathUtils.smoothstep(Math.sqrt(dist(f)), f.reach * 0.7, f.reach + 3));
      });
    }
    return { ...district, doors, illuminate };
  }
  const doors = [];
  function shutter(location, width, height, label, green = false) {
    const { x, z } = location;
    const block = solid(x, z, width, 0.24, height);
    const leaves = [-1, 1].map((side) => {
      const group = new T.Group();
      scene.add(group);
      function panel(y, w, h, d, color, front = 0) {
        const part = new T.Mesh(cube, new T.MeshStandardMaterial({ color, map: grit }));
        part.scale.set(w, h, d);
        part.position.set(0, y, front);
        part.castShadow = true;
        group.add(part);
      }
      panel(height / 2, width / 2, height, 0.14, green ? 0x52654d : 0x38656a);
      panel(height * 0.67, width * 0.34, height * 0.25, 0.17, 0x1d3134);
      panel(0.28, width * 0.47, 0.42, 0.17, 0x899591);
      panel(1.05, width * 0.43, 0.08, 0.23, 0xc3b194);
      if (green) sign(side < 0 ? '0' : '7', 0, 2.1, 0.11, 0.95, 1.3, '#334231', '#f5c577', 0, group);
      return group;
    });
    for (const side of [-1, 1]) box(side * (width / 2 + 0.06), height / 2, z, 0.17, height, 0.43, 0x233434);
    box(x, height + 0.06, z, width + 0.28, 0.15, 0.43, 0x233434);
    if (!green) box(x, (height + 3.8) * 0.5, z, width, 3.8 - height, 0.39, 0xcdd4bd);
    sign(label, x, height + 0.33, z + 0.24, width, 0.44);
    const door = {
      location,
      block,
      open: false,
      amount: 0,
      update(dt) {
        this.amount = T.MathUtils.clamp(this.amount + (this.open ? 1 : -1) * dt * (green ? 0.9 : 1.65), 0, 1);
        const slide = T.MathUtils.smoothstep(this.amount, 0, 1);
        block.enabled = slide < 0.83;
        leaves.forEach((leaf, i) => leaf.position.set((i * 2 - 1) * width * (0.25 + 0.51 * slide), 0, z));
      },
    };
    door.update(0);
    doors.push(door);
  }

  // St. Alden hospital. The private ward opens into a public triage hall.
  const teal = 0x508781,
    plaster = 0xcdd4bd,
    iron = 0x37484a,
    pale = 0xd5d9c7;
  const stone = 0x908a7d,
    yellow = 0xd59941;
  if (!waterworks) {
    const floor = painted(512, 512, (c) => {
      c.drawImage(grit.image, 0, 0, 512, 512);
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          c.fillStyle = (i + j) % 2 ? '#a4b8aa40' : '#6a887823';
          c.fillRect(i * 64, j * 64, 64, 64);
          c.strokeStyle = '#545e5d50';
          c.strokeRect(i * 64, j * 64, 64, 64);
        }
    });
    floor.wrapS = floor.wrapT = T.RepeatWrapping;
    floor.repeat.set(3, 5);
    const tiles = new T.Mesh(
      new T.PlaneGeometry(18, 30),
      new T.MeshStandardMaterial({ map: floor, roughness: 0.48 })
    );
    tiles.rotation.x = -pi / 2;
    tiles.position.set(0, 0.008, 23);
    tiles.receiveShadow = true;
    scene.add(tiles);
    function wardWall(x, z, w, d) {
      wall(x, z, w, d, 3.8, plaster);
      box(x, 0.67, z, w + 0.035, 1.34, d + 0.035, teal);
      for (const y of [0.12, 1.08, 1.36]) box(x, y, z, w + 0.09, 0.08, d + 0.09, iron);
    }
    wardWall(0, 38, 18, 0.4);
    for (const side of [-1, 1]) {
      // Both wings open at the green stripe across triage.
      wardWall(side * 9, 10.25, 0.4, 4.5);
      wardWall(side * 9, 26.75, 0.4, 22.5);
      wardWall(side * 5.1, 25, 7.8, 0.4);
      wardWall(side * 5.3, 8, 7.4, 0.4);
      wardWall(side * 5.55, 20.5, 0.32, 9);
      wardWall(side * 5.9, 31.5, 0.4, 12.8);
      box(side * 1.3, 0.018, 16.5, 0.12, 0.012, 16.5, teal);
      box(side * 1.5, 0.018, 16.5, 0.04, 0.012, 16.5, 0xd1a54d);
    }
    box(0, 3.93, 23, 18.3, 0.26, 30.5, 0x969b8e);
    for (let z = 8; z < 38; z += 1.5) box(0, 3.78, z, 18, 0.045, 0.035, 0x677470);
    for (let x = -8; x < 9; x += 2) box(x, 3.78, 23, 0.035, 0.045, 30, 0x677470);
    for (const z of [11, 17, 22, 28, 33, 36]) {
      box(0, 3.73, z, 2.25, 0.1, 0.69, iron);
      for (const s of [-1, 1]) lightBox(0, 3.67, z + s * 0.14, 2, 0.07, 0.17, z === 22 ? 0xb67554 : 0xe6fff6);
    }
    for (const z of [12, 19, 29.8, 35]) lamp(0, 3.35, z, 0xd8fff4, 21, 8.5);
    lamp(-3.9, 2, 31, 0xffbb78, 15, 7);
    shutter(ward, 2.4, 2.6, 'WARD  03');
    shutter(exit, 3.2, 2.62, 'EXIT   ↑');
    sign('EMERGENCY', 0, 3.3, 7.76, 5, 0.64, '#922f21', '#fff6da', pi);
    sign('03', -2, 2.05, 25.25, 0.79, 0.77, '#263f42');
    sign('→   EVACUATION', -3.84, 2.05, 25.26, 2.52, 0.49);
    sign('ST. ALDEN   /   MEDICAL', 3.3, 2.13, 25.25, 3.1, 0.5, '#3a5055');
    for (const side of [-1, 1])
      for (const z of [28, 32, 36]) {
        const x = side * 5.65;
        box(x, 2.27, z, 0.12, 1.74, 2.84, iron);
        lightBox(x - side * 0.07, 2.27, z, 0.05, 1.6, 2.66, side === 1 ? 0x9dbdb5 : 0xffe3ae);
        for (let l = 0; l < 11; l++)
          box(x - side * 0.125, 1.52 + l * 0.15, z, 0.13, 0.06, 2.78, pale, 0, 0, 0.2 * side);
        box(x - side * 0.16, 1.35, z, 0.35, 0.08, 3, iron);
      }
    function bed(x, z) {
      solid(x, z, 1.2, 2.35, 1.08);
      box(x, 0.5, z, 1.12, 0.15, 2.27, iron);
      box(x, 0.66, z, 1.08, 0.22, 2.12, 0xe2e1cd);
      box(x, 0.79, z - 0.29, 1.11, 0.11, 1.38, 0x779d9f);
      box(x, 0.84, z + 0.75, 0.87, 0.19, 0.42, 0xf6efda, 0, 0.09);
      for (const s of [-1, 1]) {
        box(x, 0.82, z + s * 1.14, 1.17, 0.54, 0.07, pale);
        box(x, 0.94, z + s * 1.18, 0.78, 0.08, 0.026, teal);
        box(x + s * 0.58, 0.97, z, 0.05, 0.05, 1.38, iron);
        for (const q of [-1, 1]) {
          tube(x + s * 0.5, 0.34, z + q * 0.96, 0.065, 0.51, iron);
          tube(x + s * 0.5, 0.095, z + q * 0.96, 0.18, 0.09, 0x1f2827, pi / 2);
          tube(x + s * 0.58, 0.74, z + q * 0.65, 0.05, 0.46, iron);
        }
      }
      tube(x + 0.76, 1.04, z + 0.62, 0.035, 2.05, iron);
      box(x + 0.76, 2.05, z + 0.62, 0.44, 0.03, 0.03, iron);
      box(x + 0.91, 1.84, z + 0.62, 0.17, 0.34, 0.08, 0xc4dacc);
    }
    for (const x of [-3.32, 3.4]) bed(x, 32);
    bed(3.65, 20.2);
    bed(-3.75, 16.9);
    for (const [x, z] of [
      [1.6, 18],
      [-1.9, 12],
    ]) {
      wall(x, z, 1.3, 0.82, 0.83, teal);
      box(x, 0.84, z, 1.42, 0.045, 0.9, pale);
      for (const y of [0.35, 0.63]) box(x, y, z + 0.42, 1.2, 0.22, 0.04, pale);
    }
    for (const z of [15.7, 18, 21, 23]) {
      box(-4, 1.52, z, 0.15, 3, 0.12, iron);
      for (let i = 0; i < 12; i++)
        box(-4.05 + rand() * 0.1, 1.67, z + i * 0.132, 0.075, 2.49, 0.18, 0x789794, 0.34);
    }
    for (let i = 0; i < 100; i++)
      box(
        (rand() - 0.5) * 9,
        0.024,
        9 + rand() * 27,
        0.21,
        0.005,
        0.29,
        i % 3 ? 0xcbc4a9 : 0x718c81,
        rand() * pi
      );
    for (const x of [-4, 4]) {
      wall(x, 9.3, 2.3, 0.75, 1.08, iron);
      box(x, 1.08, 9.3, 2.48, 0.08, 0.91, pale);
    }
    sign('↑   WATERWORKS', 2.97, 1.88, 8.25, 2.35, 0.49);
    const campus = campusKit(scene, { box, tube, sign, painted, lamp, solid, wall, lightBox, wardWall, bed });
    hospitalWings(campus);
    forecourt(campus);
    streetInteriors(campus);
    apron(scene, painted);
    for (const s of [-1, 1]) {
      for (let z = 7; z >= -23; z -= 2) box(s * 10, 0, z, 4, 0.09, 1.98, 0x939287);
      tube(s * 8.6, 3.55, -5, 0.16, 7.1, iron);
      solid(s * 8.6, -5, 0.2, 0.2, 7);
      box(s * 7.59, 7.02, -5, 2.18, 0.1, 0.1, iron);
      lightBox(s * 6.37, 6.88, -5, 0.93, 0.08, 0.42, 0xffd798);
    }
    function car(x, z, color, ambulance = false) {
      solid(x, z, 2.13, 4.7, ambulance ? 2.54 : 1.55);
      box(x, 0.66, z, 2.1, 0.68, 4.6, color);
      box(x, 0.86, z - 0.24, 2.15, 0.095, 4.16, 0x242c2d);
      box(x, 1.2, z - 0.14, 1.86, 0.64, 2.64, 0x26373a);
      box(x, 1.55, z - 0.13, 1.94, 0.13, 2.77, color);
      for (const s of [-1, 1]) {
        box(x, 0.43, z + s * 2.35, 2.15, 0.19, 0.16, iron);
        box(x, 0.67, z + s * 2.32, 0.82, 0.22, 0.07, 0x24282b);
        for (const q of [-1, 1]) {
          tube(x + q * 1.03, 0.385, z + s * 1.45, 0.77, 0.22, 0x1e2224, pi / 2);
          tube(x + q * 1.15, 0.385, z + s * 1.45, 0.42, 0.045, 0x696b65, pi / 2);
          box(x + q * 0.69, 0.79, z + s * 2.33, 0.44, 0.2, 0.1, s > 0 ? 0xd4c59d : 0x9c3425);
          box(x + q * 0.93, 1.24, z + s * 1.12 - 0.12, 0.092, 0.56, 0.11, color);
        }
        box(x + s * 0.935, 1.3, z, 0.083, 0.46, 0.12, color);
      }
      if (!ambulance) return;
      box(x, 1.76, z - 0.72, 2.2, 1.63, 3.18, pale);
      box(x, 1.25, z - 0.73, 2.22, 0.25, 3.2, 0xa43024);
      for (const s of [-1, 1])
        sign('✚   AMBULANCE', x + s * 1.12, 1.9, z - 0.72, 2.76, 0.66, '#ccdad1', '#9d2d23', (s * pi) / 2);
      lightBox(x, 2.64, z + 0.54, 1.42, 0.15, 0.3, 0xe45b37);
      sign('✚', x, 2.04, z + 0.88, 0.82, 0.84, '#ccdad1', '#9d2d23');
    }
    car(-4.4, -7, pale, true);
    car(5.6, -18, 0x92633c);
    for (const [x, z, text] of [
      [-7.5, -3, '←   07   WATERWORKS'],
      [7.5, -13, 'BYPASS   →'],
    ]) {
      tube(x, 1.35, z - 0.08, 0.12, 2.7, iron);
      solid(x, z, 0.15, 0.15, 2.7);
      sign(text, x, 2.5, z, 3.8, 0.68);
    }
    return finish();
  }
  box(0, -0.045, -91, 42, 0.12, 38, 0x827d6a);
  box(0, -0.063, -68, 5.25, 0.1, 8, 0x75756d);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) box(2.34 * side, 0.006, -71 + i * 1.35, 0.1, 0.03, 0.87, 0xffd26a);
  }
  // Waterworks perimeter. The guards stand on independent firing platforms.
  const { left, right, front, back } = refuge;
  for (const x of [left, right]) wall(x, (front + back) / 2, 0.72, front - back, 4.7, stone);
  wall(0, back, right - left, 0.72, 4.7, stone);
  for (const side of [-1, 1]) {
    wall(side * 11.6, front, 18.8, 0.62, 4.55, 0x626959);
    for (let i = 0; i < 17; i++) {
      const x = side * (2.5 + i * 1.14);
      box(x, 2.27, front + 0.35, 0.12, 4.57, 0.23, iron);
      if (i % 3 === 0) box(x, 2.37, front + 0.43, 0.33, 4.83, 0.38, stone);
      tube(x, 5, front, 0.055, 0.97, iron);
    }
    for (const y of [4.57, 4.9, 5.25]) box(11.62 * side, y, front, 18.84, 0.045, 0.045, iron);
    const x = side * 5.45,
      z = front + 1.12;
    wall(x, z, 3.46, 3.58, 3.5, 0x4d5e52);
    for (const s of [-1, 1])
      for (const q of [-1, 1]) box(x + s * 1.49, 4.86, z + q * 1.57, 0.155, 3, 0.155, iron);
    box(x, 6.43, z, 4.5, 0.26, 4.67, 0x343c35);
    box(x, 3.57, z, 3.94, 0.16, 4.1, stone);
    box(x, 4.02, z + 1.78, 3.43, 0.74, 0.18, iron);
    lightBox(x, 6.1, z + 1.71, 1.66, 0.15, 0.25, 0xffdb91);
    lightBox(side * 2.48, 3.96, front + 0.56, 0.48, 0.34, 0.2, 0x95ffa6);
    for (const q of [-1, 1]) {
      const a = side * 13.9,
        b = -91 + q * 7;
      wall(a, b, 10, 9, 3.5, 0x776b55);
      box(a, 3.61, b, 10.6, 0.29, 9.53, 0x495147);
      box(a - side * 5.06, 1.31, b, 0.18, 2.62, 1.8, iron);
      for (const r of [-1, 1]) {
        const center = b + 2.7 * r;
        lightBox(a - side * 5.07, 1.76, center, 0.18, 1.58, 1.67, 0xf5c583);
        box(a - side * 5.18, 1.76, center, 0.08, 1.65, 0.085, iron);
        box(a - side * 5.18, 1.76, center, 0.08, 0.08, 1.74, iron);
        box(a - side * 5.19, 0.96, center, 0.4, 0.12, 1.93, stone);
      }
      box(a - side * 5.54, 2.66, b, 1.45, 0.12, 2.58, iron);
      box(a - side * 5.18, 1.18, b + 0.62, 0.15, 0.18, 0.08, yellow);
      sign(
        side < 0 ? 'BUNKS' : 'CLINIC',
        a - side * 5.19,
        3,
        b,
        3.6,
        0.62,
        '#233528',
        '#e5d7af',
        (-side * pi) / 2
      );
    }
  }
  shutter(gate, 4.4, 3.8, '07   /   WATERWORKS', true);
  box(0, 4.92, front, 7.15, 0.94, 0.33, iron);
  sign('CIVILIAN   ENTRY', 0, 4.95, front + 0.21, 6.68, 0.78, '#202e29', '#ffcc7c');
  for (let z = -76; z >= -106; z -= 6) box(0, -0.012, z, 9, 0.055, 6, 0x938776);
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      wall(-5 + s * 2.05, -104 + q * 2.05, 0.55, 0.55, 13, iron);
    }
  tube(-5, 15, -104, 8, 6.5, 0x878d76);
  for (const y of [12, 12.6, 17.4, 18.3]) tube(-5, y, -104, 8.19, 0.25, iron);
  sign('07', -5, 15, -99.95, 3.7, 3.3, '#374f48', '#efd399');
  tube(-5, 18.78, -104, 0.16, 1.2, iron);
  lightBox(-5, 19.45, -104, 0.38, 0.55, 0.38, 0xff7350);
  wall(5, -90, 2, 1, 0.8, 0x785339);
  wall(3.4, -85, 1.6, 0.86, 1.1, iron);
  sign('INTAKE', 3.4, 0.74, -84.54, 1.43, 0.36);
  // The intake ledger and the radio are the last clues on this side of the gate.
  box(3.12, 1.12, -85, 0.45, 0.04, 0.32, pale, 0.28);
  box(3.85, 1.29, -85, 0.42, 0.38, 0.26, iron);
  tube(3.97, 1.74, -85, 0.025, 0.62, iron);
  lightBox(3.85, 1.34, -84.86, 0.27, 0.078, 0.028, 0x94ffa2);
  for (const z of [-96, -88]) {
    wall(-6.5, z, 2.2, 0.72, 0.47, 0x825833);
    box(-6.5, 0.79, z - 0.3, 2.2, 0.49, 0.11, 0x816340);
    prop('plant_bushDetailed', -7.9, z, 1.35);
  }
  for (let i = 0; i < 8; i++) {
    const x = 2.3 + i * 1.93;
    wall(x, -102, 1.79, 4.4, 0.42, 0x795335);
    for (let j = 0; j < 5; j++) prop('plant_bushDetailed', x, -103.7 + j * 0.85, 0.95, 0.37, rand() * 6);
  }
  sign('WATER   /   RATIONS', -0.7, 2.46, back + 0.4, 6, 0.86);
  // Warm work lights and a signal mast give the courtyard its own skyline.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) wall(s * (6.4 + j * 0.79), -78, 0.74, 0.77, 0.83, 0x917455);
    box(s * 6, -0.005, -92, 2.97, 0.06, 24, 0x776950);
    for (let j = 0; j < 13; j++) lightBox(s * j * 0.63, 4.15 + j * 0.105, -82, 0.15, 0.21, 0.15, 0xffcd81);
    tube(s * 7.7, 2.75, -82, 0.18, 5.5, iron);
    box(s * 3.85, 4.93, -82, 7.8, 0.038, 0.038, iron, 0, 0, 0.165 * s);
  }
  tube(7, 6, -103, 0.18, 12, iron);
  for (let j = 0; j < 6; j++) box(7, 11.8 - j * 0.55, -103, 2 - j * 0.24, 0.06, 0.06, iron);
  lamp(2.6, 3.6, -84, 0xffc079, 28, 10);
  return finish();
}
