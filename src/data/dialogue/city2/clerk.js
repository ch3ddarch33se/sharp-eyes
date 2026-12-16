// The night clerk at the Department of Works (and on 8181). Polite, tired, and believes in the
// charts: it can all be controlled, as long as the line stays flat. Wants: a quiet night and a flat
// line. Habit: quotes figures, "per the chart". Afraid of: a red line going up, more than of anything
// else. Will only say, when asked about the line or what would happen: there is a yellow sheet for
// that, and it says withdraw. (Points to clue 'one.sheet' on the office wall.) The clerk never calls
// the tiles red: to the department it is surface colour.
// All NEW.

export default {
  id: 'clerk',
  name: 'Night clerk',
  role: 'adult',
  hint: 'Ask about the charts, the line, the night desk…', // NEW
  points: 'one.sheet',
  greeting: [
    // NEW
    'Department of Works, night desk. Good evening. Or morning. It\'s hard to tell from here.',
    'Hello. We\'re closed to the public. You\'re the public. Hello anyway.',
    'Good evening. Please keep your voice down, the charts are sleeping. That\'s a joke. Mostly.',
    'Yes? I have about four minutes before the next figures come in.',
    'You\'re up late. So am I. Professionally.',
    'Good morning. The night shift ends at six. Until then I am, technically, the department.',
  ],
  metAgain: ['You again. I\'ve noted the visit. Out of habit, not suspicion.', 'Back already? The figures haven\'t changed. They never change. That\'s the good news.'], // NEW
  first: [
    {
      id: 'line',
      keywords: ['line', 'chart', 'error rate', 'graph', 'go up', 'rise', 'rises', 'red line', 'what if', 'withdraw', 'yellow'],
      lines: [
        // NEW
        'The line has to stay flat. Flat is good. Flat means everybody is fine with things.',
        'If the line ever went up by five, there\'s a sheet for that. Yellow. Pinned by the door. It says withdraw. Nobody\'s ever had to read it.',
        'A flat line I can live with. A line going up frightens me more than anything outside. Don\'t tell anyone that.',
      ],
    },
    {
      id: 'desk',
      keywords: ['department', 'your office', 'desk', 'figures', 'file', 'drawer', 'clerk', 'trial', 'model'],
      lines: [
        // NEW
        'I take the figures in at night and file them by morning. Thousands of walks. All averaged. Very soothing.',
        'Everything has a number here. Every street, every surface, every change. It\'s all under control. I\'ve seen the charts.',
        'Please don\'t touch the drawers. They\'re in order. Order is the whole point.',
      ],
    },
  ],
  topics: {
    okafor: [
      // NEW
      'I don\'t handle people. I handle averages. Nobody is an average. Well. Everybody is, together.',
      'I couldn\'t say. That\'s not a refusal, it\'s a department boundary.',
      'If he\'s on a chart, he\'s a dot. I\'m sorry. That\'s how I see things at three in the morning.',
    ],
    curtains: [
      // NEW
      'Window coverings were a trial. Very flat line. Approved. I remember because it was a quiet month.',
      'Curtains? Not my desk. I only see the figures afterwards.',
      'I took mine down before the letter came. Seemed easier for everyone.',
    ],
    statue: [
      // NEW
      'The bronze man proved there\'s a rule. We just measure how well people keep to it.',
      'There\'s a print of him in the corridor. He looks tired. So do we all at this hour.',
      'Hero, yes. Not a statistician, though. I like to think we\'d have got on.',
    ],
    greycoats: [
      // NEW
      'They collect the summary at six. They say thank you. They always say thank you.',
      'Not my department. I\'m Works. They\'re... continuity.',
      'They never look at the charts. They just ask if the line\'s flat. I always say yes. It always is.',
    ],
    wall: [
      // NEW
      'The wall is on a different chart. It\'s going up very steadily. That\'s the kind of going up I like.',
      'Perimeter isn\'t my desk. I see it as a percentage. Ninety-one per cent complete.',
      'Walls are reassuring. They make the edges of a chart clear.',
    ],
    leaving: [
      // NEW
      'Leaving isn\'t a figure we collect. I suppose that tells you something. I don\'t know what.',
      'Departures? I only do arrivals at the exit. Everyone arrives at the exit eventually.',
      'I don\'t think about outside. I think about the line.',
    ],
    walk: [
      // NEW
      'Every walk in the city comes across my desk by morning. Not yours personally. Yours as a fraction.',
      'Wrong turns, right turns, all averaged. A wrong turn is just a wrong turn. Unless lots of people make one at once.',
      'I do my own walk at six, after the shift. I always wonder which dot I am.',
    ],
    tiles: [
      // NEW
      'Surfaces are scheduled. I file the schedule. I don\'t go out and look.',
      'The department calls it surface colour. It\'s a number, not a colour, as far as my desk goes.',
      'Did something change? Per the chart, nothing anyone minded. That\'s what the chart is for.',
    ],
    percentile: [
      // NEW
      'Percentiles are beautiful, really. Somebody\'s always at the bottom, so the chart always works.',
      'Mine\'s average. I\'m very proud of it. Average is the backbone of the department.',
      'I don\'t know where the cutoff is. Nobody at this desk does. I think that\'s deliberate. I think that\'s wise.',
    ],
    money: [
      // NEW
      'I can\'t give you credits. Every credit is on a chart somewhere and I\'d have to explain the bump.',
      'Night desk pays fifty. I spend most of it on tea.',
      'Money\'s a different department. They have much louder charts.',
    ],
    food: [
      // NEW
      'Tea. Lots of tea. And a carton at two. The carton is a flat line, nutritionally.',
      'The cafe at the market is shut when I eat. I eat at three. Nobody is open at three.',
      'Biscuits in the drawer. Not that drawer. That drawer\'s trials.',
    ],
    family: [
      // NEW
      'A sister. She\'s on a different shift. We wave at the door at six.',
      'My mother kept every receipt she ever had. I suppose I got it from her.',
      'No children. Children are very hard to average.',
    ],
    friend: [
      // NEW
      'Friends? The day clerk leaves me notes. "All flat." I keep them.',
      'It\'s a lonely desk. That\'s fine. Loneliness doesn\'t show up on the chart.',
      'You could be a friend. Friends don\'t ask about the drawers.',
    ],
    love: [
      // NEW
      'Love? I\'m afraid I can\'t chart that. That\'s very kind, though.',
      'I\'m not a romantic. I\'m a clerk. We cross-reference.',
      'Please don\'t. My heart rate is on a monitor somewhere and I\'d like it to stay flat.',
    ],
    school: [
      // NEW
      'School figures come in at nine. Very tidy, the little ones. Nearly no wrong turns at all.',
      'I liked maths at school. I liked that it was right. I still like that.',
      'Shouldn\'t you be asleep, before school? I won\'t write it down. I promise. I hardly ever write anything down that isn\'t a number.',
    ],
    job: [
      // NEW
      'Night clerk, Department of Works. I take the figures, check the line, file the summary.',
      'My job is to make sure nothing changes without the chart saying it\'s all right.',
      'I watch a line. Thirty years. It\'s more exciting than it sounds. No. It isn\'t.',
    ],
    weather: [
      // NEW
      'Weather? I haven\'t seen it. I come in at dark and leave at dawn.',
      'Rain lowers wrong turns, slightly. People look down more. Did you know that? Nobody knows that.',
      'Is it cold? The radiator here is on a timer. I\'m always cold at four.',
    ],
    jokes: [
      // NEW
      'Why did the chart go to the doctor? It wasn\'t feeling flat. That\'s the department joke. We only have the one.',
      'A clerk walks into a trial. The error rate stays the same. That\'s the punchline. It\'s a very calm joke.',
      'I don\'t tell jokes on shift. Laughing affects my handwriting.',
    ],
    age: [
      // NEW
      'Fifty-three. Thirty years on nights. My body thinks it\'s noon at midnight.',
      'Old enough to have seen a line move once. A little. Before my time, really.',
      'Fifty-three. Within the expected range.',
    ],
    bored: [
      // NEW
      'Bored? Try watching a line that never moves for thirty years. I wouldn\'t change it.',
      'Boredom is what success looks like from the night desk.',
      'Sit down if you like. Count something. It helps.',
    ],
    help: [
      // NEW
      'Help? I can tell you the figures are fine. That usually helps.',
      'If you\'re worried, do your walk. Keep the line flat. That\'s how everybody helps.',
      'I can\'t do much from this desk. I can lend you a pencil. Please bring it back. It\'s on an inventory.',
    ],
    name: [
      // NEW
      'Night desk. That\'s what it says on the phone list.',
      'Names go on the visitor sheet. I\'d rather not start a visitor sheet tonight.',
      'Clerk will do. There are a lot of us. Interchangeable, by design.',
    ],
    who: [
      // NEW
      'The night clerk. I keep the charts while the city sleeps.',
      'Just someone who files things. Very, very carefully.',
      'Department of Works, nights. I\'m the reason nothing surprising happens. Well. Part of it.',
    ],
    how: [
      // NEW
      'Flat, thank you. Which is how I like it.',
      'Tired. Within tolerance.',
      'Fine. Nothing went up tonight. That\'s a good night.',
    ],
    hello: [
      // NEW
      'Hello. Quietly, please.',
      'Oh, hello. I didn\'t hear the door. The door\'s very quiet. We had it oiled.',
      'Hello. You\'re not on the schedule. That\'s fine. Most things aren\'t on the schedule.',
    ],
    bye: [
      // NEW
      'Goodbye. Please close the door gently.',
      'Bye. Keep the line flat.',
      'Off you go. Get some sleep. I\'ll keep an eye on things.',
    ],
  },
  generic: [
    // NEW
    'Sorry, a figure just came in. Flat. Good.',
    'I wouldn\'t know. I know averages.',
    'Hm. That\'s a question for days. I\'m nights.',
    'Please don\'t lean on the cabinet. It\'s in order.',
    'Everything\'s under control. I\'ve seen the charts. Have you seen the charts? No. Better not.',
    'Funny. I can predict the city to two decimal places and I can\'t predict you.',
    'The phone rings at night sometimes. It\'s never for me. It\'s never for anyone.',
    'Say again? I was reading a column.',
    'Thirty years and the line has never once surprised me. I\'d like to keep it that way.',
    'I like it when nothing happens. Nothing happening is my whole job.',
    'You have a very non-average way of asking questions.',
    'Shh. Sorry. Habit. The charts don\'t mind noise really.',
  ],
  goodbye: [
    // NEW
    'Goodnight. Mind the steps.',
    'Bye now. Don\'t make any wrong turns. Not too many.',
    'Off you go. Home before curfew.',
    'Take care. Stay average.',
    'Goodbye. I\'ll file this visit under nothing.',
  ],
  places: {
    phone: {
      greeting: [
        // NEW
        'Department of Works, night desk. How may I help? Within reason.',
        'Eight-one-eight-one, night desk. If this is about a surface, please hold. Forever.',
      ],
      generic: [
        // NEW
        'I\'m still here. The line is quiet. Both lines are.',
        'Nobody rings this number. I answer it anyway. Per procedure.',
      ],
      goodbye: [
        // NEW
        'Thank you for calling the night desk.',
        'Goodnight. I\'ll log the call. As a flat one.',
      ],
    },
  },
  prompt: {
    listener: 'Somebody has come to the night desk of the Department of Works, or rung it on 8181. You do not know them.', // NEW
    voice:
      'You are the night clerk at the Department of Works, fifty-three, polite, tired and precise. You take in the figures from every walk at night and check one line on a chart: the error rate. You truly believe the city can be kept under control as long as that line stays flat. You quote figures and say "per the chart". You are frightened of the line going up, more than of anything else. You call the tiles "surface colour" and never call them red. You never explain what the trials are for. You might say: "Flat is good. Flat means everybody is fine with things." "Everything is under control. I\'ve seen the charts."', // NEW
    knows: [
      'Night desk pays fifty credits. You drink a lot of tea. The figures go to the two in grey coats at six.', // NEW
      'Pinned by the door is a yellow sheet: if the error rate ever rises by five percent, the change is withdrawn. It has never happened. You say this only if they ask about the line, the chart, or what would happen if it went up, and you say it as a comfort.', // NEW
    ],
    places: {
      phone: 'You are answering the night desk telephone, 8181. Nobody ever rings it.', // NEW
    },
  },
};
