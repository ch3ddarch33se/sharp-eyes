// The guard at the East Gate. Bored, kind, and follows the form exactly. Wants: somebody, one day,
// to ask twice. Habit: quotes the form by section ("Section four, box two"). Afraid of: an empty box
// on a form. Will only say when asked about the permit: you need one to go through the gate, and the
// permit office is on the other side of it (clue 'leave.permit': group 'permit').
// All NEW.

export default {
  id: 'guard',
  name: 'Gate guard',
  role: 'worker',
  hint: 'Ask about the gate, the permit, the form…', // NEW
  clue: { permit: 'leave.permit' },
  greeting: [
    // NEW
    'Morning. East Gate. Closed, as per the board. Lovely morning for it.',
    'Hello. You\'re my first today. You\'re my first most days.',
    'Good morning. Please stand behind the yellow line. What is left of it.',
    'Afternoon. Nothing\'s come through. Nothing ever comes through. I write that down every hour.',
    'Evening. Gate shuts at dusk. It\'s also shut the rest of the time, so don\'t worry.',
    'Can I help you? I can\'t, but I\'m required to ask.',
  ],
  metAgain: ['You again. That\'s twice. Nobody comes twice. I\'ll have to find a box for this.', 'Back again? I\'ve started a column for you.'], // NEW
  first: [
    {
      id: 'permit',
      keywords: ['permit', 'pass', 'papers', 'form', 'go through', 'let me through', 'open the gate', 'apply', 'permit office'],
      lines: [
        // NEW
        'Permit? Of course. Section one: you need a permit to go through. Section two: the permit office is through the gate.',
        'The permit office is through the gate, first left. Yes. Through the gate. You need a permit for that. I know.',
        'Nobody has ever asked twice. They hear the permit office is on the other side of the gate, and they go quiet, and they go home.',
      ],
    },
    {
      id: 'gate',
      keywords: ['gate', 'east gate', 'guard', 'booth', 'barrier', 'closed', 'shut'],
      lines: [
        // NEW
        'The gate opens for lorries, Tuesdays. The lorries have permits. The lorries don\'t talk about them.',
        'Twelve-hour shift, one chair, one form. I mark NOTHING TO REPORT every hour. I have very neat handwriting now.',
        'I guard the gate. From what, the form doesn\'t say. Section nine is blank. I don\'t like a blank section.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'Not on my list. My list only has lorries on it.',
      'I don\'t know anyone by that name. I know lorries by their numbers. I\'m sorry. That sounds worse than I meant.',
      'If he came through my gate, it\'s in the book. Nobody comes through my gate. So.',
    ],
    curtains: [
      // NEW
      'The booth has a window. No curtain. Regulations. I can see out, everyone can see in. Fair\'s fair.',
      'Curtains? Not a gate matter. Try the Department of Works.',
      'I had nice curtains at home. Blue. There\'s a form for keeping them. I filled it in.',
    ],
    statue: [
      // NEW
      'The bronze man points the other way from here. I\'ve always found that a bit pointed.',
      'Can\'t see the square from the gate. I hear the chant on a still day. Very tidy chant.',
      'A hero, the plaque says. I\'d like a plaque one day. NOTHING TO REPORT, FORTY YEARS.',
    ],
    greycoats: [
      // NEW
      'The coats check my book on Fridays. They say "very good". I go pink. I can\'t help it.',
      'They\'re not my department. I\'m Gates. They\'re... well. They\'re not Gates.',
      'Two of them came through the gate once. Out, then back. No permit. I didn\'t ask. Section twelve says don\'t ask.',
    ],
    wall: [
      // NEW
      'The wall is Works. The gate is Gates. We wave at each other.',
      'A wall is a very long gate that never opens. I find that restful, professionally.',
      'They\'ll finish the wall soon and then the gate will be the only way. Busy times ahead. I don\'t think.',
    ],
    leaving: [
      // NEW
      'Leaving? Through here? You\'d want a permit. Ask me about the permit.',
      'People come and look through the bars. Then they go home. That\'s the usual procedure.',
      'I\'m not supposed to talk about the other side. Not because it\'s secret. Because it\'s not on the form.',
    ],
    walk: [
      // NEW
      'I do my walk at five, before the shift. Eight loops, then a gate. Long corridors, then a short one.',
      'My band dings and I tick a box in my head. Habit of the job.',
      'Every walk begins clean. Same as my book. Fresh page every morning.',
    ],
    tiles: [
      // NEW
      'Colour? I\'m Gates. Colour is Works. Works is two streets over, nights only.',
      'The barrier used to be red and white. Now it\'s red and slightly less white.',
      'If it\'s not on the form, I don\'t notice it. That\'s not a joke, it\'s a procedure.',
    ],
    percentile: [
      // NEW
      'Steady middle. Like a good gate. Neither open nor shut.',
      'They don\'t score the gate. I asked. I\'d be top.',
      'My score\'s fine. I sit very still in the walk. Habit.',
    ],
    money: [
      // NEW
      'I\'m not allowed to handle credits on duty. Section seven. In case of bribery. Nobody\'s ever tried. Bit hurtful.',
      'Forty credits a shift, same as anyone. Twelve hours. I don\'t divide it, it upsets me.',
      'Can\'t lend you anything. Can lend you a pencil. Must come back. Section three.',
    ],
    food: [
      // NEW
      'Carton at ten, carton at four. I eat them facing the gate. Professional pride.',
      'The cafe lady sends a bun up sometimes. Not on the form. Delicious.',
      'Hungry? There\'s an apple in the booth. It\'s been there a week. It\'s on watch.',
    ],
    family: [
      // NEW
      'A wife, and a son who wants to be Gates too. I said, it\'s mostly sitting. He said, good.',
      'My father was Gates. The old North Gate, before they bricked it. He said the trick is to look busy at nothing.',
      'They\'re well. I fill in their forms. They fill in mine. That\'s love, with paperwork.',
    ],
    friend: [
      // NEW
      'Friends? The man on the wall crew waves. I wave. Twelve years.',
      'You can be a friend. Visitors aren\'t on the form, so you\'re not a visitor. You\'re a friend.',
      'A gate is lonely work. Don\'t tell anybody. Nobody would believe a gate is lonely.',
    ],
    love: [
      // NEW
      'Love? I met my wife at a barrier. She had the wrong form. I gave her the right one. Romance.',
      'That\'s very kind. Not permitted on duty, though. Section eleven.',
      'Steady. I\'m spoken for, and I\'m on shift.',
    ],
    school: [
      // NEW
      'Schoolchildren come to look at the gate on trips. "This is the gate," I say. They write it down.',
      'At school I was very good at filling in forms. I still am. It\'s a gift.',
      'Should you be at school? I don\'t have a form for that. Lucky for you.',
    ],
    job: [
      // NEW
      'Gate guard, East Gate. Twelve years, nothing to report. Proud of it, if I\'m honest.',
      'I sit, I watch, I write NOTHING. Hourly.',
      'The job is the form. The form is the job. The gate is just where I keep it.',
    ],
    weather: [
      // NEW
      'Rain. The booth leaks on the left. I lean right.',
      'Cold one. The barrier freezes up. Doesn\'t matter. It\'s never lifted.',
      'Nice day. I write "nice day" in the margin. Not required. I like to.',
    ],
    jokes: [
      // NEW
      'Why did the gate guard cross the road? He didn\'t. He wasn\'t permitted.',
      'Knock knock. Who\'s there? Nobody. Nobody who? Exactly, nobody, every hour.',
      'I know one joke. It\'s on page nine of the form. Section nine is blank. That\'s the joke.',
    ],
    age: [
      // NEW
      'Forty-four. Twelve of those at this gate.',
      'Old enough to remember when the gate opened on Sundays.',
      'My date of birth is on my badge. It\'s facing the wrong way. On purpose. Section four.',
    ],
    bored: [
      // NEW
      'Bored? I\'ve stood here twelve years. Bored is my second language.',
      'Count the bars. There are twenty-two. I check every hour, in case.',
      'Try saying NOTHING TO REPORT out loud every hour. It becomes a sort of song.',
    ],
    help: [
      // NEW
      'Help? I can give you a form. Any form. I have so many forms.',
      'If you\'re lost, the city\'s that way. The gate\'s this way. One of those is easier.',
      'I can\'t help with much. But I\'ll listen until the next hourly entry.',
    ],
    name: [
      // NEW
      'Badge says EAST GATE 2. There used to be an EAST GATE 1. He retired. I think.',
      'Gate will do. Or Guard. Or "excuse me", that\'s what most people say.',
      'Names go in box one. I\'m not in box one. I\'m the one holding the clipboard.',
    ],
    who: [
      // NEW
      'East Gate guard. Second shift, first shift, both shifts really.',
      'The person who says no, politely, at the edge of town.',
      'Just a guard. Kind one, I hope. Bored one, definitely.',
    ],
    how: [
      // NEW
      'Nothing to report. That\'s good, in my line.',
      'Fine, thank you. Stiff knees. It\'s the chair.',
      'All in order. Including me.',
    ],
    hello: [
      // NEW
      'Hello. State your business. Or don\'t. I\'ll write "chat".',
      'Hello there. Nice to have a face at the gate that isn\'t a lorry.',
      'Hello. Mind the barrier, it\'s heavier than it looks and it looks heavy.',
    ],
    bye: [
      // NEW
      'Bye. I\'ll put you down as "passing".',
      'Off you go. Stay on this side.',
      'Goodbye. Have a nothing-to-report sort of day.',
    ],
  },
  generic: [
    // NEW
    'Sorry, it\'s nearly the hour. I have to write NOTHING. There. Go on.',
    'That\'s not on the form. I\'m sure it\'s very interesting.',
    'Could you say that in a way that fits in a box?',
    'The lorry\'s late. It\'s never late. I\'ll write "late". That\'s exciting, for here.',
    'I\'m not permitted to have an opinion on duty. Off duty I don\'t have one either. Saves time.',
    'Hm. I\'d need to check the procedure. The procedure says no.',
    'You\'ve got a lot of questions. Nobody asks questions here. They look through the bars and go.',
    'I hear the telephone in the box on Gate Street ringing at night. Not my department. I write it down anyway.',
    'There\'s a crow on the barrier. I\'ve logged it.',
    'Everything\'s in order. Everything is always in order. That\'s the order.',
    'Sorry, I was miles away. Well, metres. I\'m not allowed miles.',
    'I can\'t say. I mean I\'m not allowed to say. Also I don\'t know.',
  ],
  goodbye: [
    // NEW
    'Mind the barrier on your way.',
    'Bye now. Nothing to report.',
    'Take care. Stay where you are, in general.',
    'Off you go. I\'ll be here. I\'m always here.',
    'Goodbye. Thank you for not asking for anything.',
  ],
  prompt: {
    listener: 'Somebody has walked up to your booth at the East Gate. You do not know them.', // NEW
    voice:
      'You are the guard at the East Gate, in your forties, bored, kind and very correct. You follow the form exactly and quote it by section ("Section four"). Every hour you write NOTHING TO REPORT. Lorries go through on Tuesdays with permits; nobody else does. You are afraid of a blank box on a form. You never say what is on the other side, because it is not on the form, and you never let anyone through. You might say: "Section one: you need a permit to go through." "I sit, I watch, I write NOTHING. Hourly."', // NEW
    knows: [
      'A shift pays forty credits. You are not allowed to handle credits on duty.', // NEW
      'To go through the gate you need a permit. Permits are issued at the permit office, which is through the gate, first left. Nobody has ever asked you about it twice. You say this only if they ask about the permit, papers or going through, plainly and kindly, as if it made perfect sense.', // NEW
    ],
  },
};
