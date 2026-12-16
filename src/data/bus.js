// Everything the city bus says, and what it costs. It goes round the whole city, one way round,
// and you get on at any pole with a name on it (src/scenes/town/cityBus.js). The other bus, the
// one out of town, is in traffic.js. All NEW: check against the world bible.

export const BUS_FARE = 1; // credits
export const BUS_TIMES = { first: 330, last: 1350 }; // minutes after midnight
export const BUS_MINUTES = { wait: 3, stop: 2 }; // until it comes, and from each stop to the next

export const CITY_BUS = {
  label: 'Take the city bus', // NEW
  title: 'CITY BUS: {stop}', // NEW
  lines: ['All stops. One way round. {fare} credit, please.'], // NEW
  note: '{n} minutes', // NEW
  none: 'No buses until half past five. The pole hums a little.', // NEW
  broke: 'The machine by the door wants {fare} credit. The door closes politely.', // NEW
  // On the way: one of these, in the dark.
  rides: [
    'The bus is warm, and nobody talks. Everybody looks straight ahead.', // NEW
    'A recorded voice says the name of every stop, and thanks you for sitting down.', // NEW
    'The driver counts the seats at every stop. Quietly, but out loud.', // NEW
    'Somebody turns the bag on their lap round, so that it faces the front.', // NEW
    'The road follows the wall for a while. Nobody turns their head.', // NEW
    'Somebody has scratched a small eye into the paint of the seat in front. Somebody else has scratched it out.', // NEW
  ],
};
