import test from 'node:test';
import assert from 'node:assert/strict';
import { createBegging, weights, OFFICIAL_SQUARE, OFFICIAL_AFTER } from '../src/game/begging.js';
import { BEG_LINES } from '../src/data/begging.js';
import { ITEMS } from '../src/data/items.js';

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

// People walking past, a few metres away, a new one every so often.
function crowd(t, extra = []) {
  const k = Math.floor(t / 3);
  return [{ person: `p${k}`, role: k % 9 === 4 ? 'child' : 'adult', dist: 2 + (t % 3), trust: 0.2, heard: false }, ...extra];
}

function sit(seed, seconds, { place = '', extra = [] } = {}) {
  const b = createBegging({ rng: seeded(seed) });
  b.start(600, { place });
  const events = [];
  for (let t = 0; t < seconds; t += 0.1) {
    const e = b.update(0.1, { passers: crowd(t, extra), minutes: 600, day: 2 });
    if (e) events.push({ ...e, t });
    if (!b.on) break;
  }
  return events;
}

test('there are thirty or more lines and every food is a real item', () => {
  const n = Object.values(BEG_LINES).reduce((s, l) => s + l.length, 0);
  assert.ok(n >= 30, `${n} lines`);
  for (const f of BEG_LINES.food) assert.ok(ITEMS[f.item], f.item);
});

test('takings come to about 4 to 12 credits in two minutes', () => {
  const totals = [];
  for (let s = 1; s <= 40; s++) totals.push(sit(s, 120).reduce((c, e) => c + e.credits, 0));
  const mean = totals.reduce((a, b) => a + b, 0) / totals.length;
  assert.ok(mean >= 4 && mean <= 12, `mean ${mean}`);
  assert.ok(Math.min(...totals) >= 1 && Math.max(...totals) <= 18, totals.join(','));
});

test('something happens every 8 to 15 seconds while people pass', () => {
  const ev = sit(3, 120).filter((e) => e.kind !== 'official');
  for (let i = 1; i < ev.length; i++) {
    const gap = ev[i].t - ev[i - 1].t;
    assert.ok(gap >= 7.9 && gap <= 15.2, `gap ${gap}`);
  }
  assert.ok(ev.length >= 7, `${ev.length} events`);
});

test('nothing happens with nobody near', () => {
  const b = createBegging({ rng: seeded(5) });
  b.start(600);
  for (let t = 0; t < 40; t += 0.1) assert.equal(b.update(0.1, { passers: [{ person: 'far', role: 'adult', dist: 20 }], minutes: 600 }), null);
});

test('an official comes in the end, sooner near the square, and ends it', () => {
  for (let s = 1; s < 10; s++) {
    const far = sit(s, 400).at(-1);
    const sq = sit(s, 400, { place: 'square' }).at(-1);
    assert.equal(far.kind, 'official');
    assert.equal(sq.kind, 'official');
    assert.ok(far.t >= OFFICIAL_AFTER[0] - 0.2 && far.t <= OFFICIAL_AFTER[1] + 0.2, `far ${far.t}`);
    assert.ok(sq.t >= OFFICIAL_SQUARE[0] - 0.2 && sq.t <= OFFICIAL_SQUARE[1] + 0.2, `square ${sq.t}`);
    assert.ok(far.suspicion > 0);
  }
});

test('a grey coat walking past comes over at once', () => {
  const grey = { person: 'grey', role: 'official', dist: 5 };
  const ev = sit(2, 400, { extra: [grey] });
  const last = ev.at(-1);
  assert.equal(last.kind, 'official');
  assert.equal(last.person, 'grey');
  assert.ok(last.t < 20, `${last.t}`);
});

test('children never kick; trusting people give more and never kick', () => {
  assert.equal(weights({ role: 'child' }).kick, 0);
  const cold = weights({ role: 'adult', trust: 0 });
  const warm = weights({ role: 'adult', trust: 1 });
  assert.ok(warm.coin > cold.coin && warm.kick === 0 && warm.cross < cold.cross);
});

test('lines do not repeat until all of that kind are used', () => {
  const ev = sit(9, 3000).filter((e) => e.kind === 'look');
  const first = ev.slice(0, BEG_LINES.look.length).map((e) => e.line);
  assert.equal(new Set(first).size, first.length);
});

test('stop() ends it', () => {
  const b = createBegging({ rng: seeded(1) });
  b.start(600);
  b.stop();
  assert.equal(b.update(30, { passers: crowd(0) }), null);
});
