import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { SCREEN_TEXT, POSTER_PARTS } from '../src/data/canon.js';
import { RULES } from '../src/data/uiText.js';
import { BILL, EXIT_LINES, BAND_LINES, TILES_EXCHANGE, CARDS, dayData } from '../src/data/days.js';

// The redesign keeps "key lines only, placed in the world". Each one must be in the data
// word for word, and the place that shows it must take it from the data.

const src = fileURLToPath(new URL('../src/', import.meta.url));
function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : [];
  });
}
const code = Object.fromEntries(files(src).map((p) => [p.slice(src.length), readFileSync(p, 'utf8')]));
const draft = readFileSync(fileURLToPath(new URL('../docs/build-brief.md', import.meta.url)), 'utf8');

test('the key lines are in the data word for word', () => {
  assert.ok(BILL.line.includes('HOUSEHOLD CONTRIBUTION'));
  assert.equal(SCREEN_TEXT.lamppost, 'INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.');
  assert.equal(SCREEN_TEXT.chant, 'Forty days lost. One rule found. Sharp eyes keep us safe.');
  assert.equal(SCREEN_TEXT.poster, 'WATCH FOR DANGER');
  assert.equal(SCREEN_TEXT.posterFull, 'WE ARE WATCHING FOR DANGER');
  assert.equal(SCREEN_TEXT.hesitation, 'HESITATION NOTED');
  assert.equal(BAND_LINES.hesitation, 'HESITATION NOTED');
  assert.equal(SCREEN_TEXT.neverTrust, 'Never trust a face');
  assert.equal(SCREEN_TEXT.beginsClean, 'Every walk begins clean');
  assert.equal(dayData(1).trial.line, 'TRIAL 0417. SURFACE COLOUR. ERROR RATE UNCHANGED. APPROVED.');
  assert.equal(EXIT_LINES.notes, 'UNAUTHORIZED MATERIAL NOTED.');
  assert.deepEqual(
    TILES_EXCHANGE.map((l) => `${l.speaker}: ${l.text}`),
    ['theo: Danny, why are the tiles red?', "daniel: Don't worry about the tiles. Just focus on the hair."],
  );
  assert.equal(RULES.length, 3);
});

test('every key line is also in the brief (nothing here was made up)', () => {
  for (const line of [
    'HOUSEHOLD CONTRIBUTION',
    SCREEN_TEXT.lamppost,
    SCREEN_TEXT.chant,
    SCREEN_TEXT.poster,
    SCREEN_TEXT.posterFull,
    SCREEN_TEXT.hesitation,
    SCREEN_TEXT.neverTrust,
    SCREEN_TEXT.beginsClean,
    SCREEN_TEXT.exitTrial,
    'why are the tiles red?',
    "Don't worry about the tiles",
    'Just focus on the hair.',
    CARDS.walker.lines[0],
    ...RULES,
  ]) {
    assert.ok(draft.includes(line), `not in the brief: ${line}`);
  }
});

test('the places that show the key lines take them from the data', () => {
  const uses = (file, what) => assert.ok(code[file] && code[file].includes(what), `${file} does not use ${what}`);
  uses('scenes/walk.js', 'BAND_LINES');
  uses('scenes/walk.js', 'SCREEN_TEXT.beginsClean');
  uses('scenes/walk.js', 'SCREEN_TEXT.neverTrust');
  uses('scenes/props/corridor.js', 'POSTER_PARTS');
  // The poster's printed parts are the canon line and nothing else.
  const { big, faint } = POSTER_PARTS;
  assert.equal(big.join(' '), SCREEN_TEXT.poster);
  assert.equal(`${faint[0]} ${big[0]}${faint[1]} ${big[1]} ${big[2]}`, SCREEN_TEXT.posterFull);
  uses('ui/hud.js', 'BAND_LINES.title');
  uses('ui/hud.js', 'BAND_LINES.ding');
  uses('scenes/street.js', 'TILES_EXCHANGE');
  uses('scenes/street.js', 'SCREEN_TEXT.neverTrust');
  uses('scenes/street.js', 'SCREEN_TEXT.lamppost');
  uses('main.js', 'BILL.line');
  uses('main.js', 'exitScreenLines');
  uses('main.js', 'day.trial.line');
  // No narration from Draft 3 is played any more.
  for (const [file, text] of Object.entries(code)) {
    if (file.startsWith('data/')) continue;
    assert.ok(!/kind:\s*'narration'/.test(text), `${file} still plays narration`);
    // ...and nothing outside the data reaches for the story's narration lines either.
    if (file === 'scenes/walk.js' || file === 'main.js') {
      assert.ok(!/\bCANON\b|HALLWAY_BEATS|narrate\(/.test(text), `${file} still reaches for the story text`);
    }
  }
});
