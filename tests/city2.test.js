import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDialogue } from '../src/game/dialogue.js';
import { CHARACTERS } from '../src/data/dialogue/index.js';
import neighbour from '../src/data/dialogue/neighbour.js';
import { CHARACTER_PROMPTS } from '../src/data/dialogue/prompts.js';
import { CLUES } from '../src/data/clues.js';
import {
  CITY_CHARACTERS, CITY_PROMPTS, CITY_VOICES, CITY_MACHINES, CITY_CLUES, cityClueFor, STRANGER_KINDS,
} from '../src/data/dialogue/city2.js';

const IDS = ['grocer', 'cafe', 'barber', 'wife', 'gardener', 'bargee', 'guard', 'caretaker', 'foreman', 'clerk', 'operator', 'stranger', 'raver', 'dealer'];
const strings = (v) => Array.isArray(v) && v.length > 0 && v.every((s) => typeof s === 'string' && s.trim());

// Problems with a character's shape, as src/game/dialogue.js reads it ([] when there are none).
function shapeProblems(c) {
  const bad = [];
  const groupsOk = (groups, where) => {
    if (!Array.isArray(groups)) return bad.push(`${where}: groups is not a list`);
    const ids = new Set();
    for (const g of groups) {
      if (!g || typeof g.id !== 'string' || !g.id) bad.push(`${where}: a group without an id`);
      else if (ids.has(g.id)) bad.push(`${where}: group ${g.id} twice`);
      else ids.add(g.id);
      if (!strings(g.keywords)) bad.push(`${where}/${g.id}: keywords`);
      if (!strings(g.lines)) bad.push(`${where}/${g.id}: lines`);
      if (g.also !== undefined && !strings(g.also)) bad.push(`${where}/${g.id}: also`);
    }
  };
  if (typeof c.id !== 'string' || !c.id) bad.push('id');
  if (typeof c.name !== 'string' || !c.name) bad.push('name');
  if (typeof c.hint !== 'string' || !c.hint) bad.push('hint');
  for (const f of ['greeting', 'generic', 'goodbye']) if (!strings(c[f])) bad.push(f);
  groupsOk(c.groups, c.id);
  if (c.places !== undefined) {
    if (!c.places || typeof c.places !== 'object') bad.push('places');
    else {
      for (const [name, p] of Object.entries(c.places)) {
        for (const f of ['greeting', 'generic', 'goodbye']) if (p[f] !== undefined && !strings(p[f])) bad.push(`${name}.${f}`);
        if (p.groups !== undefined) groupsOk(p.groups, `${c.id}.${name}`);
      }
    }
  }
  if (c.says !== undefined) for (const [k, v] of Object.entries(c.says)) if (!strings(v)) bad.push(`says.${k}`);
  return bad;
}

// Every line a character can say, each list once.
function linesOf(c) {
  const lists = new Set([c.greeting, c.generic, c.goodbye, c.metAgain, ...c.groups.map((g) => g.lines), ...Object.values(c.says || {})]);
  for (const p of Object.values(c.places || {})) {
    for (const f of ['greeting', 'generic', 'goodbye']) lists.add(p[f]);
    for (const g of p.groups || []) lists.add(g.lines);
  }
  return [...lists].filter(Array.isArray).flat();
}

test('the checker passes the existing neighbour, and fails a broken one', () => {
  assert.deepEqual(shapeProblems(neighbour), []);
  assert.ok(shapeProblems({ ...neighbour, greeting: [] }).length);
  assert.ok(shapeProblems({ ...neighbour, groups: [{ id: 'x', keywords: [], lines: ['a'] }] }).length);
});

test('all fourteen are there, in the shape the existing characters have', () => {
  assert.deepEqual(Object.keys(CITY_CHARACTERS).sort(), [...IDS].sort());
  for (const id of IDS) {
    const c = CITY_CHARACTERS[id];
    assert.equal(c.id, id);
    assert.deepEqual(shapeProblems(c), [], id);
    assert.ok(!Object.hasOwn(CHARACTERS, id), `${id} is already an old character`);
  }
});

test('enough of everything', () => {
  for (const id of IDS) {
    const c = CITY_CHARACTERS[id];
    assert.ok(c.greeting.length >= 6, `${id} greetings`);
    assert.ok(c.groups.length >= 14, `${id} groups: ${c.groups.length}`);
    for (const g of c.groups) assert.ok(g.lines.length >= 3, `${id}/${g.id} has ${g.lines.length} lines`);
    assert.ok(c.generic.length >= 12, `${id} generic`);
    assert.ok(c.goodbye.length >= 5, `${id} goodbyes`);
  }
});

test('no line is said twice anywhere, none is an old line, and all are short', () => {
  const old = new Set(Object.values(CHARACTERS).filter((c) => !c.only).flatMap(linesOf));
  const seen = new Map();
  for (const id of IDS) {
    for (const line of linesOf(CITY_CHARACTERS[id])) {
      assert.ok(!seen.has(line), `"${line}" is in ${seen.get(line)} and ${id}`);
      seen.set(line, id);
      assert.ok(!old.has(line), `"${line}" is an old line`);
      assert.ok(line.length <= 160, `${id}: ${line.length} characters: ${line}`);
    }
  }
  assert.ok(seen.size > 1000, `${seen.size} lines`);
});

test('every keyword finds its own group through createDialogue', () => {
  const d = createDialogue(CITY_CHARACTERS, { rng: () => 0 });
  for (const id of IDS) {
    const c = CITY_CHARACTERS[id];
    for (const g of c.groups) for (const k of g.keywords) assert.equal(d.match(id, k), g.id, `${id}: "${k}"`);
    for (const [place, p] of Object.entries(c.places || {})) {
      for (const g of p.groups || []) for (const k of g.keywords) assert.equal(d.match(id, k, { place }), g.id, `${id}.${place}: "${k}"`);
    }
  }
});

test('ordinary questions get their own voice, and every greeting and goodbye works', () => {
  const d = createDialogue({ ...CHARACTERS, ...CITY_CHARACTERS }, { rng: () => 0 });
  for (const id of IDS) {
    const c = CITY_CHARACTERS[id];
    const how = d.reply(id, 'hru');
    assert.ok(c.groups.find((g) => g.id === 'how').lines.includes(how.text), `${id}: ${how.text}`);
    const job = d.reply(id, 'what is your job');
    assert.ok(c.groups.find((g) => g.id === 'job').lines.includes(job.text), `${id}: ${job.text}`);
    assert.ok(d.greeting(id, { about: { minutes: 8 * 60, day: 1 } }));
    assert.ok(d.greeting(id, { about: { minutes: 21 * 60, day: 1 } }));
    assert.ok(d.goodbye(id));
    assert.ok(d.reply(id, 'xyzzy plover').text, `${id} generic`);
    for (const place of Object.keys(c.places || {})) assert.ok(d.greeting(id, { place }), `${id}.${place}`);
  }
});

test('nothing breaks canon: no name for the bronze man, no anomalies, no real places, no red from the department', () => {
  const FORBIDDEN = /\bmarr\b|anomal|\b(london|paris|toronto|ottawa|canada|america|england|britain|europe|new york|china|japan|india|africa|australia|tokyo|berlin)\b/i;
  for (const id of IDS) {
    for (const line of linesOf(CITY_CHARACTERS[id])) assert.ok(!FORBIDDEN.test(line), `${id}: ${line}`);
    const p = JSON.stringify(CITY_PROMPTS[id]);
    assert.ok(!FORBIDDEN.test(p), `${id} prompt`);
  }
  // The government never calls the tiles red.
  for (const line of linesOf(CITY_CHARACTERS.clerk)) assert.ok(!/\bred\b/i.test(line.replace(/red line/gi, '')), line);
  // Nobody guesses who the player is.
  for (const id of IDS) for (const line of linesOf(CITY_CHARACTERS[id])) assert.ok(!/(^|, )(son|sir|miss|young man|young lady|my boy|my girl)[,.!?]/i.test(line), `${id}: ${line}`);
});

test('the three who hold a clue give it when asked the right way', () => {
  for (const [id, groups] of Object.entries(CITY_CLUES)) {
    for (const [group, clue] of Object.entries(groups)) {
      assert.ok(CLUES[clue], clue);
      assert.ok(CITY_CHARACTERS[id].groups.some((g) => g.id === group), `${id}/${group}`);
    }
  }
  const d = createDialogue(CITY_CHARACTERS, { rng: () => 0 });
  const asked = (id, text, place) => cityClueFor(id, d.reply(id, text, { place }).group);
  assert.equal(asked('wife', 'tell me about the red scarf'), 'bronze.wife');
  assert.equal(asked('wife', 'did someone from the hospital visit you', 'phone'), 'bronze.wife');
  assert.equal(asked('bargee', 'where does the canal go'), 'leave.barge');
  assert.equal(asked('guard', 'how do i get a permit'), 'leave.permit');
  assert.equal(asked('guard', 'nice weather'), '');
  assert.equal(asked('wife', 'how are you'), '');
  assert.equal(cityClueFor('nobody', 'scarf'), '');
});

test('what nobody is meant to ask is answered in their own words first', () => {
  const d = createDialogue(CITY_CHARACTERS, { rng: () => 0 });
  const r = d.reply('bargee', 'can i get out of the city on your boat');
  assert.ok(r.fx.suspect > 0);
  assert.ok(CITY_CHARACTERS.bargee.groups.some((g) => g.id === r.group && g.lines.includes(r.text)), r.text);
  const w = d.reply('grocer', 'what is behind the wall');
  assert.equal(w.group, 'wall');
});

test('prompts, voices and machines are in the form prompts.js has', () => {
  const form = CHARACTER_PROMPTS.neighbour;
  for (const id of IDS) {
    const p = CITY_PROMPTS[id];
    assert.equal(typeof p.listener, 'string', id);
    assert.equal(typeof p.voice, 'string', id);
    assert.ok(p.voice.length > 200 && p.voice.length < 900, `${id} voice ${p.voice.length}`);
    assert.ok(strings(p.knows) && p.knows.length <= (p.raves ? 7 : 4), id);
    if (p.places) for (const v of Object.values(p.places)) assert.equal(typeof v, 'string');
    assert.ok(Object.keys(p).every((k) => ['listener', 'voice', 'knows', 'places', 'machine', 'raves'].includes(k)), id);
    for (const t of CITY_VOICES[id]) assert.ok(CITY_CHARACTERS[id].groups.some((g) => g.id === t), `${id} voice ${t}`);
    // The model never sees the line that gives a clue away before it is asked for.
    for (const g of Object.keys(CITY_CLUES[id] || {})) assert.ok(!CITY_VOICES[id].includes(g));
  }
  assert.equal(typeof form.voice, 'string');
  assert.deepEqual(CITY_MACHINES, ['operator', 'stranger']);
  assert.equal(STRANGER_KINDS.length, 6);
  assert.ok(CITY_CHARACTERS.wife.places.phone && CITY_PROMPTS.wife.places.phone);
});
