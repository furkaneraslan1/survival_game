import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landmarks, footprints, legs, sketch, scale } from './geography.mjs';
import { proposal, kinds } from './proposal.mjs';
import { validatePlan } from './model.mjs';

test('the default map can be saved and reopened with supported feature types', () => {
  const reopened = validatePlan(JSON.parse(JSON.stringify(proposal)));
  assert.deepEqual(reopened, proposal);
  for (const f of reopened.features) {
    assert.ok(kinds[f.form].includes(f.kind) || f.kind === 'journey', f.id);
  }
});

test('each traced point on both original roads survives the scaling and division into legs', () => {
  const scaled = [...sketch.road, ...sketch.endRoad].map(p => p.map(n => Math.round(n * scale)));
  assert.deepEqual(legs.flatMap(ps => ps.slice(1, -1)), scaled);
});

test('the player starts inside the hospital and each refuge marker lies inside its district', () => {
  for (const { id, x, z } of landmarks) {
    const ring = footprints[id];
    let inside = false;
    for (const [i, [ax, az]] of ring.entries()) {
      const [bx, bz] = ring[(i+1) % ring.length];
      if ((az > z) !== (bz > z) && x < (bx-ax) * (z-az) / (bz-az) + ax) inside = !inside;
    }
    assert.ok(inside, id);
  }
});
