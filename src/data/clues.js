// The notebook: what the player has seen, under the questions it raises. The questions are the only
// thing the game ever says about what it means; the answers are for the player to work out.
//
// Three depths. Anybody who looks round the middle of the city for a few minutes has the first
// questions. The next ones take going further out, talking to people, calling numbers. The last
// one ("What can one person do?") only opens when somebody has seen how a trial is decided.
//
//   QUESTIONS   in the order they are shown. A question appears with its first clue.
//   CLUES       id -> { q, text, hint }   `text` is the player's own note: only what was seen or heard,
//               never what it means. `depth` 1, 2 or 3: roughly how far in it is. `at`: the place to
//               look, for the author (never shown).
//   A clue with `thing` is found by noticing that thing (src/data/world.js, lowDown.js).
//
// Where each line comes from is written beside it: Draft 3 / brief / bible are the story documents;
// everything else is NEW, written from a fact in those documents, for the author to review.

export const QUESTIONS = [
  { id: 'okafor', ask: 'Where is Mr. Okafor?' }, // Draft 3's question, unasked
  { id: 'colour', ask: 'What is 0417?' }, // Draft 3 (TRIAL 0417)
  { id: 'bronze', ask: 'Who is the bronze man?' }, // NEW
  { id: 'same', ask: 'Why is everything the same?' }, // NEW (bible: "Uniformity")
  { id: 'leave', ask: 'Can anybody leave?' }, // NEW (bible: the wall)
  { id: 'one', ask: 'What can one person do?' }, // NEW
];

export const CLUES = {
  // --- Where is Mr. Okafor? ---
  'okafor.house': { q: 'okafor', depth: 1, thing: 'okafor', at: 'the third house past the square', text: 'His house has no curtains. There is a glass of water on the step.' }, // Draft 3, then NEW
  'okafor.concern': { q: 'okafor', depth: 1, at: 'ask the kiosk about him', text: 'The kiosk has a concern of his on file. It was about the building by the park. It was logged.' }, // brief
  'okafor.phone': { q: 'okafor', depth: 2, at: 'dial 2217 from a telephone box', text: 'I dialled his number. The recording said it has never been in service. Somewhere down the street, a telephone was ringing.' }, // NEW
  'okafor.plot': { q: 'okafor', depth: 2, at: 'the allotments, number 12', text: 'Allotment 12 has his name on it. Somebody still waters it.' }, // NEW
  'okafor.flyer': { q: 'okafor', depth: 2, at: 'in the shed on allotment 12', text: "In his shed: a flyer, YOU'RE NOT CRAZY, with a number on it. 5505. He has written THURSDAY beside it." }, // NEW (bible: he may have answered a fake resistance message)
  'okafor.bait': { q: 'okafor', depth: 2, at: 'dial 5505', text: 'I called 5505. They were very kind. They wanted my name and my street before anything else.' }, // NEW (bible: some of it is bait)
  'okafor.list': { q: 'okafor', depth: 3, at: 'the night door behind the entrance to the walk', text: 'A list on the night door behind the walk. OKAFOR, under IN. There is no column for OUT.' }, // NEW (bible: he was sent into the hallway)

  // --- What is 0417? ---
  'colour.exit': { q: 'colour', depth: 1, at: 'the screen at the end of the walk', text: 'The screen after my walk: TRIAL 0417. SURFACE COLOUR. ERROR RATE UNCHANGED. APPROVED.' }, // Draft 3
  'colour.tin': { q: 'colour', depth: 1, at: "the painters' cart", text: "The painters' tins are numbered. This week's says 0417/52." }, // NEW (brief: "Tile batch 58 of 60")
  'colour.shelf': { q: 'colour', depth: 2, at: 'the paint store in the works yard', text: 'Sixty tins on one long shelf. The first is white. The last is red. No two next to each other look different.' }, // Draft 3's notebook, as a shelf of paint: NEW
  'colour.call': { q: 'colour', depth: 2, at: 'dial 0417', text: 'I called 0417, the number on the tins. I am the first person who ever has.' }, // NEW
  'colour.files': { q: 'colour', depth: 3, at: 'the drawers in the Department of Works', text: 'A drawer of old trials. Fountains. Curtains. Deadbolts. Every card ends the same way: ERROR RATE UNCHANGED. APPROVED.' }, // bible and brief, as cards: NEW
  'colour.memo': { q: 'colour', depth: 3, at: 'the same office, under the blotter', text: 'OBJECTIVE: CONFIRM NON-REPORTING UNDER STANDARD INCENTIVES.' }, // bible, brief

  // --- Who is the bronze man? ---
  'bronze.plaque': { q: 'bronze', depth: 1, thing: 'plaque', at: 'the statue', text: 'FORTY DAYS LOST. ONE RULE FOUND. There is no name on it.' }, // Draft 3, then NEW
  'bronze.notice': { q: 'bronze', depth: 2, thing: 'missing', at: 'the old station', text: 'A man in a grey coat and a red scarf went to work and did not come home. Half a telephone number is left on the notice: 40, and then a tear.' }, // brief, then NEW
  'bronze.half': { q: 'bronze', depth: 2, at: 'the same notice in the Old Quarter, torn the other way', text: 'The same notice, in the Old Quarter, torn the other way. The second half of the number: 60.' }, // NEW
  'bronze.wife': { q: 'bronze', depth: 2, at: 'dial 4060, or knock at the green door in the Old Quarter', text: 'She said a madman in the hospital described her husband\'s scarf, down to the dropped stitch. That is how they knew he was not mad.' }, // bible ("How the hallway was proven"), then NEW
  'bronze.record': { q: 'bronze', depth: 2, at: 'the records room in the old hospital', text: 'MARR, E. DIAGNOSIS: PERSISTENT DELUSIONS. Somebody has tried to tear it in half.' }, // bible
  'bronze.interview': { q: 'bronze', depth: 3, at: 'the second page, behind the bed in ward four', text: '“The patient has told us the rule. He has also told us why it works. We have written down the rule.”' }, // NEW
  'bronze.number': { q: 'bronze', depth: 3, at: 'on the back of that page', text: 'On the back, in pencil: if anybody ever wants to ask him, the children know the number.' }, // NEW
  'bronze.call': { q: 'bronze', depth: 3, at: 'dial 4001 (forty days, one rule)', text: 'Somebody very old picked up. He wanted to know which way he is pointing.' }, // NEW (bible: "The hero points toward the truth, and everyone walks past")

  // --- Why is everything the same? ---
  'same.station': { q: 'same', depth: 1, thing: 'station', at: 'the old station', text: 'The sign on the old station, under the grey paint: MIND YOUR SURROUNDINGS. LOOK UP.' }, // bible
  'same.notice': { q: 'same', depth: 2, at: 'the doors of the Old Quarter', text: 'A notice on a yellow door: YOUR DOOR WILL BE MATCHED. THANK YOU FOR YOUR PATIENCE.' }, // NEW (bible: the city is being made the same)
  'same.order': { q: 'same', depth: 2, at: 'the tiled wall in the Old Quarter', text: 'Old tiles, every one different, and words along the top: NO TWO STREETS ALIKE. BY ORDER OF THE CITY.' }, // NEW (bible: "The government spent decades making public spaces different")
  'same.manual': { q: 'same', depth: 2, at: 'the carriage in the station yard', text: 'A page from an old station manual. Vary the tiles. Play music. Break up long corridors. PASSENGERS WHO LOOK UP DO NOT GET LOST.' }, // NEW (bible: "Closing public stations")
  'same.rows': { q: 'same', depth: 3, at: 'New Rows, alone, after dark', text: 'New Rows, at night, by myself. I walked down a street and it did not end.' }, // NEW (bible: "Sameness is exactly what lets the hallway in")
  'same.model': { q: 'same', depth: 3, at: 'the model in the Department of Works', text: 'A model of the city when it is finished. It is one street. It has no corners.' }, // NEW
  'same.margin': { q: 'same', depth: 3, at: "a pencil note on the model's frame", text: 'Beside the model, in neat pencil: it comes where everything is the same. So we decide where.' }, // NEW (bible: "believes it can control it")

  // --- Can anybody leave? ---
  'leave.wall': { q: 'leave', depth: 1, thing: 'wall', at: 'the end of the north road', text: "The wall at the city's edge. There is still a gap in it." }, // bible, then NEW
  'leave.permit': { q: 'leave', depth: 2, at: 'the guard at the East Gate', text: 'You need a permit to go through the gate. The permit office is on the other side of it.' }, // NEW
  'leave.coach': { q: 'leave', depth: 2, at: 'the departures board at the terminus', text: 'The departures board at the terminus. Every coach leaves from here, and every coach arrives here.' }, // NEW (the bus ending)
  'leave.barge': { q: 'leave', depth: 2, at: 'the barge on the canal', text: 'The canal goes out under the wall. The person on the barge followed it once. It comes back in on the other side.' }, // NEW

  // --- What can one person do? ---
  'one.sheet': { q: 'one', depth: 3, at: 'the wall of the Department of Works', text: 'A yellow sheet on an office wall. IF THE ERROR RATE RISES BY FIVE PERCENT, WITHDRAW THE CHANGE. Under it, in pencil: has never happened.' }, // NEW (bible: "judges a trial by whether wrong turns go up")
  'one.alone': { q: 'one', depth: 3, at: 'the last thing he says on 4001', text: '“Then turn back,” he said. “But not by yourself.”' }, // NEW
  'one.plan': { q: 'one', depth: 3, at: 'when the first person agrees', text: 'Somebody I trust has promised to turn back tomorrow, on a clean loop, the same as me.' }, // NEW
};

// The line under a question that still has something to find. Never what, and never where.
export const NOTEBOOK = {
  title: 'NOTEBOOK', // NEW
  questions: 'Questions', // NEW
  noticed: 'Noticed', // NEW
  numbers: 'Numbers', // NEW: telephone numbers the player has come across
  people: 'People', // NEW: who knows the player, and what for
  bag: 'In my bag', // NEW
  more: 'There is more to this one.', // NEW
  done: 'That is everything I can find. What it means is up to me.', // NEW
  empty: 'Nothing yet. Look closely at things. Talk to people.', // NEW
  found: 'New in your notebook', // NEW
  newQuestion: 'A new question', // NEW
  plan: 'They said they would turn back with me: {count} of {need}.', // NEW
  planTomorrow: 'Tomorrow, on the walk: a clean loop. Turn back.', // NEW
};

// On the wristband, when enough of them turn back on the same morning.
export const PLAN = {
  band: 'ONE MOMENT. RECOUNTING.', // NEW
};

export const CLUE_IDS = Object.keys(CLUES);
