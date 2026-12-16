// Player settings, kept in one JSON value in localStorage. Storage may be missing or
// throw (private windows, locked-down school laptops): then settings live in memory only.

import { cleanBindings, sameBindings } from './bindings.js';

const STORAGE_KEY = 'sharpEyes.settings.v1';

const DEFAULTS = Object.freeze({
  me: 'child', // who the player is: 'child' | 'adult' (src/data/who.js)
  muted: false,
  volume: 1, // everything you hear
  music: 0.8, // the music on its own, on top of the volume
  textSize: 'normal',
  graphics: 'auto',
  sensitivity: 1, // mouse look speed, as a multiple of the default
  invertY: false,
  fullscreen: true, // the browser's full screen while a day is being played
  bindings: Object.freeze({}), // only the changed controls; see bindings.js
});

const ALLOWED = {
  me: ['child', 'adult'],
  muted: [false, true],
  textSize: ['normal', 'large', 'xlarge'],
  graphics: ['auto', 'low', 'high'],
  invertY: [false, true],
  fullscreen: [true, false],
};

// Settings that are a number within a range.
export const RANGES = Object.freeze({
  volume: Object.freeze({ min: 0, max: 1, step: 0.1 }),
  music: Object.freeze({ min: 0, max: 1, step: 0.1 }),
  sensitivity: Object.freeze({ min: 0.3, max: 2.5, step: 0.1 }),
});

export const TEXT_SCALE = Object.freeze({ normal: 1, large: 1.2, xlarge: 1.45 });

function isValid(key, value) {
  if (key === 'bindings') return !!value && typeof value === 'object' && !Array.isArray(value);
  if (Object.prototype.hasOwnProperty.call(RANGES, key)) {
    const r = RANGES[key];
    return typeof value === 'number' && Number.isFinite(value) && value >= r.min && value <= r.max;
  }
  return Object.prototype.hasOwnProperty.call(ALLOWED, key) && ALLOWED[key].includes(value);
}

// Objects are copied in and out, so nobody can change a stored value behind our back.
function copy(key, value) {
  return key === 'bindings' ? cleanBindings(value) : value;
}

function same(key, a, b) {
  return key === 'bindings' ? sameBindings(a, b) : a === b;
}

function copyAll(values) {
  return { ...values, bindings: { ...values.bindings } };
}

function defaultStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}

function load(storage) {
  const out = copyAll(DEFAULTS);
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return out;
    for (const key of Object.keys(DEFAULTS)) {
      if (isValid(key, parsed[key])) out[key] = copy(key, parsed[key]);
    }
  } catch {
    // Corrupt or unreadable: keep defaults.
  }
  return out;
}

export function createSettings(storage) {
  const store = storage === undefined ? defaultStorage() : storage;
  let values = load(store);
  const listeners = new Set();

  function save() {
    try {
      if (store) store.setItem(STORAGE_KEY, JSON.stringify(values));
    } catch {
      // Full or blocked storage: the in-memory value still holds for this session.
    }
  }

  function notify(key, value) {
    for (const fn of [...listeners]) {
      try {
        fn(key, value);
      } catch (err) {
        console.error('settings listener failed', err);
      }
    }
  }

  function get(key) {
    return Object.prototype.hasOwnProperty.call(values, key) ? copy(key, values[key]) : undefined;
  }

  function set(key, value) {
    if (!isValid(key, value) || same(key, values[key], value)) return false;
    values = { ...values, [key]: copy(key, value) };
    save();
    notify(key, copy(key, values[key]));
    return true;
  }

  function all() {
    return copyAll(values);
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function reset() {
    const before = values;
    values = copyAll(DEFAULTS);
    try {
      if (store) store.removeItem(STORAGE_KEY);
    } catch {
      // Nothing more to do without storage.
    }
    for (const key of Object.keys(DEFAULTS)) {
      if (!same(key, before[key], values[key])) notify(key, copy(key, values[key]));
    }
  }

  return { get, set, all, onChange, reset };
}
