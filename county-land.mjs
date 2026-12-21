// The survey consumes the checked-in proposal in east X / south Z metres.
// It is independent of the persistent sandbox generator and account saves.
import { proposal } from './atlas/proposal.mjs';
import { landmarks } from './atlas/geography.mjs';

export const waterLevel = 0;
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi));
const smooth = (t) => t * t * (3 - 2 * t);
const fade = (lo, hi, x) => smooth(clamp((x - lo) / (hi - lo)));
const lerp = (a, b, t) => a + (b - a) * t;
let seed = 1827;
const values = Float32Array.from(
  { length: 65536 },
  () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1
);
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    k = i + j * 256;
  const u = smooth(x - i),
    v = smooth(z - j);
  return lerp(
    lerp(values[k & 65535], values[(k + 1) & 65535], u),
    lerp(values[(k + 256) & 65535], values[(k + 257) & 65535], u),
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
const widthByKind = { journey: 8, road: 6, trail: 2.6, river: 36 };
const roads = new Map(),
  water = new Map(),
  areas = new Map();
const key = (x, z) => Math.floor(x / 128) * 1024 + Math.floor(z / 128);
function index(map, value, x0, z0, x1, z1) {
  for (let x = Math.floor(x0 / 128); x <= Math.floor(x1 / 128); x++)
    for (let z = Math.floor(z0 / 128); z <= Math.floor(z1 / 128); z++) {
      const k = x * 1024 + z;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(value);
    }
}
export const roadSegments = [];
const empty = [];
// The atlas pins mark settlement centres. Bring the approach around the
// perimeter to the civilian gate before joining the western road.
const works = landmarks[1];
export const approach = [
  [works.x - 35, works.z + 24],
  [works.x, works.z + 27],
  [works.x, works.z + 19],
];
export function roadPath({ id, points }) {
  if (id === 'leg-1') return [...points.slice(0, -1), ...approach];
  if (id === 'r1') return [...points.slice(0, -1), approach[0]];
  if (id === 'leg-2') return [approach[0], ...points.slice(1)];
  return points;
}
for (const feature of proposal.features) {
  const { form, kind, id } = feature;
  const points = roadPath(feature);
  if (form === 'area') {
    const xs = points.map((p) => p[0]),
      zs = points.map((p) => p[1]);
    index(areas, { kind, points }, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  if (!widthByKind[kind] && kind !== 'lake') continue;
  for (let i = 0; i < points.length - (kind === 'lake' ? 0 : 1); i++) {
    const [ax, az] = points[i],
      [bx, bz] = points[(i + 1) % points.length];
    const dx = bx - ax,
      dz = bz - az,
      inv = 1 / (dx * dx + dz * dz);
    if (!Number.isFinite(inv)) continue;
    const seg = { ax, az, bx, bz, dx, dz, inv, kind, id, width: widthByKind[kind] || 0 };
    const wet = kind === 'river' || kind === 'lake';
    if (!wet) roadSegments.push(seg);
    const pad = wet ? 152 : 105;
    index(
      wet ? water : roads,
      seg,
      Math.min(ax, bx) - pad,
      Math.min(az, bz) - pad,
      Math.max(ax, bx) + pad,
      Math.max(az, bz) + pad
    );
  }
}
function contains(ps, x, z) {
  let inside = false;
  for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) {
    const a = ps[i],
      b = ps[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
export function biomeAt(x, z) {
  for (const area of areas.get(key(x, z)) || empty) if (contains(area.points, x, z)) return area.kind;
  return 'plain';
}
function distanceToSegment(x, z, s) {
  const dx = x - s.ax,
    dz = z - s.az,
    t = clamp((dx * s.dx + dz * s.dz) * s.inv);
  const u = dx - s.dx * t,
    v = dz - s.dz * t;
  return Math.sqrt(u * u + v * v) - s.width * 0.5;
}
// Beyond 96 m the exact distance has no effect on grading or vegetation.
export function roadDistance(x, z) {
  let d = 96;
  for (const s of roads.get(key(x, z)) || empty) d = Math.min(d, distanceToSegment(x, z, s));
  return d;
}
function shore(x, z) {
  let d = Math.min(128, coast(z) - x);
  for (const seg of water.get(key(x, z)) || empty) d = Math.min(d, distanceToSegment(x, z, seg));
  if (biomeAt(x, z) === 'lake') d = -Math.abs(d);
  if (d < 80)
    d +=
      (noise(x / 48, z / 48) * 7 + noise(x / 17, z / 17) * 2.8 + noise(x / 7, z / 7) * 1.25) *
      (1 - fade(40, 80, d));
  return d;
}
function elevation(x, z, road) {
  const n = noise(x / 720, z / 720),
    u = x + 95 * noise(x / 360, z / 290),
    v = z + 91 * noise(x / 330 + 42, z / 410);
  const north = fade(1100, 2800, -z + 260 * n),
    west = fade(1820, 3220, -x + 250 * n);
  const south = fade(1810, 3200, z) * fade(810, -165, x);
  const peaks = Math.max(north, west * 0.77, south * 0.59);
  const rock = 1 - Math.abs(noise((u + 0.32 * v) / 383 + 18, (v - 0.33 * u) / 383));
  const hill = 1 - Math.abs(noise(u / 156 + 67, v / 175));
  const rough = fade(1, 38, road);
  const erosion = fade(2, 94, road);
  const ridge = peaks * (44 + erosion * (162 * rock * rock + 48 * hill * hill + 14 * noise(u / 50, v / 55)));
  const base =
    19 +
    n * 11 +
    noise(x / 318, z / 320) * 7 +
    ridge +
    rough *
      (noise(x / 103, z / 100) * 6 +
        noise(x / 39, z / 40) * 1.95 +
        noise(x / 12, z / 12) * 0.48 +
        noise(x / 4, z / 4) * 0.11);
  const d = shore(x, z);
  const beach = lerp(-5, Math.min(base, 5), fade(-32, 32, d));
  const bank = lerp(beach, base, fade(22, 126, d));
  // Low causeways keep the traced route navigable where it crosses water.
  return lerp(Math.max(1.65, bank), bank, fade(2, 10, road));
}
const pads = landmarks.map(({ x, z }) => ({ x, z, y: elevation(x, z, -4) }));
export function heightAt(x, z, road = roadDistance(x, z)) {
  for (const pad of pads) {
    const d2 = (x - pad.x) ** 2 + (z - pad.z) ** 2;
    if (d2 < 65 * 65) return pad.y;
    if (d2 < 158 * 158) return lerp(pad.y, elevation(x, z, road), fade(65, 158, Math.sqrt(d2)));
  }
  return elevation(x, z, road);
}
// Match the actual triangle used by the near and far ground grids.
export function meshHeight(x, z, step = 2) {
  const a = Math.floor(x / step) * step,
    b = Math.floor(z / step) * step;
  const u = (x - a) / step,
    v = (z - b) / step;
  const tr = heightAt(a + step, b),
    bl = heightAt(a, b + step);
  return u + v <= 1
    ? heightAt(a, b) * (1 - u - v) + tr * u + bl * v
    : heightAt(a + step, b + step) * (u + v - 1) + tr * (1 - v) + bl * (1 - u);
}
