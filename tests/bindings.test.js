import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, MENU_KEY, keyLabel, isBindableCode, cleanBindings, createBindings } from '../src/game/bindings.js';
import { createSettings } from '../src/game/settings.js';

const KEY = 'sharpEyes.settings.v1';

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

function fresh(stored) {
  const storage = fakeStorage(stored ? { [KEY]: JSON.stringify({ bindings: stored }) } : {});
  const settings = createSettings(storage);
  return { storage, settings, b: createBindings({ settings }) };
}

const quiet = (fn) => {
  const orig = console.error;
  console.error = () => {};
  try {
    return fn();
  } finally {
    console.error = orig;
  }
};

test('the action list, in order, with its defaults', () => {
  assert.deepEqual(
    ACTIONS.map((a) => [a.id, a.label, a.group, a.key, [...a.also]]),
    [
      ['forward', 'Walk forward', 'Movement', 'KeyW', ['ArrowUp']],
      ['back', 'Walk backward', 'Movement', 'KeyS', ['ArrowDown']],
      ['left', 'Step left', 'Movement', 'KeyA', ['ArrowLeft']],
      ['right', 'Step right', 'Movement', 'KeyD', ['ArrowRight']],
      ['run', 'Sprint', 'Movement', 'ControlLeft', ['ControlRight']],
      ['crouch', 'Crawl (look low)', 'Movement', 'ShiftLeft', ['ShiftRight', 'KeyC']],
      ['jump', 'Jump', 'Movement', 'Space', []],
      ['use', 'Use, talk, read', 'Interaction', 'KeyE', ['Mouse0', 'Enter']],
      ['wheelie', 'Bicycle wheelie (hold)', 'Other', 'KeyR', []],
      ['bell', 'Bicycle bell', 'Other', 'KeyQ', []],
      ['map', 'City map', 'Other', 'KeyM', []],
      ['notes', 'Notebook', 'Other', 'Tab', []],
      ['bag', 'Inventory (also the use key, with nothing in reach)', 'Other', 'KeyI', []],
    ],
  );
  assert.ok(Object.isFrozen(ACTIONS) && Object.isFrozen(ACTIONS[0]) && Object.isFrozen(ACTIONS[0].also));
  assert.equal(MENU_KEY, 'Escape');
  // No default may be Esc or clash with another default.
  const mains = ACTIONS.map((a) => a.key);
  assert.equal(new Set(mains).size, mains.length);
  for (const a of ACTIONS) for (const c of [a.key, ...a.also]) assert.ok(isBindableCode(c) && c !== '', c);
});

test('keyLabel names keys the way a player would', () => {
  const cases = {
    KeyW: 'W',
    KeyQ: 'Q',
    Space: 'Space',
    ShiftLeft: 'Left Shift',
    ShiftRight: 'Right Shift',
    ControlLeft: 'Left Ctrl',
    AltRight: 'Right Alt',
    ArrowUp: 'Up arrow',
    ArrowLeft: 'Left arrow',
    Digit1: '1',
    Digit0: '0',
    F5: 'F5',
    F12: 'F12',
    Tab: 'Tab',
    Enter: 'Enter',
    Escape: 'Esc',
    Semicolon: ';',
    Quote: "'",
    Backquote: '`',
    BracketLeft: '[',
    Backslash: '\\',
    Slash: '/',
    Minus: '-',
    Numpad5: 'Num 5',
    NumpadAdd: 'Num +',
    NumpadEnter: 'Num Enter',
    PageUp: 'Page Up',
    CapsLock: 'Caps Lock',
    Mouse0: 'Left click',
    Mouse1: 'Middle click',
    Mouse2: 'Right click',
    Mouse3: 'Mouse 4',
    Mouse4: 'Mouse 5',
    '': 'Not set',
  };
  for (const [code, label] of Object.entries(cases)) assert.equal(keyLabel(code), label, code);
  // Unknown codes still read as words.
  assert.equal(keyLabel('AudioVolumeUp'), 'Audio Volume Up');
  assert.equal(keyLabel('NumpadParenLeft'), 'Numpad Paren Left');
  assert.equal(keyLabel('BrowserBack'), 'Browser Back');
  for (const bad of [undefined, null, 5, {}]) assert.equal(keyLabel(bad), 'Not set');
});

test('isBindableCode accepts real codes and refuses Esc and junk', () => {
  for (const ok of ['', 'KeyW', 'Space', 'F5', 'Mouse0', 'Mouse4', 'NumpadEnter', 'IntlBackslash', 'Tab', 'MetaLeft']) {
    assert.equal(isBindableCode(ok), true, ok);
  }
  // Ctrl and Alt belong to the browser: Ctrl+W would close the game.
  for (const bad of ['AltLeft', 'AltRight', 'Escape', 'Unidentified', 'Mouse5', 'Mouse', 'Mouse-1', 'keyw', 'K', 'Key W', '<b>', 5, null, undefined, {}, 'X'.repeat(40)]) {
    assert.equal(isBindableCode(bad), false, String(bad));
  }
});

test('cleanBindings keeps only real changes', () => {
  assert.deepEqual(cleanBindings({ forward: 'KeyI', back: 'KeyS', jump: '', zz: 'KeyQ', run: 'Escape', use: 3 }), {
    forward: 'KeyI',
    jump: '',
  });
  for (const bad of [null, undefined, 'x', 4, ['KeyW']]) assert.deepEqual(cleanBindings(bad), {});
  // Inherited keys are not ours.
  assert.deepEqual(cleanBindings(Object.create({ forward: 'KeyI' })), {});
});

test('defaults: get, codes, labels, nothing in conflict', () => {
  const { b } = fresh();
  assert.equal(b.get('forward'), 'KeyW');
  assert.equal(b.get('nope'), '');
  assert.deepEqual(b.codes('forward'), ['KeyW', 'ArrowUp']);
  assert.deepEqual(b.codes('use'), ['KeyE', 'Mouse0', 'Enter']);
  assert.deepEqual(b.codes('nope'), []);
  assert.equal(b.label('run'), 'Left Ctrl');
  assert.equal(b.label('crouch'), 'Left Shift');
  assert.equal(b.label('use'), 'E');
  assert.equal(b.allDefault(), true);
  for (const a of ACTIONS) {
    assert.equal(b.isDefault(a.id), true);
    assert.deepEqual(b.conflicts(a.id), []);
  }
  assert.deepEqual(b.actionsFor('KeyW'), ['forward']);
  assert.deepEqual(b.actionsFor('ArrowUp'), ['forward']);
  assert.deepEqual(b.actionsFor('Mouse0'), ['use']);
  assert.deepEqual(b.actionsFor('Escape'), []);
  assert.deepEqual(b.actionsFor('KeyZ'), []);
  assert.deepEqual(b.actionsFor(''), []);
  assert.deepEqual(b.actionsFor(undefined), []);
});

test('set stores only the changed ones, through settings', () => {
  const { b, settings, storage } = fresh();
  assert.equal(b.set('forward', 'KeyU'), true);
  assert.equal(b.set('forward', 'KeyU'), false, 'same key again is no change');
  assert.equal(b.get('forward'), 'KeyU');
  assert.deepEqual(settings.get('bindings'), { forward: 'KeyU' });
  assert.deepEqual(JSON.parse(storage.data.get(KEY)).bindings, { forward: 'KeyU' });
  assert.deepEqual(b.actionsFor('KeyW'), []);
  assert.deepEqual(b.actionsFor('KeyU'), ['forward']);
  assert.deepEqual(b.actionsFor('ArrowUp'), ['forward'], 'the spare still works');
  assert.equal(b.isDefault('forward'), false);
  assert.equal(b.allDefault(), false);
  // Setting it back to the default drops it from storage.
  assert.equal(b.set('forward', 'KeyW'), true);
  assert.deepEqual(settings.get('bindings'), {});
  assert.equal(b.allDefault(), true);
  // A new bindings object over the same settings reads what was saved.
  b.set('jump', 'KeyJ');
  assert.equal(createBindings({ settings: createSettings(storage) }).get('jump'), 'KeyJ');
});

test('set refuses Esc, bad codes and unknown actions', () => {
  const { b } = fresh();
  for (const [id, code] of [
    ['forward', 'Escape'],
    ['forward', 'Mouse7'],
    ['forward', 42],
    ['forward', undefined],
    ['nope', 'KeyQ'],
    [undefined, 'KeyQ'],
  ]) {
    assert.equal(b.set(id, code), false, `${id} ${code}`);
  }
  assert.equal(b.allDefault(), true);
});

test('unbinding: "Not set", and a spare takes over the label', () => {
  const { b } = fresh();
  assert.equal(b.set('jump', ''), true);
  assert.equal(b.get('jump'), '');
  assert.deepEqual(b.codes('jump'), []);
  assert.equal(b.label('jump'), 'Not set');
  assert.deepEqual(b.conflicts('jump'), []);
  assert.deepEqual(b.actionsFor('Space'), []);
  b.set('forward', '');
  assert.deepEqual(b.codes('forward'), ['ArrowUp']);
  assert.equal(b.label('forward'), 'Up arrow');
  // Two unbound actions do not conflict with each other.
  assert.deepEqual(b.conflicts('forward'), []);
});

test('a key on two actions: both work, both report the conflict', () => {
  const { b } = fresh();
  assert.equal(b.set('use', 'KeyW'), true, 'allowed, like Minecraft');
  assert.deepEqual(b.conflicts('use'), ['Walk forward']);
  assert.deepEqual(b.conflicts('forward'), ['Use, talk, read']);
  assert.deepEqual(b.actionsFor('KeyW'), ['forward', 'use']);
  b.set('jump', 'KeyW');
  assert.deepEqual(b.conflicts('forward'), ['Jump', 'Use, talk, read']);
  b.set('use', 'KeyE');
  assert.deepEqual(b.conflicts('use'), []);
  assert.deepEqual(b.conflicts('forward'), ['Jump']);
});

test('a spare stops working once another action takes it', () => {
  const { b } = fresh();
  b.set('jump', 'ArrowUp');
  assert.deepEqual(b.codes('forward'), ['KeyW']);
  assert.deepEqual(b.actionsFor('ArrowUp'), ['jump']);
  assert.deepEqual(b.conflicts('jump'), [], 'a spare is not a conflict');
  b.set('map', 'Mouse0');
  assert.deepEqual(b.codes('use'), ['KeyE', 'Enter']);
  assert.deepEqual(b.actionsFor('Mouse0'), ['map']);
  // With the main input unbound, the label falls to the next working spare.
  b.set('use', '');
  assert.equal(b.label('use'), 'Enter');
  // Binding an action's own spare as its main does not list it twice.
  b.set('run', 'ControlRight');
  assert.deepEqual(b.codes('run'), ['ControlRight']);
});

test('reset and resetAll', () => {
  const { b, settings } = fresh();
  b.set('forward', 'KeyI');
  b.set('jump', 'KeyJ');
  assert.equal(b.reset('forward'), true);
  assert.equal(b.reset('forward'), false);
  assert.equal(b.reset('nope'), false);
  assert.equal(b.get('forward'), 'KeyW');
  assert.deepEqual(settings.get('bindings'), { jump: 'KeyJ' });
  assert.equal(b.resetAll(), true);
  assert.equal(b.resetAll(), false);
  assert.equal(b.allDefault(), true);
  assert.deepEqual(settings.get('bindings'), {});
});

test('onChange tells listeners which action changed (null for many)', () => {
  const { b, settings } = fresh();
  const seen = [];
  const off = b.onChange((id) => seen.push(id));
  b.onChange(() => {
    throw new Error('bad listener');
  });
  quiet(() => {
    b.set('jump', 'KeyJ');
    b.set('jump', 'KeyJ');
    b.reset('jump');
    b.set('crouch', 'KeyX');
    b.resetAll();
    // Settings reset outside us is picked up too.
    b.set('map', 'KeyN');
    settings.reset();
    assert.equal(b.get('map'), 'KeyM');
    off();
    b.set('map', 'KeyN');
  });
  assert.deepEqual(seen, ['jump', 'jump', 'crouch', null, 'map', null]);
  assert.doesNotThrow(() => b.onChange('nope')());
});

test('bad stored data never breaks anything', () => {
  const { b } = fresh({ forward: 'Escape', back: 99, nope: 'KeyQ', jump: 'KeyJ', use: '<img>' });
  assert.equal(b.get('forward'), 'KeyW');
  assert.equal(b.get('back'), 'KeyS');
  assert.equal(b.get('jump'), 'KeyJ');
  assert.equal(b.get('use'), 'KeyE');
});

test('works without settings, or with broken ones', () => {
  for (const settings of [undefined, null, {}, { get: () => 'junk' }]) {
    const b = createBindings({ settings });
    assert.equal(b.set('jump', 'KeyJ'), true);
    assert.equal(b.get('jump'), 'KeyJ');
  }
  assert.equal(createBindings().get('use'), 'KeyE');
  const throwing = {
    get() {
      throw new Error('x');
    },
    set() {
      throw new Error('x');
    },
    onChange() {
      throw new Error('x');
    },
  };
  const b = createBindings({ settings: throwing });
  assert.equal(
    quiet(() => b.set('map', 'KeyN')),
    true,
  );
  assert.equal(b.get('map'), 'KeyN', 'kept in memory when saving fails');
});
