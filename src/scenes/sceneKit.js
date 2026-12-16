import * as THREE from 'three';
import { createMover } from '../engine/collision.js';

// Shared pieces for the scenes outside the hallway (home and the city): where the player
// may walk, things that can be looked at and used, and footsteps.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const smooth = (t) => t * t * (3 - 2 * t);

// Walls and furniture: see src/engine/collision.js. Returns constrain(x, z, px, pz).
export function makeMover(walkable = [], colliders = [], radius = 0.3) {
  return createMover({ walkable, colliders, radius }).constrain;
}

// Below this the player is crawling: only then can things marked `low: true` be seen.
export const LOW_EYE = 1.0;

// `clear(item)` (optional) says whether the player could reach it from where they stand
// (no using things through a wall). An item whose label is '' is not on offer right now.
// An item with `low: true` is only on offer to somebody crawling.
export function createInteractables({ view, hud, clear = null }) {
  const items = [];
  const dir = new THREE.Vector3();
  const to = new THREE.Vector3();
  let current = null;
  let shownLabel = null;
  let wasActive = false;
  const labelOf = (it) => (typeof it.label === 'function' ? it.label() : it.label) || '';

  function pick() {
    view.camera.getWorldDirection(dir);
    const eye = view.camera.position;
    let best = null;
    let bestScore = -Infinity;
    for (const it of items) {
      const reach = it.radius ?? 2.4;
      const dx = it.pos.x - eye.x;
      const dz = it.pos.z - eye.z;
      if (dx * dx + dz * dz > reach * reach) continue;
      if (it.low && eye.y > LOW_EYE) continue;
      if (it.enabled && !it.enabled()) continue;
      to.copy(it.pos).sub(eye);
      const dist = to.length();
      if (dist > reach) continue;
      const dot = to.multiplyScalar(1 / Math.max(dist, 1e-4)).dot(dir);
      if (dot < (it.minDot ?? 0.7)) continue;
      const score = dot - dist * 0.08 + (it.bonus || 0);
      if (score <= bestScore || !labelOf(it)) continue;
      if (clear && !clear(it)) continue;
      bestScore = score;
      best = it;
    }
    return best;
  }

  return {
    add(item) {
      items.push(item);
      return item;
    },
    get current() {
      return current;
    },
    // Everything there is to use, on offer now or not (for tests and the debug hook).
    all: items,
    clear() {
      items.length = 0;
      current = null;
      shownLabel = null;
      hud.setPrompt('');
    },
    // Call every frame; `active` false hides the prompt (during scenes).
    update(active = true) {
      current = active ? pick() : null;
      const label = current ? labelOf(current) : '';
      // While there is one it is said again every frame, so that it always names the key
      // that does it now; saying the same thing twice costs nothing.
      // (After a conversation the hint is said again even when there is nothing: the one from
      // before may be back on the screen, and whoever it was about has gone.)
      if (label || label !== shownLabel || (active && !wasActive)) hud.setPrompt(label);
      shownLabel = label;
      wasActive = active;
    },
    interact() {
      if (!current || !current.use) return false;
      current.use();
      return true;
    },
  };
}

// --- Footsteps ----------------------------------------------------------------------------------
// Calls onStep once per stride of real movement.
export function createStepper(controls, onStep, stride = 0.74) {
  let lastX = controls.x;
  let lastZ = controls.z;
  let acc = 0;
  return {
    reset() {
      lastX = controls.x;
      lastZ = controls.z;
      acc = stride * 0.5;
    },
    update() {
      const d = Math.hypot(controls.x - lastX, controls.z - lastZ);
      lastX = controls.x;
      lastZ = controls.z;
      if (d > 1.5) return; // a teleport, not a step
      acc += d;
      if (acc >= stride) {
        acc -= stride;
        onStep();
      }
    },
  };
}
