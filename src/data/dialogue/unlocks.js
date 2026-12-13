// Which Draft 3 line (an id in src/data/canon.js) has to have been on screen before a
// character may talk about a thing. The game sends the earned ids with each typed line;
// what the character may then say is written in prompts.js (UNLOCKS), on the server.
export const UNLOCK_AFTER = {
  tiles: 'h4e', // the notebook square held against the floor
  doors: 'h5d', // the deadbolts and slots
  okafor: 'h6c', // "That's Mr. Okafor."
  poster: 'h7c', // the poster read properly; the missing fountain
};
