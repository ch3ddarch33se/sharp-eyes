import './inventory.css';
import { ITEM_ART } from './itemArt.js';

// The inventory: a square for each thing carried, and underneath it what it is and the one thing
// that can be done with it. Opened with the use key when there is nothing in front of you to use.
// Arrows (or the mouse) choose, Space does it, 1-9 jump to a square. Enter, Esc and the use key are
// the caller's, who calls use() and close().
//
// open({ text, items, credits, keys, onUse, onClose }):
//   items()    -> [{ id, name, note, n, on, action }], asked again after every use
//   onUse(id)  does it; -> text to show under the squares, or ''

const SLOTS = 24;
const COLS = 8;
const DIGITS = /^(?:Digit|Numpad)([1-9])$/;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}

export function createInventory(root) {
  let layer = null;
  let grid = null;
  let detail = null;
  let purse = null;
  let current = null;
  let list = [];
  let mark = 0;
  let said = '';

  function draw() {
    list = current.items();
    mark = Math.max(0, Math.min(list.length - 1, mark));
    purse.textContent = current.credits();
    grid.replaceChildren(
      ...Array.from({ length: Math.max(SLOTS, Math.ceil(list.length / COLS) * COLS) }, (_, i) => {
        const it = list[i];
        const slot = el('button', `in-slot${i === mark && it ? ' in-mark' : ''}${it && it.on ? ' in-on' : ''}`);
        slot.type = 'button';
        slot.tabIndex = -1;
        if (!it) {
          slot.disabled = true;
          return slot;
        }
        slot.title = it.name;
        slot.setAttribute('aria-label', it.name);
        const art = el('span', 'in-art');
        art.innerHTML = ITEM_ART[it.id] || ITEM_ART.parcel; // our own drawings, never anybody's words
        slot.append(art);
        if (it.n > 1) slot.append(el('span', 'in-count', it.n));
        if (it.on) slot.append(el('span', 'in-worn', current.text.worn));
        slot.addEventListener('click', () => {
          if (i === mark) return act();
          said = '';
          mark = i;
          return draw();
        });
        return slot;
      }),
    );
    const it = list[mark];
    detail.replaceChildren();
    detail.append(el('h3', 'in-name', it ? it.name : current.text.empty));
    detail.append(el('p', 'in-note', it ? it.note : current.text.emptyNote));
    if (it && it.action) {
      const b = el('button', 'in-use', it.action);
      b.type = 'button';
      b.tabIndex = -1;
      b.addEventListener('click', act);
      detail.append(b);
    } else if (it) detail.append(el('p', 'in-none', current.text.carry));
    const line = el('p', 'in-said', said);
    line.setAttribute('aria-live', 'polite');
    detail.append(line);
  }

  function act() {
    const it = list[mark];
    if (!current || !it || !it.action) return;
    const was = current;
    said = current.onUse(it.id) || '';
    if (current === was) draw(); // unless using it ended something
  }

  function onKey(e) {
    if (!current || e.ctrlKey || e.metaKey || e.altKey) return;
    const { code } = e;
    const digit = DIGITS.exec(code);
    const step = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1, ArrowDown: COLS, KeyS: COLS, ArrowUp: -COLS, KeyW: -COLS }[code];
    if (digit) {
      if (Number(digit[1]) <= list.length) mark = Number(digit[1]) - 1;
    } else if (step) {
      const to = mark + step;
      if (to >= 0 && to < list.length) mark = to;
    } else if (code === 'NumpadEnter' || code === 'Space') {
      if (!e.repeat) act();
      e.preventDefault?.();
      e.stopImmediatePropagation?.();
      return;
    } else return;
    said = '';
    draw();
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
  }

  function close() {
    if (!current) return;
    const was = current;
    current = null;
    layer.remove();
    layer = null;
    if (typeof window !== 'undefined') window.removeEventListener('keydown', onKey, true);
    was.onClose?.();
  }

  return {
    open(o) {
      close();
      current = o;
      mark = 0;
      said = '';
      layer = el('div', 'in-layer');
      const box = el('div', 'in-box');
      const top = el('div', 'in-top');
      purse = el('span', 'in-purse');
      top.append(el('h2', 'in-title', o.text.title), purse);
      grid = el('div', 'in-grid');
      detail = el('div', 'in-detail');
      box.append(top, grid, detail);
      layer.append(box, el('div', 'in-keys', o.keys));
      layer.addEventListener('click', (e) => {
        if (e.target === layer) close();
      });
      draw();
      root?.append?.(layer);
      if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true);
    },
    close,
    use: act,
    get isOpen() {
      return current !== null;
    },
  };
}
