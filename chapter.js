import { storyVehicles } from './story-vehicles.js';
import { storagePanel, chestCapacity } from './storage-panel.js';
import { storyCamp } from './story-camp.js';
import { createWatch } from './lighting.js';
import * as T from 'three';
import { createStoryWorld } from './story-world.js';
import { createStoryMap, createRadar } from './story-map.js';
import { createSky } from './county-sky.js';
import {
  gate,
  steward,
  spawn,
  distance,
  sheltered,
  infectedStarts,
  pickups,
  documents,
  parcel,
  roomAt,
  objectives,
  campus,
  refugeAt,
  floorAt,
  directions,
} from './story-route.mjs';
import { welcome, initialIdentity, progress } from './welcome.js';
import { loadSurvivor, dress, positionPack } from './survivors.js';
import {
  addCharacterModel,
  loadCharacterKit,
  playCharacterClip,
  updateCharacterModel,
  updateInfectedDetail,
  sampleCharacterPose,
  poseHeldTool,
  alignHeldTool,
} from './character-models.js';
import { fieldTools, loadSupplies, lootModel } from './supplies.js';
import { createInventory, pageSize } from './inventory.mjs';
import { createInventoryPanel } from './inventory-panel.js';
import { items, itemImage } from './item-catalog.js';
import { advanceVitals, freshVitals, canConsume, consume } from './survival.js';
import { applyLanguage, t } from './language.js';

import { account, startSaving } from './profile.mjs';
const el = (id) => document.getElementById(id);
const overlay = el('overlay'),
  menu = el('field-menu'),
  map = el('route-map');
applyLanguage();
const walkingHint =
  'WASD Move  ·  Shift Sprint  ·  C Crouch  ·  Space Jump  ·  E Interact  ·  Left click Attack  ·  B Build  ·  I Inventory  ·  M Map';
el('hint').textContent = walkingHint;
el('weapon-display').lastElementChild.textContent = '';
el('transmission').hidden = true;
progress(2, 'Opening St. Alden Hospital…');
const saved = account?.state?.story;
let survivor = initialIdentity(account ? { state: saved ?? account.state } : null);
const [kit, assets, watchman, marshal, medic] = await Promise.all([
  loadCharacterKit(false, loadSurvivor(survivor.id)),
  loadSupplies(),
  loadSurvivor('ethan'),
  loadSurvivor('carlos'),
  loadSurvivor('hannah'),
]);
progress(4, 'Setting the watch at Gate 07…');
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(63, innerWidth / innerHeight, 0.06, 1100);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
document.body.append(renderer.domElement);
const world = createStoryWorld(scene, assets, saved?.trees);
const sky = createSky(scene, renderer, { story: true });
const watch = createWatch(scene, camera, 6.2);
el('wake').querySelector('span').textContent =
  watch.hour === 22 ? 'ST. ALDEN HOSPITAL   ·   22:00' : 'ST. ALDEN HOSPITAL   ·   06:12';
const mainGate = world.doors[2];

function person(model, x, z, rotation, finish) {
  const actor = new T.Group();
  addCharacterModel(actor, model, !finish);
  if (finish) dress(actor.userData.characterRig.model, finish);
  actor.position.set(x, floorAt(x, z), z);
  actor.rotation.y = rotation;
  scene.add(actor);
  return actor;
}

const player = new T.Group();
const p = player.position;

scene.add(player);
const mara = person(medic, steward.x, steward.z, Math.PI, 'Rust');
world.solid(steward.x, steward.z, 0.6, 0.6, 1.8);
const sentries = [-1, 1].map((side) => {
  const actor = person(side < 0 ? watchman : marshal, gate.x + side * 5.45, gate.z + 1.59, Math.PI, 'Forest');
  actor.position.y = mara.position.y + 3.65;
  const gun = new T.Group();
  gun.position.set(gate.x + side * 5.45, mara.position.y + 4.96, gate.z + 2.85);
  scene.add(gun);
  for (const [w, h, d, y, z] of [
    [0.14, 0.19, 0.59, 0, 0],
    [0.06, 0.07, 0.63, 0.03, 0.59],
    [0.1, 0.12, 0.19, 0.13, 0],
    [0.11, 0.68, 0.1, -0.38, 0],
  ]) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: 0x272923 }));
    mesh.position.set(0, y, z);
    gun.add(mesh);
  }
  const flash = new T.Mesh(new T.OctahedronGeometry(0.16), new T.MeshBasicMaterial({ color: 0xffe682 }));
  flash.position.set(0, 0.03, 0.98);
  flash.visible = false;
  gun.add(flash);
  return { actor, gun, flash, next: 0 };
});
// Keep nearby bodies and combat state when crossing a tile boundary. Reuse
// their meshes outside sight range, retaining deaths for the entire session.
const infected = [];
const idle = new Map();
const spawns = infectedStarts.map((pos, i) => {
  const model = kit.infected[i % kit.infected.length] || kit[1 + (i % 2)];
  const kind = model.profile?.kind ?? 'walker';
  return { ...pos, i, model, kind, hp: kind === 'brute' ? 4 : 2 };
});
let lastSpawn = { x: Infinity, z: Infinity };
function populate(force = false) {
  if (!force && distance(p, lastSpawn) < 8) return;
  lastSpawn = { x: p.x, z: p.z };
  for (let i = infected.length - 1; i >= 0; i--) {
    const enemy = infected[i];
    const recycle = import.meta.env.DEV && force && enemy.home.test && !enemy.hp;
    if (!recycle && distance(p, enemy.actor.position) < 90) continue;
    const { actor, home } = enemy;
    home.hp = enemy.hp;
    home.active = false;
    home.x = actor.position.x;
    home.z = actor.position.z;
    actor.removeFromParent();
    if (!idle.has(home.model)) idle.set(home.model, []);
    idle.get(home.model).push(actor);
    infected.splice(i, 1);
  }
  for (const home of spawns) {
    if (home.active || !home.hp || distance(home, p) > 74) continue;
    const { x, z, i } = home;
    const actor = idle.get(home.model)?.pop() || person(home.model, x, z, 0);
    actor.userData.characterRig.kind = home.kind;
    if (!actor.parent) scene.add(actor);
    actor.position.set(x, floorAt(x, z), z);
    actor.rotation.set(0, i * 1.7, 0);
    actor.visible = false;
    playCharacterClip(actor, 'Idle');
    home.active = true;
    infected.push({ home, actor, hp: home.hp, windup: 0, next: 0, alert: 0 });
  }
}
let kills = 0;
const supplies = pickups.map(({ type, x, z, y }) => {
  y += floorAt(x, z);
  const mesh = lootModel(assets, type);
  mesh.position.add(new T.Vector3(x, y, z));
  scene.add(mesh);
  const marker = new T.Mesh(new T.OctahedronGeometry(0.069), new T.MeshBasicMaterial({ color: 0xffdd85 }));
  marker.position.set(x, y + 0.62, z);
  scene.add(marker);
  return { type, x, z, mesh, marker };
});
// A quest parcel has a separate lifetime from consumable inventory items.
const delivery = lootModel(assets, 'medkit');
delivery.position.add(new T.Vector3(parcel.x, parcel.y + floorAt(parcel.x, parcel.z), parcel.z));
scene.add(delivery);
const prompts = [...documents, parcel].map((location) => {
  const marker = new T.Mesh(new T.OctahedronGeometry(0.095), new T.MeshBasicMaterial({ color: 0x80f6dc }));
  marker.position.set(location.x, floorAt(location.x, location.z) + location.y + 0.47, location.z);
  scene.add(marker);
  return { location, marker };
});
let errand = 'unknown';
const errandLabel = document.createElement('span');
errandLabel.id = 'errand';
el('mission').append(errandLabel);
let started = false,
  playing = false,
  panel = '',
  clock = 0,
  wakeTime = 0,
  yaw = Math.PI,
  pitch = 0.12,
  boom = 2;
let health = 75,
  equipped = null,
  backpack = null,
  stage = 0,
  lastMessage = 0,
  lastNotice = 0;
let swing = null,
  audio,
  pendingClip,
  damageTime = -5,
  entering = true,
  nextFootfall = 0;
const keys = new Set();
const vitals = { ...freshVitals(), hunger: 86, thirst: 72 };
const isWeapon = (type) => ['melee', 'axeType'].includes(items[type]?.type);
let jump = 0,
  landing = 0;
const bag = createInventory(() => (backpack ? items[backpack].capacity : pageSize), isWeapon);
const tool = new T.Group();
const camp = storyCamp(scene, world, p, infected, vitals, notice);
const fleet = storyVehicles(scene, world, player, infected, kill, notice, camp);
await fleet.ready;
const radar = createRadar(el('minimap'), p, fleet, infected);
tool.visible = false;
const grip = new T.Quaternion();
function equipWeapon(type) {
  equipped = type;
  tool.clear();
  if (type) tool.add(lootModel(assets, type, true));
  tool.visible = !!type && !fleet.active;
  el('weapon').textContent = t(type || 'unarmed');
}
const canUse = (type) =>
  !fleet.active &&
  !!(items[type]?.wood || (items[type]?.heal && health < 100) || canConsume(vitals, items[type]));
function useSupply(index) {
  const type = bag.items[index];
  if (fleet.active || !canUse(type)) return;
  const item = items[type];
  if (item.wood) camp.gather(item.wood);
  consume(vitals, item);
  health = Math.min(100, health + (item.heal || 0));
  pendingClip = item.wood ? 'Pickup' : type === 'water' ? 'Drink' : item.hunger ? 'Eat' : 'Bandage';
  bag.remove(index);
  inventory.refreshShortcuts();
  updateHud();
  return item.wood ? t('supplyWood', item.wood) : t('consumed', t(type));
}
const inventory = createInventoryPanel({
  bag,
  items,
  itemImage,
  isWeapon,
  canUse,
  equipWeapon,
  useSupply,
  resumeGame: resume,
  state: () => ({ survivor, backpack, equipped, wood: camp.wood }),
});

function sound(frequency, length, level = 0.03, end = frequency) {
  if (!audio || audio.state !== 'running') return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  osc.frequency.setValueAtTime(frequency, now);
  osc.frequency.exponentialRampToValueAtTime(end, now + length);
  gain.gain.setValueAtTime(level, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(now);
  osc.stop(now + length);
}
function speak(name, text, duration = 5) {
  const bubble = el('transmission');
  bubble.firstElementChild.textContent = name;
  bubble.lastElementChild.textContent = text;
  bubble.hidden = false;
  lastMessage = clock + duration;
  sound(740, 0.12, 0.024, 930);
}
function notice(text) {
  el('notice').textContent = text;
  lastNotice = clock + 2;
}
function target(course) {
  if (stage === 2 && mainGate.open) return { x: gate.x, z: gate.z - 4 };
  if (stage === 2) return course.goal;
  return objectives[stage]?.[0];
}
function equipPack(type) {
  backpack = type;
  const mount = player.userData.characterRig.harness;
  mount.clear();
  mount.visible = true;
  positionPack(mount, lootModel(assets, type));
}
function nearby() {
  if (fleet.active || camp.selected) return null;
  const vehicle = fleet.nearby();
  if (vehicle) return { text: t(vehicle.car ? 'mountCar' : 'mountQuad'), vehicle };
  const piece = camp.nearby();
  if (piece)
    return {
      text: piece.type === 'camp' ? 'Rest at camp' : 'Storage chest (' + piece.contents.length + ')',
      piece,
    };
  for (const [i, door] of world.doors.entries()) {
    if (!door.open && distance(p, door.location) < (i === 2 ? 3.9 : 2.55)) {
      return { text: i === 2 && sheltered(p) ? 'Ask to leave' : objectives[i][2], door, i };
    }
  }
  if (distance(p, steward) < 2.9) return { text: 'Speak to Mara', talk: true };
  if (delivery.visible && distance(p, parcel) < 2.06 && world.visible(p, parcel))
    return { text: 'Take Mara’s sealed case', collect: true };
  const item = supplies.find((s) => !s.taken && distance(p, s) < 2.3 && world.visible(p, s));
  if (item) return { text: 'Take ' + t(item.type), item };
  const record = documents.find((d) => distance(p, d) < 2.25 && world.visible(p, d));
  return record ? { text: 'Read ' + record.title, record } : null;
}
function interact() {
  if (jump) return;
  if (fleet.active) {
    fleet.exit();
    tool.visible = !!equipped && !fleet.active;
    watch.draw(p, fleet.driving);
    updateHud();
    return;
  }
  const action = nearby();
  if (!action) return;
  if (action.vehicle) {
    swing = pendingClip = null;
    fleet.mount(action.vehicle);
    yaw = action.vehicle.yaw;
    pitch = 0.26;
    tool.visible = false;
    el('transmission').hidden = true;
  } else if (action.piece) {
    if (action.piece.type === 'camp') camp.rest();
    else {
      playCharacterClip(player, 'OpenChest', true);
      showPanel('storage');
      openStorage(action.piece);
    }
  } else if (action.door) {
    action.door.open = true;
    sound(160, 0.64, 0.065, 42);
    if (action.i < 2) stage = Math.max(stage, action.i + 1);
    if (action.i === 0)
      speak(
        'Emergency broadcast · 07',
        'Get to Gate 07 at Waterworks. Take Laurel Avenue east, then follow the road north.'
      );
    if (action.i === 1)
      speak(
        'Pencil marks on the exit map',
        '“Ranger to the left, ATV to the right. Take Laurel Avenue east or follow the west trail. Check M.”'
      );
    if (action.i === 2) {
      entering = !sheltered(p);
      speak('Gate watch', entering ? 'Come straight in. We’ll cover you!' : 'Stay in sight of the towers.');
    }
  } else if (action.record) {
    const record = action.record;
    if (record.dispatch && errand === 'unknown') errand = 'requested';
    speak(record.title, record.text, 9);
  } else if (action.collect) {
    delivery.visible = false;
    errand = 'carrying';
    playCharacterClip(player, 'Pickup', true);
    speak('Laurel Pharmacy', 'The case is still sealed. Take it to Mara at Waterworks.', 5);
  } else if (action.talk) {
    const delivered = errand === 'carrying' && bag.add('medkit');
    if (delivered) {
      errand = 'delivered';
      notice('Delivery complete   ·   Mara gave you a medkit');
    }
    stage = 4;
    playCharacterClip(mara, 'Wave', true);
    speak(
      'Mara  /  Waterworks',
      (delivered ? 'You found our case! Take this kit. ' : 'You came from St. Alden? ') +
        'We cleared that ward last night. Someone just used its radio to ask for you by name.',
      10
    );
  } else {
    const { type, mesh, marker } = action.item;
    if (items[type].capacity) {
      if (backpack && items[type].capacity <= items[backpack].capacity)
        return notice('Already wearing a larger pack');
      equipPack(type);
    } else if (items[type].wood) camp.gather(items[type].wood);
    else if (!bag.add(type)) return notice('Inventory full');
    if (isWeapon(type)) equipWeapon(type);
    action.item.taken = true;
    mesh.visible = marker.visible = false;
    playCharacterClip(player, 'Pickup', true);
    notice(t(type) + '  ·  I  Inventory');
    sound(380, 0.15, 0.035, 550);
  }
  updateHud();
}

const focusPoint = new T.Vector3();
function updateHud() {
  const haven = refugeAt(p);
  const safe = !!haven;
  el('health').textContent = health;
  el('health-bar').value = el('bag-health').value = health;
  for (const id of ['hunger', 'thirst', 'stamina']) el(id).value = vitals[id];
  el('mission').classList.toggle('safe', safe);
  const room = roomAt(p);
  const course = directions(p);
  el('district').textContent =
    room ||
    (safe
      ? haven.name + '   /   Safe zone'
      : distance(p, campus) < 30
        ? 'St. Alden   /   Forecourt'
        : course.name === 'Waterworks' && distance(p, gate) > 55
          ? 'Blackwood County'
          : course.name);
  errandLabel.textContent =
    errand === 'requested'
      ? 'Optional  ·  Collect the case at Laurel Pharmacy'
      : errand === 'carrying'
        ? 'Optional  ·  Deliver the case to Mara'
        : '';
  el('objective').textContent =
    stage === 4
      ? 'Chapter 01 complete'
      : stage === 2 && mainGate.open
        ? 'Get inside the walls'
        : objectives[stage][1];
  const goal = target(course);
  radar(yaw, goal);
  el('range').textContent = goal
    ? Math.ceil(stage === 2 && !mainGate.open ? course.remaining : distance(p, goal)) +
      ' m    ·    M  County map'
    : safe
      ? 'You made it inside. Explore the refuge.'
      : 'Outside the walls · M  Route map';
  const action = nearby();
  el('interaction').textContent = fleet.active
    ? fleet.status()
    : camp.selected
      ? camp.caption
      : action
        ? 'E   ·   ' + action.text
        : '';
  el('interaction').classList.toggle('riding', !!fleet.active);
  el('hint').textContent = fleet.active
    ? fleet.driving
      ? 'W Accelerate · S Brake / reverse · A/D Steer · L Lights · T Repair · E Exit · M Map'
      : 'Shift Boost · L Light · I Inventory · M Map'
    : walkingHint;
  el('wood-count').textContent = camp.wood;
  el('weapon-display').hidden = !!fleet.active;
  const mark = el('waypoint');
  const bearing = el('next-turn');
  bearing.hidden = true;
  mark.hidden = true;
  if (goal && distance(p, goal) > 3) {
    focusPoint
      .set(goal.x, floorAt(goal.x, goal.z) + (stage === 2 && !mainGate.open ? 4.2 : 2.1), goal.z)
      .project(camera);
    if (focusPoint.z < 1 && Math.abs(focusPoint.x) < 0.97 && Math.abs(focusPoint.y) < 0.94) {
      mark.hidden = false;
      mark.style.left = 50 + focusPoint.x * 50 + '%';
      mark.style.top = 50 - focusPoint.y * 50 + '%';
    } else if (stage === 2) {
      bearing.hidden = false;
      const dx = goal.x - p.x,
        dz = goal.z - p.z;
      const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      const forward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
      const angle = Math.atan2(right, forward);
      bearing.textContent =
        Math.abs(angle) > 2.6 ? '↶  Turn around' : angle > 0 ? 'Turn right  →' : '←  Turn left';
    }
  }
}

function kill(enemy) {
  kills++;
  enemy.hp = 0;
  playCharacterClip(enemy.actor, 'Death', true);
}
function fight(dt) {
  if (!swing) return;
  swing.time += dt;
  if (!swing.hit && swing.time > (fieldTools[equipped]?.impact ?? 0.23)) {
    swing.hit = true;
    let nearest = equipped ? 2.65 : 1.9,
      prey;
    for (const enemy of infected) {
      if (!enemy.hp) continue;
      const q = enemy.actor.position,
        dist = distance(q, p);
      const facing = (p.x - q.x) * Math.sin(yaw) + (p.z - q.z) * Math.cos(yaw);
      if (dist < nearest && facing > dist * 0.25 && world.visible(p, q)) {
        nearest = dist;
        prey = enemy;
      }
    }
    if (prey) {
      prey.hp -=
        import.meta.env.DEV && dev.flags.lethal
          ? prey.hp
          : (fieldTools[equipped]?.damage ?? (equipped ? 2 : 1));
      prey.windup = 0;
      prey.next = clock + 0.95;
      if (prey.hp <= 0) kill(prey);
      else playCharacterClip(prey.actor, 'Hit', true);
      sound(120, 0.23, 0.09, 36);
    } else if (items[equipped]?.type === 'axeType') {
      const tree = world.nature.treeAt(p.x - Math.sin(yaw) * 1.25, p.z - Math.cos(yaw) * 1.25, 1);
      if (tree && distance(tree, p) < 2.6) {
        const felled = world.nature.chop(tree, 1);
        if (felled) camp.gather(3);
        notice(felled ? 'Tree felled · +3 wood' : 'Chopping timber');
        sound(170, 0.19, 0.09, 36);
      }
    }
  }
  if (swing.time > (fieldTools[equipped]?.duration ?? 0.64)) swing = null;
}
function defend() {
  for (const guard of sentries) {
    const { gun, flash, actor } = guard;
    flash.visible = guard.next - clock > 1.02;
    let threat = null,
      range = 18;
    const muzzle = { x: gun.position.x, z: gate.z + 3.23 };
    for (const enemy of infected) {
      const q = enemy.actor.position;
      const dist = distance(q, muzzle);
      if (enemy.hp && q.z > gate.z && dist < range && world.visible(muzzle, q, 1.6)) {
        threat = enemy;
        range = dist;
      }
    }
    if (!threat) continue;
    const q = threat.actor.position;
    actor.rotation.y = Math.atan2(actor.position.x - q.x, actor.position.z - q.z);
    gun.lookAt(q.x, q.y + 1.25, q.z);
    if (clock >= guard.next) {
      guard.next = clock + 1.12;
      flash.visible = true;
      sound(170, 0.29, 0.12, 29);
      kill(threat);
    }
  }
}
function enemies(dt) {
  populate();
  if (!(import.meta.env.DEV && dev.flags.frozen) && distance(p, gate) < 65) defend();
  for (const enemy of infected) {
    const { actor } = enemy,
      q = actor.position;
    const d = distance(q, p);
    actor.visible = d < 54;
    if (!actor.visible) continue;
    updateInfectedDetail(actor, d * d);
    if (import.meta.env.DEV && dev.flags.frozen && enemy.hp) {
      enemy.windup = 0;
      continue;
    }
    if (enemy.flight) {
      const f = enemy.flight;
      q.y -= f.lift;
      world.move(q, f.x * dt, f.z * dt, true);
      f.vy -= 17 * dt;
      f.lift = Math.max(0, f.lift + f.vy * dt);
      q.y += f.lift;
      if (!f.lift) enemy.flight = null;
      actor.userData.characterRig.mixer.update(dt);
      continue;
    }
    if (!enemy.hp) {
      actor.userData.characterRig.mixer.update(dt);
      continue;
    }
    const sight = enemy.home.kind === 'medic' ? 17 : 12;
    const seen =
      !(import.meta.env.DEV && dev.flags.ghost) &&
      !sheltered(p) &&
      d < (fleet.active ? 25 : keys.has('KeyC') ? sight / 2 : sight) &&
      world.visible(q, p);
    if (seen && d > 3 && enemy.home.kind === 'howler' && !(enemy.howlAt > clock)) {
      enemy.howlAt = clock + 16;
      for (const other of infected) if (distance(other.actor.position, q) < 38) other.alert = clock + 9;
      playCharacterClip(actor, 'Idle_Attack', true, 0.8);
      sound(410, 0.65, 0.045, 130);
      notice(t('horde'));
    }
    if (seen) enemy.alert = Math.max(enemy.alert, clock + 2.6);
    const chase = !(import.meta.env.DEV && dev.flags.ghost) && !sheltered(p) && clock < enemy.alert;
    let moving = false;
    if (chase && d > 0.01) {
      actor.lookAt(p.x, q.y, p.z);
      if (d > 1.35 && !enemy.windup) {
        const step = (dt * 1.65) / d;
        world.move(q, (p.x - q.x) * step, (p.z - q.z) * step, true);
        moving = true;
      } else if (seen && !enemy.windup && clock >= enemy.next) {
        enemy.windup = clock + 0.52;
        playCharacterClip(actor, 'Idle_Attack', true);
      }
    }
    if (enemy.windup && enemy.windup <= clock) {
      enemy.windup = 0;
      enemy.next = clock + 1.3;
      if (
        seen &&
        !(import.meta.env.DEV && dev.flags.god) &&
        !fleet.driving &&
        d < 1.78 &&
        clock - damageTime > 0.75
      ) {
        damageTime = clock;
        health = Math.max(0, health - 15);
        sound(95, 0.35, 0.08, 43);
        playCharacterClip(player, 'Hit', true);
        if (!health) pause();
        if (fleet.active) playCharacterClip(player, 'Drive');
      }
    }
    updateCharacterModel(actor, dt, moving, false, 1.35);
  }
}
const forward = new T.Vector3(),
  right = new T.Vector3(),
  movement = new T.Vector3(),
  view = new T.Vector3();
const pivot = new T.Vector3(),
  direction = new T.Vector3(),
  probe = new T.Vector3();
let lastHud = -1;
function follow(dt) {
  pivot.copy(p).y += fleet.active ? 1.76 : keys.has('KeyC') ? 1.1 : 1.48;
  const tilt =
    pitch + (fleet.driving ? fleet.driving.root.rotation.x * Math.cos(yaw - fleet.driving.yaw) * 0.8 : 0);
  direction.set(-Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt));
  const inside = !!roomAt(p);
  view.copy(direction).multiplyScalar(fleet.driving ? -7.8 : fleet.active ? -5.7 : inside ? -2.65 : -4.3);
  if (!fleet.active) {
    view.x += Math.cos(yaw) * 0.48;
    view.z -= Math.sin(yaw) * 0.48;
  }
  let length = view.length();
  view.normalize();
  for (let i = 0.1; i < length; i += 0.1) {
    probe.copy(pivot).addScaledVector(view, i);
    if (
      probe.y < floorAt(probe.x, probe.z) + 0.24 ||
      (probe.y > p.y + 3.51 && roomAt(probe)) ||
      world.blocked(probe.x, probe.z, 0.15, probe.y - p.y)
    ) {
      length = Math.max(0.08, i - 0.12);
      break;
    }
  }
  boom = Math.min(length, T.MathUtils.damp(boom, length, 10, dt));
  camera.position.copy(pivot).addScaledVector(view, boom);
  camera.lookAt(probe.copy(camera.position).add(direction));
  player.visible = !fleet.driving && boom > 0.73;
}
function step(dt) {
  clock += dt;
  if (!(import.meta.env.DEV && dev.flags.stopTime)) watch.advance(dt);
  if (import.meta.env.DEV && dev.flags.flight) {
    dev.fly(dt, yaw, pitch);
    return;
  }
  if (wakeTime < 4.8) {
    wakeTime += dt;
    const rise = T.MathUtils.smoothstep(wakeTime, 0.4, 3);
    const out = T.MathUtils.smoothstep(wakeTime, 3.15, 4.7);
    player.visible = false;
    camera.position.set(
      campus.x + 3.3 - 3.78 * out,
      p.y + 1.04 + rise * 0.57 + 0.22 * out,
      campus.z - 32.73 - 1.9 * out
    );
    camera.lookAt(
      campus.x + 3.2 - 3.68 * out,
      p.y + 5.1 - 3.68 * rise - 0.75 * out,
      campus.z - 30 + 5 * rise
    );
    el('wake').style.opacity = Math.min(1, wakeTime * 2, 1 - out);
    el('wake').style.backgroundColor = 'rgba(0,0,0,' + Math.max(0, 1 - wakeTime * 0.85) + ')';
    if (Math.floor(wakeTime) !== Math.floor(wakeTime - dt) && wakeTime < 3.1) sound(820, 0.13, 0.022);
    if (wakeTime < 4.8) return;
  }
  if (!el('wake').hidden) {
    el('wake').hidden = true;
    document.body.classList.remove('waking');
    speak(
      'Ward radio  /  repeating',
      'If you can hear this, get out of St. Alden. Gate Seven is still open.',
      6
    );
  }
  if (lastMessage < clock) el('transmission').hidden = true;
  if (lastNotice < clock) el('notice').textContent = '';
  el('bite-flash').style.opacity = Math.max(0, 1 - (clock - damageTime) * 2.8);
  const x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const z = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  movement.copy(forward).multiplyScalar(z).addScaledVector(right, x).normalize();
  const moving = !fleet.active && !!(x || z);
  const crouching = !fleet.active && !jump && !swing && keys.has('KeyC');
  // The county crossing takes several minutes. Preserve sprint timing but scale needs to the journey.
  const { hunger, thirst } = vitals;
  const { running, pace } = advanceVitals(
    vitals,
    dt,
    moving,
    !crouching && (keys.has('ShiftLeft') || keys.has('ShiftRight')),
    false
  );
  vitals.hunger += (hunger - vitals.hunger) * 0.56;
  vitals.thirst += (thirst - vitals.thirst) * 0.56;
  if (import.meta.env.DEV && dev.flags.endless) Object.assign(vitals, freshVitals());
  const speed =
    (crouching ? 1.05 : running ? 5.85 : 3.26) * pace * (import.meta.env.DEV ? dev.flags.speed : 1);
  if (fleet.active) yaw += fleet.move(keys, dt);
  if (jump) p.y -= 9 * jump * (0.6 - jump);
  if (moving) {
    const oldX = p.x,
      oldZ = p.z;
    const steps = Math.ceil(import.meta.env.DEV ? dev.flags.speed : 1);
    for (let i = 0; i < steps; i++)
      world.move(p, (movement.x * speed * dt) / steps, (movement.z * speed * dt) / steps, false, camp.height);
    if (clock >= nextFootfall && (p.x !== oldX || p.z !== oldZ)) {
      sound(roomAt(p) ? 142 : 98, 0.077, 0.022, 47);
      nextFootfall = clock + (running ? 0.24 : 0.36);
    }
    const facing = Math.atan2(-movement.x, -movement.z);
    const delta = facing - player.rotation.y;
    player.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-16 * dt));
  }
  if (pendingClip) {
    playCharacterClip(player, pendingClip, true);
    pendingClip = null;
  }
  if (swing) player.rotation.y = yaw;
  landing = Math.max(0, landing - dt);
  if (jump) {
    jump = Math.max(0, jump - dt);
    p.y += 9 * jump * (0.6 - jump);
    if (!jump) landing = 0.24;
  }
  if (fleet.active || (crouching && !player.userData.characterRig.oneShot)) {
    if (crouching) playCharacterClip(player, moving ? 'Crouch' : 'CrouchIdle');
    sampleCharacterPose(player.userData.characterRig, dt);
  } else updateCharacterModel(player, dt, moving, running, 1, !!jump, landing, moving ? speed : 0);
  if (equipped && !fleet.active) {
    poseHeldTool(player, swing ? Math.sin(swing.time * 4.9) : 0, 0);
    alignHeldTool(tool, player, player.userData.characterRig.hand, grip);
  }
  fight(dt);
  for (const door of world.doors) door.update(dt);
  if (mainGate.open && entering && sheltered(p) && p.z < gate.z - 2.25) {
    mainGate.open = false;
    if (stage === 2) {
      stage = 3;
      speak('Gate watch', 'You’re clear. Check in with Mara by the intake desk.');
      playCharacterClip(mara, 'Wave', true);
    }
  }
  if (mainGate.open && ((!entering && p.z > gate.z + 2.25) || distance(p, gate) > 9)) mainGate.open = false;
  enemies(dt);
  const nearGate = distance(p, gate) < 160;
  for (const { actor, gun } of sentries) {
    gun.visible = actor.visible = nearGate;
    if (nearGate) updateCharacterModel(actor, dt, false);
  }
  mara.visible = nearGate;
  if (distance(p, steward) < 10) mara.rotation.y = Math.atan2(steward.x - p.x, steward.z - p.z);
  if (nearGate) updateCharacterModel(mara, dt, false);
  for (const item of supplies) {
    const range = distance(p, item);
    item.mesh.visible = !item.taken && range < 60;
    item.marker.visible = item.mesh.visible && range < 10 && world.visible(p, item);
    item.marker.rotation.y = clock * 2;
  }
  for (const { location, marker } of prompts) {
    marker.visible =
      (location !== parcel || delivery.visible) && distance(p, location) < 10 && world.visible(p, location);
    marker.rotation.y = clock * 2;
  }
  follow(dt);
  if (clock - lastHud > 0.065) {
    lastHud = clock;
    updateHud();
  }
}

function pause() {
  playing = false;
  fleet.silence();
  keys.clear();
  overlay.classList.remove('hidden', 'welcome');
  el('message').textContent = health
    ? 'The Last Broadcast · Paused'
    : 'Your watch ended in Blackwood County.';
  el('start-label').textContent = health ? 'Resume' : 'Restart chapter';
  el('start').disabled = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
function resume() {
  panel = '';
  menu.classList.add('hidden');
  map.hidden = true;
  inventory.refreshShortcuts();
  renderer.domElement.requestPointerLock()?.catch(() => {
    if (!panel) pause();
  });
}
function openStorage(chest, message) {
  storagePanel(
    chest,
    bag,
    equipped,
    (withdraw, index) => {
      const type = (withdraw ? chest.contents : bag.items)[index];
      if (withdraw) {
        if (!bag.add(type)) return openStorage(chest, 'Inventory full');
        chest.contents.splice(index, 1);
      } else {
        if (chest.contents.length >= chestCapacity) return openStorage(chest, t('storageFull'));
        chest.contents.push(type);
        bag.remove(index);
        if (type === equipped && !bag.items.includes(type)) equipWeapon(null);
      }
      openStorage(chest, t(withdraw ? 'withdrawn' : 'stored', t(type)));
    },
    message
  );
}
function showPanel(name) {
  if (panel === name) return resume();
  panel = name;
  playing = false;
  fleet.silence();
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  camp.select('');
  menu.classList.toggle('hidden', name === 'map' || name === 'dev');
  menu.classList.toggle('bag-open', name === 'bag');
  el('inventory-view').classList.toggle('hidden', name !== 'bag');
  el('storage-view').classList.toggle('hidden', name !== 'storage');
  el('build-view').classList.toggle('hidden', name !== 'build');
  el('menu-title').textContent = t(name === 'bag' ? 'inventory' : name);
  map.hidden = name !== 'map';
  if (import.meta.env.DEV && name === 'dev') dev.open();
  else if (name === 'bag') {
    inventory.open();
  } else if (name === 'build') camp.menu(resume);
  else if (name === 'map') {
    showPlan(Boolean(roomAt(p)));
    el('close-plan').focus();
  }
}
const showPlan = createStoryMap(
  p,
  () => yaw,
  () => stage,
  fleet.vehicles,
  import.meta.env.DEV
    ? (point) => {
        showPanel('dev');
        dev.pick(point);
      }
    : null
);
el('close-plan').onclick = el('resume').onclick = resume;
el('show-inventory').onclick = () => showPanel('bag');
el('show-map').onclick = () => showPanel('map');
el('show-build').onclick = () => showPanel('build');
el('start').onclick = () => (health ? resume() : location.reload());
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === renderer.domElement) {
    // A second menu can open before the previous lock request settles.
    if (panel) return document.exitPointerLock();
    playing = true;
    fleet.resume();
    overlay.classList.add('hidden');
  } else if (playing) pause();
});
document.addEventListener('pointerlockerror', () => {
  if (started && !panel) pause();
});
document.addEventListener('mousemove', (e) => {
  if (!playing || wakeTime < 4.8) return;
  yaw -= e.movementX * 0.0026;
  pitch = T.MathUtils.clamp(pitch + e.movementY * 0.0024, -0.78, 0.93);
});
document.addEventListener('mousedown', (e) => {
  if (import.meta.env.DEV && dev.flags.flight) return;
  if (playing && camp.selected && e.button === 0) {
    camp.input('KeyE', yaw, pitch);
    updateHud();
    return;
  }
  if (
    !playing ||
    wakeTime < 4.8 ||
    e.button !== 0 ||
    fleet.active ||
    jump ||
    camp.selected ||
    swing ||
    sheltered(p)
  )
    return;
  swing = { time: 0, hit: false };
  playCharacterClip(player, equipped ? 'Slash' : 'Cross', true);
  sound(190, 0.16, 0.022, 64);
});
document.addEventListener('keydown', (e) => {
  if (import.meta.env.DEV && started && health) {
    if (!e.altKey && !e.ctrlKey && !e.metaKey && ['F2', 'F3', 'F4'].includes(e.code)) {
      if (el('profile-dialog').open || el('credits').open) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'F3') return dev.stats();
      if (e.code === 'F4') return dev.hideHud();
      return panel === 'dev' ? dev.close() : showPanel('dev');
    }
    if (panel === 'dev') return;
    if (dev.flags.flight && playing) {
      keys.add(e.code);
      return;
    }
  }
  // Accept menu shortcuts while waiting for pointerlockchange after resume.
  // Movement and actions below still require an active lock.
  if (!started || !overlay.classList.contains('hidden')) return;
  if (panel === 'bag' && inventory.handleKey(e)) return;
  if (e.code === 'Tab' && panel !== 'map') e.preventDefault();
  if (panel === 'map' && e.code === 'Tab') return;
  if (e.repeat) return;
  if (panel && e.code === 'Escape') return resume();
  if (wakeTime < 4.8) {
    wakeTime = 4.8;
    if (e.code === 'Space') return;
  }
  if (panel === 'storage' && e.code === 'KeyE') return resume();
  if (e.code === 'KeyB' && !fleet.active && !jump) return showPanel('build');
  if (panel === 'build' && (/^Digit[0-9]$/.test(e.code) || e.code === 'KeyP')) {
    const key = e.code === 'KeyP' ? 10 : (Number(e.code.at(-1)) + 9) % 10;
    return el('build-options').children[key].click();
  }
  if (e.code === 'KeyI' || e.code === 'Tab') return showPanel('bag');
  if (e.code === 'KeyM') return showPanel('map');
  if (!playing) return;
  if (e.code === 'KeyL') return watch.toggle(fleet.driving);
  if (e.code === 'KeyT' && fleet.driving) return fleet.repair();
  keys.add(e.code);
  if (!fleet.active && !jump && camp.input(e.code, yaw, pitch)) {
    updateHud();
    return;
  }
  if (!fleet.active && !jump && !swing) {
    if (e.code === 'Space' && vitals.stamina >= 12) {
      jump = 0.6;
      vitals.stamina -= 12;
      playCharacterClip(player, 'Jump', true);
    }
    if (e.code === 'KeyV') playCharacterClip(player, 'Wave', true);
    if (/^Digit[1-4]$/.test(e.code)) {
      const weapon = bag.items.filter(isWeapon)[Number(e.code.at(-1)) - 1];
      if (weapon) equipWeapon(weapon === equipped ? null : weapon);
    }
  }
  if (e.code === 'KeyE') interact();
  if (e.code === 'Digit5' || e.code === 'Digit6') {
    const type = bag.shortcuts[e.code === 'Digit5' ? 0 : 1];
    if (type) useSupply(bag.items.indexOf(type));
  }
});
document.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
  fleet.silence();
});
window.addEventListener('focus', () => {
  if (playing) fleet.resume();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) fleet.silence();
  else if (playing) fleet.resume();
});

function draw() {
  world.update(p, clock);
  camp.draw(yaw, pitch);
  fleet.draw(watch.hour);
  watch.draw(p, fleet.driving);
  sky.update(camera, watch.hour);
  camera.updateMatrixWorld();
  renderer.render(scene, camera);
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, Math.sqrt(2304000 / (innerWidth * innerHeight))));
  renderer.setSize(innerWidth, innerHeight);
  if (started) draw();
}
window.addEventListener('resize', resize);
resize();
progress(5, 'Tuning the ward radio…');
let last = 0;
function frame(now) {
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  if (!playing) return;
  step(dt);
  draw();
  if (import.meta.env.DEV) dev.sample(now);
}
// Story is a separate account section. Never rewrite a generated world's
// player, regions, construction, or vehicle coordinates with county data.
function snapshot() {
  const story = {
    player: {
      survivor,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw,
      pitch,
      health,
      vitals: { ...vitals },
      backpack,
      equipped,
      inventory: [...bag.items],
      bagLayout: bag.save(),
      wood: camp.wood,
    },
    stage,
    errand,
    kills,
    lighting: watch.save(),
    vehicles: fleet.save(),
    construction: camp.save(),
    trees: [...world.nature.hits],
    taken: supplies.flatMap((s, i) => (s.taken ? [i] : [])),
    enemies: spawns.map((s) => s.hp),
    doors: world.doors.map((d) => d.open),
    entering,
  };
  for (const e of infected) story.enemies[e.home.i] = e.hp;
  return { ...account?.state, story: health ? story : null };
}
function restoreStory(s) {
  const a = s.player;
  camp.restore(a.wood, s.construction);
  p.set(a.x, camp.height(a.x, a.z, a.y ?? floorAt(a.x, a.z)), a.z);
  world.stream.seek(p.x, p.z);
  world.stream.pump(30);
  yaw = player.rotation.y = a.yaw;
  pitch = a.pitch;
  health = a.health;
  Object.assign(vitals, a.vitals);
  stage = s.stage;
  errand = s.errand;
  delivery.visible = !['delivered', 'carrying'].includes(errand);
  kills = s.kills;
  entering = s.entering;
  if (a.backpack) equipPack(a.backpack);
  bag.restore(a.inventory, a.bagLayout);
  equipWeapon(a.equipped);
  watch.restore(s.lighting);
  fleet.restore(s.vehicles);
  tool.visible = !!equipped && !fleet.active;
  world.doors.forEach((d, i) => {
    d.open = s.doors[i];
    d.update(2);
  });
  for (const i of s.taken) if (supplies[i]) supplies[i].taken = true;
  spawns.forEach((home, i) => (home.hp = s.enemies[i] ?? home.hp));
  wakeTime = 4.8;
  el('wake').hidden = true;
}
// Vite removes the panel, its CSS and the mutation callbacks from production.
const dev = import.meta.env.DEV
  ? (await import('./story-dev.js')).createStoryDev({
      p,
      player,
      world,
      camera,
      renderer,
      watch,
      keys,
      fleet,
      camp,
      bag,
      vitals,
      spawns,
      infected,
      kill,
      populate,
      equipPack,
      equipWeapon,
      inventory,
      read: () => ({ health, yaw, backpack, kills }),
      health(value) {
        health = value;
        damageTime = -5;
      },
      giveParcel() {
        delivery.visible = false;
        errand = 'carrying';
      },
      place(point, facing, nextStage) {
        jump = landing = 0;
        pendingClip = swing = null;
        yaw = player.rotation.y = facing;
        pitch = 0.15;
        p.set(point.x, point.y, point.z);
        if (nextStage !== undefined) {
          stage = nextStage;
          entering = true;
          world.doors.forEach((door, i) => {
            door.open = i < 2 && i < stage;
            door.update(2);
          });
        }
        populate(true);
        lastMessage = lastNotice = -1;
        el('transmission').hidden = true;
        follow(1);
      },
      skipWake() {
        wakeTime = 4.8;
        el('wake').hidden = true;
        document.body.classList.remove('waking');
      },
      refresh() {
        updateHud();
      },
      show() {
        showPanel('dev');
      },
      close: resume,
    })
  : null;
welcome({
  initial: survivor,
  model: kit[0],
  account,
  spawn(choice, model) {
    survivor = choice;
    addCharacterModel(player, model, false);
    p.set(spawn.x, floorAt(spawn.x, spawn.z), spawn.z);
    player.rotation.y = Math.PI;
    const rig = player.userData.characterRig;
    dress(rig.model, survivor.finish);
    player.add(tool);
    rig.hand
      .getWorldQuaternion(grip)
      .invert()
      .multiply(new T.Quaternion().setFromEuler(new T.Euler(-0.16, 0.08, 0.24)));
    equipWeapon(null);
    el('survivor-tag').textContent = choice.name;
    el('chapter').hidden = false;
    if (saved) restoreStory(saved);
    else document.body.classList.add('waking');
    populate();
    startSaving(snapshot, import.meta.env.DEV ? () => !dev.modified : undefined);
    started = true;
    updateHud();
    if (window.AudioContext) {
      audio = new AudioContext();
      audio.resume().catch(() => {});
    }
    renderer.setAnimationLoop(frame);
    resume();
  },
});
el('spawn-note').textContent = saved
  ? 'Continue your journey through Blackwood County.'
  : 'Chapter 01 · You wake up alone in Ward 3. ' +
    (account ? 'Progress saves automatically.' : 'Guest progress lasts until reload.');
el('spawn').firstChild.textContent = saved ? 'Continue story ' : 'Begin chapter ';
