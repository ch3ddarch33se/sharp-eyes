import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrowd } from '../src/scenes/props/crowd.js';
import { createBrothers } from '../src/scenes/props/brothers.js';

const make = (quiet = () => true) => {
  const said = [];
  const door = { x: -2.2, z: -80.6 };
  const b = createBrothers({ crowd: createCrowd({ max: 4 }), door, say: (l) => said.push(`${l.speaker}: ${l.text}`), quiet });
  return { b, said, door };
};
const LINES = ['Theo: Danny, why are the tiles red?', 'Daniel: Don\'t worry about the tiles. Just focus on the hair.'];

test('on Day 1, after the walk, they say their two lines once', () => {
  const { b, said, door } = make();
  b.start({ day: 1, walked: true, fresh: true });
  assert.ok(b.people.every((p) => p.person.group.visible));
  for (let i = 0; i < 600; i++) b.update(1 / 60, door);
  assert.deepEqual(said, LINES);
  b.start({ day: 1, walked: true });
  for (let i = 0; i < 600; i++) b.update(1 / 60, door);
  assert.equal(said.length, 2);
});

test('they are not there before the walk, or on any other day', () => {
  for (const when of [{ day: 1, walked: false }, { day: 2, walked: true }, { day: 3, walked: true }]) {
    const { b, said, door } = make();
    b.start({ ...when, fresh: true });
    for (let i = 0; i < 600; i++) b.update(1 / 60, door);
    assert.ok(b.people.every((p) => !p.person.group.visible));
    assert.equal(b.solidAt(b.people[0].x, b.people[0].z), 0);
    assert.deepEqual(said, []);
  }
});

test('they wait while somebody else is talking, and do not block the door', () => {
  let quiet = false;
  const { b, said, door } = make(() => quiet);
  b.start({ day: 1, walked: true, fresh: true });
  for (let i = 0; i < 300; i++) b.update(1 / 60, door);
  assert.deepEqual(said, []);
  quiet = true;
  b.update(1 / 60, door);
  assert.deepEqual(said, LINES.slice(0, 1));
  b.update(1 / 60, door);
  assert.deepEqual(said, LINES);
  for (let z = door.z; z < door.z + 6; z += 0.1) assert.equal(b.solidAt(door.x, z), 0);
});
