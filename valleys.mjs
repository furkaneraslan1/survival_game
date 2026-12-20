// The western river crosses the world diagonally. The eastern river
// shares a level reach between the second and third waterfalls.
export const valleys = [
  { code: 'WF01', x: -1350, z: -600, base: 0, bend: 1, water: 1, from: -2000, to: 2000 },
  { code: 'WF02', x: 1325, z: -450, base: 12, bend: -1, water: 0, from: -2000, to: 100 },
  { code: 'WF03', x: 1275, z: 675, base: 6, bend: 1, water: 2, from: 100, to: 1500 },
];
// Extra trees are concentrated near the falls.
export const groveStart = -175, groveEnd = 215;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Interpolate control points once. Height probes, river meshes and the two
// maps all read the same centreline with constant-time lookup.
export function course(points, wander = 1) {
  const from = points[0][0], to = points.at(-1)[0];
  const samples = new Float64Array(to - from + 1);
  let i = 0;
  for (let z = from; z <= to; z++) {
    if (z > points[i + 1][0]) i++;
    const [a, x] = points[i], [b, y] = points[i + 1];
    const [before, left] = points[i - 1] ?? points[i];
    const [after, right] = points[i + 2] ?? points[i + 1];
    const t = (z - a) / (b - a);
    const m = (y - left) / (b - before), n = (right - x) / (after - a);
    const bend = (b - a) * t * (1 - t) * ((1 - t) * m - t * n);
    const ripple = wander * (11 * Math.sin(z / 31) + 3.4 * Math.sin(z / 13));
    samples[z - from] = x + (y - x) * t * t * (3 - 2 * t) + bend
      + ripple * smooth(0, 68, Math.min(z - a, b - z));
  }
  return z => {
    const offset = Math.max(0, Math.min(to - from, z - from)), k = Math.floor(offset);
    return samples[k] + (samples[Math.min(k + 1, to - from)] - samples[k]) * (offset - k);
  };
}
const diagonal = course([[-2000,-1780],[-1820,-1720],[-1550,-1660],[-1050,-1510],[-600,-1350],
  [-380,-1090],[-120,-846],[210,-526],[455,-305],[640,-132],[840,230],
  [1060,535],[1250,896],[1510,1180],[1820,1690],[2000,1910]]);
const eastern = course([[-2000,450],[-1820,590],[-1430,820],[-1030,1120],[-780,1190],[-450,1325],
  [-140,1415],[100,1410],[380,1320],[675,1275],[930,1370],[1150,1580],[1400,1880],[1500,2010]]);
export function streamX(v, d) {
  const main = (v === valleys[0] ? diagonal : eastern)(v.z + d);
  if (Math.abs(d) >= 165) return main;
  const local = v.x + v.bend * smooth(12, 67, Math.abs(d)) * (16 * Math.sin(d / 28) + 5 * Math.sin(d / 11));
  const t = smooth(42, 165, Math.abs(d));
  return local + t * (main - local);
}
function bankExtent(v, z) {
  return v.code === 'WF02' ? 105 + 55 * (1 - smooth(-1100, -920, z)) :
    v.code === 'WF03' ? 105 : 70;
}
export function valleyAt(x, z) {
  for (const v of valleys) {
    if (z >= v.from && z <= v.to && Math.abs(x - streamX(v, z - v.z)) < bankExtent(v, z)) return v;
  }
  return null;
}
export function streamWidth(d) {
  const run = Math.abs(d);
  return 3.3 + .8 * Math.sin(d * .11) + .4 * Math.sin(d * .22)
    + 2.1 * (1 - smooth(3, 14, run)) + 3 * (1 - smooth(0, 16, Math.abs(d - 191)))
    + 5 * smooth(40, 170, run);
}
export function riverWidthAt(v, z) {
  const d = z - v.z;
  // Compensate for oblique stretches, so the channel stays wide across bends.
  const slope = (streamX(v, d + 2) - streamX(v, d - 2)) / 4;
  const edge = smooth(40, 100, Math.abs(d));
  const width = streamWidth(d) + (Math.hypot(1, slope) - 1) * 5 * edge;
  return v === valleys[0] ? width : 9 + (width - 9) * smooth(0, 55, Math.abs(z - 100));
}
export function streamDepth(v, x, z) {
  if (z < v.from || z > v.to) return 0;
  const distance = Math.abs(x - streamX(v, z - v.z));
  if (distance > 40) return 0;
  return .81 * (1 - smooth(.32, 1.32, distance / riverWidthAt(v, z)));
}
export function valleyGround(v, x, z, original) {
  const d = z - v.z;
  const edge = Math.abs(x - streamX(v, d));
  const blend = 1 - smooth(32, bankExtent(v, z), edge);
  const ramp = smooth(11, 24, Math.abs(x - v.x));
  const cliff = smooth(-5, -2.5, d);
  const path = smooth(-26, 24, d);
  const level = v.base + 6 * (1 - cliff + (cliff - path) * ramp);
  return original + (level - original) * blend;
}
export function rockBarrier(x, z, margin = 0) {
  const v = valleys.find(site => Math.abs(site.z - z) < 9 + margin && Math.abs(site.x - x) < 14 + margin);
  if (!v) return false;
  const d = z - v.z, across = Math.abs(x - v.x);
  if (across > 13.5 + margin) return false;
  return d >= -6 - margin && d <= (across < 2.25 - margin ? 2.4 : 6.5) + margin;
}
export function fallsClearing(v, x, z) {
  const d = z - v.z;
  // Keep an uphill walk around the east end of each cliff.
  const trail = Math.abs(x - v.x - 25) < 2.2 && Math.abs(d) < 32;
  return trail || (Math.abs(x - v.x) < 15 && d > -8 && d < 20) ||
    Math.abs(x - streamX(v, d)) < riverWidthAt(v, z) * 1.28 + 1;
}
