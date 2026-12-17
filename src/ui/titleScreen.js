import './titleScreen.css';
import { RANGES } from '../game/settings.js';
import { buildControlsList } from './controlsList.js';

// Title sheet over the running corridor: rules, controls, settings and credits. All text
// comes from the caller; only the controls hint is HTML (ours, with <kbd> tags).

const SWALLOW = new Set(['Enter', 'NumpadEnter', 'Space', 'KeyE', 'Escape']);

const percent = (v) => `${Math.round(v * 100)}%`;
const SLIDERS = [
  { key: 'volume', label: 'Volume', show: percent },
  { key: 'music', label: 'Music', show: percent },
  { key: 'sensitivity', label: 'Mouse sensitivity', show: (v) => `${v.toFixed(1)}×` },
];

const CHOICES = [
  {
    key: 'muted',
    label: 'Sound',
    options: [
      [false, 'On'],
      [true, 'Off'],
    ],
  },
  {
    key: 'textSize',
    label: 'Text size',
    options: [
      ['normal', 'Normal'],
      ['large', 'Large'],
      ['xlarge', 'Extra large'],
    ],
  },
  {
    key: 'graphics',
    label: 'Graphics',
    options: [
      ['auto', 'Auto'],
      ['low', 'Low'],
      ['high', 'High'],
    ],
  },
  {
    key: 'invertY',
    label: 'Look up and down',
    options: [
      [false, 'Normal'],
      [true, 'Inverted'],
    ],
  },
  {
    key: 'fullscreen',
    label: 'Full screen while playing',
    options: [
      [true, 'On'],
      [false, 'Off'],
    ],
  },
];

let uid = 0;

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

// A settings object that may be missing or half-built must not break the menu.
function safeSettings(settings) {
  const ok = settings && typeof settings.get === 'function';
  return {
    get: (key) => {
      try {
        return ok ? settings.get(key) : undefined;
      } catch {
        return undefined;
      }
    },
    set: (key, value) => {
      try {
        if (settings && typeof settings.set === 'function') settings.set(key, value);
      } catch (err) {
        console.error('settings.set failed', err);
      }
    },
    onChange: (fn) => {
      try {
        if (settings && typeof settings.onChange === 'function') {
          const off = settings.onChange(fn);
          if (typeof off === 'function') return off;
        }
      } catch {
        // No live updates then.
      }
      return () => {};
    },
  };
}

export function buildSettingsControls(settings, { onResetSave } = {}) {
  const s = safeSettings(settings);
  const root = el('div', 'ts-settings');
  const rows = [];

  for (const choice of CHOICES) {
    const row = el('div', 'ts-row');
    const id = `ts-label-${++uid}`;
    const label = el('span', 'ts-row-label', choice.label);
    label.id = id;
    const group = el('div', 'ts-toggle');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-labelledby', id);
    const buttons = choice.options.map(([value, text]) => {
      const btn = button('ts-opt', text, () => s.set(choice.key, value));
      btn.dataset.value = String(value);
      group.append(btn);
      return { btn, value };
    });
    row.append(label, group);
    root.append(row);
    rows.push({ key: choice.key, buttons });
  }

  // Sliders.
  const sliders = SLIDERS.map((def) => {
    const row = el('div', 'ts-row');
    const id = `ts-label-${++uid}`;
    const label = el('label', 'ts-row-label', def.label);
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'ts-range';
    input.id = id;
    label.htmlFor = id;
    const r = RANGES[def.key];
    input.min = String(r.min);
    input.max = String(r.max);
    input.step = String(r.step);
    const value = el('span', 'ts-range-value');
    input.addEventListener('input', () => {
      s.set(def.key, Math.round(Number(input.value) * 10) / 10);
      value.textContent = def.show(Number(input.value));
    });
    const wrap = el('div', 'ts-slider');
    wrap.append(input, value);
    row.append(label, wrap);
    root.append(row);
    return { def, input, value };
  });

  function sync() {
    for (const sl of sliders) {
      const current = Number(s.get(sl.def.key));
      const shown = Number.isFinite(current) ? current : 1;
      if (Number(sl.input.value) !== shown) sl.input.value = String(shown);
      sl.value.textContent = sl.def.show(shown);
    }
    for (const row of rows) {
      const current = s.get(row.key);
      // Unknown current value: show the first option as chosen rather than nothing.
      const known = row.buttons.some((b) => b.value === current);
      row.buttons.forEach((b, i) => {
        const on = known ? b.value === current : i === 0;
        b.btn.classList.toggle('on', on);
        b.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
  }

  if (typeof onResetSave === 'function') {
    const row = el('div', 'ts-row ts-reset');
    const showAsk = () => {
      const ask = el('span', 'ts-reset-ask', 'Erase all progress on this computer?');
      const yes = button('ts-opt ts-danger', 'Yes, erase', () => {
        try {
          onResetSave();
        } catch (err) {
          console.error('reset save failed', err);
        }
        showIdle();
      });
      const no = button('ts-opt', 'Cancel', () => {
        showIdle();
        row.querySelector('button')?.focus({ preventScroll: true });
      });
      row.replaceChildren(ask, yes, no);
      no.focus({ preventScroll: true });
    };
    const showIdle = () => {
      row.replaceChildren(button('ts-opt ts-danger', 'Reset save', showAsk));
    };
    showIdle();
    root.append(row);
  }

  sync();
  // Drop the subscription once this element has been shown and then thrown away.
  let attached = false;
  const off = s.onChange(() => {
    if (root.isConnected) attached = true;
    else if (attached) return off();
    sync();
  });
  return root;
}

export function createTitleScreen(root, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const { settings, bindings, title, story, premise, rulesHeading, rules, who, endings, warning, credits, controlsHint, onStart, onResetSave } = opts;
  let node = null;
  let content = null;
  let hint = null;
  let view = 'main';
  let returnFocus = null;
  let controlsList = null; // while the controls view is up
  let offBindings = null;

  function startGame() {
    if (!node) return;
    hide();
    if (typeof onStart === 'function') {
      try {
        onStart();
      } catch (err) {
        console.error('onStart failed', err);
      }
    }
  }

  // Who you are going to be: two cards, one of them chosen. Kept with the settings.
  function buildWho() {
    const s = safeSettings(settings);
    const wrap = el('div', 'ts-who');
    const head = el('div', 'ts-heading', who.heading);
    head.id = `ts-label-${++uid}`;
    const row = el('div', 'ts-who-row');
    row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-labelledby', head.id);
    const cards = who.list.map((p) => {
      const card = button('ts-who-card', '', () => {
        s.set('me', p.id);
        draw();
      });
      card.setAttribute('role', 'radio');
      card.append(el('span', 'ts-who-name', p.label), el('span', 'ts-who-text', p.text));
      row.append(card);
      return { card, id: p.id };
    });
    function draw() {
      const me = who.list.some((p) => p.id === s.get('me')) ? s.get('me') : who.list[0].id;
      for (const c of cards) {
        c.card.classList.toggle('on', c.id === me);
        c.card.setAttribute('aria-checked', c.id === me ? 'true' : 'false');
      }
    }
    draw();
    wrap.append(head, row);
    return wrap;
  }

  function buildMain() {
    const box = el('div', 'ts-main');
    box.append(el('h1', 'ts-title', title ?? ''));
    if (premise) box.append(el('p', 'ts-premise', premise));
    const list = Array.isArray(rules) ? rules : [];
    if (list.length) {
      box.append(el('div', 'ts-heading', rulesHeading || 'THE RULES'));
      const ol = el('ol', 'ts-rules');
      for (const rule of list) ol.append(el('li', '', rule));
      box.append(ol);
    }
    if (who && Array.isArray(who.list)) box.append(buildWho());
    if (warning) box.append(el('p', 'ts-warning', warning));

    const actions = el('div', 'ts-actions');
    const start = button('ts-btn ts-primary', 'START', startGame);
    actions.append(start);
    if (bindings) {
      const keys = button('ts-btn', 'CONTROLS', () => go('controls', keys));
      actions.append(keys);
    }
    if (typeof endings === 'function') {
      const ends = button('ts-btn', 'ENDINGS', () => go('endings', ends));
      actions.append(ends);
    }
    const set = button('ts-btn', 'SETTINGS', () => go('settings', set));
    const cred = button('ts-btn', 'CREDITS', () => go('credits', cred));
    actions.append(set, cred);
    box.append(actions);
    return { box, focus: start };
  }

  // The card before the title sheet: one paragraph, and any of the usual keys goes on.
  function buildStory() {
    const box = el('div', 'ts-main ts-story');
    box.append(el('h1', 'ts-title', title ?? ''));
    box.append(el('p', 'ts-story-text', story));
    const next = button('ts-btn ts-primary', 'CONTINUE', () => go('main'));
    const actions = el('div', 'ts-actions');
    actions.append(next);
    box.append(actions);
    return { box, focus: next };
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

  function buildCredits() {
    const wrap = el('div', 'ts-credits');
    const list = Array.isArray(credits) ? credits : [];
    for (const block of list) {
      if (!block || typeof block !== 'object') continue;
      const sec = el('section', 'ts-credit');
      if (block.heading) sec.append(el('h2', 'ts-credit-head', block.heading));
      const lines = Array.isArray(block.lines) ? block.lines : [];
      for (const line of lines) sec.append(el('div', 'ts-credit-line', line));
      wrap.append(sec);
    }
    return wrap;
  }

  // One small door for each way it can end: lit and named once seen, a hint until then.
  function buildEndings(list) {
    const wrap = el('div', 'ts-endings');
    for (const e of list) {
      const row = el('div', `ts-ending kind-${e.kind}${e.found ? ' found' : ''}`);
      const door = el('span', 'ts-door', e.found ? '' : '?');
      door.setAttribute('aria-hidden', 'true');
      row.append(door, el('span', 'ts-ending-text', e.text));
      wrap.append(row);
    }
    return wrap;
  }

  function dropControlsList() {
    if (controlsList) controlsList.dispose();
    controlsList = null;
  }

  function go(next, opener) {
    if (!node) return;
    dropControlsList();
    let built;
    let nextView = next;
    if (next === 'story') {
      built = buildStory();
    } else if (next === 'controls' && bindings) {
      controlsList = buildControlsList(bindings);
      built = buildSub('CONTROLS', controlsList.node, false);
    } else if (next === 'settings') {
      built = buildSub('SETTINGS', buildSettingsControls(settings, { onResetSave }), false);
    } else if (next === 'endings' && typeof endings === 'function') {
      const list = endings() || [];
      built = buildSub(`ENDINGS — ${list.filter((e) => e.found).length} OF ${list.length}`, buildEndings(list), true);
    } else if (next === 'credits') {
      built = buildSub('CREDITS', buildCredits(), true);
    } else {
      built = buildMain();
      nextView = 'main';
    }
    const from = view;
    view = nextView;
    if (opener) returnFocus = opener.textContent;
    content.replaceChildren(built.box);
    if (hint) hint.hidden = view === 'story' || !hint.innerHTML;
    // Coming back to the main view, put focus on the button that left it.
    let target = built.focus;
    if (view === 'main' && from !== 'main' && returnFocus) {
      const match = [...built.box.querySelectorAll('button')].find((b) => b.textContent === returnFocus);
      if (match) target = match;
    }
    target.focus({ preventScroll: true });
  }

  // What Esc does here: stop waiting for a key, or go back from a sub view to the main one.
  function back() {
    if (!node) return;
    if (controlsList && controlsList.cancelCapture()) return;
    if (view !== 'main') go('main');
  }

  function onKey(e) {
    if (!node || !SWALLOW.has(e.code)) return;
    // The controls list is waiting for a key: that key is its own, Esc included.
    if (controlsList && controlsList.capturing) return;
    // Capture phase on window: the game never sees these while the title is up.
    e.stopPropagation();
    // A key held down never carries on into the next view.
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    if (view === 'story') {
      e.preventDefault();
      go('main');
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) back();
      return;
    }
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      // A focused menu button activates itself; anywhere else on the main view, Enter starts.
      const focused = document.activeElement;
      const onOwnButton = focused && focused.tagName === 'BUTTON' && node.contains(focused);
      if (onOwnButton) return;
      e.preventDefault();
      if (view === 'main' && !e.repeat) startGame();
    }
  }

  // The hint may be a function of the current bindings: drawn fresh each time.
  function drawHint() {
    if (!hint) return;
    let html = '';
    try {
      html = typeof controlsHint === 'function' ? controlsHint() : controlsHint;
    } catch (err) {
      console.error('controls hint failed', err);
    }
    hint.innerHTML = String(html ?? ''); // trusted: written by us, holds <kbd> tags
    hint.hidden = view === 'story' || !html;
  }

  function hide() {
    window.removeEventListener('keydown', onKey, true);
    dropControlsList();
    if (offBindings) offBindings();
    offBindings = null;
    if (node) node.remove();
    node = null;
    content = null;
    hint = null;
  }

  function show() {
    if (node) return;
    node = el('div', 'title-screen');
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-modal', 'true');
    const sheet = el('div', 'ts-sheet');
    content = el('div', 'ts-content');
    sheet.append(content);
    if (controlsHint) {
      hint = el('div', 'ts-hint');
      sheet.append(hint);
      drawHint();
      if (bindings && typeof bindings.onChange === 'function') {
        try {
          const off = bindings.onChange(drawHint);
          offBindings = typeof off === 'function' ? off : null;
        } catch {
          // The hint just stays as first drawn.
        }
      }
    }
    node.append(sheet);
    (root || document.body).append(node);
    window.addEventListener('keydown', onKey, true);
    view = story ? 'story' : 'main';
    returnFocus = null;
    go(view);
  }

  return {
    show,
    hide,
    back,
    get isOpen() {
      return node !== null;
    },
  };
}
