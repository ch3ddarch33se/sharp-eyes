import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDistrict } from './helpers/townCheck.js';
import { buildSouthBank } from '../src/scenes/town/southBank.js';
import { buildCut } from '../src/scenes/town/cut.js';

// Six parts, of which the player sees two or three at a time: it may weigh more than one small plot.
test('the low bank holds together', () => {
  checkDistrict('southBank', buildSouthBank, { lots: ['southBank'], triangles: 64000, calls: 84 });
});

test('the passage by South Road holds together', () => {
  checkDistrict('cut', buildCut, { lots: ['cut'] });
});

test('people over there come and go by the clock, past midnight too', async () => {
  const { within } = await import('../src/scenes/town/stander.js');
  assert.ok(within(1000, [960, 1500]) && within(30, [960, 1500]));
  assert.ok(!within(61, [960, 1500]) && !within(900, [960, 1500]));
});
