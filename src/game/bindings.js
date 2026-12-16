// Which key or mouse button does what. Pure logic, no DOM: the controls, the menus and the
// prompts all ask this module. An input is named like KeyboardEvent.code ('KeyW', 'Space')
// or 'Mouse0'..'Mouse4' for mouse buttons; '' means not set. Only the changed bindings are
// stored (through settings, under 'bindings'), so a new default reaches old saves.

// Esc always opens and closes the menu, so it can never be taken by an action.
export const MENU_KEY = 'Escape';

function action(id, label, group, key, also = []) {
  return Object.freeze({ id, label, group, key, also: Object.freeze(also) });
}

// In the order the controls screen lists them. `also` are spare inputs that work as well,
// as long as no other action has taken them.
export const ACTIONS = Object.freeze([
  action('forward', 'Walk forward', 'Movement', 'KeyW', ['ArrowUp']),
  action('back', 'Walk backward', 'Movement', 'KeyS', ['ArrowDown']),
  action('left', 'Step left', 'Movement', 'KeyA', ['ArrowLeft']),
  action('right', 'Step right', 'Movement', 'KeyD', ['ArrowRight']),
  action('run', 'Sprint', 'Movement', 'ControlLeft', ['ControlRight']), // or tap forward twice
  action('crouch', 'Crawl (look low)', 'Movement', 'ShiftLeft', ['ShiftRight', 'KeyC']),
  action('jump', 'Jump', 'Movement', 'Space'),
  action('use', 'Use, talk, read', 'Interaction', 'KeyE', ['Mouse0', 'Enter']),
  action('wheelie', 'Bicycle wheelie (hold)', 'Other', 'KeyR'),
  action('bell', 'Bicycle bell', 'Other', 'KeyQ'),
  action('map', 'City map', 'Other', 'KeyM'),
  action('notes', 'Notebook', 'Other', 'Tab'),
  action('bag', 'Inventory (also the use key, with nothing in reach)', 'Other', 'KeyI'),
]);

const BY_ID = new Map(ACTIONS.map((a) => [a.id, a]));

export function isAction(id) {
  return typeof id === 'string' && BY_ID.has(id);
}

// Alt belongs to the browser (and to the computer): its menus open on it, and no page can stop
// that. Ctrl can be used: the game keeps the browser's own Ctrl shortcuts from doing anything
// while it is being played (see controls.js and main.js).
export const isBrowserKey = (code) => /^Alt(Left|Right)$/.test(code);

// True for '' (not set) and for anything shaped like a key or mouse button code, Esc and Alt
// aside. Shape rather than a fixed list: keyboards differ, and any other real key should be
// usable.
export function isBindableCode(code) {
  if (code === '') return true;
  if (typeof code !== 'string' || code === MENU_KEY || code === 'Unidentified' || isBrowserKey(code)) return false;
  if (code.startsWith('Mouse')) return /^Mouse[0-4]$/.test(code);
  return /^[A-Z][A-Za-z0-9]{1,31}$/.test(code);
}

const NAMES = {
  Space: 'Space',
  Enter: 'Enter',
  Tab: 'Tab',
  Escape: 'Esc',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'Page Up',
  PageDown: 'Page Down',
  CapsLock: 'Caps Lock',
  NumLock: 'Num Lock',
  ScrollLock: 'Scroll Lock',
  PrintScreen: 'Print Screen',
  Pause: 'Pause',
  ContextMenu: 'Menu key',
  ArrowUp: 'Up arrow',
  ArrowDown: 'Down arrow',
  ArrowLeft: 'Left arrow',
  ArrowRight: 'Right arrow',
  ShiftLeft: 'Left Shift',
  ShiftRight: 'Right Shift',
  ControlLeft: 'Left Ctrl',
  ControlRight: 'Right Ctrl',
  AltLeft: 'Left Alt',
  AltRight: 'Right Alt',
  MetaLeft: 'Left Cmd/Win',
  MetaRight: 'Right Cmd/Win',
  OSLeft: 'Left Cmd/Win',
  OSRight: 'Right Cmd/Win',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  IntlBackslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num -',
  NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /',
  NumpadDecimal: 'Num .',
  NumpadComma: 'Num ,',
  NumpadEqual: 'Num =',
  NumpadEnter: 'Num Enter',
  Mouse0: 'Left click',
  Mouse1: 'Middle click',
  Mouse2: 'Right click',
  // Games count the side buttons from 4, after left, right and middle.
  Mouse3: 'Mouse 4',
  Mouse4: 'Mouse 5',
};

// A short name for prompts and buttons: 'W', 'Left Shift', 'Left click'; '' is 'Not set'.
export function keyLabel(code) {
  if (typeof code !== 'string' || code === '') return 'Not set';
  if (Object.prototype.hasOwnProperty.call(NAMES, code)) return NAMES[code];
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  m = /^Digit([0-9])$/.exec(code);
  if (m) return m[1];
  m = /^Numpad([0-9])$/.exec(code);
  if (m) return `Num ${m[1]}`;
  if (/^F[0-9]{1,2}$/.test(code)) return code;
  // Anything else ('AudioVolumeUp', 'NumpadParenLeft'): split the words.
  return code.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2');
}

// Stored data made safe: a plain object of known actions to bindable codes, holding only
// the ones that differ from the default. Anything else in it is dropped.
export function cleanBindings(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const a of ACTIONS) {
    if (!Object.prototype.hasOwnProperty.call(raw, a.id)) continue;
    const code = raw[a.id];
    if (isBindableCode(code) && code !== a.key) out[a.id] = code;
  }
  return out;
}

export function sameBindings(a, b) {
  const x = cleanBindings(a);
  const y = cleanBindings(b);
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => x[k] === y[k]);
}

export function createBindings({ settings } = {}) {
  const hasSettings = settings && typeof settings.get === 'function';
  let changed = read();
  const listeners = new Set();

  function read() {
    try {
      return hasSettings ? cleanBindings(settings.get('bindings')) : {};
    } catch {
      return {};
    }
  }

  function save() {
    try {
      if (settings && typeof settings.set === 'function') settings.set('bindings', { ...changed });
    } catch (err) {
      // The change still holds for this session.
      console.error('saving bindings failed', err);
    }
  }

  function notify(id) {
    for (const fn of [...listeners]) {
      try {
        fn(id);
      } catch (err) {
        console.error('bindings listener failed', err);
      }
    }
  }

  function get(id) {
    const a = BY_ID.get(id);
    if (!a) return '';
    return Object.prototype.hasOwnProperty.call(changed, id) ? changed[id] : a.key;
  }

  function set(id, code) {
    if (!isAction(id) || !isBindableCode(code) || get(id) === code) return false;
    const next = { ...changed };
    if (code === BY_ID.get(id).key) delete next[id];
    else next[id] = code;
    changed = next;
    save();
    notify(id);
    return true;
  }

  function reset(id) {
    return isAction(id) ? set(id, BY_ID.get(id).key) : false;
  }

  function resetAll() {
    if (Object.keys(changed).length === 0) return false;
    changed = {};
    save();
    notify(null);
    return true;
  }

  function isDefault(id) {
    return isAction(id) && get(id) === BY_ID.get(id).key;
  }

  function allDefault() {
    return ACTIONS.every((a) => get(a.id) === a.key);
  }

  // Main inputs of every action but this one.
  function takenByOthers(id) {
    const taken = new Set();
    for (const a of ACTIONS) if (a.id !== id && get(a.id)) taken.add(get(a.id));
    return taken;
  }

  function codes(id) {
    const a = BY_ID.get(id);
    if (!a) return [];
    const main = get(id);
    const out = main ? [main] : [];
    const taken = takenByOthers(id);
    for (const spare of a.also) if (!taken.has(spare) && !out.includes(spare)) out.push(spare);
    return out;
  }

  // Labels of the other actions on the same main input (both still work, as in Minecraft).
  function conflicts(id) {
    const main = get(id);
    if (!main) return [];
    return ACTIONS.filter((a) => a.id !== id && get(a.id) === main).map((a) => a.label);
  }

  function actionsFor(code) {
    if (!isBindableCode(code) || code === '') return [];
    return ACTIONS.filter((a) => codes(a.id).includes(code)).map((a) => a.id);
  }

  function label(id) {
    const all = codes(id);
    return keyLabel(all.length ? all[0] : '');
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // Settings reset (or another tab of the game) can change them behind our back.
  if (hasSettings && typeof settings.onChange === 'function') {
    try {
      settings.onChange((key) => {
        if (key !== 'bindings') return;
        const now = read();
        if (sameBindings(now, changed)) return;
        changed = now;
        notify(null);
      });
    } catch {
      // No live updates then.
    }
  }

  return { get, set, reset, resetAll, isDefault, allDefault, conflicts, actionsFor, codes, label, onChange };
}
