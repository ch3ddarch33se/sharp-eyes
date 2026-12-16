// The canal: every word a player can read or hear there. All NEW, written from clue 'leave.barge'
// (src/data/clues.js) and the wall in docs/world-bible.md. Lists are said one after another.

export const NOTICE = {
  plate: ['CANAL', 'NO SWIMMING', 'NO MOORING WITHOUT A NUMBER'], // NEW
  label: 'Read the canal notice', // NEW
  title: 'CANAL', // NEW
  lines: ['No swimming.', 'No fishing from the bridge.', 'No mooring without a number.', 'BY ORDER.'], // NEW
  again: [
    'The barge has no number. The barge has been here longer than the notice.', // NEW
    'Somebody has scratched out "from the bridge". The anglers took it as permission.', // NEW
    'The screws are rusted to the colour of the bolts on the wall.', // NEW
  ],
};

export const BARGE_NAME = 'STILL HERE'; // NEW: painted on the barge

export const BARGE = {
  ride: 'Hop on', // NEW
  ask: 'Ask about a ride', // NEW
  notYet: [
    'The bargee shakes their head. "Evenings. After six. The water is quieter."', // NEW
    '"Not now. People are looking." Nobody is looking.', // NEW
    '"Come back when the lamps are on. I like to see where I am not going."', // NEW
  ],
  night: '"Too late. Even I sleep. Officially I don\'t, but I do."', // NEW
  // The dark between getting on and getting off (io.wait): a few lines, one after another.
  wait: [
    'The engine coughs. The towpath slides away.', // NEW
    'The wall. The arch. Dark, and the water much louder in here.', // NEW
    'Something drips on your neck. Nobody steers. There is nothing to steer round.', // NEW
    'Light again. A towpath, poplars, a lamppost. Its sign says what they all say.', // NEW
  ],
  after: '"End of the line," says the bargee. "Same as the start of it." The barge goes back the way it came.', // NEW
  again: 'Under the wall, and out, and in again. It feels shorter the second time.', // NEW
};

export const STOVE = {
  label: 'Warm your hands at the stove', // NEW
  lines: [
    'A small iron stove with a kettle on it, ticking as it heats.', // NEW
    'The kettle is never quite boiling and never quite cold.', // NEW
    'Driftwood in the stove. Some of it was a sign once. You can read ...ORDER.', // NEW
  ],
};

export const FISH = {
  label: 'Look at the fish on the line', // NEW
  lines: [
    'Three small fish drying on a string. They look as if they know something.', // NEW
    'Four now. Or three and a sock.', // NEW
    'The fish face the same way. You could not say why that bothers you.', // NEW
  ],
};

export const ROD = {
  label: 'Try the bargee\'s line', // NEW
  catches: [
    'Nothing. The line goes back in.', // NEW
    'A boot. Left foot. You put it back; it was not finished.', // NEW
    'Nothing. The float bobs once, out of politeness.', // NEW
    'A yellow tile, smooth as soap. Somebody\'s floor, once.', // NEW
    'Weed, and a lot of it. The bargee says "Lovely" and means it.', // NEW
    'A wristband, cut clean through. The little light on it is off.', // NEW
  ],
};

export const DUCKS = {
  watch: 'Watch the ducks', // NEW
  feed: 'Throw them a bun', // NEW
  look: [
    'Ducks. They watch your hands, not your face.', // NEW
    'One duck has a ring on its leg with a number. The others do not.', // NEW
    'They paddle in a circle and come back to where they started, and seem pleased.', // NEW
  ],
  fed: [
    'They arrive at once, from nowhere, as if somebody called them.', // NEW
    'The bun is gone before it lands. They look at you for the next one.', // NEW
    'A swan comes too, decides you are not worth it, and goes.', // NEW
  ],
};

export const SKIM = {
  label: 'Skim a stone', // NEW
  hops: ['It sinks at once. One.', 'Two hops.', 'Three hops. Not bad.', 'Four hops!', 'Five. The ducks look up.', 'Six! It nearly reaches the reeds.', 'Seven. It goes into the reeds and something in there says "Oi".'], // NEW
  best: 'Your best is {n}.', // NEW
  record: 'That is your best yet.', // NEW
};

export const CHALK = {
  label: 'Look under the bridge', // NEW
  title: '', // NEW
  lines: [
    'Chalk, low on the stone under the bridge, where only a crouching person would see it.', // NEW
    'A row of small drawings of the same corridor. The same tiles, the same light.', // NEW
    'Each one is a little different. You have to look hard to see how.', // NEW
    'In the last one there is a door.', // NEW
  ],
  again: [
    'Somebody has gone over the door in the last drawing, more than once.', // NEW
    'The chalk is fresh. The rain cannot get under here.', // NEW
    'You count them again. One more than last time? No. The same. Probably.', // NEW
  ],
};

export const ARCH = {
  out: {
    label: 'Look at the arch', // NEW
    lines: [
      'The canal goes out under the wall here. Bars, stopping short of the water.', // NEW
      'It drips. It is darker in there than it should be in the daytime.', // NEW
      'Cold air comes out of it, and it smells exactly like the rest of the canal.', // NEW
    ],
  },
  in: {
    label: 'Look at the arch', // NEW
    lines: [
      'The canal comes in here, under the wall.', // NEW
      'The same bars. The same drip. Just the other way round.', // NEW
      'A paper boat comes through, upside down, and goes on past you toward the city.', // NEW
    ],
  },
};

export const BENCH = {
  label: 'Sit and look back at the city', // NEW
  lines: [
    'From here the whole city is nearly one colour.', // NEW
    'You can see the lampposts along Lower Road. From here, they are all looking at the water.', // NEW
    'The allotment hedge, and over it, nothing watching. The only place like that.', // NEW
    'The wall, at both ends. From here you can see it is the same wall.', // NEW
  ],
};

export const BUOY = {
  label: 'Read the lifebuoy', // NEW
  lines: [
    'LIFEBUOY. DO NOT REMOVE.', // NEW
    'Somebody has written IN CASE OF on it, and stopped.', // NEW
    'Nobody has ever thrown it. The rope is still in its plastic.', // NEW
  ],
};

export const POST = {
  plate: 'CITY 0', // NEW: the old milestone, both sides
  label: 'Read the milestone', // NEW
  lines: [
    'CITY 0. On the other side, also CITY 0.', // NEW
    'Somebody has scratched a 1 in front of one of the zeros. Somebody else has scratched it out.', // NEW
    'It is the oldest stone on the towpath. It has never been painted.', // NEW
  ],
};

export const BOAT = {
  label: 'Look at the rowing boat', // NEW
  lines: [
    'A rowing boat tied to the far bank. No oars.', // NEW
    'Rainwater in the bottom, and a single glove.', // NEW
    'Painted on the side: NOT FOR HIRE. NOT FOR ANYTHING.', // NEW
  ],
};

export const TROLLEY = {
  label: 'Look at the trolley in the water', // NEW
  lines: [
    'A shopping trolley, half in the canal, home at last.', // NEW
    'Weed has grown through it. It belongs to the canal now.', // NEW
    'There is a coin still in the slot. Nobody has wanted it enough.', // NEW
  ],
};

// Overheard from the people on the towpath.
export const ANGLER_SAYS = [
  'Nothing bites here. That is not why I come.', // NEW
  'Shh. Not you. The fish.', // NEW
  'Caught a tile once. Threw it back. Felt right.', // NEW
];
export const WALKER_SAYS = [
  'Oh.', // NEW
  'Huh. Thought it went on.', // NEW
  'Right. Of course.', // NEW
];
export const BARGEE_SAYS = [
  'Mind the plank. It minds you.', // NEW
  'I am not here, officially.', // NEW
  'Kettle\'s on. It is always on.', // NEW
];
