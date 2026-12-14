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
import { computeScore, ordinal } from './game/scoring.js';
import { ENDINGS, fillScreen } from './data/endings.js';
import { RULES, MENU, TALK } from './data/uiText.js';
import { TITLE, CONTENT_WARNING, CREDITS } from './data/credits.js';

// Boot and flow: title screen, then the morning of Draft 3 in order:
// kitchen -> street and entrance -> hallway -> exit screen -> outside.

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
    startDay('kitchen');
  },
  onResetSave: resetSave,
});

// --- Play, pause -----------------------------------------------------------------------------------

const menuOpen = () =>
  title.isOpen || hud.isPanelOpen('day') || hud.isPanelOpen('nogl') || exitScreen.isOpen || !inDay;

function play() {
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
  const waiting = !paused && inDay && !controls.locked && !mouseLent && !talkBox.isOpen && !trans && !menuOpen();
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
function cutTo(name, opts, back = 0.9) {
  hud.setFade('#000', 1);
  switchTo(name, opts);
  hud.setFade('#000', 1);
  trans = { name, opts, out: 0, hold: 0.1, back, onDark: null, t: 0, phase: 'hold' };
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
      controls.enabled = !paused;
    }
  } else {
    hud.setFade('#000', 1 - Math.min(1, tr.t / tr.back));
    if (tr.t >= tr.back) trans = null;
  }
}

// --- The day ---------------------------------------------------------------------------------------------

function startDay(from = 'kitchen') {
  title.hide();
  exitScreen.hide();
  talk.close();
  talkBox.close();
  mouseLent = false;
  controls.lent = false;
  inDay = true;
  cutTo(from, from === 'street' ? { mode: 'morning' } : undefined);
  hud.setHint(CONTROL_HINT);
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hud.setHint(''), 12000);
  play();
}

scenes.kitchen.on('done', () => go('street', { mode: 'morning' }));

scenes.street.on('done', ({ mode }) => {
  if (mode === 'morning') {
    // Their own door sealed behind them.
    go('hallway', undefined, { out: 0.01, hold: 1.5, back: 1.1, onDark: () => sound.doorSeal() });
  } else {
    showDayComplete();
  }
});

function showDayComplete() {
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
    body: [ENDINGS.dayComplete],
    buttons: [
      { label: MENU.playAgain, onClick: () => startDay('kitchen') },
      { label: MENU.hallwayAgain, onClick: () => startDay('hallway'), ghost: true },
      { label: MENU.title, onClick: () => showTitle(), ghost: true },
    ],
  });
  hud.showPanel('day', { focus: false });
}

scenes.hallway.on('end', (result) => {
  if (result.ended === 'walker') {
    // No Game Over screen: the walk just goes on without you.
    showDayComplete();
    return;
  }
  const reported = result.ended === 'report';
  const score = computeScore({ ...result, reported });
  const lines = fillScreen(reported ? ENDINGS.report.screen : ENDINGS.exit.screen, {
    daniel: ordinal(score.daniel),
    theo: ordinal(score.theo),
  });
  stopForMenu();
  sound.hush(0.8);
  sound.doorSlide();
  exitScreen.show({
    lines,
    onContinue: () => {
      exitScreen.hide();
      inDay = true;
      cutTo('street', { mode: reported ? 'report' : 'after' }, 1.2);
      play();
    },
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
  switchTo('hallway');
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
function frame(now) {
  const rawDt = (now - last) / 1000;
  last = now;
  tick(Math.min(rawDt, 0.05));
  if (!paused && !trans) view.watchFrameRate(rawDt);
  requestAnimationFrame(frame);
}

function tick(dt) {
  if (!paused) {
    if (trans) updateTransition(dt);
    // The world waits while you type to someone.
    if (!talk.current) {
      controls.update(dt, active.constrain);
      active.update(dt);
      if (active === scenes.hallway) hallSteps.update();
    }
  }
  updateClickToPlay(dt);
  view.render(active.scene);
}

showTitle();
requestAnimationFrame(frame);

// Test hooks: only in dev, or with ?debug in the address. Not part of the game.
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
  const hallway = scenes.hallway;
  window.__se = {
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
    startWalk: () => startDay('hallway'),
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
      for (let t = 0; t < seconds; t += dt) tick(dt);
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
