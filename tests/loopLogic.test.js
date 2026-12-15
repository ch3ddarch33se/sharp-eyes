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
  assert.equal(r.ding, false, 'loop zero is not judged, so no ding');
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
  assert.equal(end.ding, false);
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

test('the band dings exactly when a judged lap is answered rightly, either way', () => {
  const rng = seeded(5);
  const logic = createLoopLogic({ beats: {}, pool: POOL, rng, target: 9999 });
  logic.begin();
  assert.equal(logic.decide(FORWARD).ding, false, 'never on loop zero');
  let right = 0;
  let wrong = 0;
  const seen = { [FORWARD]: 0, [BACK]: 0 };
  for (let i = 0; i < 400; i++) {
    const loop = logic.state.current;
    const move = rng() < 0.7 ? loop.correct : loop.correct === BACK ? FORWARD : BACK;
    const r = logic.decide(move);
    assert.equal(r.ding, r.correct === true, `lap ${i}`);
    if (r.ding) {
      right += 1;
      seen[move] += 1;
    } else wrong += 1;
  }
  assert.ok(right > 100 && wrong > 50);
  assert.ok(seen[FORWARD] > 20 && seen[BACK] > 20, 'walking on rightly dings too, not only turning back');
});

test('moves after the walk has ended are ignored', () => {
  const logic = createLoopLogic({ beats: {}, pool: [], target: 1 });
  logic.begin();
  logic.decide(FORWARD);
  logic.decide(FORWARD); // EXIT 1
  const end = logic.decide(FORWARD); // the lap at EXIT 1, clean, walked on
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
  for (let i = 0; i < 6; i++) {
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

test('EXIT 8 is a lap like any other: drawn the same way, right is the way out, wrong is EXIT 0', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const logic = createLoopLogic({ beats: {}, pool: POOL, rng: seeded(seed) });
    logic.begin();
    logic.decide(FORWARD);
    for (let i = 0; i < 8; i++) assert.equal(playRight(logic).ended, null, 'eight right answers do not end the walk');
    assert.equal(logic.state.counter, 8, 'the sign says EXIT 8');
    const last = logic.state.current;
    assert.equal(last.kind, 'random');
    assert.equal(last.correct, last.anomaly ? BACK : FORWARD);
    if (seed % 2) {
      const r = playRight(logic);
      assert.equal(r.ended, 'exit');
      assert.equal(r.counter, 8, 'never 9');
      assert.equal(r.ding, true);
      assert.equal(r.next, null);
    } else {
      const r = logic.decide(last.correct === BACK ? FORWARD : BACK);
      assert.equal(r.ended, null);
      assert.equal(r.counter, 0);
      assert.equal(r.reset, true);
      assert.equal(r.ding, false);
    }
  }
});

test('the last lap is sometimes clean and sometimes not, and the way out is either move', () => {
  const how = new Set();
  for (let seed = 1; seed <= 80; seed++) {
    const logic = createLoopLogic({ beats: {}, pool: POOL, rng: seeded(seed) });
    logic.begin();
    logic.decide(FORWARD);
    for (let i = 0; i < 8; i++) playRight(logic);
    how.add(playRight(logic).move);
  }
  assert.deepEqual([...how].sort(), [BACK, FORWARD].sort());
});

test('allow: an anomaly the scene cannot show is never drawn, queued or not', () => {
  const pool = [{ id: 'a' }, { id: 'man' }, { id: 'b' }];
  let manOk = false;
  const logic = createLoopLogic({ beats: {}, pool, rng: seeded(8), target: 9999, allow: (id) => id !== 'man' || manOk });
  logic.begin();
  logic.decide(FORWARD);
  logic.queueAnomaly('man');
  let sawMan = 0;
  for (let i = 0; i < 300; i++) {
    const loop = logic.state.current;
    if (loop.anomaly === 'man') {
      assert.ok(manOk, 'drawn while refused');
      sawMan += 1;
    }
    manOk = i % 3 === 0; // asked again for each lap
    playRight(logic);
  }
  assert.ok(sawMan > 0, 'allowed again, it comes back');
});

test('needAnomaly: the next lap is never clean, and refit redraws a lap that no longer suits', () => {
  const logic = createLoopLogic({ beats: {}, pool: POOL, rng: seeded(12), target: 9999, anomalyChance: 0 });
  logic.begin();
  logic.decide(FORWARD);
  for (let i = 0; i < 50; i++) {
    const r = logic.decide(logic.state.current.correct, { needAnomaly: i % 2 === 0 });
    if (i % 2 === 0) assert.ok(r.next.anomaly, `lap after ${i}`);
  }
  // A clean lap laid out again when it must not be clean.
  while (logic.state.current.anomaly) playRight(logic);
  const loopNo = logic.state.current.loopNo;
  const again = logic.refit({ needAnomaly: true });
  assert.ok(again.anomaly);
  assert.equal(again.correct, BACK);
  assert.equal(again.loopNo, loopNo);
  assert.equal(logic.refit({ needAnomaly: true }), again, 'a lap that suits is left alone');
  // Loop zero is never changed.
  const zero = createLoopLogic({ pool: POOL, rng: seeded(1) });
  zero.begin();
  assert.equal(zero.refit({ needAnomaly: true }).anomaly, null);
});
