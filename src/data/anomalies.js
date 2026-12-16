// Planted anomalies: loose things that drift between loops (world canon, "Copying rule").
// Content only. Each entry names a `type` that src/scenes/props/anomalyFx.js knows how to
// show, plus where it goes. Doors (1-8), posters (1-6), lights (1-7) and cameras (1-6) are
// numbered from the start of the loop in the direction you are walking. Things added to the
// loop give `s`, metres along it, and `x`, metres to the walker's right of the middle (the
// walls are at -1.5 and 1.5; the walker comes past at +0.8, so solid things keep left).
// `label` is for the debug log; `missed` finishes the hint shown when the player walked
// past it ("You walked past ..."). Every `label` and `missed` is NEW (written for the game).
//
// A loop's anomaly is put in place while the player is in a connecting passage, round a
// corner from the main corridor. So it must not sit in the first or last few metres of the
// main corridor, which can be seen from there (tests/anomalies.test.js checks every entry).
// `trigger` (optional) makes it an event instead: it happens when the player comes within
// that many metres.
//
// `story: true` entries are never drawn at random.
//
// Some can kill (src/scenes/walk.js): the hand at the door if you come within its reach, the
// hole if you step in it, the thing on the ceiling if you walk under it, the steps behind you
// if you let them catch up, and the man if you are in his way.

export const ANOMALIES = [
  {
    id: 'hair',
    story: true,
    type: 'hair',
    door: 3,
    label: 'A hair near the third door, curled like a question mark',
    missed: 'a hair on the floor, curled like a question mark',
  },
  {
    id: 'crookedFrame',
    story: true,
    type: 'crookedFrame',
    poster: 3,
    degrees: 2,
    label: 'A frame hanging two degrees crooked',
    missed: 'a crooked picture frame',
  },
  {
    id: 'looseHandle',
    story: true,
    type: 'looseHandle',
    door: 5,
    label: 'A loose door handle',
    missed: 'a loose door handle',
  },
  {
    // Not planted by anyone: the hallway's own offer (world canon, "Walkers").
    // Never drawn at random; the walk rules decide when it appears.
    id: 'falseExit',
    story: true,
    type: 'falseExit',
    label: 'A staircase up into daylight that was not there before',
    missed: 'a staircase up into daylight',
  },

  // --- Random pool. All loose things. ---
  // Easy to see from the far end: something big, something that should not be here, or
  // something plainly wrong with what is.
  // The man in the grey coat, when he is not as he was in loop zero. He is not put in place
  // by anomalyFx.js: src/scenes/walk.js sets him off like this when the lap begins.
  { id: 'manTall', type: 'walker', variant: 'tall', label: 'The man in the grey coat is far too tall', missed: 'a man who was much too tall' },
  { id: 'manYellow', type: 'walker', variant: 'yellow', label: 'A different man, in a bright yellow coat', missed: 'a different man, in a yellow coat' },
  { id: 'manStares', type: 'walker', variant: 'stares', label: 'The man looks straight at you the whole way', missed: 'a man who never stopped looking at you' },
  { id: 'manRuns', type: 'walker', variant: 'runs', label: 'The man is running at you', missed: 'a man running straight at you' },
  { id: 'manStops', type: 'walker', variant: 'stops', label: 'The man has stopped in the middle and stands there, facing you', missed: 'a man standing still in the middle of the hallway' },
  { id: 'manBackwards', type: 'walker', variant: 'backwards', label: 'The man is walking backwards', missed: 'a man walking backwards' },

  { id: 'bloodPool', type: 'bloodPool', s: 11.0, x: -0.55, label: 'A pool of blood on the floor', missed: 'a pool of blood' },
  { id: 'penny', type: 'penny', s: 9.6, x: -0.05, label: 'A penny in the middle of the floor', missed: 'a penny on the floor' },
  { id: 'threeSigns', type: 'threeSigns', s: 10.8, label: 'Three more EXIT signs hanging in a row', missed: 'three EXIT signs hanging in a row' },
  { id: 'openDoor', type: 'openDoor', door: 4, degrees: 80, label: 'The fourth door standing wide open, black inside', missed: 'a door standing open' },
  { id: 'blueDoor', type: 'blueDoor', door: 3, label: 'The third door painted bright blue', missed: 'a blue door' },
  { id: 'tinyDoor', type: 'tinyDoor', s: 10.8, height: 0.55, label: 'A door 55 cm tall in the left wall', missed: 'a tiny door' },
  { id: 'chair', type: 'chair', s: 12.0, x: -0.55, label: 'A wooden chair standing alone', missed: 'a chair in the corridor' },
  { id: 'balloon', type: 'balloon', s: 11.5, x: -0.5, label: 'A balloon with a face, turning to watch', missed: 'a balloon with a face' },
  { id: 'teddy', type: 'teddy', s: 14.6, x: -1.25, label: 'A teddy bear against the wall, its head following you', missed: 'a teddy bear' },
  { id: 'suitcase', type: 'suitcase', s: 10.5, x: -0.45, label: 'An old suitcase standing in the corridor', missed: 'a suitcase' },
  { id: 'plant', type: 'plant', s: 17.6, x: -1.15, label: 'A tall potted plant against the left wall', missed: 'a potted plant' },
  { id: 'clock', type: 'clock', s: 14.4, label: 'A wall clock running backwards', missed: 'a clock running backwards' },
  { id: 'footprints', type: 'footprints', s: 10.8, label: 'Wet footprints that walk up the wall', missed: 'footprints going up the wall' },
  { id: 'lookUp', type: 'lookUp', s: 10.8, label: 'LOOK UP painted on the wall', missed: 'writing on the wall' },
  { id: 'giantPoster', type: 'giantPoster', poster: 4, label: 'A poster as tall as the wall', missed: 'a giant poster' },
  { id: 'hangingCamera', type: 'hangingCamera', camera: 4, label: 'A camera hanging on its cable at eye height', missed: 'a camera hanging off the ceiling' },
  { id: 'ceilingHole', type: 'ceilingHole', s: 11.25, x: -0.375, label: 'A missing ceiling panel, broken on the floor', missed: 'a hole in the ceiling' },
  { id: 'darkStretch', type: 'darkStretch', light: 4, label: 'Three ceiling lights out in a row', missed: 'the lights out' },
  { id: 'child', type: 'child', s: 12.0, x: -0.85, look: 3, notice: 3, label: 'A child facing the wall, who turns to look', missed: 'a child facing the wall' },
  // The second batch (all NEW): bigger, stranger, and some of them looking back.
  { id: 'doorAjar', type: 'doorAjar', door: 3, degrees: 25, label: 'The third door open a hand\'s width, still moving', missed: 'a door left open' },
  { id: 'fingers', type: 'fingers', door: 4, degrees: 10, y: 1.45, notice: 2, label: 'Fingers round the edge of a door open a crack', missed: 'fingers round a door' },
  { id: 'posterMissing', type: 'posterMissing', poster: 3, label: 'A poster gone, its torn corners still screwed to the wall', missed: 'a missing poster' },
  { id: 'posterEyes', type: 'posterEyes', poster: 4, label: 'A poster that is only a pair of eyes, watching', missed: 'a poster with eyes' },
  { id: 'moreLights', type: 'moreLights', s: 12.6, spread: 3, label: 'A dozen extra ceiling lights, some hanging by one end', missed: 'too many lights' },
  { id: 'redLights', type: 'redLights', light: 4, label: 'Three ceiling lights glowing red', missed: 'the lights turning red' },
  { id: 'floorPattern', type: 'floorPattern', s: 12.6, len: 7, label: 'A black and white checkerboard floor', missed: 'a checkerboard floor' },
  { id: 'wallPattern', type: 'wallPattern', s: 14.4, side: -1, len: 5, label: 'Dark green tiles in a herringbone on the left wall', missed: 'green tiles on the wall' },
  { id: 'bloodDrip', type: 'bloodDrip', s: 10.8, side: -1, label: 'Blood running down the wall from the ceiling', missed: 'blood running down the wall' },
  { id: 'eyes', type: 'eyes', s: 14.4, label: 'Black eyes all over the wall, watching you', missed: 'eyes on the wall' },
  { id: 'cameras', type: 'cameras', s: 14.4, side: 1, label: 'Nine cameras in a bunch, all turned to you', missed: 'nine cameras' },
  { id: 'handprints', type: 'handprints', s: 14.4, side: 1, label: 'Bloody handprints dragged along the wall', missed: 'handprints on the wall' },
  { id: 'floorHole', type: 'floorHole', s: 14.4, x: -0.74, label: 'A hole in the floor with no bottom', missed: 'a hole in the floor' },
  { id: 'facingWall', type: 'facingWall', s: 10.8, x: -1.12, notice: 1.5, label: 'Three people in grey facing the wall, who turn to look', missed: 'three people facing the wall' },
  { id: 'sidewaysDoor', type: 'sidewaysDoor', s: 10.8, y: 1.4, label: 'A door hung sideways, halfway up the wall', missed: 'a sideways door' },
  // lines: NEW. A warning about nothing; the floor is dry.
  { id: 'caution', type: 'caution', s: 12.0, x: -0.5, lines: ['CAUTION', 'DRY FLOOR'], label: 'A CAUTION sign standing in the corridor', missed: 'a caution sign' },
  { id: 'manyPosters', type: 'manyPosters', s: 14.4, label: 'The same poster nine times over on the right wall', missed: 'nine of the same poster' },

  // Hanging by one corner.
  { id: 'frameTilt4', type: 'crookedFrame', poster: 4, degrees: -25, label: 'A frame on the left hanging by one corner', missed: 'a crooked picture frame' },
  { id: 'frameTilt5', type: 'crookedFrame', poster: 5, degrees: 22, label: 'A frame on the right hanging by one corner', missed: 'a crooked picture frame' },

  // Small and subtle: for later days.
  { id: 'hairFar', type: 'hair', door: 6, label: 'A hair near the sixth door', missed: 'a hair on the floor' },
  { id: 'handle4', type: 'looseHandle', door: 4, label: 'A drooping handle on the fourth door', missed: 'a drooping door handle' },
  { id: 'handle6', type: 'looseHandle', door: 6, label: 'A drooping handle on the sixth door', missed: 'a drooping door handle' },
  { id: 'lightOut4', type: 'lightOut', light: 4, trigger: 8, label: 'A ceiling light that goes dark as you come near', missed: 'a light going out' },
  { id: 'cameraDroop4', type: 'cameraDroop', camera: 4, label: 'A camera hanging loose, pointing at the floor', missed: 'a camera pointing at the floor' },
  { id: 'cameraDroop5', type: 'cameraDroop', camera: 5, label: 'Another camera hanging loose', missed: 'a camera pointing at the floor' },

  // Things you only find by comparing it with EXIT 0: nothing is added to the corridor, or
  // only something small, or nothing you can see.
  { id: 'handleGone3', type: 'handleGone', door: 3, label: 'No handle on the third door', missed: 'a door with no handle' }, // NEW
  { id: 'handleGone5', type: 'handleGone', door: 5, label: 'No handle on the fifth door', missed: 'a door with no handle' }, // NEW
  { id: 'handleOther4', type: 'handleOther', door: 4, label: 'The handle is on the other side of the fourth door', missed: 'a door handle on the wrong side' }, // NEW
  { id: 'handleOther6', type: 'handleOther', door: 6, label: 'The handle is on the other side of the sixth door', missed: 'a door handle on the wrong side' }, // NEW
  { id: 'posterFlip3', type: 'posterFlip', poster: 3, label: 'A poster hung upside down', missed: 'an upside down poster' }, // NEW
  { id: 'posterFlip5', type: 'posterFlip', poster: 5, label: 'Another poster hung upside down', missed: 'an upside down poster' }, // NEW
  { id: 'posterEmpty4', type: 'posterEmpty', poster: 4, label: 'A frame with nothing in it', missed: 'an empty frame' }, // NEW
  { id: 'frameLow3', type: 'frameLow', poster: 3, drop: 0.45, label: 'A frame hung far too low', missed: 'a frame hung too low' }, // NEW
  { id: 'frameLow5', type: 'frameLow', poster: 5, drop: 0.45, label: 'Another frame hung far too low', missed: 'a frame hung too low' }, // NEW
  { id: 'cameraWall3', type: 'cameraWall', camera: 3, label: 'A camera turned to the wall', missed: 'a camera facing the wall' }, // NEW
  { id: 'cameraWall4', type: 'cameraWall', camera: 4, label: 'Another camera turned to the wall', missed: 'a camera facing the wall' }, // NEW
  { id: 'cameraGone4', type: 'cameraGone', camera: 4, label: 'One camera fewer', missed: 'a missing camera' }, // NEW
  { id: 'manLeft', type: 'walker', variant: 'left', label: 'The man keeps to the other side', missed: 'a man on the wrong side' }, // NEW
  { id: 'manBag', type: 'walker', variant: 'bag', label: 'The man is carrying a bag', missed: 'a man with a bag' }, // NEW
  { id: 'manShoes', type: 'walker', variant: 'shoes', label: 'The man is wearing red shoes', missed: 'a man in red shoes' }, // NEW
  { id: 'manBand', type: 'walker', variant: 'band', label: 'The man is wearing a band', missed: 'a man with a band' }, // NEW
  // Not one to look at: to listen to. They stop when you turn round.
  { id: 'stepsBehind', type: 'stepsBehind', from: 5, s: 13, label: 'Somebody else\'s footsteps, just after yours', missed: 'footsteps that were not yours' }, // NEW
  // Flat against the ceiling, above eye level, until somebody is under it.
  { id: 'crawler', type: 'crawler', s: 14.4, x: -0.35, label: 'Something long and thin holding on to the ceiling', missed: 'something on the ceiling' }, // NEW
];

// (Tile colour is not an anomaly. It is built in, so it copies on every loop.)

export const ANOMALY_BY_ID = Object.fromEntries(ANOMALIES.map((a) => [a.id, a]));
export const RANDOM_POOL = ANOMALIES.filter((a) => !a.story);
