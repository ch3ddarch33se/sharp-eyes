// The practice hallway in the school yard: the rules of a small game for six-year-olds,
// with nothing drawn here (eastSide.js draws it), so the rules can be tested.
//
// Eight pictures hang in the corridor. The first round shows them as they are. After every
// answer the next round is made: either the same pictures again, or exactly ONE plain change
// to one picture. At the end the child presses SAME or DIFFERENT. Right: a gold star (up to
// five). Wrong: back to no stars. Five stars: the next round every picture is an eye, and the
// right answer to that is DIFFERENT; after it the board starts again.

export const PICTURES = ['house', 'sun', 'ball', 'cat', 'tree', 'boat'];

// What can happen to each picture. Every change must be plain to a small child.
//   colour  its main colour is another paint     flip   it hangs upside down
//   gone    the thing itself is missing          frown  its smile is upside down
//   window  one window is painted black
export const CHANGES = {
  house: ['colour', 'flip', 'gone', 'window'],
  sun: ['colour', 'gone', 'frown', 'flip'],
  ball: ['colour', 'gone', 'flip'],
  cat: ['colour', 'flip', 'frown', 'gone'],
  tree: ['colour', 'flip', 'gone'],
  boat: ['colour', 'flip', 'gone'],
};

export const MAX_STARS = 5;
export const SLOTS = 8;

const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

// Every picture once, then two more, in a shuffled order: no two plays hang the same.
export function arrangePictures(rng = Math.random, slots = SLOTS) {
  const list = [];
  while (list.length < slots) list.push(...PICTURES);
  const out = list.slice(0, slots);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createPractice({ rng = Math.random, slots = SLOTS, changeChance = 0.5 } = {}) {
  let base = [];
  let stars = 0;
  let round = 0;
  let change = null; // { slot, kind } or null
  let eyes = false;
  let history = []; // was each round changed? Three alike in a row is enough.

  function newRound() {
    round += 1;
    change = null;
    if (eyes) return;
    let changed = rng() < changeChance;
    const last = history.slice(-3);
    if (last.length === 3 && last.every((h) => h === last[0])) changed = !last[0];
    history.push(changed);
    if (history.length > 8) history = history.slice(-8);
    if (!changed) return;
    const slot = Math.floor(rng() * slots) % slots;
    change = { slot, kind: pick(CHANGES[base[slot]], rng) };
  }

  function reset() {
    base = arrangePictures(rng, slots);
    stars = 0;
    round = 1;
    change = null; // the first time through, the pictures are as they are
    eyes = false;
    history = [false];
  }
  reset();

  // What hangs on the walls this round.
  function view() {
    return base.map((pic, i) => ({
      pic,
      change: eyes ? 'eye' : change && change.slot === i ? change.kind : null,
    }));
  }

  // The right answer for this round: true means SAME.
  const isSame = () => !eyes && !change;

  // `same` is the button pressed. Returns what happened; the next round is made at once.
  function answer(same) {
    const correct = Boolean(same) === isSame();
    const wasEyes = eyes;
    let outcome;
    if (wasEyes) {
      outcome = correct ? 'eyesRight' : 'eyesWrong';
      stars = 0;
      eyes = false;
    } else if (correct) {
      stars = Math.min(MAX_STARS, stars + 1);
      outcome = stars >= MAX_STARS ? 'five' : 'right';
      if (outcome === 'five') eyes = true;
    } else {
      stars = 0;
      outcome = 'wrong';
    }
    newRound();
    return { correct, outcome, stars, round };
  }

  return {
    reset,
    view,
    answer,
    isSame,
    get stars() {
      return stars;
    },
    get round() {
      return round;
    },
    get eyes() {
      return eyes;
    },
    get pictures() {
      return base.slice();
    },
  };
}
