import test from 'node:test';
import assert from 'node:assert/strict';
import { createJobs } from '../src/game/jobs.js';
import { JOBS } from '../src/data/jobs.js';
import { ITEMS } from '../src/data/items.js';
import { createBag } from '../src/game/bag.js';

const rng = (() => {
  let a = 7;
  return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
})();

test('every job pays 6 to 20, uses the agreed spots and real items', () => {
  const spots = new Set(['job:parcel', 'job:letter', 'job:tinsFrom', 'job:tinsTo', 'job:plot1', 'job:plot2', 'job:plot3', 'job:count', 'job:bikes', 'job:queue', 'job:sweep']);
  assert.equal(JOBS.length, 8);
  for (const j of JOBS) {
    assert.ok(j.pay >= 6 && j.pay <= 20, j.id);
    assert.ok(j.title && j.note && j.took && j.done, j.id);
    for (const s of j.steps) assert.ok(spots.has(s.spot) && s.label, `${j.id} ${s.spot}`);
    for (const i of [...(j.gives || []), ...(j.takes || [])]) assert.ok(ITEMS[i], i);
  }
});

test('the board has 3 or 4 jobs and stays the same all day', () => {
  const jobs = createJobs({ rng });
  for (let d = 1; d < 15; d++) {
    const b = jobs.board(d).map((x) => x.id);
    assert.ok(b.length === 3 || b.length === 4);
    assert.equal(new Set(b).size, b.length);
    assert.deepEqual(jobs.board(d).map((x) => x.id), b);
  }
});

test('the parcel goes to the right number on the right street', () => {
  const jobs = createJobs({ rng });
  const t = jobs.take('parcel');
  assert.ok(t.ok && t.gives.includes('parcel') && t.line.includes(String(t.target.door)));
  assert.equal(jobs.label('job:letter'), '');
  assert.equal(jobs.label('job:parcel'), 'Deliver the parcel');
  const wrong = (t.target.door % 14) + 1;
  assert.ok(jobs.at('job:parcel', 600, { door: wrong }).wrong);
  assert.ok(jobs.at(`job:parcel:${3 - t.target.row}:${t.target.door}`, 600).wrong);
  const done = jobs.at('job:parcel', 600, { door: t.target.door, row: t.target.row });
  assert.ok(done.done && done.pay === 10 && done.takes.includes('parcel'));
  assert.equal(jobs.current, null);
  assert.equal(jobs.board(1).find((b) => b.id === 'parcel')?.off ?? 'Done today', 'Done today');
  assert.equal(jobs.take('parcel').ok, false);
});

test('tins: the store first, then the cart', () => {
  const jobs = createJobs({ rng });
  jobs.take('tins');
  const early = jobs.at('job:tinsTo', 600);
  assert.ok(early && !early.done && early.line);
  assert.equal(jobs.at('job:tinsFrom', 600).step, 1);
  assert.equal(jobs.at('job:tinsFrom', 600), null);
  assert.ok(jobs.at('job:tinsTo', 600).done);
});

test('three plots in any order, only with the can', () => {
  const jobs = createJobs({ rng });
  const bag = createBag();
  const t = jobs.take('plots');
  assert.ok(jobs.at('job:plot2', 600, { bag }).line.includes('can'));
  for (const i of t.gives) bag.add(i);
  assert.equal(jobs.at('job:plot3', 600, { bag }).step, 1);
  assert.equal(jobs.at('job:plot3', 600, { bag }), null);
  assert.equal(jobs.at('job:plot1', 600, { bag }).step, 2);
  const done = jobs.at('job:plot2', 600, { bag });
  assert.ok(done.done && done.takes.includes('wateringCan'));
});

test('the count: from seven till half past nine, answered from three numbers with the right one in', () => {
  const jobs = createJobs({ rng });
  const t = jobs.take('count');
  assert.ok(!jobs.at('job:count', 18 * 60).choose);
  assert.ok(!jobs.at('job:count', 21 * 60 + 35).choose);
  const r = jobs.at('job:count', 19 * 60 + 5);
  assert.equal(r.choose.options.length, 3);
  assert.ok(r.choose.options.some((o) => o.id === `count:${t.target.lit}`));
  const right = jobs.answer(`count:${t.target.lit}`);
  assert.ok(right.done && right.right && right.pay === 14);
  jobs.newDay(2);
  const t2 = jobs.take('count');
  const wrong = jobs.answer(`count:${t2.target.lit + 1}`);
  assert.ok(wrong.done && !wrong.right && wrong.pay < 14 && wrong.pay >= 6);
});

test('bicycles twice; the queue and the sweep move the clock', () => {
  const jobs = createJobs({ rng });
  jobs.take('bikes');
  assert.equal(jobs.at('job:bikes', 600).step, 1);
  assert.ok(jobs.at('job:bikes', 600).done);
  jobs.take('queue');
  const q = jobs.at('job:queue', 600);
  assert.ok(q.done && q.wait.minutes === 30 && q.wait.text);
  jobs.take('sweep');
  assert.ok(jobs.at('job:sweep', 600).wait.minutes > 0);
  jobs.take('letter');
  assert.ok(jobs.at('job:letter', 600).done);
});

test('one job at a time; dropping hands the items back; the board says why not', () => {
  const jobs = createJobs({ rng });
  jobs.newDay(3);
  const ids = jobs.board(3).map((b) => b.id);
  jobs.take(ids[0]);
  assert.equal(jobs.take(ids[1]).ok, false);
  const c = jobs.boardChoice(3);
  assert.equal(c.options.at(-1).id, 'drop');
  assert.ok(c.options.slice(0, -1).every((o) => o.off));
  const d = jobs.drop();
  assert.ok(d.ok && Array.isArray(d.takes));
  assert.ok(jobs.boardChoice(3).options.every((o) => !o.off));
  jobs.reset();
  assert.equal(jobs.current, null);
});
