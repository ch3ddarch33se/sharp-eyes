import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The box imports its stylesheet, which Node cannot load: an empty module stands in for it.
register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function load(url, context, next) {
      if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
      return next(url, context);
    }`),
);

// Just enough of a page for the box: elements with text, children, classes and listeners.
class Node {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = {};
    this.className = '';
    this.attrs = {};
    this._text = '';
    this.classList = { set: new Set(), toggle: (c, on) => (on === false || (on === undefined && this.classList.set.has(c)) ? this.classList.set.delete(c) : this.classList.set.add(c)), remove: (c) => this.classList.set.delete(c) };
  }
  get textContent() {
    return this.tag === '#text' ? this._text : this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this._text = String(v);
    if (this.tag !== '#text') this.children = [];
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
  contains(n) {
    for (let p = n; p; p = p.parent) if (p === this) return true;
    return false;
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  removeEventListener() {}
  focus() {}
  blur() {}
  fire(type, e = {}) {
    const ev = { type, target: this, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, ...e };
    for (let p = this; p; p = p.parent) for (const fn of p.listeners[type] || []) fn(ev);
  }
}
globalThis.document = { createElement: (t) => new Node(t), createTextNode: (t) => Object.assign(new Node('#text'), { _text: String(t) }) };
globalThis.window = { addEventListener() {}, removeEventListener() {} };

const { createTalkBox, lettersShown, MS_PER_LETTER } = await import('../src/ui/talkBox.js');

function make() {
  const clock = { t: 0 };
  let tick = null;
  const root = new Node('div');
  const box = createTalkBox(root, { now: () => clock.t, every: (fn) => (tick = fn), stop: () => (tick = null) });
  const sent = [];
  let closed = 0;
  box.open({ name: 'Citizen', onSend: (t) => sent.push(t), onClose: () => closed++ });
  const panel = root.children[0];
  const find = (cls, n = panel) => (n.className && n.className.split(' ').includes(cls) ? n : n.children.map((c) => find(cls, c)).find(Boolean));
  const input = find('tb-input');
  const log = find('tb-log');
  return { box, clock, sent, panel, input, log, closed: () => closed, step: () => tick && tick(), get ticking() { return !!tick; } };
}

test('letters come quickly: about seventy a second', () => {
  assert.equal(lettersShown(0, 10), 0);
  assert.equal(lettersShown(1, 10), 1);
  assert.equal(lettersShown(MS_PER_LETTER * 5, 10), 6);
  assert.equal(lettersShown(100000, 10), 10);
  assert.ok(MS_PER_LETTER <= 20);
});

test('their reply is typed out letter by letter, and any key shows the rest', () => {
  const b = make();
  b.box.addLine({ who: 'them', text: 'Home with the cartons.' });
  assert.ok(b.box.typing);
  assert.equal(b.log.textContent.includes('Home with the cartons.'), true, 'the whole line takes its room from the start');
  b.clock.t = MS_PER_LETTER * 3;
  b.step();
  // What can be seen: everything but the hidden letters still to come.
  const shownText = (n) => (n.className === 'tb-ghost' ? '' : n._text + n.children.map(shownText).join(''));
  assert.equal(shownText(b.log), 'CitizenHome');
  b.input.fire('keydown', { key: 'x' });
  assert.equal(b.box.typing, false);
  assert.equal(b.ticking, false, 'no timer left running');
  assert.equal(shownText(b.log), 'CitizenHome with the cartons.');
  // Their own words appear at once.
  b.box.addLine({ who: 'you', text: 'ok' });
  assert.equal(b.box.typing, false);
});

test('a click on the log, the next line or closing the box also shows it whole', () => {
  const b = make();
  b.box.addLine({ who: 'them', text: 'One.' });
  b.log.fire('click');
  assert.equal(b.box.typing, false);
  b.box.addLine({ who: 'them', text: 'Two.' });
  b.box.addLine({ who: 'them', text: 'Three.' });
  assert.ok(b.box.typing);
  b.box.close();
  assert.equal(b.box.typing, false);
  assert.equal(b.ticking, false);
});

test('the typing ends by itself', () => {
  const b = make();
  b.box.addLine({ who: 'them', text: 'Hi.' });
  b.clock.t = 1000;
  b.step();
  assert.equal(b.box.typing, false);
  assert.equal(b.ticking, false);
});

test('Enter on an empty box does nothing; Enter sends; Esc closes', () => {
  const b = make();
  b.input.value = '   ';
  b.input.fire('keydown', { key: 'Enter' });
  assert.deepEqual(b.sent, []);
  b.input.value = 'hello';
  b.input.fire('keydown', { key: 'Enter' });
  assert.deepEqual(b.sent, ['hello']);
  b.input.fire('keydown', { key: 'Escape' });
  assert.equal(b.box.isOpen, false);
  assert.equal(b.closed(), 1);
});

test('while they think, three dots', () => {
  const b = make();
  b.box.setBusy(true);
  const busy = b.log.children.at(-1);
  assert.match(busy.className, /tb-busy/);
  assert.equal(busy.children.length, 3);
  b.box.setBusy(false);
  assert.ok(!/tb-busy/.test(b.log.children.at(-1)?.className || ''));
});
