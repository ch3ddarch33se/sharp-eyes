import './controlsList.css';
import { ACTIONS, keyLabel, isBindableCode, isBrowserKey } from '../game/bindings.js';

// The controls screen, like Minecraft's Key Binds: one row per action with its key on a
// wide button. Click the button, then press a key or mouse button to put it there.
// Esc cancels, Backspace or Delete clears. Used by the title screen and the pause menu.

const WAITING = '> press a key <';
const CLEAR_KEYS = new Set(['Backspace', 'Delete']);
// After a mouse button sets a key, its release and click land somewhere: swallow them.
const MOUSE_TAIL_MS = 400;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text ?? '');
  return node;
}

function button(className, text, onClick) {
  const btn = el('button', className, text);
  btn.type = 'button';
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

function swallow(e) {
  e.preventDefault();
  e.stopImmediatePropagation();
}

export function buildControlsList(bindings, { onBack } = {}) {
  const node = el('div', 'cl');
  const list = el('div', 'cl-list');
  const live = el('div', 'cl-live');
  live.setAttribute('aria-live', 'polite');
  const rows = [];
  let capturing = null; // the row waiting for a key
  let startedAt = 0;
  const held = new Set(); // keys pressed while waiting: their keyup is ours too
  let mouseTailUntil = 0;
  let disposed = false;

  let group = '';
  for (const action of ACTIONS) {
    if (action.group !== group) {
      group = action.group;
      list.append(el('div', 'cl-group', group));
    }
    const row = el('div', 'cl-row');
    const name = el('div', 'cl-name');
    const nameText = el('span', 'cl-label', action.label);
    const also = el('span', 'cl-also');
    name.append(nameText, also);
    const key = button('cl-key', '', () => start(entry));
    const reset = button('cl-reset', 'Reset', () => {
      cancelCapture();
      safely(() => bindings.reset(action.id));
    });
    reset.setAttribute('aria-label', `Reset ${action.label}`);
    row.append(name, key, reset);
    list.append(row);
    const entry = { action, row, also, key, reset };
    rows.push(entry);
  }

  // Esc is fixed: it always opens and closes the menu.
  const escRow = el('div', 'cl-row cl-fixed');
  const escName = el('div', 'cl-name');
  escName.append(el('span', 'cl-label', 'Menu / close'));
  const escKey = el('button', 'cl-key', keyLabel('Escape'));
  escKey.type = 'button';
  escKey.disabled = true;
  escKey.setAttribute('aria-label', 'Menu / close: Esc, cannot be changed');
  escRow.append(escName, escKey, el('span', 'cl-reset-gap'));
  list.append(escRow);

  const actions = el('div', 'cl-actions');
  const resetAll = button('ts-opt cl-reset-all', 'Reset all', () => {
    cancelCapture();
    safely(() => bindings.resetAll());
  });
  actions.append(resetAll);
  if (typeof onBack === 'function') {
    actions.append(
      button('ts-opt', 'Done', () => {
        cancelCapture();
        onBack();
      }),
    );
  }
  node.append(list, actions, live);

  function safely(fn, fallback) {
    try {
      return fn();
    } catch (err) {
      console.error('bindings call failed', err);
      return fallback;
    }
  }

  function sync() {
    for (const r of rows) {
      const id = r.action.id;
      const waiting = capturing === r;
      const code = safely(() => bindings.get(id), '');
      const clash = waiting ? [] : safely(() => bindings.conflicts(id), []);
      const text = waiting ? WAITING : keyLabel(code);
      r.key.textContent = text;
      r.key.classList.toggle('cl-waiting', waiting);
      r.key.classList.toggle('cl-unset', !waiting && !code);
      r.key.setAttribute('aria-pressed', waiting ? 'true' : 'false');
      r.key.setAttribute('aria-label', `${r.action.label}: ${waiting ? 'press a key' : text}`);
      r.row.classList.toggle('cl-conflict', clash.length > 0);
      r.also.textContent = clash.length ? `Also: ${clash.join(', ')}` : '';
      r.reset.disabled = safely(() => bindings.isDefault(id), true);
    }
    resetAll.disabled = safely(() => bindings.allDefault(), true);
  }

  function start(entry) {
    if (disposed) return;
    if (capturing === entry) return;
    capturing = entry;
    startedAt = performance.now();
    held.clear();
    live.textContent = `Press a key for ${entry.action.label}. Esc cancels, Backspace clears.`;
    sync();
    entry.key.focus({ preventScroll: true });
  }

  function finish(code) {
    const entry = capturing;
    capturing = null;
    if (!entry) return;
    if (code !== undefined) safely(() => bindings.set(entry.action.id, code));
    sync(); // also when nothing changed: the button must stop saying "press a key"
    const now = safely(() => bindings.get(entry.action.id), '');
    live.textContent = code === undefined ? 'Cancelled.' : `${entry.action.label}: ${keyLabel(now)}`;
    if (entry.key.isConnected) entry.key.focus({ preventScroll: true });
  }

  function cancelCapture() {
    if (!capturing) return false;
    finish(undefined);
    return true;
  }

  // Everything below runs in the capture phase on window, so while a key is awaited it
  // reaches nothing else: not the game, not the menu, not the browser's own shortcuts.
  function onKeyDown(e) {
    if (!capturing) return;
    if (!node.isConnected) return void cancelCapture();
    swallow(e);
    held.add(e.code);
    if (e.repeat) return; // a key still held from before (Enter that opened this, say)
    if (e.code === 'Escape') finish(undefined);
    else if (CLEAR_KEYS.has(e.code)) finish('');
    else if (isBrowserKey(e.code)) live.textContent = 'Ctrl and Alt belong to the browser (Ctrl+W would close the game). Pick another key.';
    else if (isBindableCode(e.code) && e.code !== '') finish(e.code);
    // Those, and unknown keys (some media keys report no code): keep waiting.
  }

  function onKeyUp(e) {
    if (!capturing && !held.has(e.code)) return;
    held.delete(e.code);
    swallow(e);
  }

  function onMouseDown(e) {
    if (!capturing) return;
    if (!node.isConnected) return void cancelCapture();
    swallow(e);
    if (e.timeStamp < startedAt) return; // the click that started this
    if (e.button >= 0 && e.button <= 4) {
      mouseTailUntil = performance.now() + MOUSE_TAIL_MS;
      finish(`Mouse${e.button}`);
    }
  }

  // Releases, clicks and the context menu while waiting, and just after a mouse button set it.
  function onMouseOther(e) {
    if (capturing || performance.now() < mouseTailUntil) swallow(e);
  }

  const listeners = [
    ['keydown', onKeyDown],
    ['keyup', onKeyUp],
    ['mousedown', onMouseDown],
    ['mouseup', onMouseOther],
    ['click', onMouseOther],
    ['auxclick', onMouseOther],
    ['contextmenu', onMouseOther],
  ];
  for (const [type, fn] of listeners) window.addEventListener(type, fn, true);

  const off = safely(() => bindings.onChange(sync), null);

  function dispose() {
    if (disposed) return;
    disposed = true;
    capturing = null;
    held.clear();
    for (const [type, fn] of listeners) window.removeEventListener(type, fn, true);
    if (typeof off === 'function') off();
  }

  sync();

  return {
    node,
    get capturing() {
      return capturing !== null;
    },
    cancelCapture,
    dispose,
  };
}
