import { SCREEN_TEXT } from './canon.js';
import { HOURS, weekdayName } from '../game/week.js';

// The days. Each day's walk, harder and stranger than the last, and the exit screen. Everything here is numbers, colours and
// the words that go on screens, so it can be checked against the world bible in one place.
//
// Lines marked NEW were written for the game (they are not in Draft 3, the brief or the
// world bible) and are the ones to review.

// The player is an unnamed citizen. The band and the screens need something to call them.
export const CITIZEN = {
  number: '2291', // NEW: a citizen number, used where Draft 3 would print a name
};

// The clock on the band. Each loop of the hallway takes about a minute outside, however
// long it felt. (The walk begins at whatever time it is when the door seals.)
export const CLOCK = {
  startMinutes: HOURS.wake + 10, // only where no time is given
  bellMinutes: HOURS.walkBell, // 09:00: a walk that ends after this is late
  minutesPerLoop: 1,
};

// How a walk becomes a percentile, and a percentile becomes the line on the tax bill.
// The bill's scale is fixed by Draft 3: Theo's 71st percentile is +18%.
export const SCORING = {
  best: 99,
  perReset: 8,
  perHesitation: 4,
  perLateMinute: 2,
  mostLate: 20, // however late it was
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
  hesitations: `${SCREEN_TEXT.hesitation} — {count} OF {most}`, // the same, and how many are allowed (NEW)
  late: 'LATE', // NEW
  inTheWay: 'LET HIM PASS', // NEW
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

// What the hallway can draw (ids from src/data/anomalies.js), by how hard you have to look.
// Seen from the far end, at once.
const PLAIN = [
  'bloodPool',
  'threeSigns',
  'openDoor',
  'blueDoor',
  'chair',
  'balloon',
  'suitcase',
  'plant',
  'lookUp',
  'giantPoster',
  'hangingCamera',
  'darkStretch',
  'child',
  'moreLights',
  'redLights',
  'floorPattern',
  'wallPattern',
  'bloodDrip',
  'eyes',
  'floorHole',
  'facingWall',
  'sidewaysDoor',
  'caution',
  'manTall',
  'manYellow',
  'manRuns',
  'manStops',
  'manBackwards',
];
// Seen on the way past, by somebody who is looking.
const CLOSE = [
  'penny',
  'tinyDoor',
  'teddy',
  'clock',
  'footprints',
  'ceilingHole',
  'frameTilt4',
  'frameTilt5',
  'doorAjar',
  'fingers',
  'posterMissing',
  'posterEyes',
  'cameras',
  'handprints',
  'manyPosters',
  'manStares',
  'manBag',
  'crawler',
  'posterEmpty4',
  'lightOut4',
];
// Found only by comparing it with EXIT 0. Still whole things, never a shade of a colour.
const FINE = [
  'hairFar',
  'handle4',
  'handle6',
  'cameraDroop4',
  'handleGone3',
  'handleGone5',
  'handleOther4',
  'handleOther6',
  'posterFlip3',
  'posterFlip5',
  'frameLow3',
  'frameLow5',
  'cameraWall3',
  'cameraWall4',
  'cameraGone4',
  'manLeft',
  'manShoes',
  'manBand',
  'stepsBehind',
];
export const LOOKS = { plain: PLAIN, close: CLOSE, fine: FINE };
export const lookOf = (id) => Object.keys(LOOKS).find((k) => LOOKS[k].includes(id)) || 'plain';

// How likely each kind is, by the number on the EXIT sign: it gets harder on the way to 8.
const MIX = [
  { upTo: 2, plain: 0.25, close: 0.55, fine: 0.2 },
  { upTo: 5, plain: 0.12, close: 0.4, fine: 0.48 },
  { upTo: Infinity, plain: 0.06, close: 0.24, fine: 0.7 },
];
// The share of one anomaly: its kind's, divided among the kind.
export function weightOf(id, exit, mix = MIX) {
  const row = mix.find((m) => exit <= m.upTo) || mix[mix.length - 1];
  const look = lookOf(id);
  return row[look] / LOOKS[look].length;
}

// The laps straight after EXIT 0, by day: one of the first list, then one of the second.
// Nothing here that can kill, and no walker ones, which walk.js handles on its own.
const DAY1_FIRST = [
  ['posterMissing', 'handprints', 'footprints', 'doorAjar', 'ceilingHole'],
  ['frameTilt4', 'posterEyes', 'teddy', 'clock', 'posterEmpty4'],
];
const FIRSTS = [
  [
    ['cameras', 'tinyDoor', 'frameTilt5', 'penny'],
    ['posterFlip3', 'handleGone3', 'lightOut4', 'cameraWall3'],
  ],
  [
    ['posterEyes', 'teddy', 'manyPosters', 'clock'],
    ['frameLow5', 'handleOther4', 'cameraGone4', 'handle4'],
  ],
  [
    ['handprints', 'doorAjar', 'posterEmpty4', 'ceilingHole'],
    ['handleGone5', 'posterFlip5', 'cameraDroop4', 'frameLow3'],
  ],
  [
    ['footprints', 'posterMissing', 'frameTilt4', 'penny'],
    ['handleOther6', 'hairFar', 'cameraWall4', 'handle6'],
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
    card: weekdayName(1), // MONDAY: shown as the day begins
    walk: {
      // Right answers in a row to reach the way out. The EXIT sign shows this count, one
      // per right answer, so this is also the number on the last sign.
      target: 8,
      tile: tileForDay(1), // '#f5dfda', already faintly pink: the trial has been running for a while
      // The loops straight after loop zero, in order, before the draw becomes random. An
      // entry that is a list means one of those, picked at random.
      first: DAY1_FIRST,
      // Which anomalies can be drawn, and how likely each is by the number on the sign.
      pool: [...PLAIN, ...CLOSE, ...FINE],
      mix: MIX,
      anomalyChance: 0.6,
      // Standing still, or getting nowhere, fills the meter in this many seconds; walking
      // empties it in this many. `most` notes in one walk and it is over.
      hesitation: { fillSeconds: 2.5, drainSeconds: 5, restSeconds: 1.2, stareSpike: 0.6, most: 8 },
      // Getting somewhere: at least `least` metres in `span` seconds, and a lap in `lapSeconds`.
      pace: { span: 1.6, least: 1.2, lapSeconds: 28 },
      // The walker: passes on every loop, eyes down. He never stops by himself: only the
      // manStops anomaly stops him.
      // He does not stop for anybody either: `patience` is how long he pushes before he walks
      // over whoever is in front of him.
      walker: { speed: 1.25, stareSeconds: 0.9, patience: 1 },
      // The hallway's offer. Only after this many wrong answers or hesitations, then a little
      // more likely with each one, and never more than `times` in one walk.
      falseExit: { afterResets: 3, afterHesitations: 5, base: 0.08, perReset: 0.03, perHesitation: 0.02, most: 0.2, times: 2 },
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
    card: weekdayName(n),
    walk: {
      ...one.walk,
      tile: tileForDay(n),
      first: FIRSTS[(n - 2) % FIRSTS.length],
      anomalyChance: Math.min(0.65, 0.6 + 0.01 * (n - 1)),
    },
  };
}

// Across the screen when you take the hallway's own way out. The card after it is in endings.js.
export const WALKER_REST = "You've walked enough. Rest."; // the brief

// Any day from 1 up. The same object for the same day, every time it is asked for.
const laterDays = new Map();
export function dayData(day) {
  const n = Math.floor(Number(day));
  if (!Number.isFinite(n) || n <= 1) return DAYS[0];
  if (!laterDays.has(n)) laterDays.set(n, laterDay(n));
  return laterDays.get(n);
}
