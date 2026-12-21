import * as T from 'three';
import { buildDistrict } from './chapter-scene.js';
import {
  gate,
  steward,
  spawn,
  distance,
  sheltered,
  infectedStarts,
  pickups,
  objectives,
} from './chapter-layout.mjs';
import { welcome, initialIdentity, progress } from './welcome.js';
import { loadSurvivor, dress, positionPack } from './survivors.js';
import {
  addCharacterModel,
  loadCharacterKit,
  playCharacterClip,
  updateCharacterModel,
  updateInfectedDetail,
  poseHeldTool,
  alignHeldTool,
} from './character-models.js';
import { loadSupplies, lootModel } from './supplies.js';
import { createInventory, pageSize } from './inventory.mjs';
import { createInventoryPanel } from './inventory-panel.js';
import { items, itemImage } from './item-catalog.js';
import { advanceVitals, freshVitals, canConsume, consume } from './survival.js';
import { applyLanguage, t } from './language.js';

// This map has no generated region IDs. Never restore or autosave it over a sandbox world.
const el = (id) => document.getElementById(id);
const overlay = el('overlay'),
  menu = el('field-menu'),
  map = el('route-map');
applyLanguage();
document.body.classList.add('story');
el('message').textContent =
  'Chapter 01 · The Last Broadcast. Wake up in St. Alden Hospital and find the people behind a distress call.';
el('chapter-link').href = './';
el('chapter-link').innerHTML = 'Return to open world <span>↗</span>';
el('hint').textContent =
  'WASD  Move    ·    Shift  Sprint    ·    E  Interact    ·    Left click  Attack    ·    I  Inventory    ·    M  Route map';
el('weapon-display').lastElementChild.textContent = '';
el('transmission').hidden = true;
progress(2, 'Opening St. Alden Hospital…');
let survivor = initialIdentity(null);
const [kit, assets, watchman, marshal, medic] = await Promise.all([
  loadCharacterKit(false, loadSurvivor(survivor.id)),
  loadSupplies(),
  loadSurvivor('ethan'),
  loadSurvivor('carlos'),
  loadSurvivor('hannah'),
]);
progress(4, 'Setting the watch at Gate 07…');
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(63, innerWidth / innerHeight, 0.04, 320);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
document.body.append(renderer.domElement);
const world = buildDistrict(scene, assets, camera);
const mainGate = world.doors[2];

function person(model, x, z, rotation, finish) {
  const actor = new T.Group();
  addCharacterModel(actor, model, !finish);
  if (finish) dress(actor.userData.characterRig.model, finish);
  actor.position.set(x, 0, z);
  actor.rotation.y = rotation;
  scene.add(actor);
  return actor;
}

const player = new T.Group();
const p = player.position;
p.set(spawn.x, 0, spawn.z);
scene.add(player);
const mara = person(medic, steward.x, steward.z, Math.PI, 'Rust');
world.solid(steward.x, steward.z, 0.6, 0.6, 1.8);
const sentries = [-1, 1].map((side) => {
  const actor = person(side < 0 ? watchman : marshal, side * 5.45, -70.41, Math.PI, 'Forest');
  actor.position.y = 3.65;
  const gun = new T.Group();
  gun.position.set(side * 5.45, 4.96, -69.15);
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
const infected = infectedStarts.map(([x, z], i) => {
  const model = kit.infected[i] || kit[1 + (i % 2)];
  return { actor: person(model, x, z, i * 1.7), hp: 2, windup: 0, next: 0, alert: 0 };
});
const supplies = pickups.map(([type, x, z, y]) => {
  const mesh = lootModel(assets, type);
  mesh.position.add(new T.Vector3(x, y, z));
  scene.add(mesh);
  const marker = new T.Mesh(new T.OctahedronGeometry(0.069), new T.MeshBasicMaterial({ color: 0xffdd85 }));
  marker.position.set(x, y + 0.62, z);
  scene.add(marker);
  return { type, x, z, mesh, marker };
});
let started = false,
  playing = false,
  panel = '',
  clock = 0,
  wakeTime = 0,
  yaw = 0,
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
const vitals = { ...freshVitals(), hunger: 65, thirst: 49 };
const isWeapon = (type) => type === 'crowbar';
const bag = createInventory(() => (backpack ? items[backpack].capacity : pageSize), isWeapon);
const tool = new T.Group();
tool.add(lootModel(assets, 'crowbar', true));
tool.visible = false;
const grip = new T.Quaternion();
function equipWeapon(type) {
  equipped = type;
  tool.visible = !!type;
  el('weapon').textContent = t(type || 'unarmed');
}
const canUse = (type) => !!((items[type]?.heal && health < 100) || canConsume(vitals, items[type]));
function useSupply(index) {
  const type = bag.items[index];
  if (!canUse(type)) return;
  const item = items[type];
  consume(vitals, item);
  health = Math.min(100, health + (item.heal || 0));
  pendingClip = type === 'water' ? 'Drink' : item.hunger ? 'Eat' : 'Bandage';
  bag.remove(index);
  inventory.refreshShortcuts();
  updateHud();
  return t('consumed', t(type));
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
  state: () => ({ survivor, backpack, equipped, wood: 0 }),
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
function target() {
  if (stage === 2 && mainGate.open) return { x: 0, z: gate.z - 4 };
  return objectives[stage]?.[0];
}
function nearby() {
  for (const [i, door] of world.doors.entries()) {
    if (!door.open && distance(p, door.location) < (i === 2 ? 3.9 : 2.55)) {
      return { text: i === 2 && sheltered(p) ? 'Ask to leave' : objectives[i][2], door, i };
    }
  }
  if (distance(p, steward) < 2.9) return { text: 'Speak to Mara', talk: true };
  const item = supplies.find((s) => s.mesh.visible && distance(p, s) < 2.3 && world.visible(p, s));
  return item ? { text: 'Take ' + t(item.type), item } : null;
}
function interact() {
  const action = nearby();
  if (!action) return;
  if (action.door) {
    action.door.open = true;
    sound(160, 0.64, 0.065, 42);
    if (action.i < 2) stage = Math.max(stage, action.i + 1);
    if (action.i === 0)
      speak(
        'Emergency broadcast · 07',
        'Take Laurel Avenue north. Look for the number seven on the water tower.'
      );
    if (action.i === 1)
      speak('Pencil marks on the exit map', '“Street’s overrun. Cut left through Memorial Garden.”');
    if (action.i === 2) {
      entering = !sheltered(p);
      speak('Gate watch', entering ? 'Come straight in. We’ll cover you!' : 'Stay in sight of the towers.');
    }
  } else if (action.talk) {
    stage = 4;
    playCharacterClip(mara, 'Wave', true);
    speak(
      'Mara  /  Waterworks',
      'You came from St. Alden? We cleared that ward last night. Someone just used its radio to ask for you by name.',
      10
    );
  } else {
    const { type, mesh, marker } = action.item;
    if (type === 'smallPack') {
      backpack = type;
      const mount = player.userData.characterRig.harness;
      mount.visible = true;
      positionPack(mount, lootModel(assets, type));
    } else if (!bag.add(type)) return;
    if (isWeapon(type)) equipWeapon(type);
    mesh.visible = marker.visible = false;
    playCharacterClip(player, 'Pickup', true);
    notice(t(type) + '  ·  I  Inventory');
    sound(380, 0.15, 0.035, 550);
  }
  updateHud();
}

const focusPoint = new T.Vector3();
function updateHud() {
  const safe = sheltered(p);
  el('health').textContent = health;
  el('health-bar').value = el('bag-health').value = health;
  for (const id of ['hunger', 'thirst', 'stamina']) el(id).value = vitals[id];
  el('mission').classList.toggle('safe', safe);
  el('district').textContent = safe
    ? 'Waterworks   /   Safe zone'
    : p.z > 8
      ? 'St. Alden Hospital'
      : p.x < -11
        ? 'Memorial Garden'
        : 'Laurel Avenue';
  el('objective').textContent =
    stage === 4
      ? 'Chapter 01 complete'
      : stage === 2 && mainGate.open
        ? 'Get inside the walls'
        : objectives[stage][1];
  const goal = target();
  el('range').textContent = goal
    ? Math.ceil(distance(p, goal)) + ' m    ·    M  Route map'
    : safe
      ? 'You made it inside. Explore the refuge.'
      : 'Outside the walls · M  Route map';
  const action = nearby();
  el('interaction').textContent = action ? 'E   ·   ' + action.text : '';
  const mark = el('waypoint');
  mark.hidden = true;
  if (goal && distance(p, goal) > 3) {
    focusPoint.set(goal.x, stage === 3 ? 2.16 : stage === 2 ? 5.8 : 2.1, goal.z).project(camera);
    if (focusPoint.z < 1 && Math.abs(focusPoint.x) < 0.97 && Math.abs(focusPoint.y) < 0.94) {
      mark.hidden = false;
      mark.style.left = 50 + focusPoint.x * 50 + '%';
      mark.style.top = 50 - focusPoint.y * 50 + '%';
    }
  }
}

function kill(enemy) {
  enemy.hp = 0;
  playCharacterClip(enemy.actor, 'Death', true);
}
function fight(dt) {
  if (!swing) return;
  swing.time += dt;
  if (!swing.hit && swing.time > 0.23) {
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
      prey.hp -= equipped ? 2 : 1;
      prey.windup = 0;
      prey.next = clock + 0.95;
      if (!prey.hp) kill(prey);
      else playCharacterClip(prey.actor, 'Hit', true);
      sound(120, 0.23, 0.09, 36);
    }
  }
  if (swing.time > 0.64) swing = null;
}
function defend() {
  for (const guard of sentries) {
    const { gun, flash, actor } = guard;
    flash.visible = guard.next - clock > 1.02;
    let threat = null,
      range = 18;
    const muzzle = { x: gun.position.x, z: -68.77 };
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
    gun.lookAt(q.x, 1.25, q.z);
    if (clock >= guard.next) {
      guard.next = clock + 1.12;
      flash.visible = true;
      sound(170, 0.29, 0.12, 29);
      kill(threat);
    }
  }
}
function enemies(dt) {
  if (p.z < -48) defend();
  for (const enemy of infected) {
    const { actor } = enemy,
      q = actor.position;
    const d = distance(q, p);
    actor.visible = d < 54;
    if (!actor.visible) continue;
    updateInfectedDetail(actor, d * d);
    if (!enemy.hp) {
      actor.userData.characterRig.mixer.update(dt);
      continue;
    }
    const seen = !sheltered(p) && d < 12 && world.visible(q, p);
    if (seen) enemy.alert = clock + 2.6;
    const chase = !sheltered(p) && clock < enemy.alert;
    let moving = false;
    if (chase && d > 0.01) {
      actor.lookAt(p.x, 0, p.z);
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
      if (seen && d < 1.78 && clock - damageTime > 0.75) {
        damageTime = clock;
        health = Math.max(0, health - 15);
        sound(95, 0.35, 0.08, 43);
        playCharacterClip(player, 'Hit', true);
        if (!health) pause();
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
  pivot.copy(p).y = 1.48;
  direction.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const inside = p.z > 7;
  view.copy(direction).multiplyScalar(inside ? -2.65 : -4.3);
  view.x += Math.cos(yaw) * 0.48;
  view.z -= Math.sin(yaw) * 0.48;
  let length = view.length();
  view.normalize();
  for (let i = 0.1; i < length; i += 0.1) {
    probe.copy(pivot).addScaledVector(view, i);
    if (probe.y < 0.24 || (inside && probe.y > 3.51) || world.blocked(probe.x, probe.z, 0.15, probe.y)) {
      length = Math.max(0.08, i - 0.12);
      break;
    }
  }
  boom = Math.min(length, T.MathUtils.damp(boom, length, 10, dt));
  camera.position.copy(pivot).addScaledVector(view, boom);
  camera.lookAt(probe.copy(camera.position).add(direction));
  player.visible = boom > 0.73;
}
function step(dt) {
  clock += dt;
  if (wakeTime < 4.8) {
    wakeTime += dt;
    const rise = T.MathUtils.smoothstep(wakeTime, 0.4, 3);
    const out = T.MathUtils.smoothstep(wakeTime, 3.15, 4.7);
    player.visible = false;
    camera.position.set(-3.3 + 3.78 * out, 1.04 + rise * 0.57 + 0.22 * out, 32.73 + 1.9 * out);
    camera.lookAt(-3.2 + 3.68 * out, 5.1 - 3.68 * rise - 0.75 * out, 30 - 5 * rise);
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
  const moving = !!(x || z);
  const { running, pace } = advanceVitals(
    vitals,
    dt,
    moving,
    keys.has('ShiftLeft') || keys.has('ShiftRight'),
    false
  );
  const speed = (running ? 5.85 : 3.26) * pace;
  if (moving) {
    const oldX = p.x,
      oldZ = p.z;
    world.move(p, movement.x * speed * dt, movement.z * speed * dt);
    if (clock >= nextFootfall && (p.x !== oldX || p.z !== oldZ)) {
      sound(p.z > 8 ? 142 : 98, 0.077, 0.022, 47);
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
  updateCharacterModel(player, dt, moving, running, 1, false, 0, moving ? speed : 0);
  if (equipped) {
    poseHeldTool(player, swing ? Math.sin(swing.time * 4.9) : 0, 0);
    alignHeldTool(tool, player, player.userData.characterRig.hand, grip);
  }
  fight(dt);
  for (const door of world.doors) door.update(dt);
  if (mainGate.open && entering && p.z < gate.z - 2.25) {
    mainGate.open = false;
    if (stage === 2) {
      stage = 3;
      speak('Gate watch', 'You’re clear. Check in with Mara by the intake desk.');
      playCharacterClip(mara, 'Wave', true);
    }
  }
  if (mainGate.open && !entering && p.z > gate.z + 2.25) mainGate.open = false;
  enemies(dt);
  for (const { actor } of sentries) updateCharacterModel(actor, dt, false);
  if (distance(p, steward) < 10) mara.rotation.y = Math.atan2(steward.x - p.x, steward.z - p.z);
  updateCharacterModel(mara, dt, false);
  for (const item of supplies) {
    item.marker.visible = item.mesh.visible && distance(p, item) < 10;
    item.marker.rotation.y = clock * 2;
  }
  follow(dt);
  if (clock - lastHud > 0.065) {
    lastHud = clock;
    updateHud();
  }
}

function pause() {
  playing = false;
  keys.clear();
  overlay.classList.remove('hidden', 'welcome');
  el('message').textContent = health ? 'The Last Broadcast · Paused' : 'Your watch ended on Laurel Avenue.';
  el('start-label').textContent = health ? 'Resume' : 'Restart chapter';
  el('start').disabled = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
function resume() {
  panel = '';
  menu.classList.add('hidden');
  map.hidden = true;
  inventory.refreshShortcuts();
  renderer.domElement.requestPointerLock()?.catch(pause);
}
function showPanel(name) {
  if (panel === name) return resume();
  panel = name;
  playing = false;
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  menu.classList.toggle('hidden', name !== 'bag');
  map.hidden = name !== 'map';
  if (name === 'bag') {
    menu.classList.add('bag-open');
    inventory.open();
  } else {
    const pin = el('map-pin');
    pin.style.left = ((320 + p.x * 5) / 640) * 100 + '%';
    pin.style.top = ((660 + p.z * 5) / 920) * 100 + '%';
    pin.style.setProperty('--bearing', -yaw + 'rad');
    map.querySelector('button').focus();
  }
}
map.querySelector('button').onclick = resume;
el('start').onclick = () => (health ? resume() : location.reload());
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === renderer.domElement && !panel) {
    playing = true;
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
  if (!playing || wakeTime < 4.8 || e.button !== 0 || swing || sheltered(p)) return;
  swing = { time: 0, hit: false };
  playCharacterClip(player, equipped ? 'Slash' : 'Cross', true);
  sound(190, 0.16, 0.022, 64);
});
document.addEventListener('keydown', (e) => {
  if (!started || (!playing && !panel)) return;
  if (panel === 'bag' && inventory.handleKey(e)) return;
  if (e.code === 'Tab') e.preventDefault();
  if (e.repeat) return;
  if (panel && e.code === 'Escape') return resume();
  if (wakeTime < 4.8) {
    wakeTime = 4.8;
    if (e.code === 'Space') return;
  }
  if (e.code === 'KeyI' || e.code === 'Tab') return showPanel('bag');
  if (e.code === 'KeyM') return showPanel('map');
  if (!playing) return;
  if (e.code === 'KeyL') return world.lighting.toggle();
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  if (e.code === 'Digit5' || e.code === 'Digit6') {
    const type = bag.shortcuts[e.code === 'Digit5' ? 0 : 1];
    if (type) useSupply(bag.items.indexOf(type));
  }
});
document.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

function draw() {
  world.lighting.draw(p);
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
  world.lighting.advance(dt);
  step(dt);
  draw();
}
welcome({
  initial: survivor,
  model: kit[0],
  account: null,
  spawn(choice, model) {
    survivor = choice;
    addCharacterModel(player, model, false);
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
    document.body.classList.add('waking');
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
el('spawn-note').textContent =
  'Chapter 01 · You wake up alone in Ward 3. This story preview is a separate, temporary session.';
el('spawn').firstChild.textContent = 'Begin chapter ';
