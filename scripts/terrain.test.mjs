import test from 'node:test';
import { valleys, valleyAt, streamX, streamDepth, riverWidthAt, valleyGround, rockBarrier, fallsClearing } from '../valleys.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { forests, forestZone, roadCode, soilBlend, visits, waterStyle, waterStyles } from '../terrain-regions.mjs';

const codes = ['WA', 'FR', 'SO', 'RD'].flatMap(prefix => ['01', '02', '03'].map(id => prefix + id));
test('each selection has a distinct, finite world position', () => {
  assert.deepEqual(Object.keys(visits).sort(), [...codes, 'WF01', 'WF02', 'WF03'].sort());
  const points = new Set();
  for (const [x, z, yaw, pitch] of Object.values(visits)) {
    assert.ok([x, z, yaw, pitch].every(Number.isFinite));
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) < 1800 && Math.abs(pitch) < Math.PI / 2);
    points.add(x + ',' + z);
  }
  assert.equal(points.size, 15);
});

for (const code of [...codes, 'bark01', 'bark02', 'bark03']) {
  test(code + ' has a baked texture in the expected format', () => {
    const normal = code.startsWith('WA');
    const file = new URL('../assets/regions/' + code + (normal ? '.png' : '.webp'), import.meta.url);
    const data = readFileSync(file);
    if (normal) {
      assert.equal(data.toString('ascii', 1, 4), 'PNG');
      assert.equal(data.readUInt32BE(16), 256);
      assert.equal(data.readUInt32BE(20), 256);
    } else {
      assert.equal(data.toString('ascii', 8, 12), 'WEBP');
      assert.equal(data.readUInt32LE(4) + 8, data.length);
    }
  });
}
test('three distinct reaches ordered from peat creek to glacial headwaters', () => {
  assert.deepEqual([0, 1, 2].map(i => waterStyle(i).code), ['WA03', 'WA01', 'WA02']);
  assert.equal(new Set(waterStyles.map(style => style.color)).size, 3);
  assert.ok(waterStyle(2).distortion > waterStyle(1).distortion && waterStyle(1).distortion > waterStyle(0).distortion);
});
test('forest visits select their own species while Blackwood stays mixed', () => {
  assert.equal(forestZone(0, 237), -1);
  for (const [i, tree] of forests.entries()) {
    const [x, z] = visits[tree.code];
    for (const dx of [-55, 0, 55]) for (const dz of [-55, 0, 55]) assert.equal(forestZone(x + dx, z + dz), i);
    assert.ok(tree.radius * 1.28 < .78 && tree.height > 0);
  }
});
test('soil samples are continuous normalized weights across terrain tile edges', () => {
  for (let x = -1800; x <= 1800; x += 150) for (let z = -1800; z <= 1800; z += 73) {
    const a = soilBlend(x, z), b = soilBlend(x - .001, z);
    assert.ok(a.every((v, i) => v >= 0 && v <= 1 && Math.abs(v - b[i]) < .0001));
    assert.ok(Math.abs(a.reduce((sum, v) => sum + v, 0) - 1) < 1e-6);
  }
  assert.deepEqual(soilBlend(610, -200, 1), [0, 0, 1]);
  for (const [i, code] of ['SO01', 'SO02', 'SO03'].entries()) {
    const [x, z] = visits[code];
    assert.equal(soilBlend(x, z)[i], 1);
  }
});
test('route role takes precedence over width, excluding the city mesh', () => {
  assert.equal(roadCode({ urban: true, width: 8 }), null);
  assert.equal(roadCode({ highway: true, width: 6.1 }), 'RD01');
  for (const width of [2.35, 4.2, 4.5]) assert.equal(roadCode({ width }), 'RD02');
  for (const width of [5, 5.6, 6.6]) assert.equal(roadCode({ width }), 'RD03');
});

for (const valley of valleys) {
  const { x, z, code, base } = valley;
  test(code + ' channel is wet along its entire course, including both ends', () => {
    for (let row = valley.from; row <= valley.to; row++) {
      const d = row - z;
      const center = streamX(valley, d);
      assert.ok(valleyAt(center, row));
      assert.equal(streamDepth(valley, center + riverWidthAt(valley, row) * 1.5, row), 0);
      assert.ok(streamDepth(valley, center, row) > .7);
      assert.ok(fallsClearing(valley, center, row));
      if (d <= -6 || d >= 0) assert.equal(valleyGround(valley, center, row, 10), base + (d < 0 ? 6 : 0));
    }
    assert.equal(valleyGround(valley, x + 180, z, 13), 13);
  });
  test(code + ' blocks rocks but leaves the pool and east trail open', () => {
    assert.ok(rockBarrier(x, z, .4));
    assert.ok(!rockBarrier(x, z + 10, .4));
    for (let d = -30; d <= 30; d++) {
      assert.ok(!rockBarrier(x + 25, z + d, .5));
      assert.ok(fallsClearing(valley, x + 25, z + d));
    }
  });
}

test('rivers run beyond opposite map edges and the eastern reaches meet exactly', () => {
  const [west, north, east] = valleys;
  for (const v of [west, north]) {
    assert.ok(v.from < -1800 && Math.abs(streamX(v, -1800 - v.z)) < 1800);
  }
  assert.ok(west.to > 1800 && streamX(west, 1800 - west.z) > 1400);
  assert.ok(streamX(east, east.to - east.z) > 1800 && east.to < 1800);
  assert.equal(north.to, east.from);
  assert.equal(north.base, east.base + 6);
  assert.equal(streamX(north, north.to - north.z), streamX(east, east.from - east.z));
  assert.equal(riverWidthAt(north, north.to), riverWidthAt(east, east.from));
});
