import { landmarks } from './atlas/geography.mjs';
import {
  distance,
  floorAt,
  fromCampus,
  gate,
  roomAt,
  sheltered,
  spawn,
  steward,
  routes,
} from './story-route.mjs';
import { items } from './item-catalog.js';
import { freshVitals } from './survival.js';
import { t } from './language.js';

const limit = 2999;
const inside = (x, z) =>
  Number.isFinite(x) && Number.isFinite(z) && Math.max(Math.abs(x), Math.abs(z)) <= limit;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export const checkpoints = [
  ['Ward 03', spawn, Math.PI, 0],
  ['Triage', fromCampus({ x: 0, z: 21 }), Math.PI, 1],
  ['Hospital exit', fromCampus({ x: 0, z: 2 }), Math.PI, 2],
  ['Laurel Pharmacy', fromCampus({ x: 21, z: 1 }), Math.PI / 2, 2],
  ['West trail', routes[1][2], 0, 2],
  ['Laurel Avenue', routes[0][2], 0, 2],
  ['Gate 07', { x: gate.x, z: gate.z + 3.1 }, 0, 2],
  ['Meet Mara', { x: steward.x, z: steward.z + 1.6 }, 0, 3],
];
export const places = landmarks.slice(1).map((l) => [l.name, l]);

export function devActions(game, flags) {
  const { p, world, player, keys, camera, fleet, spawns, infected, bag, camp, vitals } = game;
  let previous;
  const fail = (message) => {
    throw new Error(message);
  };
  function onFoot() {
    if (fleet.active) fail('Exit the vehicle first.');
  }
  function load(point) {
    world.stream.seek(point.x, point.z);
    // Tiles are nearest first. Load collision around the landing point before probing.
    for (let i = 0; i < 12 && world.stream.waiting; i++) world.stream.pump(0);
  }
  function ground(x, z, r = 0.42) {
    if (!inside(x, z) || world.blocked(x, z, r)) return;
    const y = floorAt(x, z);
    if (!Number.isFinite(y) || y < 0.08) return;
    return { x, y: camp.height(x, z, y), z };
  }
  function clearPoint(point) {
    for (let radius = 0; radius <= 8; radius += 0.5) {
      const samples = Math.max(1, Math.ceil(radius * 10));
      for (let i = 0; i < samples; i++) {
        const angle = (i * 2 * Math.PI) / samples;
        const q = ground(point.x + radius * Math.cos(angle), point.z + radius * Math.sin(angle));
        if (
          q &&
          !infected.some((e) => e.hp && distance(e.actor.position, q) < 1.1) &&
          !spawns.some((s) => !s.active && s.hp && distance(s, q) < 1.1)
        )
          return q;
      }
    }
  }
  function position() {
    return { x: p.x, z: p.z, yaw: game.read().yaw };
  }
  function go(point, yaw = game.read().yaw, stage, remember = true) {
    onFoot();
    if (!inside(point.x, point.z)) fail('Enter coordinates between −2999 and 2999.');
    load(point);
    const landing = clearPoint(point);
    if (!landing) {
      load(p);
      fail('No dry, clear landing within 8 m. Pick another point.');
    }
    if (remember && !flags.flight) previous = position();
    flags.flight = false;
    game.skipWake();
    game.place(landing, yaw, stage);
    return 'Moved to X ' + landing.x.toFixed(1) + '  Z ' + landing.z.toFixed(1);
  }
  function back() {
    if (!previous) fail('No previous position yet.');
    return go(previous, previous.yaw);
  }
  function flight() {
    onFoot();
    if (flags.flight) return go(p, game.read().yaw, undefined, false);
    previous = position();
    game.skipWake();
    flags.flight = true;
    p.y += 2;
    return 'Fly with WASD, Space up, C down, Shift boost. F2 to land.';
  }
  function fly(dt, yaw, pitch) {
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
    const forward = axis('KeyW', 'KeyS'),
      side = axis('KeyD', 'KeyA');
    const ds = dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 95 : 18);
    p.x = clamp(p.x + ds * (side * Math.cos(yaw) - forward * Math.sin(yaw)), -limit, limit);
    p.z = clamp(p.z + ds * (-side * Math.sin(yaw) - forward * Math.cos(yaw)), -limit, limit);
    p.y = clamp(p.y + ds * axis('Space', 'KeyC'), floorAt(p.x, p.z) + 0.1, 600);
    camera.position.copy(p).y += 1.55;
    camera.rotation.set(-pitch, yaw, 0, 'YXZ');
    player.visible = false;
  }
  function give(type) {
    const item = items[type];
    if (item.capacity) {
      const current = items[game.read().backpack]?.capacity ?? 0;
      if (current >= item.capacity) return false;
      game.equipPack(type);
    } else if (item.wood) camp.gather(item.wood);
    else {
      if (!bag.add(type)) return false;
      if (['melee', 'axeType'].includes(item.type)) game.equipWeapon(type);
    }
    return true;
  }
  function stock(types) {
    let n = 0;
    for (const id of types) if (give(id)) n++;
    game.inventory.refreshShortcuts();
    if (!n) return 'No room or already wearing an equal or larger pack.';
    return types.length === 1 ? 'Added ' + t(types[0]) : 'Added ' + n + ' of ' + types.length + ' items.';
  }
  function restore() {
    Object.assign(vitals, freshVitals());
    game.health(100);
    return 'Health, food, water and stamina restored.';
  }
  function nearVehicle(v) {
    const { x, z } = v.root.position;
    const space = v.car ? 1.8 : 1.25;
    return go({ x: x + space * Math.cos(v.yaw), z: z - space * Math.sin(v.yaw) }, v.yaw + Math.PI / 2);
  }
  function summon(v) {
    onFoot();
    if (flags.flight || roomAt(p) || sheltered(p)) fail('Stand outside buildings and refuges first.');
    const yaw = game.read().yaw;
    for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const angle = yaw + turn,
        dx = -Math.sin(angle),
        dz = -Math.cos(angle);
      const q = ground(p.x + dx * 4.5, p.z + dz * 4.5, v.car ? 2.55 : 1.4);
      if (!q || roomAt(q) || sheltered(q, 3) || !world.visible(p, q) || Math.abs(q.y - p.y) > 1.2) continue;
      if (infected.some((e) => e.hp && distance(q, e.actor.position) < 3)) continue;
      if (
        [1, -1].some((sign) => {
          const pt = ground(q.x + dx * sign * 1.6, q.z + dz * sign * 1.6);
          return !pt || Math.abs(pt.y - q.y) > 0.75;
        })
      )
        continue;
      const stops = fleet.save();
      Object.assign(stops[fleet.vehicles.indexOf(v)], q, { yaw: angle });
      fleet.restore(stops);
      return v.root.name + ' parked nearby.';
    }
    fail('Find a wider stretch of level ground.');
  }
  const kinds = new Map(spawns.map((home) => [home.kind, home.model]));
  function spawnGroup(kind, count) {
    if (flags.flight || sheltered(p)) fail('Land outside the safe zone first.');
    const model = kinds.get(kind);
    game.populate(true);
    // Recycle defeated test actors instead of growing the persistent population.
    let n = 0;
    const yaw = game.read().yaw;
    for (let i = 0; i < 40 && n < count; i++) {
      const angle = yaw + (i % 2 ? 1 : -1) * Math.ceil((i % 9) / 2) * 0.21;
      const r = 6 + Math.floor(i / 9) * 2;
      const q = ground(p.x - Math.sin(angle) * r, p.z - Math.cos(angle) * r, 0.48);
      if (!q || sheltered(q, 1) || !world.visible(p, q) || spawns.some((s) => s.hp && distance(s, q) < 1))
        continue;
      let home = spawns.find((s) => s.test && !s.active && !s.hp);
      if (!home) {
        if (spawns.filter((s) => s.test).length >= 40) break;
        home = { test: true, i: spawns.length };
        spawns.push(home);
      }
      Object.assign(home, { x: q.x, z: q.z, model, kind, hp: kind === 'brute' ? 4 : 2 });
      n++;
    }
    if (!n) fail('No room for more infected. Clear the area or move outside.');
    game.populate(true);
    return 'Spawned ' + n + ' infected ahead.';
  }
  function clearEnemies() {
    let n = 0;
    for (const e of infected)
      if (e.hp && distance(p, e.actor.position) <= 50) {
        game.kill(e);
        n++;
      }
    return 'Cleared ' + n + ' infected within 50 m.';
  }
  return {
    go,
    back,
    flight,
    fly,
    stock,
    restore,
    nearVehicle,
    summon,
    kinds,
    spawnGroup,
    clearEnemies,
    get canReturn() {
      return !!previous;
    },
  };
}
