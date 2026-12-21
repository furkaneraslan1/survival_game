import './story-dev.css';
import { checkpoints, places, devActions } from './story-dev-actions.js';
import { items } from './item-catalog.js';
import { t } from './language.js';
import { freshVitals } from './survival.js';
import { distance } from './story-route.mjs';

const tabs = [
  ['Survivor', 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0'],
  ['Travel', 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M16 8l-2 6-6 2 2-6z'],
  ['Infected', 'M3 12a9 9 0 1 1 18 0q0 4-4 5v4H7v-4q-4-1-4-5 M8 11v2m8-2v2m-6 6v2m4-2v2'],
  [
    'World',
    'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  ],
];
const toggle = (key, name) =>
  '<button class="dev-toggle" data-flag="' + key + '" aria-pressed="false">' + name + '</button>';
const button = (key, name, style = '') =>
  '<button data-cmd="' + key + '" class="' + style + '">' + name + '</button>';
const row = (...children) => '<div class="dev-row">' + children.join('') + '</div>';
const chips = (places, key) =>
  '<div class="dev-chips">' + places.map(([name], i) => button(key + i, name)).join('') + '</div>';
const options = (entries) =>
  entries.map(([key, name]) => '<option value="' + key + '">' + name + '</option>').join('');
const coord = (axis) =>
  '<label>' +
  axis +
  '<input type="number" step="any" min="-2999" max="2999" required id="tools-' +
  axis +
  '"></label>';

export function createStoryDev(game) {
  const { p, fleet, watch, vitals, infected, world, renderer } = game;
  const flags = { speed: 1 };
  let modified = false;
  const tag = document.createElement('div'),
    stats = document.createElement('div');
  tag.id = 'story-dev-tag';
  tag.textContent = 'F2  Dev tools';
  stats.id = 'story-stats';
  stats.hidden = true;
  const pause = document.createElement('button');
  pause.id = 'story-dev-pause';
  pause.textContent = 'Developer tools   ·   F2';
  pause.onclick = game.show;
  document.getElementById('start').after(pause);
  const dialog = document.createElement('dialog');
  dialog.id = 'story-tools';
  dialog.setAttribute('aria-labelledby', 'tools-title');
  document.body.append(dialog, stats, tag);
  function change() {
    if (modified) return;
    modified = true;
    tag.dataset.modified = dialog.dataset.modified = '';
    dialog.querySelector('.dev-code').textContent = 'Test run · Saves off';
    tag.textContent = 'F2  Test run · Saves off';
    document.getElementById('profile-save').hidden = true;
    document.getElementById('profile-status').textContent =
      'Developer session · Reload to return to normal play';
  }
  const action = devActions(game, flags);
  const car = fleet.vehicles[0],
    quad = fleet.vehicles[1];
  dialog.innerHTML = `
    <header>
      <div><small>Blackwood County &nbsp; / &nbsp; Story</small><h2 id="tools-title">Developer tools</h2></div>
      <div class="dev-code">Local build · Paused</div>
    </header>
    <nav aria-label="Tool categories">${tabs.map(([name, path], i) => '<button data-tab="' + i + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>' + name + '</button>').join('')}</nav>
    <div class="dev-body">
      <section>
        <div class="dev-stack">
          <h3>Player overrides</h3>
          ${toggle('god', 'God mode')}
          ${toggle('endless', 'Unlimited stamina, food & water')}
          ${toggle('ghost', 'Invisible to infected')}
          ${toggle('lethal', 'One-hit melee kills')}
          <label>Movement speed<select id="tools-speed">${options([1, 2, 4, 8].map((n) => [n, n + '×' + (n === 1 ? '   Normal' : '')]))}</select></label>
        </div>
        <div class="dev-stack">
          <h3>Health & inventory</h3>
          <div class="dev-meta" id="tools-vitals"></div>
          ${row(button('restore', 'Restore all', 'dev-primary'), button('hurt', '−25 HP'))}
          ${row(button('kit', 'Survival kit'), button('wood', '+100 wood'))}
          <label>Give item<select id="tools-item">${options(
            Object.keys(items)
              .map((id) => [id, t(id)])
              .sort((a, b) => a[1].localeCompare(b[1]))
          )}</select></label>
          ${row(button('give', 'Give one'), button('stack', 'Give ×10'))}
        </div>
      </section>
      <section hidden>
        <div class="dev-stack">
          <h3>Chapter 01 · Jump to scene</h3>
          ${chips(checkpoints, 'scene')}
          <p>Sets the objective and doors for that scene. Your gear and pickups stay as they are.</p>
          ${button('parcel', 'Take the sealed pharmacy case')}
        </div>
        <div class="dev-stack">
          <h3>Travel · Keep current objective</h3>
          ${chips(places, 'place')}
          ${row(coord('X'), coord('Z'))}
          ${row(button('go', 'Teleport', 'dev-primary'), button('back', 'Go back'))}
          ${toggle('flight', 'Fly through walls')}
          <p>Shift-click the county map to pick a point. Fly with WASD, Space up, C down and Shift to boost.</p>
        </div>
      </section>
      <section hidden>
        <div class="dev-stack">
          <h3>Encounter controls</h3>
          <div id="tools-count" class="dev-meta"></div>
          ${toggle('frozen', 'Freeze infected & guards')}
          ${toggle('ghost', 'Invisible to infected')}
          ${toggle('lethal', 'One-hit melee kills')}
          ${button('clear', 'Clear infected within 50 m')}
        </div>
        <div class="dev-stack">
          <h3>Spawn ahead</h3>
          <label>Infected type<select id="tools-kind">${options([...action.kinds.keys()].map((k) => [k, k[0].toUpperCase() + k.slice(1)]))}</select></label>
          ${row(button('one', 'Spawn one', 'dev-primary'), button('group', 'Spawn five'))}
          <p>Uses clear ground in front of you. Refuges stay protected. Freeze first to stage an encounter.</p>
          ${toggle('god', 'God mode')}
        </div>
      </section>
      <section hidden>
        <div class="dev-stack">
          <h3>Lighting & diagnostics</h3>
          <label>Time of day &nbsp; <strong id="tools-clock"></strong><input type="range" min="0" max="1439" id="tools-time"></label>
          ${row(button('dawn', 'Dawn'), button('noon', 'Noon'), button('night', 'Night'))}
          ${toggle('stopTime', 'Freeze time of day')}
          ${toggle('stats', 'Performance overlay · F3')}
          ${toggle('hideHud', 'Hide HUD · F4')}
          <div class="dev-meta" id="tools-coords"></div>
          ${button('copy', 'Copy coordinates')}
        </div>
        <div class="dev-stack">
          <h3>Ranger</h3>
          <div id="tools-car" class="dev-meta"></div>
          ${row(button('repair', 'Full repair'), button('dent', '−25 condition'))}
          ${row(button('toCar', 'Go to Ranger'), button('car', 'Bring here'))}
          <h3>Marshstalker</h3>
          ${row(button('toQuad', 'Go to ATV'), button('quad', 'Bring here'))}
          <p>Stand on open ground outside a refuge to bring a vehicle here.</p>
        </div>
      </section>
    </div>
    <footer><output aria-live="polite"></output>${button('resume', 'Resume <kbd>F2</kbd>')}</footer>`;
  const get = (id) => dialog.querySelector('#tools-' + id);
  const output = dialog.querySelector('output');
  const message = (text, error = false) => {
    output.textContent = text;
    output.toggleAttribute('data-error', error);
  };
  const time = () => Math.floor(watch.hour * 60);
  const coords = () => 'X ' + p.x.toFixed(1) + '   Y ' + p.y.toFixed(1) + '   Z ' + p.z.toFixed(1);
  function fill(point) {
    get('X').value = point.x.toFixed(2);
    get('Z').value = point.z.toFixed(2);
  }
  function refresh() {
    const { health, kills } = game.read();
    get('vitals').textContent =
      'HP ' + health + '   ·   Wood ' + game.camp.wood + '   ·   Items ' + game.bag.items.length;
    get('count').textContent =
      infected.filter((e) => e.hp && distance(e.actor.position, p) <= 50).length +
      ' within 50 m   ·   ' +
      kills +
      ' kills';
    get('coords').textContent = coords();
    get('car').textContent =
      'Condition ' + car.condition + '%   ·   ' + Math.round(distance(p, car.root.position)) + ' m away';
    get('time').value = time();
    get('clock').textContent = [Math.floor(time() / 60), time() % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
    dialog.querySelector('[data-cmd=back]').disabled = !action.canReturn;
    for (const b of dialog.querySelectorAll('[data-flag]'))
      b.setAttribute('aria-pressed', !!flags[b.dataset.flag]);
    dialog.querySelector('[data-cmd=stack]').disabled = !!items[get('item').value].capacity;
  }
  function tab(index) {
    dialog.querySelectorAll('[data-tab]').forEach((b, i) => b.setAttribute('aria-pressed', i === index));
    dialog.querySelectorAll('section').forEach((s, i) => (s.hidden = i !== index));
    dialog.querySelector('.dev-body').scrollTop = 0;
  }
  tab(0);
  get('item').value = 'medkit';
  get('item').onchange = refresh;
  function setTime(mins) {
    watch.restore({ ...watch.save(), hour: mins / 60 });
    watch.draw(p, fleet.driving);
    return 'Time of day updated.';
  }
  const commands = {
    restore: action.restore,
    hurt() {
      game.health(Math.max(1, game.read().health - 25));
      return 'Health reduced.';
    },
    wood() {
      game.camp.gather(100);
      return 'Added 100 wood.';
    },
    kit: () => action.stock(['largePack', 'axe', 'crowbar', 'medkit', 'water', 'food', 'bandage', 'salvage']),
    give: () => action.stock([get('item').value]),
    stack: () => action.stock(Array(10).fill(get('item').value)),
    parcel() {
      game.giveParcel();
      return 'Case ready to deliver to Mara.';
    },
    go: () => action.go({ x: get('X').valueAsNumber, z: get('Z').valueAsNumber }),
    back: action.back,
    clear: action.clearEnemies,
    one: () => action.spawnGroup(get('kind').value, 1),
    group: () => action.spawnGroup(get('kind').value, 5),
    dawn: () => setTime(372),
    noon: () => setTime(720),
    night: () => setTime(1320),
    repair() {
      car.setCondition(100);
      return 'Ranger repaired.';
    },
    dent() {
      car.setCondition(car.condition - 25);
      return 'Ranger condition reduced.';
    },
    car: () => action.summon(car),
    quad: () => action.summon(quad),
    toCar: () => action.nearVehicle(car),
    toQuad: () => action.nearVehicle(quad),
  };
  checkpoints.forEach(
    ([, point, yaw, stage], i) => (commands['scene' + i] = () => action.go(point, yaw, stage))
  );
  places.forEach(([, point], i) => (commands['place' + i] = () => action.go(point)));
  function run(fn) {
    try {
      const result = fn();
      change();
      document.body.classList.toggle('dev-flying', !!flags.flight);
      tag.textContent = flags.flight
        ? 'FLIGHT   ·   Space / C   ·   Shift   ·   F2 to land'
        : 'F2  Test run · Saves off';
      game.refresh();
      refresh();
      message(result || 'Updated for this test run.');
    } catch (error) {
      message(error.message, true);
    }
  }
  function statsToggle() {
    start = frames = 0;
    flags.stats = !flags.stats;
    stats.hidden = !flags.stats;
    if (flags.stats) stats.textContent = coords();
    refresh();
  }
  function hideHud() {
    flags.hideHud = !flags.hideHud;
    document.body.classList.toggle('dev-hide-hud', flags.hideHud);
    refresh();
  }
  function close() {
    dialog.close();
    game.close();
  }
  function open() {
    refresh();
    fill(p);
    message(
      modified
        ? 'Saving is off for this run. Reload to return to normal play.'
        : 'Using a cheat turns off saving until reload.'
    );
    dialog.showModal();
    dialog.querySelector('[data-tab][aria-pressed=true]').focus();
  }
  function pick(point) {
    tab(1);
    fill(point);
    message('Map point selected. Press Teleport to travel.');
    dialog.querySelector('[data-cmd=go]').focus();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  dialog.onclick = async (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { cmd, flag, tab: index } = button.dataset;
    if (index !== undefined) return tab(Number(index));
    if (cmd === 'resume') return close();
    if (cmd === 'copy') {
      try {
        await navigator.clipboard.writeText(coords());
        message('Coordinates copied.');
      } catch {
        message(coords());
      }
      return;
    }
    if (flag === 'stats') return statsToggle();
    if (flag === 'hideHud') return hideHud();
    if (flag === 'flight') return run(action.flight);
    if (flag)
      return run(() => {
        flags[flag] = !flags[flag];
        if (flags.endless) Object.assign(vitals, freshVitals());
        return button.textContent + (flags[flag] ? ' on.' : ' off.');
      });
    if (cmd) run(commands[cmd]);
  };
  get('speed').onchange = () =>
    run(() => {
      flags.speed = Number(get('speed').value);
      return 'Movement speed updated.';
    });
  get('time').oninput = () => run(() => setTime(get('time').valueAsNumber));
  let start = 0,
    frames = 0;
  function sample(now) {
    if (!flags.stats) return;
    if (!start || now - start > 1500) {
      start = now;
      frames = 0;
      return;
    }
    frames++;
    if (now - start < 450) return;
    const { calls, triangles } = renderer.info.render;
    stats.textContent =
      Math.round((1000 * frames) / (now - start)) +
      ' FPS   ' +
      calls +
      ' draws   ' +
      Math.round(triangles / 1000) +
      'k triangles   ' +
      world.stream.loaded +
      ' tiles\n' +
      coords();
    start = now;
    frames = 0;
  }
  return {
    open,
    close,
    pick,
    flags,
    stats: statsToggle,
    hideHud,
    sample,
    fly: action.fly,
    get modified() {
      return modified;
    },
  };
}
