import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnimals } from '../src/scenes/props/animals.js';
import { makeCast, planDay } from '../src/game/schedule.js';
import { ANIMALS } from '../src/data/animals.js';

const person = (more = {}) => ({ hidden: false, x: 0, z: -20, yaw: 0, v: 0, doing: 'go', errand: 'dog_walk', res: { dog: true }, person: { height: 1.7 }, ...more });
const setUp = (walkers, people = walkers) => {
  const said = [];
  const heard = [];
  const sound = new Proxy({}, { get: (t, k) => () => heard.push(k) });
  const animals = createAnimals({ life: { people, debug: { walkers } }, sound, say: (t) => said.push(t), rng: () => 0.4 });
  return { animals, said, heard };
};
const far = { x: 40, z: 40, yaw: 0, speed: 0 };
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('some households have a dog, and it is taken out every day of the week', () => {
  const cast = makeCast({ seed: 7, houses: 50, count: 52 });
  const keepers = cast.filter((p) => p.dog);
  assert.ok(keepers.length >= 4 && keepers.length <= 14, `${keepers.length} dogs`);
  for (const p of keepers) for (let day = 1; day <= 7; day++) assert.ok(planDay(p, day, { seed: 7, cast }).some((l) => l.errand === 'dog_walk'), `${p.role} on day ${day}`);
});

test('a dog keeps by whoever walks it, out of other people\'s feet, and is gone when they are', () => {
  const owner = person();
  const other = person({ errand: 'work_go', res: {}, z: -26 });
  const { animals } = setUp([owner], [owner, other]);
  const [d] = animals.dogs;
  for (let f = 0; f < 600; f++) {
    owner.v = 1.2;
    owner.z -= 1.2 / 60;
    if (f === 300) other.x = -0.4;
    animals.update(1 / 60, far);
    if (f < 60) continue;
    assert.ok(Number.isFinite(d.x + d.z + d.yaw));
    assert.ok(gap(d, owner) > 0.25 && gap(d, owner) < 1.9, `${gap(d, owner).toFixed(2)} m from its owner`);
  }
  assert.ok(animals.near.includes(d));
  owner.errand = 'work_go';
  animals.update(1 / 60, far);
  assert.ok(!animals.near.includes(d) && !animals.spots[0].enabled());
});

test('petting: the dog says its name, the cat on the poster can be found', () => {
  const { animals, said, heard } = setUp([person()]);
  animals.update(1 / 60, far);
  const dog = animals.spots.find((s) => s.id === 'animals:dog0');
  assert.equal(dog.label, ANIMALS.dog);
  dog.use();
  assert.ok(said[0].includes(animals.dogs[0].name) && !said[0].includes('{'));
  const grey = animals.cats.findIndex((c) => c.grey);
  assert.ok(grey >= 0);
  animals.spots.find((s) => s.id === `animals:cat${grey}`).use();
  assert.ok(ANIMALS.greyLines.includes(said[1]));
  assert.deepEqual(heard, ['bark', 'purr']);
});

test('pigeons fly off when walked into, and come down somewhere else', () => {
  const { animals, heard } = setUp([]);
  const b = animals.birds[0];
  const at = { x: b.x, z: b.z };
  const player = { x: at.x + 0.5, z: at.z, yaw: 0, speed: 1.4 };
  for (let f = 0; f < 60; f++) animals.update(1 / 60, player, { minutes: 600 });
  assert.ok(animals.birds.some((q) => q.y > 0.3), 'in the air');
  assert.ok(heard.includes('flutter'));
  for (let f = 0; f < 60 * 8; f++) animals.update(1 / 60, player, { minutes: 600 });
  assert.ok(animals.birds.every((q) => q.y === 0 && gap(q, at) > 4), 'down again, elsewhere');
});
