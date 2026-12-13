import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScore, ordinal } from '../src/game/scoring.js';

test('perfect walk gives the story numbers', () => {
  assert.deepEqual(computeScore(), { daniel: 99, theo: 71 });
  assert.deepEqual(computeScore({ resets: 0, hesitations: 1, walkSeconds: 300 }), { daniel: 99, theo: 71 });
});

test('each reset costs 9', () => {
  assert.deepEqual(computeScore({ resets: 1 }), { daniel: 90, theo: 62 });
  assert.deepEqual(computeScore({ resets: 3 }), { daniel: 72, theo: 44 });
});

test('first hesitation is free, the rest cost 3', () => {
  assert.equal(computeScore({ hesitations: 1 }).daniel, 99);
  assert.equal(computeScore({ hesitations: 2 }).daniel, 96);
  assert.equal(computeScore({ hesitations: 5 }).daniel, 87);
});

test('slow walk costs 1 per 20 s past 300 s', () => {
  assert.equal(computeScore({ walkSeconds: 319 }).daniel, 99);
  assert.equal(computeScore({ walkSeconds: 320 }).daniel, 98);
  assert.equal(computeScore({ walkSeconds: 500 }).daniel, 89);
});

test('reporting costs Daniel 25 and widens the gap', () => {
  assert.deepEqual(computeScore({ reported: true }), { daniel: 74, theo: 19 });
});

test('scores clamp to 1..99', () => {
  assert.deepEqual(computeScore({ resets: 50 }), { daniel: 1, theo: 1 });
  assert.deepEqual(computeScore({ resets: 9, reported: true }), { daniel: 1, theo: 1 });
  assert.deepEqual(computeScore({ resets: 9 }), { daniel: 18, theo: 1 });
});

test('bad inputs count as zero', () => {
  const perfect = { daniel: 99, theo: 71 };
  assert.deepEqual(computeScore({ resets: -3, hesitations: NaN, walkSeconds: Infinity }), perfect);
  assert.deepEqual(computeScore({ resets: 'x', hesitations: null, walkSeconds: undefined }), perfect);
  assert.deepEqual(computeScore(null), perfect);
});

test('ordinals', () => {
  const cases = {
    1: '1ST', 2: '2ND', 3: '3RD', 4: '4TH', 11: '11TH', 12: '12TH', 13: '13TH',
    21: '21ST', 22: '22ND', 23: '23RD', 71: '71ST', 99: '99TH', 111: '111TH', 101: '101ST',
  };
  for (const [n, want] of Object.entries(cases)) assert.equal(ordinal(Number(n)), want);
});
