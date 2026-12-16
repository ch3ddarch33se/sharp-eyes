import test from 'node:test';
import assert from 'node:assert/strict';
import { createLife, PAY, LATE_PAY, START_CREDITS, TICKET, STRIKES_OUT, RENT } from '../src/game/life.js';
import { HOURS } from '../src/game/week.js';

const toward = (life, minutes) => {
  const out = [];
  while (life.minutes < minutes) out.push(...life.tick(1));
  return out;
};

test('the day starts at seven on a Monday, with a little money', () => {
  const l = createLife();
  assert.equal(l.clock, '07:00');
  assert.equal(l.weekday, 'MONDAY');
  assert.equal(l.credits, START_CREDITS.child);
  assert.deepEqual(l.due().map((d) => d.what), ['school', 'walk']);
  const a = createLife({ role: 'adult' });
  assert.equal(a.credits, START_CREDITS.adult);
  assert.deepEqual(a.due().map((d) => d.what), ['walk', 'work']);
  a.reset('child');
  assert.equal(a.role, 'child');
  a.reset('nobody');
  assert.equal(a.role, 'child');
});

test('going back to bed in the morning: you wake the same day, between nine and two', () => {
  for (const r of [0, 0.2, 0.5, 0.9, 0.999]) {
    const l = createLife({ rng: () => r });
    const n = l.sleep();
    assert.equal(n.kind, 'nap');
    assert.ok(n.to >= 9 * 60 && n.to <= 14 * 60, `woke at ${n.to / 60}`);
    assert.equal(l.day, 1);
  }
  const late = createLife({ rng: () => 0.999 });
  late.pass(290); // 11:50
  assert.ok(late.sleep().to <= 14 * 60);
});

test('an afternoon nap is an hour or three; from the evening on you sleep till morning', () => {
  const l = createLife({ rng: () => 0.5 });
  l.pass(9 * 60 - 30); // 15:30
  const nap = l.sleep();
  assert.equal(nap.kind, 'nap');
  assert.ok(nap.to - nap.from >= 60 && nap.to - nap.from <= 180);
  l.pass(4 * 60);
  const night = l.sleep();
  assert.equal(night.kind, 'night');
  assert.equal(l.day, 2);
  assert.equal(l.weekday, 'TUESDAY');
  assert.equal(l.minutes, HOURS.wake);
});

test('school lets you in in the morning and out in the afternoon', () => {
  const l = createLife();
  assert.equal(l.enter('school').why, 'early');
  l.pass(45);
  const r = l.enter('school');
  assert.equal(r.ok, true);
  assert.equal(r.late, false);
  assert.equal(l.minutes, HOURS.schoolDone);
  assert.equal(l.enter('school').why, 'done');
  assert.equal(l.needs('school'), false);
});

test('late, closed, weekends', () => {
  const l = createLife();
  l.pass(150);
  assert.equal(l.truant, true);
  assert.equal(l.enter('school').late, true);
  const c = createLife();
  c.pass(6 * 60);
  assert.equal(c.enter('school').why, 'closed');
  const w = createLife();
  for (let i = 0; i < 5; i++) w.endDay();
  assert.equal(w.weekday, 'SATURDAY');
  w.pass(60);
  assert.equal(w.enter('school').why, 'weekend');
  assert.deepEqual(w.due().map((d) => d.what), ['walk'], 'the walk is every day');
});

test('work pays, later pays less, and the bus costs more than you start with', () => {
  const l = createLife({ role: 'adult' });
  l.pass(2 * 60);
  assert.equal(l.enter('work').pay, PAY);
  assert.equal(l.credits, START_CREDITS.adult + PAY);
  assert.equal(l.minutes, HOURS.workDone);
  assert.equal(l.spend(TICKET), true);
  assert.equal(l.spend(1), false);
  const m = createLife({ role: 'adult' });
  m.pass(3 * 60);
  assert.equal(m.enter('work').pay, LATE_PAY);
});

test('what you leave undone comes looking for you, once each', () => {
  const l = createLife();
  const calls = toward(l, 23 * 60);
  assert.deepEqual(calls, ['school1', 'school2', 'walk1', 'schoolMissed', 'walk2', 'walk3', 'dusk', 'walkMissed', 'curfew']);
  assert.deepEqual(toward(createLife({ role: 'adult' }), 23 * 60), ['walk1', 'work1', 'walk2', 'workMissed', 'walk3', 'dusk', 'walkMissed', 'curfew'], 'nobody rings an adult about school');
  const good = createLife({ role: 'adult' });
  good.pass(75);
  good.walkDone();
  good.enter('work');
  assert.deepEqual(toward(good, 21 * 60), ['dusk'], 'nobody calls somebody who did everything');
});

test('three days without school and Mom has had enough', () => {
  const l = createLife();
  const days = [l.endDay(), l.endDay(), l.endDay()];
  assert.deepEqual(days.map((d) => d.strikes), [1, 2, 3]);
  assert.deepEqual(days.map((d) => d.out), [false, false, true]);
  assert.equal(STRIKES_OUT, 3);
  assert.equal(l.fired, false);
});

test('an adult: two missed shifts and the job is gone, and then the rent', () => {
  const l = createLife({ role: 'adult' });
  assert.equal(l.truant, false);
  l.pass(4 * 60);
  assert.equal(l.truant, true, 'a shift has begun without them');
  const days = [l.endDay(), l.endDay()];
  assert.deepEqual(days.map((d) => d.fired), [false, true]);
  assert.deepEqual(days.map((d) => d.strike), [false, false], 'nobody is waiting up');
  assert.equal(l.enter('work').why, 'fired');
  assert.equal(l.truant, false);
  assert.deepEqual(l.payRent(), { cost: RENT, left: START_CREDITS.adult - RENT, short: false, strikes: 0, out: false });
  assert.deepEqual([l.payRent(6), l.payRent(), l.payRent()].map((r) => [r.short, r.out]), [[true, false], [true, false], [true, true]]);
});

test('each door is for its own: no school for an adult, no shift for a child', () => {
  const c = createLife();
  c.pass(90);
  assert.equal(c.enter('work').why, 'notYours');
  assert.equal(c.minutes, HOURS.wake + 90, 'and no time goes by');
  const a = createLife({ role: 'adult' });
  a.pass(90);
  assert.equal(a.enter('school').why, 'notYours');
  for (const [l, me] of [[c, 'child'], [a, 'adult']]) assert.equal(l.moment().me, me);
});

test('a perfect week is noticed', () => {
 for (const [role, what] of [['child', 'school'], ['adult', 'work']]) {
  const l = createLife({ role });
  let last;
  for (let i = 0; i < 5; i++) {
    l.pass(75);
    l.walkDone();
    l.enter(what);
    last = l.endDay();
    assert.deepEqual(last.missed, []);
  }
  assert.equal(last.promoted, true);
 }
});

test('suspicion fills, tells you once, and fades', () => {
  const l = createLife();
  assert.equal(l.suspect(60), false);
  assert.equal(l.watched, 'some');
  assert.equal(l.suspect(60), true);
  assert.equal(l.suspect(60), false, 'only the moment it fills');
  l.lostThem();
  assert.ok(l.suspicion <= 55);
  const was = l.suspicion;
  for (let i = 0; i < 240; i++) l.tick(1);
  assert.ok(l.suspicion < was);
});

test('trust, allies, informing, concerns', () => {
  const l = createLife();
  assert.equal(l.trust('a', 2), 2);
  assert.equal(l.trust('a', 5), 3);
  assert.equal(l.trust('a', -9), 0);
  assert.equal(l.ally('a'), 1);
  assert.equal(l.ally('a'), 1);
  assert.equal(l.inform('b'), 1);
  assert.equal(l.concern(), 1);
  l.concern();
  assert.equal(l.endDay().curtains, true);
  assert.equal(l.meet('a'), 1);
  assert.equal(l.meet('a'), 2);
});

test('the night ends by itself if you never go to bed', () => {
  const l = createLife();
  const calls = toward(l, 25 * 60 + 30);
  assert.equal(calls.at(-1), 'blackout');
  l.tick(1000);
  assert.ok(l.minutes < 26 * 60);
});
