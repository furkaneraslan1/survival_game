import test from 'node:test';
import assert from 'node:assert/strict';
import { interiorSite, fitsRoom, restAtCamp, campCovers } from '../interiors.mjs';

const floor = () => 3.74, inside = () => true;
const player = {x: 0, y: 3.74, z: 2.5};
const site = interiorSite('storage', player, 0, 0, 0, floor);
test('indoor pieces rotate on the current floor and keys distinguish basements', () => {
  const turned = interiorSite('storage', player, 0, 0, 1, floor);
  assert.equal(turned.rx, site.rz);
  assert.equal(turned.rz, site.rx);
  assert.equal(site.z, 0);
  assert.notEqual(site.key, interiorSite('storage', player, 0, 0, 0, () => -4).key);
});
test('reject unsupported corners, stairs, walls, occupants and low ceilings', () => {
  const box = { min: {x: .55, y: 5, z: -.1}, max: {x: 1, y: 6, z: .1} };
  assert.ok(fitsRoom(site, floor, inside, [box], [player], .72));
  assert.ok(!fitsRoom(site, floor, inside, [box], [player], 2.55));
  assert.ok(!fitsRoom(site, floor, x => x < .5, [], [], .72));
  assert.ok(!fitsRoom(site, x => floor() + x, inside, [], [], .72));
  assert.ok(!fitsRoom(site, floor, inside, [], [site], .72));
});
test('camps protect only the same floor and never a distant building', () => {
  assert.ok(campCovers(site, player));
  assert.ok(!campCovers(site, {...player, y: .14}));
  assert.ok(!campCovers(site, {...player, x: 8}));
});
test('rest trades food and water for stamina only when safe', () => {
  const v = {stamina: 0, hunger: 5, thirst: 6, exhausted: true};
  assert.equal(restAtCamp(v, true), 'campDanger');
  assert.equal(restAtCamp(v, false), 'campRested');
  assert.deepEqual(v, {stamina: 100, hunger: 0, thirst: 1, exhausted: false});
  assert.equal(restAtCamp(v, false), 'campFull');
  v.stamina = 1;
  assert.equal(restAtCamp(v, false), 'campHungry');
  assert.equal(v.stamina, 1);
});

import { salvageChest, strikeDoor, facingDoor } from '../interiors.mjs';

test('loose wood is only collected once from an emptied world chest', () => {
  const chest = { contents: ['apple'] };
  assert.equal(salvageChest(chest), 0);
  chest.contents.pop();
  assert.equal(salvageChest({built: true, contents: []}), 0);
  assert.equal(salvageChest(chest), 2);
  assert.equal(salvageChest(chest), 0);
});

test('door withstands six reinforcement hits plus three latch hits with cooldown', () => {
  const door = { strength: 6 };
  for (let i = 0; i < 9; i++) {
    assert.equal(strikeDoor(door, i * 2), i < 5 ? 'board' : i === 5 ? 'break' : i < 8 ? 'latch' : 'open');
    assert.equal(strikeDoor(door, i * 2 + .5), 'wait');
  }
  door.open = true;
  assert.equal(strikeDoor(door, 50), 'wait');
});

test('attackers must be close and separated from the target by the leaf', () => {
  const door = {doorBounds: {min: {x: -.6, z: -.05}, max: {x: .6, z: .05}}};
  const attacker = {x: .1, y: 0, z: -.55};
  assert.ok(facingDoor(door, attacker, player));
  assert.ok(!facingDoor(door, {...attacker, y: 3}, player));
  assert.ok(!facingDoor(door, {...attacker, x: 1}, player));
  assert.ok(!facingDoor(door, {...attacker, z: 1}, player));
});

import { annexAt } from '../interiors.mjs';
test('bay snaps outside all four walls, cannot float or chain from a bed', () => {
  const home = { x:0, z:0, width:8, depth:6, enterable:true };
  for (let i = 0; i < 4; i++) {
    const yaw = i * Math.PI / 2;
    const p = { x: Math.sin(yaw) * 8, z: Math.cos(yaw) * 8 };
    const bay = annexAt([home], p, yaw, 3, 0);
    assert.ok(Math.abs(bay.x) > 5.5 || Math.abs(bay.z) > 4.5);
    assert.equal(annexAt([{...home,built:true}], p, yaw, 3, 0), undefined);
  }
  assert.equal(annexAt([home], {x:20,z:20}, 0, 3, 0), undefined);
});
