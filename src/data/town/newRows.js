// New Rows, the model estate: every word somebody can read or hear there. All of it is NEW, written
// for the game from the bible's "Uniformity" (sameness is what lets the hallway in): to review.
// Nothing here says so. The street just does not end.

export const ROWS_TEXT = {
  estate: 'NEW ROWS', // NEW
  streets: ['FIRST ROW', 'SECOND ROW'], // NEW: the north street, the south street
  closed: 'NO VEHICLES', // NEW: on the bollards' plate

  // Every door, the same answer in the same voice. Speakers in turn, as the player keeps knocking.
  knock: {
    label: 'Knock', // NEW
    line: 'Thank you. We have everything we need.', // NEW
    who: ['Through the door', 'The same voice', 'The same voice again', 'Still the same voice'], // NEW
    otherStreet: 'The same voice, a street away', // NEW: the same number on the other street
    // One door, once, in the whole game.
    odd: 'Is it you? ... No. Sorry. Thank you. We have everything we need.', // NEW
    oddWho: 'A different voice, quickly', // NEW
  },

  // The stones on the lawns that sing.
  speaker: {
    label: 'Listen to the stone', // NEW
    lines: [
      'A blackbird. Then the same blackbird, from the next garden.', // NEW
      'Under the moss, which is painted on, there is a small grille.', // NEW
      'A click inside it. Then the song starts again from the beginning.', // NEW
      'It sings at night exactly the way it sings at noon.', // NEW
    ],
  },

  // The residents' board at the west end.
  board: {
    label: 'Read the notices', // NEW
    title: "RESIDENTS' NOTICES", // NEW
    lines: [
      'LIGHTS OUT 21:30.', // NEW
      'Gardens are to be kept as delivered.', // NEW
      'Birdsong is provided from 06:00. Please do not feed the stones.', // NEW
      'Visitors are asked not to knock. Residents have everything they need.', // NEW
    ],
    after: ['', 'Every notice is pinned with four pins, one in each corner.', 'There is room on the board for exactly these four notices.'], // NEW
  },

  // The site office.
  poster: {
    label: 'Read the poster', // NEW
    title: 'WE ARE MAKING EVERYWHERE HOME', // NEW (from the lead's brief)
    lines: [
      'NEW ROWS. PHASE ONE OF ONE.', // NEW
      'Every home the same size. Every garden the same view.', // NEW
      'Nobody will ever be lost in a strange street again.', // NEW
    ],
    after: [
      '', // NEW
      'The photograph on the poster is of this street, taken from about where you are standing.', // NEW
      'Phase one of one.', // NEW
      'Somebody has drawn a tiny door on one of the houses in the photograph, then rubbed it out.', // NEW
    ],
  },
  office: ['SITE OFFICE', 'LIGHTS OUT 21:30'], // NEW: two small plates
  officeDoor: {
    label: 'Try the office door', // NEW
    lines: ['Locked. On the inside of the glass, a calendar with every day crossed off, including tomorrow.', 'Locked.', 'Still locked. The calendar has been changed for the same one.'], // NEW
  },

  // The show house: everything in it has a label on it.
  show: {
    sign: ['SHOW HOME', 'PLEASE COME IN'], // NEW
    labels: ['TABLE.', 'CHAIR.', 'FAMILY.', 'WINDOW.', 'LAMP.', 'BOOKS.', 'CLOCK.', 'PLANT.', 'SOFA.', 'RUG.', 'CUP.', 'HOME.', 'DOOR.', 'WALL.'], // NEW
    family: {
      label: 'Look at the picture', // NEW
      title: 'FAMILY.', // NEW
      lines: ['A good frame. In the picture: a sofa, a lamp, a window, a table. This room.', 'There is nobody in the picture.'], // NEW
      after: ['', 'You are not in the picture either.', 'The glass has been cleaned. On the inside, too.', 'Still nobody. It is a very nice room.'], // NEW
    },
    book: {
      label: "Read the visitors' book", // NEW
      title: 'VISITORS', // NEW
      lines: ['Very nice. — No. 7', 'Very nice. — No. 7', 'Very nice. — No. 7', 'Very nice. — No. 7', 'Very nice. — No. 7'], // NEW
      after: ['', 'Five visits. One hand. Which No. 7, it does not say.', 'There is a pen on a string. It has never been used.'], // NEW
    },
    clock: {
      label: 'Look at the clock', // NEW
      lines: ['CLOCK. It has no hands. It does not need them: the label says what it is.', 'It ticks, though.', 'No hands. Still ticking. It is the same time it always is.'], // NEW
    },
    view: {
      label: 'Look out of the window', // NEW
      lines: [
        'VIEW. Opposite: a grey house, a lawn, a tree. In its window, a room like this one.', // NEW
        'In the window opposite, a label. You cannot read it from here. You know what it says.', // NEW
        'A lamp, a tree, a bench, a house. Then the same again, as far as you look.', // NEW
      ],
    },
  },

  // A mark of your own, with chalk, on a wall or a door of the first row.
  mark: {
    label: 'Make a mark', // NEW
    lines: [
      'A chalk cross on the grey, at the height of your hand. The only one in the street.', // NEW
      'A small chalk circle. Here it looks enormous.', // NEW
      'A short line of chalk. It will not be there in the morning.', // NEW
    ],
    again: 'There is a mark here already. Yours.', // NEW
  },
};
