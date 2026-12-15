// What the front doors of the city say when you try them (src/scenes/props/cityDoors.js).
//
// Where each line comes from is written beside it:
//   Draft 3 / brief / bible   the story documents, word for word
//   NEW                       written for the game: to review
//
// Each list is used in turn, reshuffled, never the same line twice running. Keep lines short
// (under 90 characters), dry and polite. Nobody explains anything.

// A locked door. `sound` is something heard from inside: '' | 'drip' | 'click' | 'whisper'.
export const LOCKED = [
  { text: 'Locked.', sound: '' }, // NEW
  { text: 'Locked. Inside, somebody turns off a tap.', sound: 'drip' }, // NEW
  { text: 'Locked. Somebody puts the chain on, very gently.', sound: 'click' }, // NEW
  { text: 'Locked. On the other side, someone breathes in and holds it.', sound: 'whisper' }, // NEW
  { text: 'Locked. A radio inside goes quiet.', sound: 'click' }, // NEW
  { text: 'Locked. The handle is warm, as if someone was holding it from inside.', sound: '' }, // NEW
  { text: 'Locked. Doors here are for keeping things where they are.', sound: '' }, // NEW
];

// A locked door you knock on, and nobody comes.
export const NOBODY = [
  'Nobody answers. The television inside is turned down.', // NEW
  'Nobody answers. A light upstairs goes off.', // NEW
  'Nobody answers. Somebody inside stops walking about.', // NEW
  'Nobody answers. Everybody is out. Everybody is always out.', // NEW
  'Nobody answers. A curtain moves, then is very still.', // NEW
];

// A door that is only paint on the wall.
export const PAINT = [
  'The handle is paint.', // NEW
  'It is not a door. It is a picture of a door. Quite a good one.', // NEW
  'Paint. The shadow is on the wrong side.', // NEW
  'Your hand meets flat wall. The paint is still a little tacky.', // NEW
  'A painted door. Up close, the panels are not quite square.', // NEW
  'Paint. The keyhole is a dot.', // NEW
];

// It opens onto a brick wall.
export const BRICK = [
  'Bricks. Fresh mortar.', // NEW
  'It opens onto a brick wall. The house is on the other side, probably.', // NEW
  'Bricks, right behind the door. Somebody wanted to be very sure.', // NEW
  'A brick wall. Very neat. Nobody will be coming out this way.', // NEW
  'Bricks. Someone wrote a date on one, then rubbed it out.', // NEW
];

// It opens onto nothing at all.
export const NOTHING = [
  'Nothing. Not dark. Nothing.', // NEW
  'Cold air comes out. It smells of nothing at all.', // NEW
  'There is no floor. There is no anything.', // NEW
  'The door opens onto nothing. It seems to have been expecting you.', // NEW
  'Nothing in there. You would remember if there had been.', // NEW
];

// Behind the door, another door. Then another. The last one is too small to matter.
export const ANOTHER = [
  'Behind the door, another door. Smaller.', // NEW
  'Another door. It is the same door, only less of it.', // NEW
  'A second door, just behind the first. Shy, perhaps.', // NEW
  'Another door. Someone was very worried about draughts.', // NEW
  'Behind the door there is a smaller door. Naturally.', // NEW
];
export const ANOTHER_DEEPER = [
  'And another. Smaller still.', // NEW
  'Another one. You are going to have to crouch soon.', // NEW
  'A third door. This one is about the size of a cupboard.', // NEW
  'Smaller again. It is going somewhere, slowly.', // NEW
  'Another door. It looks embarrassed about it.', // NEW
];
export const ANOTHER_LAST = [
  'The last door is the size of a book. It is locked.', // NEW
  'A tiny door. Locked. Of course it is.', // NEW
  'The smallest door is locked. Whoever lives there is not receiving.', // NEW
  'Locked. You could not have fitted anyway.', // NEW
  'The little door has a little lock. It works.', // NEW
];

// The one door a day that opens onto the hallway.
export const HALLWAY = [
  'A corridor. Pale tiles, a hum, and an EXIT sign that says 0.', // NEW (bible: tiled floors, buzzing lights, a yellow EXIT sign)
  'The hallway. You were not due until later.', // NEW
  'Tiles. Light. A yellow sign: 0. The walk is open early today.', // NEW
  'It is the hallway. It hums, as if it knows the way.', // NEW
  'The hallway, behind an ordinary front door. It does not look surprised.', // NEW
];
// After it has shut itself, that door is paint.
export const HALLWAY_AFTER = [
  'Paint. It was not paint a moment ago.', // NEW
  'The handle is paint now. Best not to mention it.', // NEW
  'A painted door. You are sure it hummed.', // NEW
  'Flat wall. The paint is quite dry. It has always been quite dry.', // NEW
  'Paint. Whatever was here has gone back to where it goes.', // NEW
];
// What the sign in that corridor reads.
export const HALLWAY_SIGN = { exit: 'EXIT', count: '0' }; // bible (a yellow EXIT sign counting up)

// A tiny room with one chair facing the wall.
export const CHAIR = [
  'A small room. One chair, facing the wall.', // NEW
  'One chair, facing the wall. Somebody sat there a long time. Not now.', // NEW
  'A chair facing a bare wall. That seems to be the point.', // NEW
  'The chair has been turned to the wall, as if it is in trouble.', // NEW
  'A room the size of a wardrobe, and a chair. The seat is still warm.', // NEW
];

// A door that opens a crack when you are not looking (and is shut when you are).
export const EYES = [
  'Locked. You could have sworn it was open.', // NEW
  'Locked. Something on the other side steps back.', // NEW
  'Shut. It has always been shut, the door would like you to know.', // NEW
  'Locked. The letter slot closes, just as you look.', // NEW
  'Locked. Behind it, somebody is trying very hard not to laugh.', // NEW
];

// The Okafor house, and any house with no curtains: not locked, and stripped bare.
export const EMPTY = [
  'Not locked. Nothing inside. Pale squares where the pictures hung.', // NEW (Draft 3: the curtains are gone)
  'The room has been stripped to the walls. Even the nails are gone.', // NEW
  'Empty. Someone has swept up very thoroughly.', // NEW
  'Pale rectangles on the wall, where the pictures were.', // NEW
  'Empty. It smells of fresh paint and nothing else.', // NEW
];

// Somebody answers a knock: the door opens a hand's width on darkness. `eye`: an eye shows in
// the gap. `talk`: after the lines, a real conversation starts (a nervous citizen).
export const ANSWERS_SPEAKER = 'Someone inside'; // NEW
export const ANSWERS = [
  { eye: true, lines: ['Yes?', 'No. Not today, thank you.'] }, // NEW
  { eye: false, lines: ['We have already walked.', 'All of us. Every one of us.'] }, // NEW
  { eye: true, lines: ['Are you from the Centre?', 'Oh. Then no.'] }, // NEW
  { eye: false, lines: ['Shh. The baby is asleep.', 'There is no baby. Please go away.'] }, // NEW
  { eye: true, lines: ['Is it morning already?', 'Thank you. I will tell the others.'] }, // NEW
  { eye: false, lines: ['Sharp eyes keep us safe.', 'Now you say it. Good.'] }, // Draft 3 (the chant), then NEW
  { eye: true, lines: ['Nobody lives here.', 'I am only minding it.'] }, // NEW
  { eye: true, talk: true, lines: ['Wait. Are you alone? Quickly, then.'] }, // NEW
];
// Knocking again once somebody has already answered.
export const KNOCK_AGAIN = [
  'Nobody answers now. Somebody is standing very still behind the door.', // NEW
  'No answer. They said what they had to say.', // NEW
  'Nothing. The letter slot rattles, from the inside.', // NEW
  'No answer. A chair scrapes, then stops.', // NEW
  'Nobody comes. Someone inside whispers your knock back to you.', // NEW
];

// The double doors of the Civic Wellness Centre. They never open. Very polite.
export const WELLNESS = [
  'Closed. Visiting is not necessary. Everyone inside is resting.', // NEW
  'The doors do not open from this side. Thank you for your patience.', // NEW
  'No handle on this side. That is for your comfort.', // NEW
  'The doors are cool and very clean. They will open when it is your turn.', // NEW
  'Locked. Thank you for your interest in wellness.', // NEW
  'Closed. A small light above the door blinks, pleased to see you.', // NEW
];

// The labels offered when you look at a door.
export const LABELS = {
  try: 'Try the door', // NEW
  knock: 'Knock', // NEW
  knockAgain: 'Knock again', // NEW
  shut: 'Shut the door', // NEW
  next: 'Open the next door', // NEW
};
