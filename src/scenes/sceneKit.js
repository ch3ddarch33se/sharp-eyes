import * as THREE from 'three';

// Shared pieces for the scenes outside the hallway (kitchen, street, outside):
// where the player may walk, things that can be looked at and used, scripted beats,
// a companion who trails behind, and footsteps.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (t) => t * t * (3 - 2 * t);

// --- Movement ---------------------------------------------------------------------------
// walkable: rectangles whose union is the floor; colliders: solid things standing on it.
export function makeMover(walkable = [], colliders = [], radius = 0.3) {
  const inside = (x, z) =>
    walkable.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) &&
    !colliders.some(
      (c) => x > c.minX - radius && x < c.maxX + radius && z > c.minZ - radius && z < c.maxZ + radius,
    );
  // Try the whole step, then each axis on its own, so the player slides along walls.
  return function constrain(x, z, px, pz) {
    if (inside(x, z)) return { x, z };
    if (inside(x, pz)) return { x, z: pz };
    if (inside(px, z)) return { x: px, z };
    return { x: px, z: pz };
  };
}

// --- Things to look at and use ------------------------------------------------------------
// add({ id, pos (Vector3), label, use(), radius, minDot, enabled() }). The one the player is
// closest to and facing gets the "[E] label" prompt; interact() uses it.
export function createInteractables({ view, hud }) {
  const items = [];
  const dir = new THREE.Vector3();
  const to = new THREE.Vector3();
  let current = null;
  let shownLabel = null;

  function pick() {
    view.camera.getWorldDirection(dir);
    let best = null;
    let bestScore = -Infinity;
    for (const it of items) {
      if (it.enabled && !it.enabled()) continue;
      to.copy(it.pos).sub(view.camera.position);
      const dist = to.length();
      if (dist > (it.radius ?? 2.4)) continue;
      const dot = to.multiplyScalar(1 / Math.max(dist, 1e-4)).dot(dir);
      if (dot < (it.minDot ?? 0.7)) continue;
      const score = dot - dist * 0.08;
      if (score > bestScore) {
        bestScore = score;
        best = it;
      }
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
    clear() {
      items.length = 0;
      current = null;
      shownLabel = null;
      hud.setPrompt('');
    },
    // Call every frame; `active` false hides the prompt (during scenes).
    update(active = true) {
      current = active ? pick() : null;
      const label = current ? (typeof current.label === 'function' ? current.label() : current.label) : '';
      if (label !== shownLabel) {
        shownLabel = label;
        hud.setPrompt(label || '');
      }
    },
    interact() {
      if (!current || !current.use) return false;
      current.use();
      return true;
    },
    get current() {
      return current;
    },
  };
}

// --- Scripted beats -------------------------------------------------------------------------
// A scene is a list of steps played in order:
//   { say: id | [ids] }   lines the player reads and dismisses (E / click, or reading time)
//   { caption: id }        a line that does not wait
//   { fx: name, arg }      something the scene does
//   { wait: seconds }
// `hold` keeps the player still while it plays.
export function createSequencer({ captions, controls, resolve, fx = {} }) {
  let seq = null;
  const queue = [];
  let onIdle = null;

  function next() {
    seq = queue.shift() || null;
    if (!seq) {
      controls.canMove = true;
      if (onIdle) onIdle();
      return;
    }
    if (seq.hold) controls.canMove = false;
    step();
  }

  function step() {
    const mine = seq;
    while (seq === mine && mine.i < mine.steps.length) {
      const st = mine.steps[mine.i++];
      if (st.caption) captions.caption(resolve(st.caption));
      else if (st.say) {
        mine.waiting = true;
        captions.say([].concat(st.say).map(resolve), () => {
          if (seq !== mine) return;
          mine.waiting = false;
          step();
        });
        return;
      } else if (st.fx) {
        if (fx[st.fx]) fx[st.fx](st.arg);
      } else if (st.wait) {
        mine.wait = st.wait;
        return;
      }
    }
    if (seq === mine && !mine.waiting && mine.wait <= 0) {
      const done = mine.done;
      seq = null;
      if (done) done();
      if (!seq) next();
    }
  }

  return {
    play(steps, { hold = true, done = null } = {}) {
      queue.push({ steps, hold, done, i: 0, wait: 0, waiting: false });
      if (!seq) next();
    },
    update(dt) {
      if (seq && seq.wait > 0) {
        seq.wait -= dt;
        if (seq.wait <= 0) step();
      }
    },
    clear() {
      seq = null;
      queue.length = 0;
    },
    set onIdle(fn) {
      onIdle = fn;
    },
    get busy() {
      return !!seq;
    },
    get holding() {
      return !!(seq && seq.hold);
    },
  };
}

// --- A companion who trails half a step behind ----------------------------------------------
// "Behind" follows the way the player has actually been moving, not where they are looking,
// so turning round finds him there.
export function createFollower(person, controls, { back = 0.75, side = 0.45, sideSign = -1 } = {}) {
  const st = { x: 0, z: 0, yaw: 0, hx: 0, hz: -1, lastX: 0, lastZ: 0, phase: 0, stopped: false };
  const target = () => ({
    // Left of the direction of travel is (hz, -hx).
    x: controls.x - st.hx * back + st.hz * side * -sideSign,
    z: controls.z - st.hz * back - st.hx * side * -sideSign,
  });
  const api = {
    state: st,
    snap(heading = controls.yaw) {
      st.hx = -Math.sin(heading);
      st.hz = -Math.cos(heading);
      const t = target();
      st.x = t.x;
      st.z = t.z;
      st.yaw = heading;
      st.lastX = controls.x;
      st.lastZ = controls.z;
      person.group.position.set(st.x, 0, st.z);
      person.group.rotation.y = st.yaw;
    },
    update(dt) {
      // Blend the heading toward the way the player is moving.
      const mx = controls.x - st.lastX;
      const mz = controls.z - st.lastZ;
      st.lastX = controls.x;
      st.lastZ = controls.z;
      const m = Math.hypot(mx, mz);
      if (m > 1e-4) {
        const k = Math.min(1, m * 1.4);
        st.hx += (mx / m - st.hx) * k;
        st.hz += (mz / m - st.hz) * k;
        const n = Math.hypot(st.hx, st.hz) || 1;
        st.hx /= n;
        st.hz /= n;
      }
      const t = target();
      const dx = t.x - st.x;
      const dz = t.z - st.z;
      const gap = Math.hypot(dx, dz);
      let moved = 0;
      if (gap > 4) api.snap(Math.atan2(-st.hx, -st.hz));
      else if (!st.stopped) {
        const k = Math.min(1, dt * 6);
        st.x += dx * k;
        st.z += dz * k;
        moved = gap * k;
        const heading = Math.atan2(-st.hx, -st.hz);
        st.yaw += wrapAngle(heading - st.yaw) * Math.min(1, dt * 6);
      }
      const speed = dt > 0 ? moved / dt : 0;
      st.phase += speed * dt * 3.4;
      person.setWalk(st.phase, clamp(speed / 2.2, 0, 1));
      person.group.position.set(st.x, 0, st.z);
      person.group.rotation.y = st.yaw;
    },
  };
  return api;
}

// Turn a person's head toward a world point, within what a neck can do.
const headPos = new THREE.Vector3();
export function headToward(person, bodyYaw, target, dt, st) {
  person.head.getWorldPosition(headPos);
  const dx = target.x - headPos.x;
  const dy = target.y - headPos.y;
  const dz = target.z - headPos.z;
  const yaw = clamp(wrapAngle(Math.atan2(-dx, -dz) - bodyYaw), -1.2, 1.2);
  const pitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.9, 0.9);
  const k = Math.min(1, dt * 6);
  st.headYaw = (st.headYaw || 0) + (yaw - (st.headYaw || 0)) * k;
  st.headPitch = (st.headPitch || 0) + (pitch - (st.headPitch || 0)) * k;
  person.setHeadYaw(st.headYaw);
  person.setHeadPitch(st.headPitch);
}

// --- The camera, gently turned by a scene -----------------------------------------------------
export function createCamEase(controls) {
  let ease = null;
  return {
    // target: a Vector3 to look at, or a number (a yaw to face, level gaze).
    lookAt(target, seconds = 0.9) {
      ease = { target, t: 0, seconds };
    },
    cancel() {
      ease = null;
    },
    update(dt) {
      if (!ease) return;
      ease.t += dt;
      let yaw;
      let pitch = 0;
      if (typeof ease.target === 'number') yaw = ease.target;
      else {
        const dx = ease.target.x - controls.x;
        const dz = ease.target.z - controls.z;
        yaw = Math.atan2(-dx, -dz);
        pitch = Math.atan2(ease.target.y - controls.eye, Math.hypot(dx, dz));
      }
      const k = Math.min(1, dt * 5);
      controls.setPose({
        yaw: controls.yaw + wrapAngle(yaw - controls.yaw) * k,
        pitch: controls.pitch + (pitch - controls.pitch) * k,
      });
      if (ease.t > ease.seconds) ease = null;
    },
    get active() {
      return !!ease;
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

// Free every geometry, material and texture under a root.
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = o.material ? [].concat(o.material) : [];
    for (const m of mats) {
      if (m.map) m.map.dispose();
      m.dispose();
    }
  });
}
