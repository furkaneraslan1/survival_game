import { createCar, driveCar } from './car.js';
import { createCarAudio } from './car-audio.js';
import { marshstalker, driveQuad, parkVehicle } from './vehicles.js';
import { campus, distance, floorAt, roomAt, sheltered, routes } from './story-route.mjs';
import { playCharacterClip } from './character-models.js';
import { t } from './language.js';

export function storyVehicles(scene, world, player, infected, kill, notice, supplies) {
  const p = player.position;
  const audio = createCarAudio();
  const [a, b] = routes[0];
  const car = createCar(scene, {
    x: campus.x + 4.5,
    z: campus.z + 14.5,
    yaw: Math.atan2(a.x - b.x, a.z - b.z),
  });
  const quad = marshstalker(scene, { x: campus.x - 3.3, z: campus.z + 9, yaw: Math.PI }, floorAt);
  const vehicles = [car, quad];
  const ready = quad.loadFrame();
  let active = null;
  function park(v, { x, z, yaw }) {
    v.detach?.();
    parkVehicle(v, x, z, yaw, floorAt);
    v.detach = world.solid(x, z, v.car ? 2.12 : 1, v.car ? 4.44 : 2.1, v.car ? 1.84 : 1.1, yaw, v);
  }
  for (const v of vehicles) {
    v.limit = 2999;
    park(v, v.stop);
  }
  function nearby() {
    return vehicles.find(
      (v) =>
        (v.car || v.rider) &&
        distance(p, v.root.position) < (v.car ? 3.1 : 2.3) &&
        world.visible(p, v.root.position, 0.7, v)
    );
  }
  function mount(v) {
    v.detach();
    active = v;
    for (const enemy of infected) enemy.contact = false;
    p.copy(v.root.position);
    player.rotation.y = v.yaw;
    if (v.car) audio.enter();
    else playCharacterClip(player, 'Drive');
  }
  function exit() {
    const v = active;
    if (Math.abs(v.speed) > 2.4) return notice('Slow down before getting out');
    const { x, z } = v.root.position;
    for (const side of [-1, 1]) {
      const gap = side * (v.car ? 1.78 : 1.18);
      const q = { x: x + Math.cos(v.yaw) * gap, z: z - Math.sin(v.yaw) * gap };
      const y = floorAt(q.x, q.z);
      if (
        y < 0.08 ||
        Math.abs(y - p.y) > 1.2 ||
        world.blocked(q.x, q.z, 0.36) ||
        !world.visible(p, q, 0.2) ||
        sheltered(q) ||
        Math.max(Math.abs(q.x), Math.abs(q.z)) > 2999
      )
        continue;
      park(v, { x, z, yaw: v.yaw });
      active = null;
      audio.leave();
      p.set(q.x, y, q.z);
      player.rotation.set(0, v.yaw, 0);
      playCharacterClip(player, 'Idle');
      return;
    }
    notice('Both sides blocked · move to open ground');
  }
  function repair() {
    if (active !== car) return;
    if (car.speed) return notice(t('carStop'));
    if (car.condition === 100) return notice('Ranger is in good condition');
    if (!supplies.spend(2)) return notice(t('carNeedsWood'));
    car.setCondition(car.condition + 25);
    notice(t('carRepaired', car.condition));
  }
  function obstacle(x, z, r, h) {
    if (h < 0.08) return 'water';
    if (sheltered({ x, z }, r) || roomAt({ x, z })) return 'boundary';
    return world.blocked(x, z, r) && (world.nature.treeAt(x, z, r) || supplies.barrierAt(x, z, r) || true);
  }
  function impact(hit, speed, loss) {
    audio.impact(speed);
    const force = speed >= 12 ? 3 : speed >= 7 ? 2 : 1;
    let message = 'carImpact';
    if (hit.species !== undefined) {
      message = world.nature.chop(hit, force) ? 'carFelledTree' : 'carHitTree';
    } else if (hit.boards) {
      message = supplies.damage(hit, force * 2) ? 'carBrokeBoards' : 'carHitBoards';
    }
    notice(car.condition ? t(message, loss) : t('carDisabled'));
  }
  function ram() {
    const speed = Math.abs(car.speed),
      sign = Math.sign(car.speed);
    const fx = -Math.sin(car.yaw) * sign,
      fz = -Math.cos(car.yaw) * sign;
    for (const enemy of infected) {
      if (!enemy.hp) continue;
      const q = enemy.actor.position;
      const dx = q.x - car.root.position.x,
        dz = q.z - car.root.position.z;
      const along = dx * fx + dz * fz,
        side = dz * fx - dx * fz;
      if (Math.hypot(dx, dz) > 3) enemy.contact = false;
      if (
        speed < 1 ||
        enemy.contact ||
        along < 0 ||
        along > 2.44 ||
        Math.abs(side) > 1.29 ||
        !world.visible(car.root.position, q)
      )
        continue;
      enemy.contact = true;
      enemy.windup = 0;
      audio.impact(speed, true);
      const mass = enemy.home.kind === 'brute' ? 1.35 : 1;
      const impulse = Math.min(16, speed) / mass;
      const lateral = (side < 0 ? -1 : 1) * (3 + impulse * 0.42);
      enemy.flight = {
        x: fx * impulse * 0.84 - fz * lateral,
        z: fz * impulse * 0.84 + fx * lateral,
        vy: 1.2 + impulse * 0.24,
        lift: 0,
      };
      enemy.hp -= speed >= 17 ? 4 : speed >= 12 ? 3 : speed >= 8 ? 2 : speed >= 3 ? 1 : 0;
      if (enemy.hp <= 0) kill(enemy);
      else playCharacterClip(enemy.actor, 'Hit', true);
      const loss = Math.ceil((speed * speed * mass) / 32);
      car.setCondition(car.condition - loss);
      notice(car.condition ? t(enemy.hp ? 'carHit' : 'carKill', loss) : t('carDisabled'));
      if (!car.condition) break;
    }
  }
  function move(keys, dt) {
    const input = Object.fromEntries([...keys].map((key) => [key, true]));
    const turn = active.car
      ? driveCar(car, input, dt, obstacle, impact, floorAt, ram)
      : driveQuad(quad, input, dt, obstacle, floorAt);
    if (active.car) audio.update(car);
    p.copy(active.root.position);
    player.rotation.set(-active.root.rotation.x, active.yaw, 0, 'YXZ');
    return turn;
  }
  function status() {
    const speed = Math.round(Math.abs(active.speed) * 3.6);
    if (!active.car) return t('driving', speed);
    const hint = !car.speed && car.condition < 100 ? t('carRepairHint') : '';
    return speed + ' km/h  ·  ' + t('carCondition', car.condition) + hint;
  }
  function draw(hour) {
    for (const v of vehicles) v.root.visible = distance(p, v.root.position) < 145;
    if (car.root.visible) car.reflect(Math.max(0, Math.sin(((hour - 6) * Math.PI) / 12)));
  }
  function save() {
    return vehicles.map((v) => ({
      x: v.root.position.x,
      z: v.root.position.z,
      yaw: v.yaw,
      condition: v.condition,
      mounted: v === active,
      lights: v.headlights?.visible,
    }));
  }
  function restore(stops) {
    vehicles.forEach((v, i) => {
      const s = stops[i];
      park(v, s);
      if (v.car) v.setCondition(s.condition);
      if (s.mounted) {
        mount(v);
        if (v.car) v.setHeadlights(s.lights);
      }
    });
  }
  return {
    vehicles,
    ready,
    move,
    nearby,
    mount,
    exit,
    draw,
    repair,
    status,
    save,
    restore,
    get active() {
      return active;
    },
    get driving() {
      return active === car ? car : null;
    },
    silence: audio.leave,
    resume() {
      if (active === car && !document.hidden) audio.enter();
    },
  };
}
