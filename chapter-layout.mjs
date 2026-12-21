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
  [-4, -26],
  [3, -33],
  [8, -39],
  [-18, -44],
  [-6, -52],
  [4, -60],
];
export const pickups = [
  ['bandage', -1.65, 30, 0.87],
  ['water', 1.6, 18, 0.86],
  ['crowbar', -1.9, 12, 0.87],
  ['medkit', -16, -24, 0.81],
  ['apple', -16.7, -24, 0.81],
  ['smallPack', 5, -90, 0.81],
];

export function newDistrict() {
  const walls = [];
  function solid(x, z, width, depth, height = 4) {
    const wall = { x, z, w: width / 2, d: depth / 2, height, enabled: true };
    walls.push(wall);
    return wall;
  }
  function blocked(x, z, r = 0.32, y = 0) {
    return walls.some(
      (w) => w.enabled && w.height > y && Math.abs(x - w.x) < w.w + r && Math.abs(z - w.z) < w.d + r
    );
  }
  function move(p, dx, dz, infected = false) {
    const radius = infected ? 0.36 : 0.32;
    const valid = (x, z) => !blocked(x, z, radius) && (!infected || !sheltered({ x, z }, radius));
    if (valid(p.x + dx, p.z)) p.x += dx;
    if (valid(p.x, p.z + dz)) p.z += dz;
  }
  // Segment against the footprint of every wall. Cover blocks bites, blows and shots.
  function visible(a, b, height = 1.2) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    for (const w of walls) {
      if (!w.enabled || w.height < height) continue;
      const x = w.x - a.x,
        z = w.z - a.z;
      if ((!dx && Math.abs(x) > w.w) || (!dz && Math.abs(z) > w.d)) continue;
      const nearX = dx ? x / dx - w.w / Math.abs(dx) : -Infinity;
      const farX = dx ? x / dx + w.w / Math.abs(dx) : Infinity;
      const nearZ = dz ? z / dz - w.d / Math.abs(dz) : -Infinity;
      const farZ = dz ? z / dz + w.d / Math.abs(dz) : Infinity;
      if (Math.max(nearX, nearZ, 0) <= Math.min(farX, farZ, 1)) return false;
    }
    return true;
  }
  return { solid, blocked, move, visible, walls };
}
