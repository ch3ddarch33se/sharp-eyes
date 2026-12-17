import { createChooser } from './chooser.js';
import { createNotebook } from './notebook.js';
import { createPhone } from './phone.js';
import { buildNotebook, trackClues } from '../game/notebook.js';
import { createBag } from '../game/bag.js';
import { createInventory } from './inventory.js';
import { createComfort } from '../game/comfort.js';
import { USES, INVENTORY_TEXT, BAG_TEXT as PURSE } from '../data/items.js';
import { CALM_TEXT } from '../data/vendors.js';
import { createJobs } from '../game/jobs.js';
import { createLeads } from '../game/leads.js';
import { BOX_NUMBERS } from '../game/phones.js';
import { CLUES, NOTEBOOK } from '../data/clues.js';
import { CASE } from '../data/leads.js';
import { NOTE_OF, NOTE_PEOPLE } from '../data/memory.js';
import { STRANGER_KINDS } from '../data/dialogue/city2.js';
import { BOX_IN_NOTEBOOK } from '../data/phones.js';

// Everything the player comes by in one game, and what opens to show it: the notebook with its
// clues and telephone numbers, the bag, the telephone, the short lists, the odd job they have
// taken, and the small things the city remembers (flags). src/main.js owns one of these; the
// city reaches it through `things.io` (the list of what a place may do is in src/scenes/city.js).
//
//   game: { hud, sound, bindings, my, memory, rng,
//           say(text, speaker)          one caption
//           canOpen() hold() back()     may something open now; let the mouse go; give it back
//           wait({ text, minutes, then })   the dark, and time going by
//           suspect(n, why)  talkTo(character, opts)  ringBox(id)  status()  noticed()
//           nameOf(person)  }           how the notebook calls somebody
//
// Everything here is forgotten when a new game starts: reset().

const KNOWN_FIRST = 12; // people on the notebook's page: the ones who know the most interesting things

export function createThings(root, game) {
  const { hud, sound, bindings, my, memory, rng = Math.random } = game;
  const chooser = createChooser(root);
  const notebook = createNotebook(root);
  const inventory = createInventory(root);
  const comfort = createComfort({ steps: CALM_TEXT.steps });
  const uses = new Map(); // item id -> how often it has been used
  const clues = trackClues();
  const bag = createBag();
  const jobs = createJobs({ rng });
  const leads = createLeads();
  const numbers = new Map(); // digits -> whose it is ('' until it has been called)
  const flags = new Map();
  const agreed = new Set(); // who has promised to turn back tomorrow
  let planDay = 0; // the day the last one needed said yes
  const listeners = new Set();
  const say = (text, speaker) => text && game.say(text, speaker);

  // --- Remembering ---
  function flag(name, value) {
    if (value === undefined) return flags.get(name);
    if (value === null) flags.delete(name);
    else flags.set(name, value);
    for (const fn of listeners) fn(name, value);
    return value;
  }

  // A clue goes into the notebook once. -> whether it was new
  function clue(id) {
    const r = clues.add(id);
    if (!r) return false;
    sound.pageTurn?.();
    hud.toast(NOTEBOOK.found, 2600);
    if (id === 'bronze.number') flag('knows4001', true);
    return true;
  }
  // The clue that goes with a thing that can be noticed (src/data/world.js), if it has one.
  function clueOfThing(thing) {
    const id = Object.keys(CLUES).find((k) => CLUES[k].thing === thing);
    return id ? clue(id) : false;
  }

  function number(digits, name = '') {
    const d = String(digits || '').replace(/\D/g, '').slice(0, 4);
    if (d.length !== 4) return false;
    const had = numbers.has(d);
    if (name || !had) numbers.set(d, name || numbers.get(d) || '');
    if (!had && !phone.isOpen) hud.toast(`${NOTEBOOK.numbers}: ${d}`);
    return !had;
  }

  function remember(person, fact) {
    if (!person) return false;
    return memory.learn(person, fact, { day: my.day, minutes: my.minutes });
  }

  // --- Things that open ---
  // The list goes first, then the mouse comes back, unless what was picked opened something else.
  function choose(o = {}) {
    if (!game.canOpen()) return false;
    game.hold();
    sound.paper?.();
    const pick = o.onPick;
    chooser.open({
      ...o,
      keys: o.keys || INVENTORY_TEXT.shopKeys,
      onPick(id) {
        if (pick) pick(id);
        game.back();
      },
    });
    return true;
  }

  // How the notebook puts what somebody saw the player do. Only what they saw themselves: who
  // has told whom is for the player to find out.
  function peoplePage() {
    const list = [];
    for (const { person, facts } of memory.people()) {
      const own = facts.filter((f) => f.hops === 0 && NOTE_OF[f.fact] && f.fact !== 'talked');
      if (!own.length) continue;
      const name = game.nameOf(person);
      if (name) list.push({ name, facts: own.map((f) => NOTE_OF[f.fact]), at: own[0].day * 1440 + own[0].minutes });
    }
    list.sort((a, b) => b.facts.length - a.facts.length || b.at - a.at);
    const more = list.length - KNOWN_FIRST;
    const page = list.slice(0, KNOWN_FIRST);
    if (more > 0) page.push({ name: NOTE_PEOPLE.more.replace('{n}', String(more)), facts: [NOTE_PEOPLE.moreFacts] });
    return page;
  }

  function openNotebook(page = 'questions') {
    if (notebook.isOpen) return void notebook.close();
    if (!game.canOpen()) return;
    game.hold();
    sound.pageTurn?.();
    notebook.open({
      data: buildNotebook({
        clues: clues.found,
        noticed: game.noticed(),
        numbers: [...numbers].map(([digits, name]) => ({ digits, name })),
        people: peoplePage(),
        bag: bag.list(),
        credits: my.credits,
        leads: leads.list(),
        plan: { count: agreed.size, need: PLAN_NEEDS, tomorrow: agreed.size >= PLAN_NEEDS },
      }),
      page,
      keys: `${bindings.label('notes')} / Esc`,
      onClose: () => game.back(),
    });
  }

  // --- The inventory ---
  const purse = () => (my.credits === 1 ? PURSE.oneCredit : PURSE.credits.replace('{n}', my.credits));

  // Calmer, or less so. What there is to say about it waits until the inventory is shut.
  let felt = '';
  function soothe(n) {
    const r = comfort.soothe(n);
    if (r.text) felt = r.text;
    game.calm?.(r);
    return r;
  }

  // Do the one thing that can be done with it. -> what happened
  function useItem(id) {
    const u = USES[id];
    if (!u || !bag.has(id)) return '';
    const times = uses.get(id) || 0;
    if (u.wear) {
      const on = comfort.toggle(u.wear, id);
      sound.click?.();
      game.worn?.();
      if (!on) return u.done;
    } else sound.rustle?.();
    uses.set(id, times + 1);
    if (u.gone) bag.take(id);
    if (u.ease) my.suspect(-u.ease);
    let text = u.says[times % u.says.length];
    if (u.forget && game.forget?.()) text += ` ${CALM_TEXT.forgot}`;
    // A thing that is kept makes its difference once a day, or it would be free.
    const once = u.gone || usedOn.get(id) !== my.day;
    usedOn.set(id, my.day);
    if (u.calm && once) soothe(u.calm);
    return text;
  }
  const usedOn = new Map(); // item id -> the day it was last used

  function openInventory() {
    if (inventory.isOpen) return void inventory.close();
    if (!game.canOpen()) return;
    game.hold();
    sound.rustle?.();
    inventory.open({
      text: INVENTORY_TEXT,
      credits: purse,
      keys: INVENTORY_TEXT.keys.replace('{keys}', `${bindings.label('use')} / Esc`),
      items: () =>
        bag.list().map((it) => {
          const u = USES[it.id];
          const on = comfort.isWorn(it.id);
          return { ...it, on, action: u ? (on ? u.off : u.label) : '' };
        }),
      onUse: useItem,
      onClose() {
        game.back();
        say(felt);
        felt = '';
      },
    });
  }
  // Gone from the bag, gone from the head: somebody took it, or it was given away.
  bag.onChange(() => {
    for (const [id, u] of Object.entries(USES)) {
      if (u.wear && comfort.isWorn(id) && !bag.has(id)) {
        comfort.toggle(u.wear, id);
        game.worn?.();
      }
    }
  });

  // --- The telephone ---
  const phone = createPhone(root, {
    sound,
    rng,
    io: {
      minutes: () => my.minutes,
      day: () => my.day,
      status: () => game.status(),
      flag,
      clue,
      number(digits, name) {
        if (name) leads.called(digits); // somebody answered
        return number(digits, name);
      },
      suspect: (n, why) => game.suspect(n, why),
      ringBox: (id) => game.ringBox?.(id),
      talk: (character, { place = 'phone', name = '' } = {}) =>
        game.talkTo(character, { place: character === 'stranger' ? STRANGER_KINDS[Math.floor(rng() * STRANGER_KINDS.length) % STRANGER_KINDS.length] : place, name }),
    },
  });
  // A box's receiver is lifted: `incoming` is somebody who was ringing it.
  function openPhone(id, { name = '', incoming = null } = {}) {
    if (!game.canOpen()) return false;
    game.hold();
    if (BOX_NUMBERS[id]) number(BOX_NUMBERS[id], BOX_IN_NOTEBOOK.replace('{place}', name));
    phone.open({
      id,
      name,
      incoming,
      onClose: ({ handedTo }) => {
        if (!handedTo) game.back();
      },
    });
    return true;
  }

  // --- The odd jobs ---
  function give(ids = []) {
    for (const id of ids) bag.add(id);
  }
  function takeBack(ids = []) {
    for (const id of ids) if (bag.has(id)) bag.take(id);
  }
  // Carry out what the job rules answered.
  function carryOut(r) {
    if (!r) return;
    if (r.choose) {
      choose({ ...r.choose, onPick: (id) => id && carryOut(jobs.answer(id)) });
      return;
    }
    const after = () => {
      takeBack(r.takes);
      if (r.pay) {
        my.earn(r.pay);
        sound.coins?.(3);
      }
      say(r.line);
    };
    if (r.wait) game.wait({ ...r.wait, then: after });
    else after();
  }
  const jobAt = (spot, at = {}) => jobs.label(spot, at);
  function doJob(spot, at = {}) {
    carryOut(jobs.at(spot, my.minutes, { bag, lit: flag('rows:lit') || null, ...at }));
  }
  function openBoard() {
    choose({
      ...jobs.boardChoice(my.day),
      onPick(id) {
        if (!id) return;
        if (id === 'drop') {
          carryOut(jobs.drop());
          return;
        }
        const r = jobs.take(id);
        if (r.ok) give(r.gives);
        say(r.line);
        if (r.ok) flag('job', id);
      },
    });
  }

  // --- Things to look into (src/data/leads.js) ---
  // -> whether it began (it does not twice). `quiet`: whoever calls says the line themselves.
  function leadStart(id, { quiet = false, speaker = '' } = {}) {
    const r = leads.start(id);
    if (!r) return false;
    give(r.gives);
    if (!quiet) say(r.line, speaker);
    sound.paper?.();
    if (r.number) number(r.number);
    return true;
  }
  function leadUse(spot) {
    const r = leads.at(spot, { bag });
    if (!r) return false;
    takeBack(r.takes);
    give(r.gives);
    if (r.pay) {
      my.earn(r.pay);
      sound.coins?.(3);
    }
    say(r.line);
    return !!r.done;
  }
  // The case in the passage: what is left to buy.
  function leadShop(from) {
    const goods = leads.forSale(from);
    if (goods.every((g) => g.sold)) return void say(CASE.none, CASE.speaker);
    choose({
      title: CASE.title,
      lines: CASE.lines,
      options: goods.map((g) => ({
        id: g.id,
        label: g.ask,
        note: g.pays ? CASE.free : CASE.price.replace('{n}', String(g.price)),
        off: g.sold ? CASE.had : my.credits < g.price ? CASE.poor : '',
      })),
      onPick(id) {
        const g = goods.find((q) => q.id === id);
        if (!g || g.sold || (g.price && !my.spend(g.price))) return;
        leadStart(id, { speaker: CASE.speaker });
      },
    });
  }

  // --- The plan: people who will turn back with you on the same clean loop ---
  function agree(person) {
    if (!person || agreed.has(person)) return agreed.size;
    agreed.add(person);
    if (agreed.size === PLAN_NEEDS) planDay = my.day;
    clue('one.plan');
    return agreed.size;
  }

  const open = () => (chooser.isOpen ? chooser : notebook.isOpen ? notebook : inventory.isOpen ? inventory : phone.isOpen ? phone : null);

  const things = {
    bag,
    clues,
    jobs,
    leads,
    leadStart,
    phone,
    chooser,
    notebook,
    numbers,
    flag,
    onFlag(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    clue,
    clueOfThing,
    number,
    agree,
    get agreed() {
      return agreed.size;
    },
    // Enough of them, and it is the next morning or later.
    planReady: (day) => planDay > 0 && day > planDay,
    openNotebook,
    openInventory,
    inventory,
    comfort,
    useItem,
    get isOpen() {
      return !!open();
    },
    // Whatever is open shuts. -> whether there was anything
    close() {
      const o = open();
      if (!o) return false;
      o.close();
      return true;
    },
    // The use key while one of them is open. -> whether it was theirs
    use(code = '') {
      if (chooser.isOpen) chooser.pick();
      else if (notebook.isOpen) notebook.close();
      else if (inventory.isOpen) {
        // Enter and a click are for the thing that is marked; the key that opened it shuts it.
        if (code === 'Enter') inventory.use();
        else if (code !== 'Mouse0') inventory.close();
      }
      else return phone.isOpen;
      return true;
    },
    // What a place in the city may call (see src/scenes/city.js).
    io: {
      clue,
      number,
      choose,
      wait: (o) => game.wait(o),
      bag,
      earn: (n) => my.earn(n),
      flag,
      remember,
      phone: openPhone,
      status: () => game.status(),
      jobAt,
      doJob,
      jobs: openBoard,
      leadAt: (spot) => leads.label(spot),
      leadUse,
      leadStart,
      leadShop,
      leadState: (id) => leads.state(id),
      agreed: () => agreed.size,
    },
    // -> what the morning feels like, if there is anything to say about it
    newDay(day) {
      jobs.newDay(day);
      const voice = bag.has('bedVoice');
      const r = comfort.night(voice);
      game.calm?.({ ...r, content: false }); // the caller sees to that: it is dark
      return voice ? CALM_TEXT.voice : r.text;
    },
    reset() {
      things.close();
      clues.reset();
      bag.reset();
      comfort.reset();
      uses.clear();
      usedOn.clear();
      felt = '';
      game.worn?.();
      jobs.reset();
      leads.reset();
      numbers.clear();
      flags.clear();
      agreed.clear();
      planDay = 0;
    },
  };
  return things;
}

// How many have to turn back together before it shows (src/data/clues.js: five percent).
export const PLAN_NEEDS = 5;
