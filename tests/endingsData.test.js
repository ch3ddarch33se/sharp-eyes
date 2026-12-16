import test from 'node:test';
import assert from 'node:assert/strict';
import { ENDINGS, ENDING_ORDER, ENDING_SCREEN, WITHDRAWN_SCREEN, endingLines, endingCard, endingHints, endingList, isEnding } from '../src/data/endings.js';
import { SCREEN_TEXT } from '../src/data/canon.js';

// The ids every area of the game agrees on (shared notes).
const IDS = ['walker', 'forfeit', 'slow', 'underfoot', 'handed', 'fell', 'instep', 'overhead', 'centre', 'driver', 'evicted', 'content', 'curtains', 'bus', 'lost', 'observer', 'doors', 'under', 'lookup', 'withdrawn'];

const allWords = (e) => [e.title, e.hint, e.centre || '', ...e.lines, ...e.captions.map((c) => c.text)];

test('there are exactly the twenty agreed endings, each once in the order', () => {
  assert.deepEqual([...ENDING_ORDER].sort(), [...IDS].sort());
  assert.deepEqual(Object.keys(ENDINGS).sort(), [...IDS].sort());
  for (const id of IDS) assert.ok(isEnding(id));
  assert.equal(isEnding('exit'), false);
  assert.equal(isEnding('toString'), false);
});

test('every ending has a title, a kind, 2-4 card lines, timed captions and a hint', () => {
  for (const id of IDS) {
    const e = ENDINGS[id];
    assert.match(e.title, /^[A-Z ]+$/, id);
    assert.ok(['bad', 'strange', 'good'].includes(e.kind), id);
    assert.ok(e.lines.length >= 2 && e.lines.length <= 4, id);
    assert.ok(e.captions.length >= 3, id);
    let last = -1;
    for (const c of e.captions) {
      assert.ok(c.at > last, `${id}: captions in time order`);
      last = c.at;
      if (c.kind === 'dialogue') assert.ok(c.speaker, `${id}: a dialogue line names its speaker`);
    }
    assert.ok(e.hint && e.hint.endsWith('.'), id);
  }
  assert.equal(ENDINGS.under.kind, 'good');
  assert.equal(ENDINGS.lookup.kind, 'good');
  assert.equal(ENDINGS.withdrawn.kind, 'good');
  assert.equal(ENDING_ORDER[ENDING_ORDER.length - 1], 'withdrawn', 'the deepest one is the last door');
});

test('the words keep the house rules: short lines, weekdays only, no names from the story', () => {
  for (const id of IDS) {
    for (const w of allWords(ENDINGS[id])) {
      assert.ok(w.length <= 90, `${id}: "${w}" is too long`);
      assert.doesNotMatch(w, /\bDay \d/i, id);
      assert.doesNotMatch(w, /\b(Daniel|Danny|Theo)\b/, id);
      assert.doesNotMatch(w, /\d+ points?\b/i, id); // scores are percentiles
    }
  }
});

test('card lines fill in the facts and leave out a line whose fact is missing', () => {
  assert.deepEqual(endingLines('bus', { credits: 12 })[2], '12 credits left. There is nothing to spend them on.');
  assert.equal(endingLines('bus', {}).length, 2);
  assert.equal(endingLines('bus', { credits: 'lots' }).length, 3);
  assert.equal(endingLines('observer', { informed: 3.2 })[1].startsWith('3 names'), true);
  assert.deepEqual(endingLines('nope', {}), []);
  assert.equal(endingLines('walker', null).length, 2);
});

test('the card counts this ending as found and lights the right doors', () => {
  const card = endingCard({ id: 'bus', found: ['walker', 'lookup', 'nonsense'], facts: {} });
  assert.equal(card.counter, 'ENDING 14');
  assert.equal(card.tally, '3 OF 20 FOUND');
  assert.equal(card.doors.length, 20);
  assert.deepEqual(card.doors.filter((d) => d.lit).map((d) => d.id), ['walker', 'bus', 'lookup']);
  assert.equal(card.doors.find((d) => d.current).id, 'bus');
  assert.equal(endingCard({ id: 'nope' }), null);
  assert.ok(ENDING_SCREEN.again && ENDING_SCREEN.title);
});

test('the title screen gets a hint for every ending not found yet', () => {
  const hints = endingHints(['bus', 'walker']);
  assert.equal(hints.length, 18);
  assert.ok(!hints.some((h) => h.id === 'bus'));
  assert.equal(endingHints().length, 20);
  assert.equal(endingHints(IDS).length, 0);
});

test('the title screen lists all twenty, names only for the ones found', () => {
  const list = endingList(['withdrawn']);
  assert.equal(list.length, 20);
  assert.deepEqual(list[19], { id: 'withdrawn', kind: 'good', found: true, text: 'WITHDRAWN' });
  assert.equal(list[0].text, ENDINGS.walker.hint);
});

test('WITHDRAWN agrees with the exit screen and never calls the colour red', () => {
  const S = WITHDRAWN_SCREEN;
  assert.ok(SCREEN_TEXT.exitTrial.startsWith(`${S.trial} ${S.rate}`), 'the exit screen\'s own words');
  assert.equal(S.settled, '+5%', 'withdrawn if the error rate rises by five percent');
  assert.ok(S.settling.length >= 4 && S.settling.every((v) => /^\+\d\.\d%$/.test(v)));
  const words = [S.trial, S.rate, S.verdict, ...S.settling, ...allWords(ENDINGS.withdrawn)];
  for (const w of words) assert.doesNotMatch(w, /\bred\b/i, w);
});
