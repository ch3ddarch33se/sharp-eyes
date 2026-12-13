import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoopLogic, FORWARD, BACK } from '../src/game/loopLogic.js';

// The story table from the brief, reduced to what the logic needs.
const BEATS = {
  0: {},
  1: { anomaly: 'hair' },
  2: {},
  3: { anomaly: 'crookedFrame' },
  4: {},
  5: { anomaly: 'looseHandle' },
  6: {},
  7: {},
  8: { choice: true },
};
const POOL = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function playRight(logic) {
  const loop = logic.state.current;
  return logic.decide(loop.correct);
}

test('loop zero is a free pass and leaves the counter at 0', () => {
  const logic = createLoopLogic({ beats: BEATS, pool: POOL, rng: seeded() });
  const first = logic.begin();
  assert.equal(first.kind, 'baseline');
  assert.equal(first.anomaly, null);
  const r = logic.decide(FORWARD);
  assert.equal(r.counter, 0);
  assert.equal(r.reset, false);
  assert.equal(r.next.loopNo, 1);
  assert.equal(r.next.anomaly, 'hair');
});

test('turning back on loop zero repeats loop zero without a reset', () => {
  const logic = createLoopLogic({ beats: BEATS, pool: POOL, rng: seeded() });
  logic.begin();
  const r = logic.decide(BACK);
  assert.equal(r.ding, true);
  assert.equal(r.reset, false);
  assert.equal(logic.state.resets, 0);
  assert.equal(r.next.kind, 'baseline');
});

test('the canon path: back, fwd, back, fwd, back, fwd, fwd, then the choice forward reaches EXIT 8', () => {
  const logic = createLoopLogic({ beats: BEATS, pool: POOL, rng: seeded() });
  logic.begin();
  logic.decide(FORWARD); // loop zero
  const moves = [BACK, FORWARD, BACK, FORWARD, BACK, FORWARD, FORWARD];
  moves.forEach((m, i) => {
    assert.equal(logic.state.current.loopNo, i + 1);
    assert.equal(logic.state.current.kind, 'story');
    const r = logic.decide(m);
    assert.equal(r.correct, true, `loop ${i + 1}`);
    assert.equal(r.counter, i + 1);
  });
  assert.equal(logic.state.current.kind, 'choice');
  assert.equal(logic.state.counter, 7); // the sign reads EXIT 7 during the choice
  const end = logic.decide(FORWARD);
  assert.equal(end.counter, 8);
  assert.equal(end.ended, 'exit');
  assert.equal(logic.state.resets, 0);
});

test('turning back at the choice is the report ending and resets the counter', () => {
  const logic = createLoopLogic({ beats: BEATS, pool: POOL, rng: seeded() });
  logic.begin();
  logic.decide(FORWARD);
  for (let i = 0; i < 7; i++) playRight(logic);
  const end = logic.decide(BACK);
  assert.equal(end.ended, 'report');
  assert.equal(end.counter, 0);
  assert.equal(end.reset, true);
  assert.equal(end.ding, true);
});

test('a wrong choice resets to 0 and seen story beats do not replay', () => {
  const logic = createLoopLogic({ beats: BEATS, pool: POOL, rng: seeded(7) });
  logic.begin();
  logic.decide(FORWARD);
  playRight(logic); // loop 1 story
  playRight(logic); // loop 2 story
  assert.equal(logic.state.counter, 2);
  // Loop 3 has the crooked frame; walking forward is wrong.
  const wrong = logic.decide(FORWARD);
  assert.equal(wrong.correct, false);
  assert.equal(wrong.reset, true);
  assert.equal(wrong.counter, 0);
  assert.equal(logic.state.resets, 1);
  // Loops 1-2 were passed, so they are random now. Loop 3's beat was never played or
  // passed, so it is still the story beat; so is loop 4.
  for (let n = 1; n <= 2; n++) {
    assert.equal(logic.state.current.loopNo, n);
    assert.equal(logic.state.current.kind, 'random');
    playRight(logic);
  }
  assert.equal(logic.state.current.loopNo, 3);
  assert.equal(logic.state.current.kind, 'story');
  playRight(logic);
  assert.equal(logic.state.current.loopNo, 4);
  assert.equal(logic.state.current.kind, 'story');
});

test('a beat that was played in full does not replay, even after a wrong move', () => {
  const logic = createLoopLogic({ beats: BEATS, pool: POOL, rng: seeded(7) });
  logic.begin();
  logic.decide(FORWARD);
  // Loop 1 (the hair): the scene showed the whole beat, then the player walked on anyway.
  const wrong = logic.decide(FORWARD, { beatPlayed: true });
  assert.equal(wrong.reset, true);
  assert.equal(logic.state.current.loopNo, 1);
  assert.equal(logic.state.current.kind, 'random');
});

test('random loops: anomaly means back, clean means forward, no immediate repeats, never 3 clean in a row', () => {
  const logic = createLoopLogic({ beats: {}, pool: POOL, rng: seeded(42), target: 9999 });
  logic.begin();
  logic.decide(FORWARD);
  let last = null;
  let clean = 0;
  for (let i = 0; i < 500; i++) {
    const loop = logic.state.current;
    assert.equal(loop.kind, 'random');
    assert.equal(loop.correct, loop.anomaly ? BACK : FORWARD);
    if (loop.anomaly) {
      assert.notEqual(loop.anomaly, last);
      last = loop.anomaly;
      clean = 0;
    } else {
      clean += 1;
      assert.ok(clean <= 2);
    }
    playRight(logic);
  }
});

test('help switches on after three resets', () => {
  const logic = createLoopLogic({ beats: {}, pool: POOL, rng: seeded(3) });
  logic.begin();
  logic.decide(FORWARD);
  for (let i = 0; i < 3; i++) {
    assert.equal(logic.state.current.help, false);
    const loop = logic.state.current;
    logic.decide(loop.correct === BACK ? FORWARD : BACK);
  }
  assert.equal(logic.state.resets, 3);
  assert.equal(logic.state.current.help, true);
});

test('the band dings on every turn back, right or wrong', () => {
  const logic = createLoopLogic({ beats: {}, pool: POOL, rng: seeded(5) });
  logic.begin();
  logic.decide(FORWARD);
  let dings = 0;
  for (let i = 0; i < 20; i++) {
    const r = logic.decide(BACK);
    if (r.ended) break;
    assert.equal(r.ding, true);
    dings += 1;
  }
  assert.equal(logic.state.turns, dings + (logic.state.ended ? 1 : 0));
});

test('moves after the walk has ended are ignored', () => {
  const logic = createLoopLogic({ beats: {}, pool: [], target: 1 });
  logic.begin();
  logic.decide(FORWARD);
  const end = logic.decide(FORWARD);
  assert.equal(end.ended, 'exit');
  const after = logic.decide(BACK);
  assert.equal(after.ignored, true);
  assert.equal(logic.state.counter, 1);
});

test('a pool of one anomaly keeps coming back, and clean loops never run past two', () => {
  const logic = createLoopLogic({ beats: {}, pool: [{ id: 'only' }], rng: seeded(9), target: 9999 });
  logic.begin();
  logic.decide(FORWARD);
  let anomalies = 0;
  let clean = 0;
  for (let i = 0; i < 200; i++) {
    const loop = logic.state.current;
    if (loop.anomaly) {
      anomalies += 1;
      clean = 0;
    } else {
      clean += 1;
      assert.ok(clean <= 2);
    }
    playRight(logic);
  }
  assert.ok(anomalies > 50);
});

test('an empty pool gives only clean loops and never throws', () => {
  const logic = createLoopLogic({ beats: {}, pool: [], rng: seeded(2), target: 5 });
  logic.begin();
  logic.decide(FORWARD);
  for (let i = 0; i < 5; i++) {
    assert.equal(logic.state.current.anomaly, null);
    playRight(logic);
  }
  assert.equal(logic.state.ended, 'exit');
});

test('the loop-zero beat stays until it has played, then never repeats', () => {
  const logic = createLoopLogic({ beats: { 0: { lines: ['baseline'] } }, pool: POOL, rng: seeded() });
  const first = logic.begin();
  assert.deepEqual(first.beat, { lines: ['baseline'] });
  const early = logic.decide(BACK); // turned back before the beat finished
  assert.equal(early.next.kind, 'baseline');
  assert.deepEqual(early.next.beat, { lines: ['baseline'] });
  const again = logic.decide(BACK, { beatPlayed: true });
  assert.equal(again.next.kind, 'baseline');
  assert.equal(again.next.beat, null);
});

test('after enough resets the offered anomaly appears on the very next loop, once', () => {
  const logic = createLoopLogic({
    beats: BEATS,
    pool: POOL,
    rng: seeded(4),
    offerAfterResets: 2,
    offerAnomaly: 'falseExit',
  });
  logic.begin();
  logic.decide(FORWARD);
  const wrong = () => logic.decide(logic.state.current.correct === BACK ? FORWARD : BACK);
  const first = wrong();
  assert.notEqual(first.next.anomaly, 'falseExit');
  const second = wrong();
  assert.equal(second.next.anomaly, 'falseExit');
  assert.equal(second.next.correct, BACK);
  const third = wrong();
  assert.notEqual(third.next.anomaly, 'falseExit');
});
