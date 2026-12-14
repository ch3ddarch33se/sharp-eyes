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

// Every line of Draft 3 is still held in the data files. (Since the 2026-12-13 redesign the
// hallway no longer plays Draft 3 beat by beat; this check is replaced by a key-lines
// check when Day 1 is rebuilt.)
test('every canon line is still referenced by the story data', async () => {
  const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');
  const sources = [
    'data/hallwayBeats.js',
    'data/streetBeats.js',
    'scenes/kitchen.js',
    'scenes/street.js',
  ]
    .map(read)
    .join('\n');
  const { ENDINGS, fillScreen } = await import('../src/data/endings.js');
  const screen = fillScreen(ENDINGS.exit.screen, { daniel: '99TH', theo: '71ST' }).join(' ');
  const retired = new Set(['x1']); // was narrated by the old scripted hallway scene
  for (const line of CANON_LINES) {
    if (retired.has(line.id)) continue;
    if (line.kind === 'screen') {
      assert.ok(screen.includes(line.text), `exit screen is missing: ${line.text}`);
    } else {
      assert.ok(
        sources.includes(`'${line.id}'`) || sources.includes(`CANON.${line.id}.`) || sources.includes(`CANON.${line.id})`),
        `canon line ${line.id} is never shown: ${line.text}`,
      );
    }
  }
});
