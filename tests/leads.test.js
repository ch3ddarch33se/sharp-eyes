import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLeads, LEAD_IDS } from '../src/game/leads.js';
import { LEADS, CASE, CHEAP } from '../src/data/leads.js';
import { ITEMS } from '../src/data/items.js';
import { NUMBERS, dial } from '../src/game/phones.js';
import { createBag } from '../src/game/bag.js';

test('every lead can be begun and finished, and everything it names is there', () => {
  const scene = readFileSync(new URL('../src/scenes/town/southBank.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/scenes/town/cut.js', import.meta.url), 'utf8');
  assert.equal(new Set(LEAD_IDS).size, LEADS.length);
  for (const l of LEADS) {
    assert.ok(l.tells && l.band && l.note && l.after, l.id);
    assert.ok(l.band.length <= 20, `${l.id}: too long for the band`);
    for (const id of [...(l.gives || []), ...(l.takes || []), ...(l.ends || [])]) assert.ok(ITEMS[id], `${l.id}: ${id}`);
    for (const s of l.steps) assert.ok(scene.includes(`'${s.spot}'`), `${l.id}: nothing in the world is ${s.spot}`);
    if (l.calls) assert.ok(NUMBERS[l.calls], l.calls);
    const g = createLeads();
    const bag = createBag();
    const r = g.start(l.id);
    assert.equal(r.line, l.tells);
    assert.equal(g.start(l.id), null, 'it begins once');
    r.gives.forEach((id) => bag.add(id));
    (l.takes || []).forEach((id) => bag.add(id));
    let end = null;
    for (const s of l.steps) end = g.at(s.spot, { bag });
    if (l.calls) end = g.called(l.calls);
    assert.ok(end.done, l.id);
    assert.equal(g.state(l.id), 'done');
    assert.deepEqual(g.band(), []);
    assert.equal(g.list()[0].text, l.after);
  }
});

test('several at once, in any order; nothing to use where nobody has sent you', () => {
  const g = createLeads();
  assert.equal(g.label('lead:brick'), '');
  assert.equal(g.at('lead:brick'), null);
  for (const id of ['brick', 'horses', 'box']) g.start(id);
  assert.deepEqual(g.band(), ['The ninth arch', 'The horses']); // the newest two
  assert.ok(g.at('lead:horse').done);
  const r = g.at('lead:arch9', { bag: createBag() });
  assert.ok(!r.done && r.line, 'an empty hand puts nothing down');
  assert.deepEqual(g.forSale('cut').filter((x) => x.sold).map((x) => x.id), ['brick', 'box', 'horses']);
  g.reset();
  assert.equal(g.list().length, 0);
});

test('the first three things in the case can be bought with what a new player has', () => {
  const g = createLeads();
  assert.ok(g.forSale('cut').slice(0, 3).reduce((n, x) => n + x.price, 0) <= 10);
  assert.ok(g.forSale('cut').some((x) => x.pays));
  assert.ok(CASE.none && CHEAP.facts.length >= 6);
});

test('3100 answers, at any hour', () => {
  for (const minutes of [3 * 60, 12 * 60]) assert.match(dial('3100', { minutes }).nodes.start.say.join(' '), /no missing persons/);
});

// The player is never asked whether they have noticed, and nobody remarks on the colour of anything.
test('nobody points at the answer', async () => {
  const { CHARACTERS } = await import('../src/data/dialogue/index.js');
  const { CITY_CHARACTERS } = await import('../src/data/dialogue/city2.js');
  const { COMMON } = await import('../src/data/dialogue/common.js');
  const street = await import('../src/data/streetLife.js');
  const LEADING = /\b(redder|pinker|pinkish|went red|came up red|were they always|was it always|always (been )?like that|have you noticed|did you notice|used to be (blue|red|white|pink)\b.*\b(tile|crosswalk|floor))/i;
  const words = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => (k === 'keywords' || k === 'also' ? [] : words(x))) : []);
  const out = Object.entries({ ...CHARACTERS, ...CITY_CHARACTERS }).filter(([id, c]) => id !== 'theo' && !c.only);
  for (const [id, c] of out) for (const line of words(c)) assert.ok(!LEADING.test(line), `${id}: ${line}`);
  for (const line of [...words(COMMON), ...words({ ...street })]) assert.ok(!LEADING.test(line), line);
});
