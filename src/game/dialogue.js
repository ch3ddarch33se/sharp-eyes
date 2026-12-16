// Hand-written replies, picked by keyword. No network, no story text: every word a character
// says comes from src/data/dialogue/*.js. Pure logic, so it can be tested with node.
//
// A character file looks like:
//   { id, name, hint, greeting: [...], groups: [{ id, keywords: [...], lines: [...] }],
//     generic: [...], goodbye: [...], places: { kitchen: { greeting, generic, groups } } }
// A group may also have `also: [...]`: then the line needs one of those words as well ("where"
// and "walk"), so that asking the way to a place is told apart from asking about it.
// or, for someone who only ever says one thing:  { id, name, only: '...' }
//
// reaction() is for lines that are not ordinary talk (homework, a search, something dangerous):
// the person reacts the way someone in the city would, from src/data/dialogue/reactions.js.
import { offTopic } from './topicGuard.js';
import { REACTIONS } from '../data/dialogue/reactions.js';

// Lower case, no accents, punctuation to spaces: "Why are the TILES red?" -> "why are the tiles red"
export function normalise(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ') // "+18%" -> "18"
    .trim();
}

// A keyword matches at the start of a word. A short keyword must be the whole word, give or
// take an ordinary ending ("tile" finds "tiles", "lock" finds "locked" but not "lockers",
// "red" does not find "tired", "mom" does not find "moment"). A longer keyword is a stem:
// "construct" finds "construction".
const ENDINGS = '(?:s|es|ed|d|e|ing|y|ly|ies|ied)?';
const STEM_LENGTH = 5;
const patterns = new Map();

export function hasKeyword(clean, keyword) {
  const key = normalise(keyword);
  if (!key) return false;
  let re = patterns.get(key);
  if (!re) {
    const body = key.replace(/[.*+?^${}()|[\]\\%]/g, '\\$&');
    const lastWord = key.split(' ').pop();
    const tail = lastWord.length >= STEM_LENGTH ? '' : `${ENDINGS}(?= |$)`;
    re = new RegExp(`(?:^| )${body}${tail}`);
    patterns.set(key, re);
  }
  return re.test(clean);
}

// The kinds of odd line offTopic() can name. 'hurt' is met with kindness and is never counted.
export const REASONS = ['homework', 'code', 'writing', 'search', 'danger', 'trick', 'rude', 'hurt'];
const MACHINES = new Set(['kiosk']); // it cannot walk away; it can still report you

export const canLeave = (id) => !MACHINES.has(id);

// What a person does about an odd line. often: 'first' | 'again'. -> '' | 'leaves' | 'reports'
export function actFor(reason, often, id) {
  if (!REASONS.includes(reason) || reason === 'hurt') return '';
  if (reason === 'danger') return 'reports';
  const leaves = reason === 'rude' || often === 'again';
  return leaves && canLeave(id) ? 'leaves' : '';
}

// 'first' unless the player already said something odd earlier in this conversation.
export function howOften(history, classify = offTopic) {
  const earlier = (Array.isArray(history) ? history : []).filter((h) => {
    if (!h || h.who !== 'you') return false;
    const r = safeClassify(classify, h.text);
    return r && r !== 'hurt';
  });
  return earlier.length ? 'again' : 'first';
}

function safeClassify(classify, text) {
  try {
    const r = classify(String(text || ''));
    return REASONS.includes(r) ? r : '';
  } catch {
    return ''; // a broken classifier means ordinary talk, never an error on screen
  }
}

const list = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s) : []);

export function createDialogue(characters, { rng = Math.random, classify = offTopic, reactions = REACTIONS } = {}) {
  const cursors = new Map(); // which line of each list comes next

  // Lines are used in turn from a random start, so nothing repeats until the list runs out.
  function take(key, lines) {
    if (!lines.length) return '';
    let at = cursors.get(key);
    if (at === undefined) at = Math.floor(rng() * lines.length) % lines.length;
    cursors.set(key, (at + 1) % lines.length);
    return lines[at];
  }

  const character = (id) => characters[id] || null;
  const placeOf = (char, place) => (char.places && place && char.places[place]) || null;

  // The groups for this place: a place can replace a group (same id) or add its own.
  function groupsFor(char, place) {
    const here = placeOf(char, place);
    const local = here && Array.isArray(here.groups) ? here.groups : [];
    const ids = new Set(local.map((g) => g.id));
    return [...local, ...(char.groups || []).filter((g) => !ids.has(g.id))];
  }

  function pickList(char, place, field) {
    const here = placeOf(char, place);
    const local = here ? list(here[field]) : [];
    return local.length
      ? { key: `${char.id}/${place}/${field}`, lines: local }
      : { key: `${char.id}//${field}`, lines: list(char[field]) };
  }

  return {
    has: (id) => !!character(id),
    name: (id) => (character(id) ? character(id).name || '' : ''),
    hint: (id) => (character(id) ? character(id).hint || '' : ''),

    // Which keyword group would answer this text (null = a generic line).
    match(id, text, { place } = {}) {
      const char = character(id);
      if (!char || char.only) return null;
      const clean = normalise(text);
      if (!clean) return null;
      for (const group of groupsFor(char, place)) {
        if (!list(group.keywords).some((k) => hasKeyword(clean, k))) continue;
        if (group.also && !list(group.also).some((k) => hasKeyword(clean, k))) continue;
        return group.id;
      }
      return null;
    },

    // Every line of the group that would answer this text ([] when none would).
    linesOn(id, text, { place } = {}) {
      const groupId = this.match(id, text, { place });
      return groupId ? list(groupsFor(character(id), place).find((g) => g.id === groupId).lines) : [];
    },

    // -> { text, group }. Always returns a line for a known character.
    reply(id, text, { place } = {}) {
      const char = character(id);
      if (!char) return { text: '', group: null };
      if (char.only) return { text: char.only, group: 'only' };
      const groupId = this.match(id, text, { place });
      if (groupId) {
        const group = groupsFor(char, place).find((g) => g.id === groupId);
        const here = placeOf(char, place);
        const local = here && Array.isArray(here.groups) && here.groups.includes(group);
        const line = take(`${char.id}/${local ? place : ''}/g:${groupId}`, list(group.lines));
        if (line) return { text: line, group: groupId };
      }
      const { key, lines } = pickList(char, place, 'generic');
      return { text: take(key, lines), group: null };
    },

    // Why this line is not ordinary talk ('' when it is).
    reason: (text) => safeClassify(classify, text),

    canLeave,

    // -> { text, act, reason }, or null for ordinary talk and for people with one line only.
    // history is the conversation so far, without this line.
    reaction(id, text, { history = [] } = {}) {
      const char = character(id);
      if (!char || char.only) return null;
      const reason = safeClassify(classify, text);
      if (!reason) return null;
      const often = howOften(history, classify);
      const base = (reactions && reactions.default) || {};
      const mine = (reactions && reactions[id]) || base;
      const entry = mine[reason] || base[reason] || {};
      const pick = (e) => (often === 'again' && list(e.again).length ? e.again : e.first);
      let lines = pick(entry);
      if (!list(lines).length && base[reason]) lines = pick(base[reason]);
      // Keyed by the list itself, so lists shared between reasons share their turn too.
      const line = take(lines, list(lines));
      if (!line) return null;
      return { text: line, act: actFor(reason, often, id), reason };
    },

    greeting(id, { place } = {}) {
      const char = character(id);
      if (!char) return '';
      if (char.only) return char.only;
      const { key, lines } = pickList(char, place, 'greeting');
      return take(key, lines);
    },

    goodbye(id, { place } = {}) {
      const char = character(id);
      if (!char || char.only) return '';
      const { key, lines } = pickList(char, place, 'goodbye');
      return take(key, lines);
    },
  };
}
