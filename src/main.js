import { createRenderer } from './engine/renderer.js';
import { createControls } from './engine/controls.js';
import { createHud, CONTROL_HINT } from './ui/hud.js';
import { createCaptions } from './ui/captions.js';
import { createOverlays } from './ui/overlays.js';
import { createExitScreen } from './ui/exitScreen.js';
import { createHallway } from './scenes/hallway.js';
import { FORWARD, BACK } from './game/loopLogic.js';
import { computeScore, ordinal } from './game/scoring.js';
import { ENDINGS, fillScreen } from './data/endings.js';
import { RULES } from './data/uiText.js';

// Boot and flow. Step 2 of the build: the hallway walk with its story beats and the three
// endings. The title screen and the scenes outside the hallway arrive in step 3.

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const overlays = createOverlays(uiRoot); // pictures sit under the captions and the HUD
const hud = createHud(uiRoot);
const captions = createCaptions(uiRoot);
const exitScreen = createExitScreen(uiRoot);

let view;
try {
  view = createRenderer(canvas);
} catch {
  // No WebGL at all: say so plainly instead of leaving a black page.
  hud.panel('nogl', {
    title: 'SHARP EYES',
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
const ctx = { view, controls, hud, captions, overlays };

const hallway = createHallway(ctx);
let active = hallway;
let paused = true;
let lookHintTimer = 0;
let lookHintOn = false;
let hintTimer = 0;
const LOOK_HINT = 'Click the view to look with the mouse, or turn with <kbd>←</kbd> <kbd>→</kbd>';

view.onQuality((name, { byAuto }) => {
  if (byAuto && name === 'low') hud.toast('Low graphics mode switched on to keep things smooth.');
});

const menuOpen = () =>
  hud.isPanelOpen('start') || hud.isPanelOpen('day') || hud.isPanelOpen('nogl') || exitScreen.isOpen;

function play() {
  paused = false;
  controls.enabled = true;
  controls.clearKeys();
  hud.hidePanel('start');
  hud.hidePanel('pause');
  hud.hidePanel('day');
  hud.setInGame(true);
  canvas.focus({ preventScroll: true });
  controls.requestLock();
  // If the mouse was not captured (Esc resume, or a browser that refuses), say how to look.
  clearTimeout(lookHintTimer);
  lookHintTimer = setTimeout(() => {
    if (!paused && !controls.locked) {
      lookHintOn = true;
      hud.setHint(LOOK_HINT);
    }
  }, 700);
}

function pause() {
  if (paused) return;
  paused = true;
  controls.enabled = false;
  controls.clearKeys();
  controls.releaseLock();
  hud.showPanel('pause');
}

// Stop the walk without the pause panel (an ending is taking over the screen).
function stopForMenu() {
  paused = true;
  controls.enabled = false;
  controls.clearKeys();
  controls.releaseLock();
  hud.hidePanel('pause');
  hud.setInGame(false);
}

hud.panel('start', {
  title: 'SHARP EYES',
  body: [...RULES, CONTROL_HINT],
  buttons: [{ label: 'START', onClick: () => startWalk() }],
});
hud.panel('pause', {
  title: 'PAUSED',
  body: [...RULES, CONTROL_HINT],
  buttons: [{ label: 'RESUME', onClick: play }],
});

function startWalk() {
  exitScreen.hide();
  hallway.start();
  hud.setHint(CONTROL_HINT);
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hud.setHint(''), 9000);
  play();
}

controls.on('pause', ({ source } = {}) => {
  if (menuOpen()) return;
  if (!paused) pause();
  else if (source === 'key') play(); // losing the mouse lock can pause, never resume
});

controls.on('lock', (locked) => {
  // A lock that arrives late, over a panel, would hide the cursor: give it straight back.
  if (locked && paused) controls.releaseLock();
  if (locked && !paused && lookHintOn) {
    lookHintOn = false;
    hud.setHint('');
  }
});

// E, Space, click: first dismiss a story line, otherwise use whatever is in front.
function onInteract() {
  if (paused) return;
  if (captions.advance()) return;
  if (active.interact) active.interact();
}
controls.on('interact', onInteract);
controls.on('talk', onInteract);

// --- Endings ---

function showDayComplete() {
  stopForMenu();
  hud.resetWalkUi();
  captions.clear();
  hud.panel('day', {
    body: [ENDINGS.dayComplete],
    buttons: [{ label: 'WALK AGAIN', onClick: () => startWalk() }],
  });
  hud.showPanel('day');
}

hallway.on('end', (result) => {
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
  exitScreen.show({
    lines,
    onContinue: () => {
      exitScreen.hide();
      showDayComplete();
    },
  });
});

// --- Frame loop ---

let last = performance.now();
function frame(now) {
  const rawDt = (now - last) / 1000;
  last = now;
  tick(Math.min(rawDt, 0.05));
  if (!paused) view.watchFrameRate(rawDt);
  requestAnimationFrame(frame);
}

function tick(dt) {
  if (!paused) {
    controls.update(dt, active.constrain);
    active.update(dt);
  }
  view.render(active.scene);
}

hud.showPanel('start');
hallway.start();
requestAnimationFrame(frame);

// Test hooks: only in dev, or with ?debug in the address. Not part of the game.
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
  window.__se = {
    view,
    controls,
    hud,
    captions,
    overlays,
    exitScreen,
    hallway,
    FORWARD,
    BACK,
    play,
    pause,
    startWalk,
    // Advance the simulation by hand (rendering loops do not run in hidden tabs).
    step(seconds, dt = 1 / 60) {
      for (let t = 0; t < seconds; t += dt) tick(dt);
    },
    info() {
      const l = hallway.logic;
      return {
        s: +(-controls.z).toFixed(2),
        x: +controls.x.toFixed(2),
        yaw: +controls.yaw.toFixed(2),
        counter: l.state.counter,
        resets: l.state.resets,
        ended: l.state.ended,
        loop: l.state.current && { ...l.state.current, beat: undefined },
        anomalyShown: hallway.anomalyFx.current,
        inScene: hallway.inScene,
        canMove: controls.canMove,
        caption: document.querySelector('.cap.show .cap-text')?.textContent || '',
        shown: [...hallway.walkState.shown],
        stats: hallway.stats(),
        quality: view.quality,
        paused,
      };
    },
  };
}
