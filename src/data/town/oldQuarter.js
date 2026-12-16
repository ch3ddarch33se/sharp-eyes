// Every word in the Old Quarter (src/scenes/town/oldQuarter.js): the last streets that have not been
// renewed. Nothing here explains itself. All NEW unless it says otherwise.

export const LABELS = {
  tiles: 'Look at the tiles', // NEW
  notice: 'Read the notice on the yellow door', // NEW
  knockGreen: 'Knock on the green door', // NEW
  card: 'Read the card in the window', // NEW
  window: 'Look in the window', // NEW
  torn: 'Read the torn notice', // NEW
  fountain: 'Drink from the fountain', // NEW
  shelf: 'Take a pot of paint', // NEW
  shelfDay: 'Look at the shelf', // NEW
  door: 'Look at the white door', // NEW
  paint: 'Paint the door back', // NEW
  painted: 'Look at the door', // NEW
  gift: 'Pick up what is on the step', // NEW
  radio: 'Listen to the radio', // NEW
  chess: 'Look at the chess game', // NEW
  hatch: 'Knock on the hatch', // NEW
  cat: 'Stroke the cat', // NEW
  chime: 'Touch the wind chime', // NEW
  pole: 'Look at the striped pole', // NEW
  sign: 'Look at the house sign', // NEW
  washing: 'Look up at the washing', // NEW
};

// The tiled wall. The words along its top are the clue's (clue 'same.order').
export const TILES = {
  top: 'NO TWO STREETS ALIKE. BY ORDER OF THE CITY.', // NEW (clue same.order)
  title: 'The tiled wall', // NEW
  lines: [
    'Old tiles, set by hand. A fish, a leaf, a blue one with a crack, a yellow one nobody matched on purpose. No two are the same.', // NEW
    'Along the top, in tiles: NO TWO STREETS ALIKE. BY ORDER OF THE CITY.', // NEW (clue same.order)
  ],
  after: [
    'You find a tile shaped like a key. Nobody could open anything with it.', // NEW
    'Somebody has numbered the tiles in pencil, from the bottom. They stopped at 212.', // NEW
    'One tile has been prised off and put back upside down. It looks happier like that.', // NEW
    'The order is older than the tiles. The tiles are older than you.', // NEW
  ],
};

// The yellow door (clue 'same.notice').
export const NOTICE = {
  title: 'A printed notice', // NEW
  lines: ['YOUR DOOR WILL BE MATCHED.', 'THANK YOU FOR YOUR PATIENCE.', '', 'Department of Works'], // NEW (clue same.notice)
  after: [
    'Somebody has written under it in pencil: WITH WHAT?', // NEW
    'The door is the yellow of a yolk. It does not look patient.', // NEW
    'The drawing pin is new. The door is not.', // NEW
  ],
};

// The green door: she answers by day. At night the lamp is on and nobody comes.
export const GREEN = {
  night: [
    'The lamp is on. Nobody comes to the door.', // NEW
    'You knock again. Inside, a chair creaks and then thinks better of it.', // NEW
    'Nobody comes. The telephone by the window sits there, very still, like it is listening.', // NEW
  ],
  away: 'Nobody answers. A biscuit tin on the sill, and the lamp, not on yet.', // NEW
};
export const CARD = {
  title: 'A card in the window', // NEW
  lines: ['CALL FIRST.', 'MY HEARING IS BETTER ON THE TELEPHONE.'], // NEW
  after: [
    'No number on it. Whoever needed the number had it already.', // NEW
    'The card has been in the sun so long the words have gone the colour of tea.', // NEW
    'Behind the card, a telephone. Behind the telephone, a chair turned to face the street.', // NEW
  ],
};
export const WINDOW = [
  'A lamp, a telephone, an armchair facing the street. Two cups on the table. One is clean.', // NEW
  'A man\'s coat hook by the door inside. Nothing on it. Somebody dusts it.', // NEW
  'She has left the curtain open a hand\'s width. Enough to see the corner.', // NEW
];

// The missing man's notice, torn the other way from the one at the old station (clue 'bronze.half').
export const TORN = {
  title: 'Half a notice', // NEW
  lines: ['...ING', '...grey coat, red scarf.', '...did not come home.', '...call ...60'], // NEW (clue bronze.half)
  poster: ['...ING', '...coat, red', 'scarf. Did not', '...home.', '...60'], // NEW: what is printed on the paper itself
  after: [
    'Torn straight down the middle. Somebody kept the other half.', // NEW
    'The paper is old. The drawing pins are new. Somebody comes back to fix it.', // NEW
    'Sixty. Not the start of anything. The end of a number.', // NEW
  ],
};

// The last drinking fountain that works.
export const FOUNTAIN = [
  'Cold. It tastes of iron and something older, like a cellar that has been kind to you.', // NEW
  'Still cold. You drink more than you meant to.', // NEW
  'The water comes up the same as it always has. That is the point of a fountain.', // NEW
  'A brass plate says FOR EVERYBODY. Somebody has polished the word EVERYBODY.', // NEW
];

// The shelf of pots in a doorway: paint for the doors, after dark.
export const SHELF = {
  day: [
    'Empty jam jars with paint dried round the rims. Red, mostly. Not now, says a note. Later.', // NEW
    'A shelf in a doorway. Brushes soaking in a jar. Nobody here paints by day.', // NEW
    'A note on the shelf: AFTER THE LAMPS.', // NEW
  ],
  take: [
    'You take a small pot. It is still warm from somebody\'s hand.', // NEW
    'Another pot. Nobody counts them. That is how you know they are counted.', // NEW
    'A pot of red. The lid has a thumbprint in it.', // NEW
  ],
  full: 'You have one already. They are not for collecting.', // NEW
};

// The three white doors at the edge, where the renewal has begun.
export const DOORS = {
  day: [
    'Painted white. The old colour shows at the hinges, like a cuff.', // NEW
    'White. A label on the frame: MATCHED. The paint is not quite dry.', // NEW
    'White, like the doors in the middle. The knocker is gone. Nobody knocks on a white door.', // NEW
  ],
  noPaint: [
    'You would need paint for that.', // NEW
    'Your hands are not red enough.', // NEW
    'Somebody keeps pots for this, somewhere close.', // NEW
  ],
  paint: [
    'You paint it red, quickly and not very well. It looks like somebody lives here.', // NEW
    'Red again. A curtain moves upstairs and stays open.', // NEW
    'You paint the door. Across the lane, somebody switches a light off so they can watch.', // NEW
  ],
  done: [
    'Red, still wet. It will not last the night. It does not have to.', // NEW
    'Red. You can smell it.', // NEW
    'Your thumbprint is on the handle, in red.', // NEW
  ],
  morning: [
    'White again. Neatly. Somebody worked hard at that, early.', // NEW
    'White again. But in the window, a neighbour nods at you.', // NEW
    'White. Under the white, if you look, a little bit of red at the edge.', // NEW
  ],
  nod: 'A neighbour nods at you. Then another.', // NEW
};

// Left on the step after the third door.
export const GIFT = {
  title: 'A note with a bun on it', // NEW
  lines: ['For the doors.', 'Don\'t sign anything.'], // NEW
  taken: 'A bun, still warm, and a note. You keep the note.', // NEW
};

export const RADIO = {
  day: [
    'A tune with a middle part that goes somewhere and comes back. Somebody upstairs hums the bit after.', // NEW
    'Same station. A song about a river that has a name.', // NEW
    'The tune stops. A man reads the weather for a town that is not this one.', // NEW
    'The radio plays the song again. Somebody turns it up a little for you.', // NEW
  ],
  night: [
    'The radio is off. The window is open a crack, in case.', // NEW
    'Quiet. A clock ticks up there, a bit fast.', // NEW
    'Nothing. Then, very softly, somebody whistling the middle part.', // NEW
  ],
};

// One move a day. The game never ends.
export const CHESS = {
  title: 'A game of chess', // NEW
  moves: [
    'White has moved a knight. A matchstick stands where a pawn should be.', // NEW
    'Black has taken nothing. A note under the board: YOUR MOVE, TUESDAY.', // NEW
    'A bishop has moved one square and been turned to face the other way.', // NEW
    'Black\'s king has stepped sideways. A pencil tally on the table: 3,112.', // NEW
    'Nothing has moved. A note: THINKING.', // NEW
    'White\'s queen is a thimble. It has been a thimble for years.', // NEW
    'A pawn has gone forward two. Nobody has been brave like that in a while.', // NEW
  ],
  again: [
    'Nobody has moved since you last looked. That is the point of it.', // NEW
    'You could move a piece. You don\'t. Somebody would know.', // NEW
    'The board is old. The game is older.', // NEW
  ],
};

// The baker's oven hatch: a bun for nothing, if you can say what day it is.
export const HATCH = {
  title: 'Somebody behind the hatch: "What day is it?"', // NEW
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], // NEW
  right: [
    'The hatch opens. A bun, warm, no charge. "Somebody still knows," says a floury arm.', // NEW
    'A bun comes out on a paddle. "Right first time. Rare, these days."', // NEW
    'A bun. "Tell your friends what day it is. Somebody should."', // NEW
  ],
  wrong: [
    'The hatch stays shut. "Try again when you know."', // NEW
    '"Close," says the hatch. It is not close.', // NEW
    '"That was yesterday, for somebody," says the hatch, and shuts.', // NEW
  ],
  again: [
    'The hatch stays shut. "One a day. Same as the days."', // NEW
    'Flour on the sill and the smell of tomorrow\'s bread.', // NEW
    '"Still the same day," says the hatch. "I checked."', // NEW
  ],
  closed: 'The hatch is shut. It is warm to the touch. The oven is never quite out.', // NEW
};

// The cat lets itself be stroked twice, never three times.
export const CAT = [
  'The cat leans into your hand. Once.', // NEW
  'The cat leans in again, the same amount. It is keeping count.', // NEW
  'The cat gets up and leaves. Twice was the arrangement.', // NEW
];
export const CAT_GONE = 'The cat is somewhere else, being somebody else\'s cat.'; // NEW

export const CHIME = [
  'Seven little pipes, no two the same length. A note, and then the wind takes over.', // NEW
  'It plays something. Not a tune. A street, maybe.', // NEW
  'The chime goes on after you let go. It does not need you.', // NEW
];

export const POLE = [
  'A barber\'s pole, red and white. It used to turn. The barber moved to the market. The pole stayed.', // NEW
  'Somebody lives behind the pole now. Their curtains are red and white.', // NEW
  'There is a plug for the pole by the door. It has been left in.', // NEW
];

// Hand-painted house signs instead of numbers.
export const SIGNS = {
  fish: [
    'A fish, painted by somebody who had seen one. The house is called The Fish.', // NEW
    'The fish has a crack across it and somebody has painted a bubble over the crack.', // NEW
    'There is no number on this house. The post found it anyway, when there was post.', // NEW
  ],
  moon: [
    'A moon, half yellow. The other half has worn to wood.', // NEW
    'Somebody has given the moon eyelashes. The moon did not ask for them.', // NEW
    'The Moon. The neighbours say: past the Moon, left at the Fish.', // NEW
  ],
  boot: [
    'A boot, painted brown. Underneath, smaller: AND THE OTHER ONE IS NEXT DOOR.', // NEW
    'The boot has a lace done in real string.', // NEW
    'Next door has a sign with a second boot on it. It has been painted over in white.', // NEW
  ],
};

export const WASHING = [
  'Shirts, a red one, a yellow one, a blue one with a patch on the elbow. Pegged out across the lane.', // NEW
  'Socks, none of them a pair. That is how you know a family lives here.', // NEW
  'A tablecloth with a stain in the shape of a country. The wind does the rest.', // NEW
];

// The people of the lanes. They look you in the face. Overheard lines.
export const ARGUE = [
  ['It was green.', 'It was blue. A green sort of blue.'], // NEW
  ['Your door was never that red.', 'My door was redder. Before they came.'], // NEW
  ['Primrose.', 'Butter.', 'It is the same colour.', 'It is not the same colour. That is the whole point.'], // NEW
  ['They\'ll do the end house next.', 'They said that last week.', 'And they did the end house.'], // NEW
  ['Teal.', 'Nobody says teal.', 'I say teal.'], // NEW
];
export const CHESS_TALK = [
  'Don\'t touch it, we\'re thinking.', // NEW
  'He moved on a Tuesday once. We don\'t talk about it.', // NEW
  'Twenty years, this game. Nobody is winning. That\'s why it\'s still on.', // NEW
];
export const SITTER_TALK = [
  'Morning. You\'re not from here. Nobody\'s from here any more.', // NEW
  'Sit down, you\'re making the street look busy.', // NEW
  'They painted the end house white on Tuesday. I watched. Somebody has to.', // NEW
];
export const PAINTER_TALK = [
  'Hold the light still. No, the other light.', // NEW
  'It comes off by morning. So do we.', // NEW
  'Red, because it shows. That\'s the only reason.', // NEW
];
export const NAMES = { neighbour: 'Neighbour', painter: 'Somebody painting' }; // NEW
