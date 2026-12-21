import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel, isProtected, validatePlan } from './model.mjs';
import { landmarks, footprints, legs } from './geography.mjs';

function plan() {
  const features = [];
  for (const { id, kind, name, x, z, note } of landmarks) {
    features.push({ id, name, form: 'pin', kind, points: [[x,z]], note });
    features.push({ id: 'zone-' + id, name, form: 'area', kind, points: footprints[id], note });
  }
  legs.forEach((points, i) => features.push({
    id: 'leg-' + (i+1), form: 'line', kind: 'road', name: 'Road', note: '', points,
  }));
  return structuredClone({ version: 1, vision: '', features });
}
const school = { id: 'school', form: 'pin', kind: 'quest', name: 'School', note: '', points: [[100,25]] };
const find = (doc, id) => doc.features.find(f => f.id === id);
const points = (m, id) => find(m.data, id).points;

test('moving an anchor updates the footprint and both route endpoints in one undo step', () => {
  const initial = plan();
  const m = createModel(initial);
  const updates = [];
  const unsubscribe = m.subscribe(doc => updates.push(validatePlan(doc)));
  const [x,z] = points(m, 'first')[0];
  assert.ok(m.move('first', 12, -30));
  assert.deepEqual(points(m, 'leg-1').at(-1), [x+12,z-30]);
  assert.deepEqual(points(m, 'leg-2')[0], [x+12,z-30]);
  assert.deepEqual(points(m, 'leg-2').slice(1), legs[1].slice(1));
  assert.deepEqual(points(m, 'zone-first'), footprints.first.map(([a,b]) => [a+12,b-30]));
  assert.ok(m.undo());
  assert.deepEqual(m.data, initial);
  assert.ok(m.redo());
  assert.equal(updates.length, 3);
  assert.equal(updates[0], updates[2]);
  unsubscribe();
  assert.ok(m.undo());
  assert.ok(m.setVision('Start in the southeast.'));
  assert.equal(updates.length, 3);
  assert.equal(m.canRedo, false);
  assert.equal(m.redo(), false);
});

test('reshape one corner independently, translate a whole area with its pin, clamp extreme movement', () => {
  const m = createModel(plan());
  const old = points(m,'second')[0];
  const shape = structuredClone(points(m,'zone-second'));
  shape[1][0] -= 50;
  m.update('zone-second', { points: shape });
  assert.deepEqual(points(m,'second')[0], old);
  m.update('zone-second', { points:shape.map(([x,z]) => [x+1,z+5]) });
  assert.deepEqual(points(m,'second')[0], [old[0]+1,old[1]+5]);
  m.move('zone-second', -50000, 50000);
  assert.deepEqual(points(m,'second')[0], [-3000,3000]);
  assert.equal(m.move('second', -1, 1), false);
  m.update('second', { points: [[0,0]] });
  assert.deepEqual(points(m,'leg-3')[0], [0,0]);
  assert.deepEqual(points(m,'leg-2').at(-1), [0,0]);
  assert.deepEqual(points(m,'zone-second'), shape.map(([x,z]) => [x-old[0],z-old[1]]));
});

test('routes allow editing their interiors but stay attached to their landmarks', () => {
  const m = createModel(plan());
  m.update('leg-4', { points: [[0,0],[1,1],[2,2]] });
  assert.deepEqual(points(m,'leg-4'), [points(m,'third')[0],[1,1],points(m,'final')[0]]);
  m.move('leg-4', 15, 44);
  assert.deepEqual(points(m,'leg-4'), [points(m,'third')[0],[16,45],points(m,'final')[0]]);
});

test('dragging a fractional position across the map stops precisely at its edge', () => {
  const m = createModel(plan());
  m.add({ ...school, points: [[2048.1,-2048.1]] });
  m.move('school', -7000, 7000);
  assert.deepEqual(points(m,'school'), [[-3000,3000]]);
});

test('invalid plans and destructive core changes leave current and undo state intact', () => {
  const base = plan();
  const m = createModel(base);
  for (const f of base.features) {
    assert.ok(isProtected(f.id));
    assert.equal(m.remove(f.id), false);
    assert.throws(() => m.replace({ ...base, features: base.features.filter(other => other !== f) }));
  }
  assert.throws(() => m.add(base.features[0]), /Duplicate/);
  assert.throws(() => m.update('first', { id: 'unknown' }));
  assert.throws(() => m.update('hospital', { form: 'line', points: [[1,2],[3,4]] }));
  assert.throws(() => m.move('hospital', Infinity, 4));
  for (const coords of [[], [[0,0,0]], [[4000,0]], [[1,Infinity]], [[NaN,0]], [[0,'2']], [[0,null]]]) {
    assert.throws(() => m.add({ ...school, points:coords }));
  }
  const disconnected = plan();
  find(disconnected,'leg-3').points[0] = [20,10];
  assert.throws(() => createModel(base, disconnected), /connect/);
  assert.equal(m.canUndo, false);
  assert.deepEqual(m.data, base);
});

test('custom fields survive load, edit, export and undo with no external aliases', () => {
  const draft = plan();
  draft.preferences = { season: 'Winter' };
  const m = createModel(plan(), draft);
  draft.preferences.season = 'Summer';
  assert.equal(m.data.preferences.season, 'Winter');
  const item = { ...school, properties:{ biome:'Urban' } };
  m.add(item);
  item.properties.biome='Rural';
  m.update('school', { note:'Find the nurse' });
  const saved = JSON.parse(JSON.stringify(m.data));
  assert.equal(find(saved,'school').properties.biome, 'Urban');
  assert.equal(find(saved,'school').note, 'Find the nurse');
  assert.throws(() => { points(m,'school')[0][0] = 77; });
  assert.ok(m.remove('school'));
  assert.ok(m.replace(saved));
  assert.deepEqual(m.data,saved);
  assert.ok(m.undo());
  assert.equal(find(m.data,'school'),undefined);
  assert.ok(m.undo());
  assert.deepEqual(m.data,saved);
});
