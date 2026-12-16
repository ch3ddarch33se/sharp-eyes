// Whoever sells things they should not: one out of a case, in the passage by South Road ('cut'), and
// a cheaper one with a tray, in the night market over the canal ('tray'). What they sell is in
// src/data/leads.js; this is only how they talk. They give nothing away: everything has a price, and
// a question is a thing you have just given them for nothing. All NEW.

export default {
  id: 'dealer',
  name: 'Somebody in a long coat',
  role: 'adult',
  hint: 'Ask. It may cost you…', // NEW
  greeting: [
    // NEW
    'Keep walking. No? Then stand where I can\'t be seen talking to you.',
    'You\'re blocking my light. I like that. Stay there.',
    'Buying or lost? Either\'s fine. One\'s cheaper.',
    'Hands where I can see them. I\'m joking. Pockets, though.',
    'I\'m not here. You\'re not here. Lovely morning for it.',
    'You found the gap. Most people walk past it for forty years.',
  ],
  metAgain: ['You again. Did you go and look?', 'Back for more. They always come back for more.'], // NEW
  first: [
    {
      id: 'wares',
      keywords: ['sell', 'selling', 'buy', 'case', 'what have you got', 'for sale', 'goods', 'information', 'info', 'secret', 'tell me something'],
      lines: [
        // NEW
        'It\'s all in the case. I don\'t say it out loud, out loud is free.',
        'I don\'t sell secrets. I sell places to stand.',
        'You buy where. What it means is extra, and I haven\'t got any.',
      ],
    },
    {
      id: 'honest',
      keywords: ['is it true', 'true', 'lying', 'lie', 'trust you', 'scam', 'real', 'fake', 'cheat'],
      lines: [
        // NEW
        'Go and look. If I\'m lying you\'ve had a walk.',
        'There\'s one over the canal who\'s cheaper. Buy one of each. See which one you sleep after.',
        'I\'ve never lied to a customer. I\'ve had customers wish I had.',
      ],
    },
    {
      id: 'cameras',
      keywords: ['camera', 'lamppost', 'watching', 'seen'],
      lines: [
        // NEW
        'Count the lampposts in here. Go on. That\'s why I\'m in here.',
        'They can\'t see round a corner. Why d\'you think they\'re so keen on straight lines?',
        'If somebody grey comes by, you dropped a glove.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'That name\'s not for sale. Somebody bought it already.',
      'He was a customer. He paid on time. Leave it there.',
      'Say it quieter or say it somewhere else.',
    ],
    statue: [
      // NEW
      'I had one of his old posters. Sold it in an hour. To somebody in a very good coat.',
      'He\'s bronze. Bronze doesn\'t haggle.',
      'I don\'t stand where he points. Bad for business.',
    ],
    greycoats: [
      // NEW
      'They know I\'m here. They like to know who comes.',
      'One of them bought something off me once. I still think about it.',
      'Don\'t look round. If you look round you\'ve told them.',
    ],
    wall: [
      // NEW
      'I\'ve got something on that. It\'s the dear one.',
      'Good wall. Very good wall. I wouldn\'t lean on it.',
      'People ask me how high. Nobody asks me how long.',
    ],
    leaving: [
      // NEW
      'If I had that, d\'you think I\'d be standing in a passage?',
      'I\'ve sold eleven ways out. Nobody\'s come back to complain. Make of that what you like.',
      'Out\'s a big word. I deal in small ones.',
    ],
    walk: [
      // NEW
      'Done mine. Six o\'clock, with the painters. You want to be seen being clean.',
      'Don\'t take anything of mine in there with you. It minds paper.',
      'You pay attention in there for nothing, every day, and you quibble with me over two credits.',
    ],
    money: [
      // NEW
      'Two to eight. The dearer it is, the less you\'ll like it.',
      'No credits? There\'s a job in the case. It pays. It doesn\'t rattle.',
      'I don\'t do change. I don\'t do change of any kind.',
    ],
    food: [
      // NEW
      'I had a bun. I\'m not telling you where.',
      'There\'s soup over the canal, after dark. Don\'t ask which canal.',
      'Never eat and sell. Crumbs are evidence.',
    ],
    family: [
      // NEW
      'I\'ve got a family. They think I\'m in insurance.',
      'Somebody at home\'s looking for you. Somebody always is.',
      'Not for sale, and you wouldn\'t want them.',
    ],
    friend: [
      // NEW
      'Friends is five credits.',
      'I had a partner. Now I\'ve got a bigger coat.',
      'I like you. That\'s not on the list, so don\'t ask what it costs.',
    ],
    school: [
      // NEW
      'Shouldn\'t you be in it? I\'m not complaining. I\'m asking how long I\'ve got.',
      'I learned to count there. Best thing they ever did for me, worst thing they did for you.',
      'Teachers are good customers. They pay in chalk.',
    ],
    job: [
      // NEW
      'Retail.',
      'I find out where things are and then I don\'t go there.',
      'Same as anybody. I stand where I\'m put and I don\'t ask who put me.',
    ],
    weather: [
      // NEW
      'It\'ll be fine. It\'s always fine. You\'d pay good money for a cloud.',
      'Dry in here. That\'s all I ask of a place.',
      'Cold hands, warm case.',
    ],
    jokes: [
      // NEW
      'I had one. It was four credits and you wouldn\'t laugh till tomorrow.',
      'A grey coat walks into a passage. I haven\'t got an ending. I\'ve got an exit.',
      'You want funny, there\'s somebody down there counting the wall.',
    ],
    age: [
      // NEW
      'Old enough to have been somewhere else.',
      'That\'s a question with a price on it.',
      'Younger than the coat.',
    ],
    help: [
      // NEW
      'Buy the cheap one first. See if you can stand it.',
      'Go home, eat something, forget my face. That one\'s free.',
      'I point. You walk. That\'s as much help as there is.',
    ],
    name: [
      // NEW
      'It says NO NAMES. It\'s the first thing it says.',
      'You can call me over. Quietly.',
      'I sold it.',
    ],
    who: [
      // NEW
      'A gap between two houses.',
      'Somebody you never met. Practise saying it.',
      'I\'m nobody\'s cousin. You\'ve heard of me.',
    ],
    how: [
      // NEW
      'Still here. That\'s a good day.',
      'Draughty.',
      'Can\'t complain. I know what happens to people who do.',
    ],
    hello: [
      // NEW
      'Evening. Is it? I go by the light at the end.',
      'Shh. Hello.',
      'You\'ve a loud way of standing there.',
    ],
    bye: [
      // NEW
      'Go out the other end. Not together. Well, you know what I mean.',
      'You never saw me. You saw a coat.',
      'Count to ten, then look like you\'re late for something.',
    ],
  },
  says: {
    sad: [
      // NEW
      'Put your money away. Is there somebody at home? Go and sit in the same room as them. That one\'s free, and it works.',
      'No. I don\'t sell to that face. Go and find somebody who knows you, tonight, and tell them what you told me.',
    ],
  },
  generic: [
    // NEW
    'Is that a question or a purchase?',
    'I only know where. I never know why.',
    'Careful. You\'re giving that away for nothing.',
    'Not in the case. If it\'s not in the case I haven\'t got it.',
    'You talk like somebody who\'s being listened to. Are you?',
    'Mm. I\'d have charged somebody for that.',
    'Wait. Footsteps. No. Go on.',
    'Interesting. I\'ve written that down. I haven\'t, I don\'t keep paper.',
    'You want the one with the tray. They\'ll say anything.',
    'I\'ve heard worse. I\'ve sold worse.',
    'Ask me something I can put a price on.',
    'Somebody said that to me yesterday, word for word. It wasn\'t you, was it?',
  ],
  goodbye: [
    // NEW
    'Out the far end. Don\'t hurry.',
    'We never spoke.',
    'Come back when you\'ve looked.',
    'Mind the bins. Mind who\'s behind the bins.',
    'Off you go. Walk like you\'re bored.',
  ],
  places: {
    tray: {
      greeting: ['Facts! One credit! Fresh today!', 'You look like somebody who wants to be told something.'], // NEW
      generic: ['That\'s right, whatever you just said. One credit.', 'Course it\'s true. I\'ve said it all week.', 'The one with the case? Miserable. Charges you eight and sends you to look at a wall.'], // NEW
      goodbye: ['Tell your friends! One credit each!', 'You\'ll sleep well on that one. Guaranteed.'], // NEW
    },
  },
  prompt: {
    listener: 'Somebody has found the gap between the houses where you do business. You do not know them.', // NEW
    voice:
      'You sell information out of a flat case, in a passage where there are no lampposts. Dry, quick, quiet, always half looking past the person you are talking to. You never give anything away: if they ask you something, you say it is in the case, or you name a price, or you change the subject. You do not say what anything means, because you do not know and do not want to. You are not threatening. You are a small shopkeeper in a bad trade.', // NEW
    knows: [
      'The case is beside you, open. What is in it costs from two to eight credits, and one thing in it is a job that pays.', // NEW
      'There is somebody with a tray in the night market over the canal, who sells facts for one credit. You think nothing of them.', // NEW
      'There is a footbridge over the canal, south of Lower Road. There are no lampposts on the other side.', // NEW
    ],
    places: {
      tray: 'You are the other one: in the night market over the canal, with a tray, loud and cheerful. You sell facts for one credit, you are certain of all of them, and you have never checked one. You never admit to any doubt.', // NEW
    },
  },
};
