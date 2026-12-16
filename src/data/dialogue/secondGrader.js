// Second grader, in the square under the bronze statue, chanting with classmates.
// Voice: seven years old, cheerful, proud, literal. Repeats the teacher word for word
// and believes all of it. Loves the ding. The unsettling part is how happy and sure they are.

import { OFFICIAL_WORDS, COAT_WORDS, HALLWAY_WORDS, ARE_YOU_ONE, OFFICIALS_ARE, THE_WALKER_IS } from './words.js';

export default {
  id: 'secondGrader',
  name: 'Second grader',
  role: 'child',
  forbidden: 'own', // a question nobody asks gets their own answer first, then they go
  hint: 'Ask about the chant, the bronze man, the walk…',
  greeting: [
    'Forty days lost. One rule found. Sharp eyes keep us safe! Hi!',
    'Hi! Are you going to the walk? We go right after the chant.',
    'You have to say it with us. Forty days lost... come on, you know the rest!',
  ],
  groups: [
    {
      id: 'walker', // the man who walks past on every lap of the hallway
      topic: THE_WALKER_IS,
      keywords: COAT_WORDS,
      also: HALLWAY_WORDS,
      lines: [
        'He goes the other way! I waved once. He didn\'t wave. My teacher says that\'s manners.', // NEW
        'If he\'s there in loop zero, he\'s allowed. My teacher says so.', // NEW
        'He never looks up. I think he\'s counting too.', // NEW
      ],
    },
    {
      id: 'way', // NEW
      keywords: ['walk', 'hallway', 'exit', 'entrance'],
      also: ['where', 'wheres', 'which way', 'way to', 'get to', 'direction', 'how far'],
      lines: [
        'That way! The bronze man is pointing right at it. See his hand?',
        'It\'s at the end of the street! We go right after the chant.',
        'You just go where the bronze man points. That\'s what he\'s for.',
      ],
    },
    {
      id: 'way_school', // NEW
      keywords: ['school', 'eastgate', 'elementary', 'kiosk', 'station', 'home', 'house'],
      also: ['where', 'wheres', 'which way', 'way to', 'get to', 'direction', 'how far', 'how do i get'],
      lines: [
        'School is at the east end! The kiosk is in the square! The station is shut. I know everything.', // NEW
        'Ask the kiosk. It knows where everything is. It says it in capitals.', // NEW
        'That way, then that way. I can\'t do left and right yet. That way!', // NEW
      ],
    },
    {
      id: 'marr',
      keywords: ['marr', 'elias'],
      lines: [
        'Who is that? My teacher only ever says the first one out.',
        'I don\'t know that name. Is that a grown-up word?',
        'We don\'t say names in the chant. We just say forty days lost, and everybody knows who.',
        'Maybe the kiosk knows that name. I only know the chant, and the chant doesn\'t have names.',
      ],
    },
    {
      id: 'okafor',
      keywords: ['okafor', 'curtain'],
      lines: [
        'I don\'t know a Mr. Okafor. Is he on your street?',
        'I don\'t know the grown-ups on your street. Only the ones at my school.',
        'Is Mr. Okafor a teacher? I only know the teachers at my school.',
      ],
    },
    {
      id: 'notMe',
      keywords: ARE_YOU_ONE,
      lines: ['Me? I\'m seven and three quarters!', 'No! But I could be. I\'m very good at standing still.', 'I can\'t be one. You have to be tall.'], // NEW
    },
    {
      id: 'officials', // the two on the street; the man in the hallway is the next topic
      topic: OFFICIALS_ARE,
      keywords: OFFICIAL_WORDS,
      lines: [
        'They\'re the walking people! They never run. My teacher says running is for people who are late.', // NEW
        'You say good morning and they say good morning back. They know everybody\'s name!', // NEW
        'One gave me a sticker once. It said THANK YOU. I don\'t know what for.', // NEW
      ],
    },
    {
      id: 'coat',
      topic: THE_WALKER_IS,
      keywords: ['grey coat', 'gray coat', 'coat', 'man in grey', 'man in gray'],
      lines: [
        'A man in a grey coat? If he\'s there in loop zero, he doesn\'t count. My teacher says so.',
        'If he never looks up, that\'s good manners in the hallway. My teacher says so.',
        'Never trust a face! That\'s the rule for everybody you pass in the hallway.',
      ],
    },
    {
      id: 'notebook',
      keywords: ['notebook', 'paper', 'pencil', 'crayon', 'drawing', 'write'],
      lines: [
        'Paper isn\'t allowed in the walk. It\'s so nobody cheats!',
        'Every walk begins clean, so you don\'t need to write anything down. You just look.',
        'My teacher says if you see somebody with paper, you tell a kiosk. That\'s being helpful.',
        'I draw at home. I draw the bronze man, because he\'s easy, it\'s mostly a pointy arm.',
      ],
    },
    {
      id: 'park',
      keywords: ['park', 'building', 'fence', 'wellness', 'centre', 'center', 'construction'],
      lines: [
        'The new building is where people go to get better at looking.',
        'There was a fence with smiley families painted on it. I don\'t know what was there before.',
        'It has no windows so you can concentrate. That\'s what my mom says.',
        'People come back from there really happy. Really, really happy.',
      ],
    },
    {
      id: 'lost',
      keywords: ['lost', 'missing', 'gone', 'disappear', 'vanish'],
      lines: [
        'Nobody is lost any more! Because of the one rule.',
        'Forty days lost was a long, long time ago. Before my grandma was big, I think.',
        'Things go missing in the hallway, like hairs, and then they come back. That\'s how you catch them.',
        'If somebody is gone, they\'re getting better. My teacher says don\'t worry about it.',
      ],
    },
    {
      id: 'fear',
      keywords: ['scared', 'afraid', 'scary', 'fear', 'creepy', 'frighten'],
      lines: [
        'Scared? No way! The hallway is the safest place, there are cameras in every corner.',
        'On my first walk I cried a little bit. Then I got a gold sticker, so it was fine.',
        'The cold is just the hallway being clean. Clean is cold.',
      ],
    },
    {
      id: 'cameras',
      keywords: ['camera', 'lamppost', 'watching', 'record', 'observer', 'spy'],
      lines: [
        'Installed for your safety. Sleep soundly! I can read that sign all by myself.',
        'The hallway cameras record everything because of civic technology. So nobody can cheat.',
        'I wave at the cameras. My teacher says don\'t, they\'re working.',
        'Cameras are why there are no accidents. Did you ever see an accident? Me neither.',
      ],
    },
    {
      id: 'taxes',
      keywords: ['tax', 'money', 'bill', 'pay', 'household'],
      lines: [
        'Taxes are grown-up stuff. But my score helps my family, so I try super hard.',
        'My mom says a good score is a present for the whole house.',
        'If you\'re at the very bottom, then your whole house gets... my teacher didn\'t finish that part.',
      ],
    },
    {
      id: 'face',
      keywords: ['face', 'trust', 'stranger', 'poster', 'recogni'],
      lines: [
        'Never trust a face. Faces in the hallway are tricks.',
        'If a face looks like somebody you know, that\'s the trick part. Eyes down and keep going.',
        'The poster man is always smiling. He\'s watching for danger, so we don\'t have to be scared!',
        'Strangers out here are okay. Some of them are Civic Observers keeping us safe, but you can\'t tell which ones.',
      ],
    },
    {
      id: 'statue',
      keywords: ['statue', 'bronze', 'hero', 'bronze man', 'pointing', 'first one'],
      lines: [
        'That\'s the first one out! He was lost forty days and he found the rule.',
        'He\'s pointing at the hallway so we always know the way.',
        'The sign on him says he proved it through scientific study. I can read study!',
        'My teacher never says his name. She says the first one out, so I guess that\'s his name.',
      ],
    },
    {
      id: 'chant',
      keywords: ['chant', 'forty', 'song', 'sing', 'rule'],
      lines: [
        'Forty days lost. One rule found. Sharp eyes keep us safe. Want to say it with me?',
        'Forty days is how long the first one out was in there. Then he found the rule!',
        'There\'s a hallway song too, but that\'s for babies. The chant is for big kids.',
        'The one rule is easy. If you see something wrong, turn back!',
      ],
    },
    {
      id: 'score',
      keywords: ['score', 'percentile', 'best', 'rank', 'sticker', 'good at'],
      lines: [
        'I got a gold sticker at Exit 8 on my very first walk!',
        'Percentile means how many kids you beat. I beat lots of kids.',
        'Best in my row! Not best in the class. Best in my row.',
        'If you catch nothing at all, you fail, even if nothing was there. So always catch something!',
      ],
    },
    {
      id: 'school',
      keywords: ['school', 'teacher', 'class', 'grade', 'lesson'],
      lines: [
        'My teacher says it every morning. Every walk begins clean.',
        'In class we practise with two pictures and you find the hair. I\'m fast.',
        'We get new seats all the time. My teacher says it\'s for fairness.',
        'I get a hallway mark on my report card. It\'s my favourite mark!',
      ],
    },
    {
      id: 'tiles',
      keywords: ['tile', 'floor', 'pink', 'red', 'colour', 'color', 'crosswalk'],
      lines: [
        'I can hop on only the ones in the middle. Watch!',
        'Floors never count, because they\'re the same every loop. My teacher says that.',
        'Crosswalks are for crossing. You hold a grown-up\'s hand and look straight ahead, like in the walk!',
        'On my first walk the floor was... I forget. You\'re supposed to forget! Every walk begins clean.',
      ],
    },
    {
      id: 'pair',
      keywords: ['theo', 'daniel', 'brother', 'sister', 'pair', 'holding hand'],
      lines: [
        'Are you a remedial pair? That means somebody needs help with looking.',
        'In a pair you hold on tight and don\'t let go. My teacher showed us with a jump rope.',
        'The big kids walk in pairs sometimes. One of them is good at looking and one of them isn\'t yet.',
      ],
    },
    {
      id: 'walk',
      keywords: ['walk', 'hallway', 'loop', 'exit', 'ding', 'wristband', 'band', 'corridor', 'door'],
      lines: [
        'The hallway is my favourite! It\'s like spot the difference, but you\'re inside it.',
        'The band dings when you get it right. Ding! I love the ding.',
        'Eight right and you\'re out. One wrong and you\'re back to EXIT 1, but that\'s okay, you just go again.', // NEW: it used to be zero
        'Your footsteps come back half a second late. It\'s like the hallway is copying you!',
        'All the doors are grey and the lights go bzzzz. Same every loop, unless something\'s different.',
      ],
    },
    {
      id: 'help',
      keywords: ['help', 'advice', 'how do i', 'teach me', 'trick', 'tips'],
      lines: [
        'Memorize loop zero! Something different, turn back. Same, keep walking.',
        'Look between your knees and your eyes. That\'s where the hairs always are.',
        'Don\'t look at the ceiling. Nothing\'s ever on the ceiling, my teacher says.',
        'Don\'t stand still or your band blinks red. Hesitation noted!',
      ],
    },
    {
      id: 'who',
      keywords: ['who are you', 'your name', 'how old', 'who r u', 'about you', 'yourself'],
      lines: [
        'I\'m in second grade! I\'m seven and three quarters.',
        'I\'m the loudest in the chant. My teacher said so.',
        'We say the chant here every morning before our walk. Then we go in and get dings!',
      ],
    },
  ],
  generic: [
    'Do you want to hear the chant? I know it by heart.',
    'Ask me about the bronze man! I know all about him.',
    'Did you know the band dings when you get one right? Ding!',
    'Want my tips for the hallway? I\'m really good.',
    'I can tell you about the new building. It\'s for getting better.',
    'Ask me about my gold sticker!',
  ],
  goodbye: [
    'Bye! Sharp eyes!',
    'Every walk begins clean! Bye bye!',
    'If you see something wrong, turn back! Bye!',
  ],
};
