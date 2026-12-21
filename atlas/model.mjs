const anchors = ['hospital', 'first', 'second', 'third', 'final'];
const required = new Map();
for (const [i, id] of anchors.entries()) {
  required.set(id, 'pin');
  required.set('zone-' + id, 'area');
  if (i) required.set('leg-' + i, 'line');
}

export const isProtected = id => required.has(id);
const bounds = id => required.get(id) === 'area' ? 4200 : 3000;
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const nonempty = s => typeof s === 'string' && s.trim().length > 0;

function checkFeature(f) {
  if (!nonempty(f?.id) || !nonempty(f.kind) || typeof f.note !== 'string' || typeof f.name !== 'string') {
    throw new Error('Each feature needs an ID, kind, name and note.');
  }
  const { id, form, points } = f;
  if (!['pin', 'line', 'area'].includes(form) || (required.has(id) && required.get(id) !== form)) {
    throw new Error('Invalid shape type for ' + id);
  }
  if (!Array.isArray(points) || (form === 'pin' ? points.length !== 1 : points.length < (form === 'line' ? 2 : 3))) {
    throw new Error('Invalid point count for ' + id);
  }
  for (const p of points) {
    if (!Array.isArray(p) || p.length !== 2 ||
        !Number.isFinite(p[0]) || !Number.isFinite(p[1]) ||
        Math.max(Math.abs(p[0]), Math.abs(p[1])) > bounds(id)) {
      throw new Error('Invalid or out-of-bounds coordinates for ' + id);
    }
  }
}

// Shared by storage and editor. Never repair an imported plan silently.
export function validatePlan(doc) {
  if (!Array.isArray(doc?.features) || typeof doc.vision !== 'string') {
    throw new Error('Expected a map plan with features and a vision.');
  }
  const byId = new Map();
  for (const feature of doc.features) {
    checkFeature(feature);
    if (byId.has(feature.id)) throw new Error('Duplicate map ID: ' + feature.id);
    byId.set(feature.id, feature);
  }
  for (const id of required.keys()) {
    if (!byId.has(id)) throw new Error('Missing story feature: ' + id);
  }
  for (let i = 1; i < anchors.length; i++) {
    const points = byId.get('leg-' + i).points;
    if (!same(points[0], byId.get(anchors[i-1]).points[0]) ||
        !same(points.at(-1), byId.get(anchors[i]).points[0])) {
      throw new Error('Story route ' + i + ' must connect its two landmarks.');
    }
  }
  return doc;
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

function reconnect(features) {
  const byId = new Map(features.map(f => [f.id, f]));
  for (let i = 1; i < anchors.length; i++) {
    const points = byId.get('leg-' + i).points;
    points[0] = [...byId.get(anchors[i-1]).points[0]];
    points[points.length - 1] = [...byId.get(anchors[i]).points[0]];
  }
}

// Use one delta for the whole group. Clamping individual vertices would
// distort areas and change the offset of a pin from its settlement boundary.
function translate(features, id, dx, dz) {
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) throw new Error('Invalid movement.');
  const anchor = anchors.find(a => id === a || id === 'zone-' + a);
  const group = features.filter(f => anchor ? f.id === anchor || f.id === 'zone-' + anchor : f.id === id);
  for (const f of group) {
    const limit = bounds(f.id);
    const movable = required.get(f.id) === 'line' ? f.points.slice(1, -1) : f.points;
    for (const [x, z] of movable) {
      dx = Math.max(-limit - x, Math.min(dx, limit - x));
      dz = Math.max(-limit - z, Math.min(dz, limit - z));
    }
  }
  // Snap tiny floating-point overshoots at the outermost boundary.
  for (const f of group) {
    const limit = bounds(f.id);
    const snap = n => Math.max(-limit, Math.min(n, limit));
    f.points = f.points.map(([x, z]) => [snap(x + dx), snap(z + dz)]);
  }
  reconnect(features);
}

export function createModel(defaults, saved = null) {
  let doc = freeze(structuredClone(validatePlan(saved ?? defaults)));
  const past = [], future = [], listeners = new Set();
  function publish(next) {
    doc = next;
    for (const listener of listeners) listener(doc);
    return true;
  }
  function commit(next) {
    validatePlan(next);
    if (JSON.stringify(doc) === JSON.stringify(next)) return false;
    freeze(next);
    past.push(doc);
    if (past.length > 80) past.shift();
    future.length = 0;
    return publish(next);
  }
  return {
    get data() { return doc; },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    undo() {
      if (!past.length) return false;
      future.push(doc);
      return publish(past.pop());
    },
    redo() {
      if (!future.length) return false;
      past.push(doc);
      return publish(future.pop());
    },
    setVision(vision) { return commit({ ...doc, vision }); },
    replace(plan) { return commit(structuredClone(plan)); },
    add(feature) {
      return commit({ ...doc, features: [...doc.features, structuredClone(feature)] });
    },
    remove(id) {
      if (isProtected(id)) return false;
      return commit({ ...doc, features: doc.features.filter(f => f.id !== id) });
    },
    move(id, dx, dz) {
      const next = structuredClone(doc);
      translate(next.features, id, dx, dz);
      return commit(next);
    },
    update(id, patch) {
      const index = doc.features.findIndex(f => f.id === id);
      if (index < 0) return false;
      const old = doc.features[index];
      const feature = { ...old, ...structuredClone(patch) };
      if (feature.id !== id) throw new Error('Map IDs cannot change.');
      checkFeature(feature);
      const next = structuredClone(doc);
      next.features[index] = feature;
      if (patch.points && isProtected(id)) {
        const [x, z] = old.points[0];
        const dx = feature.points[0][0] - x, dz = feature.points[0][1] - z;
        // A vertex edit reshapes a district without relocating its landmark.
        const rigid = feature.points.length === old.points.length &&
          feature.points.every(([a, b], i) =>
            Math.abs(a - old.points[i][0] - dx) < 1e-8 && Math.abs(b - old.points[i][1] - dz) < 1e-8);
        if (feature.form !== 'line' && rigid) {
          feature.points = old.points;
          translate(next.features, id, dx, dz);
        } else reconnect(next.features);
      }
      return commit(next);
    },
  };
}
