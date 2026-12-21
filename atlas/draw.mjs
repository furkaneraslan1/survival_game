import { rect, terrain, geography, shape } from './terrain.mjs';
import { stops, original } from './proposal.mjs';
import { paths } from './symbols.mjs';

export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const length = (ps) => ps.slice(1).reduce((sum, p, i) => sum + distance(ps[i], p), 0);
export const center = (ps) => [0, 1].map((i) => ps.reduce((s, p) => s + p[i], 0) / ps.length);
export const metric = (m) => (m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(2) + ' km');
export function measure(f) {
  if (f.form === 'line') return metric(length(f.points));
  if (f.form === 'area') {
    const a = Math.abs(
      f.points.reduce((s, p, i) => {
        const q = f.points[(i + 1) % f.points.length];
        return s + p[0] * q[1] - p[1] * q[0];
      }, 0) / 2
    );
    return a >= 1e5 ? (a / 1e6).toFixed(2) + ' km²' : Math.round(a).toLocaleString() + ' m²';
  }
  return 'X ' + Math.round(f.points[0][0]) + '   Z ' + Math.round(f.points[0][1]);
}
export const palette = {
  hospital: '#ffbc83',
  safe: '#abf4cb',
  zone: '#9de7ba',
  city: '#ffe0a2',
  town: '#ffe0a2',
  river: '#95dbed',
  lake: '#99dfeb',
  danger: '#ff9673',
  quarantine: '#ff9673',
  forest: '#a5d595',
  fields: '#f2d189',
  mountain: '#e3dbc6',
  outpost: '#ffc089',
  journey: '#ffc267',
  note: '#ffd57b',
  quest: '#ffd57b',
};
export const tint = (f) => (Object.hasOwn(palette, f.kind) ? palette[f.kind] : '#fff1d2');
export const visible = (f, layers) =>
  stops.includes(f.id) ||
  (f.form === 'pin'
    ? layers.sites
    : f.form === 'area'
      ? layers.districts
      : f.kind === 'journey'
        ? layers.journey
        : layers.roads);
const symbol = Object.fromEntries(Object.entries(paths).map(([id, path]) => [id, new Path2D(path)]));
const segment = (ps, closed) => shape(ps, closed);
function line(c, p, color, w, dash = []) {
  c.lineWidth = w;
  c.strokeStyle = color;
  c.setLineDash(dash);
  c.stroke(p);
  c.setLineDash([]);
}
function circle(c, x, y, r, bg, outline, width = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = bg;
  c.fill();
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = width;
    c.stroke();
  }
}
function panel(c, x, y, w, h, fill, border, r = 4) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (border) {
    c.strokeStyle = border;
    c.lineWidth = 1;
    c.stroke();
  }
}
function type(c, str, x, y, font, color, align = 'center', outline = 0) {
  c.font = font;
  c.textAlign = align;
  c.textBaseline = 'middle';
  if (outline) {
    c.strokeStyle = '#15231ee6';
    c.lineWidth = outline;
    c.strokeText(str, x, y);
  }
  c.fillStyle = color;
  c.fillText(str, x, y);
}
function marker(c, f, x, y, selected) {
  const i = stops.indexOf(f.id),
    fg = tint(f),
    r = i < 0 ? 11 : 16;
  if (selected) {
    circle(c, x, y, r + 6, '#ffe8a84a', '#fff2ba', 2);
  }
  c.shadowBlur = 6;
  c.shadowColor = '#080c09aa';
  c.shadowOffsetY = 2;
  circle(c, x, y, r, i < 0 ? '#14211eee' : fg, i < 0 ? '#faf2d090' : '#10201d', i < 0 ? 1 : 2.5);
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  if (i > 0) {
    type(c, '0' + i, x, y + 1, 'bold 14px "Segoe UI",sans-serif', '#0d3027');
  } else {
    c.save();
    c.translate(x, y);
    const k = i === 0 ? 0.81 : 0.61;
    c.scale(k, k);
    c.translate(-12, -12);
    line(c, Object.hasOwn(symbol, f.kind) ? symbol[f.kind] : symbol.pin, i === 0 ? '#42281c' : fg, 2.1);
    c.restore();
  }
}
// Extend only the decorative margins to fill wide screens and portrait views.
// The county itself always has a uniform metre scale in both axes.
function backdrop(c, plate, x, y, w, h, s) {
  const W = rect[2] * s,
    H = rect[3] * s;
  if (x <= 0 && y <= 0 && x + W >= w && y + H >= h) {
    c.drawImage(plate, x, y, W, H);
    return;
  }
  const xs = [0, 2250, 8250, 10500],
    ys = [0, 1200, 7200, 8400];
  const X = [Math.min(0, x), x + 2250 * s, x + 8250 * s, Math.max(w, x + W)];
  const Y = [Math.min(0, y), y + 1200 * s, y + 7200 * s, Math.max(h, y + H)];
  const k = plate.width / rect[2];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      if (X[i] > w || Y[j] > h || X[i + 1] < 0 || Y[j + 1] < 0) continue;
      c.drawImage(
        plate,
        xs[i] * k,
        ys[j] * k,
        (xs[i + 1] - xs[i]) * k,
        (ys[j + 1] - ys[j]) * k,
        X[i],
        Y[j],
        X[i + 1] - X[i] + 0.35,
        Y[j + 1] - Y[j] + 0.35
      );
    }
}
export function cartography() {
  const hill = terrain();
  let plate,
    key = '',
    hit = [];
  function draw(c, w, h, view, doc, layers, id, draft, preview, exporting = false) {
    const { cx, cz, s } = view,
      project = ([x, z]) => [(x - cx) * s + w / 2, (z - cz) * s + h / 2];
    const terrainFeatures = doc.features.filter(
      (f) =>
        visible(f, layers) && (f.form === 'area' || ['industry', 'town', 'outpost', 'river'].includes(f.kind))
    );
    const signature = JSON.stringify(terrainFeatures.map((f) => [f.id, f.kind, f.points]));
    if (key !== signature) {
      key = signature;
      plate = geography(terrainFeatures, hill);
    }
    hit = [];
    const fs = doc.features.map((f) => preview?.get(f.id) || f);
    const shown = fs.filter((f) => visible(f, layers) || id === f.id);
    const chosen = shown.find((f) => f.id === id);
    c.save();
    c.fillStyle = '#192e2a';
    c.fillRect(0, 0, w, h);
    const tl = project(rect);
    c.imageSmoothingQuality = 'high';
    backdrop(c, plate, ...tl, w, h, s);
    c.lineJoin = c.lineCap = 'round';
    const [x0, y0] = project([-3000, -3000]),
      span = 6000 * s;
    const shade = new Path2D();
    shade.rect(0, 0, w, h);
    shade.rect(x0, y0, span, span);
    c.fillStyle = '#0c191a70';
    c.fill(shade, 'evenodd');
    const land = new Path2D();
    land.rect(x0, y0, span, span);
    line(c, land, '#fcf3dc77', 1, [8, 6]);
    const roadWidth = Math.min(14, Math.max(3, 14 * s));
    for (const f of shown) {
      const path = segment(f.points.map(project), f.form === 'area');
      if (f.form === 'area') {
        if (
          f.kind === 'zone' ||
          f.id === 'zone-hospital' ||
          f.kind === 'quarantine' ||
          f.id === id ||
          f.id.startsWith('u-')
        ) {
          c.fillStyle = tint(f) + (f.id === id ? '55' : '2e');
          c.fill(path);
          line(c, path, '#18241d85', 3.3);
          line(c, path, tint(f), 1.35, [5, 3]);
        } else if (s > 0.18) line(c, path, tint(f) + '77', 1.25, [6, 4]);
      }
      if (f.form !== 'line' || f.kind === 'journey') continue;
      if (f.kind === 'rail') {
        line(c, path, '#242c26ae', 3);
        line(c, path, '#f1e7ca99', 1.8, [1.5, 4]);
      } else if (f.kind === 'trail') {
        line(c, path, '#1c292365', 2);
        line(c, path, '#e5e0bce6', 1.25, [3, 4]);
      } else if (f.kind === 'river') {
        line(c, path, '#245165', Math.max(3, 33 * s));
        line(c, path, '#83bdc5', Math.max(1.4, 11 * s));
      } else {
        line(c, path, '#332c2199', Math.max(2.6, 12 * s));
        line(c, path, f.kind === 'wall' ? '#ff8b67' : '#e5ce94', Math.max(1.2, 6 * s));
      }
    }
    const journey = shown.filter((f) => f.kind === 'journey');
    for (const f of journey) {
      const pts = f.points.map(project),
        p = segment(pts);
      line(c, p, '#271d11ad', roadWidth + 3);
      line(c, p, '#784526', roadWidth + 1.5);
      line(c, p, id === f.id ? '#fff5b4' : '#ffc15f', roadWidth);
      let next = 63;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          d = distance(a, b);
        while (d > 0 && next <= d) {
          const t = next / d;
          c.save();
          c.translate(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]));
          c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
          const arrow = shape([
            [-3, -4],
            [2, 0],
            [-3, 4],
          ]);
          line(c, arrow, '#5e3a23', 4);
          line(c, arrow, '#ffe4a0', 2);
          c.restore();
          next += 125;
        }
        next -= d;
      }
    }
    if (layers.sketch) {
      for (const f of original) {
        const path = segment(f.points.map(project), f.form === 'area');
        line(c, path, '#130f26ab', 4);
        line(c, path, '#f2bdff', 2, [5, 4]);
      }
    }
    if (layers.grid) {
      const step = s < 0.25 ? 1000 : s < 0.6 ? 500 : s < 1.6 ? 200 : 100;
      for (let a = -3000; a <= 3000; a += step) {
        const [x, y] = project([a, a]);
        line(
          c,
          shape([
            [x, y0],
            [x, y0 + span],
          ]),
          '#fff9ce48',
          0.8
        );
        line(
          c,
          shape([
            [x0, y],
            [x0 + span, y],
          ]),
          '#fff9ce48',
          0.8
        );
        if (x > 13 && x < w - 12)
          type(c, String(a), x, Math.max(13, y0 + 10), '11px Consolas', '#f5e6ca', 'center', 3);
        if (y > 21 && y < h - 20)
          type(c, String(a), Math.max(6, x0 + 6), y, '11px Consolas', '#f5e6ca', 'left', 3);
      }
    }
    // Give labels enough room at each zoom. Chapter stops take priority over place names.
    const busy = [];
    const occupy = (x, y, w, h) => busy.push([x, y, w, h]);
    const free = (x, y, b, d) =>
      x > 3 &&
      y > 4 &&
      x + b < w - 3 &&
      y + d < h - 3 &&
      !busy.some(([l, t, r, k]) => x < l + r + 3 && x + b > l - 3 && y < t + k + 2 && y + d > t - 2);
    if (!exporting) {
      occupy(w / 2 - Math.min(w / 2 - 5, 214), 7, Math.min(w - 10, 428), 60);
      occupy(w - 60, h - 167, 60, 167);
      occupy(0, h - 50, 132, 50);
      occupy(w - 94, 5, 94, 93);
    }
    const pins = shown
      .filter((f) => f.form === 'pin')
      .sort(
        (a, b) =>
          (a.id === id ? -2 : stops.includes(a.id) ? -1 : 0) -
          (b.id === id ? -2 : stops.includes(b.id) ? -1 : 0)
      );
    for (const f of pins) {
      const [x, y] = project(f.points[0]),
        r = stops.includes(f.id) ? 16 : 11;
      occupy(x - r, y - r, 2 * r, 2 * r);
    }
    const decorate = (f, x, y, width, height) => hit.push({ id: f.id, x, y, w: width, h: height });
    for (const f of pins) {
      const [x, y] = project(f.points[0]);
      if (x < 0 || y < 0 || x > w || y > h) continue;
      const main = stops.includes(f.id);
      if (!main && (!layers.labels || s < 0.076) && f.id !== id) continue;
      const t = f.name || 'Unnamed',
        font = main ? '600 14px "Segoe UI",sans-serif' : '600 12px "Segoe UI",sans-serif';
      c.font = font;
      let label = t;
      while (c.measureText(label).width > Math.min(w * 0.38, 180) && label.length > 2)
        label = label.slice(0, -2) + '…';
      const b = c.measureText(label).width + (main ? 21 : 8),
        d = main ? 28 : 18;
      const r = main ? 21 : 15;
      const options = [
        [x + r, y - d / 2],
        [x - b - r, y - d / 2],
        [x - b / 2, y - r - d],
        [x - b / 2, y + r],
        [x + r, y - 30],
        [x - b - r, y + 6],
      ];
      if (x > w * 0.64 || f.id === 'final') options.unshift(options.splice(1, 1)[0]);
      let pos = options.find((p) => free(...p, b, d));
      if (!pos && (main || f.id === id))
        pos = options.find(([u, v]) => u > 2 && u + b < w - 2 && v > 3 && v + d < h - 3);
      if (!pos) continue;
      const [l, t0] = pos;
      occupy(l, t0, b, d);
      decorate(f, l, t0, b, d);
      if (main) panel(c, l, t0, b, d, '#111e1bf5', tint(f) + 'aa', 4);
      type(c, label, l + b / 2, t0 + d / 2, font, main ? '#fff6dc' : '#fff7dd', 'center', main ? 0 : 3.1);
    }
    if (layers.labels && s >= 0.076)
      for (const f of shown.filter((f) => f.form === 'area' && !f.id.startsWith('zone-'))) {
        const [x, y] = project(center(f.points));
        const label = (f.name || '').toUpperCase();
        const font = 'bold ' + (s > 0.21 ? 14 : 11) + 'px Georgia,serif';
        c.font = font;
        c.letterSpacing = '2px';
        const w0 = c.measureText(label).width + 8;
        for (const off of [0, -26, 24, -46]) {
          if (!free(x - w0 / 2, y + off - 10, w0, 20)) continue;
          type(c, label, x, y + off, font, f.kind === 'lake' ? '#cdedf2' : '#ede7c8', 'center', 3);
          occupy(x - w0 / 2, y + off - 10, w0, 20);
          decorate(f, x - w0 / 2, y + off - 10, w0, 20);
          break;
        }
        c.letterSpacing = '0px';
      }
    for (const f of pins.reverse()) {
      const [x, y] = project(f.points[0]);
      marker(c, f, x, y, f.id === id);
    }
    if (chosen && chosen.form !== 'pin') {
      const ps = chosen.points.map(project),
        path = segment(ps, chosen.form === 'area');
      line(c, path, '#14332edd', 5);
      line(c, path, '#fff6b8', 2.4);
      ps.forEach(([x, y]) => circle(c, x, y, 4.5, '#fffadb', '#142f28', 1.8));
    }
    if (draft?.length) {
      const ps = draft.map(project),
        path = segment(ps);
      line(c, path, '#102321', 5);
      line(c, path, '#fff7c0', 2.1, [7, 4]);
      ps.forEach(([x, y]) => circle(c, x, y, 4.5, '#ffdb85', '#0f2522', 2));
    }
    c.restore();
    return hit;
  }
  return draw;
}
