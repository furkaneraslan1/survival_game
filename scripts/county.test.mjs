import test from 'node:test';
import assert from 'node:assert/strict';
import { landmarks } from '../atlas/geography.mjs';
import { heightAt, meshHeight, roadDistance, roadSegments, biomeAt, waterLevel } from '../county-land.mjs';
import { streamTiles, tilesAround } from '../county-stream.mjs';
import { createCollision } from '../story-collision.mjs';
import {
  directions,
  distance,
  floorAt,
  fromCampus,
  gate,
  infectedStarts,
  refugeAt,
  roomAt,
  routes,
  spawn,
  steward,
} from '../story-route.mjs';

test('both county routes start at St. Alden and lead to the guarded entrance', () => {
  assert.equal(roomAt(spawn), 'Ward 03');
  assert.deepEqual(fromCampus(spawn), { x: 0, z: 32 });
  assert.ok(distance(spawn, landmarks[0]) < 55);
  assert.ok(distance(spawn, gate) > 900);
  assert.equal(refugeAt(steward), landmarks[1]);
  for (const l of landmarks.slice(1)) assert.equal(refugeAt(l), l);
  assert.ok(infectedStarts.every((p) => !refugeAt(p, 0.4)));
  for (const line of routes) {
    assert.deepEqual(line.at(-1), gate);
    assert.ok(distance(line[0], spawn) < 60);
    const length = line.slice(1).reduce((sum, p, i) => sum + distance(p, line[i]), 0);
    assert.ok(length > 1100 && length < 1550);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      for (let t = 0; t <= 100; t++) {
        const x = a.x + ((b.x - a.x) * t) / 100,
          z = a.z + ((b.z - a.z) * t) / 100;
        assert.ok(floorAt(x, z) > 0);
        assert.ok(roadDistance(x, z) < 0);
      }
    }
    const stop = line[4];
    assert.deepEqual(directions(stop).goal, line[5]);
  }
});

test('tile unloading removes rotated cover, and an open gate still excludes infected', () => {
  const world = createCollision();
  let unload;
  const tile = {
    userData: {},
    addEventListener(name, fn) {
      assert.equal(name, 'removed');
      unload = fn;
    },
  };
  world.attach(tile);
  tile.userData.solid(16, 16, 12, 1, 3, Math.PI / 4);
  assert.ok(world.blocked(13, 19));
  assert.ok(!world.blocked(19, 19));
  assert.ok(!world.visible({ x: 13, z: 13 }, { x: 19, z: 19 }));
  unload();
  assert.ok(!world.blocked(13, 19));
  assert.ok(world.visible({ x: 13, z: 13 }, { x: 19, z: 19 }));
  const dome = { userData: {}, addEventListener() {} };
  world.attach(dome);
  dome.userData.circle(-13, -15, 30.1, 8);
  assert.ok(!world.blocked(0, 0));
  assert.ok(world.blocked(-13, -15));
  assert.ok(!world.visible({ x: -30, z: -15 }, { x: 5, z: -15 }));
  const door = { enabled: true };
  world.solid(gate.x, gate.z, 4, 0.2, 4, 0, door);
  const p = { ...gate, y: floorAt(gate.x, gate.z), z: gate.z + 1 };
  for (let i = 0; i < 20; i++) world.move(p, 0, -0.1);
  assert.ok(p.z > gate.z);
  door.enabled = false;
  for (let i = 0; i < 20; i++) world.move(p, 0, -0.1, true);
  assert.ok(!refugeAt(p));
  for (let i = 0; i < 20; i++) world.move(p, 0, -0.1);
  assert.equal(refugeAt(p), landmarks[1]);
});

test('settlements have graded pads, and the lake and coastal shelf are submerged', () => {
  for (const { x, z } of landmarks) {
    const h = heightAt(x, z);
    assert.ok(h > waterLevel);
    for (const [a, b] of [
      [48, 0],
      [-46, -24],
      [0, 48],
      [20, -42],
    ])
      assert.equal(heightAt(x + a, z + b), h);
  }
  assert.equal(biomeAt(-2200, -1600), 'lake');
  assert.ok(heightAt(-2200, -1600) < waterLevel);
  assert.ok(heightAt(3000, -490) < waterLevel);
  assert.ok(heightAt(-1100, -2750) > heightAt(-1100, 1100));
});
test('county roads stay above water across both terrain resolutions', () => {
  for (const { ax, az, bx, bz } of roadSegments)
    for (let i = 0; i <= 12; i++) {
      const x = ax + ((bx - ax) * i) / 12,
        z = az + ((bz - az) * i) / 12;
      assert.ok(roadDistance(x, z) < 0);
      for (const step of [2, 4])
        assert.ok(meshHeight(x, z, step) > waterLevel, 'road submerged at ' + [x, z]);
    }
});
test('moving and teleporting replace old detail and release every tile exactly once', () => {
  const live = new Set();
  const stream = streamTiles(
    (t) => {
      live.add(t);
      return t;
    },
    (t) => assert.ok(live.delete(t))
  );
  stream.seek(0, 0);
  stream.pump(0);
  assert.equal(live.size, 1);
  for (const [x, z] of [
    [35, 48],
    [200, 0],
    [201, 0],
    [-3000, 3000],
    [3000, -3000],
    [0, 0],
  ]) {
    stream.seek(x, z);
    stream.pump(Infinity);
    assert.equal(stream.waiting, 0);
    assert.equal(live.size, stream.loaded);
    assert.ok(stream.loaded < 210);
    assert.equal(
      [...live].find((t) => x >= t.x && x < t.x + t.size && z >= t.z && z < t.z + t.size).detail,
      0
    );
  }
  assert.deepEqual(new Set([...live].map((t) => t.key)), new Set(tilesAround(0, 0).map((t) => t.key)));
  stream.dispose();
  assert.equal(live.size, 0);
});
