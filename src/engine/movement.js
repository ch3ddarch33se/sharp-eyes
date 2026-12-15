// The maths of first-person movement and mouse look, kept apart from the browser so it
// can be tested with `npm test`.

export const MAX_PITCH = 1.35; // how far up or down the view can tilt (about 77 degrees)
export const MOUSE_RADIANS_PER_PIXEL = 0.0021; // at sensitivity 1
export const ACCEL = 26; // metres per second, per second, when speeding up or turning
export const DECEL = 20; // when the keys are let go: a short, soft stop

// The most one mouse event may turn the view. Browsers merge a frame's worth of movement
// into one event, so a fast flick on a slow frame is large and must still count; it is
// capped, never thrown away. (The single bogus jump some browsers report when the cursor
// is captured is dropped by the controls, which know when that happened.)
export const MAX_LOOK_PIXELS = 1600;

// The direction the keys ask for, in world space, length 0 or 1.
// forward/strafe are -1, 0 or 1; yaw 0 faces -Z and +X is to the right.
export function wishDirection(forward, strafe, yaw) {
  if (!forward && !strafe) return { x: 0, z: 0 };
  const len = Math.hypot(forward, strafe);
  const f = forward / len;
  const s = strafe / len;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { x: -sin * f + cos * s, z: -cos * f - sin * s };
}

// Ease `vel` toward the wanted velocity. Changes `vel` in place and returns it.
export function stepVelocity(vel, wantX, wantZ, dt, { accel = ACCEL, decel = DECEL } = {}) {
  if (!(dt > 0)) return vel;
  const dx = wantX - vel.x;
  const dz = wantZ - vel.z;
  const gap = Math.hypot(dx, dz);
  if (gap < 1e-6) {
    vel.x = wantX;
    vel.z = wantZ;
    return vel;
  }
  const stopping = wantX === 0 && wantZ === 0;
  const change = (stopping ? decel : accel) * dt;
  if (change >= gap) {
    vel.x = wantX;
    vel.z = wantZ;
  } else {
    vel.x += (dx / gap) * change;
    vel.z += (dz / gap) * change;
  }
  return vel;
}

// How far a mouse movement turns the view. Returns null for a movement to ignore.
// Moving the mouse right turns right (yaw falls); moving it up looks up (pitch rises),
// or down when inverted.
export function lookDelta(dx, dy, sensitivity = 1, invertY = false) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  dx = Math.max(-MAX_LOOK_PIXELS, Math.min(MAX_LOOK_PIXELS, dx));
  dy = Math.max(-MAX_LOOK_PIXELS, Math.min(MAX_LOOK_PIXELS, dy));
  if (dx === 0 && dy === 0) return null;
  const k = MOUSE_RADIANS_PER_PIXEL * (Number.isFinite(sensitivity) && sensitivity > 0 ? sensitivity : 1);
  return { yaw: -dx * k, pitch: (invertY ? dy : -dy) * k };
}

// --- Jumping ---------------------------------------------------------------------------------

export const JUMP_SPEED = 3.9; // metres a second, upward
export const GRAVITY = 13; // a little stronger than real: a jump should feel quick, not floaty

// One step of a jump. Returns the new height and speed; `landed` is how hard (0 = still up).
export function stepJump(y, vy, dt) {
  if (y <= 0 && vy <= 0) return { y: 0, vy: 0, landed: 0 };
  const speed = vy - GRAVITY * dt;
  const height = y + ((vy + speed) / 2) * dt;
  if (height <= 0) return { y: 0, vy: 0, landed: Math.max(0.01, -speed / JUMP_SPEED) };
  return { y: height, vy: speed, landed: 0 };
}

// --- Looking round where the browser will not capture the mouse ---------------------------------
// The view follows the pointer with no button held. At the sides of the window the pointer has
// nowhere left to go, so the view keeps turning: -1 (left) to 1 (right), 0 in the middle.
export const EDGE_BAND = 0.12; // of the window's width, on each side
export const EDGE_TURN = 1.9; // radians a second right at the edge

export function edgeTurn(x, width, band = EDGE_BAND) {
  if (!(width > 0) || !Number.isFinite(x)) return 0;
  const t = Math.max(0, Math.min(1, x / width));
  if (t < band) return -((band - t) / band);
  if (t > 1 - band) return (t - (1 - band)) / band;
  return 0;
}
