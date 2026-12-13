import test from 'node:test';
import assert from 'node:assert/strict';
import { createSettings, TEXT_SCALE } from '../src/game/settings.js';

const KEY = 'sharpEyes.settings.v1';

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

function throwingStorage() {
  const boom = () => {
    throw new Error('blocked');
  };
  return { getItem: boom, setItem: boom, removeItem: boom };
}

test('defaults', () => {
  const s = createSettings(fakeStorage());
  assert.deepEqual(s.all(), { muted: false, textSize: 'normal', graphics: 'auto' });
  assert.deepEqual(TEXT_SCALE, { normal: 1, large: 1.2, xlarge: 1.45 });
});

test('no storage at all still works', () => {
  const s = createSettings(null);
  assert.equal(s.set('muted', true), true);
  assert.equal(s.get('muted'), true);
  assert.doesNotThrow(() => createSettings());
});

test('set/get round trip through storage', () => {
  const store = fakeStorage();
  const a = createSettings(store);
  assert.equal(a.set('muted', true), true);
  assert.equal(a.set('textSize', 'xlarge'), true);
  assert.equal(a.set('graphics', 'low'), true);
  assert.equal(a.set('graphics', 'low'), false, 'same value is not a change');
  assert.deepEqual(JSON.parse(store.data.get(KEY)), { muted: true, textSize: 'xlarge', graphics: 'low' });
  const b = createSettings(store);
  assert.deepEqual(b.all(), { muted: true, textSize: 'xlarge', graphics: 'low' });
});

test('invalid values and unknown keys are rejected', () => {
  const s = createSettings(fakeStorage());
  assert.equal(s.set('muted', 'yes'), false);
  assert.equal(s.set('textSize', 'huge'), false);
  assert.equal(s.set('graphics', 2), false);
  assert.equal(s.set('volume', 5), false);
  assert.equal(s.get('volume'), undefined);
  assert.deepEqual(s.all(), { muted: false, textSize: 'normal', graphics: 'auto' });
});

test('invalid stored values are ignored on load', () => {
  const store = fakeStorage({ [KEY]: JSON.stringify({ muted: 1, textSize: 'large', graphics: 'ultra', extra: 1 }) });
  const s = createSettings(store);
  assert.deepEqual(s.all(), { muted: false, textSize: 'large', graphics: 'auto' });
});

test('corrupt JSON falls back to defaults', () => {
  for (const raw of ['{not json', 'null', '42', '"text"']) {
    const s = createSettings(fakeStorage({ [KEY]: raw }));
    assert.deepEqual(s.all(), { muted: false, textSize: 'normal', graphics: 'auto' });
  }
});

test('storage that always throws still works in memory', () => {
  const s = createSettings(throwingStorage());
  assert.deepEqual(s.all(), { muted: false, textSize: 'normal', graphics: 'auto' });
  assert.equal(s.set('muted', true), true);
  assert.equal(s.get('muted'), true);
  assert.doesNotThrow(() => s.reset());
  assert.equal(s.get('muted'), false);
});

test('reset restores defaults, clears storage and notifies', () => {
  const store = fakeStorage();
  const s = createSettings(store);
  s.set('muted', true);
  s.set('textSize', 'large');
  const seen = [];
  s.onChange((k, v) => seen.push([k, v]));
  s.reset();
  assert.deepEqual(s.all(), { muted: false, textSize: 'normal', graphics: 'auto' });
  assert.equal(store.data.has(KEY), false);
  assert.deepEqual(seen, [
    ['muted', false],
    ['textSize', 'normal'],
  ]);
});

test('onChange and unsubscribe', () => {
  const s = createSettings(fakeStorage());
  const seen = [];
  const off = s.onChange((k, v) => seen.push([k, v]));
  s.onChange(() => {
    throw new Error('bad listener');
  });
  const origError = console.error;
  console.error = () => {};
  try {
    s.set('graphics', 'high');
    s.set('graphics', 'high');
    off();
    s.set('graphics', 'low');
  } finally {
    console.error = origError;
  }
  assert.deepEqual(seen, [['graphics', 'high']]);
  assert.doesNotThrow(() => s.onChange(null)());
});

test('all() returns a copy', () => {
  const s = createSettings(fakeStorage());
  s.all().muted = true;
  assert.equal(s.get('muted'), false);
});
