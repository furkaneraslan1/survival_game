// Keep tiles around the camera. When a tile changes resolution, draw its old
// geometry until the replacement finishes building.
export const chunkSize = 128;
export function tilesAround(x, z) {
  const tiles = [];
  const cx = Math.floor(x / chunkSize),
    cz = Math.floor(z / chunkSize);
  for (let i = cx - 8; i <= cx + 8; i++)
    for (let j = cz - 8; j <= cz + 8; j++) {
      const left = i * chunkSize,
        top = j * chunkSize;
      const distance = Math.hypot(left + 64 - x, top + 64 - z);
      if (distance > 985) continue;
      tiles.push({
        key: i + ',' + j,
        x: left,
        z: top,
        size: chunkSize,
        distance,
        detail: distance <= 190 ? 0 : distance <= 560 ? 1 : 2,
      });
    }
  return tiles.sort((a, b) => a.distance - b.distance);
}
export function streamTiles(build, release) {
  const active = new Map();
  let queue = [],
    ox = Infinity,
    oz = Infinity;
  function seek(x, z) {
    if ((x - ox) ** 2 + (z - oz) ** 2 < 24 ** 2) return;
    ox = x;
    oz = z;
    const wanted = tilesAround(x, z);
    const keep = new Set(wanted.map((t) => t.key));
    for (const [key, tile] of active)
      if (!keep.has(key)) {
        active.delete(key);
        release(tile.object);
      }
    queue = wanted.filter((t) => active.get(t.key)?.detail !== t.detail);
  }
  function pump(budgetMs) {
    const start = performance.now();
    while (queue.length) {
      const t = queue.shift(),
        old = active.get(t.key);
      const object = build(t, t.detail);
      active.set(t.key, { detail: t.detail, object });
      if (old) release(old.object);
      if (performance.now() - start >= budgetMs) break;
    }
  }
  function dispose() {
    for (const t of active.values()) release(t.object);
    active.clear();
    queue = [];
    ox = oz = Infinity;
  }
  return {
    seek,
    pump,
    dispose,
    get loaded() {
      return active.size;
    },
    get waiting() {
      return queue.length;
    },
  };
}
