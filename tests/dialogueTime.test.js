import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDialogue } from '../src/game/dialogue.js';
import { ALL_CHARACTERS } from '../src/data/dialogue/index.js';

test('asked for the time again and again, they look at the clock every time', () => {
  const d = createDialogue(ALL_CHARACTERS);
  const id = 'parent';
  const history = [];
  for (const [minutes, clock] of [[526, '08:46'], [535, '08:55'], [570, '09:30'], [571, '09:31']]) {
    const about = { person: 'mom', role: 'parent', day: 1, minutes, clock };
    const { text } = d.reply(id, 'what time is it?', { place: 'home', about, history: history.slice() });
    assert.ok(text.includes(clock), `${clock}: "${text}"`);
    history.push({ who: 'you', text: 'what time is it?' }, { who: 'them', text });
  }
});
