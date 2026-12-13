// First-person controls.
// Move: W A S D, or the Up / Down arrows. Turn: mouse, or the Left / Right arrows
// (so the game is playable on a trackpad or with the keyboard alone).
// E or click: interact. Enter: talk. Esc: pause.
//
// Mouse look uses pointer lock when the browser allows it and falls back to
// click-and-drag when it does not.

const WALK_SPEED = 2.8; // metres per second
const TURN_SPEED = 2.1; // radians per second for the arrow keys
const MOUSE_SENS = 0.0022;
const MAX_PITCH = 1.25;
const EYE_HEIGHT = 1.6;

export function createControls(canvas, camera) {
  const keys = new Set();
  const handlers = { interact: new Set(), talk: new Set(), pause: new Set(), lock: new Set() };
  const c = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    eye: EYE_HEIGHT,
    enabled: false, // movement and look
    canMove: true, // false holds the player in place but still lets them look around
    frozen: false, // true ignores all input (the game is moving the camera itself)
    minPitch: -MAX_PITCH, // raise this to stop the player looking down
    locked: false,
    speed: WALK_SPEED,
    moving: false, // true while the player is actually walking this frame
    distance: 0, // total metres walked (for footsteps)
    idleTime: 0, // seconds since the last movement input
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
    requestLock() {
      if (document.pointerLockElement === canvas) return;
      try {
        const p = canvas.requestPointerLock && canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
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
    // `constrain(x, z)` returns the allowed {x, z}; the scene owns its walls.
    update(dt, constrain) {
      c.moving = false;
      if (!c.enabled) return;
      if (c.frozen) {
        apply();
        return;
      }
      let turn = 0;
      if (keys.has('ArrowLeft')) turn += 1;
      if (keys.has('ArrowRight')) turn -= 1;
      if (turn) c.yaw += turn * TURN_SPEED * dt;

      let f = 0;
      let s = 0;
      if (c.canMove) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
        if (keys.has('KeyD')) s += 1;
        if (keys.has('KeyA')) s -= 1;
      }

      if (f || s) {
        const len = Math.hypot(f, s);
        f /= len;
        s /= len;
        const sin = Math.sin(c.yaw);
        const cos = Math.cos(c.yaw);
        // Forward is -Z at yaw 0; right is +X.
        const dx = (-sin * f + cos * s) * c.speed * dt;
        const dz = (-cos * f - sin * s) * c.speed * dt;
        let nx = c.x + dx;
        let nz = c.z + dz;
        if (constrain) ({ x: nx, z: nz } = constrain(nx, nz, c.x, c.z));
        const moved = Math.hypot(nx - c.x, nz - c.z);
        c.x = nx;
        c.z = nz;
        if (moved > 1e-5) {
          c.moving = true;
          c.distance += moved;
        }
      }
      c.idleTime = c.moving || turn ? 0 : c.idleTime + dt;
      apply();
    },
  };

  function apply() {
    camera.position.set(c.x, c.eye, c.z);
    camera.rotation.set(c.pitch, c.yaw, 0);
  }

  function look(dx, dy) {
    if (!c.enabled || c.frozen) return;
    c.yaw -= dx * MOUSE_SENS;
    c.pitch = Math.max(c.minPitch, Math.min(MAX_PITCH, c.pitch - dy * MOUSE_SENS));
    c.idleTime = 0;
  }

  const emit = (event, arg) => handlers[event].forEach((fn) => fn(arg));

  const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  window.addEventListener('keydown', (e) => {
    const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (typing) return;
    if (MOVE_KEYS.has(e.code)) {
      keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Space') {
      e.preventDefault();
      emit('interact', { source: 'key' });
    } else if (e.code === 'Enter') {
      e.preventDefault();
      emit('talk');
    }
    else if (e.code === 'Escape') emit('pause', { source: 'key' });
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  let dragging = false;
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (c.locked) {
      emit('interact', { source: 'click' });
    } else if (c.enabled) {
      dragging = true;
      c.requestLock();
    }
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (c.locked) look(e.movementX || 0, e.movementY || 0);
    else if (dragging) look((e.movementX || 0) * 1.4, (e.movementY || 0) * 1.4); // hold and drag to look
  });

  document.addEventListener('pointerlockchange', () => {
    const was = c.locked;
    c.locked = document.pointerLockElement === canvas;
    dragging = false;
    emit('lock', c.locked);
    // Esc while locked only releases the lock (the browser swallows the key), so treat it as pause.
    if (was && !c.locked) emit('pause', { source: 'unlock' });
  });
  document.addEventListener('pointerlockerror', () => {
    c.locked = false;
  });

  apply();
  return c;
}
