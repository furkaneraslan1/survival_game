import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInventory, pageSize, stackLimit } from '../inventory.mjs';

const makeBag = (size = pageSize) => createInventory(() => size, id => id === 'axe');

test('stacks fill before empty slots, while weapons occupy one slot each', () => {
  const bag = makeBag(3);
  assert.ok(bag.add('axe'));
  assert.ok(bag.add('axe'));
  for (let i = 0; i < stackLimit; i++) assert.ok(bag.add('water'));
  assert.equal(bag.add('water'), false);
  assert.equal(bag.add('bread'), false);
  assert.deepEqual(bag.cells().map(cell => cell.count), [1, 1, stackLimit]);
  bag.remove(2);
  assert.ok(bag.add('water'));
  assert.equal(bag.items.length, stackLimit + 2);
});

test('moving and merging stacks keeps each item exactly once across pages', () => {
  const bag = makeBag(pageSize * 2);
  for (let i = 0; i <= stackLimit; i++) bag.add('apple');
  bag.remove(0);
  bag.add('axe');
  bag.move(1, 0);
  assert.equal(bag.cells()[0].count, stackLimit);
  assert.equal(bag.cells()[1], null);
  bag.move(0, 2);
  bag.move(2, 89);
  bag.move(89, 90);
  assert.equal(bag.cells()[0].type, 'axe');
  assert.equal(bag.cells()[89].count, stackLimit);
  assert.equal(bag.items.length, stackLimit + 1);
});

test('old saves populate in order and new layouts restore holes, pages and bindings', () => {
  const bag = makeBag(pageSize * 3);
  const items = ['water', 'axe', 'water', 'food'];
  bag.restore(items);
  assert.deepEqual(bag.save().positions, [0, 1, 0, 2]);
  bag.move(0, 134);
  bag.bind(0, 'water');
  bag.bind(1, 'food');
  const layout = bag.save();
  bag.restore();
  assert.deepEqual(bag.shortcuts, [null, null]);
  bag.restore(items, layout);
  assert.deepEqual(bag.save(), layout);
  bag.remove(0);
  assert.equal(bag.shortcuts[0], 'water');
  bag.remove(1);
  assert.deepEqual(bag.shortcuts, [null, 'food']);
  bag.restore(items, { positions: [999, 0, -4, 0], shortcuts: ['axe', 'absent'] });
  assert.deepEqual(bag.save(), { positions: [0, 1, 0, 2], shortcuts: [null, null] });
});
