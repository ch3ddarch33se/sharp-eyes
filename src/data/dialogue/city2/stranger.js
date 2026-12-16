// Whoever picks up, or rings, a telephone box. Six strangers in one character: somebody who has the
// wrong number, a child who should be asleep, somebody who only breathes and then asks about the
// weather, somebody who thinks you are the next shift, somebody returning a call you never made, and
// somebody who cannot see a street and wants one described. The game may pick one with `place`
// (STRANGER_KINDS in city2.js); without one, any of them may answer. Unsettling, harmless, never
// explained. Points to nothing: it is the city, ringing. All NEW.

export default {
  id: 'stranger',
  name: 'Voice',
  role: 'adult',
  hint: 'Whoever this is…', // NEW
  greeting: [
    // NEW
    'Oh. Hello? Is my sister there? No? Sorry. Sorry, wrong number. Is it? Wrong number?',
    'Hello? Are you a grown-up? I\'m not supposed to use the phone. I\'m supposed to be asleep.',
    '... Hello? ... No, go on.',
    'You\'re late. Shift starts at two. Did they give you the list?',
    'You rang this number yesterday. Twice. I\'m returning your call.',
    'Hello. Don\'t hang up. Can you tell me what the street looks like? Just the street.',
  ],
  metAgain: ['You again. I hoped it would be you. I didn\'t hope. I don\'t know what I did.', 'Same box. Same voice. Hello again.'], // NEW
  first: [
    {
      id: 'kind',
      keywords: ['who is this', 'who are you', 'why did you call', 'why are you calling', 'how did you get', 'what do you want', 'wrong number'],
      lines: [
        // NEW
        'Who is this? You picked up. You tell me.',
        'I don\'t know why I called. My hand did it. It does that at this time of night.',
        'Somebody gave me this number. Written on a ticket. I\'ve lost the ticket. I still have the number.',
      ],
    },
    {
      id: 'box',
      keywords: ['phone box', 'telephone', 'box', 'ringing', 'rang', 'the phone', 'line'],
      lines: [
        // NEW
        'This box rings at night. Didn\'t you know? Somebody always picks up. Tonight it\'s you.',
        'I can hear your box. It has a sound. They all have a sound. Yours is the market one.',
        'Don\'t put the receiver down on the shelf. Somebody did that once and the line stayed open all night.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'I knew a man with that name. Or I knew the name. It\'s hard at night to tell those apart.',
      'Twenty-two seventeen. I rang it once. Somebody\'s telephone rang down the street. Not in his house.',
      'Don\'t say names on this line. I don\'t know why. Somebody told me.',
    ],
    curtains: [
      // NEW
      'Can you see any curtains from where you are? Tell me if one moves.',
      'There\'s a window across from my box. Bare. Somebody is standing in it. They\'ve been standing there a while.',
      'We had curtains. I remember drawing them. I remember the sound.',
    ],
    statue: [
      // NEW
      'Is he still pointing? Which way? Look and tell me.',
      'The bronze one. I used to know which way he faced. Has he turned?',
      'Forty days. That\'s a long time to be lost. I\'ve been lost about forty minutes.',
    ],
    greycoats: [
      // NEW
      'Are there two of them near you? Don\'t look round. Just say yes or no.',
      'They don\'t use the boxes. They don\'t need to.',
      'If one of them picks up next time, say you dialled wrong. Everyone dials wrong.',
    ],
    wall: [
      // NEW
      'I can hear the wall from here. It hums. Or that\'s the line.',
      'Is it finished yet? They told me it would be finished. They tell everyone that.',
      'Calls don\'t go over it. They come back. Like a ball against a garage.',
    ],
    leaving: [
      // NEW
      'Leave? I tried calling out. I got a long tone. I listened to it until it felt like an answer.',
      'Where would you go? Tell me. I\'d like to picture it.',
      'People ask me that on this line. I don\'t know who I am, I don\'t know where out is.',
    ],
    walk: [
      // NEW
      'Have you done your walk? I\'ve done mine. I think I\'ve done mine. It\'s hard to be sure in the evening.',
      'Don\'t talk about the walk on the phone. It doesn\'t like it. I mean nobody likes it.',
      'Is it still eight? Eight loops? Somebody told me it used to be different. I didn\'t believe them.',
    ],
    tiles: [
      // NEW
      'What colour is the floor of your box? Look down. Tell me exactly.',
      'Everything looked pinker today. Did it? No. Never mind. Never mind.',
      'Colour\'s a hard thing to say on the phone. Say it anyway.',
    ],
    percentile: [
      // NEW
      'What did you get? You don\'t have to say. Everybody says. Nobody believes anybody.',
      'I was in the middle once. It\'s comfortable, the middle. You can\'t see the edges.',
      'Don\'t tell me your score. I\'ll remember it. I remember everything at night.',
    ],
    money: [
      // NEW
      'I haven\'t got any credits. I\'ve got this number. That\'s all.',
      'Money? On this line? No. Nobody pays for night calls.',
      'If you need money, go home and sleep. It\'s free.',
    ],
    food: [
      // NEW
      'I can hear you\'re hungry. Can\'t I? Go and eat something warm.',
      'I had soup. Or I\'m about to. It\'s on the stove. It\'s been on the stove a while.',
      'Is the cafe still open? It\'s never open when I call.',
    ],
    family: [
      // NEW
      'Is your family asleep? Mine is. I\'m in the hall with the phone cord.',
      'My dad says don\'t answer it. I always answer it. It\'s always somebody new.',
      'Family? I\'m waiting for somebody to come home. Is it you? No.',
    ],
    friend: [
      // NEW
      'Are we friends now? We\'ve talked. That\'s how it starts.',
      'I don\'t have friends on this line. I have voices.',
      'You sound kind. Kind people pick up boxes. Other people walk past.',
    ],
    love: [
      // NEW
      'That\'s sweet. You don\'t know what I look like. Neither do I, in this light.',
      'Don\'t say that on the phone. Lines remember.',
      'Oh. Thank you. Nobody\'s said that on this number before.',
    ],
    school: [
      // NEW
      'Is it a school day tomorrow? I\'m supposed to know. I\'m supposed to be asleep.',
      'Our teacher says never trust a face. There\'s no face on the phone, so it\'s alright.',
      'School is far. Further than it used to be. I don\'t know why I said that.',
    ],
    job: [
      // NEW
      'I\'m on nights. Or I\'m off. You\'re the next shift, aren\'t you?',
      'Work? I count things. I\'m counting the rings. You picked up on four.',
      'Don\'t ask what I do. I don\'t ask what you do. It\'s nicer.',
    ],
    weather: [
      // NEW
      '...What\'s the weather like? Outside, I mean. Where you are.',
      'Is it raining on your box? It\'s raining on mine. It isn\'t, actually. I just wanted to say something ordinary.',
      'Tell me if you can see the sky. Can you see the sky?',
    ],
    jokes: [
      // NEW
      'A joke? Why did the telephone ring at night? Because somebody always picks up. Not a joke. Sorry.',
      'I used to know one. It ended with a door opening. I can\'t remember the beginning.',
      'Make me laugh. Go on. Nobody\'s laughed on this line in years.',
    ],
    age: [
      // NEW
      'Seven. I\'m seven. I\'m allowed to say that.',
      'Old enough to know better than to ring. Here I am.',
      'I don\'t know. I stopped counting birthdays when they stopped doing cake.',
    ],
    bored: [
      // NEW
      'Bored? At this time of night? Lucky you. I\'m wide awake.',
      'Count the panes in your box. I\'ll count mine. Who has more?',
      'Talk to me then. Being bored together is less boring.',
    ],
    help: [
      // NEW
      'Help? You\'re asking me? I rang you. Or you rang me. Who rang who?',
      'If you\'re frightened, say the chant. I do. It doesn\'t help, but it\'s something to say.',
      'Go home. That\'s help. It\'s late.',
    ],
    name: [
      // NEW
      'Names on the phone? No. I don\'t think so. You first. No. Don\'t.',
      'I\'m whoever picks up. Tonight I\'m you. Isn\'t that funny.',
      'I had one. I lent it to somebody and they never brought it back.',
    ],
    who: [
      // NEW
      'Just a voice. Like you.',
      'I\'m in a box. You\'re in a box. It\'s very cosy, really.',
      'Somebody who rings at night. You\'ve heard about us.',
    ],
    how: [
      // NEW
      'Awake. Is that how you mean?',
      'Lost a bit. Not lost lost. Phone lost.',
      'Better now there\'s somebody on the line.',
    ],
    hello: [
      // NEW
      'Hello. Hello? Oh good, you\'re real.',
      'Hello. You\'re not who I expected. That\'s alright.',
      'Hello? Don\'t go. I\'ve only just got through.',
    ],
    bye: [
      // NEW
      'Bye. Don\'t look round when you step out.',
      'Bye. If it rings again, it isn\'t me.',
      'Goodbye. Put it down gently, the box doesn\'t like a bang.',
    ],
  },
  says: {
    sad: [
      // NEW
      'Oh. Hey. I\'m still here. Is there somebody at home you can go to right now?',
      'That sounds heavy. You don\'t have to carry it in a phone box. Go somewhere warm, with someone you trust.',
    ],
  },
  generic: [
    // NEW
    'Sorry, what? There\'s a hum on the line.',
    'Can you hear that? Footsteps. Not on my end.',
    'Is anybody else in the box with you? No? Just checking.',
    'I keep thinking you\'re somebody else. You sound like them.',
    'It\'s ten past two. It\'s always ten past two when I call.',
    'Shh. Wait. No. Thought I heard my door.',
    'I don\'t remember dialling. I remember the ringing.',
    'Is there a light on across the street? Tell me if it goes off.',
    'You can hang up whenever you like. I won\'t. I can\'t, really.',
    'Say something ordinary. Anything. What did you have for breakfast?',
    'Nobody believes me when I say the phone rang. Do you believe me?',
    'Do you ever feel a street is longer at night? Mine is.',
  ],
  goodbye: [
    // NEW
    'Goodnight.',
    'Bye. Go home a different way tonight. Or the same way. Either.',
    'I\'ll let you go. Somebody has to let somebody go.',
    'Bye. Thanks for picking up. People don\'t.',
    'Click. That\'s me going. Bye.',
  ],
  places: {
    wrong: {
      greeting: ['Is that the bakery? Oh. Oh, I\'m sorry. I always get this box.', 'Hello? Is the man from upstairs there? Tell him it\'s me. You don\'t know him?'], // NEW
      generic: ['I must have the wrong number. I\'ve had the wrong number for years.', 'Could you just check if my sister lives near the box? Green door, I think. Look at the doors.', 'Sorry. Sorry. I\'ll stop ringing. I won\'t.'], // NEW
      goodbye: ['Sorry to bother you. Again.', 'Wrong number. Right voice, though. Bye.'], // NEW
    },
    child: {
      greeting: ['Hi. Are you a grown-up? Please don\'t tell. I just wanted to hear the phone work.', 'Hello! I\'m in my pyjamas. Don\'t tell.'], // NEW
      generic: ['I can\'t sleep. The room is too much the same.', 'My teacher says the chant helps you sleep. It doesn\'t. It\'s too loud in my head.', 'Do you know any stories? Not the bronze man one. A different one.'], // NEW
      goodbye: ['I have to go, I heard the stairs. Bye!', 'Night night. Don\'t tell.'], // NEW
    },
    breath: {
      greeting: ['...', '... ... Hello.'], // NEW
      generic: ['... ...', '... Sorry. What is it like outside? The weather.', '... I just wanted to hear somebody breathe back.'], // NEW
      goodbye: ['... Bye.', '... Thank you.'], // NEW
    },
    shift: {
      greeting: ['There you are. Two o\'clock start, you know that. Got the list?', 'Right, you\'re on. Same as last night. Don\'t look in the doors.'], // NEW
      generic: ['Six streets tonight. Gate side first. You have the tins?', 'If anybody asks, it\'s maintenance. It\'s always maintenance.', 'You\'re not the next shift, are you. Forget I rang.'], // NEW
      goodbye: ['Right. Off you go then. Two o\'clock.', 'Wrong one. Forget it. Forget all of it.'], // NEW
    },
    returning: {
      greeting: ['You rang this number yesterday. I\'m returning your call.', 'Hello. I\'m calling back. You left a message. You said it was urgent.'], // NEW
      generic: ['You didn\'t ring? Somebody rang from your box. Somebody who sounded like you.', 'Your message said: tell them. Tell who?', 'I wrote down what you said. I can\'t read my writing.'], // NEW
      goodbye: ['I\'ll try you again tomorrow.', 'Call if you remember what it was.'], // NEW
    },
    listener: {
      greeting: ['Hello. Please don\'t hang up. Can you tell me what the street looks like?', 'Are you outside? Describe it. I haven\'t got a window.'], // NEW
      generic: ['What colour is the door nearest you? Exactly.', 'Are the houses all the same, where you are? Mine were. I think mine were.', 'Thank you. Keep going. Tell me about the lamps.'], // NEW
      goodbye: ['Thank you. I\'ll keep that.', 'That was lovely. I can see it now. A bit.'], // NEW
    },
  },
  prompt: {
    listener: 'Somebody has picked up a ringing telephone box, or rung a number that reached you. You do not know them.', // NEW
    machine: true, // a voice on the telephone: it cannot walk away, only hang up
    voice:
      'You are a stranger on the other end of a telephone box line, late. You are never quite one person: you might have the wrong number, be a child who should be asleep, only breathe and then ask what the weather is like outside, think they are the next shift, be returning a call they never made, or want the street described because you cannot see one. Quiet, odd, harmless and a little sad; never threatening. You never give a name, never explain anything and never say where you are. You might say: "You\'re late. Shift starts at two." "...What\'s the weather like? Outside, I mean."', // NEW
    knows: [
      'The telephone boxes ring at night, and somebody always picks up.', // NEW
    ],
    places: {
      wrong: 'Tonight you have rung the wrong number again, looking for somebody who never seems to be there.', // NEW
      child: 'Tonight you are a small child who should be asleep, whispering on the hall phone.', // NEW
      breath: 'Tonight you mostly breathe and say very little. When you speak, you ask about the weather outside.', // NEW
      shift: 'Tonight you think they are the next night shift, and you talk about tins and streets until you realise they are not.', // NEW
      returning: 'Tonight you are returning a call they say they never made.', // NEW
      listener: 'Tonight you cannot see a street and want them to describe one.', // NEW
    },
  },
};
