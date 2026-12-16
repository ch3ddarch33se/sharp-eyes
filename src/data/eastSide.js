// The east end of the city: Eastgate Elementary, its yard and practice hallway, and the wall.
// Every word a player can read or hear there. Where each line comes from is written beside it:
//   Draft 3 / brief / bible   the story documents, word for word
//   NEW                       written for the game from a fact in those documents: to review

// The prompts when you look at something you can use (the game's own voice, not in-world).
export const EAST_LABELS = {
  door: 'Try the door', // NEW
  ball: 'Kick the ball', // NEW
  same: 'Press SAME', // NEW
  different: 'Press DIFFERENT', // NEW
  coat: 'Look at the coat', // NEW
  drawings: 'Look at the drawings', // NEW
  hopscotch: 'Play hopscotch', // NEW
  gap: 'Look through the gap', // NEW
  goIn: 'Go in to school', // NEW
  goInLate: 'Go in late', // NEW
  timetable: 'Read the timetable', // NEW
  bikes: 'Look at the bicycles', // NEW
  underLook: 'Look under the tarpaulin', // NEW
  underGo: 'Crawl under', // NEW
};

// The school's front door when it is not open: which list depends on the time. One line each
// time you try it, in turn. (When it is open, the game takes you in: io.duty('school').)
export const SCHOOL_DOOR = {
  early: [
    'Locked. The doors open at half past seven.', // NEW
    'Locked. A caretaker inside is polishing the same square of floor.', // NEW
  ],
  closed: [
    'Locked. Lessons have already started.', // NEW
    'Locked. Inside, a whole class says something together, then stops.', // NEW
    'Locked. A small face looks at you through the glass, then looks at the floor.', // NEW
    'Locked. There is a gold star stuck to the glass at child height.', // NEW (bible: sticker rewards)
  ],
  after: [
    'Locked. Everybody has gone home. The chairs are up on the desks.', // NEW
    'Locked. Somebody has written tomorrow\'s date on the board already.', // NEW
  ],
  weekend: [
    'Locked. No lessons today. The corridor lights are on anyway.', // NEW
    'Locked. A notice on the glass says SEE YOU MONDAY, in very neat letters.', // NEW
  ],
};

// The timetable in a frame by the door. The times themselves come from src/game/week.js.
export const TIMETABLE = {
  title: 'TIMETABLE', // NEW
  rows: [
    ['DOORS OPEN', 'schoolOpens'], // NEW
    ['BELL', 'schoolBell'], // NEW
    ['DOORS CLOSE', 'schoolCloses'], // NEW
    ['HOME TIME', 'schoolDone'], // NEW
  ],
  foot: 'MONDAY TO FRIDAY. LATENESS IS NOTED.', // NEW
};

// The bicycle rack, in school hours.
export const BIKES = {
  kind: 'look',
  title: 'BICYCLES', // NEW
  lines: ['Nine bicycles, all locked to the rack.', 'Each lock has the same number on it.'], // NEW
};

// The coat left on the last hook.
export const COAT = {
  kind: 'look',
  title: 'A COAT', // NEW
  lines: ['A small coat on the last hook.', 'The name label has been cut out.'], // NEW
};

// The drawing wall. Every child drew the same house; the word under each is the same too.
export const DRAWINGS = {
  kind: 'look',
  title: 'MY HOUSE', // NEW
  lines: ['The same smiling house, again and again.', 'In one of them, a window is coloured in black. Hard. The crayon went through the paper.'], // NEW
};
export const DRAWING_CAPTION = 'MY HOUSE'; // NEW: written under every drawing

// Hopscotch painted as two rows that are nearly the same.
export const HOPSCOTCH = [
  'You hop to the end and back. Nobody claps.', // NEW
  'Two rows of squares. One square in the second row is a little bigger. You hop over it.', // NEW
  'You land on every square. It feels like being tested.', // NEW
];

// The practice hallway. A cheerful recorded voice speaks from the posts by the buttons.
export const PRACTICE = {
  voice: 'Recorded voice', // NEW: the speaker's name under the line
  buttons: { same: 'SAME', different: 'DIFFERENT' }, // NEW
  right: [
    'Good noticing! Have a gold star.', // NEW (bible: sticker rewards)
    'That is right. Eyes open, feet moving.', // NEW
    'Well done. Your family will be so proud.', // NEW (bible: scores count toward family taxes)
    'Sharp eyes! Another star.', // NEW (Draft 3: the chant)
  ],
  wrong: [
    'Oh dear. That is all right. We will practise until it is.', // NEW
    'Not quite. Your teacher has been told, so she can help.', // NEW
    'Back to no stars. Nobody minds. Nobody is counting.', // NEW
    'Never mind. The hallway is very patient.', // NEW
  ],
  five: 'Five gold stars! You are ready for the real one.', // NEW (bible: the first real walk, a gold sticker at the end)
  eyesRight: 'Well done. They were only pictures.', // NEW
  eyesWrong: 'Look again. Properly, this time.', // NEW
  // The game's own voice: how to play another round.
  again: 'Walk back to the start, and look again.', // NEW
};

// Through the tear in the tarpaulin over the gap in the wall: one view a day.
// Quiet, ordinary, and never an answer.
export const GAP = {
  kind: 'look',
  title: 'THROUGH THE GAP', // NEW
  views: [
    ['Scaffolding, then more scaffolding.', 'Past it, grass. Ordinary grass.'], // NEW
    ['A road that goes on.', 'Nobody is on it.'], // NEW
    ['Trees, far off.', 'Nobody has trimmed them.'], // NEW
    ['A sign lying face down in the grass.', 'You cannot see what it says.'], // NEW
    ['A bird lands on the scaffolding and looks at you.', 'Then it flies out, and does not come back.'], // NEW
  ],
};

// On the low barrier in front of the building site.
export const BARRIER_SIGN = ['FOR YOUR SAFETY', 'KEEP BACK']; // NEW (the city's own phrase, Draft 3's lamppost sign)

// Under the bottom edge of the tarpaulin, for somebody crawling.
export const UNDER = {
  // By day: tied down, the work lamp on, and the gap behind it boarded up.
  day: {
    kind: 'look',
    title: 'UNDER THE TARPAULIN', // NEW
    lines: ['The bottom edge is tied down every half metre.', 'Behind it, boards, nailed from the other side.', 'Wind comes through the cracks. It smells of grass.'], // NEW
  },
  // After dark: the lamp is off and one corner has come loose.
  night: {
    kind: 'look',
    title: 'UNDER THE TARPAULIN', // NEW
    lines: ['One corner has come loose. The board behind it is gone.', 'There is a gap underneath, just wide enough.', 'Cold air, and no sound at all from the other side.'], // NEW
  },
};
