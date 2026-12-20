import test from 'node:test';
import assert from 'node:assert/strict';
import { randomFor, cityPlan, villagePlan, shuffled } from '../generation.mjs';

test('replaying a seed reproduces independent streams', () => {
  const a = randomFor('forest', 'winter'), b = randomFor('forest', 'winter');
  for (let i = 0; i < 100; i++) {
    randomFor('loot', String(i))();
    assert.equal(a(), b());
  }
  assert.notEqual(a(), randomFor('forest', 'other')());
  assert.notEqual(randomFor('loot')(), randomFor('forest')());
});

test('city keeps every plan, shop and reserved lot for 256 seeds', () => {
  const rows = [[-1, 0, 1, 'ST5'], [4, 4, 6, -1]];
  const layouts = new Set();
  for (let i = 0; i < 256; i++) {
    const layout = cityPlan(rows, String(i));
    assert.deepEqual(layout.flat().sort(), rows.flat().sort());
    assert.deepEqual([layout[0][0], layout[0][3], layout[1][3]], [-1, 'ST5', -1]);
    layouts.add(JSON.stringify(layout));
  }
  assert.ok(layouts.size > 10);
});

test('village slots retain five distinct accessible designs and a full loot pool', () => {
  for (let i = 0; i < 256; i++) {
    const plans = villagePlan('mill', String(i));
    assert.equal(plans.length, 6);
    assert.equal(new Set(plans).size, 5);
    const loot = ['water', 'knife', 'bread'];
    assert.deepEqual(shuffled(loot, 'mill', String(i)).sort(), loot.slice().sort());
  }
});

import { forestPlans, terrainProfile } from '../generation.mjs';
import { valleyAt } from '../valleys.mjs';

test('forest plans stay off protected valleys and reserve a passable doorway', () => {
  for (let i = 0; i < 256; i++) {
    const sites = forestPlans(String(i));
    assert.equal(sites.length, 8);
    for (const site of sites) {
      assert.ok(Math.abs(site.gap) + 1 < site.half);
      assert.ok(site.rear <= -2);
      for (const side of [-1, 1]) for (const end of [-1, 1]) {
        assert.ok(!valleyAt(site.x + side * 10, site.z + end * 14));
      }
    }
  }
});

test('seeded terrain is continuous and replayable', () => {
  const height = terrainProfile('a');
  assert.notEqual(height(5, 10), terrainProfile('b')(5, 10));
  for (let x = -1800; x <= 1800; x += 9) {
    assert.equal(height(x, x), terrainProfile('a')(x, x));
    assert.ok(Math.abs(height(x, x) - height(x + 1, x)) < .23);
  }
});

import { approachBend } from '../generation.mjs';

test('road bends vary between settlements without disconnecting the ends', () => {
  const bend = approachBend('mill');
  assert.notEqual(bend(.25), approachBend('ridge')(.25));
  assert.equal(bend(0), 0);
  assert.equal(bend(1), 0);
  for (let i = 0; i < 100; i++) assert.ok(Math.abs(bend(i / 100)) <= 12);
});
