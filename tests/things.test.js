import test from 'node:test';
import assert from 'node:assert/strict';
import { createBag } from '../src/game/bag.js';
import { ITEMS } from '../src/data/items.js';
import { register } from 'node:module';

// The windows import their stylesheets, which Node cannot load: an empty module stands in.
register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function load(url, context, next) {
      if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
      return next(url, context);
    }`),
);

// Just enough of a page: elements with text, children, classes and listeners, and a window
// whose key listeners the test can call.
class Node {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = {};
    this.attrs = {};
    this._text = '';
    this.scrollTop = 0;
    this.clientHeight = 400;
    const set = new Set();
    this.classList = {
      add: (c) => set.add(c),
      remove: (c) => set.delete(c),
      contains: (c) => set.has(c),
      toggle: (c, on) => ((on ?? !set.has(c)) ? set.add(c) : set.delete(c)),
    };
    this._set = set;
  }
  get className() {
    return [...this._set].join(' ');
  }
  set className(v) {
    this._set.clear();
    for (const c of String(v).split(' ').filter(Boolean)) this._set.add(c);
  }
  get textContent() {
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this._text = String(v);
    this.children = [];
  }
  append(...nodes) {
    for (const n of nodes) {
      n.parent = this;
      this.children.push(n);
    }
  }
  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  fire(type, e = {}) {
    const ev = { type, target: this, preventDefault() {}, stopPropagation() { ev.stopped = true; }, ...e };
    for (let p = this; p && !ev.stopped; p = p.parent) for (const fn of p.listeners[type] || []) fn(ev);
  }
  all(cls, out = []) {
    if (this.classList.contains(cls)) out.push(this);
    for (const c of this.children) c.all(cls, out);
    return out;
  }
}
const winKeys = new Set();
globalThis.document = { createElement: (t) => new Node(t) };
globalThis.window = { addEventListener: (t, fn) => t === 'keydown' && winKeys.add(fn), removeEventListener: (t, fn) => winKeys.delete(fn) };
globalThis.performance = { now: () => 1e6 + (globalThis.__t || 0) };
const key = (code, extra = {}) => {
  const e = { code, preventDefault() {}, stopImmediatePropagation() { e.swallowed = true; }, ...extra };
  for (const fn of [...winKeys]) fn(e);
  return e;
};
const later = () => (globalThis.__t = (globalThis.__t || 0) + 1000);

const { createChooser } = await import('../src/ui/chooser.js');

function board() {
  const root = new Node('div');
  const ch = createChooser(root);
  const picks = [];
  ch.open({
    title: 'Counter',
    lines: ['What will it be?'],
    options: [
      { id: 'bun', label: 'Bun', note: '3 credits' },
      { id: 'torch', label: 'Torch', note: '12 credits', off: 'Not enough credits' },
      { id: 'tea', label: 'Tea', note: '2 credits' },
    ],
    keys: 'Esc to close',
    onPick: (id) => picks.push(id),
  });
  later();
  return { root, ch, picks };
}

test('the chooser shows every option, greys the off one with its reason', () => {
  const { root, ch } = board();
  assert.ok(ch.isOpen);
  const rows = root.all('ch-row');
  assert.equal(rows.length, 3);
  assert.ok(rows[1].classList.contains('ch-off'));
  assert.ok(rows[1].textContent.includes('Not enough credits'));
  assert.ok(!rows[1].textContent.includes('12 credits'));
  assert.ok(rows[0].classList.contains('ch-mark'));
  assert.ok(root.textContent.includes('What will it be?') && root.textContent.includes('Esc to close'));
});

test('a number key picks, once, and closes', () => {
  const { ch, picks } = board();
  assert.ok(key('Digit3').swallowed);
  assert.deepEqual(picks, ['tea']);
  assert.equal(ch.isOpen, false);
  key('Digit1');
  ch.close();
  assert.deepEqual(picks, ['tea']);
});

test('an off option cannot be picked; arrows skip it; Enter picks the marked one', () => {
  const { root, ch, picks } = board();
  key('Digit2');
  assert.equal(picks.length, 0);
  assert.ok(ch.isOpen);
  key('ArrowDown');
  assert.ok(root.all('ch-row')[2].classList.contains('ch-mark'));
  key('ArrowDown');
  assert.ok(root.all('ch-row')[0].classList.contains('ch-mark'));
  key('ArrowUp');
  key('Enter');
  assert.deepEqual(picks, ['tea']);
});

test('the mouse picks; clicking beside the board closes with null; keys it does not use pass by', () => {
  const a = board();
  a.root.all('ch-row')[0].fire('click');
  assert.deepEqual(a.picks, ['bun']);
  const b = board();
  assert.equal(key('KeyE').swallowed, undefined);
  b.root.children[0].fire('click');
  assert.deepEqual(b.picks, [null]);
  assert.equal(b.root.children.length, 0);
});

test('close() answers null once; opening again answers the old one first', () => {
  const { ch, picks } = board();
  const second = [];
  ch.open({ title: 'B', options: [{ id: 'x', label: 'X' }], onPick: (id) => second.push(id) });
  assert.deepEqual(picks, [null]);
  ch.close();
  ch.close();
  assert.deepEqual(second, [null]);
  assert.equal(key('Digit1').swallowed, undefined);
});


test('items: the agreed list, short notes, never the scarf', () => {
  const must = ['bun', 'apple', 'tea', 'newspaper', 'parcel', 'paperCup', 'torch', 'chalk', 'redPaint', 'hairRibbon', 'seeds', 'wateringCan', 'busPass', 'key8', 'tinLabel'];
  for (const id of must) assert.ok(ITEMS[id], id);
  assert.ok(Object.keys(ITEMS).length <= must.length + 15);
  for (const [id, it] of Object.entries(ITEMS)) {
    assert.ok(it.name && it.note && it.note.length < 90, id);
    assert.ok(!/scarf/i.test(id + it.name), id);
    if ('price' in it) assert.ok(Number.isInteger(it.price) && it.price > 0, id);
  }
});

test('the bag counts, refuses unknown things and keeps one-ofs single', () => {
  const bag = createBag();
  let changes = 0;
  bag.onChange(() => changes++);
  assert.equal(bag.add('bun', 2), 2);
  assert.equal(bag.add('torch', 3), 1);
  assert.equal(bag.add('torch'), 0);
  assert.equal(bag.add('scarf'), 0);
  assert.equal(bag.count('bun'), 2);
  assert.equal(bag.take('bun', 3), false);
  assert.equal(bag.count('bun'), 2);
  assert.ok(bag.take('bun', 2));
  assert.equal(bag.has('bun'), false);
  assert.deepEqual(bag.list().map((x) => [x.id, x.n]), [['torch', 1]]);
  assert.ok(bag.list()[0].name && bag.list()[0].note);
  bag.reset();
  assert.equal(bag.list().length, 0);
  assert.equal(changes, 4);
});
