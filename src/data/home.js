// The player's own flat, where each day begins and, if they like, ends. Every word a player
// can read at home is here. Lists are used in turn, one line per use, so nothing is said
// twice running; keep every line in a list different from its neighbours.
//
// Where each line comes from is written beside it:
//   Draft 3 / brief / bible   the story documents, word for word
//   NEW                       written for the game: to review

// The one helper line, shown once, on the morning of day 1.
export const HOME_OBJECTIVE = 'Go out when you like. Your door is the blue one.'; // NEW

// What the prompt says when you look at a thing.
export const HOME_PROMPTS = {
  sleep: 'Sleep', // NEW
  leave: 'Go outside', // NEW
  bill: 'Read the bill', // NEW
  note: 'Read the note', // NEW
  fridgeOpen: 'Open the fridge', // NEW
  fridgeClose: 'Close the fridge', // NEW
  radio: 'Change the station', // NEW
  wardrobeOpen: 'Open the wardrobe', // NEW
  wardrobeClose: 'Close the wardrobe', // NEW
  doorOpen: 'Open the door', // NEW
  doorClose: 'Close the door', // NEW
  window: 'Look out of the window', // NEW
  tapOn: 'Turn on the tap', // NEW
  tapOff: 'Turn off the tap', // NEW
  square: 'Look at the wall', // NEW
  underBed: 'Look under the bed', // NEW
  lightOff: 'Switch off the light', // NEW
  lightOn: 'Switch on the light', // NEW
};

// The note on the fridge before the first walk (there is no bill yet). Each is one note,
// shown close up; they take turns.
export const HOME_REMINDERS = [
  ['WALK TODAY.', '', 'Every walk begins clean.'], // NEW, with the slogan (bible)
  ['Band is on the charger.', '', 'By the door. Where it always is.'], // NEW
  ['The bill comes after the walk.', '', 'Nothing to read yet.'], // NEW
];

// After the bill has been read and put back.
export const HOME_LINES = {
  bill: [
    'You put it back under the magnet. Straight.', // NEW
    'The number has not changed since you last looked.', // NEW
    'The magnet is the only round thing in the kitchen.', // NEW
  ],
  fridge: [
    'Eight grey cartons. The label says FOOD.', // NEW
    'You count them. Eight.', // NEW
    'They all face the front. You did not turn them.', // NEW
    'The cold smells of nothing.', // NEW
  ],
  radio: [
    'A man reads the weather. It will be fine.', // NEW
    'Music. The same four notes, politely.', // NEW
    'A choir of children. Sharp eyes keep us safe.', // NEW, with the chant (Draft 3)
    'Walk times for today. Yours is the same.', // NEW
    'Static, then an apology for the static.', // NEW
    'A voice thanks you for listening.', // NEW
  ],
  wardrobe: [
    'Seven grey coats. All yours.', // NEW
    'The hangers are evenly spaced.', // NEW
    'Seven coats. You wear the same one every day.', // NEW
  ],
  // Once in a while there is an eighth coat.
  wardrobeOdd: [
    'Eight coats. One has a red scarf. You do not own a scarf.', // NEW (bible: the walker in the grey coat and red scarf)
    'The eighth coat is warm, as if someone just took it off.', // NEW
  ],
  door: [
    'It has always been like that.', // NEW
    'Bricks. Very neat ones.', // NEW
    'Still bricks.', // NEW
    'You knock. It is a wall.', // NEW
  ],
  window: [
    'The street. Every house is the same house.', // NEW
    'The camera on the lamppost is looking in.', // NEW
    'Nobody is out yet. Nobody is ever out yet.', // NEW
    'The camera moves when you move.', // NEW
    'Yours is the only blue door.', // NEW
  ],
  tap: [
    'The water runs clear.', // NEW
    'The pipes knock twice, then stop.', // NEW
    'Water. It sounds like rain recorded somewhere else.', // NEW
  ],
  square: [
    'A pale square where a picture hung.', // NEW
    'You do not remember the picture.', // NEW
    'The paint around it is a shade darker.', // NEW
    'Someone took it down very carefully.', // NEW
  ],
  // After a stay at the Wellness Centre the square has been painted over.
  squareRested: [
    'The wall is one colour all over. It is a nice colour.', // NEW
    'There was something here. The wall says no.', // NEW
  ],
  underBed: [
    'Nothing.', // NEW
    'Dust, in a straight line.', // NEW
    'Nothing. It is very clean under here.', // NEW
  ],
  // Every third look there is something small.
  underBedFound: [
    'A penny.', // NEW
    'A pencil. Pencils are not allowed.', // NEW (bible: paper and recording are banned)
    'A gold sticker that says EXIT 8.', // NEW (bible: the gold sticker at Exit 8)
  ],
  lightOff: [
    'The room goes grey.', // NEW
    'Off. The camera outside keeps its light on.', // NEW
    'Darker. It feels like being watched less. It is not.', // NEW
  ],
  lightOn: [
    'On.', // NEW
    'The light comes back. It always does.', // NEW
  ],
};

// The clock on the bedside table.
export const HOME_CLOCK = '07:40'; // the time the door seals (CLOCK.startMinutes in days.js)
