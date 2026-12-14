import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHesitation,
  clockAfter,
  falseExitChance,
  walkPercentile,
  contributionPercent,
  signed,
  exitScreenLines,
  familyNote,
} from '../src/game/walkRules.js';
import { DAYS, CLOCK, SCORING, EXIT_LINES, BILL, CITIZEN, TILES_EXCHANGE, FAMILY_NOTES, NOTE_RULES, dayData } from '../src/data/days.js';
import { ANOMALY_BY_ID } from '../src/data/anomalies.js';
import { SCREEN_TEXT } from '../src/data/canon.js';
import { ordinal } from '../src/game/scoring.js';

const run = (h, seconds, opts) => {
  let noted = 0;
  for (let t = 0; t < seconds; t += 1 / 60) if (h.update(1 / 60, opts)) noted += 1;
  return noted;
};

test('hesitation: standing still fills the meter, walking empties it', () => {
  const h = createHesitation({ fillSeconds: 5, drainSeconds: 7 });
  assert.equal(run(h, 4.5, { moving: false }), 0);
  assert.ok(h.level > 0.85 && h.level < 1);
  run(h, 3.5, { moving: true });
  assert.ok(h.level > 0.3 && h.level < 0.5, `walking drains it (${h.level})`);
  run(h, 10, { moving: true });
  assert.equal(h.level, 0);
  assert.equal(h.count, 0);
});

test('hesitation: a full meter is noted once, then starts again after a pause', () => {
  const h = createHesitation({ fillSeconds: 5, drainSeconds: 7, restSeconds: 1.5 });
  assert.equal(run(h, 5.2, { moving: false }), 1);
  assert.equal(h.count, 1);
  assert.ok(h.level < 0.05);
  // Standing for another 13 seconds: two more (1.5 s rest + 5 s fill each).
  assert.equal(run(h, 13.2, { moving: false }), 2);
  assert.equal(h.count, 3);
});

test('hesitation: not counted while the walk is not running (loop zero), and a spike can tip it', () => {
  const h = createHesitation({ fillSeconds: 5 });
  assert.equal(run(h, 30, { moving: false, active: false }), 0);
  assert.equal(h.level, 0);
  assert.equal(h.spike(0.6), false);
  assert.equal(h.spike(0.6), true);
  assert.equal(h.count, 1);
  assert.equal(h.spike(5), false, 'not twice in the same breath');
  h.reset();
  assert.equal(h.count, 0);
  // Bad input does nothing.
  assert.equal(h.update(NaN, { moving: false }), false);
  assert.equal(h.spike('x'), false);
});

test('the clock: a minute a loop, and late after the bell', () => {
  assert.deepEqual(clockAfter(0, CLOCK), { text: '07:40', lateMinutes: 0, late: false });
  assert.equal(clockAfter(9, CLOCK).text, '07:49', 'a perfect walk is nine loops');
  assert.equal(clockAfter(20, CLOCK).late, false, 'on the bell is not late');
  assert.deepEqual(clockAfter(23, CLOCK), { text: '08:03', lateMinutes: 3, late: true });
  assert.equal(clockAfter(-4, CLOCK).text, '07:40');
  assert.equal(clockAfter(NaN, CLOCK).text, '07:40');
  // There is room for mistakes before being late.
  const spare = (CLOCK.bellMinutes - CLOCK.startMinutes) / CLOCK.minutesPerLoop - 9;
  assert.ok(spare >= 6 && spare <= 15, `spare loops: ${spare}`);
});

test('the false exit is offered only to someone who is struggling, and never as a certainty', () => {
  const rule = dayData(1).walk.falseExit;
  assert.equal(falseExitChance({ resets: 0, hesitations: 0 }, rule), 0);
  assert.equal(falseExitChance({ resets: 1, hesitations: 2 }, rule), 0);
  const a = falseExitChance({ resets: 2, hesitations: 0 }, rule);
  const b = falseExitChance({ resets: 4, hesitations: 2 }, rule);
  assert.ok(a > 0 && b > a && b <= rule.most);
  assert.ok(falseExitChance({ resets: 0, hesitations: 3 }, rule) > 0, 'hesitating enough brings it too');
  assert.equal(falseExitChance({ resets: 50, hesitations: 50 }, rule), rule.most);
  assert.equal(falseExitChance({ resets: 5 }, {}), 0, 'no rule, no offer');
});

test('score: a perfect walk is the 99th percentile; mistakes, hesitations and lateness cost', () => {
  assert.equal(walkPercentile({}, SCORING), 99);
  assert.equal(walkPercentile({ resets: 1 }, SCORING), 91);
  assert.equal(walkPercentile({ resets: 1, hesitations: 2, lateMinutes: 3 }, SCORING), 99 - 8 - 8 - 6);
  assert.equal(walkPercentile({ resets: 40 }, SCORING), 1);
  assert.equal(walkPercentile({ resets: -3, hesitations: NaN }, SCORING), 99);
  assert.equal(walkPercentile(undefined, SCORING), 99);
});

test("the bill: Draft 3's figure is reproduced (71st percentile is +18%)", () => {
  assert.equal(contributionPercent(71, SCORING), 18);
  assert.equal(contributionPercent(99, SCORING), 1);
  assert.ok(contributionPercent(50, SCORING) > 18);
  assert.ok(contributionPercent(1, SCORING) <= 62);
  assert.equal(signed(18), '+18');
  assert.equal(signed(0), '+0');
  // The same sentence as Draft 3's, with a number where the name was.
  const line = BILL.line.replace('{number}', 'X').replace('{percent}', signed(18));
  assert.equal(line.replace('CITIZEN X', 'THEO'), SCREEN_TEXT.taxLine);
});

test('the exit screen: the citizen line, only the flags that apply, then the trial', () => {
  const base = { percentile: 99, ordinal: ordinal(99), number: CITIZEN.number, trialLine: SCREEN_TEXT.exitTrial };
  assert.deepEqual(exitScreenLines(base, EXIT_LINES), [
    `CITIZEN ${CITIZEN.number} — 99TH PERCENTILE.`,
    'TRIAL 0417. SURFACE COLOUR. ERROR RATE UNCHANGED. APPROVED.',
  ]);
  const all = exitScreenLines({ ...base, percentile: 71, ordinal: ordinal(71), hesitations: 2, lateMinutes: 4, carryingNotes: true }, EXIT_LINES);
  assert.deepEqual(all, [
    `CITIZEN ${CITIZEN.number} — 71ST PERCENTILE.`,
    'HESITATION NOTED.',
    'LATE: 4 MIN.',
    'UNAUTHORIZED MATERIAL NOTED.',
    'TRIAL 0417. SURFACE COLOUR. ERROR RATE UNCHANGED. APPROVED.',
  ]);
});

test('day data: every anomaly named exists, Day 1 has the showcase beats, key lines are word for word', () => {
  for (const d of DAYS) {
    for (const id of [...d.walk.first, ...d.walk.pool]) assert.ok(ANOMALY_BY_ID[id], `day ${d.day}: no anomaly "${id}"`);
    assert.ok(d.walk.pool.every((id) => !ANOMALY_BY_ID[id].story));
    assert.equal(d.walk.target, 8, 'the way out is always EXIT 8');
    assert.equal(d.walk.signStep, undefined, 'the sign counts one per right answer, nothing else');
  }
  const one = dayData(1);
  assert.equal(one.trial.line, 'TRIAL 0417. SURFACE COLOUR. ERROR RATE UNCHANGED. APPROVED.');
  assert.ok(one.walk.first.length >= 1, 'one obvious anomaly early');
  assert.equal(one.outside.tilesExchange, true);
  assert.deepEqual(
    TILES_EXCHANGE.map((l) => l.text),
    ['Danny, why are the tiles red?', "Don't worry about the tiles. Just focus on the hair."],
  );
  assert.equal(dayData(99).day, DAYS[DAYS.length - 1].day);
});

test('the note on the bill follows how the walk went', () => {
  const note = (r) => familyNote(r, FAMILY_NOTES, NOTE_RULES);
  const by = Object.fromEntries(FAMILY_NOTES.map((n) => [n.when, n.text]));
  assert.equal(note({ percent: 1 }), by.low);
  assert.equal(note({ percent: 6 }), by.otherwise);
  assert.equal(note({ percent: 6, hesitations: 1 }), by.hesitation);
  assert.equal(note({ percent: 20, hesitations: 1 }), by.high);
  assert.equal(note({ percent: 20, lateMinutes: 2 }), by.late);
  assert.equal(familyNote({ percent: 1 }, [], NOTE_RULES), '');
  assert.ok(FAMILY_NOTES.every((n) => n.text === n.text.toLowerCase() && n.text.length < 30), 'short, in the same hand as "talk to him"');
});
