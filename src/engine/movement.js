// The maths of first-person movement and mouse look, kept apart from the browser so it
// can be tested with `npm test`.

export const MAX_PITCH = 1.35; // how far up or down the view can tilt (about 77 degrees)
export const MOUSE_RADIANS_PER_PIXEL = 0.0021; // at sensitivity 1
export const ACCEL = 26; // metres per second, per second, when speeding up or turning
export const DECEL = 20; // when the keys are let go: a short, soft stop

// Some browsers report one enormous mouse movement when the cursor is captured or the
// window regains focus. Anything this large in a single event is not a hand.
const SPIKE_PIXELS = 420;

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
  if (Math.abs(dx) > SPIKE_PIXELS || Math.abs(dy) > SPIKE_PIXELS) return null;
  if (dx === 0 && dy === 0) return null;
  const k = MOUSE_RADIANS_PER_PIXEL * (Number.isFinite(sensitivity) && sensitivity > 0 ? sensitivity : 1);
  return { yaw: -dx * k, pitch: (invertY ? dy : -dy) * k };
}
