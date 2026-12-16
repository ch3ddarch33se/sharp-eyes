// The woman who runs the cafe at the market. Knows everybody's order by their house number, never
// their name, and hears all the gossip. Wants: somebody to order something different. Habit: calls
// people by their number ("Fourteen, the usual"). Afraid of: a chair that stays empty. Will only
// say when asked about the telephone box: it rings at night, and somebody always picks it up.
// All NEW.

export default {
  id: 'cafe',
  name: 'Cafe owner',
  role: 'adult',
  hint: 'Ask about the regulars, the gossip, the telephone box…', // NEW
  points: 'phone box at night (7502)',
  greeting: [
    // NEW
    'Good morning. Sit anywhere. Everyone sits in the same place anyway.',
    'Morning, love. I don\'t know your number yet. Give it a week.',
    'You\'re early. Nobody is early. Tea, or tea?',
    'Afternoon crowd is two people and a pigeon. You\'re welcome to make it three.',
    'Just gone %clock%. Kettle\'s on. It is always on.',
    'We close before curfew, so there is time for a tea. Maybe another.',
  ],
  metAgain: ['Back already? I\'ll start a number for you.', 'Twice today. That makes you a regular. Regulars get the chipped cup.'], // NEW
  first: [
    {
      id: 'phonebox',
      keywords: ['telephone', 'phone', 'box out front', 'ringing', 'rings', 'call box'],
      lines: [
        // NEW
        'That box out front rings at night. Ten past two, most nights. I live upstairs, I count the rings.',
        'Four rings, never five. Then it stops. Somebody always picks it up. I have never once seen who.',
        'I don\'t look out the window when it rings. I\'m only telling you it rings. And somebody answers.',
      ],
    },
    {
      id: 'regulars',
      keywords: ['cafe', 'order', 'usual', 'regular', 'menu', 'cup', 'gossip', 'rumour', 'rumor', 'heard'],
      lines: [
        // NEW
        'Fourteen has black tea. Nine has milk, no sugar. Twenty-two has whatever Nine has, they\'re sweet on each other.',
        'I don\'t know names. Names get you in trouble. Numbers just get you tea.',
        'Gossip? I hear all of it. I keep it in the teapot. It never leaves the teapot.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'Twelve. Black coffee, two sugars, read the paper twice. His chair is still by the window. Nobody sits in it.',
      'I don\'t say where people go. I say what they drink. He drank coffee.',
      'Twelve talked a lot, near the end. Loud enough for the window. I wiped the same table for an hour.',
    ],
    curtains: [
      // NEW
      'I took my curtains down myself. Saved them the trouble.',
      'You can see right into the Rows now. Everyone with the same kettle, same time.',
      'Bare windows. Nice light, I suppose. Nowhere to put a plant.',
    ],
    statue: [
      // NEW
      'The bronze man has his back to me. Every morning. I try not to take it personally.',
      'Some of the older ones used to nod at him over their tea. Now they just drink.',
      'The children chant, I pour. We all have our mornings.',
    ],
    greycoats: [
      // NEW
      'The coats come in sometimes. Two cups of hot water. They never drink them. They just hold them.',
      'They tip well. That\'s the frightening part.',
      'I have a number for every regular. I have never given them one. They are not regulars. They\'re just always here.',
    ],
    wall: [
      // NEW
      'The builders on the wall come in for tea. They say it\'s nearly done. They\'ve said that for a year.',
      'I hear the wall men talk. Mostly about sandwiches. They don\'t know what\'s on the far side either.',
      'Wall? Love, I can barely see past the counter.',
    ],
    leaving: [
      // NEW
      'Somebody always says they\'ll leave. Then they order the usual. The usual is a powerful thing.',
      'Leave and who\'d remember Fourteen takes it black?',
      'I hear that word in here maybe once a month. I pour louder.',
    ],
    walk: [
      // NEW
      'Half my mornings are people coming in from the walk, staring at the wall like it\'s moved.',
      'You can tell who had a bad walk. They put sugar in twice.',
      'I do mine at six. Back by half past, kettle on by twenty to.',
    ],
    tiles: [
      // NEW
      'Tiles? I\'m on my knees scrubbing them every night. They come up a bit pinker each time. Must be the soap.',
      'Don\'t look at the floor in here, it\'s been a week. Look at your tea.',
      'Colour of what? I see the bottom of cups all day. Brown, mostly.',
    ],
    percentile: [
      // NEW
      'People tell me their percentiles over tea like it\'s the weather. Nobody tells the truth.',
      'Nine went up three points. Twenty-two went down. She\'s paying for his tea now.',
      'My score? Middling, love. I serve everybody, so I sit in the middle.',
    ],
    money: [
      // NEW
      'Tea is two credits. If you haven\'t got two, sit down anyway. Just don\'t look so poor near the window.',
      'I can\'t give you money, the till sulks. I can give you yesterday\'s bun.',
      'Credits are tight for everyone. That\'s why the tea is two and not three.',
    ],
    food: [
      // NEW
      'Bun, tea, or a bun with tea. That\'s the menu. I wrote it in big letters so it looks longer.',
      'Somebody ordered coffee with cinnamon once. I nearly cried. Nobody orders anything different.',
      'Soup on Thursdays. It\'s the same soup as Monday but it\'s Thursday soup.',
    ],
    family: [
      // NEW
      'A sister in the Old Quarter. Green shutters. She\'s been told she\'ll get grey ones soon.',
      'No children. I\'ve got forty regulars. Same thing, worse manners.',
      'My mother had this cafe. She knew everyone\'s name. I stopped doing names.',
    ],
    friend: [
      // NEW
      'Friends? Everybody who sits down is my friend for one cup.',
      'The grocer is a friend. He brings onions. I don\'t ask for onions.',
      'Make a friend, love. Sit with somebody. That\'s what tables were for.',
    ],
    love: [
      // NEW
      'Nine and Twenty-two hold hands under that table. They think I can\'t see. I see everything under tables.',
      'Love? Order something different and I\'ll be yours forever.',
      'Sweet. Drink your tea. It\'s getting cold and so is my heart.',
    ],
    school: [
      // NEW
      'The teachers come in at four, sit in silence and drink tea like it\'s medicine.',
      'Oughtn\'t you to be in school? I won\'t pour a truant tea. I\'ll pour you water and look away.',
      'School children want buns. Teachers want quiet. I sell both.',
    ],
    job: [
      // NEW
      'I pour tea and remember numbers. It\'s a living.',
      'Cafe since my mother. Same kettle, new handle.',
      'I listen. That\'s the job. The tea is just so they have a reason to sit.',
    ],
    weather: [
      // NEW
      'Grey again. Good for tea. Bad weather is my best friend.',
      'Rain brings them in. Sun sends them home. I pray for drizzle.',
      'Cold one. Hands round the cup, everyone. Lovely.',
    ],
    jokes: [
      // NEW
      'What do you call a cafe where everyone has the usual? Here. That\'s it. That\'s the joke.',
      'I told a joke in here once. Fourteen laughed so hard he spilled his tea. He asked me not to do it again.',
      'Why did the teabag go to the walk? To get in hot water. Don\'t repeat it, it\'s mine.',
    ],
    age: [
      // NEW
      'Old enough to remember a menu with six things on it.',
      'Ask the kettle. We started together.',
      'Sixty-one. Don\'t tell Nine, he thinks I\'m fifty.',
    ],
    bored: [
      // NEW
      'Bored? Sit by the window and guess what everyone orders. You\'ll win every time.',
      'Wipe a table. Wiping is very settling.',
      'Nobody\'s bored in here, love. They\'re resting their faces.',
    ],
    help: [
      // NEW
      'Sit down. Have a tea. Things are clearer with a cup in your hand.',
      'I can\'t fix anything. I can make sure you\'re warm while you think.',
      'If you need help, talk quietly. The cups have ears. The window has eyes.',
    ],
    name: [
      // NEW
      'Names? I don\'t do names. Call me the cafe. Everyone does.',
      'I\'ve forgotten it, love, nobody uses it. You can be Thirty for now.',
      'It\'s on the licence. The licence is in the drawer. The drawer is stuck.',
    ],
    who: [
      // NEW
      'I run the cafe. I know what everyone in this market drinks. That\'s who.',
      'The one with the kettle. Ask anybody.',
      'Upstairs at night, down here by day. I see the market open and I see it close.',
    ],
    how: [
      // NEW
      'Tired feet, warm hands. That\'s cafe health.',
      'Better for being asked. Nobody asks the cafe.',
      'Not bad. Had a lady order coffee yesterday. Shook me up a bit.',
    ],
    hello: [
      // NEW
      'Hello, love. Sit down.',
      'Hello. Tea? I\'m going to say tea.',
      'Hello there. New face. I like a new face.',
    ],
    bye: [
      // NEW
      'Bye, love. Cup\'ll be here.',
      'Off you go. Bring a friend. Bring two, I\'ll do a deal.',
      'Go on. Mind the step, it\'s been crooked since I was small.',
    ],
  },
  generic: [
    // NEW
    'Mm? Sorry, I was listening to the table behind you. Habit.',
    'Fourteen\'s late today. He\'s never late. I\'ll put his cup out anyway.',
    'You hear things here. Most of it\'s about the price of buns.',
    'Speak up, the kettle\'s louder than you.',
    'Don\'t mind the stain, it\'s older than you are.',
    'Everybody wants the usual. Except you. What\'s yours?',
    'Funny. You sound like somebody who used to come in. Never mind.',
    'I\'ll tell you a secret: the buns are from yesterday. All of them, always.',
    'Lean in, love, I don\'t shout.',
    'I wouldn\'t know about that. I\'d know if you wanted a refill.',
    'The window table is the best seat. Nobody sits there now.',
    'Sorry, love, what were we saying? I\'ve three pots on.',
  ],
  goodbye: [
    // NEW
    'See you tomorrow. Same cup.',
    'Take care of yourself.',
    'Bye now. Don\'t be a stranger.',
    'Go carefully. Look both ways, and up.',
    'Off you go. I\'ll remember your face, even if I won\'t remember your name.',
  ],
  prompt: {
    listener: 'Somebody has come into your cafe at the market. You do not know their name and never ask it.', // NEW
    voice:
      'You run the small cafe at the market, as your mother did. Warm, nosy, quick, in your sixties. You call people "love" and you know every regular by their house number and their order, never their name ("Fourteen, black tea"). You hear all the gossip and you say you keep it in the teapot. You are afraid of empty chairs. You never say who has gone where; you say what they used to drink. You might say: "Fourteen has black tea. Nine has milk, no sugar." "I don\'t know names. Names get you in trouble. Numbers just get you tea."', // NEW
    knows: [
      'Tea is two credits. The menu is a bun, tea, or a bun with tea. You close before curfew at ten.', // NEW
      'You live upstairs. The telephone box outside rings at about ten past two most nights, four rings, and somebody always picks it up. You have never seen who. You say this only if they ask about the telephone or the box, and you do not guess why.', // NEW
      'Number Twelve, Mr. Okafor, drank black coffee with two sugars by the window. His chair is still there and nobody sits in it.', // NEW
    ],
  },
};
