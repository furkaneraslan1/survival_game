import * as T from 'three';

const pi = Math.PI;
const iron = 0x293f43,
  shell = 0xd6d9cd,
  slate = 0x475c63,
  pine = 0x185b56,
  brass = 0xdb9f53,
  rust = 0x9d3828,
  steel = 0x8c9996,
  linen = 0xe7ded0,
  walnut = 0x7d5039;
const mint = '#b5f3d9',
  ink = '#143e40',
  cream = '#fff8e4',
  red = '#932c24';
const binders = [pine, brass, rust, 0x718694, linen, 0x58736c];

export function campusKit(scene, kit) {
  const { box, wall, solid, lightBox, painted, tube, lamp } = kit;
  let seed = 8357;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function panel(map, x, y, z, w, h, angle = 0, floor = false) {
    const mat = floor
      ? new T.MeshStandardMaterial({ map, roughness: 0.65 })
      : new T.MeshBasicMaterial({ map, toneMapped: false });
    const face = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    face.position.set(x, y, z);
    face.rotation.set(floor ? -pi / 2 : 0, angle, 0);
    face.receiveShadow = floor;
    scene.add(face);
    return face;
  }
  function flooring(x, z, w, d, a, b, planks = false) {
    const map = painted(512, 512, (c) => {
      const dx = planks ? 256 : 64,
        dy = planks ? 32 : 64;
      c.fillStyle = '#484a43';
      c.fillRect(0, 0, 512, 512);
      for (let j = 0; j < 512; j += dy)
        for (let i = -dx; i < 512; i += dx) {
          const left = i + (planks && j % 64 ? dx * 0.5 : 0);
          c.fillStyle = random() > 0.4 ? a : b;
          c.fillRect(left + 1, j + 1, dx - 1, dy - 1);
          c.fillStyle = 'rgba(15,24,16,' + random() * 0.09 + ')';
          c.fillRect(left + 1, j + 1, dx - 1, dy - 1);
        }
      for (let i = 0; i < 13000; i++) {
        c.fillStyle = i % 2 ? '#210f0b18' : '#f3efe015';
        c.fillRect(random() * 512, random() * 512, random() * (planks ? 55 : 4), 1.3);
      }
      for (let i = 0; i < 26; i++) {
        const x = random() * 512,
          y = random() * 512;
        const g = c.createRadialGradient(x, y, 0, x, y, 44);
        g.addColorStop(0, '#2c251b32');
        g.addColorStop(1, '#362c1a00');
        c.fillStyle = g;
        c.fillRect(x - 44, y - 44, 88, 88);
      }
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(w / 5, d / 5);
    panel(map, x, 0.013, z, w, d, 0, true);
  }
  function ceiling(x, z, w, d) {
    box(x, 3.94, z, w, 0.28, d, 0xadafa3);
    for (let i = 1.5; i < w; i += 1.5) box(x - w / 2 + i, 3.792, z, 0.026, 0.022, d, steel);
    for (let i = 1.5; i < d; i += 1.5) box(x, 3.792, z - d / 2 + i, w, 0.022, 0.026, steel);
  }
  function fixture(x, z, warm = false) {
    box(x, 3.72, z, 2.4, 0.15, 0.68, iron);
    for (const i of [-1, 0, 1]) lightBox(x, 3.63, z + i * 0.18, 2.21, 0.04, 0.12, warm ? 0xffba70 : 0xc2fff9);
    lamp(x, 3.28, z, warm ? 0xffc284 : 0xd9fff9, 31, 9);
  }
  function chair(x, z, tint = pine) {
    solid(x, z, 0.69, 0.66, 0.97);
    box(x, 0.49, z, 0.64, 0.14, 0.56, tint);
    box(x, 0.81, z - 0.28, 0.64, 0.61, 0.09, tint, 0, -0.11);
    for (const s of [-1, 1]) {
      box(x + s * 0.27, 0.21, z, 0.052, 0.44, 0.06, slate);
      box(x + s * 0.27, 0.035, z, 0.07, 0.07, 0.58, slate);
      box(x + s * 0.315, 0.645, z, 0.035, 0.28, 0.044, steel);
      box(x + s * 0.315, 0.78, z, 0.062, 0.047, 0.39, iron);
    }
  }
  function cabinet(x, z, w, h = 1, color = slate, side = 1) {
    wall(x, z, w, 0.82, h, color);
    box(x, h, z, w + 0.06, 0.06, 0.91, shell);
    const count = Math.ceil(w / 0.8);
    for (let i = 0; i < count; i++) {
      const a = x - w / 2 + ((i + 0.5) * w) / count;
      for (let j = 0; j < 3; j++) {
        box(a, h * (0.18 + j * 0.31), z + side * 0.418, w / count - 0.035, h * 0.27, 0.038, steel);
        box(a, h * (0.2 + j * 0.31), z + side * 0.45, 0.22, 0.036, 0.034, iron);
      }
    }
  }
  function shelf(x, z, w, stock = false, side = 1) {
    wall(x, z, w, 0.46, 2.1, iron);
    for (let i = 0; i < 5; i++) {
      const y = 0.18 + i * 0.435;
      box(x, y, z + side * 0.33, w, 0.055, 0.38, steel);
      for (let j = 0; j < Math.floor(w / 0.21) - 1; j++) {
        if (random() < (stock ? 0.48 : 0.12)) continue;
        const xx = x - w * 0.5 + 0.2 + j * 0.21;
        const h = 0.19 + random() * 0.16;
        const tint = binders[Math.floor(random() * binders.length)];
        if (stock && j % 2) {
          tube(xx, y + 0.116, z + side * 0.34, 0.132, 0.18, 0xa65d2d);
          tube(xx, y + 0.135, z + side * 0.34, 0.135, 0.092, linen);
          tube(xx, y + 0.23, z + side * 0.34, 0.112, 0.05, tint);
        } else {
          box(xx, y + 0.025 + h / 2, z + side * 0.36, 0.183, h, 0.245, stock ? shell : tint);
          box(xx, y + 0.068 + h * 0.43, z + side * 0.49, 0.154, h * 0.24, 0.015, stock ? tint : linen);
        }
      }
    }
  }
  function screen(x, y, z, kind, angle = 0) {
    const monitor = painted(512, 288, (c) => {
      c.fillStyle = '#071719';
      c.fillRect(0, 0, 512, 288);
      c.strokeStyle = '#1b3c39';
      c.lineWidth = 1;
      for (let i = 0; i < 512; i += 18) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i, 288);
        c.stroke();
        c.beginPath();
        c.moveTo(0, i);
        c.lineTo(512, i);
        c.stroke();
      }
      c.fillStyle = '#a5d6c6';
      c.font = 'bold 20px Consolas';
      c.fillText('ST. ALDEN   /   ' + kind, 16, 30);
      if (kind === 'VITALS') {
        for (let j = 0; j < 3; j++) {
          const col = ['#7bffc3', '#72cbff', '#ffca6b'][j];
          c.beginPath();
          c.strokeStyle = col;
          c.lineWidth = 3;
          for (let i = 0; i < 385; i++) {
            const p = i % 100;
            const h =
              j === 0
                ? p === 30
                  ? -34
                  : p === 33
                    ? 14
                    : p === 27
                      ? 9
                      : Math.cos(i * 0.17) * 1.5
                : Math.sin(i * (j === 1 ? 0.1 : 0.035)) * 11;
            c.lineTo(i + 12, 82 + j * 71 + h);
          }
          c.stroke();
          c.fillStyle = col;
          c.font = 'bold 50px Consolas';
          c.fillText(['72', '98', '16'][j], 414, 99 + j * 71);
        }
      } else {
        c.fillStyle = '#dbf4ee';
        c.font = 'bold 28px Consolas';
        c.fillText('EVACUATION   /   07', 20, 97);
        c.font = '21px Consolas';
        c.fillText('LAST VEHICLE       04:32', 20, 148);
        c.fillText('WARD 03            HOLD', 20, 185);
        c.fillStyle = '#efb854';
        c.fillText('NETWORK DISCONNECTED', 20, 253);
      }
    });
    box(x, y, z, 0.85, 0.51, 0.09, iron, angle);
    panel(monitor, x + Math.sin(angle) * 0.048, y, z + Math.cos(angle) * 0.048, 0.78, 0.436, angle);
  }
  function files(x, y, z) {
    for (let i = 0; i < 6; i++)
      box(
        x + (random() - 0.5) * 0.24,
        y + 0.006 * i,
        z + (random() - 0.5) * 0.12,
        0.24,
        0.006,
        0.32,
        i % 3 ? linen : brass,
        random() * 0.63
      );
  }
  function bench(x, z, w, tint = walnut) {
    wall(x, z, w, 0.86, 0.92, tint);
    box(x, 0.944, z, w + 0.11, 0.065, 0.98, 0xbfb8a4);
    box(x, 0.17, z, w + 0.03, 0.08, 0.91, iron);
  }
  return {
    ...kit,
    scene,
    panel,
    random,
    flooring,
    ceiling,
    fixture,
    chair,
    cabinet,
    shelf,
    screen,
    files,
    bench,
  };
}

export function hospitalWings(k) {
  const {
    scene,
    box,
    solid,
    sign,
    lightBox,
    wall,
    wardWall,
    bed,
    tube,
    chair,
    cabinet,
    shelf,
    fixture,
    ceiling,
    flooring,
    screen,
    files,
    bench,
    random,
  } = k;
  // Keep the original bed and door positions, with two uninterrupted cross corridors.
  for (const s of [-1, 1]) {
    const x = s * 17;
    flooring(x, 23, 16, 30, '#a4b9af', '#c2ccc0');
    ceiling(x, 23, 16, 30);
    wardWall(x, 8.05, 16, 0.3);
    wardWall(x, 38, 16, 0.4);
    wardWall(s * 25, 23, 0.4, 30);
    for (const a of [-1, 1]) wardWall(x + a * 4.8, 25, 6.4, 0.28);
    for (const z of [12.5, 15.5]) box(s * 9, 1.42, z, 0.55, 2.85, 0.13, iron);
    box(s * 9, 3.32, 14, 0.32, 0.96, 3, steel);
    box(s * 9, 2.81, 14, 0.51, 0.11, 3.12, iron);
    box(x, 3.32, 25, 3.2, 0.96, 0.28, steel);
    for (const a of [-1, 1]) box(x + a * 1.6, 1.44, 25, 0.13, 2.88, 0.38, iron);
    sign(s < 0 ? 'RECEPTION' : 'IMAGING', s * 8.74, 3.14, 14, 2.88, 0.5, ink, cream, (-s * pi) / 2);
    sign(s < 0 ? 'PATIENT RECORDS' : 'RECOVERY', x, 3.16, 24.8, 3.13, 0.53, ink, cream, pi);
    sign('EXIT   ↑', x, 3.16, 25.22, 2.3, 0.52);
    box(s * 12.7, 0.029, 14, 8, 0.014, 0.15, pine);
    box(x, 0.029, 20, 0.15, 0.014, 12, pine);
    for (const z of [11.5, 19, 28, 34]) {
      fixture(s * 14, z, z === 34);
      fixture(s * 21, z, z === 19);
    }
    for (const z of [12, 16, 21, 28, 33, 36]) {
      box(s * 24.78, 2.2, z, 0.085, 2, 2.54, iron);
      lightBox(s * 24.72, 2.21, z, 0.04, 1.76, 2.33, s < 0 ? 0xc2ded9 : 0xe9bd88);
      for (let i = 0; i < 8; i++)
        box(s * 24.665, 1.65 + i * 0.18, z, 0.12, 0.038, 2.36, shell, 0, 0, 0.26 * s);
      box(s * 24.62, 1.22, z, 0.27, 0.12, 2.7, slate);
    }
    // Numbered lightboxes anchor the turn out of the ward.
    box(4.2 * s, 2.92, 12.38, 4.7, 0.69, 0.15, iron);
    for (const q of [-1, 1]) tube(4.2 * s + 1.93 * q, 3.51, 12.38, 0.043, 0.62, iron);
    sign(s < 0 ? '←   RECEPTION   /   FILES' : 'IMAGING   /   BEDS   →', 4.2 * s, 2.92, 12.48, 4.64, 0.63);
    sign('WARD   03', 4.2 * s, 2.92, 12.28, 4.64, 0.63, ink, cream, pi);
  }
  // Ward. An ECG, supply cart and half-packed beds frame the radio.
  cabinet(-2, 30, 1.56, 0.83, pine);
  box(-2.35, 0.89, 29.89, 0.52, 0.06, 0.37, iron);
  box(-2.35, 1.07, 29.94, 0.12, 0.33, 0.13, iron);
  screen(-2.35, 1.34, 29.96, 'VITALS');
  cabinet(3.2, 26.03, 3.2, 0.96, pine);
  files(3.6, 1, 26.07);
  for (let i = 0; i < 4; i++) {
    tube(1.95 + i * 0.23, 1.12, 26, 0.14, 0.23, linen);
    tube(1.95 + i * 0.23, 1.24, 26, 0.12, 0.05, i % 2 ? pine : rust);
  }
  for (const s of [-1, 1]) {
    const x = 3.33 * s;
    box(x, 1.24, 33.66, 1.95, 0.28, 0.16, slate);
    for (const t of [-1, 1]) tube(x + t * 0.43, 1.46, 33.65, 0.095, 0.34, steel);
    sign(s < 0 ? '03   /   A' : '03   /   B', x, 1.83, 33.58, 1.42, 0.39, ink, cream, pi);
    cabinet(x, 36.98, 3.6, 1.14, slate, -1);
  }
  // A half-shuttered admissions desk and a public waiting room.
  bench(-16.8, 10.76, 6.4, pine);
  bench(-20.94, 10.76, 1.84, pine);
  for (const x of [-18.7, -14.5]) {
    box(x, 1.15, 10.7, 0.085, 0.38, 0.085, iron);
    screen(x, 1.44, 10.7, 'ADMISSIONS');
    box(x, 1, 11, 0.59, 0.041, 0.19, iron);
  }
  files(-16.8, 1, 10.8);
  sign('01    /    RECEPTION', -17, 2.68, 8.26, 6.2, 0.81, ink, cream);
  for (const x of [-19.8, -13.6]) tube(x, 2.27, 10.7, 0.05, 2.76, steel);
  for (const z of [16.5, 19.5, 22.4])
    for (let i = 0; i < 4; i++) {
      chair(-22.8 + i * 0.85, z, i % 3 ? pine : 0xb2793d);
      if (i < 3) chair(-13.1 + i * 0.85, z, pine);
    }
  for (let i = 0; i < 32; i++) {
    const x = -17 + random() * 11 - 5.5;
    box(x, 0.043, 11 + random() * 12, 0.2, 0.007, 0.28, i % 4 ? linen : 0xdbac76, random() * pi);
  }
  // Records room. Rows of shelves leave an aisle from the arch to the ledger.
  for (const z of [27.2, 30.2, 33.3]) for (const x of [-21.35, -12.58]) shelf(x, z, 4.86);
  bench(-17, 35.86, 5.1);
  files(-17, 0.99, 35.87);
  box(-17, 1.018, 35.94, 0.39, 0.043, 0.31, rust, 0.14);
  cabinet(-22.2, 36.9, 3.6, 1.87, slate, -1);
  cabinet(-12.15, 36.9, 3.6, 1.87, slate, -1);
  sign('MEDICAL  RECORDS  /  03', -17, 2.47, 37.76, 5.6, 0.59, ink, cream, pi);
  // CT gantry with a hollow bore, motorised bed and operator station.
  const ring = (radius, thickness, x, color) => {
    const mesh = new T.Mesh(
      new T.TorusGeometry(radius, thickness, 12, 52),
      new T.MeshStandardMaterial({ color, roughness: 0.48 })
    );
    mesh.rotation.y = pi / 2;
    mesh.position.set(x, 1.36, 14);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  };
  ring(1.04, 0.42, 21.65, shell);
  ring(1.04, 0.42, 22.12, shell);
  ring(0.89, 0.065, 21.24, pine);
  ring(0.69, 0.038, 21.38, brass);
  wall(21.9, 14, 1.22, 2.7, 0.58, slate);
  solid(21.9, 14, 1.27, 2.87, 2.84);
  wall(19.3, 14, 2.54, 0.72, 0.86, steel);
  box(19.24, 0.92, 14, 3.2, 0.14, 0.89, shell);
  box(19.26, 1, 14, 2.98, 0.061, 0.74, 0x679691);
  box(20.37, 1.08, 14, 0.56, 0.11, 0.61, linen);
  bench(14, 10.2, 4, iron);
  sign('02   /   CT   SCAN', 15, 2.7, 8.26, 4, 0.63);
  screen(13.45, 1.31, 10.17, 'VITALS');
  files(15.1, 0.99, 10.22);
  cabinet(21.44, 22.56, 4.31, 1, slate, -1);
  for (let i = 0; i < 3; i++) {
    const x = 12.2 + i * 0.45;
    tube(x, 0.76, 22.9, 0.38, 1.52, pine);
    tube(x, 1.5, 22.9, 0.34, 0.21, linen);
    tube(x, 1.7, 22.9, 0.095, 0.19, brass);
  }
  solid(12.65, 22.9, 1.31, 0.45, 1.82);
  // Recovery bay
  for (const x of [12.8, 21.3])
    for (const z of [28.2, 34.2]) {
      bed(x, z);
      cabinet(x - 1.42, z + 0.56, 0.87, 0.94, pine, -1);
      box(x - 1.42, 1.27, z + 0.56, 0.08, 0.56, 0.08, iron);
      screen(x - 1.42, 1.59, z + 0.56, 'VITALS', pi);
    }
  cabinet(17, 36.92, 4.4, 1, slate, -1);
  for (const x of [14.93, 19]) {
    tube(x, 3.59, 31.42, 0.06, 0.36, slate);
    box(x, 3.41, 31.42, 0.061, 0.06, 7, iron);
    for (let j = 0; j < 20; j++)
      box(x + (j % 2) * 0.08, 2.07, 29 + j * 0.125, 0.05, 2.62, 0.16, j % 2 ? 0x789794 : 0x66928e, 0.31);
    solid(x, 30.2, 0.18, 2.58, 3.3);
  }
  hospitalExterior(k);
}

function hospitalExterior({ box, lightBox, wall, sign, tube, random }) {
  // Stepped wards, service rooftop and a projecting emergency entrance.
  for (const s of [-1, 1]) {
    const floors = s > 0 ? 3 : 2;
    const h = 4 + floors * 3.6;
    box(17 * s, (h + 4) / 2, 23, 16, h - 4, 30, 0x9c998b);
    for (const x of [11.4, 15.1, 18.8, 22.5]) {
      box(s * x, 2.1, 7.88, 2.7, 2.32, 0.16, iron);
      box(s * x, 2.1, 7.76, 2.49, 2.05, 0.08, 0x476267);
      for (const a of [-1, 1]) box(s * x + a * 0.51, 2.11, 7.69, 0.06, 2.15, 0.06, steel);
      box(s * x, 0.94, 7.71, 2.91, 0.16, 0.55, shell);
    }
    for (let floor = 0; floor < floors; floor++) {
      const y = 4 + floor * 3.6;
      box(s * 17, y, 23, 16.3, 0.19, 30.52, slate);
      for (const x of [11.38, 15.1, 18.84, 22.55]) {
        box(s * x, y + 1.79, 7.84, 3.05, 2.37, 0.31, iron);
        (random() < 0.16 ? lightBox : box)(
          s * x,
          y + 1.8,
          7.65,
          2.82,
          2.13,
          0.09,
          s < 0 ? 0x709299 : 0x587479
        );
        box(s * x, y + 2.21, 7.55, 2.84, 0.09, 0.11, iron);
        box(s * x, y + 1.78, 7.53, 0.1, 2.26, 0.12, iron);
        box(s * x, y + 0.57, 7.59, 3.22, 0.13, 0.61, steel);
      }
      for (let z = 9.6; z < 38; z += 3.3) box(s * 25.03, y + 1.7, z, 0.14, 2.1, 2.5, 0x30474c);
    }
    box(s * 17, h, 23, 16.56, 0.36, 30.6, shell);
    box(s * 17, h + 0.7, 23, 6, 1.58, 4, iron);
    for (let i = 0; i < 8; i++) box(s * 17, h + 0.2 + i * 0.17, 20.98, 5.6, 0.054, 0.21, steel);
  }
  box(0, 12.9, 23, 18, 17.8, 30, 0xa7a596);
  for (let floor = 0; floor < 5; floor++) {
    const y = 4 + floor * 3.55;
    box(0, y, 23, 18.36, 0.18, 30.58, shell);
    for (let x = -7.55; x <= 8; x += 3.02) {
      box(x, y + 1.82, 7.83, 2.76, 2.46, 0.26, iron);
      const lit = random() > 0.83;
      (lit ? lightBox : box)(x, y + 1.8, 7.64, 2.53, 2.24, 0.14, lit ? 0xffbc68 : 0x42565a);
      box(x, y + 2.24, 7.49, 2.69, 0.095, 0.15, iron);
      box(x, y + 1.75, 7.48, 0.085, 2.23, 0.12, iron);
      box(x, y + 1.82, 38.08, 2.76, 2.46, 0.26, iron);
    }
  }
  box(0, 14.4, 7.3, 6.41, 21, 1.55, 0x17494b);
  box(0, 14.28, 6.48, 4.87, 20.51, 0.18, 0xdedacc);
  for (const s of [-1, 1]) box(s * 2.75, 14.3, 6.48, 0.12, 20.5, 0.21, steel);
  box(0, 21.36, 6.33, 3.81, 1.23, 0.21, rust);
  box(0, 21.36, 6.31, 1.23, 3.8, 0.22, rust);
  box(0, 15.38, 6.27, 12.27, 2.12, 0.35, slate);
  sign('ST.  ALDEN   /   HOSPITAL', 0, 15.38, 6.05, 12.1, 1.99, ink, cream, pi);
  tube(1, 25.25, 12, 0.2, 9, slate);
  for (let i = 0; i < 6; i++) box(1, 26 + i * 0.59, 12, 4 - i * 0.38, 0.08, 0.08, steel);
  lightBox(1, 29.8, 12, 0.23, 0.38, 0.23, 0xff3d22);
  box(0, 3.96, 4.7, 14, 0.55, 6.8, iron);
  for (const s of [-1, 1]) {
    wall(s * 6.3, 3.05, 0.38, 0.47, 3.82, slate);
    box(s * 6.3, 0.67, 3.05, 0.5, 1.34, 0.59, 0x868474);
    for (let i = 0; i < 4; i++) box(s * 6.3, 0.77 + i * 0.17, 3.05, 0.51, 0.08, 0.61, i % 2 ? iron : brass);
    lightBox(s * 3, 3.65, 4.66, 0.25, 0.07, 5.45, 0xfffce0);
  }
  sign('✚   EMERGENCY', 0, 4.1, 1.24, 9.3, 1.06, red, cream, pi);
  for (let i = 0; i < 9; i++) box(0, 3.62, 1.71 + i * 0.72, 12, 0.1, 0.07, slate);
}

export function forecourt({ box, sign, tube, solid, lightBox, wall, bench, files, random, lamp }) {
  // Triage canopy and the abandoned ambulance queue. Leave the line across z=1.8 open.
  box(-16, 0.008, 2.88, 12.2, 0.06, 9.8, 0x756e61);
  for (const s of [-1, 1]) {
    for (const z of [-0.61, 6.31]) tube(-16 + 4.55 * s, 1.52, z, 0.079, 3.04, iron);
    box(-16 + 2.33 * s, 3.62, 2.82, 4.96, 0.105, 7.52, 0xc0ad85, 0, 0, -s * 0.29);
    box(-16 + 4.62 * s, 2.81, 2.82, 0.12, 0.43, 7.51, pine);
    box(-16 + 4.62 * s, 1.44, 4.74, 0.11, 2.81, 3.32, 0xc7b686);
    solid(-16 + 4.62 * s, 4.74, 0.15, 3.32, 3);
    for (const z of [-0.61, 6.31]) solid(-16 + 4.55 * s, z, 0.17, 0.17, 3.1);
  }
  box(-16, 1.36, 6.23, 9.2, 2.74, 0.12, 0xb7ae89);
  solid(-16, 6.23, 9.2, 0.12, 2.74);
  bench(-16, 4.61, 4.6, pine);
  files(-17.4, 0.99, 4.5);
  sign('✚   FIELD TRIAGE', -16, 2.86, -1, 5.1, 0.61, red, cream, pi);
  sign('CHECK IN   /   07', -16, 2.2, 6.1, 4.8, 0.69, ink, cream, pi);
  lamp(-16, 2.74, 4, 0xffc080, 13, 6);
  for (let i = 0; i < 8; i++) {
    const x = -19.7 + (i % 2) * 0.73,
      z = 3.96 + (i % 4) * 0.43;
    box(x, 0.31 + (i > 3 ? 0.61 : 0), z, 0.67, 0.59, 0.63, 0x866343);
    box(x, 0.59 + (i > 3 ? 0.61 : 0), z, 0.13, 0.054, 0.66, 0xbd9969);
  }
  solid(-19.33, 4.6, 1.48, 2, 1.3);
  for (const s of [-1, 1]) {
    for (const x of [2.41, 3.64, 5.1]) {
      tube(s * x, 0.45, 6.76, 0.14, 0.9, brass);
      tube(s * x, 0.7, 6.76, 0.15, 0.13, iron);
      solid(s * x, 6.76, 0.14, 0.14, 0.9);
    }
    for (const z of [2.95, 5.8]) {
      box(s * 4.65, 0.042, z, 4.2, 0.025, 0.11, linen);
      box(s * 4.46, 0.038, z + 0.47, 1.64, 0.019, 0.1, brass, 0.55 * s);
    }
    for (let n = 0; n < 3; n++) wall(s * 7.37, 3.36 + n * 1.41, 0.63, 1.24, 0.89, 0x867c6d);
  }
  for (let i = 0; i < 27; i++)
    box(random() * 14 - 7, 0.041, random() * 7, 0.18, 0.013, 0.26, i % 4 ? linen : rust, random() * pi);
  for (let i = 0; i < 2; i++) {
    const x = -10.64 - i * 1.99;
    wall(x, -1.5, 1.47, 0.66, 0.92, iron);
    box(x, 0.49, -1.84, 1.41, 0.65, 0.031, 0x958667);
    lightBox(x, 0.98, -1.45, 0.34, 0.12, 0.25, 0xff9d41);
  }
  sign('←  MEDICAL TENT', -7.5, 1.62, 3.8, 2.99, 0.53, ink, cream);
  tube(-7.5, 0.78, 3.8, 0.08, 1.56, iron);
}

export function streetInteriors(k) {
  const {
    box,
    wall,
    solid,
    cabinet,
    bench,
    files,
    chair,
    ceiling,
    fixture,
    flooring,
    lightBox,
    sign,
    shelf,
    tube,
    random,
  } = k;
  // Laurel Pharmacy and Northline share a shopfront footprint. The upper floors
  // are closed shells. The street entrance leaves three metres clear on the ground.
  for (const hotel of [false, true]) {
    const z = hotel ? -16 : 1,
      h = hotel ? 13.35 : 10.12;
    const facade = hotel ? 0x9f7156 : 0xbdb7a5,
      tint = hotel ? walnut : pine;
    const label = hotel ? 'NORTHLINE    /    HOTEL' : '✚    LAUREL   PHARMACY';
    flooring(20, z, 16, 13.4, hotel ? '#936847' : '#d1d2c2', hotel ? '#a57d54' : '#abc1b4', hotel);
    ceiling(20, z, 16, 13.6);
    wall(27.89, z, 0.23, 13.55, 3.8, facade);
    for (const s of [-1, 1]) {
      wall(20, z + s * 6.66, 16, 0.21, 3.8, facade);
      for (const y of [0.13, 1.18]) box(20, y, z + s * 6.52, 16, 0.13, 0.09, tint);
      const mid = z + s * 4.08;
      wall(12, mid, 0.29, 5.1, 0.78, tint);
      solid(12, mid, 0.24, 5.1, 3.8);
      // Interrupted panes let players see the stock before entering.
      for (const t of [-1, 0, 1]) box(12, 1.79, mid + 2.42 * t, 0.28, 3.61, 0.14, iron);
      box(12, 2.88, mid, 0.25, 0.13, 4.93, iron);
      box(12, 3.39, mid, 0.31, 0.89, 5.21, facade);
      for (let i = 0; i < 3; i++)
        box(11.8, 1.22 + i * 0.44, mid, 0.09, 0.24, 4.8, 0x765741, 0, i === 0 ? 0.12 : -0.085);
      box(11.82, 1.55, z + s * 1.53, 0.39, 3.1, 0.17, iron);
      box(11.73, 1.29, z + s * 1.53, 0.13, 0.63, 0.1, brass);
      for (const x of [15.5, 23.5]) fixture(x, z + s * 3.1, hotel);
    }
    box(12, 3.37, z, 0.36, 0.95, 3.12, facade);
    box(20, (h + 3.8) / 2, z, 16, h - 3.8, 13.56, facade);
    for (let y = 4; y < h - 2; y += 3.14) {
      box(20, y, z, 16.42, 0.16, 13.88, slate);
      for (let i = -2; i <= 2; i++) {
        const a = z + 2.55 * i;
        box(11.9, y + 1.54, a, 0.24, 2.24, 1.9, iron);
        const lit = random() > 0.9;
        (lit ? lightBox : box)(11.75, y + 1.54, a, 0.09, 2.01, 1.68, lit ? 0xfdc989 : 0x506362);
        box(11.68, y + 1.54, a, 0.13, 2.14, 0.095, iron);
        box(11.72, y + 0.42, a, 0.62, 0.18, 2.08, shell);
        box(20 + i * 3.05, y + 1.45, z + 6.84, 1.97, 2.08, 0.18, slate);
      }
    }
    box(20, h, z, 16.71, 0.32, 13.99, iron);
    box(16, h + 0.7, z, 3.2, 1.3, 1.9, slate);
    box(11.68, 3.87, z, 0.58, 1.29, 10.06, iron);
    sign(label, 11.36, 3.87, z, 9.85, 1.09, hotel ? '#643a2b' : ink, cream, -pi / 2);
    for (let i = 0; i < 16; i++) {
      box(11.22, 3.01, z - 4.68 + i * 0.62, 1.62, 0.1, 0.616, i % 2 ? linen : tint, 0, 0, 0.19);
      box(10.43, 2.75, z - 4.68 + i * 0.62, 0.09, 0.29, 0.616, i % 2 ? linen : tint);
    }
    sign('EXIT   /   LAUREL AVE', 12.22, 3.24, z, 3, 0.48, ink, cream, pi / 2);
  }
  // Dispensary. Leave the middle aisle clear between the pavement and counter.
  bench(24.25, 1, 1.22, pine);
  for (const s of [-1, 1]) {
    wall(24.25, 1 + s * 2.15, 1.22, 3.64, 0.96, pine);
    box(24.25, 0.98, 1 + s * 2.15, 1.36, 0.075, 3.68, shell);
    for (const x of [15.7, 20.56]) {
      shelf(x, 1 + s * 5.96, 4.66, true, -s);
      shelf(x, 1 + s * 2.47, 3.6, true, -s);
    }
  }
  for (const z of [-3.33, 5.28]) {
    wall(26.77, z, 1.3, 2.03, 2.48, slate);
    box(26.08, 1.38, z, 0.12, 1.78, 1.78, 0x516764);
    for (let i = 0; i < 5; i++) lightBox(25.99, 0.71 + i * 0.31, z, 0.04, 0.019, 1.71, 0x96edcc);
  }
  sign('PRESCRIPTIONS', 27.72, 2.7, 1, 5.4, 0.74, ink, cream, -pi / 2);
  box(23.96, 1.24, 2.47, 0.36, 0.49, 0.59, iron);
  lightBox(23.756, 1.31, 2.47, 0.023, 0.24, 0.49, 0x8db0a1);
  files(24, 1.025, -1.2);
  sign('OPEN', 11.77, 2.52, 4.3, 1.52, 0.47, ink, mint, -pi / 2);
  // A hotel lobby at the end of the block, with luggage, a pigeonhole rack and a dark lift.
  bench(20, -20.3, 6.6);
  files(18, 0.985, -20.3);
  tube(20, 1.01, -20.29, 0.21, 0.08, brass);
  tube(20, 1.1, -20.29, 0.063, 0.12, brass);
  wall(20, -22.23, 6, 0.45, 2.29, walnut);
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 4; j++) {
      const x = 17.36 + i * 0.58,
        y = 0.98 + j * 0.35;
      box(x, y, -21.96, 0.5, 0.28, 0.14, iron);
      if (random() > 0.42) box(x, y - 0.07, -21.83, 0.41, 0.13, 0.2, linen);
    }
  sign('N O R T H L I N E', 20, 2.91, -22.39, 5.46, 0.63, '#59331e', '#ffda91');
  for (const s of [-1, 1]) {
    box(27.72, 1.5, -16 + s * 0.73, 0.14, 3, 1.41, slate);

    for (let i = 0; i < 3; i++) {
      const x = 22.44 + i * 0.89;
      wall(x, -11.6 + s * 0.46, 0.74, 0.43, 0.74, binders[i]);
      box(x, 0.8, -11.6 + s * 0.46, 0.37, 0.11, 0.08, iron);
    }
  }
  for (let i = 0; i < 4; i++) chair(16 + i * 0.88, -12.1, 0xb2773f);
  sign('LIFT   /   OUT OF SERVICE', 27.61, 1.58, -16, 2.59, 0.48, red, cream, -pi / 2);
  cabinet(25, -21.82, 2.6, 0.89, walnut);
  box(19.2, 0.026, -16, 9.11, 0.02, 3.13, 0x7d3623);
  for (const s of [-1, 1]) box(19.2, 0.044, -16 + s * 1.36, 8.92, 0.025, 0.071, brass);
}
