import { landmarks, legs } from './atlas/geography.mjs';
import { proposal } from './atlas/proposal.mjs';
import * as plan from './chapter-layout.mjs';
import { meshHeight, roadDistance, approach } from './county-land.mjs';

export const { distance } = plan;
const [hospital, waterworks] = landmarks;
// Authors work in each building's metre grid. Gameplay always uses county metres.
export const campus = { x: hospital.x, z: hospital.z - 15.5 };
export const intake = { x: waterworks.x, z: waterworks.z + 91 };
export const fromCampus = ({ x, z }) => ({ x: campus.x - x, z: campus.z - z });
export const fromIntake = ({ x, z }) => ({ x: intake.x + x, z: intake.z + z });
export const toIntake = ({ x, z }) => ({ x: x - intake.x, z: z - intake.z });
export const roomAt = (p) => plan.roomAt(fromCampus(p));
export const spawn = fromCampus(plan.spawn);
export const gate = fromIntake(plan.gate);
export const steward = fromIntake(plan.steward);
export const parcel = { ...plan.parcel, ...fromCampus(plan.parcel) };
export const documents = plan.documents.map((d) => ({ ...d, ...fromCampus(d) }));
export const objectives = plan.objectives.map(([pos, ...labels], i) => [
  i < 2 ? fromCampus(pos) : fromIntake(pos),
  ...labels,
]);
export const pickups = plan.pickups.map(([type, x, z, y]) => ({
  type,
  y,
  ...(type === 'smallPack' ? fromIntake : fromCampus)({ x, z }),
}));
// The hospital motor pool has emergency tools. Both walking routes stay clear.
pickups.push(
  { x: campus.x + 2.2, z: campus.z + 12.5, type: 'salvage', y: 0.04 },
  { x: campus.x - 1.9, z: campus.z + 7, type: 'axe', y: 0.04 }
);
export function refugeAt(p, margin = 0) {
  if (plan.sheltered(toIntake(p), margin)) return waterworks;
  return landmarks.find((l, i) => i > 1 && distance(l, p) < 48 + margin);
}
export const sheltered = (p, margin = 0) => !!refugeAt(p, margin);
export function floorAt(x, z) {
  const h = meshHeight(x, z);
  if (Math.abs(x - campus.x) < 29 && z >= campus.z - 39 && z < campus.z + 24) return h + 0.082;
  if (plan.sheltered(toIntake({ x, z }))) return h + 0.102;
  return h + (roadDistance(x, z) < 0 ? 0.034 : 0);
}

const point = ([x, z]) => ({ x, z });
export const routes = [legs[0], proposal.features.find((f) => f.id === 'r1').points].map((line) =>
  [...line.slice(0, -1), ...approach].map(point)
);
export const routeNames = ['Laurel Avenue', 'Hospital bypass'];
// Project onto both paths, then look far enough ahead to guide around the next bend.
// No mandatory checkpoints. Cross-country shortcuts rejoin the closest route.
export function directions(p) {
  let best = Infinity,
    routeIndex = 0,
    goal = gate,
    remaining = 0;
  for (const [index, line] of routes.entries()) {
    let rest = 0;
    for (let i = line.length - 1; i > 0; i--) {
      const a = line[i - 1],
        b = line[i],
        dx = b.x - a.x,
        dz = b.z - a.z,
        len = distance(a, b);
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (len * len)));
      const gap = Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
      if (gap < best) {
        best = gap;
        routeIndex = index;
        goal =
          t === 0 && i === 1 && gap > 6 ? a : distance(p, b) < 7 && i + 1 < line.length ? line[i + 1] : b;
        remaining = rest + len * (1 - t) + gap;
      }
      rest += len;
    }
  }
  if (distance(p, gate) < 11 || best > 95)
    return { goal: gate, remaining: distance(p, gate), name: 'Waterworks' };
  return { goal, remaining, name: routeNames[routeIndex] };
}
export const encounters = [];
export const infectedStarts = plan.infectedStarts.map(([x, z]) => fromCampus({ x, z }));
for (const [r, line] of routes.entries()) {
  for (let i = r ? 3 : 1; i < line.length - 3; i++) {
    const a = line[i],
      b = line[i + 1],
      len = distance(a, b);
    const dx = (b.x - a.x) / len,
      dz = (b.z - a.z) / len;
    const at = (along, side) => ({ x: a.x + dx * along - dz * side, z: a.z + dz * along + dx * side });
    const side = r ? 2.45 : 3.1;
    const stop = at(13, side);
    encounters.push({ ...stop, angle: Math.atan2(dx, dz), trail: !!r, index: i });
    pickups.push({ ...stop, y: 1.04, type: ['water', 'apple', 'bandage'][(i - 1) % 3] });
    infectedStarts.push(at(33, -1), at(len * 0.7, 1.1));
    if (!r) infectedStarts.push(at(44, 2.1));
  }
}
for (const [x, z] of [
  [-8, 11],
  [4, 14],
])
  infectedStarts.push({ x: gate.x + x, z: gate.z + z });

// Extra equipment beside aid caches on both routes.
const equipment = [
  'knife',
  'salvage',
  'milk',
  'KN01',
  'bat',
  'soda',
  'AX01',
  'bread',
  'KN13',
  'chocolate',
  'AX03',
  'largePack',
  'AX05',
];
for (const [i, stop] of encounters.entries()) {
  pickups.push({
    x: stop.x + Math.cos(stop.angle) * 1.25,
    z: stop.z - Math.sin(stop.angle) * 1.25,
    type: equipment[i % equipment.length],
    y: 0.04,
  });
}

// Later roads remain explorable after check-in. Keep only the positions here,
// so a long road never requires a county's worth of animated skeletons.
for (const line of legs.slice(1)) {
  for (let i = 1; i < line.length - 1; i++) {
    const [x, z] = line[i];
    if (landmarks.some((l) => distance(l, { x, z }) < 90)) continue;
    infectedStarts.push({ x, z });
    if (i % 3 === 0) infectedStarts.push({ x: x + 2, z: z - 1 });
    if (i % 4 === 0) pickups.push({ x: x - 1, z: z + 1, y: 0.04, type: i % 8 ? 'water' : 'food' });
  }
}
