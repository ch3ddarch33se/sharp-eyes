import { ITEMS, ITEM_IDS } from '../data/items.js';

// What the player carries: counts by item id. Pure. Things without `many` are one at a time;
// ids that are not in src/data/items.js are refused, so a typo never puts a ghost in the bag.

const whole = (n, fallback = 1) => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? v : fallback;
};

export function createBag() {
  const counts = new Map();
  const listeners = new Set();

  function changed() {
    for (const fn of listeners) {
      try {
        fn();
      } catch (err) {
        console.error('bag', err);
      }
    }
  }

  const count = (id) => counts.get(id) || 0;

  // How many were really added (0 when it is unknown, or a one-of that is already there).
  function add(id, n = 1) {
    const item = ITEMS[id];
    const k = whole(n);
    if (!item || k <= 0) return 0;
    const before = count(id);
    const after = item.many ? before + k : 1;
    if (after === before) return 0;
    counts.set(id, after);
    changed();
    return after - before;
  }

  // All or nothing: false when there are not enough.
  function take(id, n = 1) {
    const k = whole(n);
    if (k <= 0) return true;
    const before = count(id);
    if (before < k) return false;
    if (before === k) counts.delete(id);
    else counts.set(id, before - k);
    changed();
    return true;
  }

  return {
    has: (id) => count(id) > 0,
    count,
    add,
    take,
    // In the order of src/data/items.js, so the bag page does not jump about.
    list: () => ITEM_IDS.filter((id) => count(id) > 0).map((id) => ({ id, name: ITEMS[id].name, note: ITEMS[id].note, n: count(id) })),
    reset() {
      if (!counts.size) return;
      counts.clear();
      changed();
    },
    onChange(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
