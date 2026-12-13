// Pure loop state machine for the hallway. No rendering, no DOM, no randomness of its own
// (the rng is injected) so it can be unit-tested with `npm test`.
//
// Rules (build brief, "Hallway beats"):
// - Loop zero is a free pass: the baseline. Walking forward starts loop one; the counter stays 0.
// - The loop being walked is always counter + 1. A right choice raises the counter by one,
//   a wrong choice resets it to 0. Eight right choices reach EXIT 8.
// - Story beats are keyed to the loop number and play once. After a reset, loop numbers whose
//   beat was already seen draw from the random pool instead (an anomaly or a clean loop).
// - The last loop is "the choice": forward and back both end the walk.
// - After `helpAfterResets` resets, loops carry a help flag so Theo can point at the answer.

export const FORWARD = 'forward';
export const BACK = 'back';

export function createLoopLogic({
  beats = {},
  pool = [],
  target = 8,
  rng = Math.random,
  anomalyChance = 0.6,
  helpAfterResets = 3,
  offerAfterResets = Infinity, // after this many resets, the next loop shows `offerAnomaly`...
  offerAnomaly = null, // ...once (the false exit)
} = {}) {
  const state = {
    counter: 0,
    zeroDone: false,
    seenBeats: new Set(),
    resets: 0, // wrong choices
    turns: 0, // every turn back, right or wrong (the band dings on each)
    loopsWalked: 0,
    ended: null, // null | 'exit' | 'report'
    current: null,
    lastRandom: null,
    cleanStreak: 0,
    queued: null, // an anomaly the walk rules want on the next random loop
    offered: false,
  };

  function pickRandom() {
    if (state.queued) {
      const id = state.queued;
      state.queued = null;
      state.cleanStreak = 0;
      return id;
    }
    // The same anomaly never comes up twice running (clean loops between do not count),
    // unless it is the only one there is.
    const fresh = pool.filter((a) => a.id !== state.lastRandom);
    const usable = fresh.length ? fresh : pool;
    // Never more than two clean random loops in a row, so resets do not drag.
    const forceAnomaly = state.cleanStreak >= 2;
    if (usable.length && (forceAnomaly || rng() < anomalyChance)) {
      const pick = usable[Math.min(usable.length - 1, Math.floor(rng() * usable.length))];
      state.lastRandom = pick.id;
      state.cleanStreak = 0;
      return pick.id;
    }
    state.cleanStreak += 1;
    return null;
  }

  function makeLoop() {
    const help = state.resets >= helpAfterResets;
    if (!state.zeroDone) {
      // The loop-zero beat stays until it has played, even if the player turns back first.
      const beat = state.seenBeats.has(0) ? null : beats[0] || null;
      return { loopNo: 0, kind: 'baseline', anomaly: null, correct: FORWARD, beat, help: false };
    }
    const loopNo = state.counter + 1;
    const beat = beats[loopNo] || null;
    if (beat && beat.choice) {
      return { loopNo, kind: 'choice', anomaly: null, correct: null, beat, help: false };
    }
    // A queued offer (the false exit) goes first; the story beat waits for the next time.
    if (beat && !state.seenBeats.has(loopNo) && !state.queued) {
      const anomaly = beat.anomaly || null;
      return { loopNo, kind: 'story', anomaly, correct: anomaly ? BACK : FORWARD, beat, help };
    }
    const anomaly = pickRandom();
    return { loopNo, kind: 'random', anomaly, correct: anomaly ? BACK : FORWARD, beat: null, help };
  }

  function begin() {
    state.current = makeLoop();
    return state.current;
  }

  // Apply the player's move for the current loop and advance to the next one.
  // `beatPlayed`: the scene says the loop's story beat was shown in full. A beat counts as
  // seen (and will not replay) once it was played or its loop was passed correctly; a beat
  // the player never reached stays scripted for the next time round.
  function decide(move, { beatPlayed = false } = {}) {
    if (move !== FORWARD && move !== BACK) throw new Error(`Unknown move: ${move}`);
    if (state.ended) return { move, ignored: true, counter: state.counter, ended: state.ended };
    if (!state.current) begin();

    const loop = state.current;
    const counterBefore = state.counter;
    const result = {
      move,
      loop,
      counterBefore,
      counter: counterBefore,
      correct: null,
      reset: false,
      ended: null,
      ding: move === BACK,
    };
    if (move === BACK) state.turns += 1;
    state.loopsWalked += 1;

    if (loop.kind === 'baseline') {
      // Free pass. Forward begins loop one; turning back just walks loop zero again.
      result.correct = move === FORWARD;
      if (move === FORWARD) state.zeroDone = true;
    } else if (loop.kind === 'choice') {
      if (move === FORWARD) {
        state.counter = target;
        state.ended = 'exit';
      } else {
        // Reporting: the hallway treats it as a mistake.
        state.counter = 0;
        state.resets += 1;
        result.reset = true;
        state.ended = 'report';
      }
    } else {
      result.correct = move === loop.correct;
      if (result.correct) {
        state.counter += 1;
        if (state.counter >= target) state.ended = 'exit';
      } else {
        state.counter = 0;
        state.resets += 1;
        result.reset = true;
      }
    }

    if (loop.beat && (beatPlayed || result.correct || state.ended)) state.seenBeats.add(loop.loopNo);

    // After enough resets the offer is queued for the next random loop.
    if (result.reset && !state.ended && !state.offered && offerAnomaly && state.resets >= offerAfterResets) {
      state.offered = true;
      state.queued = offerAnomaly;
    }

    result.counter = state.counter;
    result.ended = state.ended;
    state.current = state.ended ? null : makeLoop();
    result.next = state.current;
    return result;
  }

  function snapshot() {
    return {
      counter: state.counter,
      zeroDone: state.zeroDone,
      seenBeats: [...state.seenBeats],
      resets: state.resets,
      turns: state.turns,
      loopsWalked: state.loopsWalked,
      ended: state.ended,
    };
  }

  // Put a particular anomaly on the next random loop (used for the false exit).
  function queueAnomaly(id) {
    state.queued = id;
  }

  return { state, begin, decide, snapshot, queueAnomaly, target };
}
