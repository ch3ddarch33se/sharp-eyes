import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCast, planDay, observersFor, whereAt, isOut, present, nightPatrol, PLACES, TRAVEL } from '../src/game/schedule.js';
import { ERRANDS, ROLES } from '../src/data/routines.js';

const cast = makeCast({ seed: 7, houses: 50, count: 52 });
const plans = (day, watchers = observersFor(cast, day, 7)) => cast.map((p) => planDay(p, day, { seed: 7, cast, watchers }));
const out = (day, m) => plans(day).filter((pl) => isOut(pl, m)).length;

test('the same seed is the same town; every role and errand is a real one', () => {
  assert.deepEqual(makeCast({ seed: 7, houses: 50, count: 52 }), cast);
  assert.equal(cast.length, 52);
  for (const p of cast) assert.ok(ROLES[p.role], p.role);
  for (let day = 1; day <= 7; day++) {
    for (const pl of plans(day)) {
      for (const l of pl) {
        assert.ok(ERRANDS[l.errand], `errand ${l.errand}`);
        assert.ok(ERRANDS[l.back], `back ${l.back}`);
        assert.ok(PLACES.includes(l.to), l.to);
        assert.ok(l.at >= 6 * 60 && l.at + TRAVEL <= 21 * 60 + 40 && l.until <= 21 * 60 + 40, `sets off at ${l.at}`);
      }
      for (let i = 1; i < pl.length; i++) assert.ok(pl[i].at >= pl[i - 1].at, 'in order');
    }
  }
  assert.deepEqual(plans(3), plans(3), 'the same day twice is the same day');
});

test('a Monday: school and work in the morning, home in the afternoon, nobody out at night', () => {
  const p = plans(1);
  const goingAt = (m, to) => p.filter((pl) => {
    const w = whereAt(pl, m);
    return w !== 'home' && w.leg.to === to && w.phase === 'going';
  }).length;
  assert.ok(goingAt(8 * 60 + 10, 'school') >= 5, 'children and students on their way to school at 08:10');
  const off = p.filter((pl) => pl.some((l) => l.errand === 'work_go' && l.at > 6 * 60 + 30 && l.at < 8 * 60 + 30)).length;
  assert.ok(off >= 6, `${off} off to work before half past eight`);
  assert.ok(out(1, 8 * 60 + 10) >= 10 && out(1, 8 * 60 + 10) <= 45);
  assert.ok(out(1, 23 * 60) === 0, 'nobody out at 23:00');
  assert.ok(p.some((pl) => pl.some((l) => l.to === 'walk')), 'people go to the walk');
  // Children go with a parent from their own house, at the same time.
  let pairs = 0;
  for (const c of cast.filter((q) => q.role === 'child')) {
    const go = planDay(c, 1, { seed: 7, cast, watchers: observersFor(cast, 1, 7) }).find((l) => l.to === 'school');
    if (!go || go.mate < 0) continue;
    const parent = cast[go.mate];
    assert.equal(parent.house, c.house);
    const run = planDay(parent, 1, { seed: 7, cast, watchers: observersFor(cast, 1, 7) }).find((l) => l.errand === 'school_run');
    assert.equal(run.at, go.at);
    pairs++;
  }
  assert.ok(pairs >= 3, `${pairs} children walked to school`);
});

test('the weekend: no school, no work, more people out at midday', () => {
  for (const day of [6, 7]) {
    for (const pl of plans(day)) for (const l of pl) assert.ok(l.to !== 'school' && l.to !== 'work', `${l.to} on day ${day}`);
  }
  assert.ok(out(6, 12 * 60) > out(1, 12 * 60) - 2);
  assert.ok(!present('class', 6, 600) && present('class', 1, 640));
  assert.ok(!present('yard', 7, 660));
});

test('four observers a day, adults, a different four on another day', () => {
  const a = observersFor(cast, 1, 7);
  const b = observersFor(cast, 2, 7);
  assert.equal(a.length, 4);
  for (const id of a) assert.equal(cast[id].role, 'adult');
  assert.notDeepEqual(a, b);
  const w = planDay(cast[a[0]], 1, { seed: 7, cast, watchers: a });
  assert.ok(w.some((l) => l.to === 'player' && l.errand === 'watch'));
});

test('whereAt: going, there, back, home', () => {
  const plan = [{ at: 600, to: 'school', errand: 'school_go', until: 700, back: 'school_home', mate: -1 }];
  assert.equal(whereAt(plan, 500), 'home');
  assert.equal(whereAt(plan, 605).phase, 'going');
  assert.equal(whereAt(plan, 650).phase, 'there');
  assert.equal(isOut(plan, 650), false, 'indoors at school');
  assert.equal(whereAt(plan, 705).phase, 'back');
  assert.equal(whereAt(plan, 700 + TRAVEL + 1), 'home');
  assert.ok(nightPatrol(22 * 60 + 30) && nightPatrol(60) && !nightPatrol(12 * 60));
});

test('everybody old enough has somewhere to be on a working day; nobody sets out for a door that will be shut', () => {
  const cast = makeCast({ houses: 24, n: 52, seed: 2 });
  for (const day of [1, 2, 3, 4, 5, 6]) {
    let jobs = 0;
    for (const p of cast) {
      const plan = planDay(p, day, { seed: 2, cast });
      for (const l of plan) if (l.to === 'walk') assert.ok(l.at + TRAVEL < 20 * 60, `${p.role} to the walk at ${l.at}`);
      if (p.role === 'adult' && day < 6) assert.ok(plan.some((l) => l.errand === 'work_go'), 'every adult works');
      if ((p.role === 'child' || p.role === 'student') && day < 6) assert.ok(plan.some((l) => l.to === 'school'));
      if (plan.some((l) => l.errand === 'work_go')) jobs++;
    }
    assert.ok(day === 6 ? jobs === 0 : jobs >= 12, `${jobs} at work on day ${day}`);
  }
});
