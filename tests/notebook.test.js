import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNotebook, trackClues, PAGE_IDS } from '../src/game/notebook.js';
import { LEAD_PAGE } from '../src/data/leads.js';
import { CLUES, QUESTIONS, NOTEBOOK } from '../src/data/clues.js';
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

const { createNotebook } = await import('../src/ui/notebook.js');

const okaforIds = Object.keys(CLUES).filter((id) => CLUES[id].q === 'okafor');

test('a question appears only with its first clue, its notes in the order found', () => {
  const pages = buildNotebook({ clues: ['bronze.plaque', 'okafor.phone', 'okafor.house'] });
  assert.deepEqual(pages.map((p) => p.id), PAGE_IDS);
  const q = pages[0].entries;
  // In the questions' own order, not the order found.
  assert.deepEqual(q.map((e) => e.ask), [QUESTIONS[0].ask, QUESTIONS[2].ask]);
  assert.deepEqual(q[0].notes.map((n) => n.text), [CLUES['okafor.phone'].text, CLUES['okafor.house'].text]);
  assert.equal(pages[0].newest, 'clue:okafor.house');
});

test('nothing says whether there is more to find, and no heading asks a question', () => {
  for (const clues of [new Set(okaforIds), okaforIds.slice(0, 1)]) {
    const e = buildNotebook({ clues })[0].entries[0];
    assert.ok(!('tail' in e) && !('done' in e));
  }
  for (const q of QUESTIONS) assert.ok(!q.ask.includes('?'), q.ask);
});

test('the plan is written under the last question', () => {
  const pages = buildNotebook({ clues: [], plan: { count: 2, need: 5, tomorrow: true } });
  const one = pages[0].entries.find((e) => e.ask === QUESTIONS.find((x) => x.id === 'one').ask);
  assert.ok(one.notes[0].text.includes('2 of 5'));
  assert.equal(one.notes[1].text, NOTEBOOK.planTomorrow);
});

test('the other pages, and what an empty one says', () => {
  const empty = buildNotebook({});
  for (const p of empty) assert.ok(p.empty && p.entries.length === 0, p.id);
  const pages = buildNotebook({
    noticed: [{ name: 'The lampposts', text: 'A camera on every one.' }],
    numbers: [{ digits: '5505', name: 'A flyer' }],
    people: [{ name: 'The grocer', facts: ['I bought a bun.'] }],
    bag: [{ name: 'Bun', n: 2, note: 'Still a bun.' }, { name: 'Torch', n: 1, note: 'For after dark.' }],
    credits: 23,
  });
  assert.equal(pages[1].entries[0].name, 'The lampposts');
  assert.equal(pages[2].entries[0].digits, '5505');
  assert.deepEqual(pages[3].entries[0].facts, ['I bought a bun.']);
  assert.ok(pages[4].entries[0].count.includes('2') && pages[4].entries[1].count === '');
  assert.ok(pages[4].head.includes('23'));
});

test('trackClues keeps the order, knows a new question, ignores repeats and unknown ids', () => {
  const t = trackClues();
  const a = t.add('okafor.house');
  assert.ok(a.isNew && a.newQuestion && a.text === CLUES['okafor.house'].text);
  assert.equal(t.add('okafor.house'), null);
  assert.equal(t.add('nope'), null);
  assert.equal(t.add('okafor.plot').newQuestion, false);
  assert.deepEqual(t.found, ['okafor.house', 'okafor.plot']);
  assert.ok(t.has('okafor.plot'));
  assert.equal(t.depth(), 2);
  t.reset();
  assert.equal(t.found.length, 0);
  assert.equal(t.depth(), 0);
});

function openBook(data, page) {
  const root = new Node('div');
  const nb = createNotebook(root);
  let closed = 0;
  nb.open({ page, data, keys: 'N / Esc', onClose: () => closed++ });
  later();
  return { root, nb, closed: () => closed };
}

test('the notebook window: tabs, keys 1-6 and arrows turn pages, and it closes once', () => {
  const data = buildNotebook({ clues: ['okafor.house'], numbers: [{ digits: '0000', name: 'The operator' }] });
  const { root, nb, closed } = openBook(data);
  assert.ok(nb.isOpen);
  assert.equal(root.all('nb-tab').length, 6);
  assert.ok(root.textContent.includes(CLUES['okafor.house'].text));
  assert.ok(key('Digit3').swallowed);
  assert.equal(nb.page, 'numbers');
  assert.ok(root.textContent.includes('0000'));
  key('ArrowRight');
  assert.equal(nb.page, 'people');
  key('ArrowLeft');
  key('ArrowLeft');
  key('ArrowLeft');
  key('ArrowLeft');
  assert.equal(nb.page, 'leads');
  assert.ok(root.textContent.includes(LEAD_PAGE.empty));
  key('Digit5');
  assert.equal(nb.page, 'bag');
  root.all('nb-tab')[1].fire('click');
  assert.equal(nb.page, 'noticed');
  assert.ok(nb.isOpen);
  nb.close();
  nb.close();
  assert.equal(closed(), 1);
  assert.equal(root.children.length, 0);
  assert.equal(key('Digit1').swallowed, undefined);
});

test('it opens on the page asked for, scrolls with the arrows, and a click outside closes it', () => {
  const data = buildNotebook({ clues: ['okafor.house'] });
  const { root, nb, closed } = openBook(data, 'bag');
  assert.equal(nb.page, 'bag');
  key('Digit1');
  const body = root.all('nb-body')[0];
  key('ArrowDown');
  assert.ok(body.scrollTop > 0);
  root.children[0].fire('click');
  assert.equal(closed(), 1);
});

test('the newest entry is marked once, not the next time', () => {
  const root = new Node('div');
  const book = createNotebook(root);
  book.open({ data: buildNotebook({ clues: ['okafor.house', 'okafor.plot'] }) });
  const marks = root.all('nb-new');
  assert.equal(marks.length, 1);
  assert.ok(marks[0].textContent.includes(CLUES['okafor.plot'].text));
  book.close();
  book.open({ data: buildNotebook({ clues: ['okafor.house', 'okafor.plot'] }) });
  assert.equal(root.all('nb-new').length, 0);
  book.close();
  book.open({ data: buildNotebook({ clues: ['okafor.house', 'okafor.plot', 'bronze.plaque'] }) });
  assert.equal(root.all('nb-new').length, 1);
});
