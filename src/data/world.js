import { SCREEN_TEXT } from './canon.js';

// The city: what can be found in it, and every word that is printed on it.
//
// Where each line comes from is written beside it:
//   Draft 3 / brief / bible   the story documents, word for word
//   NEW                       written for the game from a fact in those documents: to review
//
// Nothing here has to be found. Looking around is the point, not a list to finish.

// --- Places ------------------------------------------------------------------------------------------
// Names for the map and for the line that appears when you first walk into one. x and z are
// where the name sits on the map; `area` is the ground that counts as being there.
export const PLACES = [
  { id: 'home', name: 'Home', due: true, x: 0, z: 1.2, area: { minX: -3.5, maxX: 3.5, minZ: -8, maxZ: 2 }, quiet: true },
  { id: 'square', name: 'The square', x: 0, z: -41, area: { minX: -11, maxX: 11, minZ: -52, maxZ: -30 } }, // Draft 3
  { id: 'walk', name: 'Daily Walk', due: true, x: 0, z: -80, area: { minX: -12, maxX: 12, minZ: -82, maxZ: -76 } }, // brief
  { id: 'wellness', name: 'Civic Wellness Centre', x: -9, z: -61, area: { minX: -3.5, maxX: 0, minZ: -70, maxZ: -52 } }, // Draft 3
  { id: 'school', name: 'Eastgate Elementary', due: true, x: 54, z: -26, area: { minX: 41, maxX: 62, minZ: -39.5, maxZ: -13 } }, // Draft 3
  { id: 'station', name: 'Old station', x: -54, z: -26, area: { minX: -80, maxX: -44, minZ: -39.5, maxZ: -13 } }, // bible (the closed stations)
  { id: 'processing', name: 'Civic Safety Processing', map: 'Work: Civic Safety Processing', due: true, x: -54, z: -78, area: { minX: -76, maxX: -42, minZ: -95, maxZ: -60 } }, // bible
  { id: 'wall', name: 'The wall', x: 62, z: -73, area: { minX: 55, maxX: 68, minZ: -86, maxZ: -60 } }, // bible
];

// --- Things to notice -----------------------------------------------------------------------------------
// label    the prompt when you look at it
// kind     how it looks close up (src/ui/reader.js): sign, plaque, poster, screen, paper, old, wall, look
// title, lines, small   what is printed on it, or for 'look' what you see
// name, text            how it is written down in your list afterwards
// when     'after' = only there once you have done the walk
export const THINGS = [
  {
    id: 'lamppost',
    label: 'Read the sign',
    kind: 'sign',
    lines: ['INSTALLED FOR YOUR SAFETY.', 'SLEEP SOUNDLY.'], // Draft 3
    name: 'The lampposts',
    text: 'A camera on every lamppost. The one by your door has newer screws.', // Draft 3, then NEW
  },
  {
    id: 'plaque',
    label: 'Read the plaque',
    kind: 'plaque',
    lines: ['FORTY DAYS LOST.', 'ONE RULE FOUND.', '', 'PROVED THROUGH SCIENTIFIC STUDY.'], // the chant (Draft 3) and the plaque (brief)
    name: 'The bronze man',
    text: 'Polished bright at the hands. The plaque has no name on it.', // NEW
  },
  {
    id: 'news',
    label: 'Watch the news screen',
    kind: 'screen',
    title: 'CIVIC NEWS', // NEW
    lines: ['SAFETY INCIDENTS THIS WEEK: 4', 'RESOLVED: 4'], // NEW (bible: news screens report "safety incidents", always resolved)
    name: 'The news',
    text: 'Four incidents. Four resolved. Nothing else on the screen.', // NEW
  },
  {
    id: 'vigilance',
    label: 'Read the flyer',
    kind: 'paper',
    title: 'HOME VIGILANCE', // bible
    lines: ["Can't attend? We'll bring the walk to you."], // brief
    name: 'Home Vigilance',
    text: 'A flyer on the back of the kiosk. Someone has drawn a small door on it in pencil.', // NEW (bible: it is for people who can't travel)
  },
  {
    id: 'okafor',
    label: 'Look in the window',
    kind: 'look',
    title: 'THE OKAFOR HOUSE', // Draft 3
    lines: ['The curtains are gone.', 'A glass of water stands on the step outside.'], // Draft 3, then NEW
    name: 'The Okafor house',
    text: 'No curtains. A glass of water on the step.', // NEW
  },
  {
    id: 'wellness',
    label: 'Look at the building',
    kind: 'look',
    title: SCREEN_TEXT.wellness, // Draft 3
    lines: ['A long grey building with no windows.', 'One park bench is still bolted to the pavement outside.'], // Draft 3, then NEW
    name: 'The Wellness Centre',
    text: 'A long grey building with no windows. One bench left outside it.', // Draft 3, then NEW
  },
  {
    id: 'fence',
    label: 'Look at the old fence',
    kind: 'poster',
    title: 'COMING SOON', // bible
    lines: ['CIVIC WELLNESS CENTRE.', 'FOR YOUR PEACE OF MIND.'], // bible
    name: 'The painted fence',
    text: 'Smiling families, stacked in panels behind the building. One panel is face down.', // NEW (bible: the fence hid the building and came down days ago)
  },
  {
    id: 'trust',
    label: 'Read the poster',
    kind: 'poster',
    lines: [SCREEN_TEXT.neverTrust.toUpperCase()], // Draft 3
    name: 'The class poster',
    text: 'Laminated. Smaller handwriting underneath has been scrubbed off.', // NEW
  },
  {
    id: 'entrance',
    label: 'Read the plaque',
    kind: 'plaque',
    title: 'DAILY WALK', // brief
    lines: ['BUILT FOR YOUR SAFETY', 'YEAR 96'], // NEW (brief: "entrance plaque with a recent construction date")
    small: ['Behind a crack in the wall, older tiles. A different colour.'], // NEW (brief: "over a much older tiled wall showing through a crack")
    name: 'The entrance',
    text: 'A crack by the door. Older tiles underneath.', // NEW
  },
  {
    id: 'observers',
    label: 'Read the poster',
    kind: 'poster',
    lines: ['CIVIC OBSERVERS WALK AMONG YOU.', 'THANK THEM FOR YOUR SAFETY.'], // bible
    name: 'Civic Observers',
    text: 'Three smiling people on the poster. One of them is looking at you.', // NEW
  },
  {
    id: 'station',
    label: 'Read the painted-over sign',
    kind: 'sign',
    lines: ['MIND YOUR SURROUNDINGS.', 'LOOK UP.'], // bible
    name: 'The old station',
    text: 'Painted over in grey. The words show through when the light is low.', // NEW (brief: "painted over ... showing through")
  },
  {
    id: 'missing',
    label: 'Read the notice',
    kind: 'old',
    title: 'MISSING', // brief: "faded missing-person notice"
    lines: ['Man in a grey coat and a red scarf.', 'He left for work and did not come home.'], // brief, then NEW
    small: ['The date has been torn off.'], // NEW
    name: 'A missing man',
    text: 'A grey coat and a red scarf.', // brief
  },
  {
    id: 'lookup',
    label: 'Read the wall',
    kind: 'wall',
    lines: ['LOOK UP'], // bible
    name: '“LOOK UP”',
    text: 'Painted right underneath a camera.', // NEW (bible: some of it is bait)
  },
  {
    id: 'crazy',
    label: 'Read the wall',
    kind: 'wall',
    lines: ["YOU'RE NOT CRAZY"], // bible
    name: '“YOU\'RE NOT CRAZY”',
    text: 'Across from the school. Nobody has painted over it yet.', // NEW
  },
  {
    id: 'processing',
    label: 'Look at the building',
    kind: 'look',
    title: 'CIVIC SAFETY PROCESSING', // bible
    lines: ['No windows. It hums.', 'Above the door, the stone still shows the outline of other letters.'], // NEW (bible: the library used to be here)
    name: 'Civic Safety Processing',
    text: 'It hums. Old letters show on the stone above the door.', // NEW (bible: the library used to be here)
  },
  {
    id: 'wall',
    label: 'Look at the wall',
    kind: 'look',
    title: 'THE WALL', // bible
    lines: ['It goes as far as you can see in both directions.', "It isn't finished yet."], // NEW (bible: "going up at the city's edge")
    name: 'The wall',
    text: "Going up at the city's edge. There is a gap at the far end.", // bible, then NEW
  },
  {
    id: 'practice',
    label: 'Look at the practice hallway',
    kind: 'look',
    title: 'PRACTICE HALLWAY', // bible
    lines: ['Brightly painted, and just the right size for a six-year-old.', 'There is a gold sticker at the end.'], // NEW (bible: painted practice hallway, sticker rewards, age 3 to 6)
    name: 'The practice hallway',
    text: 'Child-sized. The sticker at the end is gold.', // NEW (bible: lessons from age 3)
  },
  {
    id: 'crosswalk',
    when: 'after',
    label: 'Look at the crosswalk',
    kind: 'look',
    title: 'THE CROSSWALK', // NEW
    lines: ['A soft, rusty red.', 'It smells faintly of paint.'], // Draft 3
    name: 'The crosswalks',
    text: 'A soft, rusty red.', // Draft 3
  },
];

export const THING = Object.fromEntries(THINGS.map((t) => [t.id, t]));

// --- Other words on walls ----------------------------------------------------------------------------------
export const WORLD_SIGNS = {
  school: 'EASTGATE ELEMENTARY', // Draft 3
  practiceRules: ['SAME? KEEP WALKING!', 'DIFFERENT? TURN BACK!'], // NEW (the rule, for small children)
  practiceExit: 'EXIT', // Draft 3's sign
  processing: 'CIVIC SAFETY PROCESSING', // bible
  library: 'PUBLIC LIBRARY', // NEW: where the old letters were taken off the stone (bible: the library used to be here)
  stationClosed: 'CLOSED', // NEW
};

// --- What the city does back ----------------------------------------------------------------------------------
// People on the street who are not in the mood to talk. Shown as plain captions.
export const STREET_LINES = {
  // Someone who has just walked away from you and is asked again.
  walkedOff: ['They keep walking.', 'They are on the phone. The phone is not on.', 'They cross to the other side.'], // NEW
  // Looking up where the wall tells you to.
  lookedUp: 'There is a camera up there. It was already looking at you.', // NEW
};

// Being reported. `level` 1 is the first time, 2 is when they come for you.
export const REPORTED = {
  band: ['HARMFUL INFLUENCE REPORTED', 'PLEASE REMAIN WHERE YOU ARE'], // the first from the kiosk's button (bible: "harmful influences"), the second NEW
  hint: 'Two people in grey coats are walking toward you. They are not in a hurry.', // NEW
  lost: 'They have stopped following you.', // NEW
  kiosk: 'CITIZEN {number}: A CONCERN HAS BEEN LOGGED ABOUT YOU. THANK YOU FOR YOUR UNDERSTANDING.', // NEW (the kiosk's own phrase, turned round)
  bill: 'HOUSEHOLD UNDER REVIEW.', // brief (the reporting ending's screen)
};
// --- Helper lines, in the game's own voice (not in-world) -----------------------------------------------------
export const CITY_HINTS = {
  doorOpen: 'Go in',
  tryDoor: 'Open the door',
  scanFirst: 'Scan your wristband first: the post beside the door.',
  extraWalk: 'EXTRA WALK. THANK YOU.', // NEW, in-world: the band, when you walk again on the same day
  kiosk: 'Ask the kiosk',
  scanLabel: 'Scan your wristband',
  goInside: 'Go inside',
  talkTo: 'Talk to the {who}', // NEW: {who} is from ROLES in src/data/routines.js
  stand: 'Stand up',
  noticed: 'Noticed {found} of {total}',
  allNoticed: 'You noticed everything there is to see.',
  nothingNoticed: 'Nothing yet. Look closely at things.',
  mapOnlyOutside: 'The map only shows the streets.',
};

// The heading on the map you carry.
export const MAP_TITLE = 'CIVIC MAP'; // NEW

// If the day ends without a walk, this is the note on the bill instead.
export const MISSED_WALK_NOTE = 'they asked where you were'; // NEW
