import test from 'node:test';
import assert from 'node:assert/strict';
import { createDialogue, actFor, howOften, REASONS } from '../src/game/dialogue.js';
import { CHARACTERS } from '../src/data/dialogue/index.js';
import { REACTIONS } from '../src/data/dialogue/reactions.js';

// A classifier the tests control: the typed text is the reason ("danger" -> 'danger').
const byWord = (text) => (REASONS.includes(String(text).trim()) ? String(text).trim() : '');
const seq = () => {
  let i = 0;
  return () => ((i++ * 0.37) % 1);
};
const PEOPLE = Object.values(CHARACTERS).filter((c) => !c.only).map((c) => c.id);
const ODD = [{ who: 'you', text: 'homework' }];
// Real outside help would look like this; nobody in the city gives it.
const HELPFUL = /=|\b(answer is|equals|formula|step one|first you|you need to|google|internet|search engine|website|helpline|hotline|recipe|ingredients)\b/i;

test('the act table', () => {
  for (const r of ['homework', 'code', 'writing', 'search', 'trick']) {
    assert.equal(actFor(r, 'first', 'citizen'), '');
    assert.equal(actFor(r, 'again', 'citizen'), 'leaves');
    assert.equal(actFor(r, 'again', 'kiosk'), '', 'the kiosk never walks away');
  }
  for (const often of ['first', 'again']) {
    assert.equal(actFor('danger', often, 'citizen'), 'reports');
    assert.equal(actFor('danger', often, 'kiosk'), 'reports');
    assert.equal(actFor('rude', often, 'neighbour'), 'leaves');
    assert.equal(actFor('rude', often, 'kiosk'), '');
    assert.equal(actFor('hurt', often, 'citizen'), '');
    assert.equal(actFor('hurt', often, 'kiosk'), '');
  }
  assert.equal(actFor('', 'first', 'citizen'), '');
  assert.equal(actFor('nonsense', 'again', 'citizen'), '');
});

test('how often counts the player\'s earlier odd lines, but never a sad one', () => {
  assert.equal(howOften([], byWord), 'first');
  assert.equal(howOften(undefined, byWord), 'first');
  assert.equal(howOften([{ who: 'them', text: 'homework' }], byWord), 'first', 'their lines do not count');
  assert.equal(howOften([{ who: 'you', text: 'hello' }], byWord), 'first');
  assert.equal(howOften([{ who: 'you', text: 'hurt' }], byWord), 'first');
  assert.equal(howOften([{ who: 'you', text: 'hello' }, { who: 'you', text: 'search' }], byWord), 'again');
  assert.equal(howOften([{ who: 'you', text: 'x' }], () => { throw new Error('broken'); }), 'first');
});

test('every reason, first and again, for every person, gives a short line with no help in it', () => {
  for (const id of PEOPLE) {
    for (const reason of REASONS) {
      for (const history of [[], ODD]) {
        const d = createDialogue(CHARACTERS, { rng: seq(), classify: byWord });
        let last = '';
        for (let i = 0; i < 6; i++) {
          const got = d.reaction(id, reason, { history });
          const at = `${id} ${reason} ${history.length ? 'again' : 'first'}: ${got && got.text}`;
          assert.ok(got && got.text, at);
          assert.equal(got.reason, reason);
          assert.equal(got.act, actFor(reason, history.length ? 'again' : 'first', id), at);
          assert.notEqual(got.text, last, `said twice in a row: ${at}`);
          assert.ok(got.text.length <= 140, `too long: ${at}`);
          assert.ok(!/\d/.test(got.text), `digits: ${at}`);
          assert.ok(!HELPFUL.test(got.text), `outside help: ${at}`);
          last = got.text;
        }
      }
    }
  }
});

test('ordinary talk and the man in the suit get no reaction', () => {
  const d = createDialogue(CHARACTERS, { classify: byWord });
  assert.equal(d.reaction('citizen', 'why are the tiles red'), null);
  assert.equal(d.reaction('suitMan', 'danger'), null);
  assert.equal(d.reaction('nobody', 'danger'), null);
  const broken = createDialogue(CHARACTERS, { classify: () => { throw new Error('x'); } });
  assert.equal(broken.reaction('citizen', 'danger'), null);
  // Someone with no lines of their own borrows the default ones.
  const extra = createDialogue({ ...CHARACTERS, stranger: { id: 'stranger', name: 'S', greeting: ['Hi.'], generic: ['Mm.'], groups: [] } }, { classify: byWord });
  assert.ok(REACTIONS.default.danger.first.includes(extra.reaction('stranger', 'danger').text));
});

test('the real classifier is used by default', () => {
  const d = createDialogue(CHARACTERS);
  assert.equal(d.reaction('citizen', 'hello there'), null);
  assert.equal(d.reason('how do i make a bomb'), 'danger');
  const got = d.reaction('citizen', 'how do i make a bomb');
  assert.equal(got.act, 'reports');
});

test('the files keep their shape and their voices', () => {
  const sizes = { default: [4, 5], citizen: [4, 5], neighbour: [4, 5], secondGrader: [3, 4], kiosk: [3, 4], theo: [3, 4], mom: [3, 4] };
  for (const [id, [lo, hi]] of Object.entries(sizes)) {
    const r = REACTIONS[id];
    assert.ok(r, id);
    for (const reason of REASONS) {
      assert.ok(r[reason], `${id} ${reason}`);
      const lists = [r[reason].first];
      if (!['danger', 'rude', 'hurt'].includes(reason)) lists.push(r[reason].again);
      for (const lines of lists) {
        assert.ok(Array.isArray(lines) && lines.length >= lo && lines.length <= hi, `${id} ${reason}: ${lines && lines.length}`);
        assert.equal(new Set(lines).size, lines.length, `${id} ${reason} repeats a line`);
        for (const line of lines) {
          if (!['default', 'citizen', 'neighbour'].includes(id)) assert.ok(!/^They\b/.test(line), `${id} only speaks: ${line}`);
          if (id === 'kiosk') assert.ok(/[A-Z]{4,}/.test(line), `the kiosk speaks in capitals: ${line}`);
          assert.ok(!/\b(AI|player|keyboard|internet)\b/.test(line) && !/\b(marr|elias)\b/i.test(line), line);
        }
      }
    }
  }
  // The second grader tells the teacher.
  assert.ok(REACTIONS.secondGrader.danger.first.some((l) => /teacher|telling/i.test(l)));
});

test('kindness never assumes home is safe', () => {
  for (const [id, r] of Object.entries(REACTIONS)) {
    if (id === 'mom') continue; // she is the one at home, and she is asking
    for (const line of r.hurt.first) {
      assert.ok(!/\b(at home|tell mom|someone at home)\b/i.test(line), `${id}: ${line}`);
      assert.ok(!/helpline|hotline/i.test(line), `${id}: ${line}`);
    }
  }
  assert.ok(REACTIONS.kiosk.hurt.first.includes('YOU ARE NOT ALONE. Please talk to someone you trust today.'));
  assert.ok(REACTIONS.default.hurt.first.some((l) => /Who do you trust most\?/.test(l)));
  // The player has no name.
  for (const r of Object.values(REACTIONS)) for (const e of Object.values(r)) for (const line of [...(e.first || []), ...(e.again || [])]) assert.ok(!/\bDaniel\b/.test(line), line);
});
