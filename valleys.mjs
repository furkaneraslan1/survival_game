// Open ground outside the perimeter roads. Streams run along +Z, from a
// spring above each six-metre bluff into a tapered lower channel.
export const valleys = [
  { code: 'WF01', x: -1350, z: -600, base: 6, bend: 1, water: 1 },
  { code: 'WF02', x: 1325, z: -450, base: 4, bend: -1, water: 0 },
  { code: 'WF03', x: 1275, z: 675, base: 8, bend: 1, water: 2 },
];
export const spring = -175, mouth = 215;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function valleyAt(x, z) {
  if (Math.abs(x) < 1150) return null;
  for (const v of valleys) {
    if (Math.abs(x - v.x) < 115 && z - v.z > spring - 65 && z - v.z < mouth + 65) return v;
  }
  return null;
}
export function streamX(v, d) {
  return v.x + v.bend * smooth(12, 67, Math.abs(d)) * (16 * Math.sin(d / 28) + 5 * Math.sin(d / 11));
}
export function streamWidth(d) {
  const run = Math.abs(d);
  return 3.3 + .8 * Math.sin(d * .11) + .4 * Math.sin(d * .22)
    + 2.1 * (1 - smooth(3, 14, run)) + 3 * (1 - smooth(0, 16, Math.abs(d - 191)));
}
export function streamDepth(v, x, z) {
  const d = z - v.z;
  if (d < spring || d > mouth) return 0;
  const taper = smooth(0, 12, Math.min(d - spring, mouth - d));
  return .81 * taper * (1 - smooth(.32, 1.32, Math.abs(x - streamX(v, d)) / streamWidth(d)));
}
export function valleyGround(v, x, z, original) {
  const d = z - v.z;
  const edge = Math.abs(x - streamX(v, d));
  const blend = (1 - smooth(16, 85, edge)) * smooth(-60, 0, Math.min(d - spring, mouth - d));
  const ramp = smooth(11, 24, Math.abs(x - v.x));
  const cliff = smooth(-5, -2.5, d);
  const path = smooth(-26, 24, d);
  const level = v.base + 6 * (1 - cliff + (cliff - path) * ramp);
  return original + (level - original) * blend;
}
export function rockBarrier(x, z, margin = 0) {
  const v = valleyAt(x, z);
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
    Math.abs(x - streamX(v, d)) < streamWidth(d) * 1.28 + 1;
}
