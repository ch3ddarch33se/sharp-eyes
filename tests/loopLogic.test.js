import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoopLogic, FORWARD, BACK } from '../src/game/loopLogic.js';

const POOL = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const other = (move) => (move === BACK ? FORWARD : BACK);
const playRight = (logic) => logic.decide(logic.state.current.correct);
const playWrong = (logic) => logic.decide(other(logic.state.current.correct));
function started(opts) {
  const logic = createLoopLogic({ pool: POOL, rng: seeded(), ...opts });
  logic.begin();
  logic.decide(FORWARD);
  return logic;
}

test('EXIT 0 is only for looking: no judging, no ding, and walking on brings EXIT 1', () => {
  const logic = createLoopLogic({ pool: POOL, rng: seeded() });
  const first = logic.begin();
  assert.equal(first.kind, 'baseline');
  assert.equal(first.anomaly, null);
  assert.equal(logic.state.counter, 0);
  const r = logic.decide(FORWARD);
  assert.equal(r.counter, 1);
  assert.equal(r.ding, false);
  assert.equal(r.reset, false);
  assert.equal(r.next.kind, 'random');
  assert.equal(r.next.loopNo, 1);
});

test('eight right answers, EXIT 1 to EXIT 8, and the walk is over', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const logic = started({ rng: seeded(seed) });
    for (let n = 1; n <= 8; n++) {
      assert.equal(logic.state.counter, n, `the sign says EXIT ${n}`);
      assert.equal(logic.state.current.correct, logic.state.current.anomaly ? BACK : FORWARD);
      const r = playRight(logic);
      assert.equal(r.correct, true);
      assert.equal(r.ding, true);
      assert.equal(r.ended, n === 8 ? 'exit' : null);
    }
    assert.equal(logic.state.counter, 8, 'never 9');
    assert.equal(logic.state.current, null);
    assert.equal(logic.state.loopsWalked, 9);
  }
});

test('wrong, wherever it is, and it is EXIT 1 again; never EXIT 0', () => {
  for (let wrongAt = 1; wrongAt <= 8; wrongAt++) {
    const logic = started({ rng: seeded(wrongAt) });
    for (let n = 1; n < wrongAt; n++) playRight(logic);
    const r = playWrong(logic);
    assert.equal(r.counter, 1);
    assert.equal(r.reset, true);
    assert.equal(r.ding, false);
    assert.equal(r.ended, null);
    assert.equal(r.next.kind, 'random', 'the baseline never comes back');
    assert.equal(logic.state.resets, 1);
    for (let n = 1; n <= 8; n++) playRight(logic);
    assert.equal(logic.state.ended, 'exit');
  }
});

test('laps: anomaly means back, clean means forward, no immediate repeats, never 3 clean in a row', () => {
  const logic = started({ rng: seeded(42), target: 9999 });
  let last = null;
  let clean = 0;
  for (let i = 0; i < 500; i++) {
    const loop = logic.state.current;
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

test('the band dings exactly when a judged lap is answered rightly, either way', () => {
  const rng = seeded(5);
  const logic = started({ rng, target: 9999 });
  const seen = { [FORWARD]: 0, [BACK]: 0 };
  let wrong = 0;
  for (let i = 0; i < 400; i++) {
    const { correct } = logic.state.current;
    const move = rng() < 0.7 ? correct : other(correct);
    const r = logic.decide(move);
    assert.equal(r.ding, r.correct === true, `lap ${i}`);
    if (r.ding) seen[move] += 1;
    else wrong += 1;
  }
  assert.ok(wrong > 50);
  assert.ok(seen[FORWARD] > 20 && seen[BACK] > 20, 'walking on rightly dings too, not only turning back');
});

test('moves after the walk has ended are ignored', () => {
  const logic = started({ pool: [], target: 1 });
  assert.equal(logic.decide(FORWARD).ended, 'exit');
  assert.equal(logic.decide(BACK).ignored, true);
  assert.equal(logic.state.counter, 1);
});

test('a pool of one anomaly keeps coming back; an empty one gives only clean laps', () => {
  const one = started({ pool: [{ id: 'only' }], rng: seeded(9), target: 9999 });
  let anomalies = 0;
  for (let i = 0; i < 200; i++) {
    if (one.state.current.anomaly) anomalies += 1;
    playRight(one);
  }
  assert.ok(anomalies > 50);
  const none = started({ pool: [], target: 5 });
  for (let i = 0; i < 5; i++) {
    assert.equal(none.state.current.anomaly, null);
    playRight(none);
  }
  assert.equal(none.state.ended, 'exit');
});

test('the last lap is sometimes clean and sometimes not, and the way out is either move', () => {
  const how = new Set();
  for (let seed = 1; seed <= 80; seed++) {
    const logic = started({ rng: seeded(seed) });
    for (let i = 1; i < 8; i++) playRight(logic);
    how.add(playRight(logic).move);
  }
  assert.deepEqual([...how].sort(), [BACK, FORWARD].sort());
});

test('allow: an anomaly the scene cannot show is never drawn, queued or not', () => {
  const pool = [{ id: 'a' }, { id: 'man' }, { id: 'b' }];
  let manOk = false;
  const logic = started({ pool, rng: seeded(8), target: 9999, allow: (id) => id !== 'man' || manOk });
  logic.queueAnomaly('man');
  let sawMan = 0;
  for (let i = 0; i < 300; i++) {
    if (logic.state.current.anomaly === 'man') {
      assert.ok(manOk, 'drawn while refused');
      sawMan += 1;
    }
    manOk = i % 3 === 0; // asked again for each lap
    playRight(logic);
  }
  assert.ok(sawMan > 0, 'allowed again, it comes back');
});

test('needAnomaly: the next lap is never clean, and refit redraws a lap that no longer suits', () => {
  const logic = started({ rng: seeded(12), target: 9999, anomalyChance: 0 });
  for (let i = 0; i < 50; i++) {
    const r = logic.decide(logic.state.current.correct, { needAnomaly: i % 2 === 0 });
    if (i % 2 === 0) assert.ok(r.next.anomaly, `lap after ${i}`);
  }
  // A clean lap laid out again when it must not be clean.
  while (logic.state.current.anomaly) playRight(logic);
  const { loopNo } = logic.state.current;
  const again = logic.refit({ needAnomaly: true });
  assert.ok(again.anomaly);
  assert.equal(again.correct, BACK);
  assert.equal(again.loopNo, loopNo);
  assert.equal(logic.refit({ needAnomaly: true }), again, 'a lap that suits is left alone');
  // EXIT 0 is never changed.
  const zero = createLoopLogic({ pool: POOL, rng: seeded(1) });
  zero.begin();
  assert.equal(zero.refit({ needAnomaly: true }).anomaly, null);
});

test('turning back without looking: the next lap is clean, so doing it twice running always fails', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const logic = started({ rng: seeded(seed) });
    let best = 0;
    let blind = false;
    for (let i = 0; i < 400 && !logic.state.ended; i++) {
      const r = logic.decide(BACK, { needClean: blind || logic.state.current.anomaly !== null });
      blind = r.correct;
      best = Math.max(best, logic.state.counter);
    }
    assert.equal(logic.state.ended, null);
    assert.ok(best <= 2, `got to EXIT ${best} without looking`);
  }
  // The man in view still counts for more.
  const logic = started({ rng: seeded(3), target: 99 });
  assert.ok(logic.decide(logic.state.current.correct, { needClean: true, needAnomaly: true }).next.anomaly);
});
