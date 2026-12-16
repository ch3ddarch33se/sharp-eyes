import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { VENDORS, CALM_TEXT } from '../src/data/vendors.js';
import { ITEMS, ITEM_IDS, USES } from '../src/data/items.js';
import { ITEM_ART } from '../src/ui/itemArt.js';
import { createComfort, CALM_MAX } from '../src/game/comfort.js';

// The Civic Comfort carts, what they sell, what it does, and the inventory's data.

test('every cart sells real things at a price, and every one of them does something', () => {
  assert.ok(VENDORS.length >= 5);
  assert.equal(new Set(VENDORS.map((v) => v.id)).size, VENDORS.length);
  for (const v of VENDORS) {
    assert.ok(v.goods.length >= 3 && v.calls.length >= 3 && v.bought.length >= 3, v.id);
    for (const id of v.goods) {
      assert.ok(ITEMS[id] && ITEMS[id].price > 0, `${v.id}: ${id}`);
      assert.ok(USES[id] && USES[id].calm > 0, `${v.id}: ${id} makes you calmer`);
    }
    // They mean well, every one. Nothing at the counter says what it is for.
    for (const w of [...v.calls, ...v.bought, ...v.lines]) assert.doesNotMatch(w, /brainwash|control|obey|propaganda|forget/i, w);
  }
});

test('every item has a picture, and every use has words', () => {
  for (const id of ITEM_IDS) assert.ok(ITEM_ART[id] && ITEM_ART[id].startsWith('<svg'), id);
  for (const [id, u] of Object.entries(USES)) {
    assert.ok(ITEMS[id], id);
    assert.ok(u.label && u.says.length, id);
    if (u.wear) assert.ok(u.off && u.done, id);
    else if (!u.gone) assert.ok(!u.forget && !u.ease, `${id} is kept: it cannot be used over and over for nothing`);
  }
});

test('calm adds up, says so once on the way, wears off at night, and ends it at the top', () => {
  const c = createComfort({ steps: CALM_TEXT.steps });
  assert.equal(c.soothe(15).text, '');
  c.soothe(15);
  assert.equal(c.soothe(15).text, CALM_TEXT.steps[0].text);
  assert.equal(c.soothe(1).text, '', 'once');
  const was = c.calm;
  assert.ok(c.night(false).calm < was, 'a night takes some of it away');
  assert.ok(c.night(true).calm > c.night(false).calm, 'not with a voice by the bed');
  let r;
  for (let i = 0; i < 9; i++) r = c.soothe(15);
  assert.equal(r.calm, CALM_MAX);
  assert.equal(r.content, true);
  assert.equal(c.soothe(-500).calm, 0);
  // Put on, and taken off.
  assert.equal(c.toggle('coat', 'fineBadge'), true);
  assert.ok(c.noticed(10) < 10 && c.noticed(-10) === -10);
  assert.equal(c.toggle('coat', 'fineBadge'), false);
  assert.equal(c.noticed(10), 10);
  c.toggle('eyes', 'softGlasses');
  c.reset();
  assert.ok(!c.wearing('eyes') && c.calm === 0);
});
