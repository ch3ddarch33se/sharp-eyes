// The rules of riding a city bicycle, kept apart from the browser so they can be tested.
//
// A ride is { speed, heading, lean, steer, ... }: speed in metres a second along the way the
// bicycle points (below 0 when it rolls backwards), heading as a yaw (0 faces -Z, growing to the
// left, like the player's). The player looks where they like; while the bicycle moves, its
// heading follows the view, so holding forward and looking where you want to go is enough.

export const BIKE = {
  top: 8.2, // metres a second, pedalling (the market to New Rows in about half a minute)
  accel: 3.2, // metres a second, per second, pedalling
  brake: 7, // the back key
  coast: 0.55, // nothing held: a bicycle rolls a long way
  back: 0.8, // rolling backwards, the back key held after a stop
  sprint: 1.25, // the sprint key pedals harder
};

export const LEAN_MAX = 0.07; // radians (4 degrees): the most the view leans into a corner
export const WHEELBASE = 1.08; // metres, axle to axle
const BACK_WAIT = 0.35; // seconds at a standstill before the back key rolls you backwards
const FOLLOW = 3.2; // how quickly the heading closes on the view (per second)
const STEER_IN = 9; // how quickly a steering key comes in (per second): taps are gentle

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (k, dt) => 1 - Math.exp(-k * dt);

export function createRide(heading = 0, speed = 0) {
  return { speed, heading: wrap(heading), lean: 0, steer: 0, steerIn: 0, wait: 0, pedalling: false, turned: 0, yawRate: 0 };
}

// How fast the steering keys turn the bicycle, radians a second. Quickest at a walk (a circle
// under 2 m across), gentler as it goes faster, slow at a standstill (turning on the spot).
export function turnRate(speed) {
  const v = Math.abs(speed);
  return v <= 3 ? 1.0 + 0.72 * v : (3.16 * 3) / v;
}

// How fast the heading may follow the view: never sharper than the bicycle could really turn.
export function followRate(speed) {
  const v = Math.abs(speed);
  return v < 0.3 ? 0 : Math.min(2.6, 0.9 + 6 / (v + 2));
}

// The new speed after one step. `pedal` is 1 (forward), -1 (back) or 0; `limit` a speed not to
// pass (somebody ahead), Infinity for none.
export function stepSpeed(r, { pedal = 0, sprint = false, limit = Infinity } = {}, dt, o = BIKE) {
  const top = o.top * (sprint ? o.sprint : 1);
  let v = r.speed;
  r.pedalling = false;
  if (pedal > 0) {
    if (v < 0) v = Math.min(0, v + o.brake * dt);
    else if (v < top) {
      v = Math.min(top, v + o.accel * dt);
      r.pedalling = true;
    } else v = Math.max(top, v - o.coast * 3 * dt); // let go of sprint: ease back down
    r.wait = 0;
  } else if (pedal < 0) {
    if (v > 0) {
      v = Math.max(0, v - o.brake * dt);
      r.wait = 0;
    } else if (r.wait < BACK_WAIT) {
      r.wait += dt;
      v = 0;
    } else v = Math.max(-o.back, v - 2 * dt);
  } else {
    r.wait = 0;
    v = v > 0 ? Math.max(0, v - o.coast * dt) : Math.min(0, v + 2 * dt);
  }
  if (v > limit) v = Math.max(Math.max(0, limit), v - o.brake * dt);
  r.speed = v;
  return v;
}

// One step of a ride. `steer` is -1..1 (1 turns left), `view` the yaw the player looks at.
// Returns how much the keys turned the bicycle this step: the caller turns the view as much,
// so the view and the bicycle turn together.
export function stepRide(r, input, dt, o = BIKE) {
  if (!(dt > 0)) return 0;
  const before = r.heading;
  stepSpeed(r, input, dt, o);
  const v = r.speed;
  r.steerIn += ((input.steer || 0) - r.steerIn) * ease(STEER_IN, dt);
  const keyTurn = r.steerIn * turnRate(v) * dt;
  r.heading = wrap(r.heading + keyTurn);
  if (input.view !== undefined && input.view !== null && v > 0.3) {
    const gap = wrap(input.view + keyTurn - r.heading);
    const most = followRate(v) * dt;
    r.heading = wrap(r.heading + clamp(gap * ease(FOLLOW * Math.min(1, v / 2.5), dt), -most, most));
  }
  const turned = wrap(r.heading - before);
  r.yawRate = turned / dt;
  // The handlebars point into the turn as much as the bicycle really turns; the rider leans.
  const bars = clamp(Math.atan2(WHEELBASE * r.yawRate, Math.max(1, Math.abs(v))), -0.6, 0.6);
  r.steer += (bars - r.steer) * ease(10, dt);
  const lean = clamp(r.yawRate * Math.max(0, v) * 0.012, -LEAN_MAX, LEAN_MAX);
  r.lean += (lean - r.lean) * ease(5, dt);
  r.turned = keyTurn;
  return keyTurn;
}

// Where the bicycle points, as a unit vector on the ground.
export const headingDir = (heading) => ({ x: -Math.sin(heading), z: -Math.cos(heading) });

// After a wall cut a step short: the speed left is the part of what really moved that still
// points along the bicycle. Running straight into a wall stops it; brushing one keeps most.
export function speedAfterWall(r, movedX, movedZ, dt) {
  if (!(dt > 0)) return r.speed;
  const d = headingDir(r.heading);
  const along = (movedX * d.x + movedZ * d.z) / dt;
  r.speed = r.speed >= 0 ? clamp(along, 0, r.speed) : clamp(along, r.speed, 0);
  return r.speed;
}

// Of a list of people [{ x, z, hidden }], the nearest one ahead of a rider at (x, z) going
// along `heading`, within `reach` metres and half a metre or so either side: { person, ahead }.
// `out` is filled in and returned when given (nothing new is made every frame).
export function personAhead(people, x, z, heading, reach = 1.6, side = 0.55, out = null) {
  const dx = -Math.sin(heading);
  const dz = -Math.cos(heading);
  let best = null;
  let bestAhead = reach;
  for (const p of people || []) {
    if (!p || p.hidden) continue;
    const px = p.x - x;
    const pz = p.z - z;
    const ahead = px * dx + pz * dz;
    if (ahead <= 0 || ahead > bestAhead) continue;
    const across = Math.abs(px * dz - pz * dx);
    if (across > side) continue;
    best = p;
    bestAhead = ahead;
  }
  if (!best) return null;
  const found = out || {};
  found.person = best;
  found.ahead = bestAhead;
  return found;
}

// How fast a rider may go with somebody this far ahead: a little slower inside 1.2 m, and never
// into them (the rider and the person each take up about 0.35 m).
export function limitFor(ahead) {
  if (ahead === null || ahead === undefined) return Infinity;
  if (ahead < 0.75) return 0;
  if (ahead < 1.2) return 1.2 + (ahead - 0.75) * 4;
  return Infinity;
}
