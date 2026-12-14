// Where the player is in the looping hallway. Pure maths, tested with `npm test`.
//
// The corridor is one pattern, L metres long, repeated without end and built so that it
// looks the same walked in either direction. That makes the loop invisible:
//
//   - Walking on past the end of a loop, the player is slid back by exactly L. Every wall,
//     door and light is in the same place afterwards, so nothing can be seen to happen.
//   - Turning back, the player really does turn round and walk the other way. Once they
//     have gone `backLine` metres back past where the loop began, the next loop begins,
//     facing the way they are now walking. Nothing is rotated or snapped.
//
// "w" is the distance along the corridor in world space (the scene uses z = -w).
// The loop being walked always occupies world 0..L: from 0 upward when `dir` is +1, from L
// downward when `dir` is -1. Loop-local coordinates measure from the start of the loop in
// the direction of travel, with x positive to the walker's right.

export const FORWARD = 'forward';
export const BACK = 'back';

const ARM_CLEAR = 0.5; // metres inside the loop, from either line, before the next decision is armed
const SLACK = 0.05; // metres past the back line, so rounding can never leave someone just short of it

export function createLoopSpace({ L, backLine = 3, patience = 3, lookBack = 0.05 } = {}) {
  if (!(L > 0)) throw new Error('loopSpace needs a loop length');
  let dir = 1;
  // One decision per lap. A line can only count while this is true; it goes false the
  // moment one does, and true again only once the player is standing inside the next
  // loop, clear of both lines. So nothing can ever be counted twice for one crossing.
  let armed = true;

  const origin = () => (dir > 0 ? 0 : L);
  const frame = (d = dir) => ({ dir: d, origin: d > 0 ? 0 : L });

  return {
    L,
    backLine,
    get dir() {
      return dir;
    },
    get origin() {
      return origin();
    },
    get armed() {
      return armed;
    },
    reset(d = 1) {
      dir = d < 0 ? -1 : 1;
      armed = true;
    },
    // The loop being walked, the one that follows it if the player keeps going, and the
    // one that follows if they turn back. Each is { dir, origin } in world space.
    frames() {
      return {
        current: frame(),
        ahead: { dir, origin: origin() + dir * L },
        behind: { dir: -dir, origin: origin() },
      };
    },
    // World to loop-local, and back.
    toLocal(w, x = 0) {
      return { s: dir * (w - origin()), x: dir * x };
    },
    toWorld(s, x = 0, f = frame()) {
      return { w: f.origin + f.dir * s, x: f.dir * x };
    },
    // Which way the player faces along the loop: +1 looking down it, -1 looking back.
    // (yaw 0 faces world -z, which is world +w.)
    facing(yaw) {
      return Math.cos(yaw) * dir;
    },
    // Call every frame with the player's world w (and their yaw). When a line is crossed
    // it returns the move made and how far to slide the player (and anything travelling
    // with them) along w; the direction of travel is already updated. Otherwise null.
    //
    // What a loop contained is cleared away at this moment, so the player must not be
    // looking back at it: the end line does not count while they face back down the loop
    // (walking backwards over it), only once they turn at least side-on; `patience`
    // metres on, limits() stops them going any further like that. The back line is the
    // same the other way round, with no extra stretch: the next loop is laid out for
    // someone who starts it on that line. Without a yaw the lines count at once.
    step(w, yaw) {
      const s = dir * (w - origin());
      const face = yaw === undefined ? null : Math.cos(yaw) * dir;
      if (!armed) {
        if (s > -backLine + ARM_CLEAR && s < L - ARM_CLEAR) armed = true;
        return null;
      }
      if (s >= L && (face === null || face > -lookBack)) {
        armed = false;
        return { move: FORWARD, shift: -dir * L };
      }
      if (s <= -backLine && (face === null || face < lookBack)) {
        const shift = dir * L;
        dir = -dir;
        armed = false;
        return { move: BACK, shift };
      }
      return null;
    },
    // How far the player may go either side of the loop while facing the wrong way for
    // the line there (for the scene's own clamp): `patience` metres past the end line,
    // and a step past the back line.
    limits() {
      const a = origin() - dir * (backLine + SLACK);
      const b = origin() + dir * (L + patience);
      return { min: Math.min(a, b), max: Math.max(a, b) };
    },
  };
}

// Can something at loop-local `s` be put in place when a loop begins, and taken away when
// it ends, without the player seeing it happen? `sight` is how close you have to be to
// make the thing out.
//   - Put in place: it is ahead of the player, who has just crossed the start line (or,
//     after turning back, is `backLine` metres into the new loop). It must be further
//     than `sight` from there.
//   - Taken away: it is behind the player's back (a line only counts while they face the
//     way they are going), so it cannot be seen going. `behind` times the sight distance
//     (0.6 by default) is kept clear anyway, for someone who turns round at once.
export function hiddenAtSeams(s, sight, { L, backLine = 2, behind = 0.6 }) {
  return s - backLine >= sight && L - s >= sight * behind;
}
