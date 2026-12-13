import * as THREE from 'three';
import { buildCorridor, CORRIDOR } from './props/corridor.js';
import { createAnomalyFx } from './props/anomalyFx.js';
import { createLoopLogic, FORWARD, BACK } from '../game/loopLogic.js';
import { ANOMALY_BY_ID, RANDOM_POOL } from '../data/anomalies.js';

// The hallway scene: one corridor segment that brings the player back to its start.
//
// Walking past the far end is "keep walking"; walking back past the start is "turn back".
// Either way the lights blink for a moment, and in that blink the player is placed at the
// start of the next loop, the EXIT sign is updated and the next loop's anomaly is set.

const HAZE = '#dfe1e1';
const BACK_LINE = -4; // walk this far behind the start to turn back
const WALL_MARGIN = 0.36;

// Blink timeline, in seconds: [time, darkness]. The swap happens at SWAP_AT, in full dark.
const BLINK = [
  [0.0, 1],
  [0.16, 1],
  [0.2, 0.25],
  [0.25, 0.9],
  [0.31, 0],
];
const SWAP_AT = 0.08;
const BLINK_END = BLINK[BLINK.length - 1][0];

export function createHallway(ctx, { beats = {}, rng = Math.random } = {}) {
  const { controls, hud } = ctx;
  const { L, W } = CORRIDOR;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 7, 25);

  const corridor = buildCorridor();
  scene.add(corridor.group);
  const anomalyFx = createAnomalyFx(corridor, ANOMALY_BY_ID);

  let logic = null;
  let pending = null; // decision made, waiting for the dark moment to apply it
  let blinkT = -1;
  const listeners = { decision: new Set(), end: new Set(), loop: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  function showLoop(loop) {
    anomalyFx.set(loop ? loop.anomaly : null);
    if (loop) emit('loop', loop);
  }

  // The scene and the logic must agree on what a loop contains. An anomaly the scene
  // cannot show is dropped here, so that loop is honestly clean instead of unwinnable.
  const pool = RANDOM_POOL.filter((a) => anomalyFx.canShow(a.id));
  const safeBeats = {};
  for (const [n, beat] of Object.entries(beats)) {
    const bad = beat && beat.anomaly && !anomalyFx.canShow(beat.anomaly);
    if (bad && import.meta.env.DEV) console.warn(`Loop ${n}: unknown anomaly "${beat.anomaly}"`);
    safeBeats[n] = bad ? { ...beat, anomaly: null } : beat;
  }

  function start() {
    logic = createLoopLogic({ beats: safeBeats, pool, rng });
    pending = null;
    blinkT = -1;
    hud.setBlink(0);
    corridor.setExitCount(0);
    corridor.setTileColor(CORRIDOR.TILE_BASELINE);
    showLoop(logic.begin());
    controls.setPose({ x: 0, z: 0, yaw: 0, pitch: 0 });
  }

  function commit(move) {
    if (pending || logic.state.ended) return;
    const result = logic.decide(move);
    pending = result;
    blinkT = 0;
    hud.setBlink(1);
    emit('decision', result);
  }

  function applyPending() {
    const result = pending;
    const s = -controls.z;
    if (result.move === FORWARD) {
      // Seamless: every module looks the same, so stepping back one loop length is invisible.
      controls.setPose({ z: -(s - L) });
    } else {
      // Turned back: the corridor brings them round to the start, facing forward again.
      const over = Math.min(1, Math.max(0, BACK_LINE - s));
      const facingBack = Math.cos(controls.yaw) < 0;
      if (facingBack) {
        // They turned round and walked: spin the pose half a turn so they keep walking ahead.
        controls.setPose({ x: -controls.x, z: -over, yaw: controls.yaw + Math.PI });
      } else {
        // They backed up while still facing forward: leave them facing forward.
        controls.setPose({ z: 0 });
      }
    }
    corridor.setExitCount(result.counter);
    showLoop(result.next || null);
    if (result.ding) hud.ding();
    if (result.ended) emit('end', result);
  }

  function update(dt) {
    if (!logic) return;
    if (blinkT >= 0) {
      const before = blinkT;
      blinkT += dt;
      if (before < SWAP_AT && blinkT >= SWAP_AT && pending) {
        applyPending();
        pending = null;
      }
      if (blinkT >= BLINK_END) {
        if (pending) {
          applyPending();
          pending = null;
        }
        blinkT = -1;
        hud.setBlink(0);
      } else {
        let dark = 0;
        for (let i = 0; i < BLINK.length - 1; i++) {
          const [t0, d0] = BLINK[i];
          const [t1, d1] = BLINK[i + 1];
          if (blinkT >= t0 && blinkT < t1) {
            dark = d0 + ((d1 - d0) * (blinkT - t0)) / (t1 - t0);
            break;
          }
        }
        hud.setBlink(dark);
      }
      return;
    }
    const s = -controls.z;
    if (s >= L) commit(FORWARD);
    else if (s <= BACK_LINE) commit(BACK);
  }

  // The scene owns its walls: keep the player inside the corridor.
  function constrain(x, z) {
    const half = W / 2 - WALL_MARGIN;
    return {
      x: Math.max(-half, Math.min(half, x)),
      z: Math.max(-(L + 3), Math.min(-(BACK_LINE - 3), z)),
    };
  }

  return {
    name: 'hallway',
    scene,
    corridor,
    anomalyFx,
    start,
    update,
    constrain,
    commit,
    get logic() {
      return logic;
    },
    get busy() {
      return blinkT >= 0;
    },
    on(name, fn) {
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
  };
}
