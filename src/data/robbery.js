// Taking things out of other people's cars, and what comes of it. Everything here is NEW,
// written for the game: to review. The rules are in src/game/robbery.js; the ending is 'driver'
// in src/data/endings.js.

export const ROB_LABELS = {
  open: 'Break in', // NEW
  busy: 'Breaking in', // NEW (with a row of little boxes that fill up)
  empty: 'Look inside', // NEW (a car you have already been in)
  snatch: 'Snatch the bag', // NEW (the driver's window is down)
};

// Beside a car that has just turned out to be locked.
export const ROB_HOW = 'Locked. Press {use} again to break in, and stay beside the car until it opens.'; // NEW
export const ROB_START = ['You work the ruler down inside the glass.', 'A bent wire, a bit of patience.', 'You lean on the window as if you were waiting for somebody.']; // NEW
export const ROB_LEFT = ['You let go and walk on.', 'Not now.']; // NEW

// What was in it. {n} credits; {item} the name of a thing, in small letters.
export const ROB_MONEY = [
  'An envelope in the glove box. {n} credits.', // NEW
  '{n} credits in the ashtray, in coins, sorted by size.', // NEW
  '{n} credits under the mat. A note says FOR LATER.', // NEW
];
export const ROB_ITEM = ['On the back seat: {item}.', 'In the door pocket: {item}.', 'Under the seat: {item}.']; // NEW
export const ROB_NOTHING = [
  'Forty parking tickets, all for this space. All paid.', // NEW
  'The glove box is full of gloves. All left hands.', // NEW
  'The radio is on, very quietly. Somebody is reading out number plates.', // NEW
  'A photograph of this car, taken from where you are standing.', // NEW
];
export const ROB_EMPTY = ['You have been in this one. It knows.', 'Nothing left but the smell of the seats.']; // NEW
export const ROB_SNATCH = 'You reach in and take the bag off the seat. {n} credits.'; // NEW

// Whoever sees you, by what they are.
export const ROB_SEEN = {
  child: ['That is not your car!', 'I am telling. I am telling everybody.'], // NEW
  elder: ['I know whose car that is. I know whose child you are, too.', 'Put it back. They count everything.'], // NEW
  official: ['Step away from the vehicle, please.'], // NEW
  adult: ['Hey! That is not yours!', 'I saw that. The lamppost saw that.', 'I have to report this. I am sorry. I have to.'], // NEW
  driver: ['You will want to give that back. Really. You will.', 'Oh, no. No, no. Now they will need another driver.'], // NEW
};
export const ROB_FINE = 'Your wristband takes {n} credits before anybody has said a word.'; // NEW
export const ROB_FINE_NONE = 'Your wristband looks for credits to take. It finds none. It makes a note.'; // NEW
export const ROB_BAND = 'PROPERTY OFFENCE REPORTED'; // NEW (the wristband)
