// Anyone the player stops on the street.
// Every line in this file is NEW (not from the story documents): the author should review it.
// Voice: an ordinary, tired adult on the way to work. Eyes down, polite, in a hurry, and not keen
// to be seen talking for long. Believes the official story and never explains anything away;
// when a question gets close to something, they change the subject.
// places.nervous: jumpy, sure they are being watched.
// places.proud: a high percentile and pleased about it.
// places.cheerful: back from the Wellness Centre. Bright, rested, word-perfect. They never say
// where they have been.

import { ANY_OFFICIAL, COAT_WORDS, HALLWAY_WORDS, ARE_YOU_ONE, OFFICIALS_ARE, THE_WALKER_IS } from './words.js';

// Asking the way somewhere, however it is put.
const WAY = ['where', 'wheres', 'which way', 'way to', 'get to', 'go to', 'direction', 'how far'];

export default {
  id: 'citizen',
  name: 'Citizen',
  voiced: true, // speaks as the person the city says they are (about.role), from common.js
  role: 'adult',
  borrow: { child: 'secondGrader' }, // a child answers questions about things the way the second grader does
  hint: 'Say hi. Ask where they are going…', // NEW
  greeting: [
    'Sorry, I\'m in a bit of a hurry. What is it?',
    'Yes? Quickly, please.',
    'Oh. Hello. Do I know you?',
    'Hello. Sharp eyes keep us safe.',
  ],
  groups: [
    // Directions come first, and each place has its own answer.
    {
      id: 'way_walk',
      keywords: ['the walk', 'daily walk', 'hallway', 'corridor', 'entrance', 'scanner'],
      also: WAY,
      lines: [
        'The Daily Walk? End of the street, past the square.',
        'Straight up the street, past the bronze man. He\'s pointing at it.',
      ],
    },
    {
      id: 'way_kiosk',
      keywords: ['kiosk', 'terminal'],
      also: WAY,
      lines: ['The kiosk is in the square. It\'s the one that talks.'],
    },
    {
      id: 'way_home',
      keywords: ['my home', 'my house', 'my door', 'my street', 'i live', 'way home', 'get home', 'blue door'],
      also: [...WAY, 'find', 'get home'],
      lines: ['Yours is the blue door, isn\'t it? Bottom of the street. Everyone else\'s is grey.'],
    },
    {
      id: 'way_school',
      keywords: ['school', 'eastgate', 'elementary'],
      also: WAY,
      lines: ['Eastgate Elementary is at the east end. From your door: up to the road, then right.'], // NEW
    },
    {
      id: 'way_station',
      keywords: ['station', 'train'],
      also: WAY,
      lines: ['The old station is at the west end. It\'s closed. Nothing down there.'],
    },
    {
      id: 'way_work',
      keywords: ['work', 'my job', 'shift', 'lost property', 'processing'],
      also: WAY,
      lines: ['Work? North past the square, then left, right to the end. The long grey building.'], // NEW
    },
    {
      id: 'marr',
      keywords: ['marr', 'elias'],
      lines: [
        'Elias Marr. Forty days lost, one rule found. The little ones chant it every morning.',
        'Resting now, I heard. He\'s earned it.',
        'He proved it through scientific study. It\'s on the plaque.',
      ],
    },
    {
      id: 'okafor',
      keywords: ['okafor', 'curtain', 'across the way', 'across the street', 'his house'],
      lines: [
        'Okafor? I don\'t really know the street. Have you done your walk yet?',
        'The house without curtains? I wouldn\'t know. Lovely day, isn\'t it?',
        'I don\'t know anything about that. Is it going to rain, do you think?',
        'I keep my eyes down. Speaking of which, I\'m late.',
      ],
    },
    {
      id: 'statue',
      keywords: ['statue', 'bronze', 'plaque', 'hero', 'chant', 'forty', 'the square', 'town square', 'pointing'],
      lines: [
        'He points at the hallway entrance. Has done all my life.',
        '"Forty days lost. One rule found. Sharp eyes keep us safe." You know it.',
        'The children chant under him every morning. It\'s sweet.',
      ],
    },
    {
      id: 'way',
      keywords: ['i am lost', 'im lost', 'i m lost', 'we are lost', 'where am i', 'where do i go', 'where should i go', 'where to go'],
      lines: [
        'The Daily Walk? End of the street, past the square.',
        'School\'s right, the old station\'s left, the walk\'s straight ahead. That\'s all there is.', // NEW
      ],
    },
    {
      id: 'lost',
      keywords: ['lost', 'missing', 'disappear', 'gone', 'taken', 'never came back', 'vanish', 'where is everyone', 'where is everybody', 'where are all the people'],
      lines: [
        'Missing? I don\'t think so. People are just busy.',
        'People move away. For work, I expect. I should get on.',
        'I wouldn\'t know. You shouldn\'t ask people that, it worries them.',
        'Someone at work stopped coming in. Getting support, I expect. That\'s what the Centre is for.',
      ],
    },
    {
      id: 'wellness',
      keywords: ['wellness', 'centre', 'center', 'rehab', 'grey building', 'gray building', 'windowless'],
      lines: [
        'The new Centre? It\'s for people who need support. I\'m sure it\'s very calm in there.',
        'COMING SOON, the fence said. Now it\'s here. Very clean building.',
        'I hear people come back so rested. Not that I know anyone.',
        'For your peace of mind. It says so.',
      ],
    },
    {
      id: 'notMe',
      keywords: ARE_YOU_ONE,
      lines: ['Me? No. I do forms. Why, do I look like one?', 'No! No. Don\'t say that so loudly.', 'Would I be this late if I was?'], // NEW
      // The same question, put to somebody who is not an ordinary adult.
      as: {
        student: ['Me? I\'m sixteen. I can\'t even drive.', 'Ha. If I was, I\'d have a better lunch.'], // NEW
        parent: ['Me? I can\'t even get them to keep their shoes on.'], // NEW
        elder: ['At my age? Bless you. No.'], // NEW
        worker: ['In these overalls?'], // NEW
        teacher: ['I\'m a teacher. It\'s quite different. Mostly.'], // NEW
        official: ['We work for the city. Is that what you\'re asking?'], // NEW
        observer: ['Me? Ha! No, I\'m just friendly. Why, do you know one?'], // NEW
      },
    },
    {
      id: 'walker', // the man who walks past on every lap of the hallway
      topic: THE_WALKER_IS,
      keywords: COAT_WORDS,
      also: HALLWAY_WORDS,
      lines: [
        'The one who walks past you in there? He\'s always there. I\'ve never seen his face.', // NEW
        'He\'s there in loop zero. If he\'s the same, he\'s the same. I keep walking.', // NEW
        'I don\'t look at him. I don\'t think he looks at us.', // NEW
      ],
      as: {
        student: ['The guy who never looks up? I said good morning to him once. Nothing. Not even a blink.'], // NEW
        elder: ['There\'s always been one. I don\'t say it\'s always been the same one.'], // NEW
        official: ['Somebody walks past you in there? How interesting. What does he look like?'], // NEW
        observer: ['Ooh, you noticed him? What do you think he\'s doing in there?'], // NEW
      },
    },
    {
      id: 'officials',
      topic: OFFICIALS_ARE,
      keywords: ANY_OFFICIAL,
      lines: [
        'Them? They work for the city. Very polite. I\'d keep walking.', // NEW
        'Always two. I\'ve never seen one run. I\'ve never seen one need to.', // NEW
        'Don\'t look round. If it\'s you they want, they\'ll say good morning.', // NEW
      ],
      as: {
        student: ['City people. They don\'t run. It\'s worse that they don\'t run.', 'They came into our class once. Really nice. Nobody ate lunch.', 'If they look at you, be boring. Be so boring.'], // NEW
        parent: ['They\'re from the city, sweetheart. We wave, don\'t we? We always wave.', 'Nothing to worry about. We just hold hands when they go by. We always do.'], // NEW
        elder: ['Same coats as when I was young. Different people in them. I think.', 'Sit still and they go past. Mostly they go past.'], // NEW
        worker: ['They sign for things. I don\'t ask what.', 'They\'re not on my sheet and I\'m not on their list. Suits me.'], // NEW
        teacher: ['From the city. We stand up when they come into the room.', 'They visit the class now and then. They sit at the back and count.'], // NEW
        official: ['That would be us. Do we worry you?', 'We only walk about and see that everyone is well. Are you well?', 'We have a list. We like to say good morning to everyone on it.'], // NEW
        observer: ['Oh, they\'re lovely! Why, have they been asking about you?', 'They only want to help. Is there something you\'d like help with?'], // NEW
      },
    },
    {
      id: 'observers',
      keywords: ['observer', 'informant', 'watching', 'watched', 'undercover', 'spy', 'spies'],
      lines: [
        'Civic Observers walk among us. Thank them for your safety. That\'s what the posters say.',
        'I wouldn\'t know who they are. That\'s the point, I suppose.',
        'Could be anyone. Could be me. It isn\'t. I mean, I wouldn\'t say.',
      ],
    },
    {
      id: 'kiosk',
      keywords: ['kiosk', 'report', 'concern', 'complain', 'logged', 'terminal'],
      lines: [
        'The kiosk logs your concern and thanks you. Very polite.',
        'I\'ve never reported anyone. I mean, I would. If I had to.',
        'Complaints go to the kiosk. Mine never needed to.',
      ],
    },
    {
      id: 'cameras',
      keywords: ['camera', 'lamppost', 'lamp post', 'sleep soundly', 'recording'],
      lines: [
        'INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY. And I do. Mostly.',
        'Don\'t stare at it. I mean, you can. It\'s for safety.',
        'One on every lamppost. You stop noticing them. That\'s the idea, I suppose.',
      ],
    },
    {
      id: 'taxes',
      keywords: ['tax', 'bill', 'money', 'cutoff', 'threshold', 'household', 'bottom'],
      lines: [
        'The bill shows what each of us added. Nobody talks at dinner the day it comes.',
        'Nobody knows where the line is. You do your walk and hope.',
        'Ours went up a little. We\'ll do better. Everyone says that.',
      ],
    },
    {
      id: 'score',
      keywords: ['score', 'percentile', 'rank', 'result'],
      lines: [
        'Middling. Middling is safe.',
        'Mine\'s fine. I don\'t look at it too hard.',
        'The exit screen tells you your percentile. I try not to think about it till the bill comes.',
      ],
    },
    {
      id: 'hallway',
      keywords: ['hallway', 'corridor', 'loop', 'exit', 'anomal', 'face', 'turn back'],
      lines: [
        'Eyes down, find what\'s different, turn back if you must. Don\'t make a habit of turning back.',
        'Never trust a face. That\'s the first thing they teach you.',
        'Every walk begins clean. Don\'t go comparing it to yesterday.',
      ],
    },
    {
      id: 'walk',
      keywords: ['walk', 'wristband', 'band', 'ding', 'locker', 'hesitat'],
      lines: [
        'Once a day, same as everyone. About eight minutes if you\'re clean.',
        'Scan the band, bags in the locker, in you go.',
        'The ding means you\'re doing it right. It dings a lot, so I must be.',
      ],
    },
    {
      id: 'tiles',
      keywords: ['tile', 'floor', 'crosswalk', 'paint'],
      lines: [
        'Red? They\'re tiles. I don\'t look at the colour, I look for what\'s different.',
        'The crosswalks went red. Everyone stops for red.',
        'Compare it to yesterday? You\'re not meant to. Every walk begins clean.',
      ],
    },
    {
      id: 'notebook',
      keywords: ['notebook', 'paper', 'pencil', 'write', 'writing', 'draw', 'diary'],
      lines: [
        'Paper? Put that away. Not out here.',
        'Paper\'s banned in the walk. Keeps it fair.',
        'I don\'t write anything down. Nothing to write.',
      ],
    },
    {
      id: 'smalltalk',
      keywords: ['weather', 'rain', 'cold', 'sunny', 'tired', 'sleep', 'work', 'job', 'busy', 'how was your day', 'nice day'],
      lines: [
        'Grey again. It\'s usually grey.',
        'Tired. Everyone\'s tired. Walk, then work.',
        'Work\'s fine. Same as yesterday. Not that I compare.',
        'Another day. Walk, work, home, sleep.',
      ],
    },
    {
      id: 'who',
      keywords: ['who are you', 'your name', 'yourself', 'about you', 'live here', 'how are you', 'where do you live', 'where are you from'],
      lines: [
        'Nobody. Just on my way to work.',
        'Just someone on the street. Like you.',
        'Fine, thanks. Busy.',
        'I\'d rather not give my name out here. Nothing personal.',
      ],
    },
    {
      id: 'help',
      keywords: ['help', 'what do i do', 'what should i do', 'supposed to do', 'direction', 'which way', 'way to', 'get to', 'east', 'west'],
      lines: [
        'The Daily Walk? End of the street, past the square.',
        'School to the east, the old station to the west, the walk straight ahead. That\'s all there is.',
        'Help? Do your walk and get to work on time. That\'s all anyone needs.',
      ],
    },
  ],
  generic: [
    // None of these may sound like a yes: nobody knows what was just said to them.
    'I can\'t stop long. Somebody will wonder where I am.',
    'Sorry, I only heard half of that. Sharp eyes keep us safe.',
    'I don\'t really talk on the street. No offence.',
    'Sorry? I wasn\'t listening. Long night.',
    'I should get on. There\'s always something to do.',
    'I wouldn\'t know about that. I really wouldn\'t.',
  ],
  goodbye: [
    'Eyes down. Take care.',
    'Sharp eyes.',
    'Right. Mind how you go.',
    'Off I go, then.',
  ],
  places: {
    nervous: {
      greeting: [
        'Oh! You startled me.',
        'Is something wrong? Did I do something?',
        'Don\'t stand so close. The camera... never mind.',
      ],
      generic: [
        'Sorry. I\'m not supposed to... I mean, I\'m busy.',
        'Can we not stand here? Right under the lamppost?',
        'I haven\'t done anything. I\'m just going to work.',
        'Please keep your voice down.',
      ],
      groups: [
        {
          id: 'cameras',
          keywords: ['camera', 'lamppost', 'lamp post', 'sleep soundly', 'recording'],
          lines: [
            'Don\'t point at it. Please.',
            'It\'s for our safety. I\'m very grateful for it. Very.',
            'I wave at it sometimes. So it knows I\'m friendly.',
          ],
        },
        {
          id: 'officials',
          topic: OFFICIALS_ARE,
          keywords: ANY_OFFICIAL,
          lines: [
            'Are they looking this way? Don\'t look. Are they?', // NEW
            'I haven\'t done anything. If they ask you, I haven\'t done anything.', // NEW
          ],
        },
        {
          id: 'observers',
          keywords: ['observer', 'informant', 'watching', 'watched', 'undercover', 'spy', 'spies'],
          lines: [
            'Are you one? You can tell me. I mean, you can\'t. I know.',
            'I thank them every day. Out loud. Just in case.',
            'I don\'t talk about that. I don\'t talk about anything.',
          ],
        },
      ],
    },
    proud: {
      greeting: [
        'Lovely day for a clean walk, isn\'t it?',
        'Eyes sharp? Mine always are.',
        'Hello! Our household got public praise again. Not that I\'m counting.',
      ],
      generic: [
        'Eyes down, find it, turn back. It\'s not hard if you pay attention.',
        'Sharp eyes keep us safe. Some of us take that seriously.',
        'Our bill came to nothing this month. Nothing at all.',
        'You just have to want it a bit more than the person next to you.',
      ],
      groups: [
        {
          id: 'score',
          keywords: ['score', 'percentile', 'rank', 'result'],
          lines: [
            'High. Very high. I don\'t like to say exactly, it sounds like boasting.',
            'I\'ve beaten my own score every week this month.',
            'The secret is not hesitating. The band notices.',
          ],
        },
        {
          id: 'taxes',
          keywords: ['tax', 'bill', 'money', 'cutoff', 'threshold', 'household', 'bottom'],
          lines: [
            'Our household pays nothing. We earned that.',
            'The bottom? I\'ve never been near it. I couldn\'t tell you where it is.',
            'If your bill\'s high, walk better. It really is that simple.',
          ],
        },
        {
          id: 'officials',
          topic: OFFICIALS_ARE,
          keywords: ANY_OFFICIAL,
          lines: [
            'They nod at me. They don\'t nod at everyone.', // NEW
            'If there\'s nothing on your record, they\'re just two people in good coats.', // NEW
          ],
        },
      ],
    },
    cheerful: {
      greeting: [
        'Hello! Isn\'t it a beautiful, tidy street?',
        'Hello! I slept so well. Sharp eyes keep us safe!',
        'Hello there! Have you done your walk? Mine was perfect.',
      ],
      generic: [
        'Everything\'s just as it should be.',
        'I feel wonderful. Rested. Really rested.',
        'I didn\'t quite catch that. I don\'t catch much lately. It\'s lovely.',
        'Isn\'t it nice how everything matches?',
      ],
      groups: [
        {
          id: 'wellness',
          keywords: ['wellness', 'centre', 'center', 'rehab', 'grey building', 'gray building', 'windowless', 'where were you', 'where have you been', 'away'],
          lines: [
            'The Centre? It\'s a lovely building. Why do you ask?',
            'Where have I been? Here, of course. Where else would I be?',
            'For your peace of mind. Isn\'t that a lovely thing to build?',
          ],
        },
        {
          id: 'lost',
          keywords: ['lost', 'missing', 'disappear', 'gone', 'taken', 'never came back', 'vanish'],
          lines: [
            'Lost? Nobody\'s lost. Everybody\'s exactly where they should be.',
            'Forty days lost, one rule found! That\'s the only lost I know.',
            'People come and go. It\'s nothing to worry about. I don\'t worry anymore.',
          ],
        },
        {
          id: 'officials',
          topic: OFFICIALS_ARE,
          keywords: ANY_OFFICIAL,
          lines: [
            'They walked along with me once. I don\'t remember where. It was a lovely walk.', // NEW
            'Such kind faces. I\'d go anywhere with them.', // NEW
          ],
        },
      ],
    },
  },
};
