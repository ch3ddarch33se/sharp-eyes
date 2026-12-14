// Player settings, kept in one JSON value in localStorage. Storage may be missing or
// throw (private windows, locked-down school laptops): then settings live in memory only.

const STORAGE_KEY = 'sharpEyes.settings.v1';

const DEFAULTS = Object.freeze({
  muted: false,
  textSize: 'normal',
  graphics: 'auto',
  sensitivity: 1, // mouse look speed, as a multiple of the default
  invertY: false,
});

const ALLOWED = {
  muted: [false, true],
  textSize: ['normal', 'large', 'xlarge'],
  graphics: ['auto', 'low', 'high'],
  invertY: [false, true],
};

// Settings that are a number within a range.
export const RANGES = Object.freeze({
  sensitivity: Object.freeze({ min: 0.3, max: 2.5, step: 0.1 }),
});

export const TEXT_SCALE = Object.freeze({ normal: 1, large: 1.2, xlarge: 1.45 });

function isValid(key, value) {
  if (Object.prototype.hasOwnProperty.call(RANGES, key)) {
    const r = RANGES[key];
    return typeof value === 'number' && Number.isFinite(value) && value >= r.min && value <= r.max;
  }
  return Object.prototype.hasOwnProperty.call(ALLOWED, key) && ALLOWED[key].includes(value);
}

function defaultStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}

function load(storage) {
  const out = { ...DEFAULTS };
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return out;
    for (const key of Object.keys(DEFAULTS)) {
      if (isValid(key, parsed[key])) out[key] = parsed[key];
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
    return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : undefined;
  }

  function set(key, value) {
    if (!isValid(key, value) || values[key] === value) return false;
    values = { ...values, [key]: value };
    save();
    notify(key, value);
    return true;
  }

  function all() {
    return { ...values };
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function reset() {
    const before = values;
    values = { ...DEFAULTS };
    try {
      if (store) store.removeItem(STORAGE_KEY);
    } catch {
      // Nothing more to do without storage.
    }
    for (const key of Object.keys(DEFAULTS)) {
      if (before[key] !== values[key]) notify(key, values[key]);
    }
  }

  return { get, set, all, onChange, reset };
}
