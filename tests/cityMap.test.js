import test from 'node:test';
import assert from 'node:assert/strict';
import { mapTransform, mapBounds, arrowDir, labelSpots } from '../src/game/mapMath.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('mapTransform keeps proportions and centres a wide world', () => {
  const t = mapTransform({ minX: 0, maxX: 100, minZ: 0, maxZ: 50 }, 400, 400, 0);
  near(t.scale, 4);
  near(t.x(0), 0);
  near(t.x(100), 400);
  // 50 units tall is 200 px, centred in 400.
  near(t.y(0), 100);
  near(t.y(50), 300);
});

test('mapTransform centres a tall world sideways and honours padding', () => {
  const t = mapTransform({ minX: -10, maxX: 10, minZ: -40, maxZ: 40 }, 300, 200, 20);
  near(t.scale, 160 / 80);
  near(t.y(-40), 20);
  near(t.y(40), 180);
  near(t.x(0), 150);
  near(t.x(-10) + t.x(10), 300);
});

test('north (-Z) is up and +X is right', () => {
  const t = mapTransform({ minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, 100, 100, 0);
  assert.ok(t.y(-1) < t.y(5));
  assert.ok(t.x(9) > t.x(1));
});

test('mapTransform survives an empty or flat world', () => {
  const t = mapTransform({ minX: 3, maxX: 3, minZ: 3, maxZ: 3 }, 100, 100, 10);
  assert.ok(Number.isFinite(t.x(3)));
  assert.ok(Number.isFinite(t.y(3)));
});

test('mapBounds covers rectangles and points, with a default when empty', () => {
  assert.deepEqual(mapBounds([{ minX: 0, maxX: 4, minZ: -2, maxZ: 2 }], [{ x: 9, z: -5 }]), {
    minX: 0,
    maxX: 9,
    minZ: -5,
    maxZ: 2,
  });
  assert.deepEqual(mapBounds([], []), { minX: -10, maxX: 10, minZ: -10, maxZ: 10 });
});

test('arrowDir: yaw 0 is up, a quarter turn left points left', () => {
  const up = arrowDir(0);
  near(up.dx, 0);
  near(up.dy, -1);
  const left = arrowDir(Math.PI / 2);
  near(left.dx, -1);
  near(left.dy, 0);
  const right = arrowDir(-Math.PI / 2);
  near(right.dx, 1);
});

const measure = (text) => ({ w: text.length * 10, h: 12 });
const box = { minX: 0, minY: 0, maxX: 200, maxY: 200 };

function noOverlap(spots) {
  const s = spots.filter(Boolean);
  for (let i = 0; i < s.length; i++) {
    for (let j = i + 1; j < s.length; j++) {
      const a = s[i];
      const b = s[j];
      const hit = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      assert.ok(!hit, `labels ${i} and ${j} overlap`);
    }
  }
}

test('labelSpots puts a lone label to the right', () => {
  const [s] = labelSpots([{ x: 50, y: 50, text: 'PARK' }], measure, box);
  assert.equal(s.side, 'right');
  near(s.x, 56);
  near(s.y, 44);
});

test('labelSpots falls back to the left at the right edge', () => {
  const [s] = labelSpots([{ x: 190, y: 100, text: 'PARK' }], measure, box);
  assert.equal(s.side, 'left');
  assert.ok(s.x >= 0 && s.x + s.w <= 190);
});

test('labelSpots tries above, then below, when the sides are taken', () => {
  // Two names of the full width: neither side fits, so above first.
  const [a] = labelSpots([{ x: 100, y: 100, text: 'ABCDEFGHIJKLMNOPQRS' }], measure, box);
  assert.equal(a.side, 'above');
  const [b] = labelSpots([{ x: 100, y: 5, text: 'ABCDEFGHIJKLMNOPQRS' }], measure, box);
  assert.equal(b.side, 'below');
});

test('labelSpots keeps crowded labels apart and on the sheet', () => {
  const items = [];
  for (let i = 0; i < 12; i++) items.push({ x: 20 + (i % 4) * 50, y: 30 + Math.floor(i / 4) * 30, text: 'SPOT' + i });
  const spots = labelSpots(items, measure, box);
  noOverlap(spots);
  for (const s of spots.filter(Boolean)) {
    assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= 200 && s.y + s.h <= 200);
  }
  assert.ok(spots.filter(Boolean).length >= 6);
});

test('labelSpots gives null when a label fits nowhere, and earlier items win', () => {
  const spots = labelSpots(
    [
      { x: 100, y: 100, text: 'FIRST' },
      { x: 100, y: 100, text: 'SECOND' },
      { x: 100, y: 100, text: 'THIRD' },
      { x: 100, y: 100, text: 'FOURTH' },
      { x: 100, y: 100, text: 'FIFTH' },
    ],
    measure,
    box,
  );
  assert.equal(spots[0].side, 'right');
  assert.equal(spots[4], null);
  noOverlap(spots);
});

test('labelSpots does not cover another point\'s dot', () => {
  const spots = labelSpots(
    [
      { x: 50, y: 100, text: 'WEST' },
      { x: 70, y: 100, text: 'E' },
    ],
    measure,
    box,
  );
  assert.notEqual(spots[0].side, 'right');
});

// The two UI modules, in Node with a tiny stand-in for the page. Their css imports are
// answered with an empty module so they load here as they do in the game.
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(
      "export async function load(url, ctx, next) { return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx); }",
    ),
);

class FakeNode {
  constructor(tag) {
    this.nodeName = tag.toUpperCase();
    this.children = [];
    this.parent = null;
    this.style = {};
    this.className = '';
    this.textContent = '';
    this.listeners = {};
    this.classList = { add: (c) => (this.className += ' ' + c) };
    this.width = 300;
    this.height = 150;
    this.sizeSets = 0;
  }
  append(...nodes) {
    for (const n of nodes) {
      n.parent = this;
      this.children.push(n);
    }
  }
  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((n) => n !== this);
    this.parent = null;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn);
  }
  click() {
    for (const fn of this.listeners.click || []) fn({});
  }
  getContext() {
    // Any drawing call does nothing; measureText gives a plausible width.
    return new Proxy({}, {
      get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (t) => ({ width: t.length * 7 }) : () => {}),
      set: (o, k, v) => ((o[k] = v), true),
    });
  }
}

// Counts how often the canvas's pixel size is set: each set throws the canvas away.
function countSizes(node) {
  let w = node.width;
  let h = node.height;
  Object.defineProperty(node, 'width', { get: () => w, set: (v) => ((w = v), node.sizeSets++) });
  Object.defineProperty(node, 'height', { get: () => h, set: (v) => ((h = v), node.sizeSets++) });
  return node;
}

const winListeners = {};
globalThis.window = {
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 2,
  addEventListener: (t, fn) => (winListeners[t] ||= new Set()).add(fn),
  removeEventListener: (t, fn) => winListeners[t]?.delete(fn),
};
globalThis.document = {
  createElement: (tag) => (tag === 'canvas' ? countSizes(new FakeNode(tag)) : new FakeNode(tag)),
};
globalThis.getComputedStyle = () => ({ fontSize: '16px' });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const { createReader } = await import('../src/ui/reader.js');
const { createCityMap } = await import('../src/ui/cityMap.js');

test('reader: the opening click is ignored, a later one closes it once', async () => {
  const root = new FakeNode('div');
  const reader = createReader(root);
  let closed = 0;
  reader.open({ kind: 'note', lines: ['a', '', 'b'], keys: 'Esc or E', onClose: () => closed++ });
  const layer = root.children[0];
  assert.equal(layer.children[1].textContent, 'Esc or E to close');
  layer.click();
  assert.equal(reader.isOpen, true);
  await wait(220);
  layer.click();
  assert.equal(reader.isOpen, false);
  reader.close();
  assert.equal(closed, 1);
  assert.equal(root.children.length, 0);
});

test('reader: replacing an item calls the old onClose, even one that opens something', () => {
  const root = new FakeNode('div');
  const reader = createReader(root);
  const calls = [];
  reader.open({ kind: 'paper', lines: ['one'], onClose: () => {
    calls.push('one');
    reader.open({ kind: 'paper', lines: ['from onClose'], onClose: () => calls.push('inner') });
  } });
  const last = { kind: 'sign', lines: ['three'], onClose: () => calls.push('three') };
  reader.open(last);
  assert.deepEqual(calls, ['one', 'inner']);
  assert.equal(root.children.length, 1, 'only one layer on screen');
  assert.equal(reader.item, last);
  reader.close();
  assert.deepEqual(calls, ['one', 'inner', 'three']);
  assert.equal(root.children.length, 0);
});

test('map: updates redraw without resizing the canvas; resize listener goes on close', () => {
  const root = new FakeNode('div');
  const map = createCityMap(root, { title: 'City' });
  map.open({
    walkable: [{ minX: -20, maxX: 20, minZ: -5, maxZ: 5 }],
    places: [{ name: 'Park', x: 3, z: 0, known: true }, { name: 'Hidden', x: -3, z: 0, known: false }],
    marks: [{ name: 'Home', x: 10, z: 2 }],
    player: { x: 0, z: 0, yaw: 0 },
    keys: 'M',
  });
  const canvas = root.children[0].children[0];
  assert.equal(root.children[0].children[1].textContent, 'M to close');
  assert.equal(canvas.width, 1100 * 2);
  const sets = canvas.sizeSets;
  for (let i = 0; i < 30; i++) map.update({ x: i / 10, z: 0, yaw: i });
  assert.equal(canvas.sizeSets, sets, 'no canvas resize while only the player moves');
  window.innerWidth = 900;
  for (const fn of winListeners.resize) fn();
  assert.equal(canvas.width, Math.round((900 - 32) * 2));
  map.close();
  assert.equal(winListeners.resize.size, 0);
  assert.equal(map.isOpen, false);
  map.update({ x: 1, z: 1, yaw: 0 });
  window.innerWidth = 1280;
});

test('map: an onClose that reopens the map leaves just one layer', () => {
  const root = new FakeNode('div');
  const map = createCityMap(root, {});
  let inner = 0;
  map.open({ walkable: [], onClose: () => map.open({ onClose: () => inner++ }) });
  map.open({});
  assert.equal(inner, 1);
  assert.equal(root.children.length, 1);
  map.close();
  assert.equal(root.children.length, 0);
});
