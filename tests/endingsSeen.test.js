import test from 'node:test';
import assert from 'node:assert/strict';
import { createEndingsSeen, ENDINGS_KEY } from '../src/game/endingsSeen.js';

function memory(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

test('an ending is new once, and is remembered in the browser', () => {
  const store = memory();
  const seen = createEndingsSeen(store);
  assert.equal(seen.count, 0);
  assert.equal(seen.add('bus'), true);
  assert.equal(seen.add('bus'), false);
  assert.equal(seen.add('walker'), true);
  assert.equal(seen.has('bus'), true);
  assert.deepEqual(seen.list(), ['walker', 'bus']); // in the card's order
  assert.equal(seen.count, 2);
  assert.deepEqual(JSON.parse(store.data[ENDINGS_KEY]), ['walker', 'bus']);
  const again = createEndingsSeen(store);
  assert.deepEqual(again.list(), ['walker', 'bus']);
});

test('unknown ids are ignored, in calls and in what was saved', () => {
  const seen = createEndingsSeen(memory({ [ENDINGS_KEY]: JSON.stringify(['lookup', 'exit', 42, null]) }));
  assert.deepEqual(seen.list(), ['lookup']);
  assert.equal(seen.add('exit'), false);
  assert.equal(seen.add(undefined), false);
  assert.equal(seen.count, 1);
});

test('broken, missing or refusing storage is shrugged off', () => {
  const broken = createEndingsSeen(memory({ [ENDINGS_KEY]: '{not json' }));
  assert.equal(broken.count, 0);
  assert.equal(broken.add('slow'), true);

  const none = createEndingsSeen(null);
  assert.equal(none.add('slow'), true);
  assert.equal(none.has('slow'), true);
  none.reset();
  assert.equal(none.count, 0);

  const angry = {
    getItem() {
      throw new Error('no');
    },
    setItem() {
      throw new Error('full');
    },
    removeItem() {
      throw new Error('no');
    },
  };
  const s = createEndingsSeen(angry);
  assert.equal(s.add('under'), true);
  assert.equal(s.has('under'), true);
  s.reset();
  assert.equal(s.count, 0);
});

test('reset forgets everything, here and in storage', () => {
  const store = memory();
  const seen = createEndingsSeen(store);
  seen.add('doors');
  seen.reset();
  assert.equal(seen.count, 0);
  assert.equal(store.data[ENDINGS_KEY], undefined);
  assert.equal(createEndingsSeen(store).count, 0);
});
