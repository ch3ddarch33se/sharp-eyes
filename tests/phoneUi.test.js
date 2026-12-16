import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The receiver imports its stylesheet, which Node cannot load: an empty module stands in for it.
register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function load(url, context, next) {
      if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
      return next(url, context);
    }`),
);

// Just enough of a page: elements with text, children, classes and listeners.
class Node {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = {};
    this.className = '';
    this.attrs = {};
    this._text = '';
    const cls = () => new Set(this.className.split(' ').filter(Boolean));
    this.classList = {
      toggle: (c, on) => {
        const s = cls();
        if (on === undefined ? !s.has(c) : on) s.add(c);
        else s.delete(c);
        this.className = [...s].join(' ');
      },
      contains: (c) => cls().has(c),
    };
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
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  fire(type) {
    for (const fn of this.listeners[type] || []) fn({ type, target: this });
  }
}
const winListeners = new Set();
globalThis.document = { createElement: (t) => new Node(t), createTextNode: (t) => Object.assign(new Node('#text'), { _text: String(t) }) };
globalThis.window = { addEventListener: (t, fn) => winListeners.add(fn), removeEventListener: (t, fn) => winListeners.delete(fn) };

const { createPhone, digitOfKey } = await import('../src/ui/phone.js');

// A key pressed anywhere: what the game would see afterwards.
function key(k, code = '') {
  const e = { key: k, code, stopped: false, prevented: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; }, stopPropagation() {} };
  for (const fn of [...winListeners]) fn(e);
  return e;
}

function make({ minutes = 12 * 60, day = 2, flags = {}, rng = () => 0.5 } = {}) {
  const clock = { t: 1000 };
  let tick = null;
  const log = [];
  const sound = new Proxy({}, { get: (t, name) => (...a) => log.push(['sound', name, ...a]) });
  const io = {
    minutes: () => minutes,
    day: () => day,
    flag: (k, v) => (v === undefined ? flags[k] : (log.push(['flag', k, v]), (flags[k] = v))),
    clue: (id) => log.push(['clue', id]),
    number: (d) => log.push(['number', d]),
    suspect: (n) => log.push(['suspect', n]),
    talk: (who, o) => log.push(['talk', who, o]),
    ringBox: (id) => log.push(['ringBox', id]),
  };
  const root = new Node('div');
  const phone = createPhone(root, { sound, io, rng, now: () => clock.t, every: (fn) => (tick = fn), stop: () => (tick = null) });
  const find = (cls, n = root) => (n.className && n.className.split(' ').includes(cls) ? n : n.children.map((c) => find(cls, c)).find(Boolean));
  const findAll = (cls, n = root, out = []) => {
    if (n.className && n.className.split(' ').includes(cls)) out.push(n);
    n.children.forEach((c) => findAll(cls, c, out));
    return out;
  };
  // Let `secs` of time pass, a tick every 30 ms.
  const pass = (secs) => {
    for (let i = 0; i < secs * 33 && tick; i++) {
      clock.t += 30;
      tick();
    }
  };
  const shown = (n) => (n.className === 'ph-ghost' ? '' : n._text + n.children.map(shown).join(''));
  return { phone, root, log, io, find, findAll, pass, clock, shown, get ticking() { return !!tick; } };
}

const has = (log, ...want) => log.some((e) => want.every((w, i) => e[i] === w));

test('the number keys and the number pad both dial', () => {
  assert.equal(digitOfKey({ key: '7' }), '7');
  assert.equal(digitOfKey({ key: 'End', code: 'Numpad1' }), '1');
  assert.equal(digitOfKey({ key: 'a', code: 'KeyA' }), '');
});

test('lifting it: a dial tone, four digits, it rings, somebody answers line by line, then choices', () => {
  const p = make();
  let closed = 0;
  p.phone.open({ id: 'market', name: 'the market', onClose: () => closed++ });
  assert.ok(p.phone.isOpen);
  assert.ok(p.find('ph-layer'), 'on the page');
  assert.ok(p.find('ph-where').textContent.includes('7502'));
  assert.ok(has(p.log, 'sound', 'phoneTone', 'dial'));
  for (const d of '0417') key(d);
  assert.equal(p.findAll('ph-slot').map((s) => s.textContent).join(''), '0417');
  assert.ok(has(p.log, 'sound', 'keyTone', '4'));
  p.pass(0.6);
  assert.equal(p.phone.mode, 'ringing');
  assert.ok(has(p.log, 'number', '0417'));
  assert.ok(has(p.log, 'sound', 'phoneTone', 'ring'));
  p.pass(4.2);
  assert.equal(p.phone.mode, 'talk');
  assert.ok(has(p.log, 'clue', 'colour.call'));
  p.pass(0.3);
  const lines = p.find('ph-lines');
  // Letter by letter: part of the first line shows, the rest is held back.
  p.pass(0.1);
  const part = p.shown(lines);
  assert.ok(part.length > 0 && part.length < 'Comments on the new surface colour.'.length, part);
  assert.equal(p.findAll('ph-opt').length, 0, 'no choices before the words are out');
  p.pass(15);
  assert.ok(p.shown(lines).includes('You are caller number one.'));
  assert.equal(p.findAll('ph-opt').length, 3);
  key('1');
  assert.ok(p.shown(lines).includes('The tiles look redder.'));
  p.pass(20);
  assert.ok(has(p.log, 'flag', 'said0417', 'redder'));
  assert.equal(p.phone.mode, 'over');
  assert.ok(!p.find('ph-again').className.includes('ph-off'), 'dial again is on offer');
  // Esc hangs up, always.
  const e = key('Escape', 'Escape');
  assert.ok(e.stopped, 'the game never sees it (no menu opens)');
  assert.equal(p.phone.isOpen, false);
  assert.equal(closed, 1);
  assert.equal(p.root.children.length, 0);
  assert.equal(p.ticking, false, 'no timer left running');
  assert.ok(has(p.log, 'sound', 'hangUp'));
  p.phone.close();
  assert.equal(closed, 1, 'onClose runs once');
});

test('mouse: the keypad buttons and the choice buttons work', () => {
  const p = make({ minutes: 23 * 60 });
  p.phone.open({ id: 'gate', name: 'the East Gate' });
  const keys = p.findAll('ph-key');
  assert.equal(keys.length, 12);
  for (const d of '4001') keys.find((k) => k.children[0].textContent === d).fire('click');
  p.pass(14);
  assert.equal(p.phone.mode, 'talk');
  p.pass(20);
  assert.ok(has(p.log, 'clue', 'bronze.call'));
  const pick = (t) => p.findAll('ph-opt').find((b) => b.textContent.includes(t)).fire('click');
  pick('At the door');
  p.pass(20);
  pick('What should I do?');
  p.pass(20);
  assert.ok(has(p.log, 'clue', 'one.alone'));
  assert.equal(p.phone.mode, 'over');
  p.find('ph-hang').fire('click');
  assert.equal(p.phone.isOpen, false);
});

test('Backspace clears, the own box is engaged, other boxes ring down the street', () => {
  const p = make();
  p.phone.open({ id: 'market', name: 'the market' });
  key('7');
  key('5');
  key('Backspace');
  assert.equal(p.findAll('ph-slot').map((s) => s.textContent).join(''), '––––');
  for (const d of '7502') key(d);
  p.pass(1);
  assert.equal(p.phone.mode, 'engaged');
  assert.ok(has(p.log, 'sound', 'phoneTone', 'busy'));
  p.pass(5);
  assert.equal(p.phone.mode, 'over');
  key('7'); // a digit after the line is closed starts again
  assert.equal(p.phone.mode, 'dial');
  for (const d of '503') key(d);
  p.pass(1);
  assert.ok(has(p.log, 'ringBox', 'oldQuarter'));
  p.pass(20);
  assert.equal(p.phone.mode, 'over');
  p.phone.close();
});

test('a character takes the call over: the phone closes first', () => {
  const p = make();
  const order = [];
  p.io.talk = (who, o) => order.push(['talk', who, o, p.phone.isOpen]);
  p.phone.open({ id: 'market', name: 'the market', onClose: (info) => order.push(['closed', info.handedTo]) });
  for (const d of '4060') key(d);
  p.pass(20);
  assert.deepEqual(order, [['closed', 'wife'], ['talk', 'wife', { place: 'phone', name: 'AN OLD WOMAN' }, false]]);
  // A ringing box picked up, and the stranger is on the line.
  const q = make();
  const seen = [];
  q.io.talk = (who, o) => seen.push([who, o.place, q.phone.isOpen]);
  q.phone.open({ id: 'gate', name: 'the East Gate', incoming: { kind: 'answer', who: '', nodes: { start: { say: [], talk: 'stranger' } }, start: 'start', talk: 'stranger' } });
  assert.deepEqual(seen, [['stranger', 'phone', false]]);
});

test('reporting yourself costs; while open the game gets no keys; never stuck', () => {
  const p = make();
  p.phone.open({ id: 'newRows', name: 'New Rows' });
  for (const d of '2020') key(d);
  p.pass(16);
  assert.equal(p.findAll('ph-opt').length, 4);
  key('4');
  p.pass(16);
  assert.ok(has(p.log, 'suspect', 40));
  const w = key('w', 'KeyW');
  assert.ok(w.stopped && w.prevented);
  // Mash keys and let time pass: whatever happens, Esc closes it.
  let s = 3;
  const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const KEYS = ['1', '2', '3', '4', '0', '9', 'Backspace', 'Enter', ' ', 'x', '#'];
  for (let i = 0; i < 3000; i++) {
    key(KEYS[Math.floor(rng() * KEYS.length)]);
    if (i % 7 === 0) p.pass(rng() * 3);
  }
  assert.ok(p.phone.isOpen);
  key('Escape', 'Escape');
  assert.equal(p.phone.isOpen, false);
  assert.equal(winListeners.size, 0, 'no key listener left behind');
});
