// The stones: a memorial garden nobody explains. Every word here is NEW, written for the game from the
// bible ("The names of people lost in the first 40 years are on no memorial ... RECORDS UNAVAILABLE"):
// to review. Never say who the stones are for.

export const STONES_TEXT = {
  plaque: {
    label: 'Read the plaque', // NEW
    title: 'RECORDS UNAVAILABLE', // bible
    lines: [],
    after: [
      '', // NEW
      'Four screw holes above it, where something longer used to be.', // NEW
      'The plaque is polished too. Nobody has polished the words.', // NEW
      'RECORDS UNAVAILABLE. It sounds like a machine saying sorry.', // NEW
    ],
  },
  stone: {
    label: 'Look at the stone', // NEW
    lines: [
      'Blank. Polished so well you can see your own face in it, and nothing else.', // NEW
      'Blank on the front. Blank on the back.', // NEW
      'The gap between this stone and the next is the same as all the others. Somebody measured.', // NEW
      'Cold, even with the sun on it.', // NEW
    ],
    washed: 'Not a trace of chalk. A single fresh flower, laid exactly in the middle.', // NEW
    written: 'Your chalk is still there. Nobody has been yet.', // NEW
  },
  write: {
    label: 'Write on the stone', // NEW
    title: 'Write on the stone', // NEW
    lines: ['The chalk is soft. The stone is very smooth.'], // NEW
    options: [
      { id: 'okafor', label: 'OKAFOR', text: 'OKAFOR' }, // NEW
      { id: 'here', label: '"he was here"', text: 'he was here' }, // NEW
      { id: 'own', label: 'My own number', text: '6142' }, // NEW: the player's own telephone number
      { id: 'none', label: 'Nothing', text: '' }, // NEW
    ],
    done: {
      okafor: 'OKAFOR, in chalk. The letters came out smaller than you meant.', // NEW
      here: 'he was here. It is true of somebody.', // NEW
      own: 'Your own number, in chalk. It looks as if it belongs there.', // NEW
      none: 'You hold the chalk against the stone for a long time, and write nothing.', // NEW
    },
  },
  flowers: {
    label: 'Look at the flowers', // NEW
    lines: [
      'Fresh flowers. No card. The stems are cut very straight.', // NEW
      'Somebody chose this stone today. On what grounds, there is no saying.', // NEW
      'White ones. The only white here that is not paint.', // NEW
    ],
  },
  bench: {
    label: 'Sit on the bench', // NEW
    lines: [
      'The wall. From here it fills the whole sky.', // NEW
      'You sit. The wall does not do anything. That seems to be what it is for.', // NEW
      'Two smooth places worn into the gravel, exactly where your feet are.', // NEW
      'The bench faces the wall, not the stones. Whoever put it here meant that.', // NEW
    ],
  },
  // Behind the hedge, in the long grass: a stone lying on its face.
  face: {
    label: 'Lift the edge', // NEW
    lines: ['On the underside, scratched in neat rows: short strokes. Forty-one of them.'], // NEW
    after: [
      '', // NEW
      'Forty-one. You count them again. Forty-one.', // NEW
      'Somebody was counting something. Days, maybe. They stopped at forty-one.', // NEW
      'Scratched with something hard. A key, or a nail. Pressed in, every one.', // NEW
    ],
    look: 'A stone, face down in the long grass.', // NEW: the caption under the picture
  },
  // The old man with the cloth: overheard while he works. {n}: how many there are; {last}: last week.
  polisher: {
    lines: [
      '...{m2}, {m1}, {n}.', // NEW
      '{N}. One more than last week.', // NEW
      'There were {last} last week. I counted them. I count them every day.', // NEW
      'They come at night. I only do the cleaning.', // NEW
      'Mind the gravel. It shows.', // NEW
    ],
  },
  // Number words for the old man's count.
  numbers: {
    58: 'fifty-eight', 59: 'fifty-nine', 60: 'sixty', 61: 'sixty-one', 62: 'sixty-two', 63: 'sixty-three', 64: 'sixty-four', 65: 'sixty-five', 66: 'sixty-six', // NEW
  },
};
