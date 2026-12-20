// Indoor pieces snap to the actual floor rather than the outdoor three-metre grid.
export function interiorSite(type, player, yaw, pitch, turn, height) {
  const reach = Math.min(3, Math.max(.75, 2.55 - pitch * 1.9));
  const edge = ((Math.round(-yaw / (Math.PI / 2)) + turn) % 4 + 4) % 4;
  const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][edge];
  const x = Math.round((player.x - Math.sin(yaw) * reach) * 4) / 4 || 0;
  const z = Math.round((player.z - Math.cos(yaw) * reach) * 4) / 4 || 0;
  const y = height(x, z, player.y);
  const [w, d] = type === 'storage' ? [1.3, .86] : type === 'camp' ? [.88, 1.86] : [3, .2];
  const rx = (dx ? d : w) / 2, rz = (dx ? w : d) / 2;
  return { type, x, y, z, base: y, dx, dz, rx, rz, rotation: -edge * Math.PI / 2,
    key: ['inside', x, z, Math.round(y * 10)].join(':') };
}

export function fitsRoom(site, height, contains, obstacles, people, tall) {
  const { x, y, z, rx, rz } = site;
  if (!Number.isFinite(y)) return false;
  for (const ax of [-rx, 0, rx]) for (const az of [-rz, 0, rz]) {
    if (!contains(x + ax, z + az, y) || !(Math.abs(height(x + ax, z + az, y) - y) <= .08)) return false;
  }
  if (people.some(p => Math.abs(p.y - y) < 1.7 && Math.abs(p.x - x) < rx + .38 &&
      Math.abs(p.z - z) < rz + .38)) return false;
  return !obstacles.some(({ min, max }) => max.y > y + .14 && min.y < y + tall &&
    min.x < x + rx + .02 && max.x > x - rx - .02 && min.z < z + rz + .02 && max.z > z - rz - .02);
}

export function campCovers(camp, point) {
  return Math.abs(camp.y - (point.y ?? 0)) < 1.9 &&
    (camp.x - point.x) ** 2 + (camp.z - point.z) ** 2 <= 7 ** 2;
}

export function restAtCamp(vitals, unsafe) {
  if (unsafe) return 'campDanger';
  if (vitals.stamina >= 100) return 'campFull';
  if (vitals.hunger < 5 || vitals.thirst < 5) return 'campHungry';
  vitals.hunger -= 5;
  vitals.thirst -= 5;
  vitals.stamina = 100;
  vitals.exhausted = false;
  return 'campRested';
}

export function salvageChest(chest) {
  if (!chest || chest.built || chest.salvaged || chest.contents.length) return 0;
  chest.salvaged = true;
  return 2;
}

// A full pair of boards absorbs six hits before the latch takes damage.
export function strikeDoor(door, now) {
  if (door.open || now < (door.nextHit ?? 0)) return 'wait';
  door.nextHit = now + 1.25;
  if (door.strength > 0) return --door.strength ? 'board' : 'break';
  door.hits = (door.hits ?? 0) + 1;
  return door.hits >= 3 ? 'open' : 'latch';
}

export function facingDoor(entry, attacker, target) {
  const { min, max } = entry.doorBounds;
  if (entry.open || Math.abs((entry.base ?? 0) - attacker.y) > .8) return false;
  const axis = max.x - min.x > max.z - min.z ? 'z' : 'x';
  const other = axis === 'x' ? 'z' : 'x';
  const plane = (max[axis] + min[axis]) / 2;
  const offset = attacker[axis] - plane;
  if (Math.abs(offset) > 1.2 || offset * (target[axis] - plane) >= 0) return false;
  const t = offset / (attacker[axis] - target[axis]);
  const contact = attacker[other] + t * (target[other] - attacker[other]);
  return contact >= min[other] && contact <= max[other] &&
    attacker[other] >= min[other] - .25 && attacker[other] <= max[other] + .25;
}

// A three-metre bay snaps parallel to the closest exterior face at the aim point.
export function annexAt(buildings, player, yaw, distance, turn) {
  const tx = player.x - Math.sin(yaw) * distance, tz = player.z - Math.cos(yaw) * distance;
  let best = 3.6, site;
  for (const b of buildings) {
    if (b.metro || (b.cellar && !b.hut) || b.built || !b.enterable ||
        Math.abs(b.x - tx) > b.width / 2 + 5 || Math.abs(b.z - tz) > b.depth / 2 + 5) continue;
    for (const [dx, dz] of [[0,1],[1,0],[0,-1],[-1,0]]) {
      const span = (dx ? b.depth : b.width) / 2 - 1.5;
      if (span < 0) continue;
      const offset = dx ? tz - b.z : tx - b.x;
      const slide = Math.max(-span, Math.min(span, Math.round(offset * 2) / 2));
      const x = b.x + (dx ? dx * (b.width / 2 + 1.63) : slide);
      const z = b.z + (dz ? dz * (b.depth / 2 + 1.63) : slide);
      const score = Math.hypot(x - tx, z - tz);
      if (score >= best || Math.hypot(x - player.x, z - player.z) > 4.8) continue;
      best = score;
      site = { x, z, dx, dz, rotation: Math.atan2(dx, dz) + turn * Math.PI / 2,
        key: 'annex:' + x + ':' + z, type: 'annex' };
    }
  }
  return site;
}
