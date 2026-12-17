import { createRenderer } from './engine/renderer.js';
import { createControls } from './engine/controls.js';
import { createHud, controlHint } from './ui/hud.js';
import { createCaptions } from './ui/captions.js';
import { createTalkBox } from './ui/talkBox.js';
import { createExitScreen } from './ui/exitScreen.js';
import { createEndingScreen } from './ui/endingScreen.js';
import { createTitleScreen } from './ui/titleScreen.js';
import { createPauseMenu } from './ui/pauseMenu.js';
import { createReader } from './ui/reader.js';
import { createCityMap } from './ui/cityMap.js';
import { createThings } from './ui/things.js';
import { createSound } from './audio/sound.js';
import { createSettings, TEXT_SCALE } from './game/settings.js';
import { createBindings } from './game/bindings.js';
import { createDialogue } from './game/dialogue.js';
import { createTalk } from './game/talk.js';
import { createAiClient } from './game/aiClient.js';
import { createLife, POCKET_MONEY, ALLIES_NEEDED, INFORMED_NEEDED, CONCERNS_NEEDED } from './game/life.js';
import { CALM_MAX } from './game/comfort.js';
import { CALM_TEXT } from './data/vendors.js';
import { createEndingsSeen } from './game/endingsSeen.js';
import { createMemory, KEEPERS } from './game/memory.js';
import { BOX_NUMBERS } from './game/phones.js';
import { clockText, weekday, HOURS } from './game/week.js';
import { ALL_CHARACTERS } from './data/dialogue/index.js';
import { cityClueFor } from './data/dialogue/city2.js';
import { PLAN } from './data/clues.js';
import { ROLES } from './data/routines.js';
import { createWalk } from './scenes/walk.js';
import { createHome } from './scenes/home.js';
import { createCity } from './scenes/city.js';
import { createEndings } from './scenes/endings.js';
import { createStepper } from './scenes/sceneKit.js';
import { FORWARD, BACK } from './game/loopLogic.js';
import { ordinal } from './game/scoring.js';
import { walkPercentile, contributionPercent, exitScreenLines, familyNote, signed, fill } from './game/walkRules.js';
import { dayData, CITIZEN, SCORING, EXIT_LINES, BILL, FAMILY_NOTES, NOTE_RULES } from './data/days.js';
import { STORY_CARD, PREMISE, RULES_HEADING, RULES, MENU, TALK, GIVE_UP } from './data/uiText.js';
import { THINGS, CITY_HINTS, MAP_TITLE, REPORTED, MISSED_WALK_NOTE } from './data/world.js';
import { LOW_THINGS } from './data/lowDown.js';
import { DUE, DUTY, CALLED, ESCORT, WATCHED, BLACKOUT, ALLIES } from './data/duties.js';
import { WHO, WHO_HEADING, FIRST_STEPS, CALLED_FOR, RENT_LINES, ALONE_NOTES, ALONE_MISSED_WALK, ALONE_SHORT } from './data/who.js';
import { ENDING_ORDER, endingList } from './data/endings.js';
import { TITLE, CONTENT_WARNING, CREDITS } from './data/credits.js';

// Boot and flow. There is no order to the game: you wake up at home, and from there every
// place is open. Home, the city and the hallway are three scenes joined by doors:
//
//   home  <- front door ->  city  <- students' door ->  hallway (the Daily Walk)
//
// What the day asks for (school, the walk, work), the clock, the money and how closely the city
// is watching are one object, `my` (src/game/life.js). This file tells it what happens, and
// carries out what it answers. It can end in twelve ways (src/data/endings.js): each is a short
// scene, then a card, and then it is Monday again.

// The test hooks and the decision log: while developing, or with ?debug=<key> in the address.
// Only the key's SHA-256 is written here, so reading this file does not give the key away.
const DEBUG_KEY_HASH = '3a017868a65bc18aeda165201da7916a96d3031a89252f00b3192ada83d8ff05';
let DEBUG = import.meta.env.DEV;
async function debugAllowed() {
  const key = new URLSearchParams(location.search).get('debug');
  if (DEBUG || !key || !globalThis.crypto?.subtle) return DEBUG;
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('') === DEBUG_KEY_HASH;
}

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const settings = createSettings();
const bindings = createBindings({ settings });
const keyLabel = (action) => bindings.label(action);
const hud = createHud(uiRoot, { keyLabel });
const captions = createCaptions(uiRoot, { keyLabel });
const reader = createReader(uiRoot);
const cityMap = createCityMap(uiRoot, { title: MAP_TITLE });
const talkBox = createTalkBox(uiRoot);
const exitScreen = createExitScreen(uiRoot);
const endingScreen = createEndingScreen(uiRoot);
const endingsSeen = createEndingsSeen(); // kept in the browser: the only thing a new game remembers
const sound = createSound();

let view;
try {
  view = createRenderer(canvas);
} catch {
  // No WebGL at all: say so plainly instead of leaving a black page.
  hud.panel('nogl', {
    title: TITLE,
    body: [
      'This browser could not start 3D graphics.',
      'Try another browser, or turn on "hardware acceleration" in the browser settings and reload.',
    ],
    buttons: [{ label: 'RELOAD', onClick: () => location.reload() }],
  });
  hud.showPanel('nogl');
  throw new Error('WebGL unavailable');
}
const controls = createControls(canvas, view.camera, { bindings });
controls.steady = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; // no leaning on the bicycle

// What the whole game is doing:
//   'title'  the title screen      'menu'  stopped, behind the (opaque) menu
//   'play'   in the world          'card'  an exit screen or an ending has the screen
//   'fault'  stopped for good after a run of failed frames
let mode = 'title';
let trans = null; // a fade between scenes, or an interlude
let hintTimer = 0;

// One citizen's life: the day, the clock, the money, the strikes, the suspicion.
const my = createLife();
// What everybody else knows about you: whoever sees something tells the people they know.
const minds = createMemory();
// What else has happened. Nothing here is saved: a reload is a new game.
const fresh = () => ({
  outToday: false, // has been out of the front door since waking
  result: null, // how the last walk went
  bill: null, // what this morning cost: { cost, left, short }
  missedWalk: false, // the day before ended without one
  reports: 0,
  hunted: false, // somebody is on their way, and you are indoors
  fetch: false, // the same, but only the two who take you to your walk
  lastMet: '', // the last person spoken to
  later: [], // what has to wait until the conversation is over: [what, value]
  noticed: new Set(), // ids from TO_NOTICE
  places: new Set(), // ids from PLACES
  been: new Set(), // districts walked in (LOTS in src/scenes/town/townPlan.js)
  toldStart: false,
});
let game = fresh();

// --- A moment's calm ------------------------------------------------------------------------------------
// Going into or out of full screen, starting, and closing a conversation with Esc all shake the
// mouse and the window's focus for about a second. Whatever is lost in that time is the browser's
// doing, not the player's: the game takes it back instead of opening the menu.

const CALM_MS = 1500;
let calmUntil = -1e9;
let calmTimer = 0;
let lostFocus = false;
const calm = () => performance.now() < calmUntil;
function keepCalm() {
  calmUntil = performance.now() + CALM_MS;
  clearTimeout(calmTimer);
  calmTimer = setTimeout(() => {
    if (mode !== 'play') return;
    if (document.hidden || (lostFocus && !document.hasFocus())) openMenu(); // they really did go somewhere else
    else if (!overlayOpen() && !controls.locked) controls.capture();
  }, CALM_MS + 50);
}
window.addEventListener('focus', () => {
  lostFocus = false;
});

// Somebody who has had enough walks off, and the conversation closes by itself: just when the
// player reaches for Esc to close it. That Esc, or the second half of a double press, was meant
// for the conversation. It must not bring up the menu.
const LATE_ESC_MS = { byItself: 2200, closed: 700 };
let talkGoneUntil = -1e9;
const talkJustGone = () => performance.now() < talkGoneUntil;

// --- Things on top of the world: a close-up, the map, a conversation ---------------------------------

const overlayOpen = () => reader.isOpen || cityMap.isOpen || talkBox.isOpen || things.isOpen;

// The mouse goes back to the game when the last of them has closed.
function backToWorld() {
  if (mode !== 'play' || overlayOpen()) return;
  keepCalm();
  controls.capture();
}

const closeKeys = () => `${bindings.label('use')} / Esc`;

// The notebook, the bag, the telephone, the short lists and the odd jobs (src/ui/things.js).
const things = createThings(uiRoot, {
  hud,
  sound,
  bindings,
  my,
  memory: minds,
  say: (text, speaker = '') => captions.caption({ kind: speaker ? 'dialogue' : 'hint', speaker, text }, { urgent: true }),
  canOpen: () => mode === 'play' && !trans && !overlayOpen() && !isOver(),
  hold() {
    controls.clearKeys();
    controls.release();
  },
  back: backToWorld,
  wait: pause,
  suspect,
  talkTo: (id, opts) => scenes.city.io.talk(id, opts),
  ringBox: (id) => scenes.city.phoneBoxes.ringAt(id),
  status: () => ({ me: my.role, school: my.school, work: my.work, walk: my.walked ? 'done' : '', walkMissed: game.missedWalk }),
  noticed: () => TO_NOTICE.filter((t) => game.noticed.has(t.id)).map((t) => ({ id: t.id, name: t.name, text: t.text })),
  nameOf: personName,
  // Calmer, or less so (src/game/comfort.js).
  calm(r) {
    haze();
    if (r.content) ending('content');
  },
  worn() {
    haze();
    applySetting('volume', settings.get('volume'));
  },
  // The last small thing noticed goes out of the player's head. It can be noticed again.
  forget: () => game.noticed.delete([...game.noticed].pop()),
});
// Soft glasses, and a lot of calm: the world warmer and further off. One flat sheet, no filter.
const hazeSheet = document.createElement('div');
hazeSheet.className = 'comfort-haze';
uiRoot.prepend(hazeSheet);
function haze() {
  const { calm, wearing } = things.comfort;
  hazeSheet.style.opacity = String(Math.min(0.75, (wearing('eyes') ? 0.4 : 0) + (calm / 100) * 0.35));
}
// Ringing the school to say you are ill works, once (src/game/phones.js).
things.onFlag((name, value) => {
  if (name === 'calledInSick' && value === my.day) my.excuse('school');
});

// What the notebook calls somebody: by what they are. Nobody out here gives a name.
function personName(key) {
  if (ALL_CHARACTERS[key]) return ALL_CHARACTERS[key].name;
  const p = scenes.city.life.people.find((q) => q.key === key);
  if (!p) return '';
  if (p.called) return p.called;
  if (KEEPERS.includes(p.character)) return ALL_CHARACTERS[p.character].name;
  return (ROLES[p.role] || ROLES.adult).label;
}

function read(item) {
  if (mode !== 'play' || talkBox.isOpen) return;
  controls.clearKeys();
  controls.release();
  sound.paper?.();
  const done = item.onClose;
  reader.open({
    ...item,
    keys: closeKeys(),
    onClose() {
      if (done) done();
      backToWorld();
    },
  });
}

function toggleMap() {
  if (cityMap.isOpen) return cityMap.close();
  if (mode !== 'play' || overlayOpen() || trans || isOver()) return undefined;
  if (active !== scenes.city) return captions.caption({ kind: 'hint', text: CITY_HINTS.mapOnlyOutside });
  controls.clearKeys();
  controls.release();
  sound.paper?.();
  const due = my.due()[0];
  const opts = { been: game.been, phones: [...things.numbers.keys()].map(boxOf).filter(Boolean), dueNow: due ? DUE_AT[due.what] : '' };
  return cityMap.open({ ...scenes.city.map(game.places, opts), keys: `${bindings.label('map')} / Esc`, onClose: backToWorld });
}
const DUE_AT = { school: 'school', walk: 'walk', work: 'processing' }; // where what is due is done (PLACES)
const WARD_TALK = ['light']; // asked about the light in ward four, the caretaker lets something slip
const boxOf = (digits) => Object.keys(BOX_NUMBERS).find((id) => BOX_NUMBERS[id] === digits);

// What there is to notice: at eye height, and below the knee.
const TO_NOTICE = [...THINGS, ...LOW_THINGS];
const noticedLine = () => fill(CITY_HINTS.noticed, { found: game.noticed.size, total: TO_NOTICE.length });

const toggleNotes = () => things.openNotebook();

let blurred = -1e9; // when soft glasses last hid something
function notice(id) {
  if (game.noticed.has(id) || !TO_NOTICE.some((t) => t.id === id)) return;
  if (things.comfort.wearing('eyes')) {
    // Not through these.
    if (performance.now() - blurred > 9000) captions.caption({ kind: 'narration', text: CALM_TEXT.nothingSeen });
    blurred = performance.now();
    return;
  }
  game.noticed.add(id);
  sound.notice?.();
  // The two halves of the number on the missing man's notice: one at the old station, one in
  // the Old Quarter (src/scenes/town/oldQuarter.js has the other).
  if (id === 'missing') {
    things.flag('seen40', true);
    if (things.clues.has('bronze.half')) things.number('4060');
  }
  if (things.clueOfThing(id)) return; // it says so itself
  hud.toast(game.noticed.size === TO_NOTICE.length ? CITY_HINTS.allNoticed : noticedLine());
}

// --- Conversations --------------------------------------------------------------------------------------
// A model answers through /api/chat when one is set up on this site; otherwise, and whenever it
// fails, the reply is a hand-written one from src/data/dialogue.

const dialogue = createDialogue(ALL_CHARACTERS);
const ai = createAiClient({ skip: (id) => !!(ALL_CHARACTERS[id] && ALL_CHARACTERS[id].only) });
ai.probe(); // asked once, in the background, long before anyone types
const talk = createTalk({
  talkBox,
  hud,
  dialogue,
  memory: minds,
  text: TALK,
  releaseMouse() {
    controls.lent = true;
    controls.clearKeys();
    controls.release();
  },
  captureMouse() {
    controls.lent = false;
    backToWorld();
  },
  respond: (question) => ai.respond(question),
  now: () => my.moment(),
  onClose(was) {
    talkGoneUntil = performance.now() + (was.byItself ? LATE_ESC_MS.byItself : LATE_ESC_MS.closed);
    // The scene first: the person carries on, walks off, comes along, or reports what was said.
    if (active.talkEnded) active.talkEnded({ act: was.act, where: was.ending ? was.ending.where : '' });
    afterTalk();
    // They get a last word as you walk away, if you said anything and they did not go first.
    if (was.act || !was.history.some((h) => h.who === 'you')) return;
    const bye = dialogue.goodbye(was.id, { place: was.place, about: was.about || undefined });
    if (bye) captions.caption({ kind: 'dialogue', speaker: was.name, text: bye });
  },
});

// What was said has consequences, whoever wrote the words. `fx` comes from the hand-written
// replies (src/game/dialogue.js), so it works with no model at all.
function replied(id, about, { fx, group } = {}) {
  const who = (about && about.person) || id;
  if (id !== 'kiosk' && id !== 'parent') game.lastMet = who; // nobody hands in their own mother
  const clue = id === 'kiosk' && group === 'okafor' ? 'okafor.concern' : cityClueFor(id, group);
  if (clue) things.clue(clue);
  if (id === 'caretaker' && WARD_TALK.includes(group)) things.flag('hospital:ward4', true);
  if (!fx) return;
  if (fx.trust) my.trust(who, fx.trust);
  if (fx.ally) {
    const before = my.allies.length;
    if (my.ally(who) > before) game.later.push(['toast', my.allies.length]);
  }
  // Telling the kiosk about somebody: the last person you spoke to is not there tomorrow.
  if (fx.credits) my.earn(fx.credits);
  if (fx.item) things.bag.add(fx.item);
  if (fx.plan) things.agree(who);
  if (fx.inform) {
    // Word gets round: the people they knew hear who it was.
    for (const { other } of minds.links(game.lastMet)) minds.learn(other, 'reportedby', { day: my.day, minutes: my.minutes });
    my.inform(my.informed.includes(game.lastMet) ? '' : game.lastMet);
    if (my.informed.length >= INFORMED_NEEDED) game.later.push(['ending', 'observer']);
  }
  if (fx.concern) my.concern();
  if (fx.suspect) suspect(fx.suspect);
}

// What has to wait until the box is closed.
function afterTalk() {
  for (const [what, value] of game.later.splice(0)) {
    if (what === 'ending') ending(value);
    else if (what === 'band') hud.bandWarn(value, 5200);
    else if (value >= ALLIES_NEEDED) captions.caption({ kind: 'narration', text: ALLIES.enough }, { urgent: true });
    else hud.toast(fill(ALLIES.one, { count: value }));
  }
}

// --- The scenes --------------------------------------------------------------------------------------------

const ctx = {
  view,
  controls,
  hud,
  captions,
  sound,
  settings,
  bindings,
  reader: {
    open: read,
    close: () => reader.close(),
    get isOpen() {
      return reader.isOpen;
    },
  },
  read,
  notice,
  placeSeen: (id) => game.places.add(id),
  talkTo(id, opts = {}) {
    if (mode !== 'play' || trans || overlayOpen()) return false;
    captions.clear(); // whatever was being said is behind the box now
    return talk.open(id, { ...opts, onReply: (reply) => replied(id, opts.about, reply) });
  },
  talking: () => talkBox.isOpen,
  busy: () => overlayOpen() || (!!trans && trans.phase !== 'back'),
  things,
  minds,
  beenTo: (lot) => game.been.add(lot),
  // What the people out there can tell you know: a name, and what could be done about it.
  topics: () => ({
    heard: things.clues.has('okafor.house') || things.clues.has('okafor.plot') ? ['okafor'] : [],
    plan: things.clues.has('one.alone') || things.clues.has('one.sheet'),
  }),
  reports: () => game.reports,
  reported() {
    game.reports += 1;
  },
  // The day, the clock, the money, the trouble: home and the city read it.
  life: my,
  duty,
  suspect,
  robbed: () => my.rob(),
  said: (person, line) => talk.said(person, line, { day: my.day }),
  ending,
  memory: () => endingsSeen.list(), // the endings seen so far: some small things know about them
  objective,
  keyLabel, // what the key for an action is called on this keyboard
  // Somebody to talk to, as the day stands: what they can tell about it and about you.
  moment: (person) => ({
    ...my.moment(), trust: my.trustOf(person), met: my.meet(person), concerns: my.concerns,
    percentile: game.result && game.result.percentile ? ordinal(game.result.percentile) : '', // of the last walk
  }),
};

const scenes = {
  hallway: createWalk(ctx),
  home: createHome(ctx),
  city: createCity(ctx),
  ending: createEndings(ctx),
};
let active = scenes.hallway;
// Over, or about to be: nothing more can happen to you.
const isOver = () => active === scenes.ending || (!!trans && trans.name === 'ending');

// --- What the day asks of you -----------------------------------------------------------------------------

// The band: the weekday, the time, what is still to be done, and the money.
const BAND_EVERY = 0.25; // seconds
let bandIn = 0;
function updateBand(dt) {
  bandIn -= dt;
  if (bandIn > 0) return;
  bandIn = BAND_EVERY;
  hud.setDay(my.weekday);
  if (active !== scenes.home && active !== scenes.city) return; // the walk keeps its own clock on the band
  const due = my.due();
  hud.setClock(my.clock, due.some((d) => d.late));
  const look = things.leads.band().map((text) => ({ text, at: '', late: false })); // what the player is looking into
  hud.setDue([...due.map((d) => ({ text: DUE[d.what], at: clockText(d.by), late: d.late })), ...look], fill(DUE.money, { credits: my.credits }));
}

// Time goes by at home and outside; in the hallway it goes by the lap.
function updateLife(dt) {
  if ((active === scenes.home || active === scenes.city) && !trans) for (const id of my.tick(dt)) called(id);
  updateBand(dt);
}

// Something has just come due (the ids are CALLS in src/game/life.js). At home it is Mom, the
// telephone or the door; outside it is the band.
function called(id) {
  if (id === 'blackout') return fallAsleep();
  if (active === scenes.home) return void scenes.home.call?.(id);
  const text = CALLED_FOR[my.role][id] || CALLED[id];
  if (text) {
    hud.bandWarn(text, 6000);
    const mom = /^MOM: (.+)$/.exec(text); // she remembers what she wrote to you
    if (mom) talk.said('mom', mom[1], { day: my.day });
  }
  if (id === 'walk3') scenes.city.fetch?.(); // this time somebody comes for you
  return undefined;
}

// In at the door of the school or of work: hours go by behind it, and you are outside again.
function duty(what) {
  if (mode !== 'play' || trans || !DUTY[what]) return false;
  const words = DUTY[what];
  const r = my.enter(what);
  if (!r.ok) {
    sound.rattle?.();
    captions.caption({ kind: 'narration', text: words.no[r.why] }, { urgent: true });
    return false;
  }
  const lines = [words.done, '', r.late ? words.late : words.days[weekday(my.day)]];
  if (r.pay) lines.push(fill(words.paid, { pay: r.pay }));
  lines.push('', clockText(r.to));
  sound.doorShut?.();
  go('city', { from: what, day: my.day, walked: my.walked, fresh: false }, { hold: 4.2, card: lines.join('\n') });
  return true;
}

// The city takes an interest. One question too many and somebody comes.
function suspect(amount) {
  const before = my.watched;
  if (my.suspect(things.comfort.noticed(amount))) {
    if (active === scenes.city) scenes.city.reported();
    else game.hunted = true;
    return true;
  }
  const now = my.watched;
  if (amount > 0 && now && now !== before) {
    if (talkBox.isOpen) game.later.push(['band', WATCHED[now]]); // the band is out of sight
    else hud.bandWarn(WATCHED[now], 5200);
  }
  return false;
}

// They walk you to the Daily Walk.
function escort() {
  if (mode !== 'play') return;
  closeTop();
  captions.clear();
  interlude({ color: '#000', text: ESCORT.text, seconds: 6.5, then: () => enterWalk({ dark: true }) });
}

function enterWalk({ dark = false } = {}) {
  decisions.length = 0;
  showDecisionLog();
  sound.doorSeal();
  (dark ? cutTo : go)('hallway', { day: dayData(my.day), minutes: my.minutes });
}

// --- Settings ---------------------------------------------------------------------------------------------

function applySetting(key, value) {
  if (key === 'muted') sound.setMuted(!!value);
  else if (key === 'volume') sound.setVolume(things.comfort.wearing('ears') ? value * 0.3 : value);
  else if (key === 'music') sound.setMusicLevel(value);
  else if (key === 'sensitivity') controls.sensitivity = Number(value) || 1;
  else if (key === 'invertY') controls.invertY = !!value;
  else if (key === 'textSize') {
    document.documentElement.style.setProperty('--ui-scale', String(TEXT_SCALE[value] || 1));
  } else if (key === 'fullscreen') {
    if (!value && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  } else if (key === 'graphics') {
    view.setQuality(value === 'low' || value === 'high' ? value : 'auto');
  }
}
for (const [key, value] of Object.entries(settings.all())) applySetting(key, value);
settings.onChange(applySetting);

view.onQuality((name, { byAuto }) => {
  if (byAuto && name === 'low' && mode === 'play') hud.toast(MENU.lowGraphics);
});

// Erase everything this game has stored on this computer.
function resetSave() {
  try {
    const doomed = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sharpEyes.')) doomed.push(key);
    }
    doomed.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Storage blocked: nothing was saved, so nothing to erase.
  }
  settings.reset();
  endingsSeen.reset();
}

// --- Sound hooks --------------------------------------------------------------------------------------------

const unlockSound = () => sound.unlock();
window.addEventListener('pointerdown', unlockSound);
window.addEventListener('keydown', unlockSound);

// The radio at home takes over from the music as soon as somebody touches the dial.
const { nextStation } = sound;
sound.nextStation = () => {
  const station = nextStation();
  sound.setMusic('radio', { seconds: 0.6 });
  return station;
};

// The wristband makes the sound it shows.
const bandWarn = hud.bandWarn;
hud.bandWarn = (...args) => {
  sound.blip();
  return bandWarn(...args);
};

// --- The hallway's answers -------------------------------------------------------------------------------------

scenes.hallway.on('decision', (result) => {
  my.pass(1); // a lap is a minute outside, however long it felt
  if (withdrawIn >= 0) return;
  const clean = !!result.loop && result.loop.kind !== 'baseline' && !result.loop.anomaly;
  if (clean && result.move === BACK && things.planReady(my.day)) {
    // Nothing was wrong, and they turned back; and this time they are not the only one.
    captions.clear();
    hud.bandWarn(PLAN.band, 6000);
    withdrawIn = 3.4;
    return;
  }
  if (result.ding) {
    // Right, and only then: a ding.
    captions.clear();
    hud.ding();
    if (sound.right) sound.right();
    else sound.ding();
  } else if (result.reset) {
    // Wrong. The sign says EXIT 1, and that is all anybody is told.
    captions.clear();
    sound.thud?.();
  }
  sound.setTension?.(Math.min(1, result.counter / 8));
  if (result.ended === 'exit') sound.setMusic?.('stairs', { seconds: 2.5 }); // the way out is open
});
let withdrawIn = -1; // seconds until the number has moved
function updatePlan(dt) {
  if (withdrawIn < 0) return;
  withdrawIn -= dt;
  if (withdrawIn < 0 && active === scenes.hallway) ending('withdrawn');
}
scenes.hallway.on('flicker', () => sound.flicker());
// In the hallway the footsteps come back half a second late.
const hallSteps = createStepper(controls, () => sound.footstep({ echo: true }));

// The decision log: a test overlay, toggled with L (only with the debug key). One line for every lap
// that is over.
const decisions = [];
let decisionLogOn = false;
const pad = (v, n) => String(v).padEnd(n);
function decisionLine(d) {
  const lap = d.lap === 0 ? 'lap 0 (loop zero)' : `lap ${d.lap}`;
  const anomaly = d.loop && d.loop.anomaly ? `anomaly: ${d.loop.anomaly}` : 'anomaly: none';
  const choice = d.move === BACK ? 'TURNED BACK' : 'WALKED ON';
  const verdict = d.loop && d.loop.kind === 'baseline' ? (d.correct ? 'free pass' : 'walk it again') : d.correct ? 'right' : 'WRONG, reset';
  return `${pad(lap, 18)} ${pad(anomaly, 24)} ${pad(choice, 12)} counter ${d.counterBefore} -> ${d.counter}   ${verdict}`;
}
function showDecisionLog() {
  if (!decisionLogOn) return hud.setDebug('');
  const head = `DECISION LOG (L hides it) — ${decisions.length} decision${decisions.length === 1 ? '' : 's'} this walk`;
  return hud.setDebug([head, ...decisions.slice(-12).map(decisionLine)].join('\n'));
}
scenes.hallway.on('decision', (result) => {
  decisions.push(result);
  showDecisionLog();
});
window.addEventListener('keydown', (e) => {
  if (!DEBUG) return; // it says what was different on every lap: never for a player
  if (e.code !== 'KeyL' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || mode !== 'play' || talkBox.isOpen) return;
  if (bindings.actionsFor('KeyL').length) return; // the player has given the key another job
  decisionLogOn = !decisionLogOn;
  showDecisionLog();
});

// --- Menus ------------------------------------------------------------------------------------------------------

const title = createTitleScreen(uiRoot, {
  settings,
  bindings,
  title: TITLE,
  story: STORY_CARD,
  premise: PREMISE,
  rulesHeading: RULES_HEADING,
  rules: RULES,
  endings: () => endingList(endingsSeen.list()),
  who: { heading: WHO_HEADING, list: WHO },
  warning: CONTENT_WARNING,
  credits: CREDITS,
  controlsHint: () => controlHint(bindings),
  onStart() {
    sound.unlock();
    ai.probe();
    newGame();
  },
  onResetSave: resetSave,
});

const menu = createPauseMenu(uiRoot, {
  settings,
  bindings,
  title: MENU.paused,
  rules: RULES,
  onResume: play,
  onTitle: showTitle,
  // In the hallway there is one more way out of it.
  giveUp: {
    ...GIVE_UP,
    available: () => active === scenes.hallway && mode === 'menu' && !!scenes.hallway.logic,
    run() {
      play();
      scenes.hallway.forfeit();
    },
  },
  getNoticed: () => ({
    found: TO_NOTICE.filter((t) => game.noticed.has(t.id)).map((t) => ({ title: t.name, text: t.text })),
    total: TO_NOTICE.length,
  }),
});

// The keys the game asks to keep for itself in full screen (where the browser allows it).
const KEPT_KEYS = ['Escape', 'ControlLeft', 'ControlRight', ...[...'WASDERTNQCMFGHLPOU'].map((k) => `Key${k}`)];

// Ctrl is the sprint key, and some browsers keep Ctrl+W to themselves outside full screen. Then
// the browser asks before it closes anything. Only for a key press like that, never otherwise.
let ctrlAt = -1e9;
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey) ctrlAt = performance.now();
}, true);
window.addEventListener('beforeunload', (e) => {
  if (mode !== 'play' || performance.now() - ctrlAt > 1500) return;
  e.preventDefault();
  e.returnValue = '';
});

// Full screen, if the player wants it. In it, the Esc key can be kept for the game.
function enterFullscreen() {
  const root = document.documentElement;
  if (!settings.get('fullscreen') || document.fullscreenElement || !root.requestFullscreen) return;
  try {
    const p = root.requestFullscreen({ navigationUI: 'hide' });
    if (p && p.catch) p.catch(() => {});
  } catch {
    // Not allowed here: the game plays just as well in the window.
  }
}
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) {
    fullTries = 0;
    try {
      // Esc, and the letters that close or open something in the browser while Ctrl is held.
      const p = navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(KEPT_KEYS);
      if (p && p.catch) p.catch(() => {});
    } catch {
      // Only some browsers can: elsewhere Esc leaves full screen as well as closing things.
    }
    if (mode !== 'play') return;
    keepCalm();
    // Firefox refuses the mouse while the screen is changing, and grants it once it has.
    if (!overlayOpen()) controls.capture();
    return;
  }
  if (mode !== 'play') return;
  // Something was closed with Esc a moment ago, and the same press ended full screen: carry on.
  if (calm() || talkJustGone()) {
    keepCalm();
    if (!overlayOpen()) controls.capture();
    return;
  }
  // A browser that keeps Esc to itself in full screen tells the page only that it has ended:
  // whatever was open closes, as it would have for the key, or else the menu comes up.
  if (!closeTop() && !controls.locked) openMenu();
});

// Playing in a window when the player asked for full screen (Esc, or another program, ended
// it): the next key or click brings it back. A browser that will not is not asked for ever.
let fullTries = 0;
let fullAt = -1e9;
function backToFull(e) {
  if (mode !== 'play' || overlayOpen() || calm() || document.fullscreenElement || e.code === 'Escape' || e.repeat) return;
  if (fullTries >= 3 || performance.now() - fullAt < 2000) return;
  fullAt = performance.now();
  fullTries += 1;
  enterFullscreen();
}
window.addEventListener('keydown', backToFull);
window.addEventListener('mousedown', backToFull);

// Start, or carry on.
function play() {
  if (mode === 'fault') return;
  mode = 'play';
  lostFocus = false;
  keepCalm();
  menu.hide();
  hud.setInGame(true);
  controls.live = true;
  controls.clearKeys();
  sound.resume();
  if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();
  canvas.focus({ preventScroll: true });
  if (!overlayOpen()) controls.capture(); // the mouse first: going full screen uses up the click
  controls.whenEscUp(() => {
    if (mode === 'play') enterFullscreen();
  });
}

// Nothing in the world moves and no key reaches it.
function freeze(next) {
  mode = next;
  controls.enabled = false;
  controls.live = false;
  controls.clearKeys();
  controls.release();
}

// The menu covers the whole screen, so stopping the game is no help in the hallway.
function openMenu() {
  if (mode !== 'play') return;
  if (reader.isOpen) reader.close();
  if (cityMap.isOpen) cityMap.close();
  things.close();
  freeze('menu');
  sound.suspend();
  menu.show();
}

// Close the thing on top of the world, if there is one.
function closeTop() {
  if (talkBox.isOpen) talk.close();
  else if (reader.isOpen) reader.close();
  else if (cityMap.isOpen) cityMap.close();
  else return things.close();
  return true;
}

// Esc closes whatever is on top; with nothing open it brings up the menu.
controls.on('escape', ({ source } = {}) => {
  if (mode === 'menu') {
    if (source === 'key') menu.back();
    return;
  }
  if (mode !== 'play' || closeTop()) return;
  if (talkJustGone()) keepCalm(); // the same press may end full screen a moment later
  if (talkJustGone() || (source === 'unlock' && calm())) controls.capture();
  else openMenu();
});

// Looking at another window stops the game, behind the menu.
controls.on('blur', () => {
  lostFocus = true; // looked at again when the moment is over
  if (mode === 'play' && !talkBox.isOpen && !calm()) openMenu();
});

controls.on('use', ({ source, code } = {}) => {
  if (mode !== 'play') return;
  if (reader.isOpen) return void reader.close();
  if (cityMap.isOpen) return void cityMap.close();
  if (things.isOpen) return void things.use(code);
  if (trans) return void (trans.skip && trans.skip());
  if (talkBox.isOpen) return;
  if (captions.blocking) return void captions.advance();
  if (active.interact && active.interact()) return;
  // Nothing there to use: what is in your pockets? (Never from a click, which is so easily a miss.)
  if (source === 'key') things.openInventory();
});
controls.on('bag', () => things.openInventory());
controls.on('map', toggleMap);
controls.on('notes', toggleNotes);
controls.on('jump', () => sound.jump?.());
controls.on('land', (force) => sound.land?.(force));

// --- Going from one place to another --------------------------------------------------------------------------------

function switchTo(name, opts) {
  if (active === scenes.ending) active.stop(); // its set goes, and the eyes and the band come back
  if (active.leave) active.leave(); // off the bicycle
  active = scenes[name];
  bandIn = 0;
  captions.clear(); // nothing said in the last place follows you into the next
  if (reader.isOpen) reader.close();
  if (cityMap.isOpen) cityMap.close();
  things.close();
  controls.stop();
  controls.canMove = true;
  controls.frozen = false;
  controls.canRun = name === 'city'; // not indoors, and never in the hallway
  controls.eye = 1.6; // whatever the last place did with it (a bed, a bench, the stairs)
  view.camera.far = active.far || 80;
  view.camera.updateProjectionMatrix();
  for (const layer of ['hum', 'station', 'wind']) sound.setLayer?.(layer, 0);
  sound.setChant(0);
  if (name === 'hallway') {
    sound.setAmbience('hallway');
    sound.setTension?.(0);
    sound.setMusic?.('hallway');
  } else if (name === 'home') sound.setMusic?.('home');
  active.start(opts);
  hallSteps.reset();
}

// Fade to a colour, change scene, fade back in. `card` is held on the dark for a moment.
function go(name, opts, { out = 0.45, hold = 0.2, back = 0.7, color = '#000', card = '' } = {}) {
  trans = { name, opts, out, hold: card ? Math.max(hold, 1.7) : hold, back, color, card, t: 0, phase: 'out', skip: skipCard };
}

// The same, starting from a screen that is already dark.
function cutTo(name, opts, { hold = 0.1, back = 0.9, card = '', color = '#000' } = {}) {
  hud.setFade(color, 1);
  trans = { name, opts, out: 0, hold: card ? Math.max(hold, 1.7) : hold, back, color, card, t: 0, phase: 'out', skip: skipCard };
}

// E moves a long card on.
function skipCard() {
  if (trans && trans.phase === 'hold' && trans.card && trans.t > 1) trans.t = Math.max(trans.t, trans.hold);
}

// Words on a plain colour, then something else. A key moves it on.
function interlude({ color, text, seconds, then }) {
  trans = {
    phase: 'words',
    color,
    t: 0,
    text,
    seconds,
    then,
    skip() {
      if (trans && trans.phase === 'words' && trans.t > 2) trans.t = Math.max(trans.t, trans.seconds - 0.4);
    },
  };
}

// Time goes by where you stand: the screen goes dark with these words, the clock moves on, and
// `then` happens before it is light again. Without words it is only a blink.
function pause({ text = '', minutes = 0, then = null } = {}) {
  if (mode !== 'play' || trans || isOver()) return false;
  captions.clear();
  controls.stop();
  const lines = String(text || '').split('\n');
  interlude({
    color: '#0b0c0e',
    text,
    seconds: text ? 2.4 + lines.length * 1.3 : 1.2,
    then() {
      trans = { phase: 'back', color: '#0b0c0e', back: 0.9, t: 0 };
      for (const id of my.pass(minutes)) called(id);
      if (then) then();
    },
  });
  return true;
}

function updateTransition(dt) {
  const tr = trans;
  tr.t += dt;
  if (tr.phase === 'words') {
    hud.setFade(tr.color, Math.min(1, tr.t / 1.1));
    hud.setCenterText(tr.text, Math.max(0, Math.min(1, (tr.t - 1) / 0.8, (tr.seconds - tr.t) / 0.4)));
    if (tr.t < tr.seconds) return;
    hud.setCenterText('');
    trans = null;
    tr.then();
  } else if (tr.phase === 'out') {
    hud.setFade(tr.color, tr.out > 0 ? Math.min(1, tr.t / tr.out) : 1);
    if (tr.t < tr.out) return;
    tr.phase = 'hold';
    tr.t = 0;
    switchTo(tr.name, tr.opts);
    hud.setFade(tr.color, 1);
    if (tr.card) hud.setCenterText(tr.card, 1, { card: true });
  } else if (tr.phase === 'hold') {
    hud.setFade(tr.color, 1);
    if (tr.t < tr.hold) return;
    tr.phase = 'back';
    tr.t = 0;
    if (tr.card) hud.setCenterText('');
  } else {
    hud.setFade(tr.color, 1 - Math.min(1, tr.t / tr.back));
    if (tr.t >= tr.back) trans = null;
  }
}

// --- A day ------------------------------------------------------------------------------------------------------------

const CHILD_SHORT = 0.2; // how much lower a child's eyes are (src/engine/controls.js)
function newGame() {
  endingScreen.hide();
  my.reset(settings.get('me'));
  controls.short = my.role === 'child' ? CHILD_SHORT : 0;
  dialogue.reset();
  minds.reset();
  things.reset();
  withdrawIn = -1;
  game = fresh();
  title.hide();
  wake();
}

// What is on the fridge this morning: yesterday's walk, in money.
function bill() {
  const r = game.result;
  if (!r) return null;
  const lines = [fill(BILL.line, { number: CITIZEN.number, percent: signed(r.percent) })];
  if (game.bill) lines.push(fill(RENT_LINES.taken, game.bill));
  if (game.bill && game.bill.short) lines.push(fill(RENT_LINES.unpaid, game.bill));
  if (game.reports) lines.push(REPORTED.bill);
  const alone = my.role === 'adult';
  const note = alone && game.bill && game.bill.short ? ALONE_SHORT
    : game.missedWalk ? (alone ? ALONE_MISSED_WALK : MISSED_WALK_NOTE)
    : familyNote(r, alone ? ALONE_NOTES : FAMILY_NOTES, NOTE_RULES);
  return { line: lines.join('. '), note };
}

// The morning's money. An adult pays the rent, and more after a bad walk than after a good one;
// a child finds pocket money by the bread, if nothing was missed and the walk was not too bad.
function charge(summary) {
  const percent = game.result ? game.result.percent : 0;
  game.bill = null;
  if (my.role === 'adult') game.bill = my.payRent(percent / 2);
  else if (!summary.missed.length && percent < NOTE_RULES.highPercent) my.earn(POCKET_MONEY);
}

// Waking up, at home, in bed: a new day (with a `summary` of the last one), or later the same
// day after a nap.
function wake({ nap = false, summary = null } = {}) {
  exitScreen.hide();
  talk.close();
  controls.lent = false;
  captions.clear();
  if (!nap) game.outToday = false;
  decisions.length = 0;
  showDecisionLog();
  cutTo(
    'home',
    { mode: 'wake', nap, summary, day: my.day, bill: bill(), walked: my.walked },
    { back: 0.6, card: nap ? `${my.weekday}\n${my.clock}` : my.weekday },
  );
  clearTimeout(hintTimer);
  if (my.day === 1 && !nap) {
    hud.setHint(controlHint(bindings));
    hintTimer = setTimeout(() => hud.setHint(''), 22000);
  } else hud.setHint('');
  play();
}

// The day is over. Either it is one of the endings, or it is tomorrow.
function tomorrow(summary) {
  game.missedWalk = summary.missed.includes('walk');
  // A day without a walk is noticed: it goes on the bill.
  if (game.missedWalk) game.result = { percent: 24, hesitations: 0, lateMinutes: 0 };
  if (summary.out) return ending('evicted', { dark: true });
  if (summary.curtains) return ending('curtains', { dark: true });
  if (summary.promoted) return ending('observer', { dark: true });
  charge(summary);
  if (game.bill && game.bill.short) {
    if (game.bill.out) return ending('evicted', { dark: true });
    summary = { ...summary, strike: true, strikes: game.bill.strikes };
  }
  // Over supper everybody tells everybody (src/game/memory.js).
  minds.overnight(my.day);
  const morning = things.newDay(my.day);
  if (things.comfort.calm >= CALM_MAX) return ending('content', { dark: true });
  wake({ summary });
  if (morning) setTimeout(() => mode === 'play' && captions.caption({ kind: 'narration', text: morning }), 9000);
  return undefined;
}

// Half past one at night, wherever you are.
function fallAsleep() {
  closeTop();
  captions.clear();
  interlude({ color: '#000', text: BLACKOUT, seconds: 3.5, then: () => tomorrow(my.endDay()) });
}

scenes.home.on('leave', () => {
  go('city', { from: 'home', day: my.day, walked: my.walked, fresh: !game.outToday });
  game.outToday = true;
});
scenes.home.on('sleep', () => {
  const slept = my.sleep();
  if (slept.kind === 'nap') wake({ nap: true });
  else tomorrow(slept.summary);
});
scenes.home.on('escorted', escort);

scenes.city.on('home', () => {
  // You have told the kiosk about your concerns. It has been to see about them.
  if (my.concerns >= CONCERNS_NEEDED) return void ending('curtains');
  // Somebody was on their way to you: they will still be there when you come out. The two who
  // only came to take you to the walk knock at home instead.
  if (scenes.city.life.officials.state === 'coming') game[scenes.city.escorting ? 'fetch' : 'hunted'] = true;
  scenes.city.life.callOff();
  go('home', { mode: 'home', day: my.day, bill: bill(), walked: my.walked });
});
scenes.city.on('walk', () => enterWalk());
scenes.city.on('escorted', escort);
scenes.city.on('lost', () => my.lostThem());
// The two in grey coats have caught up. Nothing is shown and nothing hurts. You feel better now.
scenes.city.on('taken', () => {
  talk.close(); // in the middle of a sentence, or of a page
  closeTop();
  ending(my.robbed ? 'driver' : 'centre'); // there is always a car that needs somebody
});

// --- The end ------------------------------------------------------------------------------------------------------------

// `id` is one of those in src/data/endings.js: a short scene, then the card. `dark` when the
// screen is black already.
function ending(id, { dark = false } = {}) {
  if (mode !== 'play' || isOver() || !ENDING_ORDER.includes(id)) return;
  closeTop();
  captions.clear();
  hud.setHint('');
  hud.setPrompt('');
  objective('');
  sound.hush(1.2);
  const facts = {
    me: my.role,
    weekday: my.weekday,
    day: my.day,
    clock: my.clock,
    credits: my.credits,
    allies: my.allies.length,
    informed: my.informed.length,
    // Only of a walk without a mistake: the card says so.
    laps: decisions.length && decisions.every((d) => d.correct) ? decisions.length : undefined,
  };
  overFacts = facts;
  (dark ? cutTo : go)('ending', { id, facts }, dark ? {} : { out: 0.6 });
}
let overFacts = {};

scenes.ending.on('done', (id) => {
  const isNew = endingsSeen.add(id);
  freeze('card');
  trans = null;
  hud.setInGame(false);
  hud.resetWalkUi();
  hud.setFade('#000', 1);
  captions.clear();
  if (isNew) sound.notice?.();
  endingScreen.show({
    id,
    isNew,
    found: endingsSeen.list(),
    total: ENDING_ORDER.length,
    facts: overFacts,
    onAgain: newGame,
    onTitle: showTitle,
  });
});

// The walk is over, one way or the other.
scenes.hallway.on('end', (result) => {
  const day = dayData(my.day);
  // Took the hallway's own way out, gave up, or stood about once too often.
  if (result.ended !== 'exit') return void ending(result.ended, { dark: true });
  my.walkDone();
  const percentile = walkPercentile(result, SCORING);
  game.result = { ...result, percentile, percent: contributionPercent(percentile, SCORING) };
  game.missedWalk = false;
  const lines = exitScreenLines(
    {
      percentile,
      ordinal: ordinal(percentile),
      hesitations: result.hesitations,
      lateMinutes: result.lateMinutes,
      carryingNotes: false, // the notebook comes with the later days
      number: CITIZEN.number,
      trialLine: day.trial.line,
    },
    EXIT_LINES,
  );
  freeze('card');
  hud.setInGame(false);
  sound.hush(0.8, { keepFx: true }); // the hallway goes quiet, but the door is still heard
  sound.doorSlide();
  things.clue('colour.exit');
  exitScreen.show({
    lines,
    onContinue() {
      exitScreen.hide();
      // Taken straight from home to the walk: this is the first time outside today.
      cutTo('city', { from: 'walk', day: my.day, walked: true, fresh: !game.outToday }, { back: 1.2 });
      game.outToday = true;
      play();
    },
  });
});

function showTitle() {
  freeze('title');
  trans = null;
  talk.close();
  controls.lent = false;
  menu.hide();
  exitScreen.hide();
  endingScreen.hide();
  if (reader.isOpen) reader.close();
  if (cityMap.isOpen) cityMap.close();
  things.close();
  captions.clear();
  sound.resume();
  switchTo('hallway', { backdrop: true });
  sound.setAmbience('none');
  sound.setMusic?.('title');
  hud.setInGame(false);
  hud.resetWalkUi();
  clearTimeout(hintTimer);
  objective('');
  hud.setDay('');
  hud.setHint('');
  title.show();
}

// Showcase mode: one hidden key puts the game back to a fresh start for the next classmate.
// F9, or Alt+Shift+R on keyboards whose top row is brightness and volume. Caught before
// anything else, so it works with a text box open.
window.addEventListener(
  'keydown',
  (e) => {
    if (!(e.code === 'F9' || (e.altKey && e.shiftKey && e.code === 'KeyR'))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    resetSave();
    ai.reset(); // the next classmate gets a fresh session
    ai.probe();
    showTitle();
  },
  true,
);

// --- Frame loop ---------------------------------------------------------------------------------------------------------

let last = performance.now();
let faultRun = 0; // frames in a row that failed
let faultsLogged = 0;
const FAULT_RUN = 90; // about a second and a half of nothing but failures
function frame(now) {
  requestAnimationFrame(frame); // asked for first: whatever goes wrong below, the next frame still comes
  runFrame(now);
}

function runFrame(now = performance.now()) {
  const rawDt = (now - last) / 1000;
  last = now;
  try {
    tick(Math.min(rawDt, 0.05));
    if (mode === 'play' && !trans) view.watchFrameRate(rawDt);
    faultRun = 0;
  } catch (err) {
    // One bad frame must not freeze the game for good in front of a class.
    faultRun += 1;
    if (faultsLogged < 5) {
      faultsLogged += 1;
      console.error(err);
    }
    // Nothing but bad frames: stop the world (which stops the failing) and say so, with a
    // way to start again, rather than leave someone walking about in a stuck game.
    if (faultRun % FAULT_RUN === 0) {
      try {
        showFault();
      } catch {
        // tried; it is asked again after the next run of bad frames
      }
    }
  }
}

let faultPanel = false;
function showFault() {
  if (!faultPanel) {
    hud.panel('fault', {
      title: TITLE,
      body: [MENU.fault],
      buttons: [{ label: MENU.reload, onClick: () => location.reload() }],
    });
    faultPanel = true;
  }
  hud.showPanel('fault', { focus: false }); // not focused: a key still held from the game must not press it
  freeze('fault');
  menu.hide();
}

function tick(dt) {
  let failed = null;
  try {
    if (mode === 'play') {
      if (trans) updateTransition(dt);
      // Reading, typing and fades hold the player still; the world goes on round them.
      controls.enabled = !overlayOpen() && (!trans || trans.phase === 'back');
      controls.update(dt, active.constrain);
      // Behind a card the next place waits: nothing starts until it can be seen.
      if (!(trans && trans.phase === 'hold')) active.update(dt);
      if (active === scenes.hallway) {
        hallSteps.update();
        captions.update(dt); // the other places do this themselves
        updatePlan(dt);
      }
      updateLife(dt);
      updateHunt(dt);
      updateFetch(dt);
      tellStart();
    } else if (mode === 'title' && active.idle) active.idle(dt);
  } catch (err) {
    failed = err;
  }
  // Whatever happened above, the picture is drawn: it never sticks. The first thing that
  // went wrong is the one reported. (Behind the menu there is nothing to see.)
  try {
    if (mode !== 'menu') view.render(active.scene);
  } catch (err) {
    if (!failed) failed = err;
  }
  if (failed) throw failed;
}

// Somebody was looking for you while you were indoors: they find you a moment after you come out.
let huntIn = 0;
function updateHunt(dt) {
  if (!game.hunted || active !== scenes.city || trans) {
    huntIn = 4;
    return;
  }
  huntIn -= dt;
  if (huntIn > 0) return;
  game.hunted = false;
  scenes.city.reported();
}

// The two who take you to your walk do not give up because you went indoors.
let fetchIn = 0;
function updateFetch(dt) {
  if (!game.fetch || trans || (active !== scenes.city && active !== scenes.home)) {
    fetchIn = 8;
    return;
  }
  if (my.walked || my.minutes >= HOURS.walkCloses) {
    game.fetch = false;
    return;
  }
  fetchIn -= dt;
  if (fetchIn > 0) return;
  game.fetch = false;
  if (active === scenes.home) scenes.home.call?.('walk3');
  else scenes.city.fetch?.();
}

const SLIP_AFTER = 15000; // milliseconds
// The first time outside: what is due, and that there is no hurry. Said once.
function tellStart() {
  if (active !== scenes.city || trans) return;
  if (game.toldStart) {
    // A little later, the first thing to look into finds the player (src/data/leads.js).
    if (!game.slip && performance.now() > game.toldStart) game.slip = things.leadStart('between') || true;
    return;
  }
  game.toldStart = performance.now() + SLIP_AFTER;
  objective(FIRST_STEPS[my.role].replace('{map}', bindings.label('map')), 25);
  if (view.chip === 'none') hud.toast(MENU.noChip, 8000); // seen better here than behind the title
}

// A few words at the top of the screen, for a while.
let tellTimer = 0;
function objective(text, seconds = 12) {
  clearTimeout(tellTimer);
  hud.setObjective(text || '');
  if (text) tellTimer = setTimeout(() => hud.setObjective(''), seconds * 1000);
}

showTitle();
requestAnimationFrame(frame);

// While the title is being read, the city is made ready: otherwise the first step out of the
// front door waits for all of it at once.
setTimeout(() => {
  if (active !== scenes.city) scenes.city.prepare(view);
}, 400);

// Test hooks: only in dev, or with the debug key in the address. Not part of the game.
debugAllowed().then((ok) => {
  DEBUG = ok;
  if (ok) installHooks();
}, () => {});
function installHooks() {
  const { hallway, city, home } = scenes;
  window.__se = {
    frame: runFrame, // one pass of the real frame loop, for when the page is hidden and the browser sends none
    view,
    controls,
    bindings,
    hud,
    captions,
    reader,
    cityMap,
    menu,
    talkBox,
    talk,
    dialogue,
    ai,
    exitScreen,
    endingScreen,
    endingsSeen,
    title,
    sound,
    settings,
    scenes,
    hallway,
    city,
    home,
    FORWARD,
    BACK,
    play,
    openMenu,
    newGame,
    wake,
    my,
    duty,
    ending,
    showTitle,
    decisions,
    decisionLine,
    things,
    minds,
    get game() {
      return game;
    },
    get mode() {
      return mode;
    },
    // Jump straight to a scene, e.g. cut('city', { from: 'walk', walked: true }).
    cut(name, opts) {
      title.hide();
      exitScreen.hide();
      endingScreen.hide();
      cutTo(name, opts);
      play();
    },
    // Advance the simulation by hand (rendering loops do not run in hidden tabs).
    step(seconds, dt = 1 / 60) {
      for (let t = 0; t < seconds; t += dt) tick(dt);
    },
    info() {
      const l = hallway.logic;
      const at = hallway.local;
      return {
        mode,
        scene: active.name,
        day: my.day,
        clock: my.clock,
        credits: my.credits,
        strikes: my.strikes,
        suspicion: Math.round(my.suspicion),
        s: +at.s.toFixed(2),
        side: +at.x.toFixed(2),
        x: +controls.x.toFixed(2),
        z: +controls.z.toFixed(2),
        yaw: +controls.yaw.toFixed(2),
        eye: +controls.eye.toFixed(2),
        counter: l ? l.state.counter : null,
        ended: l ? l.state.ended : null,
        loop: l && l.state.current ? { ...l.state.current, beat: undefined } : null,
        anomalyShown: hallway.anomalyFx.current,
        exitOpen: hallway.exitOpen,
        canMove: controls.canMove,
        enabled: controls.enabled,
        locked: controls.locked,
        caption: document.querySelector('.cap.show .cap-text')?.textContent || '',
        prompt: document.querySelector('.prompt.show')?.textContent || '',
        objective: document.querySelector('.objective.show')?.textContent || '',
        noticed: game.noticed.size,
        reports: game.reports,
        officials: city.life.officials.state,
        quality: view.quality,
        trans: trans && trans.phase,
        calls: view.renderer.info.render.calls,
        triangles: view.renderer.info.render.triangles,
      };
    },
  };
}
