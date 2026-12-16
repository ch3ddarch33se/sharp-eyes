// Sitting on the pavement with a paper cup. What passers-by do, as one caption each.
// Everything here is NEW. Lines are what is seen; a quoted line is what is said.
// Nobody is ever cruel on screen: the worst is implied.

export const BEGGING = {
  sit: 'You sit down on the pavement and put the cup in front of you.', // NEW
  noCup: 'You would need something for people to put things in.', // NEW
  stand: 'You get up. Your knees have opinions.', // NEW
  label: 'Sit down with the cup', // NEW: the prompt
  stopLabel: 'Get up', // NEW
};

export const BEG_LINES = {
  coin: [
    'A coin drops into the cup without anybody slowing down.', // NEW
    'Somebody stops, finds a coin, and looks round before they drop it in.', // NEW
    '"Don\'t tell anyone I did that."', // NEW
    'A coin, put in very carefully, as if the cup might bite.', // NEW
    'Two coins. "Get yourself something warm."', // NEW
    'A coin, and a quick look at the camera on the lamppost.', // NEW
    '"I was where you are once. Not for long." A coin.', // NEW
    'Someone empties their pocket into the cup: coins, a button, a bus ticket. Mostly coins.', // NEW
    'A coin. "Is this allowed now?" They do not wait for an answer.', // NEW
    'A coin drops in. The hand that dropped it was shaking a little.', // NEW
  ],
  coinKind: [
    '"You remember me? Here." Two coins.', // NEW: somebody who knows the player
    '"You helped me the other day. Fair\'s fair." A coin.', // NEW
    '"Does anybody know you\'re out here?" A coin anyway.', // NEW
  ],
  coinChild: [
    'A child drops in one coin, very seriously, and runs back to their parent.', // NEW
    'A child puts in a coin and then asks whether they can have it back. They let you keep it.', // NEW
  ],
  // `item`: what is left beside the cup (src/data/items.js).
  food: [
    { line: 'Half a bun, wrapped in a napkin, put down beside the cup.', item: 'bun' }, // NEW
    { line: '"I don\'t have coins. Do you like apples?" They do not wait to find out.', item: 'apple' }, // NEW
    { line: 'Somebody leaves a bun on the pavement next to you, as if they dropped it by accident.', item: 'bun' }, // NEW
    { line: '"I bought two by mistake." A bun. It does not look like a mistake.', item: 'bun' }, // NEW
    { line: 'A paper cup of tea, set down beside the other cup. "It\'s still hot."', item: 'tea' }, // NEW
  ],
  look: [
    'Somebody slows down, reads the cup, and speeds up again.', // NEW
    'A long look. Not unkind. Then they keep walking.', // NEW
    'They pat their pockets as if looking for a coin, and keep patting until they are past.', // NEW
    '"Sorry. Sorry." They are not sure what for.', // NEW
    'A child stares at you until they are pulled along by the hand.', // NEW
    'Somebody looks at the cup, then at your shoes, then away.', // NEW
    '"How old are you?" They do not stay for the answer.', // NEW
    'They nod at you as if you were a neighbour. In a way you are.', // NEW
  ],
  cross: [
    'Somebody sees you from a distance and crosses the road.', // NEW
    'A couple stop talking as they come near, and start again once they are past.', // NEW
    'They take a wide step round the cup, the way you would round a puddle.', // NEW
    'Somebody turns round and goes back the way they came.', // NEW
    'Someone walks past writing something in a small book.', // NEW
  ],
  kick: [
    'A shoe catches the cup. It rolls into the gutter. They do not look back.', // NEW
    'The cup goes over. Somebody walks on through the coins without stopping. You pick them up again.', // NEW
    '"Get up. People are looking." The cup is knocked flat on the way past.', // NEW
  ],
  official: [
    'A grey coat stops in front of you. "Not here. Up you get." They write something down.', // NEW
    'Polished shoes, then a grey coat. "This pavement is for walking." A note is made.', // NEW
    '"Name?" They do not need it. They already have it written. "Move along."', // NEW
    'A grey coat crouches to your height, which is worse. "Is everything all right at home?" They write the answer you did not give.', // NEW
  ],
};
