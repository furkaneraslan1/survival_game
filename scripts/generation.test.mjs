import test from 'node:test';
import assert from 'node:assert/strict';
import { settlement, rooftop, randomFor, cityPlan, villagePlan, shuffled } from '../generation.mjs';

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

import { districtPlan } from '../generation.mjs';

test('district is reproducible with distinct civic lots and an entrance on each transit row', () => {
  const centers = new Set();
  for (let i = 0; i < 256; i++) {
    const seed = 'district-' + i;
    const layout = districtPlan(seed);
    assert.deepEqual(layout, districtPlan(seed));
    const {city, blocks, stations, hospital, police, pilot, demo} = layout;
    centers.add(city.x + ',' + city.z);
    assert.equal(new Set(stations.map(s => s.z)).size, 3);
    assert.equal(new Set(stations.map(s => s.x)).size, 3);
    for (const site of [...stations, hospital, police, pilot, demo]) {
      assert.equal(blocks.flat().filter(v => v === site.code).length, 1);
    }
    assert.equal(new Set(blocks.flat().filter(Number.isInteger)).size, 21);
    assert.equal(blocks.flat().length, city.halfWidth * city.halfDepth / 256);
  }
  assert.ok(centers.size > 45);
});

import { riverPlan } from '../generation.mjs';
test('seeded channels vary and share transfer points with their branches', () => {
  assert.notDeepEqual(riverPlan('a'), riverPlan('b'));
  for (let i = 0; i < 256; i++) {
    const r = riverPlan(i);
    assert.deepEqual(r, riverPlan(i));
    assert.ok(r.west.some(([z,x]) => z === 840 && x === 230));
    assert.ok(r.east.some(([z,x]) => z === 100 && x === 1410));
    assert.deepEqual([r.west[4][1], r.east[5][1], r.east[9][1]], r.cliffs);
  }
});

test('roof fittings replay within the smallest apartment roof', () => {
  const variants = new Set();
  for (let i = 0; i < 128; i++) {
    const parts = rooftop(i, 9, 7, 'winter');
    assert.deepEqual(parts, rooftop(i, 9, 7, 'winter'));
    variants.add(parts.length);
    for (const p of parts) {
      assert.ok(Math.abs(p.x) + p.w / 2 < 4.5 && Math.abs(p.z) + p.d / 2 < 3.5);
    }
  }
  assert.equal(variants.size, 2);
});

test('villages move with their local street grid and preserve cellar alignment', () => {
  const town = {id: 'saltmarsh', x: 1490, z: -1390};
  const layouts = new Set();
  for (let i = 0; i < 256; i++) {
    const site = settlement(town, i);
    assert.deepEqual(site, settlement(town, i));
    assert.ok(site.x >= 1350 && site.x <= 1640 && Math.abs(site.z - town.z) <= 115);
    assert.ok((site.x - town.x) % 5 === 0 && (site.z - town.z) % 5 === 0);
    layouts.add(JSON.stringify(site));
  }
  assert.ok(layouts.size > 200);
});
