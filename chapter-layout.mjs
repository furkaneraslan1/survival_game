// The first district has its own metre grid. North is negative Z.
// The two hospital doors and the refuge gate change collision at runtime.
export const ward = { x: 0, z: 25 };
export const exit = { x: 0, z: 8 };
export const gate = { x: 0, z: -72 };
export const steward = { x: 1.8, z: -85 };
export const spawn = { x: 0, z: 32 };
export const refuge = { left: -21, right: 21, front: gate.z, back: -110 };
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function sheltered(p, margin = 0) {
  return (
    p.x >= refuge.left - margin &&
    p.x <= refuge.right + margin &&
    p.z <= refuge.front + margin &&
    p.z >= refuge.back - margin
  );
}

export const objectives = [
  [ward, 'Leave Ward 3', 'Open the ward door'],
  [exit, 'Get out of the hospital', 'Open the emergency exit'],
  [gate, 'Reach the waterworks', 'Call the gate guards'],
  [steward, 'Check in with Mara', 'Speak to Mara'],
];
export const infectedStarts = [
  [5, 15],
  [6, -9],
  [-5, -16],
];
export const pickups = [
  ['bandage', -1.65, 30, 0.87],
  ['water', 1.6, 18, 0.86],
  ['crowbar', -1.9, 12, 0.87],
  ['smallPack', 5, -90, 0.81],
  ['bandage', 17, 36.87, 1.04],
  ['water', -15, 4.52, 0.98],
  ['bandage', 15.1, 10.37, 1.02],
  ['apple', 25, -21.76, 0.93],
  ['medkit', 24, 3.56, 1.02],
];

export const documents = [
  {
    x: -16.8,
    z: 10.81,
    y: 1.04,
    title: 'Admissions log',
    text: '04:32. The last van left without the clinic parcel. Check the west records room for the dispatch slip.',
  },
  {
    x: -17,
    z: 35.94,
    y: 1.06,
    dispatch: true,
    title: 'Dispatch slip',
    text: 'Hold one sealed case for Mara, Gate 07. Laurel Pharmacy has it behind the front doors, on the prescription counter.',
  },
  {
    x: 18,
    z: -20.26,
    y: 1.04,
    title: 'Night porter’s ledger',
    text: 'Room 203 rang again. I pulled the switchboard plug last Tuesday. It was the same voice as the one on the ward radio.',
  },
];
export const parcel = { x: 24.14, z: 1, y: 1.01 };

export function roomAt({ x, z }) {
  if (z >= 8 && z <= 38 && Math.abs(x) <= 25) {
    if (x < -9) return z < 25 ? 'Reception' : 'Patient records';
    if (x > 9) return z < 25 ? 'CT imaging' : 'Recovery bay';
    return z < 25 ? 'Triage' : 'Ward 03';
  }
  if (x >= 12 && x <= 28) {
    if (Math.abs(z - 1) < 6.8) return 'Laurel Pharmacy';
    if (Math.abs(z + 16) < 6.8) return 'Northline Hotel';
  }
  return '';
}

export function newDistrict() {
  const walls = [];
  function solid(x, z, width, depth, height = 4) {
    const wall = { x, z, w: width / 2, d: depth / 2, height, enabled: true };
    walls.push(wall);
    return wall;
  }
  return { solid, walls };
}
