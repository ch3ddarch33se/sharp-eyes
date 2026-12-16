// Pure loop state machine for the hallway. No rendering, no DOM, no randomness of its own
// (the rng is injected) so it can be unit-tested with `npm test`.
//
// Rules:
// - EXIT 0 is the baseline: the way back is walled off, there is nothing to judge, and the only
//   way is on. Walking on from it brings EXIT 1.
// - EXIT 1 to EXIT 8 are judged, all in the same way. Something different: turn back. The same:
//   walk on. Right, and the number goes up by one. Wrong, and it is EXIT 1 again.
// - Right at EXIT 8 and the walk ends ('exit'; the sign never shows 9).
// - The band dings when a judged lap was answered rightly (result.ding), and only then. Nothing
//   ever says what was missed.
// - The scene can say what it cannot show (`allow(id)`, asked whenever an anomaly is drawn)
//   and that the coming lap must have an anomaly (`needAnomaly`, when the man in the grey
//   coat cannot come past in it as he did at EXIT 0) or must not (`needClean`, after somebody
//   turned back without having looked: guessing never gets far).

export const FORWARD = 'forward';
export const BACK = 'back';

export function createLoopLogic({
  pool = [],
  target = 8,
  rng = Math.random,
  anomalyChance = 0.6,
  allow = () => true, // can the scene show this anomaly on the coming lap?
  weigh = null, // (id, exit) => how likely it is beside the others at that EXIT number
} = {}) {
  const state = {
    counter: 0, // what the EXIT sign says
    zeroDone: false,
    resets: 0, // wrong choices
    turns: 0, // every turn back, right or wrong
    loopsWalked: 0,
    ended: null, // null | 'exit'
    current: null,
    lastRandom: null,
    cleanStreak: 0,
    queued: null, // an anomaly the walk rules want on the next lap
  };

  function draw(list) {
    if (!weigh) return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
    const weights = list.map((a) => Math.max(0, weigh(a.id, Math.max(1, state.counter)) || 0));
    let at = rng() * weights.reduce((sum, w) => sum + w, 0);
    const i = weights.findIndex((w) => (at -= w) < 0);
    return list[i < 0 ? list.length - 1 : i];
  }

  function pickRandom(needAnomaly = false, needClean = false) {
    if (needClean && !needAnomaly) {
      state.cleanStreak += 1;
      return null;
    }
    // A queued anomaly the scene cannot show this time stays queued for the next lap.
    if (state.queued && allow(state.queued)) {
      const id = state.queued;
      state.queued = null;
      state.cleanStreak = 0;
      return id;
    }
    // The same anomaly never comes up twice running (clean laps between do not count),
    // unless it is the only one there is.
    const shown = pool.filter((a) => allow(a.id));
    const fresh = shown.filter((a) => a.id !== state.lastRandom);
    const usable = fresh.length ? fresh : shown;
    // Never more than two clean laps in a row, so resets do not drag.
    const forceAnomaly = needAnomaly || state.cleanStreak >= 2;
    if (usable.length && (forceAnomaly || rng() < anomalyChance)) {
      const pick = draw(usable);
      state.lastRandom = pick.id;
      state.cleanStreak = 0;
      return pick.id;
    }
    state.cleanStreak += 1;
    return null;
  }

  function makeLoop({ needAnomaly = false, needClean = false } = {}) {
    if (!state.zeroDone) return { loopNo: 0, kind: 'baseline', anomaly: null, correct: FORWARD };
    const anomaly = pickRandom(needAnomaly, needClean);
    return { loopNo: state.counter, kind: 'random', anomaly, correct: anomaly ? BACK : FORWARD };
  }

  function begin() {
    state.current = makeLoop();
    return state.current;
  }

  // Apply the player's move for the current lap and go on to the next one.
  function decide(move, { needAnomaly = false, needClean = false } = {}) {
    if (move !== FORWARD && move !== BACK) throw new Error(`Unknown move: ${move}`);
    if (state.ended) return { move, ignored: true, counter: state.counter, ended: state.ended };
    if (!state.current) begin();

    const loop = state.current;
    const counterBefore = state.counter;
    const result = { move, loop, counterBefore, counter: counterBefore, correct: null, reset: false, ended: null, ding: false };
    if (move === BACK) state.turns += 1;
    state.loopsWalked += 1;

    if (loop.kind === 'baseline') {
      // Nothing to judge. (The scene leaves no way back; if there were one, it is EXIT 0 again.)
      result.correct = move === FORWARD;
      if (result.correct) {
        state.zeroDone = true;
        state.counter = 1;
      }
    } else {
      result.correct = move === loop.correct;
      result.ding = result.correct;
      if (!result.correct) {
        state.counter = 1;
        state.resets += 1;
        result.reset = true;
      } else if (state.counter >= target) state.ended = 'exit';
      else state.counter += 1;
    }

    result.counter = state.counter;
    result.ended = state.ended;
    state.current = state.ended ? null : makeLoop({ needAnomaly, needClean });
    result.next = state.current;
    return result;
  }

  // The lap being walked is laid out again (the player stepped back over a line without
  // deciding anything). If the scene can no longer show it as drawn, it is drawn again:
  // with an anomaly if `needAnomaly`, and never with one `allow` refuses. EXIT 0 and a
  // lap that already suits are left alone. Returns the lap.
  function refit({ needAnomaly = false } = {}) {
    const loop = state.current;
    if (!loop || loop.kind === 'baseline') return loop;
    const bad = loop.anomaly ? !allow(loop.anomaly) : needAnomaly;
    if (!bad) return loop;
    const anomaly = pickRandom(true);
    state.current = { ...loop, anomaly, correct: anomaly ? BACK : FORWARD };
    return state.current;
  }

  function snapshot() {
    const { counter, zeroDone, resets, turns, loopsWalked, ended } = state;
    return { counter, zeroDone, resets, turns, loopsWalked, ended };
  }

  // Put a particular anomaly on the next lap that can show it.
  function queueAnomaly(id) {
    state.queued = id;
  }

  return { state, begin, decide, refit, snapshot, queueAnomaly, target };
}
