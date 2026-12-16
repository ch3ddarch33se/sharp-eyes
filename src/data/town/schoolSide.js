// Every word of the ground south of the school (src/scenes/town/schoolSide.js): the teachers' car
// park, the playing field and the corner where the second graders play. All NEW, written for the
// game: to review. Lists are shown in order, one more each time the thing is used.

export const SIGNS = {
  carPark: ['STAFF PARKING', 'BAYS ARE ALLOCATED BY PERCENTILE'], // NEW
  carParkSmall: 'Highest nearest the door.', // NEW
  scoreHome: 'HOME', // NEW
  scoreAway: 'GUESTS', // NEW
  field: 'PLAYING FIELD', // NEW
  fieldSmall: 'BALLS MUST BE RETURNED', // NEW
  fountain: 'OUT OF ORDER', // NEW
  shed: 'GROUNDS', // NEW
  bays: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'], // NEW
};

export const SPEAKER = {
  kids: 'Second graders', // NEW
  kid: 'A second grader', // NEW
};

export const LABELS = {
  ball: 'Kick the ball', // NEW
  score: 'Read the scoreboard', // NEW
  fountain: 'Press the button on the fountain', // NEW
  shed: 'Try the shed door', // NEW
  hopscotch: 'Look at the hopscotch', // NEW
  rhyme: 'Listen to the skipping rhyme', // NEW
  carPark: 'Read the sign', // NEW
  glove: 'Look at the glove on the fence', // NEW
  track: 'Look at the running track', // NEW
};

// What the scoreboard says when it is read: {n} is the score, the same for both.
export const SCORE = {
  title: 'SCOREBOARD', // NEW
  lines: [
    ['HOME {n} · GUESTS {n}', 'Nobody has ever been behind.'], // NEW
    ['HOME {n} · GUESTS {n}', 'A level game. They are all level games.'], // NEW
    ['HOME {n} · GUESTS {n}', 'The numbers are on one hinge. Turn one and the other turns with it.'], // NEW
  ],
};

// Said when the ball goes in, one after another.
export const GOAL = [
  'Goal. Both numbers on the board go up by one.', // NEW
  'Goal. Click, click. Still level.', // NEW
  'Goal. Somewhere in the school, a bell does not ring.', // NEW
  'Goal. The board makes it fair again.', // NEW
];

export const FOUNTAIN = [
  'A dry click.', // NEW
  'A sigh somewhere in the pipe. Then nothing.', // NEW
  'The button stays down. You have to lift it back up yourself.', // NEW
  'Under the spout, a ring where the water used to stand. Somebody has polished round it.', // NEW
];

export const SHED = [
  'Locked. Through the gap: corner flags, rolled up tight.', // NEW
  'Locked. Through the gap: a box of team bibs, all one colour.', // NEW
  'Locked. A chalk line on the door at the height of a child, and a date beside it. Every year the same height.', // NEW
];

export const TRACK = [
  'A running track painted round the grass. Lane one only.', // NEW
  'The start line and the finish line are the same line.', // NEW
  'Somebody has walked the track so many times the paint is gone in one long stripe, all the way round.', // NEW
];

export const GLOVE = [
  'A child\'s glove, put on a fence post so that whoever lost it will see it.', // NEW
  'Still here. It has been turned so the thumb points at the school.', // NEW
  'Still here. Somebody has put the other one beside it. It is not the other one.', // NEW
];

export const CAR_PARK = {
  title: 'STAFF PARKING', // NEW
  lines: [
    'BAYS ARE ALLOCATED BY PERCENTILE.', // NEW
    'HIGHEST NEAREST THE DOOR.', // NEW
    'BAYS ARE REVIEWED EVERY MORNING. PLEASE CHECK YOUR BAY.', // NEW
  ],
};

// The hopscotch: chalk squares that do not go 1 to 8. The numbers in order up the court.
export const HOPSCOTCH_NUMBERS = ['4', '0', '0', '1', '4', '0', '0', '1']; // NEW
export const HOPSCOTCH = [
  'A hopscotch in chalk. The squares go four, nought, nought, one. Then again. Four, nought, nought, one.', // NEW
  'The children have worn the four nearly away. Nobody lands on the nought twice.', // NEW
  'Four, nought, nought, one. It is the only way they ever draw it.', // NEW
];
// When the player has read the page from the hospital: the same squares, seen again.
export const HOPSCOTCH_KNOWN = 'Four, nought, nought, one. The children know the number. They have always known it. They chalk it every day.'; // NEW

// The skipping rhyme: one couplet more each time. It counts forty days and one rule, and ends with
// ringing somebody up after school.
export const RHYME = [
  'Forty days he walked away, / thirty days he lost his way,', // NEW
  'twenty days and all the same, / ten days and he lost his name.', // NEW
  'One rule found and one rule kept, / don\'t tell anyone where you stepped.', // NEW
  'Bell goes, school\'s out, home for tea, / ring him up and count with me!', // NEW
];
// When they stop because the player is standing too close, or is grown up and listening.
export const KIDS_SHY = [
  'The rope stops. Three faces look at you until you look away.', // NEW
  '"You\'re not allowed to be in it," says the smallest one. "You\'re too tall."', // NEW
  '"We\'re practising," says the one with the rope. "For what?" "For practising."', // NEW
];
