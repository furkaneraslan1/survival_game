import { floorAt, sheltered } from './story-route.mjs';

// Each near terrain tile owns its colliders. A small spatial grid also covers
// walls extending across a tile seam and the persistent, moving gate panels.
export function createCollision() {
  const grid = new Map();
  const cell = (v) => Math.floor(v / 16);
  const key = (x, z) => x * 1024 + z;
  function solid(x, z, width, depth, height = 4, angle = 0, door = null, round = false) {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      w = width / 2,
      d = depth / 2;
    const wall = { x, z, w, d, c, s, height, door, round };
    const rx = Math.abs(w * c) + Math.abs(d * s),
      rz = Math.abs(d * c) + Math.abs(w * s);
    const keys = [];
    for (let i = cell(x - rx); i <= cell(x + rx); i++)
      for (let j = cell(z - rz); j <= cell(z + rz); j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, new Set());
        grid.get(k).add(wall);
        keys.push(k);
      }
    return () => {
      for (const k of keys) {
        const walls = grid.get(k);
        if (!walls?.delete(wall)) continue;
        if (!walls.size) grid.delete(k);
      }
    };
  }
  function attach(group) {
    const release = [];
    group.userData.solid = (...args) => {
      const detach = solid(...args);
      release.push(detach);
      return detach;
    };
    group.userData.circle = (x, z, diameter, h) =>
      release.push(solid(x, z, diameter, diameter, h, 0, null, true));
    group.addEventListener('removed', () => {
      for (const remove of release) remove();
    });
  }
  function intersects(x, z, dx, dz, r, h, ignore) {
    for (let i = cell(Math.min(x, x + dx) - r); i <= cell(Math.max(x, x + dx) + r); i++) {
      for (let j = cell(Math.min(z, z + dz) - r); j <= cell(Math.max(z, z + dz) + r); j++) {
        const walls = grid.get(key(i, j));
        if (!walls) continue;
        for (const a of walls) {
          if ((ignore && a.door === ignore) || a.height < h || a.door?.enabled === false) continue;
          if (a.round) {
            const u = x - a.x,
              v = z - a.z,
              lenSq = dx * dx + dz * dz;
            const t = lenSq ? Math.max(0, Math.min(1, -(u * dx + v * dz) / lenSq)) : 0;
            if ((u + t * dx) ** 2 + (v + t * dz) ** 2 < (a.w + r) ** 2) return true;
            continue;
          }
          const u = (x - a.x) * a.c - (z - a.z) * a.s,
            v = (x - a.x) * a.s + (z - a.z) * a.c;
          const w = a.w + r,
            d = a.d + r;
          if (!dx && !dz) {
            if (Math.abs(u) < w && Math.abs(v) < d) return true;
            continue;
          }
          const du = dx * a.c - dz * a.s,
            dv = dx * a.s + dz * a.c;
          if ((!du && Math.abs(u) > w) || (!dv && Math.abs(v) > d)) continue;
          const enter = Math.max(
            0,
            du ? -u / du - w / Math.abs(du) : -Infinity,
            dv ? -v / dv - d / Math.abs(dv) : -Infinity
          );
          const leave = Math.min(
            1,
            du ? -u / du + w / Math.abs(du) : Infinity,
            dv ? -v / dv + d / Math.abs(dv) : Infinity
          );
          if (enter <= leave) return true;
        }
      }
    }
    return false;
  }
  const blocked = (x, z, r = 0.32, y = 0, ignore) => intersects(x, z, 0, 0, r, y, ignore);
  const visible = (a, b, h = 1.2, ignore) => !intersects(a.x, a.z, b.x - a.x, b.z - a.z, 0, h, ignore);
  function move(p, dx, dz, infected = false, surface = floorAt) {
    const r = infected ? 0.36 : 0.32;
    function attempt(x, z) {
      if (
        Math.max(Math.abs(x), Math.abs(z)) > 2999 ||
        blocked(x, z, r) ||
        (infected && sheltered({ x, z }, r))
      )
        return;
      const y = surface(x, z, p.y);
      if (y < 0.08 || Math.abs(p.y - y) > 0.24 + Math.hypot(x - p.x, z - p.z) * 0.85) return;
      p.x = x;
      p.z = z;
      p.y = y;
    }
    if (dx) attempt(p.x + dx, p.z);
    if (dz) attempt(p.x, p.z + dz);
  }
  return { solid, blocked, move, visible, attach };
}
