import { LEADS } from '../data/leads.js';

// The things to look into (src/data/leads.js): which are open, which step each is at, and what is
// done. Any number can be open at once, in any order. Pure: it answers with what should happen
// (captions, items, credits) and the caller does it.

const BY_ID = new Map(LEADS.map((l) => [l.id, l]));
export const LEAD_IDS = [...BY_ID.keys()];

export function createLeads() {
  const open = new Map(); // id -> the step it is at, in the order they began
  const done = []; // ids, in the order they were finished

  const stepAt = (spot) => {
    for (const [id, i] of open) if (BY_ID.get(id).steps[i]?.spot === spot) return { lead: BY_ID.get(id), i };
    return null;
  };

  function finish(lead) {
    open.delete(lead.id);
    done.push(lead.id);
  }

  return {
    // Begin one. -> null when there is none, or it has begun already
    start(id) {
      const l = BY_ID.get(id);
      if (!l || open.has(id) || done.includes(id)) return null;
      open.set(id, 0);
      return { id, line: l.tells, gives: (l.gives || []).slice(), number: l.number || '' };
    },
    state: (id) => (done.includes(id) ? 'done' : open.has(id) ? 'open' : 'new'),
    // What the prompt says at a spot now ('' when nothing open is there).
    label(spot) {
      const at = stepAt(spot);
      return (at && at.lead.steps[at.i].label) || '';
    },
    // The spot was used. `bag.has(id)` says what the player carries.
    at(spot, { bag } = {}) {
      const at = stepAt(spot);
      if (!at) return null;
      const { lead, i } = at;
      const s = lead.steps[i];
      if (s.needs && !bag?.has?.(s.needs)) return { id: lead.id, line: s.needLine || '' };
      if (i + 1 < lead.steps.length) {
        open.set(lead.id, i + 1);
        return { id: lead.id, line: s.line || '' };
      }
      finish(lead);
      return { id: lead.id, done: true, line: lead.line || s.line || '', takes: (lead.takes || []).slice(), gives: (lead.ends || []).slice(), pay: lead.pay || 0 };
    },
    // A number was dialled.
    called(digits) {
      for (const id of [...open.keys()]) {
        if (BY_ID.get(id).calls !== digits) continue;
        finish(BY_ID.get(id));
        return { id, done: true };
      }
      return null;
    },
    // What somebody has for sale, in the order of the file.
    forSale: (from) => LEADS.filter((l) => l.from === from).map((l) => ({ id: l.id, ask: l.ask, price: l.price || 0, pays: !!l.pay, sold: open.has(l.id) || done.includes(l.id) })),
    // For the wristband: the newest two.
    band: () => [...open.keys()].reverse().slice(0, 2).map((id) => BY_ID.get(id).band),
    // For the notebook: what is open first, the newest on top; then what was there.
    list: () => [
      ...[...open.keys()].reverse().map((id) => ({ id, text: BY_ID.get(id).note, done: false })),
      ...done.slice().reverse().map((id) => ({ id, text: BY_ID.get(id).after, done: true })),
    ],
    reset() {
      open.clear();
      done.length = 0;
    },
  };
}
