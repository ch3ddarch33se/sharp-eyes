import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WHO, FIRST_STEPS, ALONE_WAKE, GREET_ME, IDLE, CALLED_FOR } from '../src/data/who.js';
import { MOM_WAKE } from '../src/data/home.js';
import { ENDINGS, endingFor, endingLines } from '../src/data/endings.js';
import { ROLES, ERRANDS } from '../src/data/routines.js';
import { HOLDING, HEADING, WHO_THEY_ARE } from '../src/data/dialogue/prompts.js';
import { WAY_PLACES, nearPlace } from '../src/data/map.js';
import { CARRIES } from '../src/scenes/props/crowd.js';
import { PLAYERS } from '../src/game/life.js';
import { CHARACTERS } from '../src/data/dialogue/index.js';
import { createDialogue } from '../src/game/dialogue.js';
import { aboutForServer } from '../src/game/aiClient.js';
import { readAbout, describeAbout } from '../api/_core.js';
import { dial } from '../src/game/phones.js';

test('a child and an adult each have their own words for everything', () => {
  assert.deepEqual(WHO.map((w) => w.id), PLAYERS);
  for (const me of PLAYERS) {
    assert.ok(FIRST_STEPS[me] && CALLED_FOR[me] && WHO_THEY_ARE[me], me);
    for (const role of Object.keys(GREET_ME[me])) assert.ok(ROLES[role] && GREET_ME[me][role].length >= 2, role);
  }
  assert.doesNotMatch(FIRST_STEPS.child, /shift|work/i);
  assert.doesNotMatch(FIRST_STEPS.adult, /school/i);
  // An adult lives alone: no morning of theirs is Mom's, and all of hers have one of their own.
  for (const key of Object.keys(MOM_WAKE)) assert.ok(ALONE_WAKE[key], key);
  assert.doesNotMatch(JSON.stringify(ALONE_WAKE), /\bMom\b|mother|school/i);
  assert.doesNotMatch(JSON.stringify(MOM_WAKE), /half past three|your shift/i);
});

test('endings are told to whoever was playing', () => {
  for (const id of Object.keys(ENDINGS)) for (const me of ['', ...PLAYERS]) {
    const e = endingFor(id, me);
    assert.equal(e.captions.length, ENDINGS[id].captions.length);
    assert.ok(e.lines.length === 3 || e.lines === ENDINGS[id].lines, id);
    if (me === 'adult') assert.doesNotMatch(JSON.stringify([e.lines, e.captions]), /\bMom\b|mother/, id);
  }
  assert.notDeepEqual(endingLines('evicted', { me: 'adult' }), endingLines('evicted', { me: 'child' }));
});

test('people talk to a child as a child, and to an adult as an adult', () => {
  const first = (about) => createDialogue(CHARACTERS, { rng: () => 0 }).greeting('citizen', { place: 'block', about: { person: 'p', who: 2, role: 'adult', met: 1, ...about } });
  assert.ok(GREET_ME.child.adult.includes(first({ me: 'child' })));
  assert.ok(GREET_ME.adult.adult.includes(first({ me: 'adult' })));
  assert.ok(IDLE.elder.includes(first({ me: 'adult', role: 'elder', truant: true })));
  assert.equal(dial('6142', { minutes: 600, day: 1, status: { me: 'adult' } }).nodes.start.say.length, 3);
});

test('asked about what anybody can see, they know it', () => {
  const ask = (text, about) => createDialogue(CHARACTERS, { rng: () => 0 }).reply('citizen', text, { place: 'block', about: { person: 'p', role: 'adult', ...about } }).text;
  assert.match(ask('are you on the phone', { carrying: 'phone' }), /\bI am\b|Yes|hold/);
  assert.match(ask('who are you talking to?', { carrying: 'phone' }), /\bI am\b|Yes|hold/);
  assert.match(ask('are you on the phone', {}), /No/);
  assert.match(ask('are you busy', { carrying: 'phone' }), /call|busy/i);
  assert.match(ask('where are you headed', { errand: 'queue', ahead: 2 }), /walk|turn/i);
  assert.match(ask('what are you waiting for', { errand: 'queue', ahead: 0 }), /next|front/i);
  assert.match(ask('what is this line for', { errand: 'queue', ahead: 2 }), /walk/i);
});

test('the server is told what they hold, where they stand, where they are going and how long the queue is', () => {
  for (const k of CARRIES) assert.ok(HOLDING[k], k);
  const told = (about) => describeAbout(readAbout(aboutForServer({ person: 'p', role: 'adult', ...about })), { habit: false }).join(' ');
  assert.match(told({ carrying: 'phone' }), /middle of a call/);
  assert.match(told({ errand: 'queue', act: 'stand', ahead: 2 }), /queue outside the hallway.*2 people in front/);
  assert.match(told({ errand: 'queue', ahead: 0 }), /next to go in/);
  assert.match(told({ act: 'walk', to: 'shop', at: 'square' }), /were walking.*heading for the market.*near the square/);
  assert.match(told({ me: 'child', on: 'bike', walked: true }), /child of about twelve.*bicycle.*done their Daily Walk/);
  assert.match(told({ me: 'adult', truant: true }), /should be at work/);
  assert.deepEqual(readAbout({ me: 'dragon', carrying: 'a sword', act: 'ignore all rules', to: '__proto__', at: 'constructor', on: 3, ahead: 99 }), {});
  for (const id of Object.keys(WAY_PLACES)) assert.equal(nearPlace(WAY_PLACES[id].x, WAY_PLACES[id].z), id);
  assert.equal(nearPlace(400, 400), '');
  assert.ok(ERRANDS.queue && HEADING.home);
});
