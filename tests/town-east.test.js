import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDistrict, fakeGame } from './helpers/townCheck.js';
import { buildSchoolSide } from '../src/scenes/town/schoolSide.js';
import { buildTerminus, buildGate } from '../src/scenes/town/eastGate.js';
import { createTownKit } from '../src/scenes/town/townKit.js';

test('the ground south of the school holds together', () => {
  const r = checkDistrict('schoolSide', buildSchoolSide, { lots: ['schoolSide'] });
  assert.ok(r.district.bays.length >= 12 && r.district.bays.length <= 14, 'twelve to fourteen bays');
});

test('the coach terminus holds together', () => {
  checkDistrict('terminus', buildTerminus, { lots: ['terminus'] });
});

test('the East Gate holds together', () => {
  checkDistrict('gate', buildGate, { lots: ['gate'] });
});

test('a seat out of the city: sixty credits, then the coach before seven', () => {
  const r = checkDistrict('terminus', buildTerminus, { lots: ['terminus'] });
  const io = fakeGame({ minutes: 17 * 60, credits: 80 });
  const kit = r.kit;
  const d = buildTerminus(kit, { io, tools: createTownKit(kit) });
  const spot = (id) => d.spots.find((s) => s.id === id);
  io.choose = ({ options, onPick }) => onPick(options.find((o) => o.id === 'seat' && !o.off) ? 'seat' : null);
  assert.equal(spot('terminus:coach').label(), 'Look at the coach');
  spot('terminus:ticket').use();
  assert.equal(io.s.credits, 20);
  assert.equal(io.flag('coach:ticket'), true);
  assert.equal(spot('terminus:coach').label(), 'Board the coach');
  spot('terminus:coach').use();
  assert.ok(io.calls.some((c) => c[0] === 'ending' && c[1] === 'bus'));
});

test('the hopscotch only gives up its number to somebody who has read the page', () => {
  const r = checkDistrict('schoolSide', buildSchoolSide, { lots: ['schoolSide'] });
  const io = fakeGame();
  const d = buildSchoolSide(r.kit, { io, tools: createTownKit(r.kit) });
  const hop = d.spots.find((s) => s.id === 'school:hopscotch');
  hop.use();
  assert.ok(!io.calls.some((c) => c[0] === 'clue'));
  io.flag('read:interview', true);
  hop.use();
  assert.ok(io.calls.some((c) => c[0] === 'clue' && c[1] === 'bronze.number'));
  for (const c of io.calls) if (c[0] === 'say') assert.ok(!/telephone|phone|call/i.test(c[1]), 'never says it is a telephone number');
});

test('every goal is a goal for both', () => {
  const r = checkDistrict('schoolSide', buildSchoolSide, { lots: ['schoolSide'] });
  const d = r.district;
  const before = d.score();
  Object.assign(d.ball, { x: 68, z: 0.2, vx: -7, vz: 0 });
  for (let t = 0; t < 60; t++) d.update(0.05, { x: 76, z: 5 }, { minutes: 600, day: 1 });
  assert.equal(d.score(), before + 1);
  assert.ok(d.ball.x > 63 && d.ball.x < 66.5, 'the ball stays in the net');
});
