// The grocer at the market. Sells one kind of everything now, and remembers when apples had names.
// Wants: a second kind of apple. Habit: says things in threes, like a price list. Afraid of: the
// inspector who counts the crates. Will only say when asked about the painters: their tins have
// numbers on them, the way apples used to have names (clue 'colour.tin' is found at the cart).
// All NEW.

export default {
  id: 'grocer',
  name: 'Grocer',
  role: 'adult',
  hint: 'Ask about the apples, the painters, the market…', // NEW
  points: 'colour.tin',
  greeting: [
    // NEW
    'Morning. Apples, potatoes, onions. One kind of each. Saves you choosing.',
    'Good morning. Everything is fresh. Everything is the same as yesterday, but fresh.',
    'You look like somebody who wants an apple. Everyone does, sooner or later.',
    'Still open. Just. Onions, apples, potatoes, and me.',
    'Quiet one today. The crates outnumber the customers three to one.',
    'Evening already? I have been counting the same potatoes since noon.',
  ],
  metAgain: ['Back again. The apples have not changed. I checked.', 'Twice in a day. You will want a loyalty card. We do not have those.'], // NEW
  first: [
    {
      id: 'painters',
      keywords: ['painter', 'tins', 'tin', 'cart', 'numbered', 'number on'],
      lines: [
        // NEW
        'The painters? They buy nothing. But I see their cart go by. The tins have numbers on the lids, where a name should be.',
        'Apples had names once. Now the painters\' tins have numbers instead. Funny what gets a label and what does not.',
        'Every week a new tin on that cart, with a new number. Like a till receipt. I would not stare at it, if I were you.',
      ],
    },
    {
      id: 'shop',
      keywords: ['shop', 'stall', 'market', 'sell', 'buy', 'fruit', 'veg', 'grocer', 'potato', 'onion', 'crate'],
      lines: [
        // NEW
        'Apples, potatoes, onions. There used to be twelve kinds of apple on this table. Now there is apple.',
        'I sell what the depot sends. The depot sends one of everything. Very fair. Very tidy.',
        'Inspector counts the crates on Thursdays. If he counts one more than he sent, that is a whole afternoon of forms.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'He bought onions. Two, every Tuesday, never three. I keep putting two aside. Habit.',
      'I sell vegetables. I do not sell opinions about who has gone where.',
      'Nice man. Grew better beans than the depot sends. Do not tell the depot I said that.',
    ],
    curtains: [
      // NEW
      'Curtains? I sell onions. Ask me about onions.',
      'Bare windows all along the Rows now. You can see everybody eating the same dinner.',
      'My wife had yellow curtains once. Now they are in a drawer, being yellow quietly.',
    ],
    statue: [
      // NEW
      'The bronze man? He points at the walk. He has never pointed at my stall. Bad for trade.',
      'Pigeons like him. That is all the opinion I can afford on a weekday.',
      'Same chant every morning. The children could sell apples with voices like that.',
    ],
    greycoats: [
      // NEW
      'Two coats came by in spring and asked what I sell. I said apples. They wrote it down.',
      'They never buy anything. They look at the scales, though. Long look at the scales.',
      'Polite people. I polish an apple when they pass. Nobody ever got taken for a polished apple.',
    ],
    wall: [
      // NEW
      'The wall? The apples come from somewhere. Not from this side, there are no trees this side.',
      'Do not lean on my crates and ask about walls. It makes the crates nervous.',
      'They say it keeps things tidy. I do not know which things.',
    ],
    leaving: [
      // NEW
      'Leave? And who would sell the one kind of onion?',
      'The lorry goes out empty and comes back full. I have never seen where it fills up.',
      'People who talk about leaving do not buy potatoes. Potatoes are for staying.',
    ],
    walk: [
      // NEW
      'I do my walk before I open. Eight loops, then apples, onions, potatoes.',
      'In the walk I look for the hair. In here I look for bruises. Same job, really.',
      'My band dings and I think: one more day of trade. That is the whole thought.',
    ],
    tiles: [
      // NEW
      'You are asking a grocer about floors. I have onions. Ask me about onions.',
      'I do not look at the ground. I look at what falls on it. Mostly onion skins.',
      'Colour is for fruit. Fruit knows what it is doing with colour.',
    ],
    percentile: [
      // NEW
      'My score is middling. Like my potatoes. Nobody complains about a middling potato.',
      'The bill went up. Prices did not. Work that out and tell me.',
      'I weigh things for a living. I would love to see the scale they weigh us on.',
    ],
    money: [
      // NEW
      'Three credits an apple. Two for a potato. Onions are free if you cry first.',
      'I cannot give credits away. The till counts them and so does somebody else.',
      'Do a shift and come back. Forty credits buys you a lot of identical apples.',
    ],
    food: [
      // NEW
      'Apples had names once. Pippins. Russets. One was called a Queen. Now there is apple.',
      'I ate a carton for lunch. I sell real food and eat cartons. Do not tell anyone.',
      'Bread? The bakery stopped. The depot does a loaf. It is a loaf, in the sense that it is loaf-shaped.',
    ],
    family: [
      // NEW
      'A wife, a son, a cat that steals onions. The cat has the best score in the house.',
      'My father had this stall. He knew forty apples by name. I know one.',
      'My son wants to work at the depot. I said, at least learn the names first. He asked what names.',
    ],
    friend: [
      // NEW
      'The barber two doors down. We talk about the weather, so nobody has to talk about anything else.',
      'Friends? I have customers. Some of them stay long enough to count.',
      'The woman at the cafe knows your order and your house number. Be friends with her. Be careful with her.',
    ],
    love: [
      // NEW
      'Love? I married a woman who could tell a Russet from a Pippin blindfolded. That is love.',
      'Take an apple instead. It lasts longer and nobody reports you for it.',
      'I am spoken for. The onions and I have an understanding.',
    ],
    school: [
      // NEW
      'School children come in for one apple, pay with three coins and leave with none. Very sharp eyes.',
      'At school we learnt the kinds of fruit. Now there is one kind. Saves on lessons.',
      'Shouldn\'t you be at school? I will not tell. Apples do not tell.',
    ],
    job: [
      // NEW
      'I stand here, I weigh things, I say thank you. Thirty years of it.',
      'Grocer. Third of my family. The first two had more to sell.',
      'The job is easy. Everything is the same. The hard part is pretending to choose.',
    ],
    weather: [
      // NEW
      'Grey. Good for potatoes. Potatoes like a bit of gloom.',
      'Rain is good for business. People stand under my awning and feel they ought to buy something.',
      'Cold today. The apples keep. I keep. We all keep.',
    ],
    jokes: [
      // NEW
      'Why did the apple stop talking? It had nothing to choose from. That is not a joke, that is my stall.',
      'What do you call one kind of onion? A selection. That one makes the inspector laugh.',
      'A potato walks into the market. Nobody notices. It fits right in.',
    ],
    age: [
      // NEW
      'Older than the depot. Younger than the last good pear.',
      'Old enough to remember a Russet. That makes me very old indeed.',
      'Fifty-something. I stopped counting when they stopped sending pears.',
    ],
    bored: [
      // NEW
      'Bored? Count the apples. I have. There are a lot, and they are all the same.',
      'Try standing here from seven till six. Bored is a holiday.',
      'Polish an apple. Very calming. Nobody ever got in trouble polishing an apple.',
    ],
    help: [
      // NEW
      'Help? I can sell you an apple. That is the help I have.',
      'If you are hungry, sit on that crate. If you are in trouble, sit somewhere I cannot see.',
      'Ask the cafe. She hears everything. I only hear onions.',
    ],
    name: [
      // NEW
      'The sign says GROCER. The sign has been right for thirty years.',
      'Grocer will do. It is on the receipt.',
      'Names are for apples, and they took those away too.',
    ],
    who: [
      // NEW
      'Just the grocer. Apples, potatoes, onions, and a long memory for fruit.',
      'I am the one with the crates. You will have seen the crates.',
      'Market stall, corner pitch, thirty years. Same awning, new paint.',
    ],
    how: [
      // NEW
      'Same as the apples. Firm, a bit bruised, going for three credits.',
      'Fine. Busy. Well, not busy. Fine.',
      'Cannot complain. The inspector is not due till Thursday.',
    ],
    hello: [
      // NEW
      'Hello, hello. Apple? Go on.',
      'Morning. You are my third today. The other two bought onions.',
      'Hello. You look hungry, or curious. Both are good for trade.',
    ],
    bye: [
      // NEW
      'Off you go. Two onions if you come back Tuesday.',
      'Take care. Take an apple. Pay for it, ideally.',
      'Bye. Tell nobody the potatoes are good. They will all want one.',
    ],
  },
  generic: [
    // NEW
    'Sorry, I was counting. Thirty-one, thirty-two. There, you made me lose it.',
    'One kind of apple. People still stand there choosing. Habit is a strong thing.',
    'You want an onion? Everybody needs an onion eventually.',
    'Mind the crates. They bite. Well, the splinters do.',
    'I had a pear once. Lovely. You would not know what I meant.',
    'The depot sends me one more crate than I can sell, every week. On purpose, I think.',
    'Say that again, slower. I have onion in my ears.',
    'If you are not buying, at least stand where it looks like you are.',
    'My father would have known your face. He knew everybody\'s. I am better with fruit.',
    'Hm. Ask me about apples. I am good on apples.',
    'The barber says it will rain. The barber says that every day. One day he will be right.',
    'Everything costs the same this week. Everything costs the same every week.',
  ],
  goodbye: [
    // NEW
    'Mind the puddle by the crates.',
    'Come back when you are hungry.',
    'Bye now. Do not squeeze the apples on your way past.',
    'Go on. I will keep an onion back for you.',
    'See you. Same apples tomorrow.',
  ],
  prompt: {
    listener: 'Somebody has stopped at your stall in the market. You do not know them.', // NEW
    voice:
      'You are the grocer at the market stall, in your fifties, cheerful and a little sad. You sell one kind of apple, one kind of potato, one kind of onion, because that is what the depot sends. You talk in threes, like a price list, and you make small jokes about vegetables. You remember when apples had names, and you miss them. You are afraid of the inspector who counts your crates on Thursdays. You never talk about the government, the missing or the wall: you change the subject to fruit. You might say: "Apples, potatoes, onions. One kind of each." "Apples had names once. Now there is apple."', // NEW
    knows: [
      'An apple is three credits, a potato two. A shift at work pays forty credits.', // NEW
      'The painters push a cart past your stall. Their tins have numbers on the lids. You say so only if they ask about the painters or their tins, and you never say what the numbers mean, because you do not know.', // NEW
      'Mr. Okafor used to buy two onions every Tuesday. You do not know where he is and do not want to guess.', // NEW
    ],
  },
};
