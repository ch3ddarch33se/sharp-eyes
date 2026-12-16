import './chooser.css';

// A short list to choose from: a shop counter, a job board, a bus. Printed like a price
// board. Keys while open: 1-9 pick, arrows move, Enter or Space picks the one marked; the
// mouse picks by clicking. Esc is the caller's, who calls close(). onPick(id) is called
// exactly once: with the id, or with null when it was closed without a pick.
// An option with `off` cannot be picked; the reason is shown where its note would be.
// `detail` (optional): a line of small print under the label.

const CLICK_GRACE_MS = 200;
const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'];
const LONG_NOTE = 22; // characters
const PAD = ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad7', 'Numpad8', 'Numpad9'];

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}

const str = (v) => (v == null ? '' : String(v));

export function createChooser(root) {
  let layer = null;
  let rows = [];
  let options = [];
  let mark = -1;
  let current = null;
  let openedAt = 0;

  const usable = (i) => i >= 0 && i < options.length && !options[i].off;

  function show() {
    rows.forEach((r, i) => r.classList.toggle('ch-mark', i === mark));
    const r = rows[mark];
    if (r && typeof r.scrollIntoView === 'function') {
      try {
        r.scrollIntoView({ block: 'nearest' });
      } catch {
        // fine without
      }
    }
  }

  // The next usable option from i in the direction step, going round.
  function step(from, dir) {
    for (let k = 1; k <= options.length; k++) {
      const i = (((from + dir * k) % options.length) + options.length) % options.length;
      if (usable(i)) return i;
    }
    return -1;
  }

  function unmount() {
    const was = current;
    if (layer) {
      layer.remove();
      if (typeof window !== 'undefined') window.removeEventListener('keydown', onKey, true);
    }
    layer = null;
    rows = [];
    options = [];
    mark = -1;
    current = null;
    return was;
  }

  function finish(was, id) {
    if (!was || typeof was.onPick !== 'function') return;
    try {
      was.onPick(id);
    } catch (err) {
      console.error('chooser', err);
    }
  }

  function pick(i) {
    if (!current) return;
    if (!usable(i)) {
      // Nothing happens, but the row says so.
      const r = rows[i];
      if (r) {
        r.classList.remove('ch-no');
        void r.offsetWidth;
        r.classList.add('ch-no');
      }
      return;
    }
    const id = options[i].id;
    finish(unmount(), id);
  }

  function onKey(e) {
    if (!current || e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    let i = DIGITS.indexOf(code);
    if (i < 0) i = PAD.indexOf(code);
    let handled = true;
    if (i >= 0) {
      if (i < options.length) pick(i);
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      mark = step(mark, 1);
      show();
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      mark = step(mark < 0 ? 0 : mark, -1);
      show();
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      if (!e.repeat) pick(mark);
    } else handled = false;
    if (!handled) return;
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
  }

  function onLayerClick(e) {
    if (now() - openedAt < CLICK_GRACE_MS) return;
    if (e && e.target === layer) close();
  }

  function close() {
    finish(unmount(), null);
  }

  function open(o = {}) {
    // Whatever was open before gets its null first.
    close();
    if (layer) close();
    current = o;
    options = (Array.isArray(o.options) ? o.options : [])
      .filter((x) => x && x.id != null)
      .slice(0, 9)
      .map((x) => ({ id: x.id, label: str(x.label), note: str(x.note), off: str(x.off), detail: str(x.detail) }));
    openedAt = now();

    layer = el('div', 'ch-layer');
    const board = el('div', 'ch-board');
    if (o.title) board.append(el('h2', 'ch-title', o.title));
    const lines = [].concat(o.lines || []).filter((l) => l != null);
    if (lines.length) {
      const top = el('div', 'ch-lines');
      for (const l of lines) top.append(str(l) === '' ? el('div', 'ch-gap') : el('p', 'ch-line', l));
      board.append(top);
    }
    const list = el('ol', 'ch-list');
    rows = options.map((x, i) => {
      const right = x.off || x.note;
      // A long note goes on its own line under the label instead of squeezing it.
      const long = right.length > LONG_NOTE;
      const row = el('li', `ch-row${x.off ? ' ch-off' : ''}${long ? ' ch-long' : ''}`);
      row.append(el('span', 'ch-key', String(i + 1)));
      const main = el('span', 'ch-main');
      const top = el('span', 'ch-top');
      top.append(el('span', 'ch-label', x.label));
      if (!long && right) {
        top.append(el('span', 'ch-dots'));
        top.append(el('span', x.off ? 'ch-note ch-why' : 'ch-note', right));
      }
      main.append(top);
      if (x.detail) main.append(el('span', 'ch-detail', x.detail));
      if (long) main.append(el('span', x.off ? 'ch-note ch-why' : 'ch-note', right));
      row.append(main);
      row.addEventListener('click', (ev) => {
        ev.stopPropagation?.();
        if (now() - openedAt < CLICK_GRACE_MS) return;
        pick(i);
      });
      row.addEventListener('mouseenter', () => {
        if (!usable(i)) return;
        mark = i;
        show();
      });
      list.append(row);
      return row;
    });
    board.append(list);
    layer.append(board);
    layer.append(el('div', 'ch-keys', o.keys || 'Esc'));
    layer.addEventListener('click', onLayerClick);
    mark = step(-1, 1);
    show();
    if (root && root.append) root.append(layer);
    if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true);
  }

  return {
    open,
    close,
    // Picks the marked option, for a use key the caller handles itself.
    pick: () => pick(mark),
    get isOpen() {
      return current !== null;
    },
  };
}
