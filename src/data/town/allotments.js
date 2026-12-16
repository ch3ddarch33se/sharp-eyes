// The allotments: every word a player can read or hear there. All NEW, written from the facts in
// src/data/clues.js (okafor.plot, okafor.flyer) and docs/world-bible.md (Mr. Okafor; the fake
// "YOU'RE NOT CRAZY" flyers). There is no lamppost in here, so people talk a little more freely.
// Lists are said one after another, round and round, so that a thing answers differently each time.

export const GATE_SIGN = ['ALLOTMENTS', 'PLEASE SHUT THE GATE', 'NO DIGGING AFTER DARK']; // NEW
export const GATE = {
  label: 'Read the sign on the gate', // NEW
  title: 'ALLOTMENTS', // NEW
  lines: ['Please shut the gate.', 'No digging after dark.', 'Plots to let: ask at the hut.', 'Underneath, scratched into the paint: no lights in here, thank God.'], // NEW
  again: [
    'The gate has not been shut in years. It has grown into the hedge.', // NEW
    'There is no lamppost on this side of the hedge. You look for one anyway.', // NEW
    'Somebody has oiled the hinge. It does not squeak. Nothing in here squeaks.', // NEW
  ],
};

// Numbers on the plot posts; plot 12 has a name.
export const OKAFOR = 'OKAFOR'; // canon (the surname), on plot 12
export const VACANT = 'TO LET'; // NEW

export const PLOT12 = {
  label: 'Read the name on plot 12', // NEW
  lines: [
    '12. OKAFOR. Painted by hand, and painted again, recently.', // NEW
    'The soil is dark and wet. Somebody watered it this morning.', // NEW
    'The beans are tied up with green string. Not one has been let go to seed.', // NEW
    'The weeds have been pulled and laid in a neat row, as if somebody might want to check.', // NEW
  ],
};

export const SHED12 = {
  flyer: {
    label: 'Read the paper behind the door', // NEW
    title: "YOU'RE NOT CRAZY", // NEW (bible: the flyers)
    lines: ['You noticed. Other people noticed too.', 'You are not the only one.', 'Call 5505.', 'In pencil, pressed hard: THURSDAY'], // NEW
    again: [
      'Pinned where nobody sees it unless the door is shut. He shut the door.', // NEW
      'The paper is good paper. Better than anything else in the shed.', // NEW
      'THURSDAY, in pencil. Underlined twice. The second line is shakier.', // NEW
    ],
  },
  calendar: {
    label: 'Look at the calendar', // NEW
    title: 'GARDENER\'S CALENDAR', // NEW
    lines: ['Sow beans. Earth up potatoes. Net the cabbages.', 'Every day crossed off in the same blue pen.', 'Then a Thursday, circled.', 'After that, nothing is crossed off at all.'], // NEW
    again: [
      'Somebody has turned the page since. The new month is blank and very clean.', // NEW
      'Under the circled Thursday, very small: 7 pm. Bring nothing.', // NEW
      'The picture for the month is of a garden. It looks like the city did, once.', // NEW
    ],
  },
  tools: {
    label: 'Look at the tool wall', // NEW
    lines: [
      'Every tool hangs over its own painted outline.', // NEW
      'The spade is gone. Its outline is still there, waiting.', // NEW
      'One outline has no tool on it. It is the shape of a pair of glasses.', // NEW
      'Somebody has put the hoe back on the rake\'s outline. Somebody else, then.', // NEW
    ],
  },
  chair: {
    label: 'Sit by the window', // NEW
    lines: [
      'From the chair you can see the whole plot, and the gate.', // NEW
      'The chair still has the shape of somebody in it.', // NEW
      'A cup on the sill, with a ring of old tea in it. You leave it where it is.', // NEW
      'From here you would see anybody coming. You would have time to put the kettle on.', // NEW
    ],
  },
  stiff: 'The door is not locked. Only stiff.', // NEW
};

export const SCARECROW = {
  label: 'Say hello to the scarecrow', // NEW
  lines: [
    'Morning.', // NEW
    'It wears a long grey coat, buttoned wrong.', // NEW
    'Somebody has drawn a wristband on its wrist, in biro.', // NEW
    'You nod. It does not nod back. Fair enough.', // NEW
    'Its head is turned toward plot 12. It was facing the gate last time.', // NEW
  ],
};

export const TEA = {
  label: 'Sit down for a cup of tea', // NEW
  cold: 'The pot is cold under its cosy. Tea is between eight and seven.', // NEW
  lines: [
    'A pot under a knitted cosy. Somebody pours you one without asking.', // NEW
    '"No lampposts in here," somebody says, to nobody. Then they all talk about slugs.', // NEW
    'Biscuits in a tin that says SCREWS. It has always said SCREWS.', // NEW
    '"Not since that Thursday," somebody says, and stirs, and stirs.', // NEW
    '"Beans want water whether the man is here or not." Nobody asks which man.', // NEW
  ],
  got: 'You keep the cup. Nobody minds.', // NEW
};

export const HUT = {
  seeds: {
    label: 'Take a packet of seeds (2 in the tin)', // NEW
    took: 'You drop two credits in the tin and take a packet. The picture is of something green.', // NEW
    broke: 'The tin is for paying. You have nothing to put in it.', // NEW
    full: 'You have seeds already. Plant those first.', // NEW
  },
  rota: {
    label: 'Read the watering rota', // NEW
    title: 'WATERING ROTA', // NEW
    lines: ['3: Mon Wed Fri', '5 and 6: the old one (all of them)', '9: when it rains, it rains', '12: a tick every day. No initials.'], // NEW
    again: [
      'Plot 12 has a tick for every day this month. All in the same hand as plot 5.', // NEW
      'At the bottom: IF YOU BORROW THE CAN, BRING THE CAN.', // NEW
      'Somebody has rubbed out a name at the top and written THE GARDENER. It fits better.', // NEW
    ],
  },
  kettle: {
    label: 'Put the kettle on', // NEW
    lines: [
      'It takes its time. Everything in here does.', // NEW
      'It whistles. Outside, somebody shouts "Two sugars!" without looking up.', // NEW
      'There is a tin of tea, a tin of sugar, and a tin labelled THINGS. You do not open THINGS.', // NEW
    ],
  },
  can: {
    borrow: 'Borrow the watering can', // NEW
    back: 'Hang the watering can back up', // NEW
    took: 'A green can with a hole near the bottom. Walk fast.', // NEW
    hung: 'Back on its hook. It drips on the floor for a while.', // NEW
  },
};

export const PLANT = {
  look: 'Look at the empty plot', // NEW
  sow: 'Plant your seeds', // NEW
  check: 'Look at what you planted', // NEW
  empty: [
    'A plot nobody has. A board on a stick says TO LET.', // NEW
    'Good soil. Somebody dug it over and then stopped.', // NEW
    'If you had seeds, they would go here. Nobody would mind.', // NEW
  ],
  sown: 'You make a row with your finger and drop them in. Now it is a matter of mornings.', // NEW
  stages: [
    ['Bare soil, with your row in it. Nothing yet. Give it a night.'], // NEW
    ['Something has come up! Small and green and in a straight line.', 'Somebody has put a little stick beside each one.'], // NEW
    ['Proper leaves now. Somebody else has been watering it too.', 'A label in a hand that is not yours: COMING ALONG.'], // NEW
    ['It is taller than the label. You have no idea what it is. It is doing very well.', 'Somebody has tied it to a cane, carefully, the way you would for a friend.'], // NEW
  ],
};

export const THINGS = {
  butt: {
    label: 'Look into the water butt', // NEW
    lines: [
      'Rainwater. Cold. A leaf going round and round.', // NEW
      'A cup tied on with string, for anybody.', // NEW
      'Your face, and the sky behind it, and nothing else up there.', // NEW
    ],
  },
  compost: {
    label: 'Look at the compost', // NEW
    lines: [
      'Warm when you hold a hand over it. That is what it is for.', // NEW
      'Eggshells, tea leaves, and a leaflet torn into very small pieces.', // NEW
      'A sign: GREEN IN, BROWN IN, NOTHING ELSE IN. Under it: NO LEAFLETS.', // NEW
    ],
  },
  bees: {
    label: 'Listen to the bees', // NEW
    lines: [
      'They are busy. They do not care who you are.', // NEW
      'A card pinned to the hive: TELL THE BEES. It does not say what.', // NEW
      'One lands on your sleeve, has a look, and leaves.', // NEW
      'The hum is louder than the city. For a moment that is all there is.', // NEW
    ],
  },
  greenhouse: {
    label: 'Look at the seedlings', // NEW
    lines: [
      'Seedlings in yoghurt pots, labelled in pencil: BEANS. BEANS? NOT BEANS.', // NEW
      'Tomatoes, still green. The thermometer says warm. It always says warm.', // NEW
      'A pot with nothing in it, labelled FOR 12. Watered all the same.', // NEW
    ],
  },
  apple: {
    label: 'Pick an apple', // NEW
    took: 'A small hard apple. It tastes of the tree.', // NEW
    done: 'You had one today. The tree is not a shop.', // NEW
  },
  shed: {
    label: 'Look at the shed', // NEW
    lines: [
      'Painted blue, then green, then blue again. All of it shows.', // NEW
      'A padlock, hanging open. Nobody locks anything in here.', // NEW
      'A window box on a shed. Somebody had ideas.', // NEW
    ],
  },
  bike: 'An old green bicycle against the hedge. The saddle has been sat on by one person for a long time.', // NEW (the lead's bicycle)
};

// What the gardener mutters while working, when the player is near (the gardener is also a talker).
export const GARDENER_SAYS = [
  'Hang on. Look up. Mackerel sky.', // NEW
  'Slugs. Every year, slugs.', // NEW
  'Water at the roots, not on the leaves.', // NEW
  'There you are, number twelve. Last but not least.', // NEW
];
