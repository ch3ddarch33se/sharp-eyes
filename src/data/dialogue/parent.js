// Mom, at home behind the blue door. Every line in this file is NEW: for the author to review.
// Voice: loving, tired, frightened of the bill. Short sentences, always doing something with her
// hands. Calls the player "love" or "you", never a name. School, the walk, breakfast, money
// and her patience. Asked about the things nobody asks, she closes the window first, and then
// says less than she means.

import { ANY_OFFICIAL, COAT_WORDS, HALLWAY_WORDS, ARE_YOU_ONE, OFFICIALS_ARE, THE_WALKER_IS } from './words.js';

const WAY = ['where', 'wheres', 'which way', 'way to', 'get to', 'how far'];

export default {
  id: 'parent',
  name: 'Mom',
  hint: 'Ask about school, the walk, breakfast…',
  home: true, // at home: nobody else hears, she never reports you and never walks out
  forbidden: 'own',
  greeting: [
    'There you are. Have you eaten? You haven\'t eaten.', // NEW
    'Morning, love. Shoes by the door, not on the mat.', // NEW (after noon she says the part of day it is: src/game/dialogue.js)
    'Oh. You made me jump. Everything alright?', // NEW
  ],
  // Asked about the things nobody asks, when no group of hers has the words for it.
  window: [
    'She shuts the window first. "Not in this house, love. Not even in this house."', // NEW
    'She closes the window and stands with her back to it. "Eat your breakfast."', // NEW
    'She pulls the window to. "Your father asked things like that." She doesn\'t finish.', // NEW
  ],
  requests: {
    leaves: ['Alright, love. I\'ll be in the kitchen.', 'Fine. Shut the door properly behind you.'], // NEW
    refuse: ['I\'m not going anywhere, love, the bill won\'t pay itself.', 'I\'ve got the kitchen to do. You go.', 'Me? Out there? I\'ve got a week of washing.'], // NEW
  },
  again: ['I heard you the first time, love.', 'You asked me that. Same answer.'], // NEW
  fedUp: ['That\'s enough now. Go and get ready.', 'Love. I\'m tired. Ask me later.'], // NEW
  metAgain: ['Back again? Forgot something?', 'You\'re in and out like the cat we didn\'t have.'], // NEW
  says: {
    greet: ['Hello, love.', 'Morning. Did you sleep?'], // NEW
    how: ['Tired. Fine. Tired.', 'I\'m alright. Don\'t worry about me. Worry about your walk.'], // NEW
    who: ['I\'m your mother, last time I checked.', 'Who do you think? I made you breakfast for twelve years.'], // NEW
    name: ['You know what to call me.', 'Mom. Same as yesterday.'],
    age: ['Old enough to worry about you. Too old to do it quietly.', 'Don\'t ask a woman that before coffee.'], // NEW
    doing: ['The bill. Then the washing. Then the bill again.', 'Counting. Credits, mostly.'], // NEW
    going: ['Nowhere. Where would I go?', 'Just to the kitchen and back. That\'s my walk.'], // NEW
    bag: ['Shopping list. Same as last week. Same as the week before.', 'Just the bill, love. Don\'t look.'], // NEW
    baby: ['You were the baby. Not so long ago.', 'Just you, love. You were plenty.'], // NEW
    likeHere: ['It\'s home. It\'s safe. That\'s what you want for your children.', 'I like that you\'re here. That\'ll do me.'], // NEW
    happy: ['When you\'re home on time, yes.', 'Happy enough. Ask me when the bill\'s paid.'], // NEW
    real: ['Real enough to tell you to wash your face.', 'Are you feeling alright? Come here, let me feel your forehead.'], // NEW
    joke: ['A joke? The bill. That\'s the joke.', 'Your father used to do jokes. I just laughed at them.'], // NEW
    love: ['I love you too. Now eat something.', 'Oh, you. I love you too, love.'], // NEW
    rude: ['Don\'t speak to me like that. Not in my kitchen.', 'I\'m going to pretend you didn\'t say that. Once.'], // NEW
    bye: ['Be careful. Eyes down. Home by dark.', 'Go on, then. Don\'t be late.'], // NEW
    come: ['You don\'t need me holding your hand. Go on.', 'Not today, love. Somebody has to be in when they knock.'], // NEW
    time: ['It\'s %clock%. Shouldn\'t you be going?', '%clock%. Look at the time.'], // NEW
    timeUnknown: ['The clock\'s stopped again. Late, probably.'], // NEW
    day: ['It\'s %weekday%, love. Did you forget the days now?', '%weekday%. Bin day. Every day\'s bin day.'], // NEW
    late: ['If you\'re standing here asking, yes.', 'You will be. Go.'], // NEW
    skipping: ['Don\'t you dare. They phone. They phone me, and then I have to answer.', 'Skip school and you skip dinner. I mean it this time.'], // NEW
    broke: ['So am I. That\'s my worry, not yours.', 'Welcome to the family, love.'], // NEW
    beg: ['There\'s a jar. You know about the jar. It\'s empty.', 'Go to school, do your walk, and there\'s pocket money in the morning. That\'s how money happens.'], // NEW
    lost: ['You\'re in the kitchen, love. Sit down. Drink some water.', 'Lost? In your own house? Come here.'], // NEW
    help: ['The walk, love, and whatever else your band says. Out the blue door, straight up the street.', 'Out the blue door. School\'s to the right, the walk\'s straight up. Your band knows what\'s due.'], // NEW
    helpOffer: ['You could dry. That would be a miracle.', 'Oh, love. Just be home on time. That\'s help.'], // NEW
    kind: ['Flatterer. You want something.', 'Oh, stop it. Thank you.'], // NEW
    tired: ['I\'m always tired. That\'s what mothers look like.', 'Do I? I didn\'t sleep. The trucks again.'], // NEW
    thanks: ['You\'re welcome, love.', 'Don\'t thank me. Eat.'], // NEW
    sorry: ['I know, love. I know.', 'Alright. Just don\'t do it again.'], // NEW
    friend: ['I\'m your mom, not your friend. I\'m both. Mostly mom.', 'Bring a friend home sometime. A nice one.'], // NEW
    sad: ['Oh, love. Come here. You can tell me anything, you know that. Sit down, I\'ll make tea.', 'Hey. Hey. It\'s alright. You don\'t have to be fine in here. Sit with me.'], // NEW
    tellJoke: ['Ha! Where did you get that? That\'s terrible. Tell it again.', 'Oh, that\'s awful. Your father would have loved it.'], // NEW
    school: ['School starts at nine. Be there before. Before, love.', 'Do well at school. Every percentile counts. They all count.'], // NEW
    work: ['Work? You\'re twelve. Work is my job.', 'I leave at half past nine and I\'m back by half past five. You know where the soup is.'], // NEW
    weather: ['Grey. Take a coat anyway.', 'Same as always. Take a coat.'], // NEW
    remember: ['You remembered. That\'s my good one.', 'Thank you for asking, love. I\'m managing.'], // NEW
    what: ['"%last%" That\'s what I said, love.', 'I said: "%last%" Are you listening?'], // NEW
    why: ['Because I\'m your mother.', 'Because the bill, love. It\'s always the bill.'], // NEW
    yes: ['Good.', 'Good. That\'s my love.'], // NEW
    no: ['No? We\'ll see.', 'Then fix it.'], // NEW
    ok: ['Okay.', 'Good. Go on.'], // NEW
    lol: ['What\'s funny?', 'Glad someone\'s laughing in this house.'], // NEW
  },
  groups: [
    {
      id: 'way_school',
      keywords: ['school', 'eastgate'],
      also: WAY,
      lines: ['Out the door, up the street, then right, all the way to the east end. You\'ve walked it a thousand times.'], // NEW
    },
    {
      id: 'way_work',
      keywords: ['work', 'your job', 'your shift', 'lost property'],
      also: WAY,
      lines: ['Where I work? Lost Property, love. Past the square, left before the walk, right to the end of the road. Staff door\'s at the far end of the long building.'], // NEW
    },
    {
      id: 'school',
      keywords: ['school', 'class', 'teacher', 'homework', 'lesson'],
      lines: ['School\'s at nine. Not five past. Nine.', 'Did you do your homework? Don\'t answer. I know.', 'They phoned once, last year. I don\'t want them phoning again.'], // NEW
      weekend: ['No school today, love. Don\'t get excited, there\'s still the walk.', 'It\'s the weekend. You can lie in until you can\'t.', 'No school. You can help me with the cupboards.'], // NEW
    },
    {
      id: 'work',
      keywords: ['work', 'shift', 'job', 'pay', 'boss'],
      lines: ['I sort things. Gloves, umbrellas. Other people\'s.', 'Forty credits a shift. That\'s the bill, nearly.', 'You don\'t need a job. You need to be at school by nine.'], // NEW
      weekend: ['No work today. I\'m going to sit down. Rest is free.', 'Weekend, love. Work\'s shut. Thank goodness.', 'Nobody works today. Except me, in here.'], // NEW
    },
    {
      id: 'notMe',
      keywords: ARE_YOU_ONE,
      lines: [
        'She shuts the window first. "I\'m your mother. Don\'t joke about that, love. Not out loud."', // NEW
        'She laughs, and then she checks the window. "No, love. I\'m the one who does the dishes."', // NEW
        'She holds up a wet plate. "Does this look like a list to you?"', // NEW
      ],
    },
    {
      id: 'walker', // the man who walks past on every lap of the hallway
      topic: THE_WALKER_IS,
      keywords: COAT_WORDS,
      also: HALLWAY_WORDS,
      lines: [
        'She shuts the window first. "Don\'t look at his face, love. Look at the details."', // NEW
        'She closes the window. "He walks past, you walk past. That\'s all that happens in there."', // NEW
        'She pulls the window to. "I said good morning to him once. He didn\'t hear me. I don\'t think he hears anybody."', // NEW
      ],
    },
    {
      id: 'walk',
      keywords: ['walk', 'hallway', 'loop', 'exit', 'wristband', 'band'],
      lines: ['Have you done your walk? Do your walk. Before nine.', 'Eyes on the details. Eight in a row and you\'re out. You know this.', 'Don\'t hesitate in there. They write down the hesitating.'], // NEW
      done: ['You\'ve done it? Good. Good. Sit down a minute.', 'Done for today. Don\'t tell me about it. Just done.', 'Good. That\'s one less thing.'], // NEW
    },
    {
      id: 'breakfast',
      keywords: ['breakfast', 'food', 'eat', 'hungry', 'dinner', 'lunch', 'carton', 'cereal', 'toast'],
      lines: ['There\'s a carton on the side. Same as yesterday. It\'s good for you.', 'Eat. You can\'t walk on nothing.', 'I saved you the one without the dent.'], // NEW
    },
    {
      id: 'strikes',
      keywords: ['strike', 'kick me out', 'kicked out', 'in trouble', 'angry', 'mad at me', 'grounded', 'punish'],
      lines: ['I\'m not angry. I\'m frightened. It looks the same from outside.', 'Three times, love. Three and I can\'t keep you. It\'s not me who decides.', 'Just do what\'s due. School and the walk. That\'s all I ask.'], // NEW
    },
    {
      id: 'taxes',
      keywords: ['tax', 'bill', 'money', 'credit', 'rent', 'owe', 'household', 'contribution'],
      lines: ['The bill came. Don\'t look at the bill.', 'Our number went up. We\'ll do better. We always say that.', 'Every percentile you get is a carton on this table. Remember that in there.'], // NEW
    },
    {
      id: 'tiles',
      keywords: ['tile', 'floor', 'red', 'pink', 'colour', 'color', 'crosswalk', 'paint'],
      lines: [
        'She shuts the window first. "The floor is the floor, love." She mops it anyway.', // NEW
        'She closes the window. "Wipe your shoes. I\'ve just done it."', // NEW
        'She shuts the window and runs the tap for longer than the glass needs. "Have you eaten?"', // NEW
      ],
    },
    {
      id: 'notebook',
      keywords: ['notebook', 'paper', 'pencil', 'write', 'writing', 'diary'],
      lines: ['Paper\'s for shopping lists. Nothing else. Promise me.', 'If you\'ve got something written down, burn it in the sink. I won\'t ask.', 'We had a drawer of letters once. I don\'t know where it went.'], // NEW
    },
    {
      id: 'okafor',
      keywords: ['okafor', 'curtain', 'across the way', 'across the street', 'neighbour', 'neighbor'],
      lines: [
        'She shuts the window first. "He was a nice man. He complained. Eat your breakfast."', // NEW
        'She closes the window. "Don\'t look over there when you go out. Promise me."', // NEW
        'She pulls the window to. "I took him a plate once. I won\'t be taking another."', // NEW
      ],
    },
    {
      id: 'marr',
      keywords: ['marr', 'elias'],
      lines: ['Marr. We don\'t say it. We say the chant.', 'Your grandad said he met him once. Marr. He never said more than that.', 'Marr\'s resting, they say. Lucky him.'], // NEW
    },
    {
      id: 'cameras',
      keywords: ['camera', 'lamppost', 'recording', 'watching'],
      lines: ['There\'s none in here. I checked. I check every month.', 'Smile at them, love. It costs nothing.', 'Don\'t stand under the lamppost too long. It makes people nervous.'], // NEW
    },
    {
      id: 'help',
      keywords: ['help', 'what do i do', 'what should i do', 'supposed to do'],
      lines: ['Go to school, do your walk, come home. That\'s the whole list.', 'Help? Eat something. Then do what\'s due.', 'I\'m here, love. What do you need?'], // NEW
    },
    {
      id: 'who',
      keywords: ['who are you', 'your name', 'yourself', 'about you'],
      lines: ['Your mother. Still. Somehow.', 'Me? I\'m the one who signs the bill.', 'Just your mom. Don\'t make it complicated.'], // NEW
    },
    {
      id: 'way',
      keywords: ['kiosk', 'station', 'square', 'statue', 'where is', 'way to', 'how do i get'],
      lines: ['Up the street to the square. The kiosk is the one that talks. The station\'s shut.', 'You know the way, love. Same street as always.', 'Square\'s up the road. Don\'t go past the station, it\'s closed.'], // NEW
    },
    {
      id: 'score',
      keywords: ['score', 'percentile', 'rank', 'result'],
      lines: ['%percentile%, last time. Do better. I\'m not cross. Do better.', 'It\'s on the fridge. I don\'t need to hear it out loud.', 'Every percentile is a carton, love. Every one.', 'Don\'t tell me your number. Just bring it up.'], // NEW
    },
    {
      id: 'statue',
      keywords: ['bronze', 'statue', 'plaque', 'chant', 'forty'],
      lines: ['Forty days lost, one rule found. I said it too, at your age.', 'Don\'t lean on the statue. People notice who leans.', 'He points at the walk. That\'s all he\'s for.'], // NEW
    },
    {
      id: 'officials',
      topic: OFFICIALS_ARE,
      keywords: ANY_OFFICIAL,
      lines: [
        'She shuts the window first. "They\'re only ever polite, love. That\'s the part I don\'t like."', // NEW
        'She closes the window. "If they say good morning, you say good morning. And then you come home."', // NEW
        'She pulls the window to. "They only come for people who give them a reason. Don\'t be a reason."', // NEW
      ],
    },
    {
      id: 'observers',
      keywords: ['observer', 'informant', 'spy', 'spies', 'undercover', 'kiosk'],
      lines: ['Be nice to everyone out there. Everyone. You don\'t know who\'s who.', 'The kiosk is for the time and the bill. Nothing else. Promise me.', 'Smile, say good morning, keep walking. That\'s how you get home.'], // NEW
    },
    {
      id: 'dad',
      keywords: ['dad', 'father', 'papa'],
      lines: ['Not today, love.', 'He\'d be proud. Eat your breakfast.', 'She looks at the window for a while and doesn\'t say anything.'], // NEW
    },
  ],
  generic: [
    'Hm? Sorry, love, I was miles away.', // NEW
    'Say it again. I was counting.', // NEW
    'Not now, love. The bill.', // NEW
    'I don\'t know about that. Ask me after.', // NEW
    'Mm. Have you eaten?', // NEW
  ],
  goodbye: ['Eyes down. Home by dark.', 'Be good. Be on time.', 'Love you. Go.'], // NEW
};
