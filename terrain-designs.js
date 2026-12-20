import * as T from 'three';

export const designs = [
  ['Water', 'Spring jade', 'Glacial blue', 'Peat river'],
  ['Forest', 'Highland fir', 'Silver birch', 'Copper oak'],
  ['Soil', 'Moss & shale', 'Dry clay', 'Forest litter'],
  ['Road', 'Split asphalt', 'Cart track', 'Pale gravel'],
  ['Falls', 'Silver curtain', 'Moss stair', 'Basalt twins'],
];
export function seed(value) {
  return () => (value = value * 16807 % 2147483647) / 2147483647;
}
function canvas(width, height = width) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image.getContext('2d');
}
function texture(ctx) {
  const map = new T.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Periodic value noise with independently controllable grain and flow axes.
function field(n, random, stretch = 1) {
  const data = new Float32Array(n * n);
  for (let k = 4; k <= n; k *= 2) {
    const rows = k * stretch;
    const grid = Float32Array.from({ length: k * rows }, () => random() - .5);
    const strength = (4 / k) ** .43;
    for (let y = 0; y < n; y++) {
      const v = y * rows / n, row = Math.floor(v);
      const a = row * k, b = ((row + 1) % rows) * k;
      const fy = T.MathUtils.smoothstep(v - row, 0, 1);
      for (let x = 0; x < n; x++) {
        const u = x * k / n, col = Math.floor(u), next = (col + 1) % k;
        const fx = T.MathUtils.smoothstep(u - col, 0, 1);
        data[y * n + x] += strength * T.MathUtils.lerp(
          T.MathUtils.lerp(grid[a + col], grid[a + next], fx),
          T.MathUtils.lerp(grid[b + col], grid[b + next], fx), fy);
      }
    }
  }
  return data;
}
export function ripples(i) {
  const n = 256, ctx = canvas(n), pixels = ctx.createImageData(n, n);
  const h = field(n, seed(527 + i), [2, 3, 1][i]);
  for (let p = 0; p < h.length; p++) {
    const gain = [112, 215, 52][i];
    pixels.data.set([128 + (h[p] - h[(p + 1) % h.length]) * gain,
      128 + (h[p] - h[(p + n) % h.length]) * gain, 255, 255], p * 4);
  }
  ctx.putImageData(pixels, 0, 0);
  const map = texture(ctx);
  map.colorSpace = T.NoColorSpace;
  return map;
}

export function surfaceDesign(i, road = false) {
  const random = seed(173 + i);
  const n = 512, ctx = canvas(n), pixels = ctx.createImageData(n, n);
  const h = field(n, random);
  const tint = road ? [[65, 66, 64], [146, 115, 83], [161, 154, 134]][i]
    : [[95, 96, 59], [153, 103, 67], [93, 68, 45]][i];
  for (let p = 0; p < h.length; p++) {
    const x = p % n, offset = Math.abs(x - 256 + 7 * h[p]);
    const rut = Math.exp(-(((offset - 103) / 38) ** 2));
    const relief = h[p] - h[(p + n + 1) % h.length];
    const value = (random() - .5) * (road && i === 0 ? 26 : 44)
      + h[p] * (road ? 32 : 68) + relief * 135 - (road ? rut * [9, 38, 17][i] : 0);
    const verge = road && i === 1 && offset < 64 + h[p] * 55;
    const moss = !road && i === 0 && h[p] < -.09;
    pixels.data.set([tint[0] + value - (verge ? 47 : 0), tint[1] + value + (moss ? 14 : 0),
      tint[2] + value - (verge ? 26 : 0), 255], p * 4);
  }
  ctx.putImageData(pixels, 0, 0);
  if (road && i === 0) {
    ctx.fillStyle = '#f3d584b8';
    ctx.fillRect(253, 72, 6, 279);
    ctx.fillStyle = '#ece8d690';
    for (const x of [15, 491]) ctx.fillRect(x, 0, 5, n);
  }
  if ((road && i === 0) || (!road && i === 1)) {
    for (let j = 0; j < (road ? 12 : 85); j++) {
      let x = random() * n, y = random() * n, a = random() * 6.28;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < (road ? 34 : 10); k++) {
        a += (random() - .5) * 1.1;
        ctx.lineTo(x += Math.sin(a) * 5 + random() * 2, y += Math.cos(a) * 5);
      }
      ctx.lineWidth = .5 + random() * 1.6;
      ctx.strokeStyle = road ? '#100e0cc9' : '#482a1e77';
      ctx.stroke();
    }
  }
  for (let j = 0; j < (road && i === 2 ? 23500 : 8000); j++) {
    const x = random() * n, y = random() * n;
    const leaf = !road && i === 2 && j % 4 === 0;
    const r = .25 + random() ** 3 * (leaf ? 10 : road && i === 0 ? 1.3 : 3.6);
    const a = random() * 6.28;
    const dot = (dy, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y + dy, r, r * (leaf ? .28 : .7), a, 0, Math.PI * 2);
      ctx.fill();
    };
    dot(1, '#23170883');
    dot(0, leaf ? ['#b56c2d', '#773b1b', '#c69854'][j % 3] : random() < .47 ? '#f5e5c045' : '#33251857');
  }
  const map = texture(ctx);
  map.repeat.set(road ? 1 : 17, road ? 14 : 18);
  return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: road ? .022 : .05,
    roughness: .94, vertexColors: true });
}

// Branches, leaf clusters and needles are drawn from a seed onto crossed cards.
export function crown(i, variant) {
  const ctx = canvas(512, 768), random = seed(671 + variant * 193 + i * 101);
  const colors = [['#152a21', '#263e2b', '#375233', '#607442', '#8c9152'],
    ['#26381c', '#4d6125', '#77862f', '#a5ab47', '#d5ce68'],
    ['#472a1b', '#74401b', '#a24d1b', '#bf7629', '#e4a545']][i];
  function line(x, y, a, b, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.stroke();
  }
  function leaves(x, y, r) {
    const shade = Math.floor(random() * 2);
    for (let j = 0; j < 195; j++) {
      const angle = random() * 6.28, distance = Math.sqrt(random()) * r;
      const dx = distance * Math.sin(angle), dy = distance * Math.cos(angle) * .65;
      const color = colors[T.MathUtils.clamp(Math.floor(shade + random() * 2.5 - dy / r * 2), 0, 4)];
      line(x + dx, y + dy, x + dx + random() * 8 - 4, y + dy + random() * 7, 1 + random() * 4, color);
    }
  }
  if (!i) {
    line(256, 762, 256, 7, 6, '#372d21');
    for (let j = 0; j < 117; j++) {
      const y = 601 - j * 5, s = j % 2 ? -1 : 1;
      const length = (16 + y * .38) * (.35 + random() * .65);
      const drop = length * (.57 * random() - .12);
      line(256, y, 256 + s * length, y + drop, 2.2, '#302c20');
      for (let k = 0; k < length; k += 2.8) {
        const f = k / length, b = y + drop * f;
        const tip = (1 - f) * random() * 57 + 9;
        const x = 256 + s * k, dy = tip * (random() * 1.35 - .48);
        for (let q = 0; q < tip; q += 1.5) {
          const xx = x + s * q * .67, yy = b + dy * q / tip;
          line(xx, yy, xx + s * random() * 8, yy + random() * 18 - 9, 1 + random() * 3,
            colors[Math.floor(random() * 2.8 + (dy < 0 ? 1 : 0))]);
        }
      }
    }
  } else {
    // The centre line also carries the trunk on the distant single-card LOD.
    line(256, 768, 256, 245, i === 1 ? 13 : 16, i === 1 ? '#a39e8a' : '#483a34');
    function branch(x, y, angle, length, depth) {
      const end = x + Math.sin(angle) * length, top = y - Math.cos(angle) * length;
      line(x, y, end, top, depth * 1.6 + 1, '#3d3024');
      if (depth === 0) return leaves(end, top, 21 + random() * 26);
      for (const s of [-1, 0, 1]) branch(end, top, angle * .78 + s * random(), length * .66, depth - 1);
    }
    for (let j = 0; j < 12; j++) {
      const y = 545 - j * 26;
      branch(256, y, (j % 2 ? 1 : -1) * (.3 + random() * .85), 84 + random() * 25, 3);
    }
  }
  return texture(ctx);
}

export function treeBark(i) {
  const random = seed(737 + i);
  const strip = document.createElement('canvas');
  strip.width = 128;
  strip.height = 512;
  const ctx = strip.getContext('2d');
  ctx.fillStyle = ['#544135', '#d8d3b9', '#483a34'][i];
  ctx.fillRect(0, 0, 128, 512);
  for (let j = 0; j < 2800; j++) {
    ctx.fillStyle = random() > .4 ? '#241a1770' : '#dbc2943a';
    const scar = i === 1 && j % 14 === 0;
    ctx.fillRect(random() * 128, random() * 512, scar ? random() * 24 : 1.2, scar ? 2 : random() * 13);
  }
  const map = new T.CanvasTexture(strip);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
