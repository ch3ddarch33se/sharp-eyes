// Every word of the market (src/scenes/town/market.js). All NEW, written for the game: to review.
// Short, dry, a bit funny, quietly wrong. Lists are shown in order, one more each time it is used.

export const SIGNS = {
  grocer: 'GROCER No. 1', // NEW
  cafe: 'CAFE', // NEW
  barber: 'BARBER', // NEW
  closed: ['MERGED WITH', 'GROCER No. 1'], // NEW
  closedOld: 'HATS · GLOVES · UMBRELLAS', // NEW: the old name, still on the board above
  scales: ['YOUR WEIGHT', '1 CREDIT'], // NEW
  percentile: ['KNOW YOUR', 'PERCENTILE', '1 CREDIT'], // NEW
  plaque: ['DRINKING FOUNTAIN', 'REMOVED UNDER TRIAL 0311', 'ERROR RATE UNCHANGED', 'APPROVED'], // NEW
  board: 'ODD JOBS', // NEW
  chart: ['THE HAIRCUT'], // NEW
  chartSmall: 'Short back and sides. Approved.', // NEW
  stalls: ['CABBAGES', 'ROPE', 'BUTTONS', 'CLOCKS', 'BRUSHES', 'FLOWERS'], // NEW
  flowersNote: 'WHITE ONLY', // NEW
  hours: '8 - 7', // NEW
  chalk: ['TODAY', 'TEA 2', 'BUN 3', 'TOMORROW', 'TEA'], // NEW: the cafe's board
};

export const SPEAKER = {
  grocer: 'Grocer', // NEW
  cafe: 'Cafe owner', // NEW
  barber: 'Barber', // NEW
  speaker: 'Loudspeaker', // NEW
  musician: 'Musician', // NEW
  stall: 'Stall keeper', // NEW
  machine: '', // NEW
};

export const LABELS = {
  grocerTalk: 'Talk to the grocer', // NEW
  grocerBuy: 'Buy something', // NEW
  grocerBell: 'Ring the bell on the counter', // NEW
  tins: 'Look at the tins', // NEW
  loaves: 'Look at the bread', // NEW
  crates: 'Look at the old crates', // NEW
  closed: 'Look through the glass', // NEW
  barberTalk: 'Talk to the barber', // NEW
  barberChair: 'Sit in the chair', // NEW
  chart: 'Look at the chart', // NEW
  mirror: 'Look at the pale patch on the wall', // NEW
  cafeTalk: 'Talk to the cafe owner', // NEW
  cafeBuy: 'Order something', // NEW
  sit: 'Sit down for a while', // NEW
  cups: 'Look at the cups', // NEW
  stall: 'Look at the stall', // NEW
  clocks: 'Look at the clocks', // NEW
  scales: 'Step on the scales (1 credit)', // NEW
  percentile: 'Put a credit in the machine', // NEW
  speaker: 'Listen to the loudspeaker', // NEW
  board: 'Read the job board', // NEW
  plinth: 'Read the brass notice', // NEW
  coin: 'Give the musician a coin', // NEW
  listen: 'Listen to the music', // NEW
  pigeons: 'Crumble a bun for the pigeons', // NEW
};

// --- The grocer ---
export const GROCER = {
  title: 'GROCER No. 1', // NEW
  lines: ['One of each. Saves you choosing.'], // NEW
  goods: [
    { id: 'bun', price: 3 },
    { id: 'apple', price: 2 },
    { id: 'seeds', price: 2 },
    { id: 'chalk', price: 2 },
    { id: 'torch', price: 12 },
    { id: 'paperCup', price: 1 },
  ],
  poor: 'Not enough credits', // NEW
  bought: [
    'Thank you. Same again tomorrow.', // NEW
    'There you are. I would wrap it, but the paper is rationed.', // NEW
    'Lovely. That is the third one of those today. All three were you.', // NEW
    'Pleasure. Mind how you go. Mind everything, really.', // NEW
  ],
  bell: [
    'The bell rings. The tins listen.', // NEW
    'Nobody comes. A clock somewhere disagrees with another clock.', // NEW
    'Ding. It is a very small bell for such a large silence.', // NEW
  ],
  tins: [
    'Tins. All the same tin. The label says FOOD, in a nice font.', // NEW
    'You count forty tins before you stop. They are lined up so straight it looks like one tin and a lot of mirrors.', // NEW
    'One tin is turned the wrong way round. On the back, the label says FOOD as well.', // NEW
  ],
  loaves: [
    'One kind of loaf. Brown, a sensible brown.', // NEW
    'Every loaf weighs the same. Somebody has written the weight on a card, and then underlined it.', // NEW
    'The loaf at the end has a thumbprint in it. Somebody squeezed it to see if it was real.', // NEW
  ],
  crates: [
    'Old apple crates. The names on the ends have been scratched out with a key.', // NEW
    'Under the scratches, if you tilt your head: BRAMLEY. RUSSET. PIPPIN. Something that started with Q.', // NEW
    'The bottom crate still has a name nobody could reach: LADY IN THE SNOW. It smells of nothing now.', // NEW
  ],
};

// --- The shop that has closed ---
export const CLOSED = [
  'In the window: hats on stands, every one a different colour. Green. Mustard. Blue. A red one with a feather. Nobody has moved them since.', // NEW
  'A card leans against the red hat: ONE OF A KIND. Somebody has added, in pencil, WAS.', // NEW
  'The shop goes back into the dark. A row of empty stands, waiting for heads.', // NEW
  'Your own reflection in the glass, over the hats. You look like you are wearing all of them.', // NEW
];

// --- The barber ---
export const BARBER = {
  chair: {
    price: 4,
    text: 'Snip. Snip. He talks you through it, since there is no mirror.', // NEW
    after: [
      'Done. You look like everybody else. He says that is the idea.', // NEW
      'Same as last time, he says. You did not know there was a last time.', // NEW
      'He brushes the hair off your neck. It is exactly the length of the hair on the floor from yesterday.', // NEW
    ],
    free: 'You have no money. "Haircuts are not optional," he says, kindly, and starts anyway.', // NEW
    empty: [
      'You sit. Without him, it is only a chair.', // NEW
      'The chair turns a little, by itself, toward where the mirror was.', // NEW
      'You sit and look at the pale patch on the wall for a while. It looks back about as much as a wall can.', // NEW
    ],
    again: 'He looks at your hair and shakes his head. "Nothing to cut. Come back tomorrow."', // NEW
  },
  chart: {
    title: 'THE HAIRCUT', // NEW
    lines: ['One drawing. A head from the side, a head from the back.', 'Short back and sides. Approved.', 'Under it, very small: there is no other haircut.'], // NEW
  },
  chartAgain: [
    'The drawing has no face. Haircuts do not need one.', // NEW
    'Somebody has given the head a tiny moustache in pencil, and somebody else has rubbed it out.', // NEW
  ],
  mirror: [
    'A pale rectangle on the wall, the size of a mirror. Four screw holes.', // NEW
    'The wallpaper is brighter where the mirror hung. It is the only part of the shop that has not faded.', // NEW
    'You stand where the mirror was and try to remember what you look like. You get most of it.', // NEW
  ],
};

// --- The cafe ---
export const CAFE = {
  title: 'CAFE', // NEW
  lines: ['Tea, or a bun. Or tea and a bun.'], // NEW
  goods: [
    { id: 'tea', price: 2 },
    { id: 'bun', price: 3 },
  ],
  bought: [
    'One tea. "I will put you down as a number," she says.', // NEW
    'There you go, love. Mind, it is hot. It is always hot.', // NEW
    'That is your second. You are nearly a regular. Regulars get the chipped cup.', // NEW
  ],
  sit: 'You sit at a small table and let the time go by.', // NEW
  closed: 'The chairs are up on the tables. You sit on the edge of one anyway. Nobody overhears anything.', // NEW
  overheard: [
    '"... and I said, it is a perfectly good door, and he said, it will be."', // NEW
    '"My sister got the 60th. Sixtieth! She has been insufferable since Tuesday."', // NEW
    '"Did you hear the box ringing last night?" "No." "Neither did I." They both stir their tea.', // NEW
    '"They have painted the crossing again." "What colour?" "The same. A bit more."', // NEW
    '"Number nine has not been in." "Since when?" "Since I stopped asking."', // NEW
    '"I like the new haircut." "It is the old haircut." "Then I like it again."', // NEW
    '"You cannot leave a cup on a hook forever." "She can. She does."', // NEW
    '"I turned back once, on the walk. Just once." Silence. "Joking," he says. Nobody laughs.', // NEW
  ],
  cups: [
    'A wall of hooks behind the counter. A cup on each, and a house number under each cup.', // NEW
    'Every cup is clean and turned the same way. Except one.', // NEW
  ],
  dusty: 'One cup is grey with dust. Nobody has drunk from it for a long time. The number under it: 2217.', // NEW
  dustyAgain: [
    'Number 2217. The dust on it is thick enough to write in. Nobody has.', // NEW
    'She dusts round it. You can see the clean ring on the hook where her cloth stops.', // NEW
    'Under the number, very small, somebody has written: milk, two sugars, extra hot.', // NEW
  ],
};

// --- The stalls --- (one line more each time; the last one stays)
export const STALLS = [
  [
    'Cabbages. Only cabbages. They are very good cabbages.', // NEW
    'Each cabbage is the size of the one next to it. The keeper turns one so it faces the same way as the others.', // NEW
    '"What else would I sell?" says the keeper. "Not cabbages?"', // NEW
  ],
  [
    'Rope, in neat coils. Grey rope, brown rope, and rope.', // NEW
    'A card: SOLD BY THE METRE. NOT FOR CLIMBING.', // NEW
    'One coil is much longer than the others. It is not for sale. "That one is mine," says nobody.', // NEW
  ],
  [
    'Buttons in jars, sorted by colour. The coloured jars are full. Nobody buys those.', // NEW
    'A card: COLOURED BUTTONS FOR COLLECTORS ONLY. The grey jar is nearly empty.', // NEW
    'You find a red button in the grey jar. Somebody hid it there. You leave it where it is.', // NEW
  ],
  null, // the clocks: see CLOCKS
  [
    'Brushes. Wide ones. Every bristle is white, even on the new ones.', // NEW
    'A card: FOR WALLS, DOORS, AND ANYTHING ELSE.', // NEW
    'The keeper says business is good. "Everybody is painting," she says. "Nobody knows why. It is lovely."', // NEW
  ],
  [
    'Flowers in buckets. Lilies, carnations, roses. All white.', // NEW
    'A card: WHITE ONLY. BY ARRANGEMENT. The arrangement is not explained.', // NEW
    'At the bottom of one bucket, under the stems: a yellow petal, very flat, as if somebody stood on it.', // NEW
  ],
];

export const CLOCKS = {
  different: [
    'Secondhand clocks. Every one shows a different time. None of them is now.', // NEW
    'A card: ALL WORKING. They are. They are just not agreeing.', // NEW
    'The keeper winds one and sets it to something random. "If they all said the same," he says, "who would need nine?"', // NEW
  ],
  same: [
    'Every clock on the stall shows the same time: seventeen minutes past four. They are all still ticking.', // NEW
    'The keeper is not looking at them. He is packing up, quicker than usual.', // NEW
    'Seventeen past four. Seventeen past four. Seventeen past four.', // NEW
  ],
  sameTime: '4:17', // NEW: what the face says, for the picture
};

// --- The machines ---
export const SCALES = {
  poor: 'It wants a credit. You do not have one. You stand on it anyway. Nothing happens, firmly.', // NEW
  card: [
    'A card drops out: WITHIN RANGE.', // NEW
    'A card drops out: WITHIN RANGE. THANK YOU FOR STANDING STILL.', // NEW
    'A card drops out: WITHIN RANGE. SAME AS LAST TIME.', // NEW
    'A card drops out: WITHIN RANGE. You lean on one foot and try again. WITHIN RANGE.', // NEW
  ],
};

export const PERCENTILE = {
  poor: 'It wants a credit. The slot looks at you, patiently.', // NEW
  title: 'YOUR PERCENTILE', // NEW
  // {n} is the number on the card.
  card: [
    '{n}TH PERCENTILE. YOU ARE VERY NEARLY AVERAGE.', // NEW
    '{n}TH PERCENTILE. MANY PEOPLE ARE WORSE. SOME OF THEM ARE CHILDREN.', // NEW
    '{n}TH PERCENTILE. YOUR FAMILY WILL BE RELIEVED.', // NEW
    '{n}TH PERCENTILE. THANK YOU FOR NOT STANDING OUT.', // NEW
    '{n}TH PERCENTILE. THIS CARD IS NOT AN OFFICIAL SCORE. IT IS VERY CLOSE.', // NEW
  ],
};

export const SPEAKER_LINES = {
  morning: [
    'Good morning. The market is open. Please queue in one line.', // NEW
    'Fresh today: cabbages. Fresh tomorrow: cabbages.', // NEW
    'A reminder: the daily walk is for everybody. Walk well.', // NEW
  ],
  day: [
    'Lost children may be collected from any official. Lost adults, also.', // NEW
    'Please do not feed the pigeons. The pigeons are fed.', // NEW
    'If you see something, say someone. The number is 2020.', // NEW
    'Today the weather is fine. Tomorrow the weather is expected to be fine.', // NEW
  ],
  evening: [
    'The market will close shortly. Thank you for shopping the same.', // NEW
    'Curfew is a kindness. Be home for it.', // NEW
  ],
  night: [
    'The loudspeaker hums. Nothing comes out of it but the hum.', // NEW
    'A click from the loudspeaker, as if somebody up there leaned on a switch and thought better of it.', // NEW
  ],
};

export const PLINTH = {
  title: 'BRASS NOTICE', // NEW
  lines: [
    'DRINKING FOUNTAIN.', // NEW
    'REMOVED UNDER TRIAL 0311, WATER POINTS.', // NEW
    'ERROR RATE UNCHANGED. APPROVED.', // NEW
    'REQUESTS FOR ITS RETURN: NONE.', // NEW
  ],
  again: [
    'The plinth is dry. A copper pipe stops a little way up, sealed with a cap.', // NEW
    'Low down on the stone, a small handprint, worn smooth. Somebody stood on their toes here.', // NEW
    'Somebody has scratched a very small 1 next to NONE, and somebody else has scratched it out again.', // NEW
  ],
};

export const MUSIC = {
  coin: [
    'He nods without stopping and changes the tune. Something a bit quicker.', // NEW
    'A new tune. You nearly know it. It has the shape of a song with the words taken out.', // NEW
    'He plays something slow. A woman with a basket stops, then remembers she is busy.', // NEW
    'He plays the first tune again, but backwards. It sounds almost the same. That is the joke.', // NEW
  ],
  poor: 'You have no coin. He plays on anyway. It is free to listen. So far.', // NEW
  quiet: 'He has stopped playing and is looking at his shoes. A grey coat is crossing the square.', // NEW
  listen: [
    'An old tune on an old fiddle. Nobody looks at him and everybody slows down.', // NEW
    'The tune goes up at the end, like a question. Nobody answers it.', // NEW
    'He is very good. His case has one coin in it, and it is his own, to start people off.', // NEW
  ],
};

export const PIGEONS = [
  'You crumble the bun. Pigeons come from nowhere, all exactly the same grey.', // NEW
  'The pigeons eat everything and look at you for more. One of them has a ring on its leg with a number.', // NEW
  'The pigeons queue. Nearly.', // NEW
];

// What the shoppers and stall keepers say when the player is near. Overheard, not spoken to the player.
export const MURMUR = [
  'One cabbage, please. No, the same one.', // NEW
  'Have you got the other kind? ... No. Of course.', // NEW
  'Is that clock right? ... Which one?', // NEW
  'White, please. For a birthday.', // NEW
  'Just the usual. Yes. The usual usual.', // NEW
];

export const PRICE = '{n} credits'; // NEW: beside each thing at a counter
