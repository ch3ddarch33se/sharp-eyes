// The west end of the city: the old closed station, Civic Safety Processing, and the yard
// behind the Wellness Centre. Every word a player can read or hear there.
//
// Every line here is NEW (written for the game from a fact in the bible): the author should
// review it. Facts used: the stations were closed and renovated with mismatched tiles so they
// would stop looking like the hallway; Civic Safety Processing stands where the library was and
// hums; the park is gone and the painted fence came down days ago.
// Voice: short, dry, plain, a little wrong. Nothing explains anything.

// The spot prompts (short verbs).
export const WEST_LABELS = {
  knock: 'Knock on the shutter', // NEW
  ticket: 'Try the ticket window', // NEW
  turnstile: 'Push the turnstile', // NEW
  slotLook: 'Look in the slot', // NEW
  slotPost: 'Post something', // NEW
  bins: 'Open a bin', // NEW
  swing: 'Push the swing', // NEW
  tarp: 'Lift the tarpaulin', // NEW
  underLook: 'Look under the shutter', // NEW
  underGo: 'Go under the shutter', // NEW
  tally: 'Look at the marks', // NEW
  clockIn: 'Clock in', // NEW
  clockInLate: 'Clock in late', // NEW
  staffDoor: 'Try the staff door', // NEW
  workWindow: 'Look through the window', // NEW
  clockMachine: 'Look at the time clock', // NEW
};

// --- The old station ---------------------------------------------------------------------------

// Knocking on the steel shutter at the end of the corridor. Most of the time, nothing.
export const SHUTTER_KNOCK = [
  'The shutter is colder than the air.', // NEW
  'The knock goes a long way back.', // NEW
  'Nothing. The light under the door does not change.', // NEW
  'You knock. The corridor is exactly as long as it was.', // NEW
  'It sounds hollow. It should not sound hollow.', // NEW
];
// Sometimes, a few seconds later, two knocks come back.
export const SHUTTER_ANSWER = [
  'Two knocks, from the other side.', // NEW
  'Two knocks. Polite ones.', // NEW
  'Two knocks come back. Then footsteps, walking away. Then walking away again.', // NEW
  'Two knocks. The light under the shutter goes out, and comes back.', // NEW
];

// The ticket windows. The middle one still has a light on behind the blind.
export const TICKET_WINDOW = [
  'The blind is down. A light is on behind it.', // NEW
  'You tap on the glass. Somebody behind the blind stops moving.', // NEW
  'A sign on the glass says CLOSED. It is newer than the glass.', // NEW
  'There is a pen on a chain. The chain is new.', // NEW
  'A small voice behind the blind says, "Next." Nobody comes.', // NEW
];

// The one turnstile that still turns.
export const TURNSTILE = [
  'It turns with a clunk. Nobody was counting.', // NEW
  'Clunk. Somewhere a number goes up by one.', // NEW
  'It still turns. The others have been taken apart.', // NEW
];

// Under the shutter: shown on the day the light under it is off.
export const SHUTTER_DARK = 'There is no light under the shutter today.'; // NEW

// The clock over the arch stopped at twenty to eight.
export const CLOCK_TIME = { h: 7, m: 40 }; // NEW (the time the morning walks begin, more or less)

// Low down at the shutter, for somebody crawling: it stands open by a forearm's width.
export const SHUTTER_LOW = {
  kind: 'look',
  title: 'UNDER THE SHUTTER', // NEW
  lines: [
    'It stops a forearm short of the floor.', // NEW
    'Cold air comes out along the tiles. The light is a long way back.', // NEW
    'Somewhere in there, somebody is walking. When you stop, they stop.', // NEW
  ],
};
// The first time you crawl down the corridor, each day.
export const CORRIDOR_COLD = 'The air along the floor is much colder than the air above it.'; // NEW

// Scratched low on the corridor tiles, by the shutter: marks in fours, ten groups of them.
export const TALLY = {
  kind: 'look',
  title: 'MARKS', // NEW
  lines: ['Scratches in the tiles, in groups of four. Ten groups.', 'Whoever made them gave up on the fifth line every time.'], // NEW
};

// --- Civic Safety Processing -----------------------------------------------------------------------

// The old library's book-return slot, still in the new wall. Looked into, then posted into.
export const SLOT_LOOK = [
  'Dark, and warm air coming out. It smells of new carpet.', // NEW
  'A green light blinks somewhere far inside, very patiently.', // NEW
  'The slot still says RETURNS. Nothing has been returned for years.', // NEW
  'It hums louder with your face near it.', // NEW
];
export const SLOT_POST = [
  'You post a receipt from your pocket. Something inside reads it.', // NEW
  'You post a blank page. A small light thanks you.', // NEW
  'You post nothing. It takes that too.', // NEW
];

// The rows of identical bins along the forecourt.
export const BINS = [
  'Empty, and very clean.', // NEW
  'Empty. Someone has washed the inside.', // NEW
  'Empty. The lid has a number on it. So does the next one.', // NEW
];

// --- The yard behind the Wellness Centre -----------------------------------------------------------

// The swing that moves a little on its own.
export const SWING = [
  'It swings a little, and comes back to where it was.', // NEW
  'The chains are new. The seat is very old.', // NEW
  'You push it. It was already moving.', // NEW
];

// The pile under the tarpaulin.
export const TARP = [
  'Park benches, the old kind, sawn into lengths.', // NEW
  'A sign for the duck pond, face down. There is no pond.', // NEW
  'Slides and climbing frames, painted grey, stacked neatly.', // NEW
  'More tarpaulin. Folded.', // NEW
];

// --- The evening job: LOST PROPERTY, at the long processing building --------------------------------

// Over the staff door.
export const STAFF_SIGN = ['LOST PROPERTY', 'EVENING SHIFT', 'STAFF ONLY']; // NEW

// The staff door when it is not open for the shift. Which list depends on the time.
export const STAFF_DOOR = {
  early: [
    'Locked. A card in the window says the shift starts at half past three.', // NEW
    'Locked. Inside, somebody is wiping the tables down already.', // NEW
  ],
  closed: [
    'Locked. The shift has started without you. Nobody looks up.', // NEW
    'Locked. Through the glass, a hand stamps a card, then another.', // NEW
  ],
  weekend: [
    'Locked. The tables are covered with sheets for the weekend.', // NEW
    'Locked. The piles are still there under the sheets.', // NEW
  ],
};

// Through the lit window: long tables, things sorted into piles.
export const WORK_WINDOW = {
  kind: 'look',
  title: 'LOST PROPERTY', // NEW
  lines: [
    'Long tables under bright lights.', // NEW
    'Gloves in one pile. Glasses in another, folded.', // NEW
    'Small shoes, in pairs, sorted by size.', // NEW
    'Nobody has written where any of it was found.', // NEW
  ],
};

// The time clock beside the staff door.
export const TIME_CLOCK = {
  kind: 'look',
  title: 'TIME CLOCK', // NEW
  lines: ['A rack of cards, one for each worker.', 'Yours is there. The line for tomorrow is already filled in.'], // NEW
};
