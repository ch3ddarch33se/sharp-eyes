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
