// Low down: what people leave for each other below the knee, where nobody in this city looks.
// Every word a player can read there. Positions are in src/scenes/props/lowDown.js.
//
// Every line is NEW (written for the game from the bible: the hidden differences in the hallway
// sit between the knee and the eye, so nobody ever looks below the knee). The author should
// review it. Voice: short, dry, a little wrong. Nothing explains anything.
//
// Two trails, for somebody who keeps crawling:
//   chalk, in a child's hand: from home, past the bronze man, up the north road, to the wall
//   stencilled, white and neat: from the square, along the south road, into the old station
// `mark` is what is drawn on the ground or the wall itself, if it is words.
// `bait`: freshly painted and too neat. Reading it is noticed.
// `days`: lines that change with the day (Monday first). `seen`: lines for a player who has
// already reached that ending in an earlier life (ids from src/data/endings.js).

// The prompt for each kind of thing (the game's own voice).
export const LOW_LABELS = {
  chalk: 'Look at the chalk', // NEW
  words: 'Read the words', // NEW
  scratch: 'Look at the scratches', // NEW
  drawing: 'Look at the drawing', // NEW
  buttons: 'Look at the buttons', // NEW
  wristband: 'Pick up the wristband', // NEW
  coins: 'Look at the coins', // NEW
  worn: 'Look at the worn paint', // NEW
  paint: 'Read the white paint', // NEW
};

export const LOW_DOWN = {
  // --- The chalk trail ---------------------------------------------------------------------------
  homeArrow: {
    label: 'chalk',
    title: 'IN CHALK', // NEW
    lines: ['A small chalk arrow, pointing up the street.', 'It is drawn at the height of a hand on the ground.'], // NEW
  },
  squareArrow: {
    label: 'chalk',
    title: 'IN CHALK', // NEW
    lines: ['Another arrow, behind the bronze man.', 'From up there, his feet hide it.'], // NEW
  },
  initials: {
    label: 'scratch',
    title: 'SCRATCHED INTO THE STONE', // NEW
    mark: 'A.K. + M.O.', // NEW
    lines: ['Two sets of initials, in the plinth\'s shadow.', 'The second set has been scratched out, and then scratched back in.'], // NEW
  },
  dontLook: {
    label: 'chalk',
    title: 'IN CHALK', // NEW
    mark: "THEY DON'T LOOK DOWN HERE", // NEW
    lines: ["THEY DON'T LOOK DOWN HERE"], // NEW
    days: [
      ["THEY DON'T LOOK DOWN HERE"], // NEW
      ["THEY DON'T LOOK DOWN HERE", 'Somebody has gone over it again in fresh chalk.'], // NEW
      ["THEY DON'T LOOK DOWN HERE", 'A second hand has underlined DOWN.'], // NEW
    ],
  },
  half1: {
    label: 'words',
    title: 'IN CHALK, VERY SMALL', // NEW
    mark: 'IF YOU CAN READ THIS', // NEW
    lines: ['IF YOU CAN READ THIS...', 'The line of chalk runs off toward the north road.'], // NEW
    seen: {
      any: ['IF YOU CAN READ THIS...', 'Underneath, in different chalk: AGAIN?'], // NEW
    },
  },
  streetArrow: {
    label: 'chalk',
    title: 'IN CHALK', // NEW
    lines: ['An arrow, half rubbed out by a shoe.', 'Somebody drew it back in, a little to one side.'], // NEW
  },
  buttons: {
    label: 'buttons',
    title: 'BUTTONS', // NEW
    lines: ['Seven coat buttons in a row against the wall, all different.', 'Each one has been pressed into the gap between two slabs.'], // NEW
  },
  wristband: {
    label: 'wristband',
    title: 'A WRISTBAND', // NEW
    lines: ['A plastic wristband in the grass. A small light on it still blinks.', 'It has a number on it, and no name. You put it back where it was.'], // NEW
    sound: 'blip',
  },
  half2: {
    label: 'words',
    title: 'IN CHALK, VERY SMALL', // NEW
    mark: 'YOU ARE ALREADY LOWER THAN THEY LOOK', // NEW
    lines: ['...YOU ARE ALREADY LOWER THAN THEY LOOK.'], // NEW
  },
  roadArrow: {
    label: 'chalk',
    title: 'IN CHALK', // NEW
    lines: ['An arrow at the very edge of the road, pointing east.', 'The road sweeper has gone round it.'], // NEW
  },
  drawing: {
    label: 'drawing',
    title: 'A DRAWING', // NEW
    lines: ['A child\'s drawing in chalk, on the bottom of the wall.', 'A long wall. Under it, a small person on hands and knees.', 'On the other side, a tree. Just a tree.'], // NEW
  },
  half3: {
    label: 'words',
    title: 'IN CHALK, VERY SMALL', // NEW
    mark: 'KEEP TO THE ARROWS', // NEW
    lines: ['...KEEP TO THE ARROWS, NOT THE PAINT.'], // NEW
  },
  avenueArrow: {
    label: 'chalk',
    title: 'IN CHALK', // NEW
    lines: ['An arrow across the mouth of the avenue.', 'It has been drawn very fast.'], // NEW
  },
  coins: {
    label: 'coins',
    title: 'COINS', // NEW
    lines: ['Three coins pushed into a crack, standing on their edges.', 'Nobody has taken them.'], // NEW
    days: [
      ['Three coins pushed into a crack, standing on their edges.', 'Nobody has taken them.'], // NEW
      ['Three coins in the crack. One of them is lying flat today.'], // NEW
      ['Four coins in the crack now.', 'The new one is still bright.'], // NEW
    ],
  },
  nestedDoors: {
    label: 'drawing',
    title: 'IN CHALK', // NEW
    lines: ['A chalk door, with a smaller door drawn inside it.', 'And a smaller one inside that. And inside that.', 'The last one is too small to draw. Somebody tried.'], // NEW
  },
  half4: {
    label: 'words',
    title: 'IN CHALK, VERY SMALL', // NEW
    mark: 'THE WALL IS NOT FINISHED', // NEW
    lines: ['...THE WALL IS NOT FINISHED...'], // NEW
  },
  groundArrow: {
    label: 'chalk',
    title: 'IN CHALK', // NEW
    lines: ['An arrow scratched into the dirt with a stick.', 'It points at the barrier, at the place where it has been pulled aside.'], // NEW
  },
  half5: {
    label: 'words',
    title: 'IN CHALK, VERY SMALL', // NEW
    mark: 'AT THE BOTTOM, AFTER DARK', // NEW
    lines: ['...AT THE BOTTOM, AFTER DARK.'], // NEW
  },
  lastMark: {
    label: 'drawing',
    title: 'IN CHALK', // NEW
    lines: ['A small chalk figure on its hands and knees, facing the wall.', 'Its head is already under the edge of the tarpaulin.'], // NEW
    seen: {
      under: ['The small chalk figure, facing the wall.', 'There is a second one beside it now. It looks a lot like you.'], // NEW
    },
  },
  kioskWorn: {
    label: 'worn',
    title: 'THE KIOSK', // NEW
    lines: ['At the bottom of the kiosk the paint is worn through in one patch,', 'as if a lot of people had knelt here to tie a shoe.'], // NEW
  },

  // --- The white paint, stencilled -----------------------------------------------------------------
  squareStencil: {
    label: 'paint',
    title: 'IN WHITE PAINT', // NEW
    mark: 'THIS WAY OUT', // NEW
    lines: ['THIS WAY OUT', 'Stencilled. Every letter exactly the same height.'], // NEW
  },
  roadStencil: {
    label: 'paint',
    title: 'IN WHITE PAINT', // NEW
    lines: ['A white arrow, stencilled, pointing west.', 'There is no chalk anywhere near it.'], // NEW
  },
  notFar: {
    label: 'paint',
    title: 'IN WHITE PAINT', // NEW
    mark: 'NOT FAR NOW', // NEW
    lines: ['NOT FAR NOW', 'The paint is still tacky. Some of it comes off on your fingers.'], // NEW
    bait: true,
  },
  forecourtStencil: {
    label: 'paint',
    title: 'IN WHITE PAINT', // NEW
    lines: ['A white arrow, pointing into the station.', 'Somebody has swept all round it.'], // NEW
  },
  follow: {
    label: 'paint',
    title: 'IN WHITE PAINT', // NEW
    mark: 'THEY WILL NOT FOLLOW YOU HERE', // NEW
    lines: ['THEY WILL NOT FOLLOW YOU HERE', 'The letters are very neat. The tiles under them are new.'], // NEW
    seen: {
      lost: ['THEY WILL NOT FOLLOW YOU HERE', 'You have read this before. You do not remember when.'], // NEW
    },
  },

  // --- Bait ----------------------------------------------------------------------------------------
  wellDone: {
    label: 'paint',
    title: 'IN WHITE PAINT', // NEW
    mark: 'WELL DONE FOR LOOKING DOWN', // NEW
    lines: ['WELL DONE FOR LOOKING DOWN', 'It was not here yesterday. The paint is still wet.'], // NEW
    bait: true,
  },
  restHere: {
    label: 'paint',
    title: 'IN WHITE PAINT', // NEW
    mark: 'REST HERE', // NEW
    lines: ['REST HERE', 'An arrow under it points at the grey door. The paint is fresh.'], // NEW
    bait: true,
  },
};

// These count as noticed things too, beside THINGS in src/data/world.js.
export const LOW_THINGS = [
  { id: 'lowDown', name: 'Below the knee', text: 'People leave things down there. Nobody looks.' }, // NEW
  { id: 'lowTrail', name: 'The chalk trail', text: 'Somebody keeps drawing it back in.' }, // NEW
  { id: 'lowLure', name: 'The white paint', text: 'Very neat. It points the other way.' }, // NEW
];
