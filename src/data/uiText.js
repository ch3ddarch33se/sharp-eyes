// Words the game itself shows that are NOT from Draft 3: rules, hints, prompts and
// credits. Kept apart from canon.js so story text and helper text never get mixed up.

// The three rules, as the build brief gives them, the first two in plainer words (title screen and wristband).
// Over the rules, for somebody who has never heard of the place. NEW
export const PREMISE = 'Every day, everyone in this city walks the same hallway and looks for what has changed. The rest of the day is yours.';
// The card before the title sheet: how this city belongs to the short story. The author's words.
export const STORY_CARD = 'In the story, Daniel, the top walker in his grade, takes his little brother Theo through the morning walk. Theo notices the tiles are red. Daniel notices too, and keeps walking. This is their city.';
export const RULES_HEADING = 'RULES OF THE DAILY WALK'; // NEW

export const RULES = [
  'Memorize EXIT 0. Something different: turn back. Same: keep walking.', // the brief says "loop zero"; the sign says EXIT 0
  'To object, turn back when nothing is different. It looks exactly like failing.', // reworded: the brief says "Turning back on a clean loop is how you report."
  "Your score is your family's taxes.",
];

// The helper line at the top left, in the hallway.
export const OBJECTIVES = {
  loopZero: 'EXIT 0. Look at everything. There is only one way to go.',
  decide: 'Something different from EXIT 0: turn back. Same: keep walking.',
  lastLap: 'EXIT 8. The same rules, one last time.', // NEW: the lap at EXIT 8 is judged like the rest
  exit: 'Stairs. Go up.', // NEW: after the right answer at EXIT 8
};

// Words on signs and screens that Draft 3 does not give. Kept as plain as possible.
export const SIGNS = {
  kiosk: 'CIVIC KIOSK', // the brief's name for it
  entrance: 'DAILY WALK', // the brief's name for the walk
  studentsDoor: 'STUDENTS', // NEW
  adultsDoor: 'ADULTS', // NEW
  scanned: 'SCANNED', // NEW (wristband, at the entrance)
  entryDoor: 'ENTRANCE ONLY', // NEW (the door behind you at EXIT 0, which has no handle)
};

// The box for typing to a character. Each character's own placeholder is in their file.
export const TALK = {
  placeholder: 'Type what you say…',
  leave: 'Leave',
};

// Giving up the walk, from the menu. All NEW.
export const GIVE_UP = {
  label: 'GIVE UP THE WALK',
  ask: 'Give up the walk? It will be taken as your answer.',
  stay: 'KEEP WALKING',
  go: 'GIVE UP',
};

export const MENU = {
  title: 'TITLE SCREEN',
  paused: 'PAUSED',
  lowGraphics: 'Low graphics mode switched on to keep things smooth.',
  noChip: 'This browser draws without the graphics chip, which is slow. Turn on "graphics acceleration" in its settings and restart it.',
  fault: 'Something went wrong and the game had to stop.',
  reload: 'START AGAIN',
};
