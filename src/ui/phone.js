import './phone.css';
import { dial, nodeOf, step, effectsOf, endsHere, BOX_NUMBERS } from '../game/phones.js';
import { PHONE_UI } from '../data/phones.js';

// The receiver: a close-up of a telephone's keypad. Four digits and it rings; whoever answers
// speaks line by line, like a caption, and the player can answer with up to four buttons (or the
// number keys). Esc, or the hang-up button, always closes it. The words come from
// src/data/phones.js through src/game/phones.js; nothing here writes story text, and all of it
// goes in with textContent.
//
// createPhone(root, { sound, io, rng }) -> { open({ id, name, incoming, onClose }), close(), isOpen, update(dt) }
// onClose(info) runs once whenever it closes; info.handedTo is set when a character takes the call
// over (io.talk is called just after, with { place: 'phone', name }).

export const MS_PER_LETTER = 24; // a caption pace: slower than the talk box, so each line lands
const LINE_GAP = 420; // ms between one line and the next
const END_PAUSE = 1300; // ms after the last line before the line closes
const HAND_PAUSE = 800; // ms before a character takes the call
const DIAL_PAUSE = 450; // ms after the fourth digit before it connects
const ENGAGED_FOR = 3500;
const SHOWN = 6;
const TICK = 30;
const KEYS = [
  ['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
  ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', 'OPER'], ['#', ''],
];

const isEscape = (e) => e.key === 'Escape' || e.key === 'Esc' || e.code === 'Escape';
// The digit a key stands for, from the top row or the number pad, or ''.
export function digitOfKey(e) {
  if (!e) return '';
  if (/^[0-9]$/.test(e.key || '')) return e.key;
  const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code || '');
  return m ? m[1] : '';
}

// How many letters of a line show after `ms`.
export function lettersShown(ms, length) {
  if (!(ms > 0)) return 0;
  return Math.min(length, Math.floor(ms / MS_PER_LETTER) + 1);
}

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

function button(className, text) {
  const b = el('button', className, text);
  b.type = 'button';
  return b;
}

export function createPhone(root, {
  sound = null, io = {}, rng = Math.random,
  now = () => (globalThis.performance ? performance.now() : Date.now()),
  every = (fn, ms) => setInterval(fn, ms), stop = (t) => clearInterval(t),
} = {}) {
  const snd = () => sound || io.sound || {};

  // --- Built once ---
  const layer = el('div', 'ph-layer');
  const panel = el('div', 'ph');
  panel.setAttribute('role', 'dialog');
  const head = el('div', 'ph-head');
  const title = el('div', 'ph-title', PHONE_UI.title);
  const where = el('div', 'ph-where');
  const hangBtn = button('ph-hang', PHONE_UI.hangUp);
  head.append(title, where, hangBtn);

  const set = el('div', 'ph-set');
  const screen = el('div', 'ph-screen');
  const slotsRow = el('div', 'ph-digits');
  const slots = [0, 1, 2, 3].map(() => el('span', 'ph-slot', '–'));
  slotsRow.append(...slots);
  const status = el('div', 'ph-status');
  screen.append(slotsRow, status);
  const pad = el('div', 'ph-pad');
  const keyBtns = {};
  for (const [d, abc] of KEYS) {
    const b = button(`ph-key${/\d/.test(d) ? '' : ' ph-key-sym'}`);
    b.append(el('span', 'ph-n', d), el('span', 'ph-l', abc));
    b.addEventListener('click', () => press(d));
    keyBtns[d] = b;
    pad.append(b);
  }
  set.append(screen, pad);

  const talk = el('div', 'ph-talk');
  const who = el('div', 'ph-who');
  const log = el('div', 'ph-lines');
  const opts = el('div', 'ph-opts');
  const againBtn = button('ph-again ph-off', PHONE_UI.again);
  talk.append(who, log, opts, againBtn);

  const main = el('div', 'ph-main');
  main.append(set, talk);
  const hint = el('div', 'ph-hint', PHONE_UI.hint);
  panel.append(head, main, hint);
  layer.append(panel);

  // --- State ---
  let open = false;
  let boxId = '';
  let boxName = '';
  let onClose = null;
  let mode = 'dial'; // 'dial' | 'ringing' | 'talk' | 'engaged' | 'over'
  let digits = '';
  let call = null;
  let nodeId = null;
  let queue = []; // lines still to come from the current node
  let lines = []; // { text, mine, sfx }
  let typing = null; // { entry, started, shown, rest }
  let nextAt = 0; // when the next line may start, or the node's end comes
  let until = 0; // when the ringing (or engaged) stops
  let dialAt = 0; // when four digits connect
  let handTo = '';
  let lastWrong = -1;
  let timer = null;
  const later = []; // [{ at, fn }] small things a moment later (a far ring)

  // --- Drawing ---
  function showDigits() {
    slots.forEach((s, i) => {
      s.textContent = digits[i] || '–';
      s.classList.toggle('on', i < digits.length);
    });
  }

  function setMode(m) {
    mode = m;
    status.textContent = PHONE_UI.status[m] || '';
    panel.className = `ph ph-${m}`;
    againBtn.classList.toggle('ph-off', m !== 'over');
  }

  function render() {
    lines = lines.slice(-SHOWN);
    if (typing && !lines.includes(typing.entry)) typing = null;
    const nodes = lines.map((entry) => {
      const line = el('div', `ph-line${entry.mine ? ' ph-mine' : ''}${entry.sfx ? ' ph-sfx' : ''}`);
      if (entry.mine) line.append(el('span', 'ph-tag', PHONE_UI.you));
      if (typing && typing.entry === entry) {
        const at = lettersShown(now() - typing.started, entry.text.length);
        typing.shown = document.createTextNode(entry.text.slice(0, at));
        typing.rest = el('span', 'ph-ghost', entry.text.slice(at));
        line.append(typing.shown, typing.rest);
      } else line.append(document.createTextNode(entry.text));
      return line;
    });
    log.replaceChildren(...nodes);
    log.scrollTop = log.scrollHeight || 0;
  }

  function showOptions(list) {
    const btns = (list || []).slice(0, 4).map((o, i) => {
      const b = button('ph-opt');
      b.append(el('span', 'ph-opt-n', String(i + 1)), el('span', 'ph-opt-t', o.say));
      b.addEventListener('click', () => choose(i));
      return b;
    });
    opts.replaceChildren(...btns);
  }

  function addLine(text, { mine = false, instant = false } = {}) {
    finishTyping();
    const entry = { text: String(text), mine, sfx: !mine && /^\(.*\)$/.test(String(text)) };
    lines.push(entry);
    if (!mine && !instant) typing = { entry, started: now(), shown: null, rest: null };
    render();
  }

  function finishTyping() {
    if (!typing) return;
    const { shown, rest, entry } = typing;
    typing = null;
    if (shown) {
      shown.textContent = entry.text;
      rest.textContent = '';
    }
    nextAt = now() + LINE_GAP;
  }

  // --- The call ---
  function context() {
    return {
      minutes: io.minutes?.() ?? 0,
      day: io.day?.() ?? 1,
      flag: (k) => io.flag?.(k),
      status: io.status?.() || {},
      box: boxId,
      rng,
      lastWrong,
    };
  }

  function dialTone() {
    digits = '';
    call = null;
    nodeId = null;
    queue = [];
    showDigits();
    showOptions([]);
    who.textContent = '';
    setMode('dial');
    snd().phoneTone?.('dial');
  }

  function place() {
    const c = dial(digits, context());
    if (!c) return;
    call = c;
    if (typeof c.wrong === 'number') lastWrong = c.wrong;
    if (c.known) io.number?.(c.digits);
    if (c.box) io.ringBox?.(c.box);
    if (c.kind === 'engaged') {
      setMode('engaged');
      snd().phoneTone?.('busy');
      addLine(PHONE_UI.engaged, { instant: true });
      until = now() + ENGAGED_FOR;
      return;
    }
    setMode('ringing');
    snd().phoneTone?.('ring');
    if (c.box) addLine(PHONE_UI.farBox, { instant: true });
    until = now() + Math.max(0, c.ring) * 1000;
  }

  function connect() {
    snd().phoneTone?.('none');
    snd().click?.();
    setMode('talk');
    who.textContent = call.who || '';
    // Now the player knows whose number it is.
    if (call.known && call.who && !call.box) io.number?.(call.digits, call.who.charAt(0) + call.who.slice(1).toLowerCase());
    enter(call.start);
  }

  function enter(id) {
    const node = nodeOf(call, id);
    if (!node) return over();
    nodeId = id;
    showOptions([]);
    for (const fx of effectsOf(node)) {
      if (fx.clue) io.clue?.(fx.clue);
      if (fx.suspect) io.suspect?.(fx.suspect, 'phone');
      if (fx.flag) io.flag?.(fx.flag[0], fx.flag[1]);
      if (fx.sound === 'farRing') {
        // Somewhere down the street, a telephone rings.
        for (const t of [600, 3600, 6600]) later.push({ at: now() + t, fn: () => snd().streetRing?.(0.12) });
      }
    }
    queue = (node.say || []).slice();
    nextAt = now() + 250;
  }

  function choose(i) {
    if (mode !== 'talk' || !call || queue.length || typing) return;
    const node = nodeOf(call, nodeId);
    const opt = node?.options?.[i];
    if (!opt) return;
    snd().keyTone?.(String(i + 1));
    addLine(opt.say, { mine: true });
    const to = step(call, nodeId, i);
    if (!to) return over();
    enter(to);
  }

  function over(text = PHONE_UI.over) {
    if (mode === 'over') return;
    snd().phoneTone?.('none');
    showOptions([]);
    queue = [];
    if (text) addLine(text, { instant: true });
    setMode('over');
  }

  function press(d) {
    if (!open) return;
    if (typing) finishTyping();
    if (mode === 'over' && /\d/.test(d)) dialTone();
    if (mode === 'talk') {
      const n = Number(d);
      if (n >= 1 && n <= 4) choose(n - 1);
      return;
    }
    snd().keyTone?.(d);
    if (mode !== 'dial' || !/\d/.test(d) || digits.length >= 4) return;
    if (!digits) snd().phoneTone?.('none');
    digits += d;
    showDigits();
    if (digits.length === 4) dialAt = now() + DIAL_PAUSE;
  }

  function clearDigits() {
    if (!open) return;
    if (mode === 'dial' && digits.length < 4) dialTone();
    else if (mode === 'over') dialTone();
  }

  // One step of time: typing, ringing, lines coming one after another.
  function tick() {
    if (!open) return;
    const t = now();
    for (let i = later.length - 1; i >= 0; i--) {
      if (later[i].at <= t) {
        const { fn } = later[i];
        later.splice(i, 1);
        fn();
      }
    }
    if (mode === 'dial' && digits.length === 4 && dialAt && t >= dialAt) {
      dialAt = 0;
      place();
      return;
    }
    if (mode === 'ringing' && t >= until) {
      if (call.kind === 'answer') connect();
      else over(PHONE_UI.noAnswer);
      return;
    }
    if (mode === 'engaged' && t >= until) return over('');
    if (mode !== 'talk') return;
    if (typing) {
      const { entry } = typing;
      const at = lettersShown(t - typing.started, entry.text.length);
      if (typing.shown) {
        typing.shown.textContent = entry.text.slice(0, at);
        typing.rest.textContent = entry.text.slice(at);
      }
      if (at >= entry.text.length) {
        typing = null;
        nextAt = t + LINE_GAP;
      }
      return;
    }
    if (t < nextAt) return;
    if (queue.length) {
      addLine(queue.shift());
      return;
    }
    const node = nodeOf(call, nodeId);
    if (!endsHere(node)) {
      if (!opts.children.length) showOptions(node.options);
      return;
    }
    if (node?.talk) {
      if (!handTo) {
        handTo = node.talk;
        nextAt = t + HAND_PAUSE;
        return;
      }
      return handOver(handTo);
    }
    if (t >= nextAt + END_PAUSE - LINE_GAP) over();
  }

  function handOver(character) {
    const name = call?.who || '';
    close({ handedTo: character });
    io.talk?.(character, { place: 'phone', name });
  }

  // Keys while it is open: ours are handled, and none reach the game.
  function onKey(e) {
    if (!open || e.ctrlKey || e.metaKey) return;
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
    e.stopPropagation?.();
    if (e.repeat) return;
    if (isEscape(e)) return close();
    const d = digitOfKey(e);
    if (d) return press(d);
    if (e.key === '*' || e.key === '#') return press(e.key);
    if (e.key === 'Backspace' || e.key === 'Delete') return clearDigits();
    if (typing) return finishTyping();
    if ((e.key === 'Enter' || e.key === ' ') && mode === 'over') dialTone();
  }

  hangBtn.addEventListener('click', () => close());
  againBtn.addEventListener('click', () => open && dialTone());
  log.addEventListener('click', () => finishTyping());

  function close(info = {}) {
    if (!open) return;
    open = false;
    if (timer !== null) stop(timer);
    timer = null;
    later.length = 0;
    typing = null;
    snd().phoneTone?.('none');
    snd().hangUp?.();
    if (typeof window !== 'undefined') window.removeEventListener?.('keydown', onKey, true);
    layer.remove();
    const done = onClose;
    onClose = null;
    if (typeof done === 'function') {
      try {
        done({ handedTo: info.handedTo || '' });
      } catch (err) {
        console.error('phone onClose', err);
      }
    }
  }

  return {
    open({ id = '', name = '', incoming = null, onClose: cb = null } = {}) {
      try {
        if (open) close();
        boxId = id;
        boxName = name;
        onClose = typeof cb === 'function' ? cb : null;
        const own = BOX_NUMBERS[id] || '';
        where.textContent = [own, boxName].filter(Boolean).join(' · ').toUpperCase();
        lines = [];
        typing = null;
        handTo = '';
        later.length = 0;
        render();
        open = true;
        if (root && typeof root.append === 'function') root.append(layer);
        if (typeof window !== 'undefined') window.addEventListener?.('keydown', onKey, true);
        timer = every(tick, TICK);
        if (incoming && incoming.nodes) {
          // Somebody is already on the line.
          digits = '';
          showDigits();
          call = incoming;
          snd().phoneTone?.('none');
          setMode('talk');
          who.textContent = call.who || '';
          if (incoming.talk) return handOver(incoming.talk);
          enter(call.start);
        } else {
          dialTone();
        }
      } catch (err) {
        console.error('phone.open', err);
        close();
      }
    },
    close: () => close(),
    get isOpen() {
      return open;
    },
    get mode() {
      return mode;
    },
    update() {
      tick();
    },
    // For the tests and the lead: press a key as if clicked.
    press,
  };
}
