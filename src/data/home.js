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
  // The bed says what it does at this time of day.
  bedMorning: 'Go back to bed', // NEW
  bedNap: 'Take a nap', // NEW
  bedNight: 'Go to sleep', // NEW
  // Somebody at the door.
  openDoor: 'Open the door', // NEW
  peephole: 'Look through the peephole', // NEW
  // The telephone on the kitchen wall.
  phoneAnswer: 'Answer the telephone', // NEW
  phoneLift: 'Pick up the telephone', // NEW
  mom: 'Talk to Mom', // NEW
  momNote: "Read Mom's note", // NEW
  box: 'Look in the box', // NEW
  jar: 'Count the money', // NEW
  slip: 'Pick up the paper', // NEW
  // Only for somebody crawling.
  tally: 'Look at the marks', // NEW
  oldFloor: 'Look under the wardrobe', // NEW
  drawing: 'Turn over the drawing', // NEW
  letters: 'Look at the letters', // NEW
  doorLight: 'Look under the door', // NEW
  shoe: 'Look at the shoe', // NEW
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
    'The street. Everyone walks with their eyes down.', // NEW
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

// Low down, for somebody crawling. Each list is said in turn.
export const LOW_LINES = {
  tally: [
    'Little marks scratched in fives, where the bed hides them.', // NEW
    'Eight marks, and half of a ninth. Nobody finished it.', // NEW
    'They are older than the bed.', // NEW
  ],
  oldFloor: [
    'Under the wardrobe the floor is another colour. Paler.', // NEW
    'Where no brush could reach, the floor is nearly white.', // NEW
    'A pale edge, exactly as wide as the wardrobe.', // NEW
  ],
  drawing: [
    'Three people and a blue door. One has been rubbed out.', // NEW
    'You put it back face down, where it was.', // NEW
    'The name in the corner has been rubbed out too.', // NEW
  ],
  letters: [
    'Letters tied with string, pushed right to the back.', // NEW
    'All for the house next door. None of them opened.', // NEW
    'The newest one is from this week.', // NEW
  ],
  doorLight: [
    'A thin line of light under the door.', // NEW
    'Light, under a door with bricks behind it.', // NEW
    'It flickers, as if somebody walked past.', // NEW
  ],
  shoe: [
    'A small shoe, laced, very clean.', // NEW
    'A child\'s shoe. Nobody here is that small.', // NEW
    'The left one. There is no right one.', // NEW
  ],
};

// Mom. Loving, tired, frightened of the bill. She is never named. {Day} is the weekday
// ("Tuesday"), {DAY} the same in capitals.
export const MOM = 'Mom'; // the speaker's name on screen

// The one thing she says when you get up, chosen by what happened yesterday.
export const MOM_WAKE = {
  first: [
    'Morning, love. It is {Day}. Shoes by the door.', // NEW
  ],
  weekday: [
    'Morning. {Day}. School and the walk by nine. Work at half past three. All of them.', // NEW
    'There is bread. Eat it standing up if you have to.', // NEW
    'Morning, love. Your band was blinking. I did not look.', // NEW
  ],
  weekend: [
    '{Day}. No school. The walk is still the walk.', // NEW
    'Lie in if you like. Not too long.', // NEW
    'It is {Day}. I am going to sit down for once.', // NEW
  ],
  late: [
    'You were late yesterday. Late is a number too, love.', // NEW
    'They wrote down that you were late. They write everything down.', // NEW
  ],
  missedWork: [
    'The office telephoned. I said you were ill. Were you ill?', // NEW
    'No pay for yesterday. I did the sums twice.', // NEW
  ],
  missedWalk: [
    'You did not walk yesterday. Please. I am asking nicely.', // NEW
    'Somebody asked me if you were well. I said yes. Twice.', // NEW
  ],
  strike1: [
    'The school telephoned. Not you. The school.', // NEW
    'I am not angry. I am tired. And the bill is coming.', // NEW
  ],
  strike2: [
    'There is a box by the door. I hope we never need it.', // NEW
    'I packed some of your things. Please do not make me finish.', // NEW
  ],
  nap: [
    'You slept. I let you. Do not tell anyone I let you.', // NEW
    'Up again. Good. The day did not wait for you.', // NEW
  ],
};

// When there is no conversation to be had (no talk box), she says one of these.
export const MOM_CHAT = [
  'Not now, love. I am counting.', // NEW
  'Eat something. Anything.', // NEW
  'Did you walk? Good. Or go and walk. Good either way.', // NEW
];

// Shouted from the kitchen when school is due and you are still in.
export const MOM_SHOUT = {
  school1: [
    '{DAY}! School! It is TEN PAST EIGHT!', // NEW
    'It is {DAY}, love! {DAY} means SCHOOL!', // NEW
  ],
  school2: [
    'IT IS QUARTER TO NINE. IT IS STILL {DAY}.', // NEW
    'QUARTER TO NINE! I CAN HEAR YOU NOT GETTING UP!', // NEW
  ],
  // When she has already gone to work, she telephones instead.
  phone: [
    'It is me. The school has not rung to say you are there. Go.', // NEW
    'Why are you answering? You should not be there to answer.', // NEW
  ],
};

// When she is out there is a note on the table. One opening, then whatever applies.
export const MOM_NOTES = {
  workday: [
    ['At work till half five.', 'Soup in the fridge.'], // NEW
    ['Gone to work.', 'Eat something warm.'], // NEW
  ],
  weekend: [
    ['Gone to the shops.', 'Back soon.'], // NEW
    ['Out for a little while.', 'Do not open the door to anyone.'], // NEW
  ],
  missedSchool: 'The school telephoned.', // NEW
  notWalked: 'WALK. Please.', // NEW
  strikes: 'We will talk tonight.', // NEW
  sign: 'Love, Mom', // NEW
};

// The telephone. Callers and what they say when you answer. One list item is one call.
export const PHONE = {
  callers: {
    mom: 'Mom', // NEW
    work: 'Supervisor', // NEW
    school: 'School office', // NEW
  },
  work1: [
    ['Your station is empty. It is half past three.'], // NEW
    ['We start at half past three. We started.'], // NEW
  ],
  schoolMissed: [
    ['This is the school office. You were not counted today.'], // NEW
    ['Your seat was counted as empty. Thank you.'], // NEW
  ],
  workMissed: [
    ['You did not come in. It is on your record. Goodbye.'], // NEW
    ['No shift, no pay. That is not a threat. It is arithmetic.'], // NEW
  ],
  // Picked up when nobody is calling.
  dead: [
    'A dial tone. Then not even that.', // NEW
    'Silence on the line. Breathing, or the wires.', // NEW
    'Nothing. The line is very clean.', // NEW
  ],
  // When it stops before you get to it.
  stopped: [
    'The telephone stops.', // NEW
    'It rings once more, and stops.', // NEW
  ],
};

// The paper slid under the door when the walk was missed. Shown close up.
export const SLIP = ['NOTICE', '', 'Your walk was not recorded today.', '', 'No action is needed at this time.']; // NEW
export const SLIP_ARRIVES = 'Something slides under the front door.'; // NEW

// Small things outside the window at dusk and at curfew.
export const OUTSIDE = {
  dusk: [
    'Across the street, one window lights up.', // NEW
    'Outside, the lampposts come on, one after another.', // NEW
  ],
  curfew: [
    'A whistle, outside. Then nothing at all.', // NEW
    'A car goes past slowly, with no lights on.', // NEW
  ],
};

// Somebody at the front door. Narration while they knock, then who it was.
export const DOOR = {
  knock: {
    walk1: ['A knock at the front door.', 'Another knock. Polite.'], // NEW
    walk2: ['Knocking. Longer this time.', 'Two voices on the step.', 'Knocking again.'], // NEW
    walk3: ['Pounding on the front door.', 'They are still there.', 'They are not going away.'], // NEW
  },
  gone: ['Footsteps, going away.', 'Whoever it was has gone.'], // NEW
  key: 'A key turns in the lock. Your lock.', // NEW
  speakers: {
    neighbour: 'Neighbour', // NEW
    observer: 'Civic Observer', // NEW
    officials: 'Official', // NEW
  },
  // What they say once the door is open. walk2 is the same one, with a colleague.
  say: {
    neighbour: {
      walk1: ['Morning! Only us. The walk is open, if you were wondering.', 'Lovely day for it. Every day is.'], // NEW
      walk2: ['Us again. We brought a friend.', 'He would very much like to see you walk.'], // NEW
    },
    observer: {
      walk1: ['Good morning. Just a reminder. The walk is open.', 'No need to sign anything. I have signed for you.'], // NEW
      walk2: ['Good afternoon. My colleague is new. He is learning the street.', 'Your walk is still open. That is the good news.'], // NEW
    },
    officials: {
      walk3: ['Good afternoon. We have come to walk with you.', 'Shoes on. No need for a coat.', 'After you.'], // NEW
      key: ['Sorry. The door was in the way.', 'We will walk with you today.'], // NEW
    },
  },
  // After a look through the peephole.
  peep: {
    neighbour: 'A neighbour, smiling at the door.', // NEW
    observer: 'A Civic Observer. A clipboard. A pen, ready.', // NEW
    pair: 'Two of them now. Both smiling at the door.', // NEW
    officials: 'Two grey coats. They are looking at the lens, not the door.', // NEW
    eye: 'An eye, very close, looking in.', // NEW
  },
};

// The box she packed, by the front door (from the second strike).
export const BOX_LINES = [
  'Your winter things, folded very neatly.', // NEW
  'Your name is on the side, in her best writing.', // NEW
  'Your toothbrush is in there. It is still wet.', // NEW
];

// The jar on the counter. {n} is how many credits are in it.
export const JAR_LINES = [
  '{n} credits. You count them twice.', // NEW
  '{n} credits in the jar. The bill is on the fridge.', // NEW
  '{n}. The jar is never as heavy as it sounds.', // NEW
];

// The clock on the bedside table, when nobody says what time it is.
export const HOME_CLOCK = '07:00';
