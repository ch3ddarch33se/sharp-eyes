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
  ding: 'DING', // the sound the band makes on a right answer, written out (the brief's "ding")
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

// What each day's hallway can draw (ids from src/data/anomalies.js).
// Big, plain differences: nothing a player could miss by a few pixels.
const BIG_PLAIN = [
  'bloodPool',
  'penny',
  'threeSigns',
  'openDoor',
  'blueDoor',
  'tinyDoor',
  'chair',
  'balloon',
  'teddy',
  'suitcase',
  'plant',
  'clock',
  'footprints',
  'lookUp',
  'giantPoster',
  'hangingCamera',
  'ceilingHole',
  'darkStretch',
  'child',
  'frameTilt4',
  'doorAjar',
  'fingers',
  'posterMissing',
  'posterEyes',
  'moreLights',
  'redLights',
  'floorPattern',
  'wallPattern',
  'bloodDrip',
  'eyes',
  'cameras',
  'handprints',
  'floorHole',
  'facingWall',
  'sidewaysDoor',
  'caution',
  'manyPosters',
];
// The man in the grey coat, not as he was in loop zero (src/scenes/walk.js shows these).
const WALKER_ONES = ['manTall', 'manYellow', 'manStares', 'manRuns', 'manStops', 'manBackwards'];
// The small, subtle ones: from day 3 on.
const SMALL_OLD = ['hairFar', 'handle4', 'handle6', 'cameraDroop4', 'lightOut4', 'frameTilt5'];

// The loops straight after loop zero, by day: one of the first list, then one of the
// second. Day 1 opens with the most striking ones; later days take turns from FIRSTS.
// Only things anomalyFx.js shows: no walker ones, which walk.js handles on its own.
const DAY1_FIRST = [
  ['bloodDrip', 'eyes', 'openDoor', 'facingWall', 'bloodPool', 'lookUp'],
  ['floorHole', 'posterEyes', 'fingers', 'manyPosters', 'threeSigns', 'child'],
];
const FIRSTS = [
  [
    ['fingers', 'cameras', 'redLights', 'handprints'],
    ['moreLights', 'sidewaysDoor', 'chair', 'teddy'],
  ],
  [
    ['floorHole', 'posterEyes', 'wallPattern', 'threeSigns'],
    ['caution', 'doorAjar', 'balloon', 'clock'],
  ],
  [
    ['eyes', 'lookUp', 'floorPattern', 'bloodDrip'],
    ['posterMissing', 'tinyDoor', 'footprints', 'hangingCamera'],
  ],
  [
    ['facingWall', 'manyPosters', 'ceilingHole', 'openDoor'],
    ['penny', 'darkStretch', 'giantPoster', 'suitcase'],
  ],
];

// The tiles are repainted a shade redder every night (world bible, "Overnight changes").
// Plain only when day 1 is set beside day 5.
const TILE_FROM = [0xf5, 0xdf, 0xda];
const TILE_TO = [0xf2, 0xc2, 0xbc];
export function tileForDay(day) {
  const k = Math.min(1, Math.max(0, (day - 1) / 10));
  return `#${TILE_FROM.map((c, i) => Math.round(c + (TILE_TO[i] - c) * k).toString(16).padStart(2, '0')).join('')}`;
}

export const DAYS = [
  {
    day: 1,
    card: 'DAY 1', // shown as the day begins
    walk: {
      // Right answers in a row to reach the way out. The EXIT sign shows this count, one
      // per right answer, so this is also the number on the last sign.
      target: 8,
      tile: tileForDay(1), // '#f5dfda', already faintly pink: the trial has been running for a while
      // The loops straight after loop zero, in order, before the draw becomes random. An
      // entry that is a list means one of those, picked at random.
      first: DAY1_FIRST,
      // Which anomalies can be drawn. The subtle ones (hair, loose handles, drooping
      // cameras) come later.
      pool: [...BIG_PLAIN, ...WALKER_ONES],
      anomalyChance: 0.6,
      // Standing still fills the meter in this many seconds; walking empties it in this many.
      hesitation: { fillSeconds: 5, drainSeconds: 7, stareSpike: 0.6 },
      // The walker: passes on every loop, eyes down. He never stops by himself: only the
      // manStops anomaly stops him.
      walker: { speed: 1.25, stareSeconds: 0.9 },
      // The hallway's offer. Only after this many wrong answers or hesitations, then more
      // likely with each one.
      falseExit: { afterResets: 2, afterHesitations: 3, base: 0.2, perReset: 0.12, perHesitation: 0.06, most: 0.6 },
    },
    // What the exit screen says about the trial that is running.
    trial: { line: SCREEN_TEXT.exitTrial, canReject: false },
  },
];

// Any later day: the player can sleep and go on as long as they like. Same shape as
// DAYS[0], so everything that reads a day keeps working.
function laterDay(n) {
  const one = DAYS[0];
  return {
    ...one,
    day: n,
    card: `DAY ${n}`, // the same card, with the day's number
    walk: {
      ...one.walk,
      tile: tileForDay(n),
      first: FIRSTS[(n - 2) % FIRSTS.length],
      pool: [...BIG_PLAIN, ...WALKER_ONES, ...(n >= 3 ? SMALL_OLD : [])],
      anomalyChance: Math.min(0.65, 0.6 + 0.01 * (n - 1)),
    },
  };
}

// The card for taking the hallway's own way out.
export const CARDS = {
  walker: {
    title: 'WALKER', // the world bible's word for them
    lines: [
      "You've walked enough. Rest.", // the brief
      'You keep your eyes down. You pass through every loop.', // NEW, from the world bible's description of walkers
    ],
  },
};

// Any day from 1 up. The same object for the same day, every time it is asked for.
const laterDays = new Map();
export function dayData(day) {
  const n = Math.floor(Number(day));
  if (!Number.isFinite(n) || n <= 1) return DAYS[0];
  if (!laterDays.has(n)) laterDays.set(n, laterDay(n));
  return laterDays.get(n);
}
