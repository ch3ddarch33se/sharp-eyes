import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRobbery, NEED, FINE } from '../src/game/robbery.js';
import { seededRandom } from '../src/scenes/props/cityKit.js';
import { createLife } from '../src/game/life.js';

function rig({ people = [], credits = 20, cameras = [], blocked = () => false, seed = 3, full = false } = {}) {
  const log = { said: [], suspect: [], remembered: [], robbed: 0, reports: [], things: [], credits };
  const io = {
    say: (text, who) => log.said.push(who ? `${who}: ${text}` : text),
    people: () => people, nameOf: () => 'Passer-by', driverName: 'The driver', blocked,
    credits: () => log.credits, spend: (n) => ((log.credits -= n), true), earn: (n) => (log.credits += n),
    bag: { add: (id) => log.things.push(id) },
    suspect: (n) => (log.suspect.push(n), full), remember: (who, what) => log.remembered.push([who, what]),
    robbed: () => (log.robbed += 1), report: (b) => log.reports.push(b),
  };
  const rob = createRobbery({ io, rng: seededRandom(seed), cameras });
  rob.reset(1);
  const at = { x: 0, z: 0 };
  const me = { x: 1, z: 0 };
  const run = (s) => { for (let t = 0; t < s; t += 1 / 30) rob.update(1 / 30, me); };
  const open = (id = 'car') => { rob.use(id, at, () => log.said.push('Locked.')); rob.use(id, at); };
  return { rob, log, at, me, run, open };
}

test('first it is locked, then it can be broken into, and a car is only worth it once', () => {
  const r = rig();
  assert.equal(r.rob.label('car', 'Try the handle'), 'Try the handle');
  r.rob.use('car', r.at, () => r.log.said.push('Locked.'));
  assert.deepEqual(r.log.said, ['Locked.']);
  assert.equal(r.rob.label('car', 'Try the handle'), 'Break in');
  r.rob.use('car', r.at);
  r.run(NEED / 2);
  assert.match(r.rob.label('car', ''), /^Breaking in/);
  r.run(NEED);
  assert.ok(r.log.credits > 20, 'the first car always has something in it');
  assert.equal(r.log.robbed, 0, 'nobody saw');
  assert.equal(r.log.suspect.length, 1);
  const had = r.log.credits;
  r.rob.use('car', r.at);
  r.run(5);
  assert.equal(r.log.credits, had);
  r.rob.reset(2);
  assert.equal(r.rob.label('car', 'Try the handle'), 'Try the handle', 'tomorrow it has been filled again');
});

test('walking away leaves it; nothing taken, nothing known', () => {
  const r = rig();
  r.open();
  r.run(1);
  r.me.x = 6;
  r.run(5);
  assert.equal(r.log.credits, 20);
  assert.deepEqual([r.log.suspect, r.log.reports, r.log.robbed], [[], [], 0]);
});

test('somebody looking your way sees it: a fine, they remember, and the grey coats come', () => {
  const watcher = { key: 'w1', role: 'adult', kind: 'walker', x: 8, z: 0, yaw: Math.PI / 2 }; // facing -x
  const r = rig({ people: [watcher] });
  r.open();
  r.run(1.5);
  assert.equal(r.log.credits, 20 - FINE);
  assert.deepEqual(r.log.remembered, [['w1', 'stole']]);
  assert.equal(r.log.reports.length, 1);
  assert.equal(r.log.robbed, 1);
  r.run(8);
  assert.equal(r.log.reports.length, 1, 'once is enough');
});

test('a back turned, a wall between or a long way off sees nothing; right beside you, anybody hears', () => {
  const back = { key: 'a', role: 'adult', kind: 'walker', x: 8, z: 0, yaw: -Math.PI / 2 };
  const far = { key: 'b', role: 'adult', kind: 'walker', x: 30, z: 0, yaw: Math.PI / 2 };
  for (const people of [[back], [far]]) {
    const r = rig({ people });
    r.open();
    r.run(6);
    assert.equal(r.log.robbed, 0);
  }
  const wall = rig({ people: [{ ...back, yaw: Math.PI / 2 }], blocked: () => true });
  wall.open();
  wall.run(6);
  assert.equal(wall.log.robbed, 0);
  const near = rig({ people: [{ ...back, x: 3 }] });
  near.open();
  near.run(6);
  assert.equal(near.log.robbed, 1);
});

test('a lamppost makes it worse, and one car too many is known even if nobody saw', () => {
  const a = rig();
  const b = rig({ cameras: [{ x: 3, z: 0 }], full: true });
  for (const r of [a, b]) {
    r.open();
    r.run(6);
  }
  assert.ok(b.log.suspect[0] > a.log.suspect[0]);
  assert.deepEqual([a.log.robbed, b.log.robbed], [0, 1]);
});

test('from a driver with the window down: more money, always seen; a poor player is fined what there is', () => {
  const r = rig({ credits: 0 });
  assert.equal(r.rob.snatch('car1'), true);
  assert.ok(r.log.credits >= 10);
  r.run(6);
  assert.equal(r.log.robbed, 1);
  assert.ok(r.log.credits >= 0);
  assert.equal(r.rob.snatch('car1'), false);
});

test('the game remembers that they know', () => {
  const life = createLife({ rng: seededRandom(1) });
  assert.equal(life.robbed, 0);
  life.rob();
  assert.equal(life.robbed, 1);
  life.reset();
  assert.equal(life.robbed, 0);
});
