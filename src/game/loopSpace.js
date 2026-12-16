// Where the player is in the looping hallway, and the one decision each lap is allowed.
// Pure maths, tested with `npm test`. The shape of the floor is in ./chain.js.
//
// The player is always in cell 0: the main corridor and half of the connector at each end.
// Each connector has a line across its middle. Those two lines are the only triggers:
//
//   - Crossing a line moves the player by exactly one cell, so that the main corridor they
//     are heading into is cell 0's. Every wall is in the same place afterwards and the main
//     corridors are hidden round the corners, so nothing can be seen to happen.
//   - A lap is "armed" once the player is `arm` metres past the line they came in by: the
//     first place from which anything different could be in view. The next line crossed is
//     the lap's one decision: the line at the far end is "walked on", the line they came in
//     by is "turned back". So turning round the moment something looks wrong always counts.
//     The line disarms the lap as it counts, so a wobble on it can never count twice.
//
// `dir` is which way the lap runs: +1 when the player came in at the south end (w = 0) and
// the lap runs north, -1 when they came in at the north end. Loop-local coordinates measure
// `s` from the end the player came in by, with x positive to their right as they walk in.

import { createChain } from './chain.js';

export const FORWARD = 'forward';
export const BACK = 'back';

const SLACK = 0.02; // metres past a line before it counts, so landing on the other line never re-fires

export function createLoopSpace({ L, W = 3, D = 6, arm = 0.3 } = {}) {
  const chain = createChain({ L, W, D });
  let dir = 1;
  let armed = false;

  const origin = () => (dir > 0 ? 0 : L);
  // Still on the line they came in by, or less than `arm` metres past it.
  const atEntry = (x, w) => (dir > 0 ? w < 0 && x < -chain.MID + arm : w > L && x > chain.MID - arm);

  return {
    L,
    chain,
    arm,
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
      armed = false;
    },
    // World to loop-local, and back.
    toLocal(x, w) {
      return { s: dir * (w - origin()), x: dir * x };
    },
    toWorld(s, x = 0) {
      return { x: dir * x, w: origin() + dir * s };
    },
    // Where a lap begins: on the line of the connector the player comes in by, facing the
    // main corridor's corner. `yaw` is for a camera whose yaw 0 looks north.
    entry() {
      return { x: -dir * chain.MID, w: origin() - dir * (W / 2), yaw: (-dir * Math.PI) / 2 };
    },
    // Call every frame with the player's position. Returns null, or when a line is crossed:
    //   through  +1 the line of the north connector, -1 the south one
    //   counted  true if this was the lap's decision
    //   move     FORWARD or BACK when counted, otherwise null
    //   shift    { x, w } to add to the player (and anything travelling with them)
    //   laps     how far to slide anything measured along the path, in cells (-1 or +1)
    // The direction of the next lap is already set when it returns.
    step(x, w) {
      if (!armed && !atEntry(x, w)) armed = true;
      let through = 0;
      if (w > L && x > chain.MID + SLACK) through = 1;
      else if (w < 0 && x < -chain.MID - SLACK) through = -1;
      if (!through) return null;
      const counted = armed;
      const move = counted ? (through === dir ? FORWARD : BACK) : null;
      dir = through;
      armed = false;
      return { through, counted, move, shift: { x: -through * chain.TX, w: -through * chain.TW }, laps: -through };
    },
  };
}

// Can something `half` metres wide at loop-local `s` be put in place, or taken away, while
// the player stands on either line? `depth` is how far into the main corridor can be seen
// from there (chain.seenDepth); `clear` is extra room for luck.
export function hiddenFromLines(s, { L, depth, half = 0.6, clear = 0.3 }) {
  return s - half >= depth + clear && s + half <= L - depth - clear;
}
