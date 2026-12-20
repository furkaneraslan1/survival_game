// Independent streams keep changes to one district from rerolling other systems.
export const worldSeed = new URLSearchParams(globalThis.location?.search).get('seed')?.trim().slice(0, 48) || '827';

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
