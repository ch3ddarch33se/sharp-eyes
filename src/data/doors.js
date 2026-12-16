// What the front doors of the city say when you try them (src/scenes/props/cityDoors.js).
//
// Where each line comes from is written beside it:
//   Draft 3 / brief / bible   the story documents, word for word
//   NEW                       written for the game: to review
//
// A door that opens onto something (paint, brick, nothing...) walks through its own list in
// order, starting somewhere different for every door. A door you knock on plays its own little
// scene (SCENES below). Keep lines short (under 90 characters), dry and polite. Nobody explains.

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

// The one door a day that opens onto the hallway.
export const HALLWAY = [
  'A corridor. Pale tiles, a hum, and an EXIT sign that says 0.', // NEW (bible: tiled floors, buzzing lights, a yellow EXIT sign)
  'The hallway. Here, of all places.', // NEW
  'Tiles. Light. A yellow sign: 0. It looks open. It always looks open.', // NEW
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

// The Okafor house, and any house with no curtains: not locked, and stripped bare.
export const EMPTY = [
  'Not locked. Nothing inside. Pale squares where the pictures hung.', // NEW (Draft 3: the curtains are gone)
  'The room has been stripped to the walls. Even the nails are gone.', // NEW
  'Empty. Someone has swept up very thoroughly.', // NEW
  'Pale rectangles on the wall, where the pictures were.', // NEW
  'Empty. It smells of fresh paint and nothing else.', // NEW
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
  tooLow: 'The next door is very low', // NEW
};

// The day after: a house you were told a secret in has been bricked up behind its door.
export const BRICK_WET = [
  'Bricks, right behind the door. The mortar is still wet.', // NEW
  'Bricks. Somebody has painted the frame. It is still wet.', // NEW
  'A brick wall. Yesterday there was a hall here, and a coat stand.', // NEW
  'Fresh bricks. A wet handprint on one, wiped off on the next.', // NEW
  'Bricks. The paint smell is very strong. It was a nice hall.', // NEW
];
// The day after someone took you for the Centre: they have gone, very tidily.
export const EMPTY_AFTER = [
  'Not locked. Empty. Two clean squares in the dust where suitcases stood.', // NEW
  'Empty. A child\'s drawing of a door is taped to the wall. Only that.', // NEW
  'Nobody. The kettle is still a little warm.', // NEW
  'Empty. The floor has been mopped. It is still drying.', // NEW
  'Empty. A coat hook, and on the floor below it, nothing.', // NEW
];

// Who speaks through a door, when the scene does not say.
export const ANSWERS_SPEAKER = 'Someone inside'; // NEW

// --- Behind every door you knock on, one thing all day: a household or an oddity ---
//
// Each scene is played a beat at a time, one beat a knock. The last beat is where it rests,
// and it stays there however often you knock. A later beat never takes back an earlier one.
//   door     'knock': nobody opens   'open': somebody opens a hand's width   'eyes': the door
//            that opens a crack when you look away
//   home     a household: they go out on a weekday morning and are asleep after ten at night
//   label    'try' offers "Try the door" first, 'knock' (the default) offers "Knock"
//   speaker  who is talking through the door (ANSWERS_SPEAKER if not given)
// A beat:
//   say      what you notice        speak   what is said through the door (a line or a list)
//   see      'crack' the door opens a hand's width, 'eye' an eye in the gap, 'chain' a chain
//            across the gap, 'hand' fingers round the edge, 'light' under the door, 'shadow'
//            feet in that light, 'flap' eyes at the letter flap (space between several)
//   sound    from inside (drip, click, whisper, thud, paper...)   echo   your knock, back
//   lock     'chain' or 'barred': from here on the door is held     light  'off': it goes out
//   who      'in' somebody is home, 'none' nobody is                talk   a conversation starts
//   mark     remembered for tomorrow: 'secret' (bricked up), 'centre' (gone)
export const SCENES = [
  { id: 'slogan', door: 'open', home: true, beats: [
    { see: 'crack eye', who: 'in', speak: 'Sharp eyes keep us safe.' }, // Draft 3 (the chant)
    { see: 'crack eye', speak: 'Sharp eyes keep us safe.', say: 'Exactly the same. Even the little pause.' }, // NEW
    { see: 'crack chain eye', lock: 'chain', speak: 'Sharp eyes keep us safe?', say: 'This time it sounds like a question.' }, // NEW
    { say: 'No answer. Behind the door, somebody is still saying it, very quietly.', sound: 'whisper' }, // NEW
  ] },
  { id: 'eyecolour', door: 'open', home: true, beats: [
    { see: 'crack', who: 'in', speak: 'Before I open. What colour are your eyes?' }, // NEW
    { see: 'crack eye', speak: ['Say it again. Slowly.', 'Hm. Were they that colour yesterday?'] }, // NEW
    { see: 'crack chain eye', lock: 'chain', speak: 'You blink a lot. Come back when you blink less.' }, // NEW
    { say: 'No answer. An eye stays pressed to the peephole, not blinking.' }, // NEW
  ] },
  { id: 'child', door: 'knock', home: true, stays: true, speaker: 'A small voice', beats: [ // NEW (speaker)
    { who: 'in', speak: 'I\'m not allowed to open the door.' }, // NEW
    { see: 'flap', speak: 'I\'m not allowed to say who isn\'t home, either.' }, // NEW
    { speak: 'If somebody knocks three times I have to count to a hundred.' }, // NEW
    { say: 'From behind the door, very slowly: forty-one. Forty-two.' }, // NEW
  ] },
  { id: 'party', door: 'knock', home: true, beats: [
    { see: 'light', who: 'in', sound: 'click', say: 'Music and voices inside. At your knock, all of it stops at once.' }, // NEW
    { see: 'light', light: 'off', say: 'Silence. The light under the door goes out.' }, // NEW
    { say: 'Somebody giggles and is hushed.' }, // NEW
    { say: 'Nothing. A whole party, holding its breath.' }, // NEW
  ] },
  { id: 'centre', door: 'open', home: true, beats: [
    { see: 'crack eye', who: 'in', speak: ['Oh. You are early.', 'We are ready. We packed last night.'] }, // NEW
    { see: 'crack eye', speak: 'Is it all of us, or only me?' }, // NEW
    { see: 'crack hand', mark: 'centre', speak: 'Please. My mother has done nothing. She only looks out of windows.' }, // NEW
    { say: 'No answer. Inside, suitcases are being dragged to the door.', sound: 'thud' }, // NEW
  ] },
  { id: 'echo', door: 'knock', beats: [
    { echo: true, say: 'A second after your knock, the same knock. From inside.' }, // NEW
    { echo: true, say: 'Your knock comes back again. It has your rhythm exactly.' }, // NEW
    { echo: true, say: 'This time the knock from inside is a little early.' }, // NEW
    { echo: true, say: 'From inside, a knock. It is waiting for you to answer.' }, // NEW
  ] },
  { id: 'barricade', door: 'knock', home: true, beats: [
    { see: 'light shadow', who: 'in', say: 'Footsteps run to the door and stop.' }, // NEW
    { lock: 'barred', sound: 'thud', say: 'Something heavy is dragged across the floor. A chair, against the door.' }, // NEW
    { say: 'The chair is still against the door. Somebody is sitting on it.' }, // NEW
  ] },
  { id: 'television', door: 'knock', home: true, beats: [
    { see: 'light', who: 'in', say: 'Nobody answers. The television inside is turned down.' }, // NEW
    { say: 'Turned down further. Somebody is listening to you listen.' }, // NEW
    { see: 'light', light: 'off', sound: 'click', say: 'The television goes off, and the light with it.' }, // NEW
    { say: 'Nobody answers. Somebody inside is being very still.' }, // NEW
  ] },
  { id: 'hollow', door: 'knock', beats: [
    { who: 'none', say: 'Your knock sounds big, the way it does in an empty house.' }, // NEW
    { say: 'Nobody. The letter flap is taped shut from the inside.' }, // NEW
    { say: 'Nothing. The house is waiting for whoever comes next.' }, // NEW
  ] },
  { id: 'tap', door: 'knock', home: true, label: 'try', beats: [
    { who: 'in', sound: 'drip', say: 'Locked. Inside, somebody turns off a tap.' }, // NEW
    { sound: 'drip', say: 'The tap goes back on, as if to cover a sound.' }, // NEW
    { sound: 'drip', say: 'The tap runs and runs.' }, // NEW
    { say: 'Locked. The tap is still running.' }, // NEW
  ] },
  { id: 'chains', door: 'knock', home: true, label: 'try', beats: [
    { who: 'in', lock: 'chain', sound: 'click', say: 'Locked. Somebody puts the chain on, very gently.' }, // NEW
    { sound: 'click', say: 'A second chain. Then a bolt.' }, // NEW
    { sound: 'click', say: 'A third bolt, near the floor.' }, // NEW
    { say: 'Locked, chained and bolted. Very safe in there.' }, // NEW
  ] },
  { id: 'breath', door: 'knock', home: true, label: 'try', beats: [
    { who: 'in', sound: 'whisper', say: 'Locked. On the other side, someone breathes in and holds it.' }, // NEW
    { say: 'Still holding it.' }, // NEW
    { sound: 'whisper', say: 'A long, slow breath out, through the keyhole.' }, // NEW
    { say: 'Locked. Breathing, very close to the wood.' }, // NEW
  ] },
  { id: 'radio', door: 'knock', home: true, beats: [
    { who: 'in', sound: 'click', say: 'A radio inside goes quiet.' }, // NEW
    { say: 'The radio comes back on, very low. The slogan, read slowly, over and over.' }, // NEW
    { say: 'Somebody turns it up, so you can hear it properly.' }, // NEW
    { say: 'The radio murmurs on. Nobody comes.' }, // NEW
  ] },
  { id: 'handle', door: 'knock', home: true, label: 'try', beats: [
    { who: 'in', say: 'Locked. The handle is warm, as if someone was holding it from inside.' }, // NEW
    { say: 'The handle moves a little in your hand. Not from your side.' }, // NEW
    { say: 'Somebody is holding the handle very tightly.' }, // NEW
    { say: 'Locked. The handle will not move at all now.' }, // NEW
  ] },
  { id: 'counting', door: 'knock', home: true, beats: [
    { who: 'in', sound: 'whisper', say: 'Somebody inside is counting under their breath.' }, // NEW
    { say: 'At your knock they lose their place, and start again from one.' }, // NEW
    { say: 'Louder now. They will not lose their place again.' }, // NEW
    { say: 'Counting, steady and patient. They are past four hundred.' }, // NEW
  ] },
  { id: 'practice', door: 'open', home: true, beats: [
    { see: 'crack eye', who: 'in', speak: 'Good morning! No. Good morning!' }, // NEW
    { see: 'crack eye', speak: 'Does this look like a happy face? Be honest.' }, // NEW
    { see: 'crack chain', lock: 'chain', speak: 'Thank you. I will practise it before the Walk.' }, // NEW
    { say: 'Inside, somebody says good morning to a mirror, again and again.' }, // NEW
  ] },
  { id: 'minding', door: 'open', home: true, beats: [
    { see: 'crack eye', who: 'in', speak: ['Nobody lives here.', 'I am only minding it.'] }, // NEW
    { see: 'crack eye', speak: 'They will be back. They said they would be back.' }, // NEW
    { see: 'crack chain', lock: 'chain', speak: 'Please stop knocking. They might hear it.' }, // NEW
    { say: 'No answer. Somebody is minding the house very quietly.' }, // NEW
  ] },
  { id: 'baby', door: 'open', home: true, stays: true, beats: [
    { see: 'crack', who: 'in', speak: 'Shh. The baby is asleep.' }, // NEW
    { see: 'crack eye', speak: 'There is no baby. Please go away.' }, // NEW
    { see: 'crack chain eye', lock: 'chain', speak: 'If anybody asks, there is a baby.' }, // NEW
    { say: 'No answer. Inside, somebody hums a lullaby to nobody.' }, // NEW
  ] },
  { id: 'walked', door: 'open', home: true, beats: [
    { see: 'crack', who: 'in', speak: ['We have already walked.', 'All of us. Every one of us.'] }, // NEW
    { see: 'crack eye', speak: 'Grandad too. He walked very well.' }, // NEW
    { see: 'crack chain', lock: 'chain', speak: 'He is resting now. He is fine.' }, // NEW
    { say: 'No answer. Somewhere inside, a chair is pushed in under a table.' }, // NEW
  ] },
  { id: 'others', door: 'open', home: true, beats: [
    { see: 'crack eye', who: 'in', speak: ['Is it morning already?', 'Thank you. I will tell the others.'] }, // NEW
    { see: 'crack eye', speak: 'The others say thank you as well.' }, // NEW
    { see: 'crack eye', speak: 'There are no others. I say it so the house feels full.' }, // NEW
    { say: 'No answer. Several voices inside, all of them the same voice.' }, // NEW
  ] },
  { id: 'secret', door: 'open', home: true, beats: [
    { see: 'crack eye', who: 'in', talk: true, mark: 'secret', speak: 'Wait. Are you alone? Quickly, then.' }, // NEW
    { see: 'crack chain', lock: 'chain', speak: 'I have said too much already. Do not come back.' }, // NEW
    { say: 'No answer. Somebody inside is moving furniture away from the walls.' }, // NEW
  ] },
  { id: 'lampposts', door: 'knock', home: true, beats: [
    { see: 'flap', who: 'in', speak: 'Do you count the lampposts too?' }, // NEW
    { see: 'flap', mark: 'secret', speak: 'There is one more every week. Do not tell me you have not seen it.' }, // NEW
    { sound: 'paper', say: 'The flap snaps shut. A note slides out: FORGET THAT.' }, // NEW
    { say: 'Nothing. The letter flap has been nailed shut from inside.' }, // NEW
  ] },
  { id: 'sorry', door: 'open', home: true, beats: [
    { see: 'crack eye', who: 'in', speak: 'I am very sorry. Whatever it was, I am sorry.' }, // NEW
    { see: 'crack eye', speak: 'Was it the bins? I will do the bins.' }, // NEW
    { see: 'crack chain', lock: 'chain', speak: 'Please write down that I was sorry.' }, // NEW
    { say: 'No answer. Somebody is writing something, and crossing it out.' }, // NEW
  ] },
  { id: 'hum', door: 'knock', beats: [
    { say: 'The whole door hums, as if there were a fridge inside it.' }, // NEW
    { say: 'The hum changes note when you knock.' }, // NEW
    { say: 'It hums your knock back to you, a little flat.' }, // NEW
    { say: 'The door hums quietly to itself.' }, // NEW
  ] },
  { id: 'scratch', door: 'knock', beats: [
    { see: 'light shadow', say: 'Something small scratches at the bottom of the door.' }, // NEW
    { say: 'The scratching stops. A dog would bark. This does not bark.' }, // NEW
    { see: 'light shadow', say: 'In the light under the door, a small shadow. It does not move.' }, // NEW
    { see: 'light shadow', say: 'The shadow under the door has not moved at all.' }, // NEW
  ] },
  { id: 'notes', door: 'knock', home: true, beats: [
    { who: 'in', sound: 'paper', say: 'A note is pushed out under the door: GO AWAY PLEASE.' }, // NEW
    { sound: 'paper', say: 'A second note: SORRY. GO AWAY PLEASE.' }, // NEW
    { sound: 'paper', say: 'A third note, very small: THANK YOU FOR UNDERSTANDING.' }, // NEW
    { say: 'No more notes. Inside, a pencil is being sharpened.' }, // NEW
  ] },
  { id: 'grandmother', door: 'open', home: true, stays: true, speaker: 'An old voice', beats: [ // NEW (speaker)
    { see: 'crack eye', who: 'in', speak: 'Is that you, dear? You are back early.' }, // NEW
    { see: 'crack eye', speak: 'No. You are not mine. Mine was taller.' }, // NEW
    { see: 'crack chain hand', lock: 'chain', speak: 'He went for a rest. They say he is very rested.' }, // NEW
    { say: 'No answer. An old voice sings to somebody who is not there.' }, // NEW
  ] },
  { id: 'lightsout', door: 'knock', home: true, beats: [
    { see: 'light', light: 'off', who: 'in', say: 'The light under the door goes out as you knock.' }, // NEW
    { say: 'Upstairs, a light goes out too.' }, // NEW
    { say: 'Every window in the house is dark now.' }, // NEW
    { say: 'Dark inside. Somebody is standing just behind the door.' }, // NEW
  ] },
  { id: 'shoes', door: 'open', home: true, beats: [
    { see: 'crack eye', who: 'in', speak: 'Shoes?' }, // NEW
    { see: 'crack eye', speak: 'Show me your shoes. Clean. Good.' }, // NEW
    { see: 'crack chain', lock: 'chain', speak: 'We do not open for dirty shoes. You understand.' }, // NEW
    { say: 'No answer. Somebody inside is scrubbing the floor by the door.' }, // NEW
  ] },
  { id: 'listening', door: 'knock', home: true, beats: [
    { see: 'light shadow', who: 'in', say: 'Nobody comes. Under the door, two feet, standing still.' }, // NEW
    { see: 'light shadow', say: 'The feet have not moved. Neither has the person on them.' }, // NEW
    { see: 'light shadow', say: 'They shift their weight. They are not going anywhere.' }, // NEW
    { see: 'light shadow', say: 'Still there. Listening to you decide.' }, // NEW
  ] },
  { id: 'watcher', door: 'eyes', beats: [
    { say: 'Locked. You could have sworn it was open.' }, // NEW
    { say: 'Shut. It has always been shut, the door would like you to know.' }, // NEW
    { who: 'in', say: 'Locked. Behind it, somebody is trying very hard not to laugh.' }, // NEW
    { say: 'Locked. Very, very locked.' }, // NEW
  ] },
  { id: 'stepback', door: 'eyes', beats: [
    { who: 'in', say: 'Locked. Something on the other side steps back.' }, // NEW
    { see: 'flap', say: 'Locked. The letter flap closes, just as you look.' }, // NEW
    { say: 'Locked. Every time you look away, it is a little less locked.' }, // NEW
    { say: 'Locked. It will stay that way while you are looking.' }, // NEW
  ] },
  { id: 'draught', door: 'eyes', beats: [
    { say: 'Locked. A draught from the gap, and then no gap.' }, // NEW
    { who: 'in', say: 'Locked. A soft laugh on the inside. A child, maybe.' }, // NEW
    { say: 'Behind you the door creaks. It is shut when you turn round.' }, // NEW
    { say: 'Shut. Watching you back.' }, // NEW
  ] },
];

// Only ever the day after: you asked once too often, and now there is a chain.
export const CHAINED = { id: 'chained', door: 'open', home: true, beats: [
  { see: 'crack chain', who: 'in', lock: 'chain', speak: 'You again.', say: 'A new chain, very shiny. The door opens exactly as far as it.' }, // NEW
  { see: 'crack chain eye', speak: 'We put that on because of you. It was not cheap.' }, // NEW
  { say: 'The chain stays on. Nobody comes to the door for you now.' }, // NEW
] };

// After ten at night, every household is asleep, whatever it was doing in the day.
export const NIGHT = { id: 'night', door: 'knock', beats: [
  { see: 'light', light: 'off', say: 'No answer. The light under the door goes out.' }, // NEW
  { say: 'Next door, a lamp goes out. Then the next. Then the next.' }, // NEW
  { say: 'The whole street is dark. Everybody is asleep. Everybody.' }, // NEW
] };

// A weekday morning: the household is on its way out and does not come to the door.
export const LEAVING = [
  'Keys, a coat, quick feet. The back door shuts. Nobody comes to this one.', // NEW
  'A voice inside: "Not now, we will be late." Then the back door.', // NEW
  'Somebody is tying shoes very fast on the other side. Then they are gone.', // NEW
  'A lunchbox snaps shut. Footsteps, out the back. Gone to work.', // NEW
  'Nobody comes. Through the flap, an empty row of coat hooks.', // NEW
];
export const LEFT = 'Nobody. They have gone out for the day.'; // NEW

// Knocking like a pest: the street notices.
export const PEST = [
  'Across the street, a curtain moves.', // NEW
  'Somewhere above you, a window shuts.', // NEW
  'A neighbour stops sweeping and watches you.', // NEW
  'Two curtains move at once, then are very still.', // NEW
];

// The nested doors: a door behind a smaller door, seven deep, painted like nesting dolls.
export const NESTED = {
  first: 'Behind the door, another door. Smaller, and painted red.', // NEW
  // As each inner door opens (the second to the seventh): better every time.
  open: [
    'Behind the red door, a yellow one. Smaller. It has a number: 5.', // NEW
    'A green door, smaller again. Someone painted tiny flowers on it, then stopped.', // NEW
    'A blue door, the height of your knees. It has a knocker the size of a ring.', // NEW
    'A purple door. You can hear the next one breathing. Or that is you.', // NEW
    'A pale door the size of a book. Number 1. The knocker is a pin.', // NEW
    'It opens. Warm light, and a tiny room, laid for a visitor exactly your size.', // NEW
  ],
  tooLow: 'The next door only comes up to your waist. You would have to crawl.', // NEW
  shut: 'It does not shut again. It has been waiting to be opened.', // NEW
};
// The painted numbers on the inner doors, outermost first.
export const NESTED_NUMBERS = ['6', '5', '4', '3', '2', '1']; // NEW
