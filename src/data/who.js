// Who you are: a child or an adult, chosen on the title screen. The child has school, Mom and
// pocket money; the adult has a shift, the rent and a flat with nobody else in it. The rules are
// in src/game/life.js; only the words are here. Every line is NEW: these are the ones to review.

// --- The title screen (not in-world) ----------------------------------------------------------
export const WHO_HEADING = 'WHO ARE YOU?';
export const WHO = [
  { id: 'child', label: 'CHILD', text: 'School by nine. Mom is in the kitchen. 10 credits of pocket money.' },
  { id: 'adult', label: 'ADULT', text: 'A shift by half past nine. Rent every morning. You live alone. 20 credits.' },
];
// The first words outside, once.
export const FIRST_STEPS = {
  child: 'The Daily Walk is straight ahead, past the square. It is due by 09:00, and so is school. Or go wherever you like: {map} opens the map.',
  adult: 'The Daily Walk is straight ahead, past the square. It is due by 09:00, and work by 09:30. Or go wherever you like: {map} opens the map.',
};

// --- What the band says differently (the rest is CALLED in src/data/duties.js) -------------------
export const CALLED_FOR = {
  child: { dusk: 'MOM: its getting dark. home please' },
  adult: {},
};

// --- The adult's mornings: nobody says these, they are what you notice -----------------------------
// The same keys as MOM_WAKE in src/data/home.js.
export const ALONE_WAKE = {
  first: ['{Day}. The walk by nine, your shift by half past. The flat is very quiet.'],
  weekday: [
    '{Day}. One cup. One plate.',
    'You have put out two cups again. You put one back.',
    'There used to be footsteps upstairs by now.',
  ],
  weekend: ['{Day}. No shift. The walk is still the walk.', 'No work today. The rent does not know that.'],
  late: ['You were late yesterday. There is already a letter about it.', 'They have sent you your own timetable, with one line underlined.'],
  missedWork: ['No pay for yesterday. The jar is lighter than it looks.', 'Your supervisor left a message. It is four seconds long.'],
  missedWalk: ['You did not walk yesterday. Somebody has washed your doorstep.', 'Two sets of footprints on the step outside. They stop at your door.'],
  strike1: ['A letter from the housing office. It hopes you are well.', 'The rent was short. The letter is very polite about it.'],
  strike2: ['There is a box by the door. You did not order a box.', 'A second letter. It thanks you for your time here.'],
  nap: ['You slept. Nobody woke you. There is nobody to.', 'Up again. The light has moved across the whole room.'],
};
export const ALONE_BOX = [
  'A box from the housing office, already folded into shape.',
  'There is a label on it. Your name, typed.',
  'It is exactly the size of what you own.',
];

// --- The adult's bill -----------------------------------------------------------------------------------
export const RENT_LINES = {
  taken: 'RENT: {cost} CREDITS TAKEN. {left} LEFT',
  unpaid: 'NOT PAID IN FULL. {strikes} OF 3',
};
// In your own handwriting (the child's bill has Mom's: FAMILY_NOTES in src/data/days.js).
export const ALONE_NOTES = [
  { when: 'late', text: 'set two alarms' },
  { when: 'high', text: 'how is this right' },
  { when: 'hesitation', text: 'dont stop in there' },
  { when: 'low', text: 'fine' },
  { when: 'otherwise', text: 'keep going' },
];
export const ALONE_MISSED_WALK = 'who told them';
export const ALONE_SHORT = 'ask for more hours';

// --- How people on the street start, if they have not met you -------------------------------------------
// By who you are, then by who they are (ROLES in src/data/routines.js).
export const GREET_ME = {
  child: {
    teacher: ['Are you one of mine? No. One of somebody\'s.', 'Walking, please. Not running.'],
    official: ['Hello. Does somebody know you are out?', 'Hello there. Which door is yours?'],
    parent: ['Hello, love. Where\'s your grown-up?', 'Careful by the road, sweetheart.'],
    elder: ['You\'re small to be out on your own. I was smaller, once.', 'Hello, little one. Mind my feet.'],
    observer: ['Hello! What are you looking at?', 'Hi! You look like somebody who notices things.'],
    adult: ['Oh. Hello. Are you lost?', 'Does your mom know you\'re out here?'],
    worker: ['Mind the tins, kid. It doesn\'t wash out.', 'That side of the cones, please. There you go.'],
    child: ['Are you in the big class?', 'Do you want to see my tooth?'],
    student: ['You\'re, like, four years below me.', 'What? Did the little ones send you?'],
  },
  adult: {
    teacher: ['Hello. Are you here to collect somebody?', 'I\'m afraid I can\'t discuss the children.'],
    official: ['Hello. On your way to work? Or from it?', 'Hello. Everything in order at home?'],
    parent: ['Sorry, are we in your way? They spread out.', 'Long day? Mine started at five.'],
    elder: ['You look tired. Working age, I expect.', 'You lot never stop. And here you are, stopping.'],
    observer: ['Hi! Long day? You can complain to me, I don\'t mind.', 'Hello! How\'s work? How is it really?'],
    adult: ['You\'re at Processing, aren\'t you. I know the look.', 'Hello. Is this about the parking?'],
    worker: ['You from the office? We\'re on schedule.', 'It\'s wet. Tell your friends.'],
    child: ['I\'m not allowed to talk to grown-ups I don\'t know. Hi.', 'Are you somebody\'s parent or just a person?'],
    student: ['I have a free period. I do.', 'Are you a teacher? You stand like a teacher.'],
  },
};
// Seen out when the adult should be at work (the child's are TRUANT in dialogue/common.js).
export const IDLE = {
  teacher: ['Not at work? How nice for you.', 'No shift today? I would have to write that down, if you were eight.'],
  official: ['Hello. No shift today?', 'Hello. Isn\'t it a working day? Funny.'],
  parent: ['Day off? I\'d forgotten they did those.', 'Not working today? Lucky. Is it lucky?'],
  elder: ['Everybody your age is at work. I looked.', 'No work today? I won\'t ask. The lamppost might.'],
  observer: ['Not at work? Ooh. What are you up to instead?', 'Skipping a shift? I won\'t tell. Where are you off to?'],
};
