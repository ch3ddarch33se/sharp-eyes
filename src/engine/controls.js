// First-person controls.
//
// Look: the mouse, captured with pointer lock (click the view; Esc gives the cursor back).
// Move: W A S D or the arrow keys. Shift: walk faster, where the scene allows it.
// E or left click: interact. Enter: talk. Esc: pause.
//
// Movement is a velocity that eases toward what the keys ask for, so starts and stops are
// smooth. The scene owns its walls: `update(dt, constrain)` asks it where a step may end.

import { stepVelocity, wishDirection, lookDelta, MAX_PITCH } from './movement.js';

const WALK_SPEED = 3.0; // metres per second
const EYE_HEIGHT = 1.6;

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const RUN_KEYS = new Set(['ShiftLeft', 'ShiftRight']);

export function createControls(canvas, camera) {
  const keys = new Set();
  const handlers = { interact: new Set(), talk: new Set(), pause: new Set(), lock: new Set() };
  const vel = { x: 0, z: 0 };
  const c = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    eye: EYE_HEIGHT,
    enabled: false, // movement and look
    canMove: true, // false holds the player in place but still lets them look around
    canRun: false, // Shift walks faster (outside the hallway)
    lent: false, // true while a text box has the mouse: clicks on the view do nothing
    frozen: false, // true ignores all input (the game is moving the camera itself)
    minPitch: -MAX_PITCH, // raise this to stop the player looking down
    locked: false,
    // True where this browser (or the frame the game is in) will not capture the mouse
    // at all: the game is then played by holding the mouse button and dragging to look.
    lockUnavailable: typeof canvas.requestPointerLock !== 'function',
    speed: WALK_SPEED,
    runFactor: 1.55,
    sensitivity: 1, // multiplies mouse movement (settings)
    invertY: false,
    moving: false, // true while the player is actually walking this frame
    running: false,
    distance: 0, // total metres walked (for footsteps)
    idleTime: 0, // seconds since the player last moved or looked
    lookTime: 0, // seconds since the player last turned the view
    on(event, fn) {
      handlers[event].add(fn);
      return () => handlers[event].delete(fn);
    },
    setPose({ x = c.x, z = c.z, yaw = c.yaw, pitch = c.pitch } = {}) {
      c.x = x;
      c.z = z;
      c.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); // keep within -PI..PI
      c.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch)); // the scene eases it up to minPitch
      apply();
    },
    // Move the player without touching where they look or how fast they are going (the
    // hallway's loop: every cell of it is the same, so a move of one cell cannot be seen).
    shift(dx, dz) {
      c.x += dx;
      c.z += dz;
      apply();
    },
    // Drop all momentum (a cut to another place).
    stop() {
      vel.x = 0;
      vel.z = 0;
      c.moving = false;
      c.running = false;
    },
    get velocity() {
      return vel;
    },
    requestLock() {
      if (document.pointerLockElement === canvas) return;
      try {
        // Raw input where the browser offers it: no pointer acceleration, like any shooter.
        let p = canvas.requestPointerLock && canvas.requestPointerLock({ unadjustedMovement: true });
        if (p && p.catch) {
          p.catch(() => {
            // Not supported with that option (or refused): ask the plain way once.
            try {
              p = canvas.requestPointerLock();
              if (p && p.catch) p.catch(() => {});
            } catch {
              /* drag-to-look still works */
            }
          });
        }
      } catch {
        /* pointer lock unavailable: drag-to-look still works */
      }
    },
    releaseLock() {
      if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock();
    },
    clearKeys() {
      keys.clear();
    },
    // `constrain(x, z, px, pz)` returns the allowed {x, z}; the scene owns its walls.
    update(dt, constrain) {
      c.moving = false;
      c.running = false;
      if (!c.enabled) {
        c.stop();
        return;
      }
      if (c.frozen) {
        c.stop();
        apply();
        return;
      }

      let f = 0;
      let s = 0;
      if (c.canMove) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
      }
      const wish = wishDirection(f, s, c.yaw);
      const running = c.canRun && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && (f !== 0 || s !== 0);
      const speed = c.speed * (running ? c.runFactor : 1);
      stepVelocity(vel, wish.x * speed, wish.z * speed, dt);

      if (vel.x !== 0 || vel.z !== 0) {
        const wantX = c.x + vel.x * dt;
        const wantZ = c.z + vel.z * dt;
        let nx = wantX;
        let nz = wantZ;
        if (constrain) ({ x: nx, z: nz } = constrain(wantX, wantZ, c.x, c.z));
        const mx = nx - c.x;
        const mz = nz - c.z;
        const moved = Math.hypot(mx, mz);
        // A wall takes away the part of the speed that pointed into it, and nothing else,
        // so sliding along it keeps its pace and leaving it is instant.
        if (dt > 0 && (Math.abs(nx - wantX) > 1e-6 || Math.abs(nz - wantZ) > 1e-6)) {
          vel.x = mx / dt;
          vel.z = mz / dt;
        }
        c.x = nx;
        c.z = nz;
        if (moved > 1e-5) {
          c.moving = true;
          c.running = running;
          c.distance += moved;
        }
      }
      c.lookTime += dt;
      c.idleTime = c.moving ? 0 : c.idleTime + dt;
      apply();
    },
  };

  // Keys typed into a text field belong to the field. Sliders, buttons and checkboxes are
  // not text: Esc and the movement keys still work with one of those focused.
  function isTextEntry(el) {
    if (!el || !el.tagName) return false;
    if (el.isContentEditable || el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image'].includes(type);
  }

  function apply() {
    camera.position.set(c.x, c.eye, c.z);
    camera.rotation.set(c.pitch, c.yaw, 0);
  }

  function look(dx, dy) {
    if (!c.enabled || c.frozen) return;
    const d = lookDelta(dx, dy, c.sensitivity, c.invertY);
    if (!d) return;
    c.yaw = Math.atan2(Math.sin(c.yaw + d.yaw), Math.cos(c.yaw + d.yaw));
    c.pitch = Math.max(c.minPitch, Math.min(MAX_PITCH, c.pitch + d.pitch));
    c.idleTime = 0;
    c.lookTime = 0;
    apply(); // the view follows the mouse at once, not on the next simulation step
  }

  const emit = (event, arg) => handlers[event].forEach((fn) => fn(arg));

  window.addEventListener('keydown', (e) => {
    if (isTextEntry(e.target)) return;
    if (MOVE_KEYS.has(e.code) || RUN_KEYS.has(e.code)) {
      keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault(); // or the page scrolls
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Space') {
      e.preventDefault();
      emit('interact', { source: 'key' });
    } else if (e.code === 'Enter') {
      e.preventDefault();
      emit('talk');
    } else if (e.code === 'Escape') emit('pause', { source: 'key' });
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) keys.clear();
  });

  let dragging = false;
  let skipLookUntil = 0; // drop the bogus jump some browsers report right after capture
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (c.locked) {
      emit('interact', { source: 'click' });
    } else if (c.enabled && !c.lent) {
      dragging = true; // where the mouse cannot be captured, hold and drag to look
      c.requestLock();
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mouseup', () => {
    dragging = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (c.locked) {
      if (performance.now() < skipLookUntil) return;
      look(e.movementX || 0, e.movementY || 0);
    } else if (dragging && !c.lent) look((e.movementX || 0) * 1.4, (e.movementY || 0) * 1.4);
  });

  document.addEventListener('pointerlockchange', () => {
    const was = c.locked;
    c.locked = document.pointerLockElement === canvas;
    dragging = false;
    if (c.locked) {
      everLocked = true;
      c.lockUnavailable = false;
    }
    if (c.locked && !was) skipLookUntil = performance.now() + 80;
    emit('lock', c.locked);
    // Esc while locked only releases the lock (the browser swallows the key), so treat it as pause.
    if (was && !c.locked) emit('pause', { source: 'unlock' });
  });
  let everLocked = false;
  document.addEventListener('pointerlockerror', () => {
    c.locked = false;
    // A refusal after it has worked before is the browser's short wait after Esc; a
    // refusal when it has never worked means it never will here.
    if (!everLocked) c.lockUnavailable = true;
  });

  apply();
  return c;
}
