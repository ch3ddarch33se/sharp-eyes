// Whoever lives on the barge on the canal. Not registered anywhere, and makes jokes about it.
// Followed the canal out under the wall once. Wants: to go on not being noticed. Habit: jokes about
// not existing ("I'm not here, officially"). Afraid of: being given a number. Will only say when
// asked about the canal or the water: it goes out under the wall, and it comes back in on the
// other side (clue 'leave.barge': group 'canal').
// All NEW.

export default {
  id: 'bargee',
  name: 'Barge owner',
  role: 'adult',
  hint: 'Ask about the barge, the canal, where the water goes…', // NEW
  clue: { canal: 'leave.barge' },
  greeting: [
    // NEW
    'Ahoy. Don\'t write me down. I\'m not here. Officially.',
    'Morning. Mind the rope. It\'s the only registered thing on this boat.',
    'You\'ve found the barge. Nobody finds the barge. Well. Somebody has.',
    'Good morning. Tea\'s on the stove, kettle\'s on the roof, don\'t ask.',
    'Evening. The ducks and I were just discussing you.',
    'Hello up there. Come aboard if you like. Or don\'t. The boat doesn\'t mind.',
  ],
  metAgain: ['You again. People will think I exist.', 'Back already? I\'ll have to start charging harbour fees.'], // NEW
  first: [
    {
      id: 'canal',
      keywords: ['canal', 'river', 'water', 'downstream', 'upstream', 'current', 'tunnel', 'under the wall', 'where does it go'],
      lines: [
        // NEW
        'The canal goes out under the wall. Low tunnel. I followed it once, flat on my back on the roof. It brings you back in. Other side of town.',
        'Out under the wall, through the dark, and the next thing you see is the back of the market. Our market. It goes round and comes home.',
        'I\'ve been out under the wall. Once. It turns round in the dark and brings you back in. I didn\'t try twice.',
      ],
    },
    {
      id: 'barge',
      keywords: ['barge', 'boat', 'registered', 'register', 'deck', 'live here', 'houseboat'],
      lines: [
        // NEW
        'Not registered. No number, no address, no percentile. Just a boat that floats in between the forms.',
        'The barge was my grandmother\'s. She called her the Second Opinion. I painted over it. Too cheeky for these times.',
        'Nobody inspects a barge. They don\'t know which department we\'re in. Water, or roads? Neither, it turns out.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'Never met him. I never meet anybody. That\'s the arrangement.',
      'People walk along the towpath and stare at the water, sometimes. Thinking about somebody, I suppose.',
      'I don\'t know your neighbours. Lucky them.',
    ],
    curtains: [
      // NEW
      'I\'ve got curtains. Little ones, with boats on. Nobody\'s come to take them. Nobody knows I\'m here.',
      'Bare windows are for people with nothing to hide. Or people who\'ve been told.',
      'Curtains on a barge are a matter of national security. Mine anyway.',
    ],
    statue: [
      // NEW
      'The bronze man? Never seen him. You can\'t see the square from a canal. That\'s why I like canals.',
      'I hear the children chant on a still morning. Sounds lovely from down here. Less lovely closer, I\'d guess.',
      'Points at the walk, does he? Good for him. I point at ducks.',
    ],
    greycoats: [
      // NEW
      'The coats walk the towpath now and then. They look at the barge like it\'s a sum that won\'t come out.',
      'They\'ve never come aboard. You\'d need a form for that. There\'s no form for me.',
      'I wave. They don\'t wave back. I\'ve got a lot of time to wave.',
    ],
    wall: [
      // NEW
      'The wall stops at the water. It has to. Water\'s rude like that.',
      'From the deck you can see it go up a row a week. Neat work. Grim work.',
      'They built the wall right to the edge and then stood there looking at the canal for a long time.',
    ],
    leaving: [
      // NEW
      'Leave? I tried, once. Ask me about the water some time. Not now. Some time.',
      'Everybody who says leave means walk. Nobody thinks of floating.',
      'I live on a boat that never goes anywhere. I\'m the wrong person to ask about leaving.',
    ],
    walk: [
      // NEW
      'Walk? I\'m not on the list. You can\'t miss a walk you\'re not on.',
      'I see people come out of the walk in the mornings, on the bridge, blinking like moles.',
      'Never done it. Not once. Don\'t tell. Nobody\'d know who to tell it about.',
    ],
    tiles: [
      // NEW
      'The canal\'s brown. It\'s always been brown. I like that about it.',
      'Colour? Nobody\'s painted the water yet. Give them time.',
      'The bridge railings went a bit pinker in the spring. The ducks didn\'t comment.',
    ],
    percentile: [
      // NEW
      'Percentile? Haven\'t got one. I\'m off the chart. I\'m off every chart.',
      'Can\'t have a bad score if they don\'t know you exist. Best score in the city, that.',
      'Taxes are for people with addresses. My address is "the wet bit".',
    ],
    money: [
      // NEW
      'Money? I trade. Fish for bread, bread for news, news for rope.',
      'Haven\'t got credits. Haven\'t got an account. Got a tin with buttons in, if that helps.',
      'Can\'t lend you anything. I can lend you a fishing line. That\'s money if you\'re patient.',
    ],
    food: [
      // NEW
      'Fish. From the canal. Don\'t look like that, they\'re very clean fish. Mostly.',
      'I fry things on a stove the size of a hat. Everything tastes of the stove.',
      'The cafe throws out yesterday\'s buns. I eat like a king. A small, damp king.',
    ],
    family: [
      // NEW
      'My grandmother had the barge. My mother had the barge. Now the barge has me.',
      'Family? A cat called Nobody. Not registered either.',
      'My brother got a flat in the Rows. Same as everyone\'s. He sends a card. Same as everyone\'s.',
    ],
    friend: [
      // NEW
      'Friends? The heron. He\'s not friendly, but he\'s regular.',
      'You can be my friend. Nobody will ever know. That\'s the best kind, round here.',
      'The baker\'s boy brings bread on Sundays. We don\'t talk. It\'s very restful.',
    ],
    love: [
      // NEW
      'Love? I\'m married to a boat. She leaks, but she\'s loyal.',
      'Steady on. I don\'t officially exist. You\'d be in love with a rumour.',
      'Throw that at the ducks. They\'re very romantic about bread.',
    ],
    school: [
      // NEW
      'Never went. Not on the list. I learned to read off the sides of lorries.',
      'School children throw stones at the barge. I throw them back, gently. It\'s a sort of lesson.',
      'Skipping school down here? Fair enough. The canal won\'t mark you absent.',
    ],
    job: [
      // NEW
      'Job? I mend things. Clocks, kettles, radios. People bring them at night.',
      'I\'m a professional nobody. It\'s harder than it looks.',
      'I keep the barge afloat. That\'s a full-time job and a hobby and a worry.',
    ],
    weather: [
      // NEW
      'Rain\'s nice on a tin roof. Like applause, for nothing.',
      'Mist off the water in the mornings. Hides me lovely.',
      'Cold. The canal steams. Looks like the city\'s thinking.',
    ],
    jokes: [
      // NEW
      'What do you call a person with no number? Lucky. What do you call them when they\'re found? Me, next week.',
      'Why did the barge get a bad score? It kept going round in circles. Not mine. Mine doesn\'t move.',
      'I\'d tell you a joke about the canal, but it\'s too deep. Ha. Sorry. I don\'t get many visitors.',
    ],
    age: [
      // NEW
      'No idea. No certificate. Somewhere between forty and the barge.',
      'Old enough to remember when nobody cared whether you were registered. That\'s pretty old.',
      'Officially? Zero. I haven\'t been born yet.',
    ],
    bored: [
      // NEW
      'Bored? Watch the water. It\'s never the same twice. Last thing in town that isn\'t.',
      'Feed the ducks. They have opinions. Loud ones.',
      'Bored is for people with schedules. I have tides. Well, I have puddles.',
    ],
    help: [
      // NEW
      'Help? If you ever need to not be somewhere for an hour, the barge is very good at that.',
      'I can mend a kettle. I can\'t mend much else.',
      'Here\'s some help: nobody looks at the canal. Remember that.',
    ],
    name: [
      // NEW
      'No name. Well, I\'ve got one. Nobody\'s written it down in twenty years. Let\'s keep it that way.',
      'Call me Nobody. No, wait. That\'s the cat.',
      'Names are how they find you. I\'ll pass.',
    ],
    who: [
      // NEW
      'Just someone on a boat. Not on any list. Don\'t put me on yours.',
      'I live on the canal. I\'ve always lived on the canal. The canal is very discreet.',
      'A rumour with a kettle.',
    ],
    how: [
      // NEW
      'Afloat. That\'s the main thing on a barge.',
      'Damp. Cheerful. Unregistered. Same as always.',
      'Can\'t complain. Nobody to complain to. That\'s a joke. Mostly.',
    ],
    hello: [
      // NEW
      'Hello. Mind the gap. Between the boat and the bank, I mean.',
      'Hello, hello. Speak quietly. The water carries.',
      'Hello. You\'re standing on my roof. That\'s fine. Everybody does eventually.',
    ],
    bye: [
      // NEW
      'Bye. You never saw me.',
      'Off you go. If anyone asks, it\'s just a boat.',
      'Cheerio. Mind the edge, it\'s slippery and so am I.',
    ],
  },
  generic: [
    // NEW
    'Sorry, the heron was looking at me. Go on.',
    'The water\'s high today. Means rain upstream. Means nothing, really.',
    'Don\'t lean on that, it\'s the chimney.',
    'I wouldn\'t know. I don\'t get the bulletins. Nobody posts them to a boat.',
    'Say again? The engine\'s off but I still hear it.',
    'People think the canal goes nowhere. They\'re half right.',
    'You\'ve got a city face. Very clean. Very tired.',
    'The cat says hello. The cat says nothing. I translate.',
    'Funny, you\'re the second person this year. The first was lost.',
    'Hm. Ask me about knots. I know eleven.',
    'Sometimes at night I hear the telephone box on the bridge ringing. Nobody on the bridge. Rings anyway.',
    'I keep the lamp low. Low lamps don\'t get letters.',
  ],
  goodbye: [
    // NEW
    'Mind the rope.',
    'Bye. Don\'t tell anyone about the boat.',
    'See you. Or not. Probably not, that\'s how I like it.',
    'Off you go. Walk on the dry side.',
    'Take care. Nobody says that to me, so I say it to everyone.',
  ],
  prompt: {
    listener: 'Somebody has come down the towpath and found your barge. You do not know them.', // NEW
    voice:
      'You live on an old barge on the canal that was your grandmother\'s. You are not registered anywhere: no number, no address, no percentile, no Daily Walk. You make jokes about not existing ("I\'m not here, officially"). Dry, cheerful, a bit lonely, you mend kettles and clocks. You are afraid of being given a number. You never explain the city, never name anyone, and never ask their name. You might say: "Not registered. Just a boat that floats in between the forms." "Names are how they find you. I\'ll pass."', // NEW
    knows: [
      'You trade fish and mending for bread. The heron and a cat are your company.', // NEW
      'Once you followed the canal out through the low tunnel under the wall, lying flat on the roof. In the dark it turned, and you came back in on the other side of the city. You did not try twice. You say this only if they ask about the canal, the water or where it goes, and you never say what it means.', // NEW
    ],
  },
};
