import * as THREE from 'three';
import { endingFor, isEnding } from '../data/endings.js';
import { createCrowd } from './props/crowd.js';
import { buildEndingSet } from './props/endingSets.js';
import { freeGroup } from './props/endingKit.js';
import { seededRandom } from './props/cityKit.js';

// The endings: each one a short scene in its own small set, then the caller shows the card.
//
//   start({ id, facts })   build that ending's set (the last one is freed) and play it
//   update(dt)             run it; captions come from src/data/endings.js at their times
//   interact()             after SKIP_AFTER seconds, cuts to the end (E / click)
//   on('done', fn)         the scene is over and the screen is black: show the card now
//   stop()                 free the set and clear the screen (fade, captions, prompt, sounds)
//   dispose()              stop(), and free what all endings share
//
// The player can look around a little where the set allows it, and never walk: the scene
// moves the eyes. Everything that happens is driven by time since start, so a frame rate
// that stutters changes nothing but smoothness.

export const SKIP_AFTER = 3; // seconds before an ending can be skipped
const FADE_IN = 0.7;
const FADE_OUT = 1.2; // to black at the end
const CENTRE_HOLD = 1.9; // the last words on black, when an ending has them
const SKIP_FADE = 0.5;
const STRIDE = 0.72;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createEndings(ctx) {
  const { view, controls, hud, captions } = ctx;
  const sound = ctx.sound || {};

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const hemi = new THREE.HemisphereLight('#ffffff', '#888888', 1);
  const sun = new THREE.DirectionalLight('#ffffff', 0.5);
  scene.add(hemi, sun, sun.target);
  // Every person in every ending comes from here: a few draw calls however many there are.
  const crowd = createCrowd({ max: 24 });
  scene.add(crowd.group);

  const listeners = { done: new Set() };
  const emit = (name, arg) => listeners[name].forEach((fn) => fn(arg));

  let id = null;
  let me = '';
  let set = null;
  let lines = [];
  let nextLine = 0;
  let t = 0;
  let skipT = -1; // seconds into a skip, or -1
  let finished = false;
  let centreUp = false;
  let travelled = 0;
  let people = [];
  const fired = new Set();
  const cam = { x: 0, z: 0, eye: 1.6, yaw: 0, pitch: 0 };
  const base = { yaw: 0, pitch: 0, x: 0, z: 0, ready: false };
  const want = { colour: '#000', alpha: 0 };

  function applyEnv(e) {
    if (!e) return;
    if (e.bg) scene.background.set(e.bg);
    if (e.hemi) {
      hemi.color.set(e.hemi[0]);
      hemi.groundColor.set(e.hemi[1]);
      hemi.intensity = e.hemi[2];
    }
    if (e.sun) {
      sun.color.set(e.sun[0]);
      sun.intensity = e.sun[1];
      const p = e.sun[2] || [0, 5, 0];
      sun.position.set(cam.x + p[0], p[1], cam.z + p[2]);
      sun.target.position.set(cam.x, 0, cam.z);
    }
  }

  // What a set may do besides moving its own things.
  const fx = {
    sound,
    once(key) {
      if (fired.has(key)) return false;
      fired.add(key);
      return true;
    },
    fade(colour, alpha) {
      if (alpha > want.alpha) {
        want.alpha = alpha;
        want.colour = colour;
      }
    },
    env: applyEnv,
  };

  function person(opts) {
    const p = crowd.add(opts);
    people.push(p);
    return p;
  }

  // Free the set and everything it put on screen.
  function freeSet() {
    if (set) freeGroup(set.group);
    set = null;
    for (const p of people) {
      p.group.scale.setScalar(1);
      p.remove();
    }
    people = [];
    crowd.sync(cam, 1); // nobody left to draw
  }

  function clearScreen() {
    captions.clear();
    hud.setFade('#000', 0);
    hud.setCenterText?.('');
    centreUp = false;
  }

  function quietSounds() {
    for (const layer of ['hum', 'station', 'wind']) sound.setLayer?.(layer, 0);
    sound.setChant?.(0);
  }

  function stop() {
    freeSet();
    clearScreen();
    quietSounds();
    controls.frozen = false;
    controls.canMove = true;
    controls.eye = 1.6;
    hud.setInGame?.(true);
    id = null;
    finished = false;
  }

  function start({ id: which, facts = {} } = {}) {
    freeSet();
    clearScreen();
    quietSounds();
    id = isEnding(which) ? which : 'walker';
    me = facts && facts.me;
    const data = endingFor(id, me);
    lines = data.captions.slice().sort((a, b) => a.at - b.at);
    nextLine = 0;
    t = 0;
    skipT = -1;
    finished = false;
    travelled = 0;
    fired.clear();
    // The same ending always plays the same way.
    let seed = 7;
    for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
    set = buildEndingSet(id, { facts: facts && typeof facts === 'object' ? facts : {}, rng: seededRandom(seed), person });
    scene.add(set.group);
    controls.stop?.();
    controls.canMove = false;
    controls.frozen = !set.look;
    hud.setPrompt?.('');
    hud.setInGame?.(false); // no wristband, reticle or prompts in an ending
    sound.setMusic?.('none');
    sound.setAmbience?.('none');
    set.cam(0, cam);
    base.ready = false;
    applyEnv(set.env);
    place();
    hud.setFade('#000', 1);
  }

  // Put the eyes where the set wants them, plus however far the player has looked away
  // (within the set's limits). The offset is what the mouse added since the last frame.
  function place() {
    let offYaw = 0;
    let offPitch = 0;
    if (set.look && base.ready) {
      offYaw = clamp(wrap(controls.yaw - base.yaw), -set.look.yaw, set.look.yaw);
      offPitch = clamp(controls.pitch - base.pitch, -set.look.pitch, set.look.pitch);
    }
    const moved = base.ready ? Math.hypot(cam.x - base.x, cam.z - base.z) : 0;
    base.yaw = cam.yaw;
    base.pitch = cam.pitch;
    base.x = cam.x;
    base.z = cam.z;
    base.ready = true;
    controls.eye = cam.eye;
    controls.setPose({ x: cam.x, z: cam.z, yaw: cam.yaw + offYaw, pitch: cam.pitch + offPitch });
    return moved;
  }

  function finish() {
    if (finished) return;
    finished = true;
    captions.clear();
    hud.setFade('#000', 1);
    hud.setCenterText?.('');
    centreUp = false;
    emit('done', id);
  }

  function update(dt) {
    if (!set || finished) return;
    const step = Math.max(0, Math.min(dt, 0.1));
    hud.setInGame?.(false); // again every frame: coming back from the pause menu shows it all
    t += step;
    const D = set.duration;
    const data = endingFor(id, me);

    // Captions at their times; a skip says nothing more.
    while (skipT < 0 && nextLine < lines.length && lines[nextLine].at <= t) {
      captions.caption(lines[nextLine], { urgent: true });
      nextLine += 1;
    }

    set.cam(Math.min(t, D), cam);
    const moved = place();
    if (set.steps && moved > 0 && moved < 1) {
      travelled += moved;
      if (travelled >= STRIDE) {
        travelled -= STRIDE;
        sound.footstep?.(set.steps);
      }
    }
    want.alpha = 0;
    want.colour = '#000';
    set.update(Math.min(t, D), step, fx);
    crowd.sync(view.camera.position, 60);
    captions.update(step);

    // Black at the start and the end; the end can carry words on the black.
    const centre = data.centre || '';
    const outStart = D - FADE_OUT - (centre ? CENTRE_HOLD : 0);
    let alpha = Math.max(1 - t / FADE_IN, clamp((t - outStart) / FADE_OUT, 0, 1));
    if (skipT >= 0) {
      skipT += step;
      alpha = Math.max(alpha, skipT / SKIP_FADE);
    }
    let colour = '#000';
    if (want.alpha > alpha) {
      alpha = want.alpha;
      colour = want.colour;
    }
    hud.setFade(colour, clamp(alpha, 0, 1));
    if (centre && skipT < 0 && t >= outStart + FADE_OUT) {
      hud.setCenterText?.(centre, clamp((t - outStart - FADE_OUT) / 0.5, 0, 1), { card: true });
      centreUp = true;
    }

    if (t >= D || (skipT >= 0 && skipT >= SKIP_FADE)) finish();
  }

  return {
    name: 'ending',
    scene,
    far: 400,
    start,
    update,
    stop,
    // Where the eyes are is the scene's business: whatever the controls want, stay put.
    constrain: (x, z, px, pz) => ({ x: px, z: pz }),
    interact() {
      if (!set || finished || skipT >= 0 || t < SKIP_AFTER) return false;
      skipT = 0;
      captions.clear();
      return true;
    },
    on(name, fn) {
      if (!listeners[name] || typeof fn !== 'function') return () => {};
      listeners[name].add(fn);
      return () => listeners[name].delete(fn);
    },
    get id() {
      return id;
    },
    get time() {
      return t;
    },
    get playing() {
      return !!set && !finished;
    },
    get centreShown() {
      return centreUp;
    },
    // Meshes in the scene now (for tests and the frame budget).
    get meshes() {
      let n = 0;
      scene.traverseVisible((o) => {
        if ((o.isMesh || o.isInstancedMesh) && !(o.isInstancedMesh && o.count === 0)) n += 1;
      });
      return n;
    },
    dispose() {
      stop();
      crowd.dispose();
      crowd.group.removeFromParent();
      hemi.dispose?.();
      sun.dispose?.();
      listeners.done.clear();
    },
  };
}
