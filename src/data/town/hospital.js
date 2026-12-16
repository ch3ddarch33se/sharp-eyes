// The old hospital behind Back Road: everything a player can read or hear there.
// The name Marr appears only on the two papers inside (bible: the torn record, the erased stay).
// Every line here is NEW unless marked otherwise.

export const HOSPITAL = {
  // Over the gate, in iron letters; one has fallen off.
  arch: 'H SPITAL', // NEW
  gate: {
    title: 'On the gate', // NEW
    lines: ['NO VISITORS.', 'THANK YOU FOR YOUR PATIENCE.'], // NEW
    again: [
      'Somebody has scratched an extra N into PATIENCE. Somebody else has scratched it out.', // NEW
      'The padlock on the gate is open. It has rusted open.', // NEW
      'The fallen O is in the grass by the post, face up, full of rain.', // NEW
    ],
  },
  fountain: [
    'Dry. Leaves, a hair clip, and a coin from before the coins changed.', // NEW
    'You make a wish without a coin. Nothing happens, which is what usually happens.', // NEW
    'There is a tide mark round the basin, a hand high. It has been dry for longer than it was ever full.', // NEW
    'The stone fish in the middle has its mouth open. It looks like it is about to say something.', // NEW
  ],
  wheelchair: [
    'An old wheelchair, facing the sun. The brake is on.', // NEW
    'The seat is warm. The sun has been on it all morning. Probably the sun.', // NEW
    'It has been turned a little since yesterday. It is still facing the sun.', // NEW
    'A tartan blanket, folded on the seat. Folded recently. Folded well.', // NEW
  ],
  roses: [
    'The roses have got out of their beds and gone where they liked.', // NEW
    'They smell of roses. That is all. It is enough.', // NEW
    'You get a thorn in your thumb. The roses have not been told about visiting hours.', // NEW
  ],
  bench: {
    label: 'Sit down', // NEW
    sit: ['You sit. A blackbird comes quite close, decides against you, and leaves.', 'You sit. The building looks back. Neither of you blinks.', 'You sit. The wheelchair and you watch the same bit of sky.'], // NEW
  },
  plate: {
    title: 'A plate by the door', // NEW
    lines: ['THE HOSPITAL', 'BUILT FOR THE CITY BY THE CITY', 'VISITING: 2 TO 4', 'ENQUIRIES 9040'], // NEW
    again: [
      'Somebody has polished the number and nothing else on the plate.', // NEW
      'VISITING: 2 TO 4. Under it, scratched small: BE NICE.', // NEW
      'The screws are new. The plate is old. Somebody took it down once, and put it back.', // NEW
    ],
  },
  desk: {
    bell: ['Ting.', 'Ting. From somewhere far inside: "Coming." Nobody comes.', 'Ting. The bell rings longer than a bell should.', 'You put your hand flat on the bell before it can ring. Better.'], // NEW
    bellCaretaker: ['Ting. "Wet floor!" calls somebody. It is not wet.', 'Ting. "Yes, yes. Visiting hours are over. Years over. Hello."', 'Ting. "That bell still works? Nothing else does."'], // NEW
    book: {
      title: 'Visitors', // NEW
      pages: [
        ['NAME            TO SEE            IN     OUT', 'B. Hollis       my brother        2:05   3:58', 'J. Hollis       my brother        2:05   3:58', 'B. Hollis       my brother        2:01   3:55'], // NEW
        ['A wife. Ward one. 2:00. 4:00.', 'A wife. Ward one. 2:00. 4:00.', 'A wife. Ward one. 2:00. 4:00.', 'A wife. Ward one. 2:00. She has not signed out.'], // NEW
        ['The last page is ruled and empty.', 'Somebody has written at the bottom, very small: still visiting.'], // NEW
      ],
    },
    sign: 'ENQUIRIES 9040', // NEW
  },
  // A sheet pinned in the day room.
  activities: {
    title: 'This week', // NEW
    lines: ['MONDAY: SINGING', 'TUESDAY: JIGSAW', 'WEDNESDAY: SINGING (QUIETLY)', 'THURSDAY: LETTERS HOME', 'FRIDAY: JIGSAW', 'SATURDAY: WINDOWS', 'SUNDAY: VISITORS'], // NEW
    again: ['Somebody has added, in pencil: MONDAY AGAIN.', 'SATURDAY: WINDOWS. Not cleaning them. Just WINDOWS.', 'The pins are rusty. The sheet is not. Somebody puts up a new one.'], // NEW
  },
  piano: {
    label: 'Play a note', // NEW
    // The tune: frequencies in Hz. The first eight notes of an old lullaby, then it stops.
    tune: [392, 392, 440, 392, 523, 494, 392, 392, 440, 392, 587, 523],
    end: ['That is as far as anybody here ever got.', 'The next key is stuck. It has been stuck a long time.', 'You start again. So, probably, did they.'], // NEW
    first: 'The piano is out of tune in a friendly way.', // NEW
  },
  jigsaw: [
    'A jigsaw on the table: a railway station, crowded. Everybody in it is looking up.', // NEW
    'One piece is missing, near the middle. Somebody\'s face would go there.', // NEW
    'The box lid says 1000 PIECES. Somebody has written under it: 999. CHECKED TWICE.', // NEW
    'You look for the missing piece under the table. Dust, a button, no face.', // NEW
  ],
  shelves: [
    'Boxes, one for each year, in order. The early ones say 1 to 40. They are empty and dusted.', // NEW
    'A box with a label scraped off. The scraping is neater than the label was.', // NEW
    'Ledgers with green spines. Every page about the first years has been cut out with scissors, close to the spine.', // NEW
  ],
  drawer: {
    label: 'Open the drawer M - P', // NEW
    card: {
      title: 'A record card', // NEW
      lines: ['MARR, E.', 'AGE: 25', 'ADMITTED: AFTER THE STATION', 'DIAGNOSIS: PERSISTENT DELUSIONS.', 'SAYS: A CORRIDOR THAT DOES NOT END. A MAN IN A GREY COAT. FORTY DAYS.', 'TREATMENT: REST.'], // bible ("DIAGNOSIS: PERSISTENT DELUSIONS"), the rest NEW
      small: 'Somebody has tried to tear it in half. They stopped two thirds of the way.', // NEW
    },
    again: [
      'The cards before it: MALLOW, MARCH. The card after it is missing. The gap is still there.', // NEW
      'The tear is old. Somebody has mended it from the back with tape, carefully. Then somebody else, less carefully.', // NEW
      'You put the card back exactly where it was. The drawer closes by itself, the last inch.', // NEW
    ],
  },
  stairsSign: 'UPSTAIRS CLOSED', // NEW
  stairs: [
    'A chain across the stairs, and a sign: UPSTAIRS CLOSED. The chain is newer than the stairs.', // NEW
    'You listen up the stairwell. Nothing. Then a door, very softly. Then nothing, more firmly.', // NEW
    'Wards five and six are up there, says a finger painted on the wall. The finger is chipped.', // NEW
  ],
  plaque: {
    title: 'A small brass plaque', // NEW
    lines: ['NO TWO WINDOWS IN THIS CORRIDOR ARE ALIKE.', 'THE ARCHITECT WAS ASKED WHY.', 'HE SAID A PERSON SHOULD ALWAYS KNOW WHERE THEY ARE.', 'THE PATIENTS AGREED.'], // NEW (bible: corridors made different on purpose)
    again: [
      'The plaque is rubbed bright at the bottom, where a thumb would go.', // NEW
      'Four small screw holes under it, where a name used to be.', // NEW
      'You look down the corridor and know exactly where you are. It is an odd feeling, being sure.', // NEW
    ],
  },
  windows: [
    ['A tall thin window, green frame. The garden, a bit of sky.', 'A geranium on the sill, still alive. Somebody waters it.', 'You could find this window in the dark.'], // NEW
    ['A wide low window. Three shells on the sill, sizes small, middle, small.', 'The view: a shed, a bucket, a lot of grass.', 'Somebody has written on the frame in pencil: SECOND ONE. GOING RIGHT.'], // NEW
    ['A square window, too high to see out of. Only sky.', 'You stand on tiptoe. More sky.', 'A cloud goes past at the speed clouds go.'], // NEW
    ['A window with a seat. The cushion has a dent in it the shape of somebody who sat a lot.', 'From here you can see the upper road, and the top of the wall beyond.', 'The latch is worn bright where a thumb went, every day, for years.'], // NEW
    ['Yellow glass. Outside is always afternoon here.', 'Through the yellow, the grass is the colour of old photographs.', 'Somebody has scratched a small sun into the corner of the glass. Unnecessary.'], // NEW
    ['A round-topped window, and a wooden horse on the sill, missing an ear.', 'The horse faces out. Somebody turned it to face out.', 'Through the round bit at the top: only the sky, but a different sky. It isn\'t. It looks it.'], // NEW
    ['This window has been bricked up and painted over. Then somebody painted a window on it.', 'It is a very nice day in the painted window. It always is.', 'There is a small painted bird in it. You only see it the third time.'], // NEW
    ['Two small windows side by side, pink frames. A cup on the sill, dry inside.', 'Left one: the car park. Right one: the same car park, a little to the right.', 'This is the last window. After it, a door with a 4 on it.'], // NEW
  ],
  bed: {
    label: 'Look at the bed', // NEW
    lines: ['An iron bed. The springs say something when you touch them, and then think better of it.', 'A chart hangs on the foot: NAME, and a line, and nothing on the line.', 'The mattress has been turned. Recently. For whom?', 'The green curtain round it moves when you pass. Air from somewhere.'], // NEW
  },
  ward4: {
    label: 'The door to ward four', // NEW
    locked: ['Locked. A painted 4 on the door, and a newer key-hole under the old one.', 'You rattle the handle. On the other side, nothing rattles back.', 'Light under the door? No. Not now.', 'The hinges have been oiled. Somebody wants this door to open quietly.'], // NEW
    open: 'The door to ward four stands open. The light is on.', // NEW
    openLabel: 'Go into ward four', // NEW
  },
  tally: {
    label: 'Look at the wall', // NEW
    title: 'Under the paint', // NEW
    lines: ['Under one thin coat of paint: four rows of ten pencil strokes.', 'Not crossed through in fives, the way you count to get somewhere. Just one, one, one.', 'Forty.'], // NEW
    again: ['The paint over them is newer than the room. Somebody painted carefully round nothing.', 'The last stroke is pressed in harder than the others.', 'You count them again. Forty. The same as last time. That is the thing about it.'], // NEW
  },
  chair: [
    'A chair, turned to face the wall. Somebody sat here and looked at the strokes.', // NEW
    'You turn the chair round to face the room. It looks wrong that way. You turn it back.', // NEW
    'The seat is worn on one side. Somebody sat sideways, so that they could see the door too.', // NEW
  ],
  headboard: {
    label: 'Look behind the headboard', // NEW
    interview: {
      title: 'Two typed pages, folded', // NEW
      lines: [
        'INTERVIEW. PATIENT: MARR, E. DAY 31 ON THE WARD.', // NEW
        'Q: Describe the corridor. A: White. Long. The same door three times. A man in a grey coat and a red scarf, every time.', // NEW (bible: the grey coat and red scarf)
        'Q: How did you leave? A: I noticed something was different. I turned back. Every time. Not once. Every time.', // NEW (the rule, as the patient says it)
        'Q: Why does that work? A: [the answer is two lines long and has been cut out with scissors]', // NEW
        'NOTE: The patient has told us the rule. He has also told us why it works. We have written down the rule.', // NEW (clue bronze.interview)
      ],
    },
    back: {
      title: 'On the back, in pencil', // NEW
      lines: ['If anybody ever wants to ask him,', 'the children know the number.'], // NEW (clue bronze.number)
    },
    again: [
      'You fold the pages along their old folds and put them back behind the headboard. They fit exactly.', // NEW
      'Somebody else has read these. The folds are soft from it.', // NEW
      'The bed is made with hospital corners. Somebody makes it, and nobody sleeps in it.', // NEW
    ],
  },
  bulb: ['A bare bulb, on. Not bright. Bright enough to see by the bed.', 'The switch is taped down so it cannot be turned off by accident.', 'Moths would come, if there were moths. There are not.'], // NEW
  keys: [
    'A board of keys on hooks, numbered 1 to 12. Hook 8 is empty.', // NEW
    'Each key has a paper tag. RECORDS. BOILER. WARD 1. WARD 2. The tag on hook 8 says WARD 4, and there is no key on it.', // NEW
    'Somebody has drawn a small circle round the 8. In pen. Pressing hard.', // NEW
  ],
  radio: [
    'You turn the radio on. "...at the third stroke it will be..." You turn it off.', // NEW
    'A brass band, very far away, playing something cheerful very slowly.', // NEW
    'Static. Under the static, somebody reading out a list of streets.', // NEW
    'It is tuned to nothing. The dial has been glued there.', // NEW
  ],
  kettle: ['The kettle is warm. Somebody has just had tea. Or is about to.', 'Two mugs on the tray. One has a chip in it. The chip faces the wall.', 'A packet of biscuits with one left. Nobody takes the last one here either.'], // NEW
  ambulance: [
    'An old ambulance, on bricks. The wheels went years ago.', // NEW
    'The back doors are open. Inside: a stretcher, folded, and a blanket, folded better.', // NEW
    'On the dashboard, a list of stops in pencil. The last one is the station. It is underlined.', // NEW
  ],
  lostClock: ['The clock over the door says twenty to four. It has said so for years.', 'Twenty to four. Visiting ends at four. Twenty minutes, forever.', 'Somebody wound it once, by the scratches. It stopped again at twenty to four.'], // NEW
  // What the player is offered at the things that have no label of their own above.
  labels: {
    notice: 'Read the notice', // NEW
    fountain: 'Look in the fountain', // NEW
    wheelchair: 'Look at the wheelchair', // NEW
    roses: 'Smell the roses', // NEW
    plate: 'Read the plate', // NEW
    clock: 'Look at the clock', // NEW
    ambulance: 'Look in the ambulance', // NEW
    bell: 'Ring the bell', // NEW
    book: "Read the visitors' book", // NEW
    jigsaw: 'Look at the jigsaw', // NEW
    sheet: 'Read the sheet', // NEW
    shelves: 'Look at the shelves', // NEW
    stairs: 'Look up the stairs', // NEW
    plaque: 'Read the plaque', // NEW
    paintedWindow: 'Look at the window', // NEW
    window: 'Look out of the window', // NEW
    chair: 'Look at the chair', // NEW
    bulb: 'Look at the bulb', // NEW
    keys: 'Look at the keys', // NEW
    radio: 'Turn on the radio', // NEW
    tea: 'Look at the tea things', // NEW
  },
};
