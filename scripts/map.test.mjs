import assert from 'node:assert/strict';
import test from 'node:test';
import { moveMap, zoomMap } from '../map-camera.mjs';

const full = { zoom: 1, x: 0, y: 0 };

test('zoom preserves the world point under an off-centre pointer', () => {
  const view = { zoom: 3, x: .5, y: -.78 };
  const x = -.34, y = .2;
  const after = zoomMap(view, 1.56, x, y);
  assert.ok(Math.abs((x - after.x) / after.zoom - (x - view.x) / view.zoom) < 1e-10);
  assert.ok(Math.abs((y - after.y) / after.zoom - (y - view.y) / view.zoom) < 1e-10);
});

test('zoom and pan stay inside the map at every corner', () => {
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    const view = zoomMap(full, 64, .5 * dx, .5 * dy);
    assert.deepEqual(view, { zoom: 16, x: -7.5 * dx, y: -7.5 * dy });
    const opposite = moveMap(view, dx * 50, dy * 50);
    assert.deepEqual(opposite, { zoom: 16, x: 7.5 * dx, y: 7.5 * dy });
    assert.deepEqual(zoomMap(opposite, .001, .2, -.4), full);
  }
});
