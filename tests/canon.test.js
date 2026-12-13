import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CANON_LINES, SCREEN_TEXT } from '../src/data/canon.js';

// Draft 3 is read straight from the brief, so this test fails if the game's copy of the
// story drifts from the source document by even one character.
const brief = readFileSync(fileURLToPath(new URL('../docs/build-brief.md', import.meta.url)), 'utf8');
const start = brief.indexOf('## Draft 3');
const end = brief.indexOf('## World canon for the game');
assert.ok(start > 0 && end > start, 'Draft 3 section not found in the brief');
const draft = brief
  .slice(start, end)
  .split('\n')
  .slice(1) // drop the heading
  .map((l) => l.trim())
  .filter(Boolean)
  .join(' ');

test('Draft 3 was found and is the right size', () => {
  const words = draft.split(/\s+/).length;
  assert.ok(words > 900 && words < 1010, `unexpected word count ${words}`);
  assert.ok(draft.startsWith('The tax bill was still on the fridge.'));
  assert.ok(draft.endsWith('"Just focus on the hair."'));
});

test('the canon lines, joined in order, are Draft 3 word for word', () => {
  const rebuilt = CANON_LINES.map((l) => l.text).join(' ');
  if (rebuilt !== draft) {
    let i = 0;
    while (i < rebuilt.length && rebuilt[i] === draft[i]) i += 1;
    assert.fail(
      `First difference at character ${i}:\n  game:  ...${rebuilt.slice(Math.max(0, i - 40), i + 40)}\n  draft: ...${draft.slice(Math.max(0, i - 40), i + 40)}`,
    );
  }
});

test('every quoted line of dialogue in Draft 3 is inside a canon line', () => {
  const all = CANON_LINES.map((l) => l.text).join('\n');
  const quotes = draft.match(/"[^"]+"/g) || [];
  assert.ok(quotes.length >= 15, `expected many quotes, found ${quotes.length}`);
  for (const q of quotes) {
    // Long speeches are split across captions, so check sentence by sentence.
    for (const sentence of q.replace(/^"|"$/g, '').split(/(?<=[.?!,])\s+/)) {
      assert.ok(all.includes(sentence), `missing dialogue: ${sentence}`);
    }
  }
});

test('screen text matches Draft 3 exactly', () => {
  for (const [key, value] of Object.entries(SCREEN_TEXT)) {
    if (typeof value === 'function') continue;
    assert.ok(draft.includes(value), `SCREEN_TEXT.${key} is not in Draft 3: ${value}`);
  }
  for (const n of [0, 1, 2, 8]) assert.ok(draft.includes(SCREEN_TEXT.exitSign(n)));
});

test('canon line ids are unique and every line has a scene and kind', () => {
  const ids = new Set();
  for (const l of CANON_LINES) {
    assert.ok(!ids.has(l.id), `duplicate id ${l.id}`);
    ids.add(l.id);
    assert.ok(l.scene && l.kind && l.text);
    if (l.kind === 'dialogue') assert.ok(l.speaker, `dialogue ${l.id} needs a speaker`);
  }
});
