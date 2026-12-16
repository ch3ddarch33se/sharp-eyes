// Every word of the works yard (src/scenes/town/worksYard.js). All NEW, written for the game: to review,
// except where a line says it comes from the brief or the bible. Short, dry, a bit funny, quietly wrong.
// Lists are shown in order, one more each time the thing is used, then round again.

export const SIGNS = {
  gate: ['WORKS DEPARTMENT', 'YARD 2 · NO PUBLIC ACCESS'], // NEW
  store: 'PAINT STORE', // NEW
  storeSmall: 'KEEP SHUT. KEEP COOL. KEEP COUNT.', // NEW
  rota: "PAINTERS' ROTA", // NEW
  kiln: 'KILN 1', // NEW
  press: 'NOTICES', // NEW
};

export const SPEAKER = {
  foreman: 'Foreman', // NEW
  radio: 'Radio', // NEW
};

export const LABELS = {
  gate: 'Read the sign on the gate', // NEW
  doors: 'Look at the doors', // NEW
  lamps: 'Read a lamppost', // NEW
  tiles: 'Look at the tiles', // NEW
  warm: 'Look at this pallet', // NEW
  benches: 'Sit on a bench', // NEW
  sheet: 'Pull a sheet off', // NEW
  sheetDone: 'Look along the row', // NEW
  kiln: 'Look through the spyhole', // NEW
  press: 'Turn the crank', // NEW
  horn: 'Press the horn', // NEW
  rota: "Read the painters' rota", // NEW
  orders: 'Read the work orders', // NEW
  radio: 'Turn the radio on', // NEW
  skip: 'Look in the skip', // NEW
  shelf: 'Look along the shelf', // NEW
  tin52: 'Peel the label off tin 52', // NEW
  tin52Gone: 'Look at tin 52', // NEW
  book: 'Read the stock book', // NEW
  shutter: 'Try the shutter', // NEW
  windowIn: 'Climb in through the window', // NEW
  windowOut: 'Climb out of the window', // NEW
  jacket: 'Look at the jacket on the hook', // NEW
};

export const LINES = {
  gate: [
    'WORKS DEPARTMENT. YARD 2. NO PUBLIC ACCESS. The gates are open. They are always open.', // NEW
    'Under it, smaller: DELIVERIES BEFORE SEVEN. CHANGES AFTER DARK.', // NEW
    'There is no YARD 1 on any sign. You have looked.', // NEW
  ],
  doors: [
    'Thirty grey doors in racks. Each one has a bolt. The bolt is on the outside.', // NEW (brief: the deadbolts on the outside)
    'A narrow slot at eye level, with a little cover. The cover only opens from this side.', // NEW (brief: the slot)
    'Chalk on the edge of one: BATCH 3 OF 9. The screws are new. They shine.', // NEW (brief: "The screws still shone")
    'You count them again. Thirty. Not one is different. You check for the hair on the handle anyway.', // NEW
  ],
  lamps: [
    'INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY. The signs are on already, so nobody has to climb.', // bible, then NEW
    'A paper tag on each post: STREET 41. The next one: STREET 41. All of them: STREET 41.', // NEW
    'The cameras are fitted too. Somebody has stuck a strip of tape over one lens. Somebody else has written SORRY on the tape.', // NEW
  ],
  tiles: [
    'White tiles, stacked to the height of a person. Every box says the same: WHITE. DO NOT MIX.', // NEW
    'You lift a corner of the plastic. White. Whiter than the pavement, which is also white.', // NEW
    'A docket under the strap: FOR: HALLWAYS. QUANTITY: ALL.', // NEW
  ],
  warm: [
    'This pallet is a shade warmer than the others. Only if you look at it next to them.', // NEW
    'The docket: BATCH 1 OF 60. DO NOT STACK NEXT TO WHITE.', // NEW (brief: "Tile batch 58 of 60")
    'Somebody has stacked it next to white anyway. Nobody has noticed. That is the point of a shade.', // NEW
  ],
  benches: [
    'You sit. The new benches have an armrest in the middle. You cannot lie down, and you were not going to.', // NEW
    'Five benches in a row, all facing the same way. From here you can watch the gate, like the foreman does.', // NEW
    'A brass plate under the seat: ARMREST TRIAL 0395. APPROVED.', // NEW
  ],
  // Pulling the sheets off the bronze men, one after another. The third is the wrong one.
  sheets: [
    'A bronze man, arm out, pointing south. A paper tag on his boot: DISTRICT {n}.', // NEW
    'Another bronze man. The same coat, the same arm, the same way. DISTRICT {n}.', // NEW
    'DISTRICT {n}. Pointing south, like the others.', // NEW
    'DISTRICT {n}. You pull the sheet a little way back over his face. It seems polite.', // NEW
  ],
  wrongSay: 'This one points the other way: north, at the wall. A label is wired to his wrist.', // NEW
  wrongLabel: ['RETURN TO FOUNDRY.', 'WRONG DIRECTION.'], // NEW (as the brief asked)
  wrongTitle: 'A label on a wire', // NEW
  sheetsDone: [
    'Eight bronze men, one for every district. Seven point south. One points at the wall.', // NEW
    'Nobody has put the sheets back yet. The men look cold without them.', // NEW
    'The one pointing north has his eyes a little higher than the others. Maybe that is the cast.', // NEW
  ],
  kiln: [
    'Rows of tiles inside, glowing orange. When they come out they will be white again. Mostly.', // NEW
    'A card on the door: 1,040 DEGREES. DO NOT OPEN. DO NOT ASK.', // NEW
    'The heat smells of hot dust and something sweet. You step back.', // NEW
  ],
  kilnCold: [
    'Cold tonight. A row of tiles inside, waiting.', // NEW
    'You can see your own eye in the spyhole glass. It looks tired.', // NEW
    'The chimney ticks as it cools.', // NEW
  ],
  // The poster press: five posters, one after another, then round again.
  posters: [
    { title: 'SHARP EYES KEEP US SAFE.', lines: ['A boy and a girl, looking straight ahead.', 'The ink is still wet.'] }, // bible (the chant), then NEW
    { title: 'CIVIC OBSERVERS WALK AMONG YOU.', lines: ['THANK THEM FOR YOUR SAFETY.', 'The face on it could be anybody. That is the idea.'] }, // bible, then NEW
    { title: 'EVERY WALK BEGINS CLEAN.', lines: ['White letters on white.', 'You have to tilt it to read it.'] }, // brief, then NEW
    { title: 'YOUR STREET WILL BE MATCHED.', lines: ['THANK YOU FOR YOUR PATIENCE.', 'Matched to what, it does not say.'] }, // NEW
    { title: 'WE ARE WATCHING FOR DANGER.', lines: ['The WE ARE is in smaller letters.', 'From the road you would only see the rest.'] }, // brief, then NEW
  ],
  pressSay: ['Clunk. A poster slides out.', 'Clunk. Another one.', 'Clunk. The press is warm now.'], // NEW
  horn: [
    'HONK. It is much louder than a horn needs to be.', // NEW
    'HONK. A pigeon leaves the kiln chimney.', // NEW
    'HONK. Somewhere a dog agrees.', // NEW
  ],
  hornForeman: ["Oi. That's not a toy.", "I said it's not a toy.", 'Third time. I am writing your face down.'], // NEW
  hornNight: [
    'HONK. In the dark it goes on for streets.', // NEW
    'HONK. A light comes on in the Department across the road. Then it goes off again.', // NEW
    'You do not press it again. A window somewhere is still open.', // NEW
  ],
  rota: [
    { title: "PAINTERS' ROTA", lines: ['MON: CROSSINGS, NORTH ROAD. TUE: CROSSINGS, SOUTH ROAD.', 'WED: EDGES. THU: SIGNS. FRI: CROSSINGS AGAIN.', 'TINS: 0417/52 THIS WEEK. 0417/53 NEXT.'] }, // NEW (brief: "Tile batch 58 of 60")
    { title: "PAINTERS' ROTA", lines: ['At the bottom, in biro: NOBODY GETS ASKED. NOBODY ASKS.', 'And under that, in a different biro: who asked?'] }, // NEW
    { title: "PAINTERS' ROTA", lines: ['Last week is crossed out. So is the week before.', 'Every week looks the same, crossed out.'] }, // NEW
  ],
  // The work orders on the clipboard in the hut. The first is the brief's.
  orders: [
    { title: 'NIGHT CREW · WORK ORDER', lines: ['Tile batch 58 of 60.', 'Frames: hang loose.', 'Handles: do not tighten.'] }, // brief
    { title: 'NIGHT CREW · WORK ORDER', lines: ['Fountain, between doors five and six: remove.', 'Patch the wall. Match the wall.', 'Leave no seam a child would feel.'] }, // NEW (brief: the removed fountain)
    { title: 'NIGHT CREW · WORK ORDER', lines: ['Poster, all corridors: replace.', 'New wording. Same face.', 'Old posters: kiln.'] }, // NEW (brief: WE ARE WATCHING FOR DANGER)
    { title: 'NIGHT CREW · WORK ORDER', lines: ['Hair, one, on the floor of loop 1.', 'Not the same hair as yesterday.', '(See supplier.)'] }, // NEW (brief: the hair)
  ],
  radio: [
    'Light music. A man says the weather is fine again, and will be.', // NEW
    'A report: one safety incident, resolved. Then the same light music.', // NEW (bible: news screens report safety incidents, always resolved)
    'Static, and under it, very faintly, somebody counting. You turn it off.', // NEW
  ],
  skip: [
    'Old front doors, thrown in on top of each other. Yellow, green, one with a brass fox for a knocker.', // NEW
    'A door number is still screwed on to one: 14. A letterbox with a child\'s drawing taped inside it.', // NEW
    'A note on the side of the skip: OLD QUARTER, LOT 2. Underneath, in a different hand: lot 3 next week.', // NEW
  ],
  jacket: [
    'An orange jacket on a hook. A pencil, a tape measure, and a folded tea bag in the pocket.', // NEW
    'The name tape inside the collar has been cut out. Neatly.', // NEW
    'The pencil is short, sharpened at both ends.', // NEW
  ],
  // The paint store.
  shelfTitle: 'Sixty tins, one long shelf', // NEW
  shelf: [
    'Sixty tins in one row. The first is white. The last is red. No two next to each other look different.', // NEW (Theo's sixty squares, as tins)
    'You walk the length of it slowly. Each tin agrees with the one before it.', // NEW
    'You hold your hand up against tin 1, then tin 60. Then you look at the backs of your hands for a while.', // NEW
  ],
  shelfSmall: 'Each lid: 0417/1, 0417/2 ... 0417/60.', // NEW
  tin52: 'The label comes off in one piece. 0417/52. It is still a bit sticky.', // NEW
  tin52Gone: [
    'Tin 52 without its label. Nobody will notice. That seems to be how it works.', // NEW
    'Somebody has written 52 on the lid in pencil since. So somebody did notice.', // NEW
    'It is the same as tin 51. It is the same as tin 53.', // NEW
  ],
  book: [
    { title: 'STOCK BOOK', lines: ['0417/50 issued. 0417/51 issued. 0417/52 issued.', '0417/53: ready. 0417/60: ready.', 'Signed out by: (initials, illegible, every time)'] }, // NEW
    { title: 'STOCK BOOK', lines: ['0418: NO PAINT REQUIRED.', 'DIRECTION ONLY.', 'Somebody has drawn a small arrow beside it. Then rubbed it out.'] }, // NEW
    { title: 'STOCK BOOK', lines: ['RETURNS:', '0398, PALE GREEN (doors). 0402, NAMES (brass). 0409, FOUNTAIN TAPS.', 'All returned unused. All approved.'] }, // NEW
  ],
  shutter: [
    'The shutter is down and locked. A padlock the size of a fist.', // NEW
    'You rattle it. Somewhere inside, sixty lids rattle back.', // NEW
    'Locked. There is a window round the back. There usually is.', // NEW
  ],
  windowIn: 'You climb in over the sill. It smells of paint and of nobody.', // NEW
  windowOut: 'You climb back out into the cold.', // NEW
  // What the foreman shouts across the yard, now and then, when the player is near.
  foremanCalls: [
    'Mind the forklift.', // NEW
    'Sixty tins. Count them before you sign.', // NEW
    "If it's on the sheet, it's done. If it's not, it isn't.", // NEW
    "Don't touch the sheets on the bronzes.", // NEW
  ],
};
