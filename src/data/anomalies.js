// Planted anomalies: loose things that drift between loops (world canon, "Copying rule").
// Content only. Each entry names a `type` that src/scenes/props/anomalyFx.js knows how to
// show, plus where it goes. Doors (1-8), posters (1-6), lights (1-7) and cameras (1-6) are
// numbered from the start of the loop in the direction you are walking.
//
// `sight` is how close you have to be, in metres, to make the thing out. A loop's anomaly
// is put in place at the moment the loop begins, so it must sit further than its `sight`
// from where the player is then (tests/anomalies.test.js checks every entry).
// `trigger` (optional) makes it an event instead: it happens when the player comes within
// that many metres.
//
// `story: true` entries are never drawn at random.

export const ANOMALIES = [
  {
    id: 'hair',
    story: true,
    type: 'hair',
    door: 3,
    sight: 5,
    label: 'A hair near the third door, curled like a question mark',
  },
  {
    id: 'crookedFrame',
    story: true,
    type: 'crookedFrame',
    poster: 3,
    degrees: 2,
    sight: 5,
    label: 'A frame hanging two degrees crooked',
  },
  {
    id: 'looseHandle',
    story: true,
    type: 'looseHandle',
    door: 5,
    sight: 8,
    label: 'A loose door handle',
  },
  {
    // Not planted by anyone: the hallway's own offer (world canon, "Walkers").
    // Never drawn at random; the walk rules decide when it appears.
    id: 'falseExit',
    story: true,
    type: 'falseExit',
    sight: 11,
    label: 'A staircase up into daylight that was not there before',
  },

  // --- Random pool. All loose things. ---
  { id: 'hairFar', type: 'hair', door: 6, sight: 5, label: 'A hair near the sixth door' },
  { id: 'frameTilt4', type: 'crookedFrame', poster: 4, degrees: -8, sight: 10, label: 'A crooked frame on the left' },
  { id: 'frameTilt5', type: 'crookedFrame', poster: 5, degrees: 6, sight: 8.5, label: 'A crooked frame on the right' },
  { id: 'handle4', type: 'looseHandle', door: 4, sight: 8, label: 'A drooping handle on the fourth door' },
  { id: 'handle6', type: 'looseHandle', door: 6, sight: 8, label: 'A drooping handle on the sixth door' },
  { id: 'lightOut4', type: 'lightOut', light: 4, sight: 14, trigger: 8, label: 'A ceiling light that goes dark as you come near' },
  { id: 'cameraDroop4', type: 'cameraDroop', camera: 4, sight: 8, label: 'A camera hanging loose, pointing at the floor' },
  { id: 'cameraDroop5', type: 'cameraDroop', camera: 5, sight: 8, label: 'Another camera hanging loose' },
];

// (Tile colour is not an anomaly. It is built in, so it copies on every loop.)

export const ANOMALY_BY_ID = Object.fromEntries(ANOMALIES.map((a) => [a.id, a]));
export const RANDOM_POOL = ANOMALIES.filter((a) => !a.story);
