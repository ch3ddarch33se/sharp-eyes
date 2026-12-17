// The twenty endings. Each is a short scene (src/scenes/endings.js) and then a card
// (src/ui/endingScreen.js). Every line here was written for this version of the game and is
// marked NEW so the author can check it against the world bible.
//
//   title     the card's heading, in capitals
//   kind      'bad' | 'strange' | 'good' (the colour of its little door on the card)
//   lines     the card's lines. {weekday} {clock} {laps} {credits} {allies} {informed} are filled
//             from the facts of the run; a line whose fact is missing is left out.
//   captions  what is said during the scene: `at` seconds after it starts. `kind` as in the
//             other data files: 'narration' (default) or 'dialogue' with a `speaker`.
//   centre    optional words held in the middle of the screen at the very end
//   hint      one dry sentence for the title screen before the ending has been found

// The order of the little doors on the card, bad ones first and the best one last.
export const ENDING_ORDER = [
  'walker',
  'forfeit',
  'slow',
  'underfoot',
  'handed',
  'fell',
  'instep',
  'overhead',
  'centre',
  'driver',
  'evicted',
  'content',
  'curtains',
  'bus',
  'lost',
  'observer',
  'doors',
  'under',
  'lookup',
  'withdrawn',
];

const say = (at, text) => ({ at, text, kind: 'narration' });
const talk = (at, speaker, text) => ({ at, text, kind: 'dialogue', speaker });

export const ENDINGS = {
  walker: {
    title: 'RELIEVED OF DUTY', // NEW
    kind: 'bad',
    lines: [
      'The hallway let you go.', // NEW
      'Your legs did not get the message.', // NEW
      '{laps} laps, and not one mistake.', // NEW
    ],
    captions: [
      say(1, 'Rest, it said. So you are resting.'), // NEW
      say(5.5, 'Your feet keep going. It is easier than stopping.'), // NEW
      talk(10, 'A passer-by', 'Still smiling. Good.'), // NEW
      say(14, 'Everybody checks your face. Nobody checks their own.'), // NEW
    ],
    hint: 'The hallway has its own way out. Take it.', // NEW
  },

  forfeit: {
    title: 'THE LONG WAY', // NEW
    kind: 'bad',
    lines: [
      'You gave up the walk.', // NEW
      'The walk did not give up on you.', // NEW
      'Somebody else is walking it for you now. You watch.', // NEW
    ],
    captions: [
      say(1, 'You stop walking.'), // NEW
      say(3.5, 'The lights go out one at a time. Politely. Towards you.'), // NEW
      say(9, 'A comfortable chair. A very good view of the hallway.'), // NEW
      say(13, 'Your head is comfortable where it is.'), // NEW
      talk(17, 'A kind voice', "We'll keep count for you."), // NEW
    ],
    centre: 'AGAIN.', // NEW
    hint: 'Some people simply stop walking.', // NEW
  },

  slow: {
    title: 'LEFT STANDING', // NEW
    kind: 'bad',
    lines: [
      'You stopped to think once too often.', // NEW
      'The wall got a fresh coat.', // NEW
      'So did everything around you.', // NEW
    ],
    captions: [
      say(1, 'You stop to think. It takes a while.'), // NEW
      talk(5, 'A painter', "Don't mind us."), // NEW
      say(9.5, 'They paint right up to your shoes. Then round them.'), // NEW
      talk(14, 'A painter', "Lovely colour, isn't it? Hold still."), // NEW
    ],
    hint: 'Hesitate in the hallway. Then hesitate again.', // NEW
  },

  // --- The hallway's own: src/scenes/walk.js says how each happens. Nobody is hurt on screen;
  // each scene is the hallway afterwards, from where you are now. ---
  underfoot: {
    title: 'UNDERFOOT', // NEW
    kind: 'bad',
    lines: [
      'He looks at the floor all day.', // NEW
      'He saw you perfectly well.', // NEW
      'There is a new tile where you stood.', // NEW
    ],
    captions: [
      say(1, 'You are very low down. The floor is warm.'), // NEW
      say(6, 'Grey shoes go by. They do not go round.'), // NEW
      talk(11, 'Somebody', 'Was that one always a different pink?'), // NEW
    ],
    hint: "Stand in somebody's way.", // NEW
  },

  handed: {
    title: 'COME IN', // NEW
    kind: 'bad',
    lines: [
      'The door was never locked.', // NEW
      'It opens from your side now.', // NEW
      'Your hand is on the edge of it. Somebody is coming.', // NEW
    ],
    captions: [
      say(1, 'It is dark in here. There is more room than you would think.'), // NEW
      say(6.5, 'Somebody is walking past. They have not seen your fingers.'), // NEW
      say(12, 'You only want to ask them the time.'), // NEW
    ],
    hint: 'Get close enough to shake hands.', // NEW
  },

  fell: {
    title: 'NO BOTTOM', // NEW
    kind: 'bad',
    lines: [
      'It had no bottom. You checked.', // NEW
      'They tiled it over before lunch.', // NEW
      '{laps} laps, and one step to the left.', // NEW
    ],
    captions: [
      say(1, 'There is a small square of light. It is a long way up.'), // NEW
      talk(6, 'A painter', 'Does this one go anywhere?'), // NEW
      talk(9.5, 'Another painter', 'Not any more.'), // NEW
    ],
    hint: 'Keep your eyes on the walls.', // NEW
  },

  instep: {
    title: 'IN STEP', // NEW
    kind: 'bad',
    lines: [
      'There was nobody behind you.', // NEW
      'There is somebody in front of you now.', // NEW
      'You walk when they walk.', // NEW
    ],
    captions: [
      say(1, 'You are walking again. You do not remember starting.'), // NEW
      say(6, 'When they stop, you stop. One step later.'), // NEW
      say(12.5, 'They look round. There is nobody there.'), // NEW
    ],
    hint: 'Let somebody catch up with you.', // NEW
  },

  overhead: {
    title: 'HEAD ROOM', // NEW
    kind: 'bad',
    lines: [
      'It is quite comfortable, once you let go of the floor.', // NEW
      'Nobody has looked up yet.', // NEW
      'Somebody is coming. Keep very still.', // NEW
    ],
    captions: [
      say(1, 'The ceiling is cool against your back.'), // NEW
      say(6, 'From up here they all have the same hair.'), // NEW
      say(12, 'This one walks slowly. This one is counting doors.'), // NEW
    ],
    hint: 'Walk under it.', // NEW
  },

  centre: {
    title: 'RESTED', // NEW
    kind: 'bad',
    lines: [
      'You came back rested.', // NEW
      'You do not remember being tired.', // NEW
      'Your mother says you seem much better.', // NEW
    ],
    captions: [
      talk(1, 'A kind voice', 'How are you feeling today?'), // NEW
      talk(3.5, 'You', 'Tired.'), // NEW
      talk(5.5, 'A kind voice', 'How are you feeling today?'), // NEW
      talk(8, 'You', 'Fine?'), // NEW
      talk(10, 'A kind voice', 'How are you feeling today?'), // NEW
      talk(12.5, 'You', 'Rested.'), // NEW
      talk(14.3, 'A kind voice', 'Lovely.'), // NEW
      say(17, 'Your street. The tiles are such a nice colour.'), // NEW
      say(20, 'Everything is lovely.'), // NEW
    ],
    adult: {
      lines: ['You came back rested.', 'You do not remember being tired.', 'Your supervisor says you seem much better.'], // NEW
    },
    hint: 'Let the two grey coats catch you.', // NEW
  },

  // Caught after robbing a car.
  driver: {
    title: 'RIGHT OF WAY', // NEW
    kind: 'bad',
    lines: [
      'You took something out of a car.', // NEW
      'They let you keep the car.', // NEW
      'You may not get out of it.', // NEW
    ],
    captions: [
      say(1, 'Nobody shouts. Somebody hands you the keys.'), // NEW
      say(4.8, 'A blue door. A lamppost. A blue door.'), // NEW
      say(8.6, 'There is a padlock on the steering wheel. It is on your side.'), // NEW
      say(13.2, 'Somebody tries the handle. They are wearing your coat.'), // NEW
      say(16.2, 'Locked. You keep both hands on the wheel.'), // NEW
      say(19.8, 'A blue door. A lamppost. A blue door.'), // NEW
    ],
    child: { first: 'Nobody shouts. Somebody hands you the keys, and a cushion to sit on.' }, // NEW
    centre: 'THANK YOU FOR DRIVING', // NEW
    hint: 'What is in a parked car belongs to somebody.', // NEW
  },

  evicted: {
    title: 'NO FIXED ADDRESS', // NEW
    kind: 'bad',
    lines: [
      'Mom ran out of patience.', // NEW
      'The city has plenty of benches.', // NEW
      'Your door is grey now. It always was.', // NEW
    ],
    captions: [
      say(1, 'The bench in the square is free after dark. Nobody else wants it.'), // NEW
      say(6, 'Everything you own fits in one box. It is a good box.'), // NEW
      say(10.5, 'Across the street, somebody is painting a door.'), // NEW
      say(15, 'Grey suits it. Grey suits everything.'), // NEW
    ],
    adult: {
      lines: ['You were short three times.', 'The city has plenty of benches.', 'Your door is grey now. It always was.'], // NEW
    },
    hint: "A child can run out of chances at home. An adult can run out of rent.", // NEW
  },

  content: {
    title: 'CONTENT', // NEW
    kind: 'bad',
    lines: [
      'You are fine.', // NEW
      'You have been fine for days.', // NEW
      'Somebody asked what you used to worry about. You sold them a tablet.', // NEW
    ],
    captions: [
      say(1, 'It is a lovely morning. They have all been lovely.'), // NEW
      talk(5.5, 'Somebody', 'Better?'), // NEW
      talk(8, 'You', 'Much better, thank you.'), // NEW
      say(12.5, 'There is a cart. There is nobody behind it. It seems a shame.'), // NEW
    ],
    hint: 'Feel better. Then feel better again.', // NEW
  },

  curtains: {
    title: 'HOUSEHOLD UNDER REVIEW', // NEW
    kind: 'bad',
    lines: [
      'You filed two concerns.', // NEW
      'The kiosk thanked you both times.', // NEW
      'Nobody has filed one about you. Yet.', // NEW
    ],
    captions: [
      talk(1, 'You', "Mom? I'm home."), // NEW
      say(5, 'The coat hooks are empty. So are the rooms.'), // NEW
      say(9, 'The curtains are gone. The rails are still up.'), // NEW
      say(13.5, 'The kettle is still warm.'), // NEW
    ],
    adult: { first: 'Hello?' }, // NEW
    hint: 'The kiosk takes concerns. Try two.', // NEW
  },

  bus: {
    title: 'RETURN SERVICE', // NEW
    kind: 'strange',
    lines: [
      'You bought a ticket out.', // NEW
      'The bus went exactly where buses go.', // NEW
      '{credits} credits left. There is nothing to spend them on.', // NEW
    ],
    captions: [
      say(1, 'Sixty credits. The seat is very clean.'), // NEW
      say(5, 'Houses. More houses. The same lamppost, again and again.'), // NEW
      say(9.5, 'A tunnel. You hold your breath without meaning to.'), // NEW
      say(15, 'The bus slows down. The stop looks familiar.'), // NEW
      talk(19.6, 'The driver', 'Last stop. Mind the step.'), // NEW
    ],
    centre: 'LAST STOP', // NEW
    hint: 'Ask for a ticket.', // NEW
  },

  lost: {
    title: 'FORTY DAYS', // NEW
    kind: 'strange',
    lines: [
      'You went down under the station.', // NEW
      'Up here, forty days went by.', // NEW
      'The children made up a song about you. It is very catchy.', // NEW
    ],
    captions: [
      say(1, 'Dark under the station. You stop counting steps and start counting days.'), // NEW
      say(5.5, 'Forty marks on the wall. Not all of them are yours.'), // NEW
      say(10, 'Light, at last. It smells of fresh paint.'), // NEW
      talk(13.5, 'The children', 'Where did the quiet one go?'), // NEW
      talk(15.8, 'The children', 'Down the stairs where the red tiles grow.'), // NEW
      talk(18.1, 'The children', "Count to forty, don't look round,"), // NEW
      talk(20.4, 'The children', "someone's walking underground."), // NEW
    ],
    hint: 'The station goes further down than the trains do.', // NEW
  },

  observer: {
    title: 'CIVIC OBSERVER', // NEW
    kind: 'strange',
    lines: [
      'You were very helpful.', // NEW
      '{informed} names. Every one was written down.', // NEW
      'Your new coat is grey, and very warm.', // NEW
    ],
    captions: [
      say(1, 'The coat fits as if it had always been yours.'), // NEW
      say(5.5, 'A desk. A pen. A very good chair.'), // NEW
      say(10, 'Screen fourteen: a blue door. Nobody has come out today.'), // NEW
      talk(15, 'A colleague', "You'll get used to it. We all did."), // NEW
    ],
    child: {
      lines: ['You were very helpful.', '{informed} names. Every one was written down.', 'Your new coat is grey. The sleeves are rolled up twice.'], // NEW
      first: 'The coat is too big. You will grow into it, they say.', // NEW
    },
    hint: 'Be very, very helpful.', // NEW
  },

  doors: {
    title: 'THE SMALLEST DOOR', // NEW
    kind: 'strange',
    lines: [
      'You crawled to the last door.', // NEW
      'There was another one behind it.', // NEW
      'There is always another one.', // NEW
    ],
    captions: [
      say(1, 'Your bedroom. Smaller than you remember.'), // NEW
      say(5, 'Somebody is standing in it, looking up.'), // NEW
      say(9.5, 'Behind you, a door opens.'), // NEW
      say(13.5, 'Something much bigger than you looks in.'), // NEW
      say(17.5, 'It has your face. It looks just as surprised.'), // NEW
    ],
    hint: 'Get down low. Keep opening doors.', // NEW
  },

  under: {
    title: 'THE OTHER SIDE', // NEW
    kind: 'good',
    lines: [
      'You crawled out under the wall.', // NEW
      'Nobody noticed. That was the point.', // NEW
      'There was room for one more.', // NEW
    ],
    captions: [
      say(1, 'Under the wall the dirt is cold. Then it is not.'), // NEW
      say(6, 'Grass. Real grass. It needs cutting.'), // NEW
      say(10.5, 'No lampposts. The sky is just the sky.'), // NEW
      say(15, 'Some people are already here. One of them moves over.'), // NEW
    ],
    hint: 'The new wall is not finished at the bottom.', // NEW
  },

  lookup: {
    title: 'EVERYBODY LOOKED', // NEW
    kind: 'good',
    lines: [
      'You found people who had noticed too.', // NEW
      'Then everybody noticed at once.', // NEW
      'The square was very quiet. Nobody was afraid of it.', // NEW
    ],
    captions: [
      say(1, 'You look up.'), // NEW
      say(5, 'The person next to you looks up too.'), // NEW
      say(9, 'Then the next. Then everyone.'), // NEW
      say(13, 'The cameras turn, and turn, and cannot choose.'), // NEW
      say(18, 'One by one, their little lights go out.'), // NEW
    ],
    hint: 'Find five people who have noticed. Then look up.', // NEW
  },

  withdrawn: {
    title: 'WITHDRAWN', // NEW
    kind: 'good',
    lines: [
      'You turned back when nothing was different.', // NEW
      'So did somebody else. And somebody else.', // NEW
      'One stripe, on one crossing. Nobody here had ever taken anything back.', // NEW
    ],
    captions: [
      say(1, 'Nothing was wrong. You turned back anyway.'), // NEW
      say(5.5, 'On the other side of the wall, somebody stopped too.'), // NEW
      say(9, 'Then somebody else. Then three.'), // NEW
      say(13.5, 'The screen takes a long time to find the right colour for that.'), // NEW
      talk(18, 'A painter', 'White again. They rang this morning.'), // NEW
      talk(21, 'The other painter', 'Can they do that?'), // NEW
      say(24, 'It turns out they can.'), // NEW
    ],
    hint: 'One wrong turn is a mistake. Six is a number.', // NEW
  },
};

// The exit screen in WITHDRAWN: the screen every walk ends with (Draft 3's words for trial 0417),
// where the verdict usually is, a number that takes its time to settle.
export const WITHDRAWN_SCREEN = {
  trial: 'TRIAL 0417. SURFACE COLOUR.', // Draft 3 (the exit screen), cut before the verdict
  rate: 'ERROR RATE', // Draft 3
  settling: ['+0.3%', '+1.2%', '+2.4%', '+3.1%', '+4.6%', '+5.4%', '+4.8%', '+5.2%', '+4.9%'], // NEW
  settled: '+5%', // NEW
  verdict: 'WITHDRAWN.', // NEW
};

// The card's own words.
export const ENDING_SCREEN = {
  counter: 'ENDING {n}', // NEW (how many have been found is said underneath)
  found: '{found} OF {total} FOUND', // NEW
  isNew: 'NEW', // NEW
  again: 'WAKE UP', // NEW
  title: 'TITLE SCREEN', // NEW
  unknown: '?', // NEW (a door not found yet)
};

export const ENDING_IDS = ENDING_ORDER.slice();

// An ending as it goes for whoever was playing: `me` is 'child' or 'adult'. Where an ending has
// something of its own for them, its lines and its first caption are theirs.
export function endingFor(id, me) {
  const e = ENDINGS[id];
  const own = e && (me === 'child' || me === 'adult') && e[me];
  if (!own) return e;
  const captions = own.first ? [{ ...e.captions[0], text: own.first }, ...e.captions.slice(1)] : e.captions;
  return { ...e, lines: own.lines || e.lines, captions };
}

export const isEnding = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(ENDINGS, id);

// Turn a fact into words for the card: numbers as numbers, words as they are.
function factText(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return String(Math.round(v));
  if (typeof v === 'string' && v.trim() !== '') return v.trim();
  return null;
}

// The card's lines for this run: placeholders filled, lines with a missing fact left out.
export function endingLines(id, facts = {}) {
  const e = isEnding(id) ? endingFor(id, facts && facts.me) : null;
  if (!e) return [];
  const f = facts && typeof facts === 'object' ? facts : {};
  const out = [];
  for (const line of e.lines) {
    let missing = false;
    const text = line.replace(/\{(\w+)\}/g, (m, key) => {
      const v = factText(f[key]);
      if (v === null) missing = true;
      return v ?? m;
    });
    if (!missing) out.push(text);
  }
  return out;
}

// Everything the card shows, worked out without a page so it can be tested.
//   found: the ending ids this player has seen (this one included, or not: it is added)
export function endingCard({ id, found = [], facts = {} } = {}) {
  if (!isEnding(id)) return null;
  const seen = new Set((Array.isArray(found) ? found : []).filter(isEnding));
  seen.add(id);
  const total = ENDING_ORDER.length;
  const n = ENDING_ORDER.indexOf(id) + 1;
  const fill = (s) => s.replace('{n}', n).replace('{found}', seen.size).replace('{total}', total);
  const e = ENDINGS[id];
  return {
    id,
    title: e.title,
    kind: e.kind,
    lines: endingLines(id, facts),
    counter: fill(ENDING_SCREEN.counter),
    tally: fill(ENDING_SCREEN.found),
    doors: ENDING_ORDER.map((d) => ({ id: d, kind: ENDINGS[d].kind, lit: seen.has(d), current: d === id })),
  };
}

// Hints for the title screen: one per ending not found yet, in the card's order.
export function endingHints(found = []) {
  const seen = new Set(Array.isArray(found) ? found : []);
  return ENDING_ORDER.filter((id) => !seen.has(id)).map((id) => ({ id, hint: ENDINGS[id].hint }));
}

// The title screen's list: every ending, with its name once it has been seen and only a hint before.
export function endingList(found = []) {
  const seen = new Set(Array.isArray(found) ? found : []);
  return ENDING_ORDER.map((id) => ({
    id,
    kind: ENDINGS[id].kind,
    found: seen.has(id),
    text: seen.has(id) ? ENDINGS[id].title : ENDINGS[id].hint,
  }));
}
