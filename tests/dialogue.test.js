import test from 'node:test';
import assert from 'node:assert/strict';
import { createDialogue, normalise, hasKeyword } from '../src/game/dialogue.js';
import { CHARACTERS, REQUIRED_GROUPS } from '../src/data/dialogue/index.js';

const seq = () => {
  let i = 0;
  return () => ((i++ * 0.37) % 1);
};

// Every string a character can say, with where it sits.
function allLines(char) {
  const out = [];
  const add = (where, lines) => (lines || []).forEach((text) => out.push({ where, text }));
  if (char.only) add('only', [char.only]);
  add('greeting', char.greeting);
  add('generic', char.generic);
  add('goodbye', char.goodbye);
  (char.groups || []).forEach((g) => add(`group:${g.id}`, g.lines));
  for (const [place, p] of Object.entries(char.places || {})) {
    add(`${place}.greeting`, p.greeting);
    add(`${place}.generic`, p.generic);
    add(`${place}.goodbye`, p.goodbye);
    (p.groups || []).forEach((g) => add(`${place}.group:${g.id}`, g.lines));
  }
  return out;
}

test('keywords match at the start of a word, with ordinary endings', () => {
  const clean = normalise("Why are the TILES red? I'm tired, and that building is locked.");
  assert.ok(hasKeyword(clean, 'tile'));
  assert.ok(hasKeyword(clean, 'red'));
  assert.ok(hasKeyword(clean, 'lock'));
  assert.ok(!hasKeyword(clean, 'ding'), '"building" is not "ding"');
  assert.ok(!hasKeyword(normalise('I am so tired and scared'), 'red'));
  assert.ok(!hasKeyword(normalise('wait a moment'), 'mom'));
  assert.ok(!hasKeyword(normalise('what is in the lockers'), 'lock'));
  assert.ok(!hasKeyword(normalise('the crosswalk outside'), 'walk'));
  assert.ok(hasKeyword(normalise('He looks worried'), 'worr'));
  assert.ok(hasKeyword(normalise('the construction by the park'), 'construct'));
  assert.ok(hasKeyword(normalise('Who is the man in the grey coat?'), 'grey coat'));
});

test('asking the way gets the way, and asking about a place does not', () => {
  const d = createDialogue(CHARACTERS, { rng: () => 0 });
  for (const [typed, group] of [
    ['where is the walk', 'way_walk'],
    ['how do i get to the hallway', 'way_walk'],
    ['which way is the exit', 'hallway'],
    ['where is the kiosk', 'way_kiosk'],
    ['where is my house', 'way_home'],
    ['how do i find my home', 'way_home'],
    ['where is the school', 'way_school'],
    ['how do i get to the station', 'way_station'],
    ['im lost', 'way'],
    ["I'm lost", 'way'],
    ['i am lost', 'way'],
    ['where am i', 'way'],
    ['what do i do', 'help'],
    ['what do i do in the hallway', 'hallway'],
    ['where is everyone', 'lost'],
    ['who are the lost', 'lost'],
    ['where do you live', 'who'],
    ['where is the moon', null],
    ['where is mom', null],
    ['who lives next door', null],
    ['what is your favourite colour', null],
    ['where is work', 'way_work'],
    ['tell me about the hallway', 'hallway'],
    ['tell me about the walk', 'walk'],
    ['what is the kiosk for', 'kiosk'],
  ]) assert.equal(d.match('citizen', typed), group, typed);
  assert.equal(d.match('secondGrader', 'where is the walk'), 'way');
  for (const [typed, group] of [['where is the school', 'way_school'], ['where is work', 'way_work'], ['where is my house', 'way_home'], ['how do i get to the walk', 'way_walk'], ['where is the station', 'way_station'], ['where do i go', 'way'], ['im lost', 'way']]) {
    assert.equal(d.match('kiosk', typed), group, typed);
  }
  // The kiosk and the child still answer questions about the walk itself.
  assert.equal(d.match('kiosk', 'what is the walk'), 'walk');
  assert.notEqual(d.match('secondGrader', 'is the walk fun'), 'way');
});

test('every character has the groups the brief asks for, with three or more lines each', () => {
  for (const char of Object.values(CHARACTERS)) {
    if (char.only) continue;
    const ids = new Set(char.groups.map((g) => g.id));
    for (const need of REQUIRED_GROUPS) assert.ok(ids.has(need), `${char.id} has no "${need}" group`);
    for (const g of char.groups) {
      assert.ok(g.lines.length >= (g.id.startsWith('way') ? 1 : 3), `${char.id}/${g.id} has ${g.lines.length} lines`);
      assert.ok(g.keywords.length >= 1, `${char.id}/${g.id} has no keywords`);
      assert.equal(new Set(g.lines).size, g.lines.length, `${char.id}/${g.id} repeats a line`);
    }
    assert.ok(char.greeting.length >= 3, `${char.id} greeting`);
    assert.ok(char.generic.length >= 5, `${char.id} generic`);
    assert.ok(char.goodbye.length >= 1, `${char.id} goodbye`);
    assert.ok(char.name && char.hint && char.hint.length <= 60, `${char.id} name / hint`);
  }
});

test('the questions a first-time player types reach the right group', () => {
  const d = createDialogue(CHARACTERS, { rng: seq() });
  const cases = [
    ['why are the tiles red?', 'tiles'],
    ['what is in your notebook', 'notebook'],
    ['who is mr okafor', 'okafor'],
    ['who is Marr?', 'marr'],
    ['why are our taxes so high', 'taxes'],
    ['why are there cameras', 'cameras'],
    ['help', 'help'],
    ['who are you', 'who'],
  ];
  for (const char of Object.values(CHARACTERS)) {
    if (char.only) continue;
    for (const [typed, group] of cases) {
      assert.equal(d.match(char.id, typed), group, `${char.id}: "${typed}"`);
      assert.ok(d.reply(char.id, typed).text, `${char.id}: empty reply to "${typed}"`);
    }
    assert.equal(d.match(char.id, 'asdf qwerty'), null);
    assert.ok(d.reply(char.id, 'asdf qwerty').text, `${char.id}: no generic line`);
    assert.ok(d.reply(char.id, '').text, `${char.id}: nothing for empty text`);
  }
});

test('a group does not repeat a line until every line has been said', () => {
  const d = createDialogue(CHARACTERS, { rng: seq() });
  const n = CHARACTERS.theo.groups.find((g) => g.id === 'tiles').lines.length;
  const said = new Set();
  for (let i = 0; i < n; i++) said.add(d.reply('theo', 'the tiles').text);
  assert.equal(said.size, n);
});

test('a place can replace the greeting and the generic lines', () => {
  const d = createDialogue(CHARACTERS, { rng: () => 0 });
  const hall = CHARACTERS.theo.places.hallway;
  assert.ok(hall.greeting.includes(d.greeting('theo', { place: 'hallway' })));
  assert.ok(hall.generic.includes(d.reply('theo', 'zzz', { place: 'hallway' }).text));
  assert.ok(CHARACTERS.theo.greeting.includes(d.greeting('theo', { place: 'nowhere' })));
  // The neighbour's later state answers the same question differently.
  const before = d.reply('neighbour', 'what about the park').text;
  const after = d.reply('neighbour', 'what about the park', { place: 'cheerful' }).text;
  assert.notEqual(before, after);
});

test('the man in the suit only ever says his one line', () => {
  const d = createDialogue(CHARACTERS);
  for (const typed of ['hello', 'who are you', 'why are the tiles red', '']) {
    assert.equal(d.reply('suitMan', typed).text, 'Focus on the details.');
  }
  assert.equal(d.greeting('suitMan'), 'Focus on the details.');
});

test('canon rules hold in every hand-written line', () => {
  for (const char of Object.values(CHARACTERS)) {
    for (const { where, text } of allLines(char)) {
      const at = `${char.id} ${where}: ${text}`;
      const sentences = text.split(/(?<=[.?!…])["']?\s+(?=["'A-Z0-9])/).length;
      assert.ok(sentences <= 4, `too long (${sentences} sentences): ${at}`);
      assert.ok(text.length <= 240, `too long (${text.length} characters): ${at}`);
      assert.ok(
        !/\b(\d+|more|extra|bonus|lose|lost|earn(ed)?|score[sd]?|get|got) points?\b|\bpoints? (for|off|each|per)\b/i.test(text),
        `scores are percentiles, never points: ${at}`,
      );
      assert.ok(!/hollow/i.test(text), `footsteps are never hollow: ${at}`);
      assert.ok(!/green exit|last loop/i.test(text), at);
      assert.ok(!/\b(AI|video ?game|player|keyboard|internet)\b/.test(text), `breaks the world: ${at}`);
      if (!/group:marr$/.test(where)) assert.ok(!/\b(marr|elias)\b/i.test(text), `the name appears outside the marr group: ${at}`);
    }
  }
});

test('the citizen on the street: places, directions and the subject changed', () => {
  const c = CHARACTERS.citizen;
  assert.equal(c.id, 'citizen');
  assert.equal(c.greeting.length, 4);
  assert.equal(c.generic.length, 6);
  assert.equal(c.goodbye.length, 4);
  const ids = c.groups.map((g) => g.id);
  for (const need of ['walk', 'score', 'hallway', 'cameras', 'taxes', 'wellness', 'okafor', 'statue', 'lost', 'tiles', 'kiosk', 'observers', 'smalltalk', 'who', 'help']) {
    assert.ok(ids.includes(need), `citizen has no "${need}" group`);
  }
  // A plain answer to "where is the school" needs no second version.
  for (const g of c.groups) assert.ok(g.lines.length >= (g.id.startsWith('way') ? 1 : 3) && g.lines.length <= 5, `citizen/${g.id}`);
  for (const place of ['nervous', 'proud', 'cheerful']) {
    const p = c.places[place];
    assert.equal(p.greeting.length, 3, `${place} greeting`);
    assert.equal(p.generic.length, 4, `${place} generic`);
    assert.ok(p.groups.length >= 1 && p.groups.length <= 2, `${place} groups`);
  }
  // Back from the Centre, they never say where they have been.
  for (const { text } of allLines({ ...c.places.cheerful, groups: c.places.cheerful.groups })) {
    assert.ok(!/\b(I was|I went|I've been|I have been|they took)\b/i.test(text), `cheerful says too much: ${text}`);
  }
  const d = createDialogue(CHARACTERS, { rng: () => 0 });
  assert.equal(d.match('citizen', 'nice weather today'), 'smalltalk');
  assert.equal(d.match('citizen', 'are you an observer'), 'observers');
  assert.equal(d.match('citizen', 'what happened to people who went missing'), 'lost');
  assert.equal(d.match('citizen', 'where were you', { place: 'cheerful' }), 'wellness');
  // Asked about Mr. Okafor, they change the subject: no line says what became of him.
  for (const line of d.linesOn('citizen', 'mr okafor')) assert.ok(!/wellness|centre|taken|gone/i.test(line), line);
});
