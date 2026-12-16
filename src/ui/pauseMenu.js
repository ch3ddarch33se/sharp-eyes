import './titleScreen.css';
import './pauseMenu.css';
import { buildSettingsControls } from './titleScreen.js';
import { buildControlsList } from './controlsList.js';

// The game menu while a day is stopped: back to the game, controls, settings, what the
// player has noticed, and the way out. It hides the game completely (no peeking at the
// hallway while it is stopped). The caller handles Esc and calls back(); every other key
// pressed in here stays in here.

const VIEWS = ['main', 'controls', 'settings', 'noticed'];
// A click this soon after opening was meant for the game, not for a menu button.
const CLICK_GUARD_MS = 150;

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

function call(fn, what) {
  if (typeof fn !== 'function') return undefined;
  try {
    return fn();
  } catch (err) {
    console.error(`${what} failed`, err);
    return undefined;
  }
}

export function createPauseMenu(root, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const { settings, bindings, title, rules, onResume, onTitle, getNoticed } = opts;
  let node = null;
  let content = null;
  let view = 'main';
  let openedAt = 0;
  let controlsList = null;
  let returnFocus = null;
  const pressedHere = new Set(); // keys that went down while the menu was open

  function leave(fn, what) {
    hide();
    call(fn, what);
  }

  function buildMain() {
    const box = el('div', 'ts-main');
    if (title) box.append(el('div', 'ts-heading', title));
    box.append(el('h1', 'ts-title', 'MENU'));
    const list = Array.isArray(rules) ? rules : [];
    if (list.length) {
      const ol = el('ol', 'ts-rules pm-rules');
      for (const rule of list) ol.append(el('li', '', rule));
      box.append(ol);
    }
    const actions = el('div', 'pm-actions');
    const resume = button('ts-btn ts-primary', 'BACK TO GAME', () => leave(onResume, 'onResume'));
    actions.append(resume);
    if (bindings) {
      const keys = button('ts-btn', 'CONTROLS', () => go('controls', keys));
      actions.append(keys);
    }
    const set = button('ts-btn', 'SETTINGS', () => go('settings', set));
    const noticed = button('ts-btn', 'WHAT YOU NOTICED', () => go('noticed', noticed));
    const out = button('ts-btn', 'TITLE SCREEN', () => askLeave(actions, out));
    actions.append(set, noticed, out);
    box.append(actions);
    return { box, focus: resume };
  }

  // One small question before throwing the walk away; the buttons come back on "Stay".
  function askLeave(actions, opener) {
    const before = [...actions.children];
    const ask = el('div', 'pm-ask');
    ask.append(el('p', 'pm-ask-text', 'Go back to the title screen? This game will end.'));
    const stay = button('ts-btn', 'STAY', () => {
      actions.replaceChildren(...before);
      opener.focus({ preventScroll: true });
    });
    const yes = button('ts-btn ts-primary', 'LEAVE', () => leave(onTitle, 'onTitle'));
    const row = el('div', 'pm-ask-row');
    row.append(stay, yes);
    ask.append(row);
    actions.replaceChildren(ask);
    stay.focus({ preventScroll: true });
  }

  function buildSub(heading, body, scroll) {
    const box = el('div', 'ts-sub');
    box.append(el('div', 'ts-heading', heading));
    const inner = el('div', scroll ? 'ts-sub-body ts-scroll' : 'ts-sub-body');
    inner.append(body);
    box.append(inner);
    const back = button('ts-btn', 'BACK', () => go('main'));
    const actions = el('div', 'ts-actions');
    actions.append(back);
    box.append(actions);
    return { box, focus: back };
  }

  function buildNoticed() {
    const wrap = el('div', 'pm-noticed');
    const data = call(getNoticed, 'getNoticed');
    const found = data && Array.isArray(data.found) ? data.found.filter((f) => f && typeof f === 'object') : [];
    const total = data && Number.isFinite(data.total) ? Math.max(data.total, found.length) : found.length;
    if (total > 0) wrap.append(el('div', 'pm-count', `${found.length} of ${total}`));
    if (!found.length) {
      wrap.append(el('p', 'pm-empty', 'Nothing yet. Look around.'));
      return wrap;
    }
    const list = el('ul', 'pm-found');
    for (const item of found) {
      const li = el('li', 'pm-item');
      if (item.title) li.append(el('div', 'pm-item-title', item.title));
      if (item.text) li.append(el('div', 'pm-item-text', item.text));
      list.append(li);
    }
    wrap.append(list);
    return wrap;
  }

  function dropControlsList() {
    if (controlsList) controlsList.dispose();
    controlsList = null;
  }

  function go(next, opener) {
    if (!node) return;
    dropControlsList();
    const target = VIEWS.includes(next) && (next !== 'controls' || bindings) ? next : 'main';
    let built;
    if (target === 'controls') {
      controlsList = buildControlsList(bindings);
      built = buildSub('CONTROLS', controlsList.node, false);
    } else if (target === 'settings') {
      built = buildSub('SETTINGS', buildSettingsControls(settings), false);
    } else if (target === 'noticed') {
      built = buildSub('WHAT YOU NOTICED', buildNoticed(), true);
    } else {
      built = buildMain();
    }
    const from = view;
    view = target;
    if (opener) returnFocus = opener.textContent;
    content.replaceChildren(built.box);
    let focus = built.focus;
    if (view === 'main' && from !== 'main' && returnFocus) {
      const match = [...built.box.querySelectorAll('button')].find((b) => b.textContent === returnFocus);
      if (match) focus = match;
    }
    focus.focus({ preventScroll: true });
  }

  // Keys pressed in here never reach the game. Esc is left alone: the caller turns it into
  // back(). A key still held from the game (a repeat, or a release with no press seen
  // here) must not press a menu button.
  function onKeyDown(e) {
    if (e.code === 'Escape') return;
    e.stopPropagation();
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    pressedHere.add(e.code);
  }

  function onKeyUp(e) {
    if (e.code === 'Escape') return;
    e.stopPropagation();
    if (!pressedHere.has(e.code)) e.preventDefault();
    pressedHere.delete(e.code);
  }

  function onClickGuard(e) {
    if (performance.now() - openedAt < CLICK_GUARD_MS) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  // Focus stays inside: Tab out of the menu, or a click on nothing, comes back to it.
  function onFocusIn(e) {
    if (!node || node.contains(e.target)) return;
    const first = node.querySelector('button:not(:disabled)');
    if (first) first.focus({ preventScroll: true });
  }

  function show(next = 'main') {
    if (!node) {
      node = el('div', 'pause-menu');
      node.setAttribute('role', 'dialog');
      node.setAttribute('aria-modal', 'true');
      node.setAttribute('aria-label', 'Menu');
      node.tabIndex = -1;
      const sheet = el('div', 'ts-sheet pm-sheet');
      content = el('div', 'ts-content');
      sheet.append(content);
      node.append(sheet);
      node.addEventListener('keydown', onKeyDown);
      node.addEventListener('keyup', onKeyUp);
      node.addEventListener('mousedown', (e) => e.stopPropagation());
      node.addEventListener('click', onClickGuard, true);
      (root || document.body).append(node);
      document.addEventListener('focusin', onFocusIn);
      openedAt = performance.now();
      pressedHere.clear();
      view = 'main';
      returnFocus = null;
    }
    go(next);
  }

  function hide() {
    if (!node) return;
    dropControlsList();
    document.removeEventListener('focusin', onFocusIn);
    node.remove();
    node = null;
    content = null;
    pressedHere.clear();
  }

  // What Esc does: stop waiting for a key, else go back one step, else back to the game.
  function back() {
    if (!node) return;
    if (controlsList && controlsList.cancelCapture()) return;
    if (view !== 'main') {
      go('main');
      return;
    }
    // "Leave this walk?" showing: Esc means stay.
    if (node.querySelector('.pm-ask')) {
      go('main');
      return;
    }
    leave(onResume, 'onResume');
  }

  return {
    show,
    hide,
    back,
    get isOpen() {
      return node !== null;
    },
    get view() {
      return node ? view : null;
    },
  };
}
