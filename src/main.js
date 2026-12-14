import { createRenderer } from './engine/renderer.js';
import { createControls } from './engine/controls.js';
import { createHud, CONTROL_HINT } from './ui/hud.js';
import { createCaptions } from './ui/captions.js';
import { createOverlays } from './ui/overlays.js';
import { createCloseLooks } from './ui/closeLooks.js';
import { createTalkBox } from './ui/talkBox.js';
import { createExitScreen } from './ui/exitScreen.js';
import { createTitleScreen, buildSettingsControls } from './ui/titleScreen.js';
import { createSound } from './audio/sound.js';
import { createSettings, TEXT_SCALE } from './game/settings.js';
import { createDialogue } from './game/dialogue.js';
import { createTalk } from './game/talk.js';
import { createAiClient } from './game/aiClient.js';
import { CHARACTERS } from './data/dialogue/index.js';
import { createWalk } from './scenes/walk.js';
import { createKitchen } from './scenes/kitchen.js';
import { createStreet } from './scenes/street.js';
import { createStepper } from './scenes/sceneKit.js';
import { FORWARD, BACK } from './game/loopLogic.js';
import { ordinal } from './game/scoring.js';
import { walkPercentile, contributionPercent, exitScreenLines, familyNote, signed, fill } from './game/walkRules.js';
import { dayData, DAYS, CITIZEN, SCORING, EXIT_LINES, BILL, CARDS, FAMILY_NOTES, NOTE_RULES } from './data/days.js';
import { RULES, MENU, TALK } from './data/uiText.js';
import { TITLE, CONTENT_WARNING, CREDITS } from './data/credits.js';

// Boot and flow: title screen, then a day:
// the morning walk -> the exit screen -> the rest of the day outside -> home -> sleep.

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const closeLooks = createCloseLooks(uiRoot); // pictures sit under the captions and the HUD
const overlays = createOverlays(uiRoot);
const hud = createHud(uiRoot);
const captions = createCaptions(uiRoot);
const talkBox = createTalkBox(uiRoot);
const exitScreen = createExitScreen(uiRoot);
const settings = createSettings();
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
const controls = createControls(canvas, view.camera);

let mouseLent = false; // a text box has the mouse for now
let paused = true;

const ctx = {
  view,
  controls,
  hud,
  captions,
  overlays,
  closeLooks,
  talkBox,
  sound,
  settings,
  talking: () => talkBox.isOpen,
  // Typing needs the mouse back; the scene says when it is finished.
  releaseMouse() {
    mouseLent = true;
    controls.lent = true;
    controls.clearKeys();
    controls.releaseLock();
  },
  captureMouse() {
    mouseLent = false;
    controls.lent = false;
    if (!paused) controls.requestLock();
  },
  // What the player typed when Theo asked about the tiles. The story goes on the same way.
  onAnswer(text) {
    session.answer = String(text || '');
  },
  // Open a conversation with a character. Returns true if it opened.
  talkTo: (id, opts) => talk.open(id, opts),
};
const session = { answer: '' };

// Typed conversations. A model answers through /api/chat when one is set up on this site;
// otherwise, and whenever it fails, the reply is the hand-written line from src/data/dialogue.
const dialogue = createDialogue(CHARACTERS);
const ai = createAiClient({ skip: (id) => !!(CHARACTERS[id] && CHARACTERS[id].only) });
ai.probe(); // asked once, in the background, long before anyone types
const talk = createTalk({
  talkBox,
  hud,
  dialogue,
  text: TALK,
  releaseMouse: ctx.releaseMouse,
  captureMouse: ctx.captureMouse,
  respond: (question) => ai.respond(question),
  onClose({ id, place, history }) {
    // They get a last word as you walk away, if you said anything.
    if (!history.some((h) => h.who === 'you')) return;
    const bye = dialogue.goodbye(id, { place });
    if (bye) captions.caption({ kind: 'dialogue', speaker: dialogue.name(id), text: bye });
  },
});

const scenes = {
  hallway: createWalk(ctx),
  kitchen: createKitchen(ctx),
  street: createStreet(ctx),
};
let active = scenes.hallway; // the corridor is the backdrop of the title screen
let inDay = false; // false on the title screen and the end-of-day panel
let trans = null; // a fade between scenes
let hintTimer = 0;

// --- Settings ---------------------------------------------------------------------------------

function applySetting(key, value) {
  if (key === 'muted') sound.setMuted(!!value);
  else if (key === 'sensitivity') controls.sensitivity = Number(value) || 1;
  else if (key === 'invertY') controls.invertY = !!value;
  else if (key === 'textSize') {
    document.documentElement.style.setProperty('--ui-scale', String(TEXT_SCALE[value] || 1));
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
  if (byAuto && name === 'low' && inDay) hud.toast(MENU.lowGraphics);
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

// --- Sound hooks ---------------------------------------------------------------------------------

const unlockSound = () => sound.unlock();
window.addEventListener('pointerdown', unlockSound);
window.addEventListener('keydown', unlockSound);

// The HUD's wristband makes the sounds it shows.
const wrap = (name, play) => {
  const original = hud[name];
  hud[name] = (...args) => {
    play(...args);
    return original(...args);
  };
};
wrap('ding', () => sound.ding());
wrap('bandWarn', () => sound.blip());
wrap('theoBand', (text) => text && sound.blip());

// The band dings on every turn back, right or wrong.
scenes.hallway.on('decision', (result) => result.ding && hud.ding());

// --- The decision log: a test overlay, toggled with L ------------------------------------------------
// One line for every decision the hallway evaluates: which lap, whether it had an anomaly,
// what the player did, and the counter before and after. It only ever shows laps that are
// over, so it gives nothing away about the one being walked.
const decisions = [];
let decisionLogOn = false;
const pad = (v, n) => String(v).padEnd(n);
function decisionLine(d) {
  const lap = d.lap === 0 ? 'lap 0 (loop zero)' : `lap ${d.lap}`;
  const anomaly = d.loop && d.loop.anomaly ? `anomaly: ${d.loop.anomaly}` : 'anomaly: none';
  const choice = d.move === BACK ? 'TURNED BACK' : 'WALKED ON';
  const verdict = d.loop && d.loop.kind === 'baseline' ? (d.correct ? 'free pass' : 'walk it again') : d.correct ? 'right' : 'WRONG, reset';
  return `${pad(lap, 18)} ${pad(anomaly, 22)} ${pad(choice, 12)} counter ${d.counterBefore} -> ${d.counter}   ${verdict}`;
}
function showDecisionLog() {
  if (!decisionLogOn) return hud.setDebug('');
  const head = `DECISION LOG (L hides it) — ${decisions.length} decision${decisions.length === 1 ? '' : 's'} this walk`;
  hud.setDebug([head, ...decisions.slice(-12).map(decisionLine)].join('\n'));
}
scenes.hallway.on('decision', (result) => {
  decisions.push(result);
  showDecisionLog();
});
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyL' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; // typing to someone
  decisionLogOn = !decisionLogOn;
  showDecisionLog();
});
scenes.hallway.on('flicker', () => sound.flicker());
// In the hallway the footsteps come back half a second late.
const hallSteps = createStepper(controls, () => sound.footstep({ echo: true }));

// --- Title (made early: the pause logic asks whether it is open) -----------------------------------

const title = createTitleScreen(uiRoot, {
  settings,
  title: TITLE,
  rules: RULES,
  warning: CONTENT_WARNING,
  credits: CREDITS,
  controlsHint: CONTROL_HINT,
  onStart: () => {
    sound.unlock();
    ai.probe();
    startDay();
  },
  onResetSave: resetSave,
});

// --- Play, pause -----------------------------------------------------------------------------------

let faulted = false; // the game stopped itself after a run of failed frames: only a reload starts it again
const menuOpen = () =>
  faulted || title.isOpen || hud.isPanelOpen('day') || hud.isPanelOpen('nogl') || exitScreen.isOpen || !inDay;

function play() {
  if (faulted) return;
  paused = false;
  controls.enabled = !trans || trans.phase === 'back'; // not while a fade is still going dark
  controls.clearKeys();
  hud.hidePanel('pause');
  hud.hidePanel('day');
  hud.setInGame(true);
  sound.resume();
  if (mouseLent) return; // a text box is open: leave the mouse free
  canvas.focus({ preventScroll: true });
  controls.requestLock();
}

// "Click to play" whenever the game is running but the mouse is not captured (the browser
// only captures it on a click, and gives it back on Esc or when the window loses focus).
let clickToPlayOn = false;
let unlockedFor = 0;
function updateClickToPlay(dt) {
  // (Where the mouse can never be captured there is nothing to wait for: drag to look.)
  const waiting = !paused && inDay && !controls.locked && !controls.lockUnavailable && !mouseLent && !talkBox.isOpen && !trans && !menuOpen();
  unlockedFor = waiting ? unlockedFor + dt : 0;
  const show = unlockedFor > 0.35; // not for the instant between the click and the capture
  if (show !== clickToPlayOn) {
    clickToPlayOn = show;
    hud.setClickToPlay(show ? MENU.clickToPlay : '');
  }
}

function pause() {
  if (paused) return;
  paused = true;
  controls.enabled = false;
  controls.clearKeys();
  controls.releaseLock();
  sound.suspend();
  hud.showPanel('pause');
}

// Stop the game without the pause panel (a menu or an ending is taking over the screen).
function stopForMenu() {
  paused = true;
  controls.enabled = false;
  controls.clearKeys();
  controls.releaseLock();
  hud.hidePanel('pause');
  hud.setInGame(false);
}

// The pause panel: the rules again, the settings, and a way out.
{
  const panel = hud.panel('pause', {
    title: MENU.paused,
    body: [...RULES, CONTROL_HINT],
    buttons: [
      { label: MENU.resume, onClick: play },
      { label: MENU.title, onClick: () => showTitle(), ghost: true },
    ],
  });
  const box = panel.querySelector('.panel-box');
  box.insertBefore(buildSettingsControls(settings), box.querySelector('button'));
  // Clicking anywhere outside the box carries on too.
  panel.addEventListener('mousedown', (e) => {
    if (e.target === panel && e.button === 0) play();
  });
}

controls.on('pause', ({ source } = {}) => {
  if (menuOpen()) return;
  if (source === 'unlock' && (mouseLent || talkBox.isOpen)) return; // we gave the mouse back on purpose
  if (!paused) pause();
  else if (source === 'key') play(); // losing the mouse lock can pause, never resume
});

controls.on('lock', (locked) => {
  // A lock that arrives late, over a panel, would hide the cursor: give it straight back.
  if (locked && (paused || mouseLent)) controls.releaseLock();
});

// E, Space, click, Enter: first dismiss a story line, otherwise use whatever is in front.
function onInteract() {
  if (paused || trans || talkBox.isOpen) return;
  // While a story line is held, the key only ever moves the story on.
  if (captions.blocking) {
    captions.advance();
    return;
  }
  if (active.interact) active.interact();
}
controls.on('interact', onInteract);
// Enter: dismiss a story line, otherwise talk to whoever is nearest.
controls.on('talk', () => {
  if (paused || trans || talkBox.isOpen) return;
  if (captions.blocking) {
    captions.advance();
    return;
  }
  if (active.talk && active.talk()) return;
  if (active.interact) active.interact();
});

// --- Moving between scenes -----------------------------------------------------------------------------

function switchTo(name, opts) {
  active = scenes[name];
  captions.clear(); // nothing said in the last place follows you into the next
  controls.stop();
  controls.canRun = name !== 'hallway'; // Shift walks faster, outside the hallway only
  view.camera.far = active.far || 80;
  view.camera.updateProjectionMatrix();
  active.start(opts);
  hallSteps.reset();
  if (name === 'hallway') sound.setAmbience('hallway');
}

// Fade to black, change scene, fade back in.
function go(name, opts, { out = 0.5, hold = 0.25, back = 0.8, onDark = null } = {}) {
  trans = { name, opts, out, hold, back, onDark, t: 0, phase: 'out' };
  controls.enabled = false;
  controls.clearKeys();
}

// Change scene at once behind a black screen, then fade in.
// `card` is a line of text held on the black for a moment first (the day's title).
function cutTo(name, opts, back = 0.9, card = '') {
  hud.setFade('#000', 1);
  switchTo(name, opts);
  hud.setFade('#000', 1);
  if (card) hud.setCenterText(card, 1, { card: true });
  trans = { name, opts, out: 0, hold: card ? 1.7 : 0.1, back, onDark: null, card, t: 0, phase: 'hold' };
  controls.enabled = false; // nothing moves until the picture comes back
  controls.clearKeys();
}

function updateTransition(dt) {
  const tr = trans;
  tr.t += dt;
  if (tr.phase === 'out') {
    hud.setFade('#000', Math.min(1, tr.t / tr.out));
    if (tr.t >= tr.out) {
      tr.phase = 'hold';
      tr.t = 0;
      switchTo(tr.name, tr.opts);
      hud.setFade('#000', 1);
      if (tr.onDark) tr.onDark();
    }
  } else if (tr.phase === 'hold') {
    hud.setFade('#000', 1);
    if (tr.t >= tr.hold) {
      tr.phase = 'back';
      tr.t = 0;
      if (tr.card) hud.setCenterText('');
      controls.enabled = !paused;
    }
  } else {
    hud.setFade('#000', 1 - Math.min(1, tr.t / tr.back));
    if (tr.t >= tr.back) trans = null;
  }
}

// --- The day ---------------------------------------------------------------------------------------------

// Which day it is, and how this morning's walk went (null until the exit screen).
const game = { day: 1, result: null };

function startDay() {
  title.hide();
  exitScreen.hide();
  hud.hidePanel('day');
  talk.close();
  talkBox.close();
  mouseLent = false;
  controls.lent = false;
  inDay = true;
  game.result = null;
  decisions.length = 0;
  showDecisionLog();
  const day = dayData(game.day);
  // Every day begins in the hallway: the morning walk is not optional.
  cutTo('hallway', { day }, 1.3, day.card);
  sound.doorSeal();
  hud.setHint(CONTROL_HINT);
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hud.setHint(''), 14000);
  play();
}

// What is different in the city by the end of `upTo` (a day number), for the ending cards.
function changesSoFar(upTo) {
  return DAYS.filter((d) => d.day <= upTo).flatMap((d) => d.changes || []);
}

// A card that ends the day or the game: a title, some lines, and what has changed.
function showCard({ title: heading, lines, changes, again, footer = [] }) {
  stopForMenu();
  inDay = false;
  trans = null;
  sound.hush(1.2);
  hud.resetWalkUi();
  hud.setFade('#000', 1);
  captions.clear();
  closeLooks.hide();
  overlays.hide();
  hud.panel('day', {
    title: heading,
    body: [...lines, CARDS.changesTitle, ...(changes.length ? changes : [CARDS.noChanges]), ...footer],
    buttons: [
      { label: again, onClick: () => startDay() },
      { label: MENU.title, onClick: () => showTitle(), ghost: true },
    ],
  });
  hud.showPanel('day', { focus: false });
}

// The morning walk is over, one way or the other.
scenes.hallway.on('end', (result) => {
  const day = dayData(game.day);
  if (result.ended === 'walker') {
    // Took the false exit (the walk has just said the first line of the card itself).
    // Nothing that happened today has reached the city yet.
    showCard({ title: CARDS.walker.title, lines: CARDS.walker.lines.slice(1), changes: changesSoFar(game.day - 1), again: MENU.tryAgain });
    return;
  }
  const percentile = walkPercentile(result, SCORING);
  const percent = contributionPercent(percentile, SCORING);
  game.result = { ...result, percentile, percent };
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
  stopForMenu();
  sound.hush(0.8, { keepFx: true }); // the hallway goes quiet, but the door is still heard
  sound.doorSlide();
  exitScreen.show({
    lines,
    onContinue: () => {
      exitScreen.hide();
      inDay = true;
      cutTo('street', { mode: 'day', day }, 1.2);
      play();
    },
  });
});

// The rest of the day ends at the front door...
scenes.street.on('done', ({ mode, to } = {}) => {
  if (mode === 'day' && to === 'home') {
    const r = game.result || { percent: 0, hesitations: 0, lateMinutes: 0 };
    const bill = {
      line: fill(BILL.line, { number: CITIZEN.number, percent: signed(r.percent) }),
      note: familyNote(r, FAMILY_NOTES, NOTE_RULES),
    };
    cutTo('kitchen', { mode: 'evening', bill }, 1.0);
  }
});

// ...and the day ends in bed.
scenes.kitchen.on('done', (arg) => {
  if (!arg || arg.mode !== 'evening') return;
  const r = game.result || { percent: 0 };
  showCard({
    title: fill(CARDS.dayComplete.title, { day: game.day }),
    lines: [...CARDS.dayComplete.lines, fill(CARDS.dayComplete.bill, { percent: signed(r.percent) })],
    changes: changesSoFar(game.day),
    footer: [CARDS.moreDays],
    again: MENU.playAgain,
  });
});

function showTitle() {
  stopForMenu();
  inDay = false;
  trans = null;
  talk.close();
  talkBox.close();
  mouseLent = false;
  controls.lent = false;
  exitScreen.hide();
  hud.hidePanel('day');
  captions.clear();
  closeLooks.hide();
  overlays.hide();
  sound.resume();
  sound.setChant(0);
  switchTo('hallway', { backdrop: true });
  sound.setAmbience('none'); // the title screen is quiet
  hud.resetWalkUi();
  clearTimeout(hintTimer);
  hud.setHint('');
  title.show();
}

// Showcase mode: one hidden key puts the game back to a fresh Day 1 for the next classmate.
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

// --- Frame loop ----------------------------------------------------------------------------------------------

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
    if (!paused && !trans) view.watchFrameRate(rawDt);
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
  faulted = true;
  paused = true;
  if (!faultPanel) {
    hud.panel('fault', {
      title: TITLE,
      body: [MENU.fault],
      buttons: [{ label: MENU.reload, onClick: () => location.reload() }],
    });
    faultPanel = true;
  }
  hud.showPanel('fault', { focus: false }); // not focused: a key still held from the game must not press it
  stopForMenu(); // last: the message is up even if giving the mouse back fails
}

let stepping = false; // the test hook is driving the game by hand, with no mouse to wait for
function tick(dt) {
  let failed = null;
  try {
    if (!paused) {
      if (trans) updateTransition(dt);
      // The world waits while you type to someone, and while it is waiting for the click
      // that gives it the mouse (or the band would note a hesitation nobody made).
      if (!talk.current && !(clickToPlayOn && !stepping)) {
        controls.update(dt, active.constrain);
        active.update(dt);
        if (active === scenes.hallway) hallSteps.update();
      }
    }
    updateClickToPlay(dt);
  } catch (err) {
    failed = err;
  }
  // Whatever happened above, the picture is drawn: it never sticks. The first thing that
  // went wrong is the one reported.
  try {
    view.render(active.scene);
  } catch (err) {
    if (!failed) failed = err;
  }
  if (failed) throw failed;
}

showTitle();
requestAnimationFrame(frame);

// Test hooks: only in dev, or with ?debug in the address. Not part of the game.
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
  const hallway = scenes.hallway;
  window.__se = {
    frame: runFrame, // one pass of the real frame loop, for when the page is hidden and the browser sends none
    view,
    controls,
    hud,
    captions,
    overlays,
    closeLooks,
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
    FORWARD,
    BACK,
    play,
    pause,
    startDay,
    showTitle,
    game,
    decisions,
    decisionLine,
    // Jump straight to a scene, e.g. cut('street', { mode: 'after' }).
    cut(name, opts) {
      title.hide();
      exitScreen.hide();
      hud.hidePanel('day');
      inDay = true;
      cutTo(name, opts);
      play();
    },
    // Advance the simulation by hand (rendering loops do not run in hidden tabs).
    step(seconds, dt = 1 / 60) {
      stepping = true;
      try {
        for (let t = 0; t < seconds; t += dt) tick(dt);
      } finally {
        stepping = false;
      }
    },
    info() {
      const l = hallway.logic;
      const at = hallway.local;
      return {
        scene: active.name,
        s: +at.s.toFixed(2),
        side: +at.x.toFixed(2),
        dir: hallway.space.dir,
        x: +controls.x.toFixed(2),
        z: +controls.z.toFixed(2),
        yaw: +controls.yaw.toFixed(2),
        counter: l ? l.state.counter : null,
        resets: l ? l.state.resets : null,
        ended: l ? l.state.ended : null,
        loop: l && l.state.current ? { ...l.state.current, beat: undefined } : null,
        anomalyShown: hallway.anomalyFx.current,
        armed: hallway.armed,
        exitOpen: hallway.exitOpen,
        canMove: controls.canMove,
        caption: document.querySelector('.cap.show .cap-text')?.textContent || '',
        prompt: document.querySelector('.prompt.show')?.textContent || '',
        objective: document.querySelector('.objective.show')?.textContent || '',
        stats: hallway.stats(),
        quality: view.quality,
        paused,
        inDay,
        trans: trans && trans.phase,
      };
    },
  };
}
