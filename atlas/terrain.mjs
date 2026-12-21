// Cartographic illustration for the design tool, independent of the playable generator.
// Everything on the terrain plates is drawn in projected metres.
export const rect = [-5250, -4200, 10500, 8400];
const tile = 4,
  [left, top, width, height] = rect;
function rng(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
function sheet() {
  const canvas = document.createElement('canvas');
  canvas.width = width / tile;
  canvas.height = height / tile;
  const c = canvas.getContext('2d');
  c.setTransform(1 / tile, 0, 0, 1 / tile, -left / tile, -top / tile);
  return c;
}
const r = rng(1827);
const table = Float32Array.from({ length: 65536 }, () => r() * 2 - 1);
const blend = (a, b, t) => a + (b - a) * t;
const mix = (t) => t * t * (3 - 2 * t);
const clamp = (t) => Math.max(0, Math.min(1, t));
function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z);
  const u = mix(x - i),
    v = mix(z - j);
  const k = (i + j * 256) & 65535;
  return blend(
    blend(table[k], table[(k + 1) & 65535], u),
    blend(table[(k + 256) & 65535], table[(k + 257) & 65535], u),
    v
  );
}
function coast(z) {
  return (
    3230 +
    Math.sin(z * 0.002) * 176 +
    Math.cos(z * 0.0048) * 105 +
    noise(41, z / 280) * 148 +
    noise(13, z / 75) * 44 +
    129 * Math.cos((z + 1200) / 740) -
    400 * Math.exp(-((z + 425) ** 2) / 290000)
  );
}
function slope(x, z) {
  const n = noise(x / 720, z / 720),
    u = x + 140 * noise(x / 360, z / 290),
    v = z + 124 * noise(x / 330 + 42, z / 410);
  const ridge = (f, k) => 1 - Math.abs(noise((u + 0.32 * v) / f + k, (v - 0.33 * u) / f));
  const rock = ridge(475, 18) * 0.49 + ridge(240, 67) * 0.31 + ridge(108, 11) * 0.13 + ridge(50, 9) * 0.07;
  const north = clamp((-z - 1200 + n * 335) / 1290);
  const west = clamp((-x - 1780 + 350 * n) / 1550);
  const spur = clamp((790 - Math.hypot((x + 760) * 0.92, z + 743)) / 680);
  const south = clamp((z - 1710) / 1420) * clamp((360 - x) / 1000);
  const peaks = Math.max(north, west * 0.73, spur * 0.52, south * 0.75);
  return (
    35 +
    peaks * (68 + 640 * Math.pow(rock, 2.4)) +
    53 * (n + 1) +
    noise(x / 190, z / 170) * 17 +
    noise(x / 80, z / 80) * 6 +
    noise(x / 34, z / 34) * 2
  );
}
function trees(c, x, y, rad, random) {
  const rise = rad * (1.25 + random());
  c.fillStyle = '#192e26a8';
  c.beginPath();
  c.ellipse(x + rad * 0.52, y + rad * 0.67, rad * 1.12, rad * 0.58, 0.67, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = random() > 0.45 ? '#2a4739' : '#345640';
  c.beginPath();
  c.moveTo(x, y - rise);
  c.lineTo(x + rad, y + rad * 0.42);
  c.lineTo(x, y + rad * 0.08);
  c.lineTo(x - rad, y + rad * 0.42);
  c.fill();
  c.fillStyle = random() > 0.35 ? '#78905b' : '#64794f';
  c.beginPath();
  c.moveTo(x, y - rise);
  c.lineTo(x, y);
  c.lineTo(x - rad, y + rad * 0.42);
  c.fill();
}
export function terrain() {
  const c = sheet(),
    w = c.canvas.width,
    h = c.canvas.height;
  const relief = new Float32Array(w * h),
    random = rng(5123);
  // Sample relief at half resolution and interpolate before computing hillshade.
  for (let j = 0; j < h; j += 2)
    for (let i = 0; i < w; i += 2) relief[i + j * w] = slope(i * tile + left, j * tile + top);
  for (let j = 0; j < h; j += 2)
    for (let i = 1; i < w; i += 2) {
      const k = i + j * w;
      relief[k] = (relief[k - 1] + relief[i < w - 1 ? k + 1 : k - 1]) * 0.5;
    }
  for (let j = 1; j < h; j += 2)
    for (let i = 0; i < w; i++) {
      const k = i + j * w;
      relief[k] = (relief[k - w] + relief[j < h - 1 ? k + w : k - w]) * 0.5;
    }
  const img = c.createImageData(w, h),
    pixels = img.data;
  for (let j = 0; j < h; j++) {
    const z = j * tile + top,
      shore = coast(z);
    for (let i = 0; i < w; i++) {
      const x = i * tile + left,
        k = i + j * w,
        e = relief[k],
        grain = (random() - 0.5) * 12;
      let a, b, d;
      const sea = x - shore;
      if (sea > 0) {
        const froth = Math.exp(-sea / 94),
          stripes = sea < 25 ? 35 : sea < 32 || Math.abs(sea - 82) < 4 ? 15 : 0;
        const ripple = 6 * noise(x / 145, z / 112) + 4 * noise(x / 36, z / 28) + grain * 0.5;
        a = 26 + froth * 54 + stripes + ripple;
        b = 65 + froth * 59 + stripes + ripple;
        d = 75 + froth * 53 + stripes + ripple;
      } else {
        const slopeX = ((relief[k + 1] || e) - (relief[k - 1] || e)) / 8;
        const slopeZ = ((relief[k + w] || e) - (relief[k - w] || e)) / 8;
        const light =
          (0.77 * slopeX + 0.57 * slopeZ + 0.65) / Math.sqrt(1 + slopeX * slopeX + slopeZ * slopeZ);
        const woods = mix(
          clamp(
            0.47 +
              noise(x / 322 + 7, z / 355) * 0.68 +
              noise(x / 110, z / 88) * 0.29 +
              noise(x / 27, z / 23) * 0.2
          )
        );
        const contour = Math.floor(e / 33) !== Math.floor(relief[k - 1] / 33) ? -12 : 0;
        const shade = clamp(0.65 + light * 0.48) * 0.96;
        const mountain = mix(clamp((e - 162) / 187));
        const snow = mix(clamp((e - 344 + noise(x / 59, z / 49) * 32) / 202));
        const beach = clamp((sea + 72) / 63);
        const lit = (light - 0.6) * 26 + grain + contour;
        a = blend(
          blend(159 - 87 * woods + lit, (153 + 89 * snow) * shade + grain, mountain),
          192 + grain,
          beach
        );
        b = blend(
          blend(157 - 60 * woods + lit, (151 + 92 * snow) * shade + grain, mountain),
          173 + grain,
          beach
        );
        d = blend(
          blend(105 - 45 * woods + lit, (137 + 95 * snow) * shade + grain, mountain),
          126 + grain,
          beach
        );
      }
      pixels[4 * k] = a;
      pixels[4 * k + 1] = b;
      pixels[4 * k + 2] = d;
      pixels[4 * k + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  for (let i = 0; i < 47000; i++) {
    const x = random() * width + left,
      z = random() * height + top;
    if (x > coast(z) - 90 || noise(x / 322 + 7, z / 355) + noise(x / 110, z / 88) * 0.34 < 0.03) continue;
    if (relief[Math.floor((x - left) / tile) + w * Math.floor((z - top) / tile)] > 248) continue;
    trees(c, x, z, 9 + random() * 11, random);
  }
  for (let i = 0; i < 1800; i++) {
    const y = top + random() * height,
      x = coast(y) + 60 + random() * 1710;
    c.fillStyle = '#c1e3cc28';
    c.fillRect(x, y, random() * 43 + 10, 3);
  }
  return c.canvas;
}
export function shape(ps, closed = false) {
  const path = new Path2D();
  path.moveTo(...ps[0]);
  for (const p of ps.slice(1)) path.lineTo(...p);
  if (closed) path.closePath();
  return path;
}
function bounds(ps) {
  const xs = ps.map((p) => p[0]),
    ys = ps.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
function line(c, p, col, width) {
  c.strokeStyle = col;
  c.lineWidth = width;
  c.stroke(p);
}
function fill(c, p, col) {
  c.fillStyle = col;
  c.fill(p);
}
function village(c, x, z, w, h, angle, random, industrial = false) {
  c.save();
  c.translate(x, z);
  c.rotate(angle);
  c.fillStyle = '#726f5c';
  c.fillRect(-w / 2, -h / 2, w, h);
  const cell = industrial ? 120 : 82;
  for (let i = -w / 2; i < w / 2; i += cell) {
    for (let j = -h / 2; j < h / 2; j += cell) {
      c.fillStyle = '#9e977b';
      c.fillRect(i + 6, j + 6, cell - 12, cell - 12);
      if (random() < 0.16) {
        trees(c, i + 31, j + 25, 20, random);
        continue;
      }
      const bw = Math.round(cell * (0.35 + random() * 0.31)),
        bh = cell * (0.26 + random() * 0.3);
      c.fillStyle = '#423f34a6';
      c.fillRect(i + 22, j + 25, bw, bh);
      c.fillStyle = random() > 0.48 ? '#654d3c' : '#56605d';
      c.fillRect(i + 14, j + 14, bw, bh);
      c.fillStyle = random() > 0.41 ? '#d8c6a4' : '#c38562';
      c.fillRect(i + 14, j + 14, bw, bh * 0.51);
      if (!industrial && random() > 0.56) {
        c.fillStyle = '#4b4b42';
        c.fillRect(i + 24, j + 53, 26, 13);
      }
    }
  }
  c.restore();
}
// Thematic features live on a second plate so editing does not recompute the relief.
export function geography(features, terrainCanvas) {
  const c = sheet(),
    random = rng(3209);
  c.drawImage(terrainCanvas, ...rect);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const f of features.filter((f) => f.form === 'area')) {
    const path = shape(f.points, true),
      [x, z, r, b] = bounds(f.points),
      w = r - x,
      h = b - z;
    c.save();
    c.clip(path);
    if (f.kind === 'forest') {
      fill(c, path, '#28453185');
      for (let i = 0; i < (w * h) / 605; i++)
        trees(c, x + random() * w, z + random() * h, 14 + random() * 10, random);
    }
    if (f.kind === 'fields') {
      c.translate(x + w / 2, z + h / 2);
      c.rotate(-0.27);
      for (let i = -w; i < w; i += 140)
        for (let j = -h; j < h; j += 110) {
          c.fillStyle = ['#aba462', '#d3b269', '#afa966', '#747f48', '#a49154'][Math.floor(random() * 5)];
          c.fillRect(i, j, 133, 103);
          c.fillStyle = '#202e2630';
          for (let k = 0; k < 12; k++) c.fillRect(i + k * 11, j, 3, 101);
          if (random() < 0.3) trees(c, i + 7, j + 20, 17, random);
        }
    }
    if (f.kind === 'city' || f.kind === 'zone' || f.kind === 'quarantine') {
      village(
        c,
        x + w / 2,
        z + h / 2,
        w * 1.43,
        h * 1.48,
        f.id === 'city' ? 0.28 : -0.24,
        random,
        f.id === 'zone-second' || f.kind === 'quarantine'
      );
    }
    if (f.kind === 'lake' || f.kind === 'marsh') {
      fill(c, path, f.kind === 'lake' ? '#225465' : '#2e635d93');
      line(c, path, '#77c0ae33', 164);
      line(c, path, '#75c1ab57', 64);
      for (let j = 0; j < (w * h) / 3100; j++) {
        c.fillStyle = '#9cd2be41';
        c.fillRect(x + random() * w, z + random() * h, 4 + random() * 40, 3);
      }
      line(c, path, '#dad0a9', 12);
    }
    c.restore();
  }
  for (const f of features.filter((f) => f.form === 'line' && f.kind === 'river')) {
    const p = shape(f.points);
    line(c, p, '#b3b684', 71);
    line(c, p, '#265667', 57);
    line(c, p, '#4c858a', 38);
  }
  for (const f of features.filter((f) => f.form === 'pin')) {
    const [x, z] = f.points[0];
    if (['town', 'industry', 'outpost'].includes(f.kind))
      village(c, x, z, 365, 254, 0.43, random, f.kind !== 'town');
  }
  return c.canvas;
}
