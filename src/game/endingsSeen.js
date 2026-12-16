import { ENDING_ORDER, isEnding } from '../data/endings.js';

// Which endings this player has seen, kept in the browser between visits (like a save file
// that only remembers endings). Storage that is missing, full, private or broken is shrugged
// off: the list then lasts as long as the page.

export const ENDINGS_KEY = 'sharpEyes.endings.v1';

function defaultStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null; // some browsers throw just for asking
  }
}

export function createEndingsSeen(storage = defaultStorage()) {
  const seen = new Set();

  try {
    const raw = storage && storage.getItem(ENDINGS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list)) for (const id of list) if (isEnding(id)) seen.add(id);
  } catch {
    // A broken save is the same as no save.
  }

  function save() {
    try {
      if (storage) storage.setItem(ENDINGS_KEY, JSON.stringify(list()));
    } catch {
      // Full or refused: the endings are still remembered until the page closes.
    }
  }

  // Always in the card's order, whatever order they were found in.
  function list() {
    return ENDING_ORDER.filter((id) => seen.has(id));
  }

  return {
    // Returns true the first time an ending is seen.
    add(id) {
      if (!isEnding(id) || seen.has(id)) return false;
      seen.add(id);
      save();
      return true;
    },
    has: (id) => seen.has(id),
    list,
    get count() {
      return seen.size;
    },
    reset() {
      seen.clear();
      try {
        if (storage) storage.removeItem(ENDINGS_KEY);
      } catch {
        // nothing to undo
      }
    },
  };
}
