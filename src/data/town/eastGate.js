// Every word of the coach terminus behind the school and of the East Gate strip along the wall
// (src/scenes/town/eastGate.js). All NEW, written for the game: to review. Lists are shown in
// order, one more each time the thing is used.

// --- The coach terminus ---
export const TERMINUS_SIGNS = {
  hall: 'COACH TERMINUS', // NEW
  tickets: 'TICKETS', // NEW
  lockers: 'LEFT LUGGAGE', // NEW
  vending: ['FOOD', 'FOOD'], // NEW: the two buttons
  vendingTop: 'HOT & COLD', // NEW
  bayA: 'BAY 1', // NEW
  bayB: 'BAY 2', // NEW
  coach: 'NOT IN SERVICE', // NEW: on the coaches' destination blinds
  timetable: 'TIMETABLE', // NEW
};

export const TERMINUS_LABELS = {
  board: 'Read the departures board', // NEW
  ticket: 'Go to the ticket window', // NEW
  vending: 'Use the vending machine', // NEW
  lockers: 'Try a locker', // NEW
  seats: 'Sit down and wait', // NEW
  timetable: 'Read the timetable', // NEW
};

// The departures board. Every coach leaves from here and arrives here; the times are right.
export const BOARD = {
  title: 'DEPARTURES', // NEW
  head: ['TIME', 'TO', 'BAY', ''], // NEW
  rows: [
    ['07:00', 'EASTGATE TERMINUS', '1', 'ON TIME'], // NEW
    ['10:00', 'EASTGATE TERMINUS', '2', 'ON TIME'], // NEW
    ['13:00', 'EASTGATE TERMINUS', '1', 'ON TIME'], // NEW
    ['16:00', 'EASTGATE TERMINUS', '2', 'ON TIME'], // NEW
    ['19:00', 'EASTGATE TERMINUS', '1', 'LAST'], // NEW
  ],
  arrivals: 'ARRIVALS: FROM EASTGATE TERMINUS. ALL ON TIME.', // NEW
  read: [
    'Every coach goes to Eastgate Terminus. This is Eastgate Terminus.', // NEW
    'The arrivals are on the back of the same board. They come from here too.', // NEW
    'All on time. You check the clock. They are.', // NEW
  ],
};

export const TICKETS = {
  title: 'TICKETS', // NEW
  lines: ['Single journeys only.', 'Last coach 19:00.'], // NEW
  seat: 'One seat. One way. 60 credits', // NEW
  seatNote: 'Bay 1, by the window', // NEW
  short: 'Not enough credits', // NEW
  gone: 'The last coach has gone', // NEW
  none: 'Not today', // NEW
  bought: [
    'A ticket slides under the glass. It is printed on both sides. Both sides say the same.', // NEW
  ],
  again: 'You already have a seat. One is enough. One is all they sell.', // NEW
  closed: 'The blind is down. A card: BACK AT 06:00.', // NEW
  bell: [
    'Nobody behind the glass. A bell on the counter, and a card: RING ONCE.', // NEW
    'You ring once. A hand comes to the glass, then goes again.', // NEW
    'You ring twice. The card is turned round: ONCE.', // NEW
  ],
};

export const COACH = {
  board: 'Board the coach', // NEW
  look: 'Look at the coach', // NEW
  noTicket: [
    'The door folds open an inch. "Ticket?" It folds shut.', // NEW
    'The driver is reading a timetable. It is the same one as on the wall.', // NEW
    'Grey, clean, empty. The seats all face the front, which is here.', // NEW
  ],
  late: 'The driver taps the clock. The last one has gone. Tomorrow.', // NEW
  other: [
    'Bay 2. The engine is warm. It has been somewhere.', // NEW
    'There is no dust on it. Not on the wheels, not on the mud flaps.', // NEW
    'A paper on the dashboard: RETURN SERVICE. It is face down. You read it backwards through the paper.', // NEW
  ],
};

export const VENDING = {
  title: 'HOT & COLD', // NEW
  lines: ['1 credit'], // NEW
  a: 'FOOD', // NEW
  b: 'FOOD', // NEW
  note: '1 credit', // NEW
  short: 'Not enough credits', // NEW
  got: [
    'A bun drops into the tray. Wrapped, warm, and exactly a bun.', // NEW
    'The other button. A bun drops into the tray.', // NEW
    'You watch the coil turn. It is the same bun all the way back.', // NEW
  ],
  none: 'You put nothing in. Nothing comes out. Fair.', // NEW
};

export const LOCKERS = [
  'Locker 3. The key is in it. It turns, and nothing opens.', // NEW
  'Locker 7. Empty but for a coin, left for the next person.', // NEW
  'Locker 11. A suitcase strap, and a label with a street on it. The street is in this city.', // NEW
  'Locker 12. A note: COLLECT BY 19:00. No date.', // NEW
];

export const SEATS = [
  { text: 'You sit with the empty seats. They all face the board.', minutes: 10 }, // NEW
  { text: 'You sit and watch the clock catch up with the board.', minutes: 15 }, // NEW
  { text: 'You sit. Outside, an engine runs for a while and then stops.', minutes: 10 }, // NEW
];

export const TIMETABLE = {
  title: 'TIMETABLE', // NEW
  lines: [
    'Mondays to Sundays.', // NEW
    '07:00 · 10:00 · 13:00 · 16:00 · 19:00', // NEW
    'Calling at: Eastgate Terminus.', // NEW
    'Journey time varies. Arrival time does not.', // NEW
  ],
};

// --- The East Gate ---
export const GATE_SIGNS = {
  permit: ['PERMITS ARE ISSUED', 'BY THE PERMIT OFFICE.', 'THE PERMIT OFFICE IS', 'LOCATED OUTSIDE.'], // NEW (from the brief)
  leavers: ['LEAVERS THIS YEAR', '0', 'WELL DONE.'], // NEW
  gate: 'EAST GATE', // NEW
  line: 'WAIT HERE', // NEW: painted on the ground
  umbrellas: 'PLEASE RETURN', // NEW
  newPanel: 'PANEL 112-A', // NEW: stencilled on the newer panel
  pathEnd: 'END OF PATH', // NEW
};

export const SPEAKER = {
  guard: 'Gate guard', // NEW
};

export const GATE_LABELS = {
  permit: 'Read the sign', // NEW
  leavers: 'Read the board', // NEW
  guard: 'Talk to the guard', // NEW
  gate: 'Look at the gate', // NEW
  line: 'Wait behind the line', // NEW
  umbrellas: 'Look at the umbrellas', // NEW
  cases: 'Look at the suitcases', // NEW
  ladder: 'Look up the ladder', // NEW
  rails: 'Follow the rails with your eyes', // NEW
  barrels: 'Look into the rain barrel', // NEW
  ear: 'Put your ear to the wall', // NEW
  chalk: 'Count the chalk marks', // NEW
  panel: 'Look at the newer panel', // NEW
  bench: 'Sit on the bench', // NEW
  end: 'Read the sign', // NEW
};

export const PERMIT = {
  title: 'NOTICE', // NEW
  lines: ['PERMITS ARE ISSUED BY THE PERMIT OFFICE.', 'THE PERMIT OFFICE IS LOCATED OUTSIDE.'], // NEW
};

export const LEAVERS = {
  title: 'LEAVERS THIS YEAR', // NEW
  lines: [
    ['0', 'WELL DONE.'], // NEW
    ['0', 'WELL DONE.', 'Last year\'s board is leaning behind it. 0. WELL DONE.'], // NEW
    ['0', 'WELL DONE.', 'The 0 is painted on. There is no slot for another number.'], // NEW
  ],
};

export const GATE_LOOK = [
  'Steel, taller than the wall round it. A small door is cut in the big one. It is shut too.', // NEW
  'No handle on this side. No keyhole. Hinges as thick as your arm, painted the same grey.', // NEW
  'The paint on the small door is worn at the height of a hand. Only on this side.', // NEW
];

export const LINE = [
  { text: 'You wait behind the line. Nothing opens. It is a good line to wait behind.', minutes: 15 }, // NEW
  { text: 'You wait. The guard writes something down, looks at you, writes it again.', minutes: 15 }, // NEW
  { text: 'You wait. A pigeon goes over the wall and comes back.', minutes: 10 }, // NEW
];

export const UMBRELLAS = [
  'A rack of grey umbrellas, all furled. PLEASE RETURN. Nobody has taken one.', // NEW
  'They are all dry. It has rained every Tuesday.', // NEW
  'One is missing. Its hook has been polished bright.', // NEW
];

export const CASES = [
  'A row of suitcases against the wall, handles up, all facing the gate.', // NEW
  'Labels on the handles. Under ADDRESS, somebody has written: OUTSIDE.', // NEW
  'One is not locked. Folded shirts, and a pair of good shoes, never worn.', // NEW
  'Somebody dusts them. There is dust on the wall above, and none on the cases.', // NEW
];

export const LADDER = [
  'A ladder up against the wall. It stops a metre short of the top.', // NEW
  'Somebody has added a rung at the top with string. It is still a metre short.', // NEW
  'At the foot, worn grass. A lot of people have stood here and looked up.', // NEW
];

export const RAILS = [
  'Old tram rails, set in cobbles, running straight at the wall.', // NEW
  'They go under the bottom panel without bending. On the far side, they are still going.', // NEW
  'The rails are shiny on top. Nothing has run on them in years.', // NEW
];

export const BARRELS = [
  'Rainwater, still as a plate. Your face, and the sky, and the top of the wall.', // NEW
  'Somebody has floated a paper boat in it. It is pointing east.', // NEW
  'A tin cup hangs on the side. It is wet.', // NEW
];

// Three answers over the day; never clear.
export const EAR = {
  morning: 'Something like wind. Or traffic. Or the sea, if there is a sea.', // NEW
  day: 'A knock. Then nothing. Then, very far off, a knock back, or the same knock again.', // NEW
  night: 'Quiet. Then something like somebody on the other side, breathing in when you breathe out.', // NEW
  after: 'The concrete is cold. You stay a while longer than you meant to.', // NEW: the second time in the same hour
};

export const CHALK = [
  'Chalk marks on the wall, in fives. Hundreds of them, at the height of a child, then higher.', // NEW
  'The newest marks are at the top. Somebody grew up counting.', // NEW
  'The last group has four. The fifth has been started and rubbed out.', // NEW
];

export const PANEL = [
  'One panel is newer than the others. Smoother, paler, no stains. PANEL 112-A.', // NEW
  'The seams round it are fresh. Whatever was here before was a different shape.', // NEW
  'Press your hand on it. It is warmer than the panels either side.', // NEW
];

export const BENCH = [
  { text: 'You sit on the bench. It faces the wall. The wall does not do anything.', minutes: 10 }, // NEW
  { text: 'You sit. A plaque on the back: IN MEMORY. The name has been taken off neatly.', minutes: 10 }, // NEW
  { text: 'You sit and watch the shadow of the wall come across the grass.', minutes: 20 }, // NEW
];

export const PATH_END = [
  'END OF PATH. The path goes on past the sign for a metre, out of habit.', // NEW
  'END OF PATH. Somebody has written underneath: AND?', // NEW
  'END OF PATH.', // NEW
];
