import { valleys } from './valleys.mjs';
// Design codes belong to the landscape studies, separate from the legacy catalog.
export const waterStyles = [
  { code: 'WA01', color: 0x238e80, distortion: 1.6, size: 7 },
  { code: 'WA02', color: 0x2d698c, distortion: 3.4, size: 11 },
  { code: 'WA03', color: 0x65502c, distortion: .85, size: 5 },
];
export const forests = [
  { code: 'FR01', height: 14, radius: .21, spread: .43 },
  { code: 'FR02', height: 12, radius: .14, spread: .51 },
  { code: 'FR03', height: 10, radius: .25, spread: .93 },
];

export function waterStyle(level) {
  return waterStyles[level === 0 ? 2 : level === 1 ? 0 : 1];
}

export function forestZone(x, z) {
  // Keep the original mixed stand near Blackwood. Offset the outer treelines.
  if (Math.max(Math.abs(x), Math.abs(z)) < 480 + 45 * Math.sin(x * .019 + z * .014)) return -1;
  if (z < -52 + 70 * Math.sin(x / 105)) return x < 0 ? 0 : 1;
  return x > 40 * Math.sin(z / 120) ? 2 : 1;
}

const ramp = (value, lo, hi) => {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

// Compute weights at tile vertices. Adjacent tiles sample identical world coordinates.
export function soilBlend(x, z, grove = 0) {
  const east = ramp(x + 55 * Math.sin(z / 77), -160, 360);
  const south = ramp(z + 75 * Math.sin(x / 81), 340, 740);
  const woodland = Math.max(grove, south, 1 - ramp(Math.hypot((x / 144), (z - 237) / 105), .71, 1.12));
  return [(1 - east) * (1 - woodland), east * (1 - woodland), woodland];
}

export function roadCode({ urban, highway, width }) {
  if (urban) return null;
  if (highway) return 'RD01';
  return width <= 4.5 ? 'RD02' : 'RD03';
}

// x, z, heading, camera pitch. Use open ground, never a building or a submerged start.
export const visits = {
  ...Object.fromEntries(valleys.map(({ code, x, z }) => [code, [x + 6.5, z + 12, .5, .025]])),
  WA01: [155, 283, .3, .34],
  WA02: [250, 285, -.36, .37],
  WA03: [35, 195, 1.15, .39],
  FR01: [-730, -245, .72, .05],
  FR02: [715, -196, -.55, .04],
  FR03: [755, 220, .61, .05],
  SO01: [-507, -300, .35, .58],
  SO02: [603, -365, .1, .56],
  SO03: [370, 830, -.7, .55],
  RD01: [0, -670, 0, .18],
  RD02: [-48.22, 23, 0, .2],
  RD03: [-940, -1070, 0, .18],
};
