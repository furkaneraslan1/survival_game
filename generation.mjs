import { account, guestSeed } from './profile.mjs';
// Independent streams keep changes to one district from rerolling other systems.
export const worldSeed = account?.seed || guestSeed || new URLSearchParams(globalThis.location?.search).get('seed')?.trim().slice(0, 48) || '827';

export function randomFor(label, seed = worldSeed) {
  let n = 2166136261;
  for (const c of String(seed) + ':' + label) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = (n >>> 0) % 2147483646 + 1;
  return () => (n = n * 16807 % 2147483647) / 2147483647;
}

export function shuffled(values, label, seed) {
  const result = values.slice(), random = randomFor(label, seed);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Move complete plans, including doors and staircases, between compatible lots.
export function cityPlan(rows, seed) {
  const lots = rows.flat().filter(n => Number.isInteger(n) && n >= 0);
  const plans = shuffled(lots, 'frontages', seed);
  return rows.map(row => row.map(n => Number.isInteger(n) && n >= 0 ? plans.pop() : n));
}

export function villagePlan(id, seed) {
  const models = shuffled(['F1', 'F2', 'F3', 'F4', 'F5'], 'homes:' + id, seed);
  return [...models, models[1]];
}

export function forestPlans(seed) {
  const sites = [];
  // Dry bands between the cross-country roads, outside the protected valleys.
  for (const side of [-1, 1]) for (const band of [-665, -265, 45, 680]) {
    const random = randomFor('lodge:' + side + ':' + band, seed);
    const x = side * Math.round(302 + random() * 82);
    const z = Math.round(band + random() * 58 - 29);
    sites.push({
      x, z, half: 4 + Math.floor(random() * 5) / 2, rear: -2 - Math.floor(random() * 4),
      gap: (random() < .5 ? -1 : 1) * Math.floor(random() * 3),
      style: Math.floor(random() * 3), supplies: ['water', 'bread', 'bandage', 'axe'][Math.floor(random() * 4)],
      generated: true, cellar: false,
    });
  }
  return sites;
}

export function terrainProfile(seed) {
  const noise = randomFor('ridges', seed);
  const a = noise() * 6.28, b = noise() * 6.28, c = noise() * 6.28;
  return (x, z) => 9 + 6 * Math.sin(x / 46 + z / 81 + a) +
    4 * Math.cos(z / 46 + b) + 1.4 * Math.sin(x / 19 - z / 23 + c);
}

export function approachBend(id, seed) {
  const random = randomFor('road:' + id, seed);
  const amplitude = (random() < .5 ? -1 : 1) * (5 + 7 * random());
  return t => t <= 0 || t >= 1 ? 0 : amplitude * Math.sin(2 * Math.PI * t);
}

export function districtPlan(seed = worldSeed) {
  const random = randomFor('north-city', seed);
  const pick = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
  const columns = pick(5, 6) * 2, rows = 6, block = 32;
  const city = { id: 'harbor', x: 5 * pick(-8, 8), z: -270 + 5 * pick(-2, 2),
    block, halfWidth: columns * 16, halfDepth: rows * 16 };
  const middle = columns / 2;
  const grid = Array.from({length: rows}, () => Array(columns).fill(null));
  function reserve(code, col, row) {
    if (grid[row][col] !== null) throw Error('Overlapping district lots');
    grid[row][col] = code;
    return { x: city.x + (col + .5 - middle) * block, z: city.z + (row - 2.5) * block, code };
  }
  const central = pick(middle - 1, middle + 1);
  const stations = [reserve('M1', pick(1, middle - 2), 1),
    reserve('M2', pick(middle + 2, columns - 1), 4), reserve('M3', central, 3)];
  const hospital = reserve('HC01', central - 1, 3);
  const police = reserve('PD13', pick(middle + 1, columns - 2), pick(0, 2));
  const pilot = reserve('ST7', pick(1, middle - 1), 5);
  const demo = reserve('demo', pick(middle, columns - 2), 5);
  const plans = [0,3,4,5,6,7,8,9,11,12,13,14,15,22,23,27,47,51,52,56,59];
  const lots = ['ST5','ST6','ST5','ST6','ST5','ST6', ...plans];
  while (lots.length < columns * rows - 7) lots.push(plans[pick(0, plans.length - 1)]);
  const pool = shuffled(lots, 'land-use', seed);
  const blocks = grid.map(row => row.map(slot => slot ?? pool.pop()));
  return { city, stations, hospital, police, pilot, demo, blocks };
}

export const districtLayout = districtPlan();

export function riverPlan(seed) {
  const random = randomFor('watercourses', seed);
  const bend = scale => Math.round((random() * 2 - 1) * scale);
  const west = -1350 + bend(24), east = 1325 + bend(26), south = 1275 + bend(26);
  // Keep confluences shared by both adjoining reaches, and leave room for the village roads.
  return {
    west: [[-2000,-1780],[-1820,-1720 + bend(31)],[-1550,-1660 + bend(44)],[-1050,-1510 + bend(53)],[-600,west],
      [-380,-1090 + bend(37)],[-120,-846 + bend(35)],[210,-526 + bend(33)],[455,-305 + bend(25)],
      [640,-132 + bend(32)],[840,230],[1060,535 + bend(39)],[1250,896 + bend(45)],
      [1510,1180 + bend(41)],[1820,1690 + bend(26)],[2000,1910]],
    east: [[-2000,450],[-1820,590 + bend(35)],[-1430,820 + bend(36)],[-1030,1120 + bend(30)],
      [-780,1190 + bend(27)],[-450,east],[-140,1415 + bend(55)],[100,1410],[380,1320 + bend(60)],
      [675,south],[930,1370 + bend(48)],[1150,1580 + bend(40)],[1400,1880 + bend(28)],[1500,2010]],
    cliffs: [west, east, south],
    links: [bend(24), bend(32), bend(26), bend(8), bend(7), bend(12)],
    phase: random() * Math.PI * 2, winding: .65 + random() * .7,
  };
}
export const waterwaysPlan = riverPlan();

// Local roof coordinates in metres, measured from the centre of the main span.
export function rooftop(lot, width, depth, seed) {
  const random = randomFor('rooftop:' + lot, seed);
  const parts = [];
  const metal = 0x41494a, zinc = 0x89918b;
  const part = (x, y, z, w, h, d, color) => parts.push({ x, y, z, w, h, d, color });
  const side = random() < .5 ? -1 : 1;
  const x = side * (width / 2 - 2), z = 1.9 - depth / 2;
  if (random() < .48) {
    const paint = random() < .5 ? 0x824735 : 0x47605e;
    for (const dx of [-.78, .78]) for (const dz of [-.68, .68])
      part(x + dx, .51, z + dz, .13, 1.22, .13, metal);
    part(x, 1.15, z, 2.15, .16, 1.84, metal);
    part(x, 2, z, 1.94, 1.55, 1.66, paint);
    for (const y of [1.48, 2.45, 2.8]) part(x, y, z, 2, .09, 1.72, zinc);
    part(x + .54, 2.93, z, .48, .22, .48, metal);
  } else {
    const h = .8 + random() * .8;
    part(x, h / 2 - .1, z, .74, h + .2, .68, 0x785343);
    part(x, h, z, .91, .13, .85, zinc);
    for (const dx of [-.19, .19]) part(x + dx, h + .18, z, .23, .35, .28, metal);
  }
  return parts;
}

// Offsets in 5 m steps keep the cellar cutouts aligned to the terrain grid.
// The four perimeter villages stay on their connecting north/south roads.
const townRanges = {
  ridge: [-25, 5, 14], haven: [-8, 26, 15], grove: [-24, 4, 13], quarry: [-7, 24, 13],
  cedar: [0, 0, 14], eastwatch: [0, 0, 17], willow: [0, 0, 17], redhill: [0, 0, 12],
  firbank: [0, 32, 15], saltmarsh: [-28, 30, 23], foxden: [-32, 35, 24], sunvale: [-35, 14, 18],
};

export function settlement(town, seed) {
  const range = townRanges[town.id];
  if (!range) return town;
  const random = randomFor('village-position:' + town.id, seed);
  const pick = (a,b) => 5 * (a + Math.floor(random() * (b - a + 1)));
  return { ...town, x: town.x + pick(range[0], range[1]), z: town.z + pick(-range[2], range[2]) };
}
