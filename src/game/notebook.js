import { QUESTIONS, CLUES, NOTEBOOK } from '../data/clues.js';
import { BAG_TEXT, NOTE_TEXT } from '../data/items.js';
import { LEAD_PAGE } from '../data/leads.js';

// The notebook's pages, worked out from what the player has found. Pure: the screen is
// src/ui/notebook.js. Also the list of clues found, in the order they were found.

const fill = (text, vals) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in vals ? String(vals[k]) : m));
const list = (v) => (Array.isArray(v) ? v : v && typeof v[Symbol.iterator] === 'function' ? [...v] : []);

export const PAGE_IDS = ['questions', 'noticed', 'numbers', 'people', 'bag', 'leads'];

// Headings in their own order. Each opens with its first clue; under it, the clues in the order
// they were found. Nothing says whether there is more to find.
function questionsPage(found, plan) {
  const seen = found.filter((id) => CLUES[id]);
  const planCount = Math.max(0, Math.floor(Number(plan && plan.count) || 0));
  const entries = [];
  for (const q of QUESTIONS) {
    const mine = seen.filter((id) => CLUES[id].q === q.id);
    const hasPlan = q.id === 'one' && planCount > 0;
    if (!mine.length && !hasPlan) continue;
    const notes = mine.map((id) => ({ key: `clue:${id}`, text: CLUES[id].text }));
    if (hasPlan) {
      notes.push({ key: `plan:${planCount}`, text: fill(NOTEBOOK.plan, { count: planCount, need: plan.need ?? '?' }), plan: true });
      if (plan.tomorrow) notes.push({ key: 'plan:tomorrow', text: NOTEBOOK.planTomorrow, plan: true });
    }
    entries.push({ key: `q:${q.id}`, kind: 'question', ask: q.ask, notes });
  }
  // The newest is the last clue found (the plan only counts when there is no clue after it).
  const last = seen[seen.length - 1];
  return { id: 'questions', tab: NOTEBOOK.questions, entries, empty: NOTEBOOK.empty, newest: last ? `clue:${last}` : '' };
}

function simplePage(id, tab, entries, empty) {
  return { id, tab, entries, empty, newest: entries.length ? entries[entries.length - 1].key : '' };
}

export function buildNotebook({ clues = [], noticed = [], numbers = [], people = [], bag = [], plan = null, credits = null, leads = [] } = {}) {
  const found = list(clues);
  const noticedEntries = list(noticed)
    .filter((n) => n && (n.name || n.text))
    .map((n, i) => ({ key: `noticed:${n.id || n.name || i}`, kind: 'noticed', name: String(n.name || ''), text: String(n.text || '') }));
  const numberEntries = list(numbers)
    .filter((n) => n && n.digits)
    .map((n) => ({ key: `number:${n.digits}`, kind: 'number', digits: String(n.digits), name: String(n.name || '') }));
  const peopleEntries = list(people)
    .filter((p) => p && p.name)
    .map((p) => ({ key: `person:${p.name}:${list(p.facts).length}`, kind: 'person', name: String(p.name), facts: list(p.facts).map(String) }));
  const bagEntries = list(bag)
    .filter((b) => b && b.name && (b.n ?? 1) > 0)
    .map((b) => ({
      key: `bag:${b.id || b.name}`,
      kind: 'item',
      name: String(b.name),
      n: b.n ?? 1,
      count: (b.n ?? 1) > 1 ? fill(BAG_TEXT.many, { n: b.n }) : '',
      note: String(b.note || ''),
    }));
  const bagPage = simplePage('bag', NOTEBOOK.bag, bagEntries, BAG_TEXT.empty);
  bagPage.newest = ''; // the bag is in the items' order, so its last line is not the newest
  const c = Math.floor(Number(credits));
  if (credits != null && Number.isFinite(c)) bagPage.head = c === 1 ? BAG_TEXT.oneCredit : fill(BAG_TEXT.credits, { n: c });
  return [
    questionsPage(found, plan),
    simplePage('noticed', NOTEBOOK.noticed, noticedEntries, NOTE_TEXT.noNoticed),
    simplePage('numbers', NOTEBOOK.numbers, numberEntries, NOTE_TEXT.noNumbers),
    simplePage('people', NOTEBOOK.people, peopleEntries, NOTE_TEXT.noPeople),
    bagPage,
    simplePage('leads', LEAD_PAGE.tab, list(leads).map((l) => ({ key: `lead:${l.id}:${l.done ? 1 : 0}`, kind: 'lead', text: String(l.text || ''), done: !!l.done })), LEAD_PAGE.empty),
  ];
}

// The clues found in this game, in order. add() answers what changed, for the line on screen.
export function trackClues() {
  const found = [];
  const set = new Set();
  return {
    get found() {
      return found.slice();
    },
    add(id) {
      const clue = CLUES[id];
      if (!clue || set.has(id)) return null;
      const newQuestion = !found.some((f) => CLUES[f].q === clue.q);
      set.add(id);
      found.push(id);
      const q = QUESTIONS.find((x) => x.id === clue.q);
      return { isNew: true, newQuestion, question: q ? q.ask : '', text: clue.text };
    },
    has: (id) => set.has(id),
    reset() {
      found.length = 0;
      set.clear();
    },
    // How deep the player has gone: the deepest clue found (0 for none).
    depth: () => found.reduce((d, id) => Math.max(d, CLUES[id].depth || 1), 0),
  };
}
