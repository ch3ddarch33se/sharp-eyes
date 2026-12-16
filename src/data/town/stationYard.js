// The station yard and the sidings behind the old station (src/scenes/town/stationYard.js).
// Every word that can be read or heard there. Lists are used in order, one more each time.

// --- Signs -----------------------------------------------------------------------------------------
export const SIGN_PARKING = ['COMMUTER PARKING', 'PASSENGERS ONLY']; // NEW
export const SIGN_YARD = ['GOODS YARD', 'NO ENTRY EXCEPT ON BUSINESS']; // NEW
export const SIGN_PLATFORM = ['PLATFORM 3']; // NEW (there is no platform 1 or 2 to be seen)
export const SIGN_CARRIAGE = ['2ND', 'NO SMOKING']; // NEW
export const SIGN_TOWER = 'WATER'; // NEW
export const SIGN_TURNTABLE = ['TURNTABLE', 'KEEP OFF WHEN IN MOTION']; // NEW
export const SIGN_TROLLEY = ['STAFF ONLY', 'PUMP STEADILY']; // NEW
export const SIGN_STOP = 'STOP'; // NEW: on the buffer stop
export const WALL_DATES = ['BRICKED UP 2 MARCH', 'BRICKED UP 2 MARCH', 'BRICKED UP 2 MARCH']; // NEW: three walls, the same date, three different years of grime
export const WALL_SMALL = ['WORKS ORDER 114', 'WORKS ORDER 114', 'WORKS ORDER 114']; // NEW
export const DEN_SIGN = ['NO GROWN UPS', 'NO BANDS']; // NEW (bands: the wristbands everybody wears)
export const DEN_DRAWINGS = [
  ['a train', 'with faces', 'in every window'], // NEW
  ['FORTY DAYS', 'ONE RULE', '4001', 'ask him which way'], // NEW (bronze.number: the children know the number)
  ['the sea?', 'nobody has seen it', 'so this is a guess'], // NEW
  ['LOOK UP', 'LOOK UP', 'LOOK UP'], // NEW
];

// --- Things to use ------------------------------------------------------------------------------
export const LABELS = {
  lever: 'Pull the lever', // NEW
  trolley: 'Get on the trolley', // NEW
  pump: 'Pump the handle', // NEW
  push: 'Push the trolley', // NEW
  off: 'Step off', // NEW
  turntable: 'Push the turntable', // NEW
  tower: 'Knock on the tank', // NEW
  sleepers: 'Sit on the sleepers', // NEW
  tiles: 'Look at the tiles', // NEW
  manual: 'Read the page', // NEW
  glove: 'Look at the glove', // NEW
  hooks: 'Look at the coat hooks', // NEW
  seat: 'Sit down', // NEW
  walls: 'Read the walls', // NEW
  knockWall: 'Knock on the wall', // NEW
  parking: 'Read the sign', // NEW
  wagon: 'Look into the wagon', // NEW
  den: 'Read the sign', // NEW
  doors: 'Read the list', // NEW
  drawings: 'Look at the drawings', // NEW
  lantern: 'Light the lantern', // NEW
  lanternOff: 'Put the lantern out', // NEW
  hole: 'Crawl through', // NEW
  buffer: 'Kick the buffer', // NEW
};

export const LEVER = [
  'The arm drops. A long way off, a bell rings once.', // NEW
  'The arm goes up again. Nothing answers. It only answers the first time.', // NEW
  'Down. You wait. Somewhere, nobody rings anything.', // NEW
  'The lever is stiff now, as if somebody on the other end is holding it.', // NEW
  'Up, down. The arm does not care. Nothing has come this way for years.', // NEW
];
export const BELL_LATER = 'The bell again, far away. Late, like an answer to an old letter.'; // NEW: once a day, the second pull after dark

export const TROLLEY_ON = [
  'You climb on. It is lower than it looks, and it creaks like it remembers you.', // NEW
  'On. The handle is warm from the sun.', // NEW
  'You stand on it. Somebody has scratched a tally on the boards: eleven marks.', // NEW
];
export const TROLLEY_PUMP = [
  'Up, down. It moves.', // NEW
  'It picks up speed. The rails sing a little.', // NEW
  'Faster. The yard goes past like a slow film.', // NEW
];
export const TROLLEY_PUSH = [
  'You push. It rolls off by itself, very pleased about it.', // NEW
  'It rolls away along the rail, slower and slower.', // NEW
  'You push it. It goes as far as it likes and stops there.', // NEW
];
export const TROLLEY_END = [
  'Clunk. The buffer stop. End of the line.', // NEW
  'Clunk. That is as far as anything goes.', // NEW
  'Clunk. The rails stop. The city starts.', // NEW
];

export const TURNTABLE = [
  'It turns, a little, with a sound like an old gate.', // NEW
  'It turns. The rail on it points at the wall now. Then at the station. Then at nothing.', // NEW
  'Round it goes. Made to turn an engine. Turns you, nearly.', // NEW
  'It will not go any further this way. You push it the other way.', // NEW
];

export const TOWER = [
  'Bong. Empty. It sounds bigger inside than out.', // NEW
  'Bong. Something drips, far up, a long time after.', // NEW
  'Bong. A pigeon leaves. It does not come back.', // NEW
];

export const SLEEPERS = { text: 'You sit on the sleepers. They smell of tar and summer. Nobody comes.', minutes: 10 }; // NEW
export const SLEEPERS_MORE = [
  'Somebody has stacked them very neatly. Somebody who expected to need them again.', // NEW
  'Each one has a number stamped in the end. The numbers do not go in order.', // NEW
];

export const TILES = [
  { kind: 'look', title: 'The platform edge', lines: ['Broken tiles, set into the edge one by one. Yellow, green, a blue one with a crack, a red one, an orange one. No two the same.'] }, // NEW
  { kind: 'look', title: 'The platform edge', lines: ['Somebody did this by hand, on their knees, a long time ago. You can still see where the cement was smoothed with a thumb.'] }, // NEW
  { kind: 'look', title: 'The platform edge', lines: ['Further along, a stretch has been grouted over in grey. Neatly. As if to keep the colours in.'] }, // NEW
];

export const PARKING = [
  'COMMUTER PARKING. PASSENGERS ONLY. There have been no trains here for years. The bays are full most mornings.', // NEW
  'Under it, smaller: TICKETS MUST BE DISPLAYED. Displayed to whom is not said.', // NEW
  'Somebody has scratched a train into the paint. It has no windows.', // NEW
];

// The carriage.
export const MANUAL = {
  kind: 'old',
  title: 'STATION MANUAL, PAGE 41', // NEW
  lines: [
    'PART 6. KEEPING PASSENGERS ORIENTED.', // NEW
    'Vary the tiles from platform to platform.', // NEW
    'Play music in all corridors.', // NEW
    'Break up long corridors with corners, windows, kiosks and staff.', // NEW
    'Never let two corridors look alike.', // NEW
    'PASSENGERS WHO LOOK UP DO NOT GET LOST.', // NEW
    'The bottom of the page is torn off. The next page is not here.', // NEW
  ],
};
export const MANUAL_AGAIN = [
  'The page again. Somebody has underlined LOOK UP twice, in pencil.', // NEW
  'The page is soft from being read. You are not the first.', // NEW
];
export const GLOVE = [
  'A brown glove, left hand, on the seat. The other one is not here.', // NEW
  'The glove is still there. Nobody has come back for it.', // NEW
  'There is a bus ticket inside the glove. The date has worn off.', // NEW
];
export const HOOKS = [
  'Coat hooks, all empty but one. On that one: a coat hanger, with nothing on it.', // NEW
  'The hooks are brass and somebody has polished them. Recently.', // NEW
  'One hook has a name tag on it. The name has been cut off with scissors.', // NEW
];
export const SEAT = [
  'You sit. The seat sighs. Outside the window, nothing moves, as if the train has stopped between stations.', // NEW
  'You sit for a while. It is very quiet. A carriage is a room that is meant to go somewhere.', // NEW
  'You sit facing backwards. It feels like leaving.', // NEW
];
export const SEAT_WAIT = { text: 'You sit in the carriage. Nothing comes. Nothing leaves.', minutes: 15 }; // NEW

// The one who sleeps in the carriage at night. Not on any list.
export const SLEEPER_SPEAKER = 'Somebody in the carriage'; // NEW
export const SLEEPER_LINES = [
  'What day is it?', // NEW
  'Is it still the same day? It looks the same.', // NEW
  'Don\'t tell anybody I\'m here. Not that anybody would look.', // NEW
  'What day is it now?', // NEW
];

// The tunnel.
export const WALLS = {
  kind: 'wall',
  title: 'The old tunnel', // NEW
  lines: [
    'Three walls across the tunnel mouth, each one built in front of the last.', // NEW
    'All three: BRICKED UP 2 MARCH. WORKS ORDER 114.', // NEW
    'The first is black with soot. The second is grey. The third is so new the mortar is still pale.', // NEW
  ],
};
export const KNOCK_WALL = [
  'Knock. Solid.', // NEW
  'Knock. Solid. Then, behind it, very faintly, a knock back. Or an echo.', // NEW
  'Knock. Nothing. You are glad, mostly.', // NEW
];
export const WAGON = [
  'An old goods wagon. Inside: straw, a child\'s chalk drawing of a door, and a lot of dark.', // NEW
  'Somebody has written on the inside of the wagon door: WE WENT IN AND WE CAME OUT. Underneath: SO FAR.', // NEW
  'The wagon smells of rain and pencils.', // NEW
];
export const BUFFER = [
  'Thunk. It has stopped bigger things than you.', // NEW
  'Thunk. A flake of red paint falls off.', // NEW
  'Thunk. The buffer does not move. It is very good at its job.', // NEW
];

// The den behind the fence.
export const DEN = [
  'NO GROWN UPS. NO BANDS. Painted with care, one letter in each colour.', // NEW
  'Under the sign, in smaller letters: if you can read this you are too tall.', // NEW
  'Someone has added, very small: (except Mr. O)', // NEW
];
export const DOORS_LIST = {
  kind: 'paper',
  title: 'DOORS WE TRIED', // NEW
  lines: [
    'the back of the bakery - locked', // NEW
    'the green door - an old lady, gave us biscuits', // NEW
    'the boiler room at school - just a boiler', // NEW
    'the tunnel - bricked (3 times)', // NEW
    'the night door behind the walk - DO NOT', // NEW
    'the door in the hallway with no handle - DO NOT DO NOT', // NEW
    'Our door - this one. Works every time.', // NEW
  ],
};
export const DRAWINGS = [
  'Drawings pinned to the fence. A train with faces in every window.', // NEW
  'A statue pointing, in crayon. Under it: FORTY DAYS. ONE RULE. 4001. Ask him which way.', // NEW (the number nobody prints; io.number(4001))
  'A tiny man in a grey coat and a red scarf, at the end of a very long corridor. The scarf is coloured very carefully.', // NEW
  'The sea, a guess. It is green and full of doors.', // NEW
  'LOOK UP, three times, in three different handwritings.', // NEW
];
export const LANTERN_ON = [
  'You light the lantern. The den looks bigger, and much more like a secret.', // NEW
  'The lantern again. It has a little oil left. Someone keeps it topped up.', // NEW
];
export const LANTERN_OFF = [
  'Out. The dark comes back very fast.', // NEW
  'You put it out. Better not to waste it.', // NEW
];
export const HOLE_IN = 'You crawl through the hole. On the other side, it smells of grass.'; // NEW
export const HOLE_OUT = 'You crawl back out. Your knees are a different colour now.'; // NEW
