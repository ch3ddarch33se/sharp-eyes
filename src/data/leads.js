// Things to look into: what a stranger sells, says or asks for, and what is there when you go.
// Nobody says which of it is true. Everything here is NEW: to review. Where a line rests on a fact
// in the story documents, the fact is written beside it (for the author; never shown).
//
//   id      the lead
//   from    'cut': sold out of the case in the passage by South Road. '': begins by itself somewhere
//   price   credits (none: free)
//   ask     how it is written on the list in the case
//   tells   what the seller says when it is paid for
//   band    on the wristband while it is open: two or three words
//   note    the player's own note, under "To do" in the notebook
//   gives   things put in the bag when it begins; `takes` leave it when it is done
//   steps   { spot, label, line }: where to go (src/scenes/town/*.js puts the spots in the world).
//           `needs`: an item that must be in the bag, `needLine` the caption if it is not.
//   pay     credits at the end
//   number  a telephone number that goes into the notebook when it begins
//   calls   it is done when this number is called
//   after   the note once it is done: only what was there

export const LEADS = [
  {
    id: 'between',
    from: '',
    tells: 'A slip of paper is stuck to the bottom of your shoe. SOUTH ROAD. BETWEEN THE HOUSES. BRING CREDITS.', // NEW
    band: 'Between the houses', // NEW
    note: 'A slip of paper: SOUTH ROAD. BETWEEN THE HOUSES. BRING CREDITS.', // NEW
    steps: [{ spot: 'lead:case' }],
    after: 'There is a passage between the houses on South Road, past the bicycles. Somebody there sells things out of a case.', // NEW
  },
  {
    id: 'brick',
    from: 'cut',
    price: 2,
    ask: 'Something loose', // NEW
    tells: 'Over the canal, under the old line. Fourth arch. There\'s a brick in there that isn\'t holding anything up.', // NEW
    band: 'The fourth arch', // NEW
    note: 'Over the canal, under the old railway: the fourth arch. A loose brick.', // NEW
    steps: [{ spot: 'lead:brick', label: 'Pull the loose brick', line: 'Behind it, rolled up small: a paper bracelet, the kind a hospital gives you. The name has been cut out. The date is sixty years old.' }], // NEW (bible: he was committed about 60 years ago; "Marr's hospital stay was erased")
    gives: [],
    ends: ['bracelet'],
    after: 'A paper hospital bracelet, sixty years old. Somebody cut the name out and kept the rest.', // NEW
  },
  {
    id: 'voice',
    from: 'cut',
    price: 3,
    ask: 'A number that answers', // NEW
    tells: 'Any box will do. 3100. Let it ring. They\'re very polite.', // NEW
    band: 'Call 3100', // NEW
    note: 'From any telephone box: 3100.', // NEW
    number: '3100',
    calls: '3100',
    steps: [],
    after: 'I called 3100. They told me nobody is missing.', // NEW (bible: the lost "are on no memorial. Ask a kiosk and it says RECORDS UNAVAILABLE")
  },
  {
    id: 'box',
    from: 'cut',
    ask: 'Carry something for me', // NEW
    tells: 'One box. Ninth arch, over the canal. Put it down, don\'t knock. You didn\'t get it from me and it doesn\'t rattle.', // NEW
    band: 'The ninth arch', // NEW
    note: 'A sealed box for the ninth arch, over the canal. Put it down. Do not knock.', // NEW
    gives: ['sealedBox'],
    takes: ['sealedBox'],
    steps: [{ spot: 'lead:arch9', label: 'Put the box down', needs: 'sealedBox', needLine: 'There is nothing to put down.' }], // NEW
    line: 'The shutter goes up a hand\'s width. The box goes in. Fifteen credits come out. "Did you open it?" A pause. "No. Nobody ever does."', // NEW (bible: the trial "tests whether they'll stay silent")
    pay: 15,
    after: 'I carried a box to the ninth arch. They asked if I had opened it. They seemed to know.', // NEW
  },
  {
    id: 'horses',
    from: 'cut',
    price: 4,
    ask: 'Something to look at', // NEW
    tells: 'The fair, over the canal. It hasn\'t turned in years. Never mind the paint. Look at their necks.', // NEW
    band: 'The horses', // NEW
    note: 'The old fair over the canal. Look at the horses\' necks.', // NEW
    steps: [{ spot: 'lead:horse', label: 'Look at its neck', line: 'A name, scratched into the paint. The next horse has one too. They all have one. Somebody has been back since, and gone over the letters.' }], // NEW (bible: "nobody kept saying them")
    after: 'Every horse has somebody\'s name scratched into its neck. I asked the kiosk about one of them once I was home. RECORDS UNAVAILABLE.', // NEW
  },
  {
    id: 'hooks',
    from: 'cut',
    price: 5,
    ask: 'Somewhere nobody hangs a coat', // NEW
    tells: 'Blue door on the bank, over the canal. There\'s a row of hooks outside. Don\'t ask about the hooks. Count them.', // NEW
    band: 'The blue door', // NEW
    note: 'The blue door on the far bank. Count the hooks outside.', // NEW
    steps: [{ spot: 'lead:hooks', label: 'Count the hooks', line: 'Eleven hooks, and a date under each, in the same hand. There is nothing on ten of them. On the last one there is a wet umbrella.' }], // NEW
    after: 'Eleven hooks with a date under each. The oldest is ninety-eight years ago. The newest is in March.', // NEW (bible: it first appeared about 100 years ago)
  },
  {
    id: 'panels',
    from: 'cut',
    price: 8,
    ask: 'Where the wall keeps its spares', // NEW
    tells: 'Last arch. It goes all the way through. Read the labels, then come back, and don\'t run, they notice running.', // NEW
    band: 'The last arch', // NEW
    note: 'The last arch goes all the way through. Read the labels.', // NEW
    steps: [{ spot: 'lead:panels', label: 'Read the labels', line: 'The wall, lying down, in stacks. Every piece has a label. They are not for the edge of the city. MIDDLE ROAD. SOUTH ROAD. HOME STREET.' }], // NEW (bible: the city is "slowly being turned into a bigger version of the hallway")
    after: 'Behind the last arch they keep pieces of the wall. Each one is labelled. One of the labels is my street.', // NEW
  },
  {
    id: 'bun',
    from: '',
    tells: '"You\'ve got a bag," somebody by the fire says. They look at it, not at you. "Is there anything to eat in it?"', // NEW
    band: 'Something to eat', // NEW
    note: 'Somebody at the fire under the arches is hungry. The grocer sells buns.', // NEW
    takes: ['bun'],
    steps: [{ spot: 'lead:fire', label: 'Give them the bun', needs: 'bun', needLine: 'You have nothing to eat on you. The fire does not mind.' }], // NEW
    line: 'They break it in two and give you the bigger half. "Four of us went in, from the ward. It was a job, they said. I still buy for four."', // NEW (bible: "The first test subjects were psychiatric patients and prisoners. Many never came back")
    after: 'I gave somebody a bun. They still buy for four.', // NEW
  },
];

// The case itself.
export const CASE = {
  label: 'Look in the case', // NEW
  shut: 'The case is shut. Somebody has chalked BACK SOON on it, a long time ago.', // NEW
  title: 'THE CASE', // NEW
  lines: ['No names. No refunds.', 'You can not un-buy it.'], // NEW
  price: '{n} cr', // NEW
  free: 'pays', // NEW
  poor: 'Not enough credits', // NEW
  had: 'sold', // NEW
  none: 'The lining of the case, and a smell of matches. "That\'s everything I know. Go and look at some of it."', // NEW
  speaker: 'Somebody in a long coat', // NEW
};

// The other one, in the night market over the canal: cheaper, and quicker to answer. What they sell
// is wrong, or it is what the city says itself. Nobody in the game says so.
export const CHEAP = {
  label: 'Hear a fact', // NEW
  shut: 'A card on the counter: FACTS. ONE CREDIT. BACK AT DUSK.', // NEW
  poor: '"One credit. I\'m not a charity, I\'m a fact."', // NEW
  price: 1,
  facts: [
    '"The bronze man built the walk himself. Out of his own pocket. Dug it with a spoon."', // NEW
    '"You can do it in four, if you walk on the left. My cousin does it in four."', // NEW
    '"The grey coats are twins. Same two, always have been. They don\'t age, they get dry-cleaned."', // NEW
    '"There\'s sea on the other side of the wall. I\'ve smelled it. They keep the wall up so the fish don\'t get in."', // NEW
    '"Everybody who goes to the Centre comes back happier. I\'ve met them. Happier."', // NEW
    '"The cameras are empty. Lamppost ones. Pigeon inside, most of them."', // NEW
    '"Mr. Okafor moved to the coast. He sent a card. I\'ve seen the card."', // NEW
  ],
  again: '"That\'s the lot. They get truer if you hear them twice. That\'s one credit."', // NEW
  speaker: 'Somebody with a tray', // NEW
};

// The page in the notebook.
export const LEAD_PAGE = {
  tab: 'To do', // NEW
  empty: 'Nothing. Nobody has asked you for anything yet.', // NEW
};
