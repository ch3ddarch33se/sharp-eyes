import * as THREE from 'three';
import { buildHome, drawPeephole, drawChildDrawing } from './props/homeSet.js';
import { drawTaxBill } from './props/kitchenSet.js';
import { createMom, createVisitors } from './props/homePeople.js';
import { ALONE_WAKE, ALONE_BOX } from '../data/who.js';
import {
  HOME_OBJECTIVE, HOME_PROMPTS, HOME_REMINDERS, HOME_LINES, HOME_CLOCK, LOW_LINES, MOM, MOM_WAKE, MOM_CHAT,
  MOM_SHOUT, MOM_NOTES, PHONE, SLIP, SLIP_ARRIVES, OUTSIDE, DOOR, BOX_LINES, JAR_LINES,
} from '../data/home.js';
import { makeMover, createInteractables, createStepper, clamp, smooth } from './sceneKit.js';
import { HOURS, weekday, weekdayName, clockText, darkness, partOfDay } from '../game/week.js';

// The player's own flat, where each day begins. Nothing here has to be done: the bed always
// lets you sleep, the front door always lets you out, and everything else is there to be
// fiddled with as often as you like.
//
// start({ mode: 'wake' | 'home', day, bill: { line, note } | null, walked, rested, nap, summary })
//   'wake'  in bed: the view opens from black looking at the ceiling, sits up and stands by
//           itself in about 2.5 s (interact() skips it), then the player is free.
//   'home'  just inside the front door, back from the street.
//   rested  after the Wellness Centre: the pale square has been painted over and the chair
//           faces the wall. Nobody mentions it.
//   nap     woke from a nap the same day (no helper line; Mom, if in, says so).
//   summary what life.endDay() returned for last night, or null: Mom's first line comes from it.
// ctx.life (src/game/life.js) is read every frame for the time, the day, strikes and credits.
// Without it the flat behaves as seven in the morning on a Monday.
// call(id): something from CALLS in life.js is due while the player is at home.
// Events: 'awake' (the wake-up is over, played or skipped), 'leave' (out of the front door),
// 'sleep' (asleep: the screen is left black for the caller, who starts the next day or the
// rest of this one), 'escorted' (the grey coats are walking the player to the walk).

const WAKE = { blink: 0.7, sit0: 0.9, sit1: 1.6, stand1: 2.5 };
const SLEEP = { lie: 0.9, fade: 1.2 };
const LEAVE = 0.8; // the front door's swing before 'leave'
const PEEK = 1.4; // a look under the bed: down and back up
const EYE = 1.6;
const DOOR_RATE = 2.2; // doors, fridge and wardrobe: fraction of a full swing per second
const LIGHT = { on: 2.7, off: 0.75, sunOn: 0.8, sunOff: 0.35 };

// Lines from a list in turn, so the same one never comes twice running.
function turns(list) {
  let i = -1;
  return () => {
    i = (i + 1) % list.length;
    return list[i];
  };
}

const NOON = 12 * 60;
const KNOCKS = {
  walk1: { every: 6, count: 2, gone: 14 }, // knocks, then goes away
  walk2: { every: 5, count: 3, gone: 22 },
  walk3: { every: 5, count: 99, key: 20 }, // pounds, and then they let themselves in
};
const LINE_SECS = 2.6; // how long each line at the door is given before the next thing
const RING_FOR = 25; // the telephone rings this long at most
const RING_EVERY = 3.2;

// Is Mom at home? Until half past nine and from half past five on a weekday; all weekend.
export function momHome(minutes, day) {
  if (weekday(day) >= 5) return true;
  const m = Number(minutes) || 0;
  return m < 9 * 60 + 30 || m >= 17 * 60 + 30;
}

// What the bed offers at this time of day.
export function bedPrompt(minutes) {
  const m = Number(minutes) || 0;
  if (m >= HOURS.bedtime) return HOME_PROMPTS.bedNight;
  return m < NOON ? HOME_PROMPTS.bedMorning : HOME_PROMPTS.bedNap;
}

// Which of Mom's morning lists fits what happened yesterday. Worst news first.
export function wakeKey(summary, { day = 1, nap = false } = {}) {
  if (nap) return 'nap';
  const s = summary && typeof summary === 'object' ? summary : null;
  const missed = (s && Array.isArray(s.missed)) ? s.missed : [];
  if (s && s.strike && s.strikes >= 2) return 'strike2';
  if (s && s.strike) return 'strike1';
  if (missed.includes('work')) return 'missedWork';
  if (missed.includes('walk')) return 'missedWalk';
  if (s && Array.isArray(s.late) && s.late.length) return 'late';
  if (weekday(day) >= 5) return 'weekend';
  return s ? 'weekday' : 'first';
}

// {Day} is the weekday as a word, {DAY} the same in capitals, {n} a number.
export function fill(text, { day = 1, n = 0 } = {}) {
  const DAY = weekdayName(day);
  const Day = DAY.charAt(0) + DAY.slice(1).toLowerCase();
  return String(text).replaceAll('{DAY}', DAY).replaceAll('{Day}', Day).replaceAll('{n}', String(n));
}

export function createHome(ctx) {
  const alone = () => life()?.role === 'adult'; // nobody else lives here
  const { view, controls, hud, captions } = ctx;
  const sound = ctx.sound || {};
  const reader = ctx.reader || null;
  const rng = typeof ctx.rng === 'function' ? ctx.rng : Math.random;
  let lifeOverride = null; // for tests and the debug hook
  const life = () => lifeOverride || ctx.life || null;
  // What the flat needs from the day, with a quiet Monday morning when nobody says.
  const minutesNow = () => {
    const l = life();
    return l && Number.isFinite(l.minutes) ? l.minutes : HOURS.wake;
  };
  let startDay = 1;
  const dayNow = () => {
    const l = life();
    return l && Number.isFinite(l.day) ? l.day : startDay;
  };
  const strikesNow = () => Number(life()?.strikes) || 0;
  const creditsNow = () => {
    const l = life();
    return l && Number.isFinite(l.credits) ? l.credits : 20;
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e9e6df');
  const hemi = new THREE.HemisphereLight('#ffffff', '#f1ece2', LIGHT.on);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3df', LIGHT.sunOn); // through the bedroom window
  sun.position.set(5, 3, -0.6);
  scene.add(sun);

  const set = buildHome({ clock: HOME_CLOCK });
  scene.add(set.group);
  const A = set.anchors;
  const mom = createMom({ spots: { sink: A.momSink, table: A.momTable }, rng });
  scene.add(mom.group);
  const visitors = createVisitors({ step: A.step });
  scene.add(visitors.group);

  const listeners = { awake: new Set(), leave: new Set(), sleep: new Set(), escorted: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  // Mom's share of the floor moves with her; the mover reads it live.
  const constrainMove = makeMover(set.walkable, [...set.colliders, mom.collider], 0.28);
  // Only what can be seen from here: nothing in the other room through the wall.
  const things = createInteractables({
    view,
    hud,
    clear: (it) => {
      const eye = view.camera.position;
      return set.clearLine(eye.x, eye.y, eye.z, it.pos.x, it.pos.y, it.pos.z);
    },
  });
  const steps = createStepper(controls, () => sound.footstep?.({ soft: true }));
  const say = (text) => {
    if (text) captions.caption({ kind: 'narration', text });
  };
  const speak = (speaker, text) => {
    if (text) captions.caption({ kind: 'dialogue', speaker, text: fill(text, { day: dayNow() }) });
  };
  // Whatever Mom says out loud she has said: it is there the next time you talk to her, and if you
  // are talking to her already it is simply her next line.
  const momSays = (text) => {
    if (!text) return;
    const words = fill(text, { day: dayNow() });
    if (!ctx.said?.('mom', words)) speak(MOM, words);
  };
  const hint = (text) => {
    if (text) captions.caption({ kind: 'hint', text });
  };

  // Lines keep their place across days, so a new morning does not start the lists over.
  const next = {};
  for (const [key, list] of Object.entries(HOME_LINES)) next[key] = turns(list);
  const nextReminder = turns(HOME_REMINDERS);
  const nextLow = {};
  for (const [key, list] of Object.entries(LOW_LINES)) nextLow[key] = turns(list);
  const nextWake = {};
  for (const [key, list] of Object.entries(MOM_WAKE)) nextWake[key] = turns(list);
  const nextChat = turns(MOM_CHAT);
  const nextShout = { school1: turns(MOM_SHOUT.school1), school2: turns(MOM_SHOUT.school2), phone: turns(MOM_SHOUT.phone) };
  const nextCall = { work1: turns(PHONE.work1), schoolMissed: turns(PHONE.schoolMissed), workMissed: turns(PHONE.workMissed) };
  const nextDead = turns(PHONE.dead);
  const nextStopped = turns(PHONE.stopped);
  const nextGone = turns(DOOR.gone);
  const nextOutside = { dusk: turns(OUTSIDE.dusk), curfew: turns(OUTSIDE.curfew) };
  const nextAlone = {};
  for (const [key, list] of Object.entries(ALONE_WAKE)) nextAlone[key] = turns(list);
  const nextBox = turns(BOX_LINES);
  const nextAloneBox = turns(ALONE_BOX);
  const nextJar = turns(JAR_LINES);

  // What is open, on or happening.
  const open = { front: 0, side: 0, fridge: 0, wardrobe: 0 }; // shown, 0..1
  const want = { front: 0, side: 0, fridge: 0, wardrobe: 0 }; // where each is going
  let tapOn = false;
  let lightOn = true;
  let wake = -1; // seconds into the wake-up, or -1
  let sleeping = -1;
  let leaving = -1;
  let peek = -1;
  const uses = { wardrobe: 0, underBed: 0 };
  let tick = 0;
  let objectiveUp = false;
  let bill = null;
  let rested = false;
  let billCanvas = null;
  const lieFrom = { x: 0, z: 0, eye: EYE, yaw: 0, pitch: 0 };
  let wakeLine = ''; // what Mom says once you are up
  let shownMinute = -1;
  let duskLit = false;
  let slipOn = false;
  // The telephone: { caller, lines, left, ring } while it rings, else null.
  let phone = null;
  // Somebody at the door: { id, who, odd, t, knocks, phase: 'knock'|'key'|'talk', left }.
  let visit = null;
  let lastCaller = ''; // walk2 is the same one as walk1
  let peepCanvas = null;
  let drawingCanvas = null;

  const busy = () => wake >= 0 || sleeping >= 0 || leaving >= 0 || peek >= 0 || (visit && visit.phase !== 'knock');
  const readerOpen = () => !!(reader && reader.isOpen);

  function hold(on) {
    controls.canMove = !on;
    controls.frozen = on;
  }

  // Put the view at a pose, eye height included.
  function pose(p) {
    controls.eye = p.eye;
    controls.setPose({ x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch });
  }
  const mix = (a, b, k) => a + (b - a) * k;
  const at = { x: 0, z: 0, eye: EYE, yaw: 0, pitch: 0 };
  function posePart(a, b, k) {
    at.x = mix(a.x, b.x, k);
    at.z = mix(a.z, b.z, k);
    at.eye = mix(a.eye, b.eye, k);
    at.yaw = mix(a.yaw, b.yaw, k);
    at.pitch = mix(a.pitch, b.pitch, k);
    pose(at);
  }

  function clearObjective() {
    if (!objectiveUp) return;
    objectiveUp = false;
    hud.setObjective('');
  }

  // --- The things -------------------------------------------------------------------------------
  function readBill() {
    if (!reader) return;
    sound.paper?.();
    if (bill) {
      billCanvas = drawTaxBill({ taxLine: bill.line, momNote: bill.note }, billCanvas);
      reader.open({ kind: 'paper', canvas: billCanvas, onClose: () => say(next.bill()) });
    } else {
      reader.open({ kind: 'note', lines: nextReminder() });
    }
  }

  const THINGS = {
    bed: {
      pos: A.bed,
      radius: 2.4,
      minDot: 0.82,
      label: () => bedPrompt(minutesNow()),
      use() {
        clearObjective();
        if (tapOn) toggleTap(); // nobody leaves a tap running
        stopPhone(false);
        lieFrom.x = controls.x;
        lieFrom.z = controls.z;
        lieFrom.eye = controls.eye;
        lieFrom.yaw = controls.yaw;
        lieFrom.pitch = controls.pitch;
        sleeping = 0;
        hold(true);
        things.update(false);
      },
    },
    frontDoor: {
      pos: A.frontDoor,
      radius: 2.2,
      minDot: 0.84,
      label: () => (visit ? HOME_PROMPTS.openDoor : HOME_PROMPTS.leave),
      use() {
        if (visit) {
          openForVisitor();
          return;
        }
        clearObjective();
        stopPhone(false);
        leaving = 0;
        controls.canMove = false;
        sound.creak?.();
        hud.setBandVisible(true); // off the charger on the way out
        things.update(false);
      },
    },
    bill: {
      pos: A.bill,
      radius: 2.6,
      minDot: 0.88,
      label: () => (bill ? HOME_PROMPTS.bill : HOME_PROMPTS.note),
      enabled: () => want.fridge === 0 && open.fridge < 0.05,
      use: readBill,
    },
    fridge: {
      pos: A.fridge,
      radius: 2.2,
      minDot: 0.88,
      label: () => (want.fridge ? HOME_PROMPTS.fridgeClose : HOME_PROMPTS.fridgeOpen),
      use() {
        want.fridge = want.fridge ? 0 : 1;
        if (want.fridge) {
          sound.click?.();
          say(next.fridge());
        } else sound.doorShut?.();
      },
    },
    radio: {
      pos: A.radio,
      radius: 2.2,
      minDot: 0.9,
      label: HOME_PROMPTS.radio,
      use() {
        sound.click?.();
        sound.nextStation?.();
        say(next.radio());
      },
    },
    wardrobe: {
      pos: A.wardrobe,
      radius: 2.4,
      minDot: 0.85,
      label: () => (want.wardrobe ? HOME_PROMPTS.wardrobeClose : HOME_PROMPTS.wardrobeOpen),
      use() {
        want.wardrobe = want.wardrobe ? 0 : 1;
        if (!want.wardrobe) {
          sound.doorShut?.();
          return;
        }
        uses.wardrobe += 1;
        // Now and then, one coat more than you own. Changed only while the doors are shut.
        const odd = uses.wardrobe % 4 === 3;
        set.setOddCoat(odd);
        sound.creak?.();
        if (odd) sound.whisper?.();
        say(odd ? next.wardrobeOdd() : next.wardrobe());
      },
    },
    sideDoor: {
      pos: A.sideDoor,
      radius: 2.2,
      minDot: 0.88,
      label: () => (want.side ? HOME_PROMPTS.doorClose : HOME_PROMPTS.doorOpen),
      use() {
        want.side = want.side ? 0 : 1;
        if (want.side) {
          sound.creak?.();
          say(next.door());
        } else sound.doorShut?.();
      },
    },
    window: {
      pos: A.window,
      radius: 2.8,
      minDot: 0.85,
      label: HOME_PROMPTS.window,
      use: () => say(next.window()),
    },
    tap: {
      pos: A.tap,
      radius: 1.9,
      minDot: 0.9,
      label: () => (tapOn ? HOME_PROMPTS.tapOff : HOME_PROMPTS.tapOn),
      use: () => toggleTap(),
    },
    square: {
      pos: A.square,
      radius: 2.8,
      minDot: 0.88,
      label: HOME_PROMPTS.square,
      use: () => say(rested ? next.squareRested() : next.square()),
    },
    underBed: {
      pos: A.underBed,
      radius: 2.0,
      minDot: 0.9,
      label: HOME_PROMPTS.underBed,
      use() {
        uses.underBed += 1;
        peek = 0;
        hold(true);
        things.update(false);
        say(uses.underBed % 3 === 0 ? next.underBedFound() : next.underBed());
      },
    },
    lightSwitch: {
      pos: A.lightSwitch,
      radius: 1.9,
      minDot: 0.93,
      label: () => (lightOn ? HOME_PROMPTS.lightOff : HOME_PROMPTS.lightOn),
      use() {
        lightOn = !lightOn;
        sound.click?.();
        applyLight();
        say(lightOn ? next.lightOn() : next.lightOff());
      },
    },
    peephole: {
      pos: A.peephole,
      radius: 1.8,
      minDot: 0.93,
      bonus: 0.05,
      label: HOME_PROMPTS.peephole,
      enabled: () => !!visit && visit.phase === 'knock',
      use: peep,
    },
    phone: {
      pos: A.phone,
      radius: 2.0,
      minDot: 0.88,
      label: () => (phone ? HOME_PROMPTS.phoneAnswer : HOME_PROMPTS.phoneLift),
      use: answerPhone,
    },
    mom: {
      pos: mom.head,
      radius: 2.6,
      minDot: 0.85,
      label: HOME_PROMPTS.mom,
      enabled: () => mom.here,
      use: talkToMom,
    },
    momNote: {
      pos: A.momNote,
      radius: 2.0,
      minDot: 0.88,
      label: HOME_PROMPTS.momNote,
      enabled: () => !mom.here && !alone(),
      use() {
        if (!reader) return;
        sound.paper?.();
        reader.open({ kind: 'note', lines: momNoteLines() });
      },
    },
    box: {
      pos: A.box,
      radius: 2.0,
      minDot: 0.85,
      label: HOME_PROMPTS.box,
      enabled: () => strikesNow() >= 2,
      use: () => say(alone() ? nextAloneBox() : nextBox()),
    },
    jar: {
      pos: A.jar,
      radius: 1.9,
      minDot: 0.9,
      label: HOME_PROMPTS.jar,
      use() {
        sound.coin?.();
        say(fill(nextJar(), { n: creditsNow() }));
      },
    },
    slip: {
      pos: A.slip,
      radius: 2.0,
      minDot: 0.85,
      label: HOME_PROMPTS.slip,
      enabled: () => slipOn,
      use() {
        slipOn = false;
        set.setSlip(false);
        sound.paper?.();
        if (reader) reader.open({ kind: 'note', lines: SLIP });
      },
    },
    // Low down: only somebody crawling is offered these.
    ...lowThing('tally'),
    ...lowThing('oldFloor'),
    ...lowThing('letters'),
    ...lowThing('doorLight'),
    ...lowThing('shoe'),
    drawing: {
      pos: A.drawing,
      radius: 1.7,
      minDot: 0.75,
      low: true,
      label: HOME_PROMPTS.drawing,
      use() {
        sound.paper?.();
        if (!reader) {
          say(nextLow.drawing());
          return;
        }
        drawingCanvas = drawChildDrawing(drawingCanvas);
        reader.open({ kind: 'paper', canvas: drawingCanvas, onClose: () => say(nextLow.drawing()) });
      },
    },
  };

  function lowThing(id) {
    return {
      [id]: {
        pos: A[id],
        radius: 1.7,
        minDot: 0.75,
        low: true,
        label: HOME_PROMPTS[id],
        use: () => say(nextLow[id]()),
      },
    };
  }

  // --- Mom ----------------------------------------------------------------------------------------
  function talkToMom() {
    const about = { person: 'mom', role: 'parent', trust: 3, ...(life()?.moment?.() || {}) };
    if (ctx.talkTo && ctx.talkTo('parent', { place: 'home', about })) return;
    momSays(nextChat());
  }

  // Her note on the table: where she is, then whatever needs saying today.
  function momNoteLines() {
    const day = dayNow();
    const l = life();
    const list = weekday(day) >= 5 ? MOM_NOTES.weekend : MOM_NOTES.workday;
    const lines = [...list[(day - 1) % list.length]];
    if (l && (l.school === 'missed' || l.truant)) lines.push(MOM_NOTES.missedSchool);
    if (l && !l.walked && minutesNow() >= HOURS.walkBell) lines.push(MOM_NOTES.notWalked);
    if (strikesNow() >= 1) lines.push(MOM_NOTES.strikes);
    lines.push('', MOM_NOTES.sign);
    return lines;
  }

  // --- The telephone ------------------------------------------------------------------------------
  function ringPhone(caller, lines) {
    phone = { caller, lines, left: RING_FOR, ring: 0 };
    set.setPhoneLight(true);
  }
  function stopPhone(saySo) {
    if (!phone) return;
    phone = null;
    set.setPhoneLight(false);
    if (saySo) say(nextStopped());
  }
  function answerPhone() {
    sound.phoneUp?.();
    if (!phone) {
      say(nextDead());
      return;
    }
    const { caller, lines } = phone;
    stopPhone(false);
    for (const line of lines) {
      if (caller === 'mom') ctx.said?.('mom', fill(line, { day: dayNow() }));
      speak(PHONE.callers[caller] || caller, line);
    }
  }
  function updatePhone(dt) {
    if (!phone) return;
    phone.ring -= dt;
    phone.left -= dt;
    if (phone.ring <= 0) {
      phone.ring = RING_EVERY;
      sound.ring?.();
    }
    set.setPhoneLight(phone.ring > RING_EVERY * 0.5);
    if (phone.left <= 0) stopPhone(true);
  }

  // --- Somebody at the door -----------------------------------------------------------------------
  function knockAt(id) {
    let who = 'officials';
    if (id !== 'walk3') {
      const one = id === 'walk2' && lastCaller ? lastCaller : rng() < 0.5 ? 'neighbour' : 'observer';
      lastCaller = one;
      who = id === 'walk2' ? `${one}Pair` : one;
    }
    visit = { id, who, odd: id !== 'walk3' && rng() < 0.2, t: 0, knocks: 0, phase: 'knock', left: 0, escort: id === 'walk3' };
    knockOnce();
  }
  function knockOnce() {
    const list = DOOR.knock[visit.id];
    if (visit.id === 'walk3') sound.pound?.();
    else sound.knock?.();
    if (visit.knocks < list.length) hint(list[visit.knocks]);
    visit.knocks += 1;
  }
  function peep() {
    if (!visit) return;
    const v = visit.odd ? 'eye' : visit.who.endsWith('Pair') ? 'pair' : visit.who;
    if (!reader) {
      say(DOOR.peep[v]);
      return;
    }
    peepCanvas = drawPeephole(v, peepCanvas);
    reader.open({ kind: 'paper', canvas: peepCanvas, onClose: () => say(DOOR.peep[v]) });
  }
  // The door opens (by your hand, or by their key) and they say their piece.
  function openForVisitor() {
    if (!visit) return;
    clearObjective();
    const base = visit.who.replace('Pair', '');
    const lines = visit.phase === 'key' ? DOOR.say.officials.key : DOOR.say[base][visit.id] || [];
    visit.phase = 'talk';
    visit.left = lines.length * LINE_SECS + 0.5;
    want.front = 0.85;
    sound.creak?.();
    visitors.show(visit.who);
    hold(true);
    things.update(false);
    for (const line of lines) speak(DOOR.speakers[base], line);
  }
  function endVisit() {
    if (!visit) return;
    const escort = visit.escort;
    visit = null;
    hold(false);
    if (escort) emit('escorted');
    else visitors.stepAside();
  }
  function updateVisit(dt) {
    if (!visit) return;
    visit.t += dt;
    const k = KNOCKS[visit.id];
    if (visit.phase === 'knock') {
      if (k.key && visit.t >= k.key) {
        // They have a key.
        visit.phase = 'key';
        visit.left = 1.3;
        sound.click?.();
        sound.rattle?.();
        say(DOOR.key);
        return;
      }
      if (k.gone && visit.t >= k.gone) {
        visit = null;
        say(nextGone());
        return;
      }
      if (visit.knocks < k.count && visit.t >= visit.knocks * k.every) knockOnce();
    } else if (visit.phase === 'key') {
      visit.left -= dt;
      if (visit.left <= 0) openForVisitor();
    } else if (visit.phase === 'talk') {
      visit.left -= dt;
      if (visit.left <= 0) endVisit();
    }
  }

  // --- What comes due while you are in ------------------------------------------------------------
  function call(id) {
    switch (id) {
      case 'school1':
      case 'school2':
        if (mom.here) {
          if (id === 'school2') sound.thud?.(); // a pan put down hard
          momSays(nextShout[id]());
        } else ringPhone('mom', [nextShout.phone()]);
        return true;
      case 'walk1':
      case 'walk2':
      case 'walk3':
        if (visit && visit.phase !== 'knock') return true; // already at the door
        knockAt(id);
        return true;
      case 'work1':
      case 'schoolMissed':
      case 'workMissed':
        ringPhone(id === 'schoolMissed' ? 'school' : 'work', nextCall[id]());
        return true;
      case 'walkMissed':
        slipOn = true;
        set.setSlip(true);
        sound.paper?.();
        say(SLIP_ARRIVES);
        return true;
      case 'dusk':
        duskLit = true;
        applyLight();
        say(nextOutside.dusk());
        return true;
      case 'curfew': {
        const line = nextOutside.curfew();
        if (line === OUTSIDE.curfew[0]) sound.whistle?.();
        else sound.carPass?.();
        say(line);
        return true;
      }
      default:
        return false;
    }
  }

  // --- The hour -----------------------------------------------------------------------------------
  const white = new THREE.Color('#ffffff');
  const lampWarm = new THREE.Color('#ffead0');
  const nightBlue = new THREE.Color('#5a6a8a');
  const dayOut = new THREE.Color('#f4f6f0');
  const eveningOut = new THREE.Color('#f3cfa6');
  const nightOut = new THREE.Color('#1c2333');
  const outCol = new THREE.Color();
  const SUN = { morning: '#fff3df', midday: '#ffffff', afternoon: '#fff1dc', evening: '#ffb877', night: '#9fb0d0' };

  // The light inside and out follows the time: morning, midday, a warm evening, then dark
  // with the lamps on and one window lit across the street.
  function applyLight() {
    const m = minutesNow();
    const d = darkness(m);
    const part = partOfDay(m);
    const warm = part === 'evening' ? 1 - d : 0;
    hemi.intensity = lightOn ? LIGHT.on + (1.7 - LIGHT.on) * d : LIGHT.off + (0.12 - LIGHT.off) * d;
    hemi.color.copy(white).lerp(lightOn ? lampWarm : nightBlue, d);
    sun.color.set(SUN[part]);
    sun.intensity = (lightOn ? LIGHT.sunOn : LIGHT.sunOff) * (1 - d) * (1 + warm * 0.6);
    sun.position.set(5, part === 'evening' ? 1.3 : part === 'morning' ? 2.2 : 3.5, -0.6);
    outCol.copy(dayOut).lerp(eveningOut, warm * 0.8).lerp(nightOut, d);
    set.setOutside(outCol, d > 0.5 || (duskLit && d > 0.02) || m >= HOURS.dark);
    set.setLamps(lightOn && d > 0.25);
  }

  // Everything that changes once a game minute: clocks, calendar, light, Mom, the box, money.
  function refreshHour(force = false) {
    const m = minutesNow();
    const whole = Math.floor(m);
    if (!force && whole === shownMinute) return;
    shownMinute = whole;
    const day = dayNow();
    set.setClock(clockText(m));
    set.setKitchenClock(m);
    set.setCalendar(weekdayName(day));
    applyLight();
    const home = !alone() && momHome(m, day);
    if (home !== mom.here) mom.setHere(home, m >= NOON ? 'table' : 'sink');
    set.setMomNote(!home && !alone());
    set.setBox(strikesNow() >= 2);
    set.setCredits(creditsNow());
  }

  function toggleTap() {
    tapOn = !tapOn;
    set.setTap(tapOn);
    if (tapOn) {
      sound.rattle?.();
      say(next.tap());
    } else sound.click?.();
  }

  function buildThings() {
    things.clear();
    for (const [id, t] of Object.entries(THINGS)) things.add({ id, ...t });
  }

  // --- Start --------------------------------------------------------------------------------------
  function resetRoom() {
    open.front = want.front = 0;
    open.side = want.side = 0;
    open.fridge = want.fridge = 0;
    open.wardrobe = want.wardrobe = 0;
    set.setFrontDoor(0);
    set.setSideDoor(0);
    set.setFridge(0);
    set.setWardrobe(0);
    set.setOddCoat(false);
    tapOn = false;
    set.setTap(false);
    lightOn = true;
    phone = null;
    set.setPhoneLight(false);
    visit = null;
    visitors.hide();
    slipOn = false;
    set.setSlip(false);
    duskLit = false;
  }

  function start(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const mode = o.mode === 'home' ? 'home' : 'wake';
    startDay = Number(o.day) || 1;
    const day = dayNow();
    const nap = !!o.nap;
    const b = o.bill && typeof o.bill === 'object' ? o.bill : null;
    bill = b ? { line: typeof b.line === 'string' ? b.line : '', note: typeof b.note === 'string' ? b.note : '' } : null;
    rested = !!o.rested;
    wake = sleeping = leaving = peek = -1;
    tick = 0;
    if (reader && reader.isOpen) reader.close();
    captions.clear();
    hud.resetWalkUi(); // also clears the fade and the objective
    objectiveUp = false;
    resetRoom();
    set.setBill(bill);
    set.setRested(rested);
    controls.minPitch = -1.25;
    controls.speed = 2.4; // indoors
    controls.eye = EYE;
    hold(false);
    buildThings();
    sound.setAmbience?.('kitchen');
    mom.setHere(false);
    refreshHour(true);
    wakeLine = mode === 'wake' ? (alone() ? nextAlone : nextWake)[wakeKey(o.summary, { day, nap })]() : '';

    if (mode === 'home') {
      hud.setBandVisible(true);
      const s = A.homeSpawn;
      controls.setPose({ x: s.x, z: s.z, yaw: s.yaw, pitch: 0 });
    } else {
      hud.setBandVisible(false); // it is on its charger by the door
      wake = 0;
      hold(true);
      pose(A.lie);
      hud.setFade('#000', 1);
      if (day === 1 && !nap) {
        objectiveUp = true;
        hud.setObjective(HOME_OBJECTIVE);
      }
    }
    steps.reset();
  }

  // --- Each frame ---------------------------------------------------------------------------------
  function endWake() {
    wake = -1;
    pose(A.stand);
    hud.setFade('#000', 0);
    hold(false);
    steps.reset();
    emit('awake');
    // Mom, if she is in, says one thing from the kitchen.
    if (wakeLine && alone()) say(fill(wakeLine, { day: dayNow() }));
    else if (wakeLine && mom.here) momSays(wakeLine);
    wakeLine = '';
  }

  function updateWake(dt) {
    wake += dt;
    const t = wake;
    // Eyes open, half close, open again.
    const blink = t < 0.3 ? 1 - t / 0.3 * 0.7 : t < 0.42 ? 0.3 + ((t - 0.3) / 0.12) * 0.6 : 0.9 - ((t - 0.42) / (WAKE.blink - 0.42)) * 0.9;
    hud.setFade('#000', clamp(blink, 0, 1));
    if (t < WAKE.sit0) pose(A.lie);
    else if (t < WAKE.sit1) posePart(A.lie, A.sit, smooth((t - WAKE.sit0) / (WAKE.sit1 - WAKE.sit0)));
    else if (t < WAKE.stand1) posePart(A.sit, A.stand, smooth((t - WAKE.sit1) / (WAKE.stand1 - WAKE.sit1)));
    else endWake();
  }

  function updateSleep(dt) {
    sleeping += dt;
    const t = sleeping;
    if (t < SLEEP.lie) posePart(lieFrom, A.lie, smooth(t / SLEEP.lie));
    else pose(A.lie);
    hud.setFade('#000', clamp((t - SLEEP.lie * 0.5) / SLEEP.fade, 0, 1));
    if (t >= SLEEP.lie * 0.5 + SLEEP.fade) {
      sleeping = -1;
      // Up again behind the black, so nothing is left lying down if the caller is slow.
      pose(A.stand);
      hold(false);
      emit('sleep');
    }
  }

  function updatePeek(dt) {
    peek += dt;
    const k = Math.sin(clamp(peek / PEEK, 0, 1) * Math.PI);
    controls.eye = EYE - k * 1.15;
    controls.setPose({});
    if (peek >= PEEK) {
      peek = -1;
      controls.eye = EYE;
      controls.setPose({});
      hold(false);
    }
  }

  // Ease each door toward where it is going.
  function ease(key, setter, dt) {
    const v = open[key];
    const w = want[key];
    if (v === w) return;
    const n = w > v ? Math.min(w, v + dt * DOOR_RATE) : Math.max(w, v - dt * DOOR_RATE);
    open[key] = n;
    setter(smooth(n));
  }

  const player = { x: 0, z: 0, eye: EYE };
  function update(dt) {
    captions.update?.(dt);
    if (wake >= 0) updateWake(dt);
    else if (sleeping >= 0) updateSleep(dt);
    else if (peek >= 0) updatePeek(dt);
    if (leaving >= 0) {
      leaving += dt;
      open.front = Math.max(open.front, clamp(leaving / 0.7, 0, 1));
      want.front = open.front;
      set.setFrontDoor(smooth(open.front));
      if (leaving >= LEAVE) {
        leaving = -1;
        controls.canMove = true;
        emit('leave');
      }
    }
    if (leaving < 0) ease('front', set.setFrontDoor, dt);
    ease('side', set.setSideDoor, dt);
    ease('fridge', set.setFridge, dt);
    ease('wardrobe', set.setWardrobe, dt);
    steps.update();
    refreshHour();
    const talking = !!ctx.talking?.();
    player.x = controls.x;
    player.z = controls.z;
    player.eye = controls.eye;
    mom.update(dt, player, talking);
    visitors.update(dt, player);
    updatePhone(dt);
    updateVisit(dt);
    things.update(!busy() && !readerOpen() && !captions.blocking && !talking);

    // The camera outside keeps its eye on you.
    set.lookCamera(controls.x, controls.eye, controls.z);

    // The bedside clock ticks when you are near it.
    tick += dt;
    if (tick >= 1) {
      tick -= 1;
      const dx = controls.x - A.clock.x;
      const dz = controls.z - A.clock.z;
      if (dx * dx + dz * dz < 9) sound.clockTick?.();
    }
  }

  return {
    name: 'home',
    scene,
    far: 60,
    start,
    update,
    constrain: (x, z, px, pz) => constrainMove(x, z, px, pz),
    // E or a click. Skips the wake-up, closes the close-up, or uses what is looked at.
    interact() {
      if (wake >= 0) {
        endWake();
        return true;
      }
      if (visit && visit.phase === 'talk') {
        captions.clear();
        endVisit();
        return true;
      }
      if (readerOpen()) {
        reader.close();
        return true;
      }
      if (busy()) return false;
      return things.interact();
    },
    talk: () => false,
    call,
    // For tests and the debug hook: read the day from this instead of ctx.life.
    useLife(l) {
      lifeOverride = l || null;
      refreshHour(true);
    },
    on(name, fn) {
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
    // For tests and the debug hook: use a thing by id, as if it were looked at.
    use(id) {
      const t = THINGS[id];
      if (!t || busy() || readerOpen()) return false;
      if (t.enabled && !t.enabled()) return false;
      t.use();
      return true;
    },
    thingIds: Object.keys(THINGS),
    things: THINGS,
    set,
    // The id of the thing the prompt is showing, or null.
    get looking() {
      return things.current ? things.current.id : null;
    },
    get waking() {
      return wake >= 0;
    },
    get busy() {
      return busy();
    },
    mom,
    visitors,
    // What is going on, for tests: who is at the door, whether the telephone rings.
    get visit() {
      return visit ? { id: visit.id, who: visit.who, phase: visit.phase } : null;
    },
    get ringing() {
      return !!phone;
    },
  };
}
