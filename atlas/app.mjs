import { createModel, isProtected } from './model.mjs';
import { stops, proposal, names, kinds } from './proposal.mjs';
import { icon } from './symbols.mjs';
import { cartography, center, distance, length, metric, measure, visible, tint } from './draw.mjs';
import { shape } from './terrain.mjs';

const $ = (id) => document.getElementById(id);
const query = (s) => [...document.querySelectorAll(s)];
const mobile = () => matchMedia('(max-width:840px)').matches;
const escapeText = (value) =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const canvas = $('surface'),
  c = canvas.getContext('2d');
const view = { s: 0.1, cx: 0, cz: 0 };
const layers = {
  journey: true,
  roads: true,
  sites: true,
  labels: true,
  districts: true,
  grid: false,
  sketch: false,
};
let model,
  draw,
  width,
  height,
  hits = [],
  selected = '',
  tab = 'story',
  tool = 'select',
  gesture,
  draft = [],
  pointer,
  preview;
let messageTimer,
  saveTimer,
  pending,
  revision = 0,
  dirty = false,
  version = 0,
  offline = false;
const find = (id) => model.data.features.find((f) => f.id === id);
const current = () => find(selected);
const storyRoad = (f) => /^leg-[1-4]$/.test(f.id);
const project = ([x, z]) => [(x - view.cx) * view.s + width / 2, (z - view.cz) * view.s + height / 2];
const unproject = ([x, y]) => [(x - width / 2) / view.s + view.cx, (y - height / 2) / view.s + view.cz];
const clamp = (a, b, c) => Math.max(b, Math.min(a, c));
const rounded = (p) => p.map((m) => clamp(Math.round(m), -3000, 3000));
const pos = (e) => {
  const r = canvas.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};
function toast(msg) {
  $('toast').hidden = false;
  $('toast').textContent = msg;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => ($('toast').hidden = true), 4100);
}
function change(fn) {
  try {
    return fn();
  } catch (err) {
    toast(err.message);
    return false;
  }
}
function report(text, issue = false) {
  $('status').classList.toggle('issue', issue);
  $('status').textContent = text;
}
async function flush() {
  clearTimeout(saveTimer);
  if (pending) {
    await pending;
    if (dirty && !offline) return flush();
    return !dirty;
  }
  if (offline) {
    toast('Cannot sync this draft. Export a copy before reloading.');
    return false;
  }
  if (!dirty && revision) return true;
  const state = model.data,
    serial = version;
  report('Saving…');
  pending = (async () => {
    try {
      const response = await fetch('/plan', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, plan: state }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409 && data.revision !== undefined) offline = true;
        throw Error(data.error || 'Could not save your plan.');
      }
      revision = data.revision;
      dirty = version !== serial;
      report(dirty ? 'Editing…' : 'Saved locally');
      return true;
    } catch (error) {
      report('Unsaved', true);
      toast(error.message + ' Export a backup from the top bar.');
      return false;
    }
  })();
  const ok = await pending;
  pending = null;
  if (ok && dirty) return flush();
  return ok;
}
function changed() {
  version++;
  dirty = true;
  report('Editing…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 530);
  if (selected && !find(selected)) selected = '';
  render();
  invalidate();
}
window.addEventListener('beforeunload', (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = true;
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && dirty) flush();
});
function fit() {
  view.s = Math.min((width - 46) / 6000, (height - 108) / 6000);
  view.cx = 0;
  view.cz = -17 / view.s;
  invalidate();
}
function limit() {
  view.cx = clamp(view.cx, -3000, 3000);
  view.cz = clamp(view.cz, -3000, 3000);
  view.s = clamp(view.s, Math.min((width - 46) / 6000, (height - 108) / 6000), 4);
}
function zoom(factor, anchor = [width / 2, height / 2]) {
  const before = unproject(anchor);
  view.s *= factor;
  limit();
  const after = unproject(anchor);
  view.cx += before[0] - after[0];
  view.cz += before[1] - after[1];
  limit();
  invalidate();
}
function focus(id) {
  const f = find(id);
  if (!f) return;
  let ps = f.points;
  if (stops.includes(id)) ps = find('zone-' + id).points;
  const xs = ps.map((p) => p[0]),
    zs = ps.map((p) => p[1]);
  const x = Math.min(...xs),
    z = Math.min(...zs),
    w = Math.max(...xs) - x,
    h = Math.max(...zs) - z;
  view.cx = x + w / 2;
  view.cz = z + h / 2;
  view.s = Math.min((width - 135) / Math.max(w, 720), (height - 160) / Math.max(h, 680));
  limit();
  invalidate();
}
let paintQueued = false;
function invalidate() {
  if (paintQueued) return;
  paintQueued = true;
  requestAnimationFrame(() => {
    paintQueued = false;
    if (!draw || !width) return;
    const pendingPoints = pointer && draft.length && !gesture ? [...draft, pointer] : draft;
    hits = draw(c, width, height, view, model.data, layers, selected, pendingPoints, preview);
    const length = [10, 20, 50, 100, 200, 500, 1000, 2000].find((v) => v * view.s >= 51) || 2000;
    $('scale').firstElementChild.style.width = length * view.s + 'px';
    $('scale').lastElementChild.textContent = metric(length);
  });
}
function resize() {
  const oldScale = Math.min((width - 46) / 6000, (height - 108) / 6000);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const d = Math.min(devicePixelRatio, 2);
  canvas.width = width * d;
  canvas.height = height * d;
  c.setTransform(d, 0, 0, d, 0, 0);
  if (!oldScale || Math.abs(oldScale - view.s) < 0.001) fit();
  else {
    limit();
    invalidate();
  }
}
function entry(f, note = false) {
  const btn = document.createElement('button');
  btn.className = 'entry';
  btn.innerHTML =
    '<i style="color:' +
    tint(f) +
    '">' +
    icon(f.form === 'line' ? 'route' : f.form === 'area' ? 'area' : f.kind) +
    '</i><span>' +
    escapeText(f.name || 'Unnamed') +
    (note ? '<em>' + escapeText(f.note) + '</em>' : '') +
    '</span>';
  btn.onclick = () => select(f.id, true);
  return btn;
}
function story() {
  const rows = $('stops');
  rows.replaceChildren();
  const roles = ['Wake up in Ward 3', 'First refuge', 'Industrial stronghold', 'Walled city', 'Final refuge'];
  stops.forEach((id, i) => {
    const f = find(id);
    if (i) {
      const road = find('leg-' + i);
      const link = document.createElement('button');
      link.className = 'road';
      link.textContent = measure(road) + '  ·  ' + (road.name || 'Route').slice(0, 22);
      link.onclick = () => select(road.id, true);
      rows.append(link);
    }
    const btn = document.createElement('button');
    btn.className = 'stop';
    btn.innerHTML =
      '<span class="number">' +
      (i ? '0' + i : icon('hospital', 19)) +
      '</span><span><b>' +
      escapeText(f.name || 'Unnamed') +
      '</b><em>' +
      roles[i] +
      '</em></span>' +
      icon('chevron');
    btn.onclick = () => select(id, true);
    rows.append(btn);
  });
}
function places() {
  const list = $('groups');
  list.replaceChildren();
  let total = 0;
  const key = $('find').value.trim().toLowerCase();
  for (const [form, label] of [
    ['pin', 'Places'],
    ['area', 'Districts & terrain'],
    ['line', 'Roads & routes'],
  ]) {
    const rows = model.data.features.filter(
      (f) =>
        f.form === form &&
        (f.name + ' ' + f.kind + ' ' + (names[f.kind] || '') + ' ' + f.note).toLowerCase().includes(key)
    );
    if (!rows.length) continue;
    const heading = document.createElement('small');
    heading.textContent = label + ' · ' + rows.length;
    list.append(heading, ...rows.map((f) => entry(f)));
    total += rows.length;
  }
  if (!total) list.textContent = 'No matches';
}
function inspector() {
  const f = current();
  if (!f) return;
  const main = stops.includes(f.id);
  const kind = Object.hasOwn(names, f.kind) ? names[f.kind] : 'Feature';
  $('heading').innerHTML =
    '<small>' +
    icon(f.form === 'line' ? 'route' : f.form === 'area' ? 'area' : f.kind) +
    ' ' +
    escapeText(kind) +
    '</small>';
  const active = document.activeElement;
  if (active !== $('name')) $('name').value = f.name;
  if (active !== $('note')) $('note').value = f.note;
  const choices = isProtected(f.id) ? [f.kind] : kinds[f.form];
  $('type').replaceChildren(...choices.map((k) => new Option(names[k] || k, k)));
  $('type').value = f.kind;
  $('type').parentElement.hidden = isProtected(f.id);
  $('dimensions').textContent = measure(f);
  $('del').hidden = isProtected(f.id);
  const related = $('related');
  related.replaceChildren();
  const links = main
    ? [
        'zone-' + f.id,
        ...model.data.features
          .filter(
            (t) =>
              storyRoad(t) &&
              t.points.some((p, i) => (i === 0 || i === t.points.length - 1) && distance(p, f.points[0]) < 1)
          )
          .map((t) => t.id),
      ]
    : f.id.startsWith('zone-')
      ? [f.id.slice(5)]
      : [];
  if (links.length) {
    related.innerHTML = '<small>Connected</small>';
    for (const id of links) if (find(id)) related.append(entry(find(id)));
  }
  $('edit-tip').textContent = main
    ? 'Drag the marker to move the settlement and its road connections.'
    : f.form === 'pin'
      ? 'Drag the marker to reposition it.'
      : 'Drag a white point to reshape. Double-click an edge to insert a point, or right-click a point to remove it.' +
        (storyRoad(f) ? ' The ends follow their landmarks.' : ' Drag the selected shape to move it.');
}
function render() {
  const remaining = model.data.features.filter(storyRoad).reduce((d, f) => d + length(f.points), 0);
  $('stats').textContent = '6 × 6 km   /   ' + metric(remaining) + ' story route';
  $('undo').disabled = !draft.length && !model.canUndo;
  $('redo').disabled = !!draft.length || !model.canRedo;
  $('tabs').hidden = !!selected;
  $('intro').hidden = !!selected;
  for (const id of ['story', 'places', 'notes']) $(id).hidden = !!selected || tab !== id;
  $('inspector').hidden = !selected;
  query('[data-tab]').forEach((btn) => btn.classList.toggle('on', btn.dataset.tab === tab));
  if (selected) inspector();
  else if (tab === 'story') story();
  else if (tab === 'places') places();
  else {
    if (document.activeElement !== $('vision')) $('vision').value = model.data.vision;
    $('noted').replaceChildren(
      ...model.data.features.filter((f) => f.note.trim()).map((f) => entry(f, true))
    );
  }
}
function select(id, locate = false) {
  if (id && tool !== 'select') toolMode('select');
  selected = id;
  if (id && document.body.classList.contains('fold') && !mobile()) document.body.classList.remove('fold');
  if (mobile()) document.body.classList.toggle('fold', !id);
  if (id) {
    const f = find(id);
    if (f.form === 'line') layers[storyRoad(f) ? 'journey' : 'roads'] = true;
    if (f.form === 'area') layers.districts = true;
    if (f.form === 'pin' && !stops.includes(id)) layers.sites = true;
    for (const input of query('[data-layer]')) input.checked = layers[input.dataset.layer];
    if (locate) focus(id);
    $('inspector').scrollTop = 0;
  }
  render();
  invalidate();
}
function tabs() {
  query('[data-tab]').forEach(
    (btn) =>
      (btn.onclick = () => {
        tab = btn.dataset.tab;
        selected = '';
        render();
        invalidate();
      })
  );
  $('find').oninput = places;
  $('panel').onclick = () => document.body.classList.toggle('fold');
  $('back').onclick = () => {
    selected = '';
    render();
    invalidate();
  };
  $('locate').onclick = () => {
    focus(selected);
    if (mobile()) document.body.classList.add('fold');
  };
  $('del').onclick = () => change(() => model.remove(selected));
  for (const field of ['name', 'note', 'vision']) {
    $(field).oninput = () =>
      change(() =>
        field === 'vision'
          ? model.setVision($(field).value)
          : model.update(selected, { [field]: $(field).value })
      );
  }
  $('type').onchange = () => change(() => model.update(selected, { kind: $('type').value }));
  const labels = {
    journey: 'Story road',
    sites: 'Landmarks',
    roads: 'Local routes',
    districts: 'Districts',
    labels: 'Names',
    grid: 'Grid',
    sketch: 'Your sketch',
  };
  for (const [id, title] of Object.entries(labels)) {
    const label = document.createElement('label'),
      input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.layer = id;
    input.checked = layers[id];
    input.onchange = () => {
      layers[id] = input.checked;
      if (current() && !visible(current(), layers)) select('');
      invalidate();
    };
    label.append(input, title);
    $('layers').append(label);
  }
  function layerPanel(open) {
    $('toggle').setAttribute('aria-expanded', String(open));
    $('layers').hidden = !open;
  }
  layerPanel(innerHeight > 735);
  $('toggle').onclick = () => layerPanel($('layers').hidden);
}

function edge(q, ps, loop = false) {
  let best = Infinity,
    index = 0;
  for (let i = 0; i < ps.length - (loop ? 0 : 1); i++) {
    const [x, y] = ps[i],
      b = ps[(i + 1) % ps.length],
      u = b[0] - x,
      v = b[1] - y;
    const t = clamp(((q[0] - x) * u + (q[1] - y) * v) / (u * u + v * v || 1), 0, 1);
    const d = distance(q, [x + t * u, y + t * v]);
    if (d < best) {
      best = d;
      index = i + 1;
    }
  }
  return { dist: best, index };
}
function hit(q) {
  const fs = model.data.features.filter((f) => visible(f, layers));
  const f = current();
  if (f && f.form !== 'pin') {
    const v = f.points.findIndex((p) => distance(project(p), q) < 8);
    if (v >= 0 && !(storyRoad(f) && (v === 0 || v === f.points.length - 1))) return { id: f.id, v };
  }
  const pin = fs.find(
    (f) => f.form === 'pin' && distance(project(f.points[0]), q) < (stops.includes(f.id) ? 19 : 14)
  );
  if (pin) return { id: pin.id, marker: true };
  const label = hits.find((b) => q[0] >= b.x && q[0] < b.x + b.w && q[1] >= b.y && q[1] < b.y + b.h);
  if (label) return { id: label.id };
  let min = 7,
    id = '';
  for (const f of fs.filter((f) => f.form === 'line')) {
    const { dist } = edge(q, f.points.map(project));
    if (dist < min) {
      min = dist;
      id = f.id;
    }
  }
  if (id) return { id };
  for (const area of fs.filter((f) => f.form === 'area').reverse()) {
    const p = shape(area.points.map(project), true);
    if (c.isPointInPath(p, (q[0] * canvas.width) / width, (q[1] * canvas.height) / height))
      return { id: area.id };
  }
  return {};
}
function toolMode(next) {
  tool = next;
  draft = [];
  pointer = null;
  preview = null;
  gesture = null;
  if (next !== 'select') selected = '';
  if (mobile()) document.body.classList.add('fold');
  query('[data-tool]').forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.tool === tool);
    btn.setAttribute('aria-pressed', String(btn.dataset.tool === tool));
  });
  canvas.style.cursor = tool === 'select' ? 'grab' : 'crosshair';
  action();
  render();
  invalidate();
}
function action() {
  const ruler = tool === 'ruler',
    n = tool === 'area' ? 3 : 2;
  $('action').hidden = tool === 'select';
  $('redo').disabled = !!draft.length || !model.canRedo;
  $('rewind').hidden = !draft.length;
  $('finish').hidden = tool === 'pin';
  $('finish').disabled = draft.length < n;
  $('finish').textContent = ruler ? 'Clear' : 'Finish';
  $('undo').disabled = !draft.length && !model.canUndo;
  $('action').firstElementChild.textContent =
    tool === 'pin'
      ? 'Click to add a place'
      : draft.length
        ? draft.length +
          ' points  ·  ' +
          (tool === 'area' && draft.length >= 3
            ? measure({ form: 'area', points: draft })
            : metric(length(draft)))
        : ruler
          ? 'Mark points to measure'
          : tool === 'line'
            ? 'Mark points or drag a route'
            : 'Mark corners or trace an area';
}
function finish() {
  if (tool === 'ruler') {
    draft = [];
    action();
    invalidate();
    return;
  }
  if (draft.length < (tool === 'area' ? 3 : tool === 'pin' ? 1 : 2)) return;
  const id = 'u-' + crypto.randomUUID();
  const label = { line: 'New road', area: 'New district', pin: 'New place' }[tool];
  const ok = change(() =>
    model.add({ id, kind: kinds[tool][0], name: label, form: tool, points: draft, note: '' })
  );
  if (!ok) return;
  toolMode('select');
  select(id);
  $('name').focus();
  $('name').select();
}
function addPoint(q) {
  const point = unproject(q);
  if (point.some((v) => Math.abs(v) > 3000)) {
    toast('Place ideas inside the dashed county boundary.');
    return;
  }
  if (tool === 'area' && draft.length >= 3 && distance(project(draft[0]), q) < 11) {
    finish();
    return;
  }
  if (!draft.length || distance(draft.at(-1), point) > 1) draft.push(rounded(point));
  if (tool === 'pin') finish();
  else {
    action();
    invalidate();
  }
}
function applyZoom(f) {
  zoom(f);
  if (mobile()) document.body.classList.add('fold');
}
function tools() {
  query('[data-tool]').forEach((btn) => (btn.onclick = () => toolMode(btn.dataset.tool)));
  $('plus').onclick = () => applyZoom(1.45);
  $('minus').onclick = () => applyZoom(1 / 1.45);
  $('fit').onclick = fit;
  $('finish').onclick = finish;
  $('cancel').onclick = () => toolMode('select');
  $('rewind').onclick = () => {
    draft.pop();
    action();
    invalidate();
  };
  $('undo').onclick = () => (draft.length ? $('rewind').click() : model.undo());
  $('redo').onclick = () => model.redo();
  let space = false;
  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input,textarea,select') || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z' || k === 'y') {
        e.preventDefault();
        $(e.shiftKey || k === 'y' ? 'redo' : 'undo').click();
      }
      return;
    }
    if (k === ' ') space = true;
    if (k === 'escape') {
      if (tool === 'select') select('');
      else toolMode('select');
    }
    if (k === 'enter' && draft.length) {
      e.preventDefault();
      finish();
    }
    if (k === 'delete' && current() && !isProtected(selected)) model.remove(selected);
    const shortcuts = { v: 'select', p: 'pin', r: 'line', a: 'area', m: 'ruler' };
    if (Object.hasOwn(shortcuts, k)) toolMode(shortcuts[k]);
    if (k === 'f') fit();
    if (k === '+' || k === '=') applyZoom(1.4);
    if (k === '-') applyZoom(1 / 1.4);
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') space = false;
  });
  window.addEventListener('blur', () => (space = false));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(clamp(-e.deltaY * 0.0025, -0.5, 0.5)), pos(e));
    },
    { passive: false }
  );
  const touches = new Map();
  let pinch;
  canvas.onpointerdown = (e) => {
    if (e.button === 2) return;
    const q = pos(e);
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, q);
      if (touches.size === 2) {
        const pair = [...touches.values()];
        pinch = { d: distance(...pair), at: center(pair) };
        gesture = null;
        preview = null;
        return;
      }
    }
    const pan = space || e.button === 1 || e.shiftKey;
    const target = pan || tool !== 'select' ? {} : hit(q);
    const moving =
      target.marker || target.v != null || (target.id === selected && current() && !storyRoad(current()));
    gesture = {
      q,
      pid: e.pointerId,
      x: view.cx,
      z: view.cz,
      pan,
      hit: target,
      drag: false,
      mode: pan
        ? 'pan'
        : tool !== 'select'
          ? tool === 'line' || tool === 'area'
            ? 'draw'
            : 'pan'
          : moving
            ? 'move'
            : 'pan',
    };
  };
  canvas.onpointermove = (e) => {
    const q = pos(e),
      p = unproject(q);
    $('coords').textContent = 'X ' + Math.round(p[0]) + '   Z ' + Math.round(p[1]);
    if (touches.has(e.pointerId)) touches.set(e.pointerId, q);
    if (pinch && touches.size === 2) {
      const pair = [...touches.values()],
        at = center(pair),
        d = distance(...pair);
      if (d && pinch.d) zoom(d / pinch.d, pinch.at);
      view.cx -= (at[0] - pinch.at[0]) / view.s;
      view.cz -= (at[1] - pinch.at[1]) / view.s;
      limit();
      pinch = { d, at };
      return;
    }
    const g = gesture;
    if (!g) {
      if (tool === 'select') canvas.style.cursor = hit(q).id ? 'pointer' : 'grab';
      if (draft.length) {
        pointer = p;
        invalidate();
      }
      return;
    }
    if (e.pointerId !== g.pid || (!g.drag && distance(g.q, q) < 5)) return;
    const dx = Math.round((q[0] - g.q[0]) / view.s),
      dz = Math.round((q[1] - g.q[1]) / view.s);
    if (g.mode === 'pan') {
      view.cx = g.x - dx;
      view.cz = g.z - dz;
      limit();
      canvas.style.cursor = 'grabbing';
    } else if (g.mode === 'draw') {
      if (!g.drag) {
        if (unproject(g.q).some((v) => Math.abs(v) > 3000)) {
          gesture = null;
          toast('Start inside the dashed boundary.');
          return;
        }
        addPoint(g.q);
      }
      if (tool === 'select') return;
      if (!draft.length || distance(project(draft.at(-1)), q) > 17) draft.push(rounded(p));
      pointer = p;
      action();
    } else {
      const { id, v } = g.hit,
        f = find(id);
      const points = f.points.map(([x, z], i) => (v == null || v === i ? rounded([x + dx, z + dz]) : [x, z]));
      preview = new Map([[id, { ...f, points }]]);
      g.patch = { points, dx, dz };
      canvas.style.cursor = 'grabbing';
    }
    g.drag = true;
    invalidate();
  };
  function lift(e, cancel = false) {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    if (!gesture || gesture.pid !== e.pointerId) return;
    const q = pos(e),
      g = gesture;
    gesture = null;
    preview = null;
    pointer = null;
    canvas.style.cursor = tool === 'select' ? 'grab' : 'crosshair';
    invalidate();
    if (cancel || g.pan) return;
    if (g.drag) {
      if (g.mode === 'move') {
        const { id, v } = g.hit;
        change(() =>
          v == null ? model.move(id, g.patch.dx, g.patch.dz) : model.update(id, { points: g.patch.points })
        );
        select(id);
      } else if (g.mode === 'draw') {
        addPoint(q);
        if (tool !== 'select') finish();
      }
      return;
    }
    if (tool === 'select') select(g.hit.id || '');
    else addPoint(q);
  }
  canvas.onpointerup = (e) => lift(e);
  canvas.onpointercancel = (e) => lift(e, true);
  canvas.onpointerleave = () => {
    pointer = null;
    $('coords').textContent = '';
    invalidate();
  };
  canvas.oncontextmenu = (e) => {
    e.preventDefault();
    const f = current(),
      v = hit(pos(e)).v;
    if (v == null || !f || f.points.length <= (f.form === 'line' ? 2 : 3)) return;
    change(() => model.update(f.id, { points: f.points.filter((_, i) => i !== v) }));
  };
  canvas.ondblclick = (e) => {
    const f = current();
    if (!f || f.form === 'pin' || tool !== 'select') return;
    const q = pos(e),
      ps = f.points.map(project),
      { dist, index } = edge(q, ps, f.form === 'area');
    if (dist > 8 || ps.some((p) => distance(p, q) < 7)) return;
    const points = f.points.slice();
    points.splice(index, 0, rounded(unproject(q)));
    change(() => model.update(f.id, { points }));
  };
}

function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function exportMap() {
  const out = document.createElement('canvas');
  out.width = out.height = 2400;
  const g = out.getContext('2d');
  g.scale(2.5, 2.5);
  draw(g, 960, 960, { s: 0.14, cx: 0, cz: 0 }, model.data, layers, '', [], null, true);
  g.fillStyle = '#0c191cf2';
  g.fillRect(0, 0, 960, 54);
  g.fillRect(0, 906, 960, 54);
  g.fillStyle = '#ffcf80';
  g.font = 'bold 14px "Segoe UI"';
  g.letterSpacing = '2px';
  g.fillText('LAST WATCH', 26, 33);
  g.letterSpacing = '0px';
  g.fillStyle = '#fff4d8';
  g.font = 'bold 26px Georgia';
  g.textAlign = 'center';
  g.fillText('Blackwood County', 480, 36);
  g.font = '600 14px "Segoe UI"';
  g.textAlign = 'right';
  g.fillText('N  ↑', 932, 33);
  g.fillText('1 km', 780, 938);
  g.fillRect(792, 932, 140, 2);
  g.fillRect(792, 926, 2, 7);
  g.fillRect(930, 926, 2, 7);
  g.textAlign = 'left';
  g.fillText($('stats').textContent, 26, 938);
  out.toBlob(
    (blob) => (blob ? download(blob, 'blackwood-county.png') : toast('Map export failed.')),
    'image/png'
  );
}
function files() {
  $('files').onclick = () => $('exporting').showModal();
  query('dialog .x').forEach((button) => (button.onclick = () => button.closest('dialog').close()));
  $('png').onclick = () => {
    $('exporting').close();
    exportMap();
  };
  $('json').onclick = () => {
    $('exporting').close();
    download(
      new Blob([JSON.stringify(model.data, null, 2)], { type: 'application/json' }),
      'blackwood-plan.json'
    );
  };
  $('import').onclick = () => $('upload').click();
  $('upload').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = '';
    $('exporting').close();
    try {
      if (f.size > 8 * 1024 * 1024) throw Error('Choose a smaller plan file.');
      const doc = JSON.parse(await f.text());
      model.replace(doc.plan ?? doc);
      $('find').value = '';
      selected = '';
      toolMode('select');
      fit();
      toast('Plan loaded. Undo to restore your last draft.');
    } catch (error) {
      toast(error.message);
    }
  };
  $('review').onclick = async () => {
    if (draft.length) {
      toast('Finish or cancel the current drawing first.');
      return;
    }
    if (!(await flush())) return;
    $('handoff').value =
      'Please review revision ' +
      revision +
      ' of my Blackwood County map in assets/local/blackwood-plan.json, including the routes and notes.';
    $('ready').showModal();
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('handoff').value);
      $('ready').close();
      toast('Copied. Paste the message into chat.');
    } catch {
      $('handoff').select();
      toast('Use Ctrl+C to copy the selected message.');
    }
  };
}
async function init() {
  query('[data-icon]').forEach((n) => (n.innerHTML = icon(n.dataset.icon)));
  if (mobile()) document.body.classList.add('fold');
  try {
    const response = await fetch('/plan');
    if (!response.ok) throw Error('Plan unavailable.');
    const doc = await response.json();
    model = createModel(proposal, doc.plan);
    revision = doc.revision;
    report(revision ? 'Saved locally' : 'Local draft');
  } catch {
    offline = true;
    model = createModel(proposal);
    report('Offline', true);
    toast('Saved draft unavailable. Showing the proposal. Export changes before leaving.');
  }
  model.subscribe(changed);
  tabs();
  tools();
  files();
  draw = cartography();
  resize();
  new ResizeObserver(resize).observe(canvas);
  toolMode('select');
  requestAnimationFrame(() => ($('loading').hidden = true));
}
init().catch((error) => {
  $('loading').textContent = 'Map unavailable. ' + error.message;
  console.error(error);
});
