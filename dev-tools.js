import './dev-tools.css';
// Only mounted by Vite's development entry point.
export function createDevTools({ limit, places, player, teleport, refill, timber }) {
  const tools = document.querySelector('.map-tools');
  const toggle = document.createElement('button');
  toggle.id = 'dev-toggle';
  toggle.textContent = 'Dev tools · F2';
  const panel = document.createElement('form');
  panel.id = 'dev-panel';
  panel.innerHTML = `
    <output id="dev-position"></output>
    <label>Destination
      <select id="dev-place"><option value="">Custom point</option></select>
    </label>
    <div class="dev-coords">
      <label>X<input id="dev-x" type="number" step="any" required></label>
      <label>Z<input id="dev-z" type="number" step="any" required></label>
    </div>
    <button id="dev-go">Teleport</button>
    <button type="button" id="dev-back">Return to last spot</button>
    <output id="dev-status" role="status"></output>
    <label><input type="checkbox" id="dev-safe"> Ignore bites</label>
    <div class="dev-coords">
      <button type="button" id="dev-heal">Restore</button>
      <button type="button" id="dev-wood">+50 wood</button>
    </div>`;
  tools.querySelector('p').before(toggle, panel);
  const get = id => panel.querySelector('#dev-' + id);
  const x = get('x'), z = get('z'), place = get('place'), status = get('status');
  for (const field of [x, z]) {
    field.min = -limit;
    field.max = limit;
    field.oninput = () => { place.value = ''; preview(); };
  }
  for (const [name] of places) place.add(new Option(name, name));
  let previous, target;
  function preview() {
    target = x.validity.valid && z.validity.valid ? { x: x.valueAsNumber, z: z.valueAsNumber } : null;
    status.value = target ? 'Click the map or enter X and Z.' : 'Use coordinates within ±' + limit + '.';
    tools.dispatchEvent(new Event('preview'));
  }
  function pick(point, name = '') {
    place.value = name;
    x.value = point.x.toFixed(2);
    z.value = point.z.toFixed(2);
    preview();
  }
  function open(enabled) {
    panel.hidden = !enabled;
    toggle.setAttribute('aria-pressed', String(enabled));
    tools.classList.toggle('editing', enabled);
    if (enabled) {
      const p = player.position;
      get('position').value = 'Here  X ' + p.x.toFixed(1) + '  Z ' + p.z.toFixed(1);
      get('back').disabled = !previous;
      pick(p);
    } else {
      target = null;
      tools.dispatchEvent(new Event('preview'));
    }
  }
  function go(point) {
    const origin = player.position.clone();
    if (teleport(point)) previous = origin;
    else status.value = 'No clear landing nearby. Pick another spot.';
  }
  place.onchange = () => pick(places.get(place.value) ?? player.position, place.value);
  toggle.onclick = () => open(panel.hidden);
  panel.onsubmit = event => {
    event.preventDefault();
    if (target) go(places.get(place.value) ?? target);
  };
  get('back').onclick = () => go(previous);
  get('heal').onclick = () => { refill(); status.value = 'Health and needs restored.'; };
  get('wood').onclick = () => { timber(50); status.value = 'Added 50 wood.'; };
  open(false);
  return {
    open, pick,
    get active() { return !panel.hidden; },
    get target() { return target; },
    get protected() { return get('safe').checked; },
  };
}
