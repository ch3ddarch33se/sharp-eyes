import { createRenderer } from './engine/renderer.js';
import { createControls } from './engine/controls.js';
import { createHud, CONTROL_HINT } from './ui/hud.js';
import { createHallway } from './scenes/hallway.js';
import { FORWARD, BACK } from './game/loopLogic.js';

// Boot. Step 1 of the build: the hallway on its own, with a plain start panel.
// The title screen, the other scenes and the endings arrive in later steps.

const canvas = document.getElementById('game');
const hud = createHud(document.getElementById('ui'));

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
const ctx = { view, controls, hud };

const hallway = createHallway(ctx);
let active = hallway;
let paused = true;
let lookHintTimer = 0;
let endTimer = 0;
const LOOK_HINT = 'Click the view to look with the mouse, or turn with <kbd>←</kbd> <kbd>→</kbd>';

view.onQuality((name, { byAuto }) => {
  if (byAuto && name === 'low') hud.toast('Low graphics mode switched on to keep things smooth.');
});

function play() {
  paused = false;
  controls.enabled = true;
  controls.clearKeys();
  hud.hidePanel('start');
  hud.hidePanel('pause');
  hud.hidePanel('end');
  hud.setInGame(true);
  canvas.focus({ preventScroll: true });
  controls.requestLock();
  // If the mouse was not captured (Esc resume, or a browser that refuses), say how to look.
  clearTimeout(lookHintTimer);
  lookHintTimer = setTimeout(() => {
    if (!paused && !controls.locked) hud.setHint(LOOK_HINT);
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

hud.panel('start', {
  title: 'SHARP EYES',
  body: [
    'Memorize the hallway. Something different: turn back. Same: keep walking.',
    'Watch the exit sign.',
    CONTROL_HINT,
  ],
  buttons: [{ label: 'START', onClick: () => startWalk() }],
});
hud.panel('pause', {
  title: 'PAUSED',
  body: [CONTROL_HINT],
  buttons: [{ label: 'RESUME', onClick: play }],
});

let hintTimer = 0;
function startWalk() {
  clearTimeout(endTimer);
  hallway.start();
  hud.setHint(CONTROL_HINT);
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hud.setHint(''), 9000);
  play();
}

controls.on('pause', ({ source } = {}) => {
  if (hud.isPanelOpen('start') || hud.isPanelOpen('end')) return;
  if (!paused) pause();
  else if (source === 'key') play(); // losing the mouse lock can pause, never resume
});

controls.on('lock', (locked) => {
  // A lock that arrives late, over a panel, would hide the cursor: give it straight back.
  if (locked && paused) controls.releaseLock();
  if (locked && !paused) hud.setHint('');
});

hallway.on('end', (result) => {
  // Placeholder until the endings are built in step 2.
  const exit = result.ended === 'exit';
  hud.panel('end', {
    title: exit ? 'EXIT 8' : 'COUNTER RESET',
    body: [exit ? 'The door slides open.' : 'You turned back on a clean loop.'],
    buttons: [{ label: 'WALK AGAIN', onClick: () => startWalk() }],
  });
  clearTimeout(endTimer);
  endTimer = setTimeout(() => {
    paused = true;
    controls.enabled = false;
    controls.clearKeys();
    controls.releaseLock();
    hud.hidePanel('pause');
    hud.showPanel('end');
  }, 1400);
});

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
        quality: view.quality,
        paused,
      };
    },
  };
}
