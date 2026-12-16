// The Civic Comfort carts: approved, yellow and cream, and very kind. They take credits and sell
// calm. Every line is NEW, written for the game: to review. What the goods do is in
// src/data/items.js (USES) and src/game/comfort.js; the sellers believe every word they say, and
// nothing here tells the player otherwise.
//
//   x, z, yaw   the middle of the cart; yaw 0 serves customers to the south
//   goods       ids from src/data/items.js, at their own price

export const VENDORS = [
  {
    id: 'calm',
    sign: 'CALM', // NEW
    title: 'THE CALM COUNTER', // NEW
    lines: ['Feel better by the time you have finished reading this.'], // NEW
    x: 3.08, z: -1.9, yaw: -Math.PI / 2,
    hours: [420, 1230],
    coat: '#f0d98a',
    goods: ['calmTablet', 'quietTea', 'thanksCard'],
    calls: ['Something for the nerves?', 'You look like somebody who has been thinking.', 'First one is the hardest. After that you won\'t mind.'], // NEW
    bought: ['"There. Isn\'t that a weight off?"', '"See you tomorrow. People do."', '"You won\'t need the receipt. You won\'t remember having one."'], // NEW
  },
  {
    id: 'soft',
    sign: 'SOFT', // NEW
    title: 'SOFT SIGHT & SOUND', // NEW
    lines: ['For a city with the corners taken off.'], // NEW
    x: 6, z: 31, yaw: 0,
    hours: [480, 1200],
    coat: '#e8c6b8',
    goods: ['softGlasses', 'softPlugs', 'quietTea'],
    calls: ['Eyes tired? All that looking.', 'Try them on! Everybody looks nicer through these.', 'You don\'t have to hear all of it, you know.'], // NEW
    bought: ['"Oh, they suit you. You can\'t see it, but they do."', '"Leave them in. Most people leave them in."', '"Lovely. Now, what was it you were looking at?"'], // NEW
  },
  {
    id: 'news',
    sign: 'GOOD NEWS', // NEW
    title: 'THE GOOD NEWS', // NEW
    lines: ['Today: nothing. Tomorrow: more of it.'], // NEW
    x: 8.3, z: -40, yaw: -Math.PI / 2,
    hours: [400, 1140],
    coat: '#cfe0c8',
    goods: ['goodNews', 'fineBadge', 'thanksCard'],
    calls: ['Good News! Only good news!', 'Nothing happened! Read all about it!', 'Badges! Say it so that you don\'t have to say it!'], // NEW
    bought: ['"It\'s the same as yesterday\'s. That\'s what\'s so good about it."', '"Pin it where they can see it. They like to see it."', '"Thank you. And thank you for thanking them."'], // NEW
  },
  {
    id: 'little',
    sign: 'LITTLE EYES', // NEW
    title: 'LITTLE EYES', // NEW
    lines: ['Toys and sweets for good noticers. Tell us something, and get one free! (Not really. They are 2 credits.)'], // NEW
    x: 39.5, z: -20.5, yaw: Math.PI,
    hours: [440, 1080],
    coat: '#f4e08a',
    goods: ['goodSweet', 'firstObserver', 'goodNews'],
    calls: ['Who\'s been good? Who hasn\'t?', 'She asks questions! You pull the string and she asks!', 'Yellow tongues this way!'], // NEW
    bought: ['"Good. Now show me your tongue. Good!"', '"She\'s a very good listener. Put her where she can see the door."', '"Tell your friends. Then tell us what they said."'], // NEW
  },
  {
    id: 'sleep',
    sign: 'SLEEP WELL', // NEW
    title: 'SLEEP WELL', // NEW
    lines: ['Why should the day stop helping you when you lie down?'], // NEW
    x: -39.5, z: -20.5, yaw: Math.PI,
    hours: [600, 1290],
    coat: '#b9c6da',
    goods: ['bedVoice', 'calmTablet', 'quietTea'],
    calls: ['Bad dreams? Or just dreams?', 'It talks to you all night, very quietly. You don\'t have to do anything.', 'I used to dream. I don\'t miss it. I\'m told I don\'t miss it.'], // NEW
    bought: ['"Put it under the pillow. It knows what to say."', '"You\'ll wake up agreeing with it. Isn\'t that nice?"', '"Sleep soundly. It\'s for your safety."'], // NEW
  },
];

export const VENDOR_TEXT = {
  brand: 'CIVIC COMFORT', // NEW: on every cart
  approved: 'APPROVED', // NEW
  label: 'See what they sell', // NEW
  shut: 'A cloth over the counter. The bell says RING IF YOU ARE UPSET.', // NEW
  seller: 'Civic Comfort', // NEW: who is speaking
  price: '{n} credits', // NEW
  poor: 'Not enough credits', // NEW
  have: 'You have one', // NEW
};

// What comes of it. `at`: how calm you are (0 to 100) when it is first true.
export const CALM_TEXT = {
  steps: [
    { at: 35, text: 'You feel fine.' }, // NEW
    { at: 60, text: 'You feel fine. You try to remember the last time you did not, and it is like trying to remember a taste.' }, // NEW
    { at: 82, text: 'You feel so fine that you stop walking for a moment, to be fine properly.' }, // NEW
  ],
  forgot: 'There was something you had noticed. It will have been nothing.', // NEW
  nothingSeen: 'There is nothing there. It is a nice kind of nothing.', // NEW: looking closely through soft glasses
  voice: 'The voice by your pillow says good morning before you are awake. You say it back. You were not asleep, it says. You agree.', // NEW
};
