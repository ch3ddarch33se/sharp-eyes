import { SCREEN_TEXT } from './canon.js';

// The days. Each day is the same routine, harder and stranger: the morning walk, the exit
// screen, the rest of the day outside, home, sleep. Everything here is numbers, colours and
// the words that go on screens, so it can be checked against the world bible in one place.
//
// Lines marked NEW were written for the game (they are not in Draft 3, the brief or the
// world bible) and are the ones to review.

// The player is an unnamed citizen. The band and the screens need something to call them.
export const CITIZEN = {
  number: '2291', // NEW: a citizen number, used where Draft 3 would print a name
};

// The clock on the band. Each loop of the hallway takes about a minute outside, however
// long it felt. Walk too many loops and you are late.
export const CLOCK = {
  startMinutes: 7 * 60 + 40, // 07:40, when the door seals
  bellMinutes: 8 * 60, // 08:00
  minutesPerLoop: 1,
};

// How a walk becomes a percentile, and a percentile becomes the line on the tax bill.
// The bill's scale is fixed by Draft 3: Theo's 71st percentile is +18%.
export const SCORING = {
  best: 99,
  perReset: 8,
  perHesitation: 4,
  perLateMinute: 2,
  worst: 1,
  contributionAt: { percentile: 71, percent: 18 },
};

// What the exit screen prints. {number}, {percentile} and {minutes} are filled in.
export const EXIT_LINES = {
  citizen: 'CITIZEN {number} — {percentile} PERCENTILE.', // NEW (Draft 3's format, with a number for the name)
  hesitation: `${SCREEN_TEXT.hesitation}.`, // Draft 3's words
  late: 'LATE: {minutes} MIN.', // NEW
  notes: 'UNAUTHORIZED MATERIAL NOTED.', // Draft 3's words (Theo's line on the exit screen)
};

// The band, during the walk.
export const BAND_LINES = {
  hesitation: SCREEN_TEXT.hesitation, // HESITATION NOTED
  late: 'LATE', // NEW
  title: 'CIVIC BAND', // NEW: the name printed on the wristband
  ding: 'DING', // the sound the band makes on every answer, written out (the brief's "ding")
};

// The bill on the fridge at home. {number} and {percent} are filled in.
export const BILL = {
  line: 'CITIZEN {number} — HOUSEHOLD CONTRIBUTION: {percent}%', // Draft 3's line, with a number for the name
};

// The note someone at home leaves on the bill. Draft 3's note is "talk to him"; these are
// in the same hand. All NEW. The first one whose test passes is used.
export const FAMILY_NOTES = [
  { when: 'late', text: 'they said you were late' }, // NEW
  { when: 'high', text: "we can't pay this" }, // NEW (contribution of 12% or more)
  { when: 'hesitation', text: 'they noted you again' }, // NEW
  { when: 'low', text: 'thank you' }, // NEW (contribution of 3% or less)
  { when: 'otherwise', text: 'be careful tomorrow' }, // NEW
];
export const NOTE_RULES = { highPercent: 12, lowPercent: 3 };

export const DAYS = [
  {
    day: 1,
    card: 'DAY 1', // shown as the day begins
    walk: {
      // The showcase day is a short walk: four right answers in a row, and the EXIT sign
      // counts in twos so the way out is still EXIT 8. (Every other day: target 8, signStep 1.)
      target: 4,
      signStep: 2,
      tile: '#f5dfda', // already faintly pink: the trial has been running for a while
      // The loops straight after loop zero, in order, before the draw becomes random.
      first: ['lightOut4'],
      // Which anomalies can be drawn (ids from src/data/anomalies.js).
      // Only the plainer ones on the first day; the loose handles come later.
      pool: ['frameTilt4', 'frameTilt5', 'cameraDroop4', 'cameraDroop5', 'hairFar', 'lightOut4'],
      anomalyChance: 0.55,
      // Standing still fills the meter in this many seconds; walking empties it in this many.
      hesitation: { fillSeconds: 5, drainSeconds: 7, stareSpike: 0.6 },
      // The walker: passes on every loop, eyes down.
      walker: { speed: 1.25, stopChance: 0.12, stareSeconds: 0.9 },
      // The hallway's offer. Only after this many wrong answers or hesitations, then more
      // likely with each one.
      falseExit: { afterResets: 2, afterHesitations: 3, base: 0.2, perReset: 0.12, perHesitation: 0.06, most: 0.6 },
    },
    // What the exit screen says about the trial that is running.
    trial: { line: SCREEN_TEXT.exitTrial, canReject: false },
    outside: {
      crosswalk: '#b0563f', // the crosswalks are red by the time you come out
      tilesExchange: true, // Daniel and Theo are near the exit
    },
    // What is different in the city once this day's trial result is in. Ending cards list
    // every change so far.
    changes: ['The crosswalks outside the exit are red.'], // NEW (states what the player can see)
  },
];

// The cards that end a day or the game. `changes` is filled in from the days above.
export const CARDS = {
  changesTitle: 'SINCE DAY 1', // NEW
  noChanges: 'Nothing has changed. Not that anyone would notice.', // NEW
  dayComplete: {
    title: 'DAY {day} COMPLETE', // the brief: "Day 1 complete."
    lines: ['The hallway will be different tomorrow.'], // the brief
    bill: 'Household contribution: {percent}%', // NEW (the figure from the bill)
  },
  walker: {
    title: 'WALKER', // the world bible's word for them
    lines: [
      "You've walked enough. Rest.", // the brief
      'You keep your eyes down. You pass through every loop.', // NEW, from the world bible's description of walkers
    ],
  },
  // Shown on Day 1's card until the later days are built.
  moreDays: 'Days 2 to 5 are still being built.', // NEW (not in-world: a note to the player)
};

// Small helper lines in the game's own voice (not in-world).
export const DAY_HINTS = {
  goHome: 'Go home to end the day.', // the hint the design asks for
  homeDoor: 'Go home',
  sleep: 'Sleep',
  readBill: 'Look at the bill',
  exitDoor: 'EXIT 8. Walk out.',
};

// The exchange outside the exit on the day the tile trial is approved. Spoken words only.
export const TILES_EXCHANGE = [
  { speaker: 'theo', text: 'Danny, why are the tiles red?' }, // Draft 3's question, with the name he calls his brother
  { speaker: 'daniel', text: "Don't worry about the tiles. Just focus on the hair." }, // Draft 3
];

export function dayData(day) {
  return DAYS.find((d) => d.day === day) || DAYS[DAYS.length - 1];
}
