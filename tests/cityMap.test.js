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

const { fitView, clampView, zoomAt, minScale, openingView, mapData } = await import('../src/ui/cityMap.js');
const { BUS_STOPS, BIKE_RACKS, PHONES, LOTS, ROADS, ROAD_NAMES, junctions } = await import('../src/scenes/town/townPlan.js');
const MAPTEXT = await import('../src/data/map.js');
const { DIRECTIONS, STREET_SIGNS, WAY_PLACES, WAY_TEXT, LOT_PRINT, LOT_PENCIL, timeWords } = MAPTEXT;

const W = 1280;
const H = 720;

test('fitView and clampView: a box fits, the scale stays in range, the middle over the city', () => {
  const v = fitView({ minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, 800, 600, 50);
  near(v.s, 5);
  near(v.cx, 0);
  const far = clampView({ cx: 5000, cz: -5000, s: 0.0001 }, W, H);
  near(far.s, minScale(W, H));
  assert.ok(far.cx <= 112 && far.cz >= -205);
  assert.ok(clampView({ cx: 0, cz: 0, s: 999 }, W, H).s <= 12);
});

test('zoomAt keeps the point under the mouse where it is', () => {
  const v = { cx: 0, cz: -40, s: 4 };
  const px = 900;
  const py = 200;
  const before = { x: v.cx + (px - W / 2) / v.s, z: v.cz + (py - H / 2) / v.s };
  const z = zoomAt(v, 1.5, px, py, W, H);
  near(z.s, 6);
  near(z.cx + (px - W / 2) / z.s, before.x, 1e-6);
  near(z.cz + (py - H / 2) / z.s, before.z, 1e-6);
});

test('the map opens with the square and the player both in view', () => {
  for (const me of [{ x: 0, z: 0 }, { x: -90, z: 40 }, { x: 50, z: -140 }]) {
    const v = openingView(me, W, H, 150);
    const sx = (x) => W / 2 + (x - v.cx) * v.s;
    const sy = (z) => H / 2 + (z - v.cz) * v.s;
    for (const p of [me, { x: 0, z: -41 }]) {
      assert.ok(sx(p.x) > 0 && sx(p.x) < W && sy(p.z) > 0 && sy(p.z) < H, `${JSON.stringify(me)}: ${p.x},${p.z} in view`);
    }
  }
});

test('mapData: the plan by default, old shapes still understood', () => {
  const d = mapData({ player: { x: 1, z: 2, yaw: 0.5 }, blocks: [{ minX: 0, maxX: 1, minZ: 0, maxZ: 1 }], places: [{ name: 'Park', x: 1, z: 1, known: true }], been: ['market'] });
  assert.deepEqual(d.me, { x: 1, z: 2, yaw: 0.5 });
  assert.equal(d.footprints.length, 1);
  assert.equal(d.places[0].seen, true);
  assert.ok(d.been.has('market'));
  assert.deepEqual(d.stops, BUS_STOPS);
  assert.deepEqual(d.racks, BIKE_RACKS);
  assert.equal(d.phones.length, PHONES.length);
  assert.ok(d.phones.every((p) => p.found === false));
  const e = mapData();
  assert.equal(e.me, null);
  assert.deepEqual(e.roads, ROADS);
  assert.equal(e.lots, LOTS);
});

test('every district, road and corner has its words', () => {
  for (const id of Object.keys(LOTS)) {
    assert.ok(LOT_PRINT[id], `print for ${id}`);
    assert.ok(LOT_PENCIL[id], `pencil for ${id}`);
  }
  assert.equal(LOT_PRINT.oldQuarter.text, 'RENEWAL IN PROGRESS');
  assert.equal(LOT_PRINT.allotments.text, 'UNUSED LAND');
  assert.equal(LOT_PRINT.hospital.look, 'blank');
  assert.equal(LOT_PRINT.serviceYard.look, 'blank');
  for (const r of ROADS) assert.ok(ROAD_NAMES[r.id], r.id);
  assert.equal(STREET_SIGNS.length, junctions().length);
  const ids = new Set();
  for (const s of STREET_SIGNS) {
    assert.ok(!ids.has(s.id));
    ids.add(s.id);
    assert.equal(s.names.length, 2);
    assert.ok(s.names.every(Boolean));
  }
  assert.ok(STREET_SIGNS.some((s) => s.names.includes('Middle Road') && s.names.includes('East Avenue') && s.x === 33 && s.z === 19));
});

test('DIRECTIONS: a short way, with turns the right way round', () => {
  const a = DIRECTIONS({ x: 33, z: 0 }, 'market');
  assert.match(a, /^Down East Avenue to .+, then right along Middle Road to the market\./);
  assert.match(DIRECTIONS('square', 'walk'), /^Through the square to the Daily Walk\./);
  // Going west along the south road, then south: that is a left turn.
  assert.match(DIRECTIONS('home', 'market'), /then left down West Avenue|then right down East Avenue/);
  assert.equal(DIRECTIONS('home', 'home'), WAY_TEXT.here);
  assert.equal(DIRECTIONS('home', 'the moon'), WAY_TEXT.unknown);
  assert.equal(DIRECTIONS('works', 'terminus'), DIRECTIONS('works', 'terminus'));
  for (const from of Object.keys(WAY_PLACES)) {
    for (const to of Object.keys(WAY_PLACES)) {
      const t = DIRECTIONS(from, to);
      assert.ok(t.length > 10 && t.length < 260, `${from} -> ${to}: ${t}`);
      assert.ok(!/undefined|NaN|null/.test(t), `${from} -> ${to}: ${t}`);
    }
  }
});

test('timeWords: short is short, far mentions a bicycle', () => {
  assert.equal(timeWords(12), WAY_TEXT.time[0][1]);
  assert.match(timeWords(300), new RegExp(WAY_TEXT.bike.replace('.', '\\.')));
});

function openMap(root, extra = {}) {
  const map = createCityMap(root, { title: 'City' });
  map.open({
    me: { x: 0, z: 0, yaw: 0 },
    footprints: [{ minX: -20, maxX: -10, minZ: 30, maxZ: 40 }, { minX: -60, maxX: -55, minZ: 30, maxZ: 35 }],
    places: [{ id: 'school', name: 'School', x: 54, z: -26, due: true }, { id: 'wall', name: 'The wall', x: 62, z: -73, seen: true }],
    been: new Set(['oldQuarter', 'hospital', 'allotments']),
    phones: PHONES.map((p, i) => ({ id: p.id, x: p.x, z: p.z, found: i < 2, number: i ? '7502' : undefined })),
    bikes: [{ x: 10, z: 30, old: true }],
    keys: 'M',
    ...extra,
  });
  return map;
}

test('map: fills the screen, updates redraw without resizing; listeners go on close', () => {
  const root = new FakeNode('div');
  let closed = 0;
  const map = openMap(root, { onClose: () => closed++ });
  const canvas = root.children[0].children[0];
  assert.match(root.children[0].children[1].textContent, /M to close$/);
  assert.equal(canvas.width, 1280 * 2);
  assert.equal(canvas.height, 720 * 2);
  const sets = canvas.sizeSets;
  for (let i = 0; i < 30; i++) map.update({ x: i / 10, z: 0, yaw: i });
  assert.equal(canvas.sizeSets, sets, 'no canvas resize while only the player moves');
  window.innerWidth = 900;
  for (const fn of winListeners.resize) fn();
  assert.equal(canvas.width, 900 * 2);
  map.close();
  assert.equal(closed, 1);
  assert.equal(winListeners.resize.size, 0);
  assert.equal(winListeners.keydown.size, 0);
  assert.equal(map.isOpen, false);
  map.update({ x: 1, z: 1, yaw: 0 });
  window.innerWidth = 1280;
});

test('map: + and - zoom, arrows move, and it never leaves the city', () => {
  const root = new FakeNode('div');
  const map = openMap(root);
  const key = (k) => {
    for (const fn of winListeners.keydown) fn({ key: k, preventDefault() {} });
  };
  const v0 = map.view;
  key('+');
  assert.ok(map.view.s > v0.s);
  key('ArrowRight');
  assert.ok(map.view.cx > v0.cx);
  key('ArrowUp');
  assert.ok(map.view.cz < v0.cz);
  for (let i = 0; i < 40; i++) key('-');
  near(map.view.s, minScale(1280, 720));
  for (let i = 0; i < 200; i++) key('ArrowLeft');
  assert.ok(map.view.cx >= -125);
  for (let i = 0; i < 40; i++) key('=');
  assert.ok(map.view.s <= 12);
  // A double click finds the player again.
  const canvas = root.children[0].children[0];
  for (const fn of canvas.listeners.dblclick) fn({});
  near(map.view.cx, 0);
  near(map.view.cz, 0);
  map.close();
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
