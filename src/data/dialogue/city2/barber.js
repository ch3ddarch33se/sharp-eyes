// The barber at the market. One haircut for everybody, and no mirror since spring. Wants: his mirror
// back. Habit: snips the air while he talks and calls everything "short back and sides". Afraid of:
// his own face, now that he cannot check it. Will only say when asked about the scarf or his old
// book: his father's book has a man in a red scarf every month for years, and then nothing, and he
// was not the kind to walk away. (Points to the notice at the station, clue 'bronze.notice'.)
// All NEW.

export default {
  id: 'barber',
  name: 'Barber',
  role: 'adult',
  hint: 'Ask about the haircut, the mirror, his old book…', // NEW
  points: 'bronze.notice',
  greeting: [
    // NEW
    'Morning. Short back and sides? It\'s the only one I do. It\'s the only one anybody does.',
    'Sit, sit. I can\'t show you the result, mind. No mirror since spring.',
    'You\'ve got hair. Good. Lot of people coming in with hair today.',
    'Good morning. Chair\'s warm. The last fellow left in a hurry. They all do now.',
    'Ah, a customer. Or a talker. Either\'s welcome, talkers tip less.',
    'Late in the day for a trim. Late in the day for anything, really.',
  ],
  metAgain: ['Back so soon? It hasn\'t grown. I\'d know. I\'ve got an eye.', 'You again. Your parting\'s still on the left. Good. Keep it there.'], // NEW
  first: [
    {
      id: 'scarf',
      keywords: ['scarf', 'red scarf', 'book', 'appointment', 'regular', 'your father'],
      lines: [
        // NEW
        'My father kept a book. A man in a red scarf, first Tuesday of every month, for years. Then the book just stops.',
        'Paid a month ahead, that red scarf. My father kept the coins in an envelope. Never collected. He wasn\'t a walk-away sort.',
        'Grey coat, red scarf, sat very still. Father said he was the only one who never asked for a mirror. Then he stopped coming.',
      ],
    },
    {
      id: 'mirror',
      keywords: ['mirror', 'haircut', 'hair', 'trim', 'cut', 'barber', 'short back', 'chair', 'scissor'],
      lines: [
        // NEW
        'They took the mirror in spring. Reflective surfaces, the form said. I said, it\'s a barbershop. The form didn\'t answer.',
        'One haircut on the card now. Short back and sides. I used to do a lovely quiff. A quiff was an adventure.',
        'Without the mirror I talk the customer through it. "That\'s the back, very even." They have to trust me.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'Number Twelve? Thick hair. Hard work. I haven\'t had to fight a head like that since.',
      'He told jokes in the chair. Not the safe kind. I laughed anyway. I\'m sorry I did. I\'m not sorry I did.',
      'I don\'t say where heads go after they leave my chair.',
    ],
    curtains: [
      // NEW
      'Curtains are a haircut for a house. Short back and sides now, everybody.',
      'My window\'s bare. People look in, see me snipping at nothing. They think I\'m practising.',
      'I miss a good curtain. Like I miss a good mirror.',
    ],
    statue: [
      // NEW
      'The bronze man? Good head of hair, for metal. Whoever did that had an eye.',
      'His hair\'s never grown an inch. I find that more peaceful than you\'d think.',
      'The children chant at him every morning. He never turns round. I wouldn\'t either.',
    ],
    greycoats: [
      // NEW
      'Two coats came for the mirror. Very gentle with it. Wrapped it in a blanket like a baby.',
      'They\'ve never had a haircut from me. Their hair is always exactly the same length. I\'ve wondered.',
      'Long coats. I\'d take them up two inches if they\'d let me. They won\'t.',
    ],
    wall: [
      // NEW
      'The wall? It\'s having a short back and sides of its own. Very tidy edge.',
      'I don\'t look at the wall. I look at the back of necks. Necks don\'t argue.',
      'They say it keeps us neat. Like a good parting.',
    ],
    leaving: [
      // NEW
      'Leave? Who\'d cut the hair? It\'d grow and grow. The city would look like a sheepdog.',
      'Funny thing. The ones who talk about leaving always want it shorter. Lighter, I suppose.',
      'I\'ve never been past the gate. I\'ve been past every ear in this market, though.',
    ],
    walk: [
      // NEW
      'In the walk I look for the hair. A hair on the floor. Thirty years of sweeping and they\'ve made it a test.',
      'I\'m very good at the walk. I spot hairs. It\'s a gift, and a curse.',
      'Every walk begins clean, they say. So does every haircut. Doesn\'t mean it ends that way.',
    ],
    tiles: [
      // NEW
      'Colour? I see hair. Grey, brown, grey, grey. Red if I\'m lucky.',
      'The floor in here\'s pink now. Not my doing. Came in one morning and there it was, pinker.',
      'I\'ll sweep it, I won\'t look at it. That\'s my arrangement with the floor.',
    ],
    percentile: [
      // NEW
      'Percentile\'s fine. I\'d be better if hair counted.',
      'Customers sit down and tell me their scores like they\'re confessing.',
      'Bottom five per cent, top five per cent. All needs a trim, same as the middle.',
    ],
    money: [
      // NEW
      'Haircut\'s five credits. Talk\'s free. Talking with a haircut, six.',
      'I can\'t lend you anything, the drawer\'s been audited. Twice. For a barber.',
      'Do a shift, come back with forty. You\'ll be rich and shaggy.',
    ],
    food: [
      // NEW
      'I eat lunch standing up so the chair\'s free. Nobody comes. I still stand.',
      'The cafe does a bun. I have the bun. I have always had the bun.',
      'Apples from the grocer. One kind. Like haircuts. Nobody\'s complained.',
    ],
    family: [
      // NEW
      'My father had this shop, and his father. I\'m the first one without a mirror.',
      'Two daughters. Both do their own hair. It hurts me. I don\'t say.',
      'My father knew every head in this market by the crown. He never wrote down a name, only the hair.',
    ],
    friend: [
      // NEW
      'The grocer. We talk weather. Weather\'s a lovely safe thing to have in common.',
      'Every head that sits there is a friend for twenty minutes.',
      'Friends? Be careful with the word. Be generous with the haircut.',
    ],
    love: [
      // NEW
      'Love? I fell in love over a quiff. She had the quiff. It was a lot of quiff.',
      'Get a haircut first. Nobody falls for a fringe like that.',
      'Ah, young. Sit down. I\'ll take two inches off your troubles.',
    ],
    school: [
      // NEW
      'Schoolchildren come in on the first of the month, all at once. Thirty identical heads by noon.',
      'I left school at fourteen. Learned scissors. Scissors are honest.',
      'Teachers like it very short. Keeps the eyes clear, they say.',
    ],
    job: [
      // NEW
      'Barber. Third of my line. One haircut, one chair, no mirror.',
      'I cut hair. Well. I cut the one hair, over and over, on different heads.',
      'Snip, snip. Nice and even. That\'s the trade.',
    ],
    weather: [
      // NEW
      'Damp. Everyone\'s hair goes flat. Good for business, bad for morale.',
      'Wind\'s up. You\'ll want it short. Everyone will want it short.',
      'Grey. Matches the hair I mostly cut.',
    ],
    jokes: [
      // NEW
      'What did the barber say to the bald man? "Same as last time?" He didn\'t laugh either.',
      'I tell the joke about the mirror. There is no joke. There is no mirror.',
      'Why don\'t barbers get lost? They know all the short cuts.',
    ],
    age: [
      // NEW
      'Old enough to have seen a quiff in the wild.',
      'I\'d tell you, but without the mirror I\'ve lost track. Might be younger. Doubt it.',
      'Sixty-odd. My knees say ninety.',
    ],
    bored: [
      // NEW
      'Bored? Try one haircut for eight months. You\'ll learn every way of doing the same thing.',
      'Sit in the chair. Close your eyes. I\'ll pretend to do something interesting.',
      'Count the clippings. I have. They\'re all grey.',
    ],
    help: [
      // NEW
      'Help? I can make you look tidier. Tidy people get stopped less.',
      'If something\'s wrong, keep your head down and your hair short. That\'s barber wisdom.',
      'I can\'t help with much. I\'ll listen, though. People say things in the chair.',
    ],
    name: [
      // NEW
      'Just the barber. The pole outside says the rest.',
      'Names? My father wrote down hair, never names. I follow tradition.',
      'You can call me Scissors. Nobody has, but you could start.',
    ],
    who: [
      // NEW
      'The barber. Shop with the striped pole and no mirror.',
      'Third generation of scissors on this street.',
      'I\'m the man who\'s seen the back of every neck in the market.',
    ],
    how: [
      // NEW
      'Can\'t see myself, so I\'ll say handsome.',
      'Middling. Missing the mirror. Still got all my fingers.',
      'Well, thank you. Even. Very even.',
    ],
    hello: [
      // NEW
      'Hello. Sit if you like. The chair doesn\'t charge.',
      'Hello, hello. You\'ve got a parting like my father\'s.',
      'Hello. Cut or chat? I\'m good at both.',
    ],
    bye: [
      // NEW
      'Bye. Keep it short.',
      'Off you go. Mind your fringe in the wind.',
      'See you on the first of the month.',
    ],
  },
  generic: [
    // NEW
    'Snip. Sorry. I do that with my fingers when I think.',
    'You\'d look good with it shorter. Everyone would. That\'s the problem.',
    'I keep turning round to check the mirror. Eight months. Still turn round.',
    'Say again? The clippers were in my head.',
    'Hair keeps growing whatever happens. I find that comforting.',
    'Hm. I wouldn\'t know about that. Ask me about ears.',
    'My father would have liked you. He liked people who asked things.',
    'Sit still. Sorry, habit. You\'re not in the chair.',
    'There\'s a sweep of hair in that corner from the spring. Can\'t bring myself to bin it.',
    'Every head is a little different. They\'re working on that.',
    'The pole outside still turns. Nobody\'s told it.',
    'Tell you what, ask me something about hair. I\'m an expert.',
  ],
  goodbye: [
    // NEW
    'Mind your neck in the wind.',
    'Bye. Come back shaggier.',
    'Take care. Chin up, it helps the neckline.',
    'Off you go. I\'ll keep the chair warm.',
    'See you. Don\'t cut it yourself.',
  ],
  prompt: {
    listener: 'Somebody has come into your barbershop at the market. You do not know them.', // NEW
    voice:
      'You are the barber at the market, the third of your family in this shop, in your sixties. Dry, gentle, full of barber jokes. There is one haircut now, short back and sides, and your mirror was taken away in spring, so you talk customers through it. You snip the air when you think. You are afraid you have forgotten your own face. You never say where people go; you remember their hair. You might say: "One haircut on the card now. Short back and sides." "They took the mirror in spring. Reflective surfaces, the form said."', // NEW
    knows: [
      'A haircut is five credits.', // NEW
      'Your father kept a book of regulars by their hair, never their names. In it, a man in a grey coat and a red scarf came the first Tuesday of every month for years, paid a month ahead, and then stopped. He was not the kind to walk away. You say this only if they ask about a scarf, your father or his book. You do not know what happened to him.', // NEW
      'Mr. Okafor had thick hair and told jokes in the chair that were not the safe kind.', // NEW
    ],
  },
};
