import { createRenderer } from './engine/renderer.js';
import { createControls } from './engine/controls.js';
import { createHud, controlHint } from './ui/hud.js';
import { createCaptions } from './ui/captions.js';
import { createTalkBox } from './ui/talkBox.js';
import { createExitScreen } from './ui/exitScreen.js';
import { createTitleScreen } from './ui/titleScreen.js';
import { createPauseMenu } from './ui/pauseMenu.js';
import { createReader } from './ui/reader.js';
import { createCityMap } from './ui/cityMap.js';
import { createSound } from './audio/sound.js';
import { createSettings, TEXT_SCALE } from './game/settings.js';
import { createBindings } from './game/bindings.js';
import { createDialogue } from './game/dialogue.js';
import { createTalk } from './game/talk.js';
import { createAiClient } from './game/aiClient.js';
import { CHARACTERS } from './data/dialogue/index.js';
import { createWalk } from './scenes/walk.js';
import { createHome } from './scenes/home.js';
import { createCity } from './scenes/city.js';
import { createStepper } from './scenes/sceneKit.js';
import { FORWARD, BACK } from './game/loopLogic.js';
import { ordinal } from './game/scoring.js';
import { walkPercentile, contributionPercent, exitScreenLines, familyNote, signed, fill } from './game/walkRules.js';
import { dayData, CITIZEN, SCORING, EXIT_LINES, BILL, CARDS, FAMILY_NOTES, NOTE_RULES } from './data/days.js';
import { RULES, MENU, TALK, GIVE_UP } from './data/uiText.js';
import { THINGS, CITY_HINTS, MAP_TITLE, TAKEN, REPORTED, AT_THE_DOOR, MISSED_WALK_NOTE, WAKE_UP } from './data/world.js';
import { TITLE, CONTENT_WARNING, CREDITS } from './data/credits.js';

// Boot and flow. There is no order to the game: you wake up at home, and from there every
// place is open. Home, the city and the hallway are three scenes joined by doors:
//
//   home  <- front door ->  city  <- students' door ->  hallway (the Daily Walk)
//
// Sleeping (whenever the player likes) starts the next day.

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

// What the whole game is doing:
//   'title'  the title screen      'menu'  stopped, behind the (opaque) menu
//   'play'   in the world          'card'  an exit screen or an ending has the screen
//   'fault'  stopped for good after a run of failed frames
let mode = 'title';
let trans = null; // a fade between scenes, or an interlude
let hintTimer = 0;

// Which day it is and what has happened. Nothing here is saved: a reload is a new game.
const fresh = () => ({
  day: 1,
  walkedToday: false,
  outToday: false, // has been out of the front door since waking
  result: null, // how the last walk went
  missedWalk: false, // the day before ended without one
  reports: 0,
  rested: false, // woke up today after a stay at the Wellness Centre
  noticed: new Set(), // ids from THINGS
  places: new Set(), // ids from PLACES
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

// --- Things on top of the world: a close-up, the map, a conversation ---------------------------------

const overlayOpen = () => reader.isOpen || cityMap.isOpen || talkBox.isOpen;

// The mouse goes back to the game when the last of them has closed.
function backToWorld() {
  if (mode !== 'play' || overlayOpen()) return;
  keepCalm();
  controls.capture();
}

const closeKeys = () => `${bindings.label('use')} / Esc`;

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
  if (mode !== 'play' || overlayOpen() || trans) return undefined;
  if (active !== scenes.city) return captions.caption({ kind: 'hint', text: CITY_HINTS.mapOnlyOutside });
  controls.clearKeys();
  controls.release();
  sound.paper?.();
  return cityMap.open({ ...scenes.city.map(game.places), keys: `${bindings.label('map')} / Esc`, onClose: backToWorld });
}

const noticedLine = () => fill(CITY_HINTS.noticed, { found: game.noticed.size, total: THINGS.length });

function toggleNotes() {
  if (reader.isOpen) return reader.close();
  if (mode !== 'play' || overlayOpen() || trans) return undefined;
  const found = THINGS.filter((t) => game.noticed.has(t.id));
  return read({
    kind: 'note',
    title: noticedLine(),
    lines: found.length ? found.map((t) => t.name) : [CITY_HINTS.nothingNoticed],
  });
}

function notice(id) {
  if (game.noticed.has(id) || !THINGS.some((t) => t.id === id)) return;
  game.noticed.add(id);
  sound.notice?.();
  hud.toast(game.noticed.size === THINGS.length ? CITY_HINTS.allNoticed : noticedLine());
}

// --- Conversations --------------------------------------------------------------------------------------
// A model answers through /api/chat when one is set up on this site; otherwise, and whenever it
// fails, the reply is a hand-written one from src/data/dialogue.

const dialogue = createDialogue(CHARACTERS);
const ai = createAiClient({ skip: (id) => !!(CHARACTERS[id] && CHARACTERS[id].only) });
ai.probe(); // asked once, in the background, long before anyone types
const talk = createTalk({
  talkBox,
  hud,
  dialogue,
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
  onClose(was) {
    // The scene first: the person carries on, walks off, or reports what was said.
    if (active.talkEnded) active.talkEnded(was);
    // They get a last word as you walk away, if you said anything and they did not go first.
    if (was.act || !was.history.some((h) => h.who === 'you')) return;
    const bye = dialogue.goodbye(was.id, { place: was.place });
    if (bye) captions.caption({ kind: 'dialogue', speaker: dialogue.name(was.id), text: bye });
  },
});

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
  talkTo(id, opts) {
    if (mode !== 'play' || trans || overlayOpen()) return false;
    captions.clear(); // whatever was being said is behind the box now
    return talk.open(id, opts);
  },
  talking: () => talkBox.isOpen,
  busy: () => overlayOpen() || (!!trans && trans.phase !== 'back'),
  reports: () => game.reports,
  reported() {
    game.reports += 1;
  },
};

const scenes = {
  hallway: createWalk(ctx),
  home: createHome(ctx),
  city: createCity(ctx),
};
let active = scenes.hallway;

// --- Settings ---------------------------------------------------------------------------------------------

function applySetting(key, value) {
  if (key === 'muted') sound.setMuted(!!value);
  else if (key === 'volume') sound.setVolume(value);
  else if (key === 'music') sound.setMusicLevel(value);
  else if (key === 'sensitivity') controls.sensitivity = Number(value) || 1;
  else if (key === 'invertY') controls.invertY = !!value;
  else if (key === 'textSize') {
    document.documentElement.style.setProperty('--ui-scale', String(TEXT_SCALE[value] || 1));
  } else if (key === 'fullscreen') {
    if (!value && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  } else if (key === 'graphics') {
    if (value === 'low' || value === 'high') view.setQuality(value);
    else {
      // Auto starts from high again and drops by itself only if the frame rate asks for it.
      view.setQuality('high', { byAuto: true });
      view.auto = true;
    }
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
scenes.hallway.on('flicker', () => sound.flicker());
// In the hallway the footsteps come back half a second late.
const hallSteps = createStepper(controls, () => sound.footstep({ echo: true }));

// The decision log: a test overlay, toggled with L. One line for every lap that is over.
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
  rules: RULES,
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
    found: THINGS.filter((t) => game.noticed.has(t.id)).map((t) => ({ title: t.name, text: t.text })),
    total: THINGS.length,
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
  if (calm()) {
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
  hud.hidePanel('day');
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
  freeze('menu');
  sound.suspend();
  menu.show();
}

// Close the thing on top of the world, if there is one.
function closeTop() {
  if (talkBox.isOpen) talk.close();
  else if (reader.isOpen) reader.close();
  else if (cityMap.isOpen) cityMap.close();
  else return false;
  return true;
}

// Esc closes whatever is on top; with nothing open it brings up the menu.
controls.on('escape', ({ source } = {}) => {
  if (mode === 'menu') {
    if (source === 'key') menu.back();
    return;
  }
  if (mode !== 'play' || closeTop()) return;
  if (source === 'unlock' && calm()) controls.capture();
  else openMenu();
});

// Looking at another window stops the game, behind the menu.
controls.on('blur', () => {
  lostFocus = true; // looked at again when the moment is over
  if (mode === 'play' && !talkBox.isOpen && !calm()) openMenu();
});

controls.on('use', () => {
  if (mode !== 'play') return;
  if (reader.isOpen) return void reader.close();
  if (cityMap.isOpen) return void cityMap.close();
  if (trans) return void (trans.skip && trans.skip());
  if (talkBox.isOpen) return;
  if (captions.blocking) return void captions.advance();
  if (active.interact) active.interact();
});
controls.on('map', toggleMap);
controls.on('notes', toggleNotes);
controls.on('jump', () => sound.jump?.());
controls.on('land', (force) => sound.land?.(force));

// --- Going from one place to another --------------------------------------------------------------------------------

function switchTo(name, opts) {
  active = scenes[name];
  captions.clear(); // nothing said in the last place follows you into the next
  if (reader.isOpen) reader.close();
  if (cityMap.isOpen) cityMap.close();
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
  trans = { name, opts, out, hold: card ? 1.7 : hold, back, color, card, t: 0, phase: 'out' };
}

// The same, starting from a screen that is already dark.
function cutTo(name, opts, { back = 0.9, card = '', color = '#000' } = {}) {
  hud.setFade(color, 1);
  trans = { name, opts, out: 0, hold: card ? 1.7 : 0.1, back, color, card, t: 0, phase: 'out' };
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

function newGame() {
  game = fresh();
  title.hide();
  startDay();
}

// What is on the fridge this morning: yesterday's walk, in money.
function bill() {
  const r = game.result;
  if (!r) return null;
  const line = fill(BILL.line, { number: CITIZEN.number, percent: signed(r.percent) });
  const note = game.missedWalk ? MISSED_WALK_NOTE : familyNote(r, FAMILY_NOTES, NOTE_RULES);
  return { line: game.reports ? `${line}. ${REPORTED.bill}` : line, note };
}

// Every day begins at home, in bed.
function startDay({ rested = false } = {}) {
  stopKnocks(); // whoever was at the door yesterday, or in the last player's game
  exitScreen.hide();
  hud.hidePanel('day');
  talk.close();
  controls.lent = false;
  captions.clear();
  game.walkedToday = false;
  game.outToday = false;
  game.rested = rested;
  decisions.length = 0;
  showDecisionLog();
  cutTo('home', { mode: 'wake', day: game.day, bill: bill(), walked: false, rested }, { back: 0.6, card: dayData(game.day).card });
  clearTimeout(hintTimer);
  if (game.day === 1) {
    hud.setHint(controlHint(bindings));
    hintTimer = setTimeout(() => hud.setHint(''), 22000);
  } else hud.setHint('');
  play();
}

function nextDay(opts) {
  // A day without a walk is noticed: it goes on the bill.
  game.missedWalk = !game.walkedToday;
  if (game.missedWalk) game.result = { percent: 24, hesitations: 0, lateMinutes: 0 };
  game.day += 1;
  startDay(opts);
}

scenes.home.on('leave', () => {
  stopKnocks(); // nobody knocks at the door you just came out of
  go('city', { from: 'home', day: game.day, walked: game.walkedToday, fresh: !game.outToday, rested: game.rested });
  game.outToday = true;
});
scenes.home.on('sleep', () => nextDay());

scenes.city.on('home', () => {
  // Somebody was on their way to you: they try the door.
  if (scenes.city.life.officials.state === 'coming') knockAt = 4;
  scenes.city.life.callOff();
  go('home', { mode: 'home', day: game.day, bill: bill(), walked: game.walkedToday, rested: game.rested });
});
scenes.city.on('walk', () => {
  decisions.length = 0;
  showDecisionLog();
  sound.doorSeal();
  go('hallway', { day: dayData(game.day) });
});
// The two in grey coats have caught up. Nothing is shown and nothing hurts. You feel better now.
scenes.city.on('taken', () => {
  talk.close(); // in the middle of a sentence, or of a page
  closeTop();
  sound.hush?.(1.2);
  interlude({
    color: '#f4f3ef',
    text: [TAKEN.title, '', ...TAKEN.lines].join('\n'),
    seconds: 7.5,
    then() {
      game.reports = 0;
      nextDay({ rested: true });
    },
  });
});

let knockAt = 0;
let knocks = 0;
function stopKnocks() {
  knockAt = 0;
  knocks = 0;
}
function updateKnock(dt) {
  if (!knockAt || active !== scenes.home || trans) return;
  knockAt -= dt;
  if (knockAt > 0) return;
  if (knocks === 0) sound.knock?.();
  captions.caption({ kind: 'hint', text: AT_THE_DOOR.knock[knocks] });
  knocks += 1;
  knockAt = knocks < AT_THE_DOOR.knock.length ? 5 : 0;
  if (!knockAt) knocks = 0;
}

// A card that ends a run: a title, some lines, and a way on.
function showCard({ title: heading, lines, again }) {
  freeze('card');
  trans = null;
  sound.hush(1.2);
  hud.setInGame(false);
  hud.resetWalkUi();
  hud.setFade('#000', 1);
  captions.clear();
  hud.panel('day', {
    title: heading,
    body: lines,
    buttons: [
      { label: again, onClick: () => startDay() },
      { label: MENU.title, onClick: () => showTitle(), ghost: true },
    ],
  });
  hud.showPanel('day', { focus: false });
}

// The walk is over, one way or the other.
scenes.hallway.on('end', (result) => {
  const day = dayData(game.day);
  if (result.ended !== 'exit') {
    // Took the hallway's own way out, gave up, or stood about once too often.
    const card = CARDS[result.ended] || CARDS.walker;
    showCard({ title: card.title, lines: card.lines, again: WAKE_UP });
    return;
  }
  const percentile = walkPercentile(result, SCORING);
  game.result = { ...result, percentile, percent: contributionPercent(percentile, SCORING) };
  game.walkedToday = true;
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
  exitScreen.show({
    lines,
    onContinue() {
      exitScreen.hide();
      cutTo('city', { from: 'walk', day: game.day, walked: true, fresh: true }, { back: 1.2 });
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
  if (reader.isOpen) reader.close();
  if (cityMap.isOpen) cityMap.close();
  hud.hidePanel('day');
  captions.clear();
  sound.resume();
  switchTo('hallway', { backdrop: true });
  sound.setAmbience('none');
  sound.setMusic?.('title');
  hud.setInGame(false);
  hud.resetWalkUi();
  clearTimeout(hintTimer);
  clearTimeout(tellTimer);
  stopKnocks();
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
      }
      updateKnock(dt);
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

// The first time outside: where the walk is, and that there is no hurry. Said once.
function tellStart() {
  if (game.toldStart || active !== scenes.city || trans) return;
  game.toldStart = true;
  hud.setObjective(CITY_HINTS.start);
  clearTimeout(tellTimer);
  tellTimer = setTimeout(() => hud.setObjective(''), 12000);
}
let tellTimer = 0;

showTitle();
requestAnimationFrame(frame);

// Test hooks: only in dev, or with ?debug in the address. Not part of the game.
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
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
    startDay,
    showTitle,
    decisions,
    decisionLine,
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
      hud.hidePanel('day');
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
        day: game.day,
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
