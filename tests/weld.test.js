import './helpers/fakeCanvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCityKit } from '../src/scenes/props/cityKit.js';
import { weldParts, holdStill } from '../src/scenes/town/weld.js';

const count = (g) => {
  let n = 0;
  g.traverse((o) => o.isMesh && (n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3));
  return n;
};

test('pieces of one material become one mesh, and nothing is lost; what moves is left alone', () => {
  const kit = createCityKit();
  const make = (name, x) => {
    const P = kit.part(name);
    P.box('metal', 1, 1, 1, x, 0.5, 0);
    P.box('wall', 1, 3, 1, x, 1.5, 4);
    P.finish();
    return P;
  };
  const parts = [make('a', 0), make('b', 10), make('c', 400), make('door', 3)];
  parts[3].group.rotation.y = 1;
  const before = parts.reduce((n, p) => n + count(p.group), 0);
  const one = weldParts(parts.slice(0, 4), { leave: [] });
  assert.equal(one.before, 6);
  assert.equal(one.after, 2);
  assert.equal(parts[3].group.children.length, 2, 'turned: left alone');
  assert.equal([...one.groups, ...parts.map((p) => p.group)].reduce((n, g) => n + count(g), 0), before);
  holdStill(one.groups);
  assert.ok(one.groups.every((g) => !g.matrixAutoUpdate));
});

test('a material there is much of is joined by squares', () => {
  const kit = createCityKit();
  const parts = [0, 10, 400, 410].map((x, i) => {
    const P = kit.part(`p${i}`);
    P.box('metal', 1, 1, 1, x, 0.5, 5);
    P.finish();
    return P;
  });
  const j = weldParts(parts, { light: 20, tile: 80 });
  assert.equal(j.after, 2);
  assert.equal(j.groups.length, 2);
});
