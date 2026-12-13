// Planted anomalies: loose things that drift between loops (world canon, "Copying rule").
// Content only. Each entry names a `type` that src/scenes/props/anomalyFx.js knows how to
// show, plus where it goes. Doors and posters are numbered from the start of the corridor.
//
// `story: true` entries are used by the scripted loops in hallwayBeats.js and are never
// drawn at random. The rest form the random pool used after a reset.

export const ANOMALIES = [
  // --- Story anomalies (Draft 3) ---
  {
    id: 'hair',
    story: true,
    type: 'hair',
    door: 3,
    label: 'A hair near the third door, curled like a question mark',
  },
  {
    id: 'crookedFrame',
    story: true,
    type: 'crookedFrame',
    poster: 4,
    degrees: 2,
    label: 'A frame hanging two degrees crooked',
  },
  {
    id: 'looseHandle',
    story: true,
    type: 'looseHandle',
    door: 5,
    label: 'A loose door handle',
  },
  {
    // Not planted by anyone: the hallway's own offer (world canon, "Walkers").
    // Never drawn at random; the walk rules decide when it appears.
    id: 'falseExit',
    story: true,
    type: 'falseExit',
    label: 'A staircase up into daylight that was not there before',
  },

  // --- Random pool (after a reset). All loose things, all easier to spot than the story ones. ---
  { id: 'hairFar', type: 'hair', door: 6, label: 'A hair near the sixth door' },
  { id: 'frameTilt2', type: 'crookedFrame', poster: 2, degrees: 7, label: 'A crooked frame near the start' },
  { id: 'frameTilt6', type: 'crookedFrame', poster: 6, degrees: -7, label: 'A crooked frame near the end' },
  { id: 'handle2', type: 'looseHandle', door: 2, label: 'A drooping handle on the second door' },
  { id: 'handle7', type: 'looseHandle', door: 7, label: 'A drooping handle on the last door' },
  { id: 'lightOut4', type: 'lightOut', light: 4, label: 'A ceiling light that has gone dark' },
  { id: 'cameraDroop', type: 'cameraDroop', camera: 3, label: 'A camera hanging loose, pointing at the floor' },
];

// (Tile colour is not an anomaly. It is built in, so it copies on every loop.)

export const ANOMALY_BY_ID = Object.fromEntries(ANOMALIES.map((a) => [a.id, a]));
export const RANDOM_POOL = ANOMALIES.filter((a) => !a.story);
