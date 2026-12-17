// What the player can carry. Everything here is NEW, written for the game: to review.
//
//   name    how it is written in the bag and on a shop counter
//   note    one dry line in the notebook's "In my bag" page
//   price   what a shop asks for it, in credits (no price: it cannot be bought)
//   many    more than one can be carried (no `many`: one at a time)
//
// The red scarf is never an item. A district that sells something uses these ids.

export const ITEMS = {
  bun: { name: 'Bun', note: 'Yesterday\'s. Still a bun.', price: 3, many: true }, // NEW
  apple: { name: 'Apple', note: 'Waxed until it shines. It tastes of very little.', price: 2, many: true }, // NEW
  tea: { name: 'Tea', note: 'A paper cup of tea. Warm, and something to hold.', price: 2, many: true }, // NEW
  newspaper: { name: 'Newspaper', note: 'Today\'s. The weather is fine again.', price: 1 }, // NEW
  parcel: { name: 'Parcel', note: 'Brown paper and string. The address is a number.' }, // NEW
  paperCup: { name: 'Paper cup', note: 'Empty. Somebody could put something in it.', price: 1 }, // NEW
  torch: { name: 'Torch', note: 'A hand lamp. For after dark.', price: 12 }, // NEW
  chalk: { name: 'Chalk', note: 'A stub of white chalk. It writes on anything flat.', price: 2, many: true }, // NEW
  redPaint: { name: 'Small pot of paint', note: 'Left-over paint from the Old Quarter. A colour nobody paints with any more.' }, // NEW
  hairRibbon: { name: 'Hair ribbon', note: 'Somebody will be looking for this.' }, // NEW
  seeds: { name: 'Seeds', note: 'A paper packet. The picture on it is of something green.', price: 2, many: true }, // NEW
  wateringCan: { name: 'Watering can', note: 'Borrowed from the allotments. It leaks a little.' }, // NEW
  busPass: { name: 'Bus pass', note: 'Good for today\'s rides. Punched with the date.', price: 8 }, // NEW
  key8: { name: 'Key', note: 'From the caretaker. A paper tag with an 8 on it.' }, // NEW
  tinLabel: { name: 'Tin label', note: 'Peeled off a paint tin. 0417/52.' }, // NEW
  bracelet: { name: 'Paper bracelet', note: 'From a hospital. WARD 4. The name has been cut out.' }, // NEW
  sealedBox: { name: 'Sealed box', note: 'String, wax, no address. It does not rattle.' }, // NEW
  // Three of our own that a district could sell.
  soap: { name: 'Soap', note: 'Unscented. Every bar in the city is unscented.', price: 2 }, // NEW
  pencil: { name: 'Pencil', note: 'Short, sharpened at both ends.', price: 1 }, // NEW
  matches: { name: 'Matches', note: 'A small box. Eleven left.', price: 1 }, // NEW
  // What the Civic Comfort carts sell (src/data/vendors.js). What each really does is in
  // USES below, and is never said at the counter.
  calmTablet: { name: 'Calm tablet', note: 'Small, round, the colour of nothing. Take one when you notice you are noticing.', price: 5, many: true }, // NEW
  quietTea: { name: 'Quiet tea', note: 'It goes cold very slowly. So do you.', price: 3, many: true }, // NEW
  softGlasses: { name: 'Soft glasses', note: 'Everything a little warmer, and a little further away.', price: 12 }, // NEW
  softPlugs: { name: 'Ear softeners', note: 'Two pieces of wax. For a city with the corners taken off.', price: 7 }, // NEW
  goodNews: { name: 'The Good News', note: 'Four pages. All of it good.', price: 1, many: true }, // NEW
  fineBadge: { name: 'Badge', note: 'It says I AM FINE. People nod at it.', price: 5 }, // NEW
  thanksCard: { name: 'Thank-you card', note: 'Already filled in. It only wants your name.', price: 4, many: true }, // NEW
  bedVoice: { name: 'Bedside voice', note: 'A little speaker for the pillow. It only says kind things.', price: 10 }, // NEW
  firstObserver: { name: 'My First Observer', note: 'A doll with a notepad. Pull the string and it asks about your day.', price: 8 }, // NEW
  goodSweet: { name: 'Good sweet', note: 'It turns your tongue yellow, so that everybody can see you have been good.', price: 2, many: true }, // NEW
};

// What can be done with a thing from the inventory. What is not here can only be carried.
//   label    on the button; `off`: what the button says while it is worn
//   says     what happens, in turn
//   gone     it is used up
//   wear     'eyes' | 'ears' | 'coat': put on and taken off instead
//   calm     how much calmer it makes you (src/game/comfort.js); real food does the opposite
//   ease     how much less closely they watch
//   forget   one thing you had noticed goes
export const USES = {
  bun: { label: 'Eat', gone: true, calm: -4, says: ['Dry, and heavy, and real. You feel a bit more like yourself.', 'You eat it in four bites. There are crumbs on your coat, and you leave them there.'] }, // NEW
  apple: { label: 'Eat', gone: true, calm: -7, says: ['It is sour. Your whole face wakes up.', 'Crunch. Somebody across the street looks round at the noise.'] }, // NEW
  tea: { label: 'Drink', gone: true, calm: -3, says: ['Too hot. You drink it anyway.', 'It burns your tongue a little. You are very awake.'] }, // NEW
  newspaper: { label: 'Read', says: ['FINE AGAIN TOMORROW. Under it, a drawing of the sun.', 'Page two is the winners of the tidy street award. Your street came second, to the same street.', 'The crossword has one clue, and it has been filled in for you.'] }, // NEW
  matches: { label: 'Strike one', says: ['It flares, and goes out. For a second you could see your own hand very clearly.', 'Yellow, then blue, then smoke.'] }, // NEW
  calmTablet: { label: 'Take one', gone: true, calm: 15, ease: 20, forget: true, says: ['It tastes of chalk. Then it does not taste of anything. You were worried about something.', 'You swallow it. The street goes on, a little more slowly.', 'You were in the middle of a thought. It was not a good one. It is gone.'] }, // NEW
  quietTea: { label: 'Drink', gone: true, calm: 8, ease: 8, says: ['Warm all the way down, and then warm all the way up.', 'You finish it. You could not say what it tasted of.'] }, // NEW
  softGlasses: { label: 'Put on', off: 'Take off', wear: 'eyes', calm: 6, says: ['Oh. That is better. Nothing has an edge.'], done: 'Everything has its edges back. It is rather a lot of edges.' }, // NEW
  softPlugs: { label: 'Put in', off: 'Take out', wear: 'ears', calm: 4, says: ['The city goes a long way off.'], done: 'Everything is very loud. It was always this loud.' }, // NEW
  fineBadge: { label: 'Pin on', off: 'Take off', wear: 'coat', calm: 5, says: ['You pin it on. You check, in a window, that it is straight. It is.'], done: 'You put it in your pocket. Your coat has two small holes in it now.' }, // NEW
  goodNews: { label: 'Read', gone: true, calm: 5, ease: 4, says: ['NOTHING HAPPENED, AND HERE IS WHY THAT IS GOOD. You read it twice.', 'A man in New Rows has gone a whole year without a question. There is a photograph of him, smiling at the photographer.', 'The weather was fine. The weather will be fine. You find that you had hoped so.'] }, // NEW
  thanksCard: { label: 'Sign it', gone: true, calm: 6, ease: 14, says: ['THANK YOU FOR LOOKING AFTER ME. You sign. Your name looks nice there.', 'You post it in the nearest slot. It was open before you got to it.'] }, // NEW
  bedVoice: { label: 'Listen', calm: 4, says: ['"You did very well today," it says. It is morning. You say thank you.', '"There is nothing behind you," it says, kindly. You had not asked.'] }, // NEW
  firstObserver: { label: 'Pull the string', calm: 3, says: ['"WHO did you see today?"', '"What were they CARRYING?"', '"Good! Now tell a GROWN-UP!"'] }, // NEW
  goodSweet: { label: 'Suck it', gone: true, calm: 4, ease: 5, says: ['Lemon, probably. Your tongue goes yellow.', 'A grown-up sees your tongue and says well done.'] }, // NEW
};

// The inventory (src/ui/inventory.js).
export const INVENTORY_TEXT = {
  title: 'Inventory', // NEW
  shopKeys: '↑ ↓ choose · Enter or click to pick · Esc to close', // NEW: under every list of choices
  empty: 'Your pockets are empty.', // NEW
  emptyNote: 'Shops, stalls and carts sell things. Some things are just lying about.', // NEW
  worn: 'on', // NEW
  carry: 'You can’t use this from here.', // NEW
  keys: '← → ↑ ↓ choose · Enter or click to use · {keys} to close', // NEW
};

export const ITEM_IDS = Object.keys(ITEMS);

// Words on the bag page that are not items.
export const BAG_TEXT = {
  credits: '{n} credits', // NEW
  oneCredit: '1 credit', // NEW
  empty: 'Nothing in my bag but the lining.', // NEW
  many: '× {n}', // NEW: how many of a thing
};

// Words the notebook shows that are not in src/data/clues.js NOTEBOOK.
export const NOTE_TEXT = {
  noNoticed: 'Nothing written down yet. The city is full of small things.', // NEW
  noNumbers: 'No numbers yet. They are printed, scratched and spoken all over the city.', // NEW
  noPeople: 'Nobody knows me yet. Or nobody has said so.', // NEW
  pages: '1–6 or ← → to turn the page', // NEW
  isNew: 'new', // NEW: the soft mark beside the newest entry
  knows: 'knows', // NEW: "The grocer knows: ..."
};
