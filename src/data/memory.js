// What people say about the player once they remember them, or have heard about them: when they
// greet you, when you ask them for money, when two of them talk about you as you pass, and the
// small talk of two people who know each other. All of it is NEW, written for the game: to review.
//
// Voices: kid (children), teen (students), grown (adults, parents, workers, teachers, keepers),
// old (elders), official (the grey coats, the guard). A missing voice falls back: teen and old
// to grown. Placeholders: %when% (earlier, yesterday, the other day), %who% (who told them, with
// the verb: "My neighbour says"), %n% (credits).

export const VOICE_OF = {
  child: 'kid', student: 'teen', elder: 'old', official: 'official',
  adult: 'grown', parent: 'grown', worker: 'grown', teacher: 'grown', observer: 'grown',
};
export const voiceOf = (role) => VOICE_OF[role] || 'grown';

export const WHEN = ['earlier', 'yesterday', 'the other day']; // NEW (days 0, 1, more)

// Who told them, with the verb. By `by` (src/game/memory.js about()), then voice.
export const WHO = {
  partner: { grown: ['My other half says', 'The one I live with says'], old: ['My other half says', 'Mine at home says'] }, // NEW
  family: { kid: ['At home they said', 'At home they say'], teen: ['At home they keep saying', 'At home I got told'], grown: ['My kid says', 'One of mine came home saying'], old: ['They told me at home'] }, // NEW
  neighbour: { kid: ['The lady next door says', 'Next door says'], grown: ['Next door says', 'My neighbour mentioned'], old: ['Next door tells me', 'The neighbour says'] }, // NEW
  colleague: { grown: ['Somebody on my shift says', 'They were saying at work'], old: ['They said at work'] }, // NEW
  classmate: { kid: ['Somebody in my class says', 'Everyone in my class says'], teen: ['Half my year is saying', 'Somebody in my year says'] }, // NEW
  friend: { kid: ['My friend says', 'My best friend says'], teen: ['A friend of mine says'], grown: ['A friend of mine says', 'Somebody I know says'], old: ['An old friend tells me'] }, // NEW
};

// First hand: they were there. By fact, then voice.
export const GREET_SELF = {
  talked: {
    kid: ['It\'s you again!', 'You talked to me %when%. I remember everything.'], // NEW
    teen: ['Oh. You again.', 'Back for more conversation? Bold.'], // NEW
    grown: ['Oh, hello again.', 'You. We spoke %when%, didn\'t we.'], // NEW
    old: ['I know your face. We talked %when%.', 'Back again. I\'m still here, as you see.'], // NEW
    official: ['We have spoken before.', 'Good to see you again. We like familiar faces.'], // NEW
  },
  kind: {
    kid: ['You\'re the nice one!', 'You were nice to me %when%. I told my teacher.'], // NEW
    grown: ['Ah, the polite one. Hello.', 'You were kind to me %when%. People aren\'t, much.'], // NEW
    old: ['You were kind to me %when%. I\'ve been thinking about it since.', 'The nice young person. Hello again.'], // NEW
    teen: ['You were weirdly nice %when%. Hi.'], // NEW
    official: ['You were very courteous %when%. It was noticed.'], // NEW
  },
  rude: {
    kid: ['You were mean to me.', 'I\'m not talking to you. You were rude.'], // NEW
    teen: ['Oh good, it\'s you.', 'You\'re the one who was rude %when%. Bye.'], // NEW
    grown: ['You were rude to me %when%. I haven\'t forgotten.', 'Oh. You. Go on, then. What.'], // NEW
    old: ['You were short with me %when%. I\'m old, not deaf.', 'I remember you. I wish I didn\'t.'], // NEW
    official: ['You were short with me %when%. I wrote down why.'], // NEW
  },
  begged: {
    kid: ['I still haven\'t got any money.', 'You asked me for money %when%. I\'m eight.'], // NEW
    teen: ['Still broke? Same.', 'If this is about money again, no.'], // NEW
    grown: ['If it\'s money again, the answer hasn\'t changed.', 'You asked me for credits %when%. Did you eat?'], // NEW
    old: ['You asked me for money %when%. I hope you found some.', 'Still hungry?'], // NEW
    official: ['You were asking people for credits %when%.'], // NEW
  },
  gave: {
    kid: ['Did you buy something with my money?'], // NEW
    grown: ['Spent it already?', 'I gave you something %when%. I hope it went on food.'], // NEW
    old: ['Did you eat, with what I gave you?', 'You look a little better fed. Good.'], // NEW
    teen: ['Don\'t even. I gave you some already.'], // NEW
  },
  helped: {
    kid: ['You helped me! You\'re my helper now.'], // NEW
    grown: ['You helped me %when%. I owe you one, I suppose.', 'My helper. Hello.'], // NEW
    old: ['You gave me a hand %when%. I don\'t forget a thing like that.'], // NEW
  },
  bought: {
    grown: ['You bought something off me %when%. Was it all right?', 'A customer. Hello again.'], // NEW
    old: ['You came in %when%. You counted your change twice. I liked that.'], // NEW
  },
  worked: {
    grown: ['You did a shift %when%. Not bad. Not good either.', 'Back for more work?'], // NEW
  },
  stole: {
    kid: ['You took something. I saw.', 'I saw you. I won\'t tell. Maybe.'], // NEW
    grown: ['I saw what you did %when%.', 'Hands where I can see them, please.'], // NEW
    old: ['I saw you take it %when%. I saw worse, in my day. Not much worse.'], // NEW
    official: ['You took something that was not yours %when%.'], // NEW
  },
  bikehit: {
    kid: ['You hit me with your bike!', 'My knee still hurts. From YOUR bike.'], // NEW
    grown: ['You nearly took my leg off %when%, on that bike.', 'Bell. Bikes have a bell. Use it.'], // NEW
    old: ['You ran into me %when%. I\'ve been run into by better.'], // NEW
    official: ['There was a bicycle incident %when%. You were the bicycle.'], // NEW
  },
  tiles: {
    kid: ['You asked me about the tiles. I looked. They\'re normal.', 'Are you still looking at the floor?'], // NEW
    teen: ['You\'re the tile person. Hi, tile person.'], // NEW
    grown: ['You asked me about the tiles %when%. I\'ve been looking down all day, thanks to you.', 'You\'re the one with the floor questions.'], // NEW
    old: ['You asked about the tiles %when%. I didn\'t sleep much.'], // NEW
    official: ['You asked about the paving %when%. Surface colour is a city matter.'], // NEW
  },
  okafor: {
    kid: ['You asked about Mr. Okafor. We\'re told not to say his name.', 'You asked me about the man with the curtains.'], // NEW
    grown: ['You asked me about number twelve %when%. Please don\'t, in the street.', 'You\'re the one who asked about him.'], // NEW
    old: ['You asked me about him %when%. I liked that somebody did.'], // NEW
    official: ['You asked after a resident %when%. He is being looked after.'], // NEW
  },
  lookedup: {
    kid: ['You were looking at the sky. There\'s nothing up there. I checked.'], // NEW
    grown: ['You were staring up at the lampposts %when%. They noticed. I noticed.'], // NEW
    old: ['You were looking up %when%. Not many do.'], // NEW
  },
  wall: {
    kid: ['You asked about the wall! There\'s more city behind it. Probably.'], // NEW
    grown: ['You asked me about the wall %when%. I still don\'t know. Still not asking.'], // NEW
    old: ['You asked about the wall %when%. I used to walk out that way. Fields, once.'], // NEW
    official: ['You were curious about the wall %when%. It is a very good wall.'], // NEW
  },
  leaving: {
    kid: ['You said you wanted to go away. Don\'t. Who would I talk to?'], // NEW
    grown: ['You were talking about leaving %when%. Keep your voice down about that.'], // NEW
    old: ['You asked about leaving %when%. I asked that once. Then I stopped.'], // NEW
    official: ['You asked about leaving %when%. Nobody needs to leave. Everything is here.'], // NEW
  },
  greycoats: {
    kid: ['You asked about the grey coats. They gave me a sticker once.'], // NEW
    grown: ['You asked about the men in grey %when%. Don\'t, near the kiosk.'], // NEW
    old: ['You asked about the grey coats %when%. They used to wear brown.'], // NEW
  },
  sign: {
    grown: ['You were reading that sign for a long time %when%.'], // NEW
    old: ['You stopped to read the old sign %when%. I watched you read it twice.'], // NEW
  },
  plan: {
    grown: ['About tomorrow. I haven\'t changed my mind. Don\'t make me say it here.', 'Tomorrow. Yes. Now talk about the weather.'], // NEW
    old: ['Tomorrow, then. I\'ve put my good shoes out.'], // NEW
    teen: ['Tomorrow. I\'m in. Stop looking at me like that.'], // NEW
  },
  odd: {
    kid: ['You\'re the one who said the weird thing.'], // NEW
    teen: ['You said the strangest thing to me %when%. I told everyone.'], // NEW
    grown: ['You\'re the one who asked me that very strange thing %when%.'], // NEW
    old: ['You said something odd %when%. I\'ve heard odder. Not lately.'], // NEW
    official: ['You said something unusual %when%. We enjoy unusual.'], // NEW
  },
  reportedby: {
    kid: ['You told on somebody. Everyone knows.'], // NEW
    teen: ['You reported someone. Cool. Great. Don\'t talk to me.'], // NEW
    grown: ['I know what you told the kiosk.', 'They took somebody I knew. I hear you helped.'], // NEW
    old: ['I knew them forty years. You knew them a week.'], // NEW
    official: ['Thank you for your report. It was very helpful.'], // NEW
  },
};

// Heard from somebody else. %who% is the teller, with the verb.
export const GREET_HEARD = {
  talked: { kid: ['%who% you talk to everyone.'], grown: ['%who% you stop people in the street to chat.'], old: ['%who% you like a chat. So do I.'] }, // NEW
  kind: { kid: ['%who% you\'re nice. Are you?'], grown: ['%who% you\'re polite. We\'ll see.'], old: ['%who% you\'ve got manners. Rare.'] }, // NEW
  rude: { kid: ['%who% you\'re mean.'], teen: ['%who% you were rude to someone. Iconic.'], grown: ['%who% you were rude to them. Don\'t try it here.'], old: ['%who% you\'ve got a mouth on you.'] }, // NEW
  begged: {
    kid: ['%who% you ask people for money. I haven\'t got any.'], // NEW
    teen: ['%who% you\'re going round asking for credits. Not from me.'], // NEW
    grown: ['%who% you\'ve been asking for money. Before you start: no.', '%who% you asked them for credits.'], // NEW
    old: ['%who% you\'re short of money. Are you eating?'], // NEW
    official: ['We hear you\'ve been asking citizens for credits.'], // NEW
  },
  gave: { grown: ['%who% they gave you money. Don\'t expect it twice in one street.'], old: ['%who% somebody gave you a few credits. Good. That\'s how it used to be.'], kid: ['%who% somebody gave you money! Lucky.'] }, // NEW
  helped: { grown: ['%who% you helped them out. Thank you, I suppose.'], old: ['%who% you lent a hand. Good.'], kid: ['%who% you\'re helpful.'] }, // NEW
  bought: { grown: ['%who% you\'ve been spending.'] }, // NEW
  worked: { grown: ['%who% you worked a shift. Hard worker, or hard up?'] }, // NEW
  stole: { kid: ['%who% you steal things.'], grown: ['%who% things go missing when you\'re about.'], old: ['%who% you take things. I\'ve nothing worth taking.'], official: ['There has been a report of something taken. You were near it.'] }, // NEW
  bikehit: { kid: ['%who% you crash your bike into people!'], grown: ['%who% you ride into people. Stay on the road.'], old: ['%who% you knocked someone over on a bike.'] }, // NEW
  tiles: {
    kid: ['%who% you think the floor is changing. It\'s not. Is it?'], // NEW
    teen: ['%who% you\'ve got a thing about tiles.'], // NEW
    grown: ['%who% you\'ve been asking about the tiles. I wouldn\'t.', '%who% you were going on about the paving.'], // NEW
    old: ['%who% you asked about the tiles. Good eyes.'], // NEW
    official: ['We understand you have an interest in the paving.'], // NEW
  },
  okafor: { kid: ['%who% you asked about Mr. Okafor. We don\'t say his name.'], grown: ['%who% you were asking about number twelve. Don\'t ask me.'], old: ['%who% you asked after him. I hope somebody does.'], official: ['We hear you asked after a resident. How thoughtful.'] }, // NEW
  lookedup: { grown: ['%who% you walk about looking up. Mind the kerb.'], kid: ['%who% you look at the sky a lot.'] }, // NEW
  wall: { kid: ['%who% you want to know about the wall.'], grown: ['%who% you were asking about the wall. Funny question.'], old: ['%who% you asked about the wall. Fields, there were.'], official: ['We hear you have questions about the wall.'] }, // NEW
  leaving: { kid: ['%who% you want to go away.'], grown: ['%who% you talk about leaving. Not to me, please.'], old: ['%who% you asked about leaving. Hm.'], official: ['We hear you have been talking about leaving.'] }, // NEW
  greycoats: { grown: ['%who% you were asking about the grey coats. They\'re just doing their job.'], kid: ['%who% you asked about the grey coats.'] }, // NEW
  sign: { grown: ['%who% you read every sign in town.'] }, // NEW
  plan: { grown: ['%who% you\'ve been asking people about tomorrow.'], old: ['%who% you have an idea about tomorrow. Tell me properly.'], official: ['We hear there may be a plan for tomorrow morning.'] }, // NEW
  odd: { kid: ['%who% you say weird things.'], teen: ['%who% you said the weirdest thing to them.'], grown: ['%who% you asked them something very strange.'], old: ['%who% you say odd things. I like odd.'] }, // NEW
  reportedby: { kid: ['%who% you told on somebody.'], grown: ['%who% you went to the kiosk about someone. I\'ll mind what I say.'], old: ['%who% you reported somebody. I\'ll say nothing, then.'], official: ['Thank you for your recent report.'] }, // NEW
};

// Third hand and further: they know something was said, not what. By tone.
export const TONE = {
  stole: 'bad', reportedby: 'bad', bikehit: 'bad', rude: 'bad', begged: 'bad', okafor: 'odd', wall: 'odd', leaving: 'odd', greycoats: 'odd',
  sign: 'odd', odd: 'odd', tiles: 'odd', lookedup: 'odd', plan: 'odd', gave: 'good', helped: 'good', kind: 'good', bought: 'good', worked: 'good', talked: 'good',
};
export const GREET_VAGUE = {
  good: { kid: ['Somebody said something about you. Something good, I think.'], grown: ['I\'ve heard about you. Nothing bad, I think.', 'Oh, I think I\'ve heard of you.'], old: ['Somebody mentioned you. I forget what. It was nice.'] }, // NEW
  bad: { kid: ['I heard about you. I forget what. It was bad.'], grown: ['I\'ve heard things about you. I forget which things.', 'Aren\'t you the one people were talking about?'], old: ['People are talking about you. I don\'t listen. Much.'] }, // NEW
  odd: { kid: ['Are you the strange one? Someone said there\'s a strange one.'], grown: ['Somebody said something about you. Something odd. I didn\'t ask.'], old: ['You\'re the one they were whispering about. I can\'t hear whispers any more.'] }, // NEW
};

// Earlier conversations, as the talk box marks them.
export const EARLIER = { today: 'Earlier today', yesterday: 'Yesterday', before: 'Before' }; // NEW

// --- Asking for money: src/game/memory.js askForMoney's groups, by voice ---
export const MONEY = {
  give: {
    kid: ['I have %n%. You can have it. Don\'t tell.'], // NEW (never used: children have no money; kept for completeness)
    teen: ['Fine. %n%. You owe me.', 'Here. %n%. Don\'t make it weird.'], // NEW
    grown: ['Here. %n%. Don\'t tell anyone where you got it.', 'Go on, then. %n%. Get something hot.', 'I can do %n%. That\'s all. Really.'], // NEW
    old: ['Here, %n%. I remember being hungry.', 'Take %n%. Don\'t argue with an old person.', '%n%. Buy a bun. Not a newspaper.'], // NEW
  },
  food: {
    grown: ['No credits. But have this. It\'s a bun. Mostly.', 'I\'ve no money on me. I\'ve got a bun, though. Here.'], // NEW
    old: ['I never carry credits. Take my bun. I wasn\'t going to eat it.', 'Here. A bun. Yesterday\'s. Still a bun.'], // NEW
    teen: ['I\'ve got half a bun. Take it. I\'m not hungry. I\'m lying. Take it.'], // NEW
  },
  lecture: {
    teen: ['Get a shift at the works yard. That\'s what I\'m told every day.', 'Just ask at home? Oh. Right. Sorry.'], // NEW
    grown: ['There are shifts at the works yard. Ask there.', 'Everyone has enough who walks well. Walk better.', 'If I gave to everyone who asked, I\'d be asking.'], // NEW
    old: ['In my day we didn\'t ask. We starved quietly, like decent people.', 'Money doesn\'t stay. Food stays. Find work, and food.'], // NEW
  },
  wristband: {
    teen: ['Sorry, that\'s my wristband. I have to go. It\'s urgent. Bye.'], // NEW
    grown: ['Oh, that\'s my wristband. Sorry, I have to take this.', 'One moment, my wristband\'s going. It\'s going. It is.'], // NEW
    old: ['Was that my wristband? I think that was my wristband. I must go.'], // NEW
  },
  no: {
    teen: ['I\'ve got four credits and a bus to catch. No.', 'I\'m sixteen. I\'m the one who should be asking.'], // NEW
    grown: ['Sorry. Not today.', 'I haven\'t got it to give. Sorry.', 'Our contribution\'s due. I can\'t.'], // NEW
    old: ['I\'m on a pension. Of sorts. No.', 'I haven\'t a credit to spare, love. Sorry.'], // NEW
  },
  child: {
    kid: ['I\'m eight. I have a sticker. You can\'t have it.', 'I don\'t have money. I have a rock. It\'s a good rock.', 'Kids don\'t have money. Didn\'t you know that?'], // NEW
  },
  official: {
    official: ['Asking citizens for credits. I\'ll make a note of that.', 'There are proper channels for hardship. I\'ll put your name forward.'], // NEW
  },
  annoyed: {
    teen: ['You literally just asked me.', 'Again? No. Same answer as before.'], // NEW
    grown: ['You asked me already today.', 'Again? No. And stop following me.'], // NEW
    old: ['You asked me this morning. I\'m old, I remember mornings.'], // NEW
    kid: ['You asked me already! I STILL don\'t have money.'], // NEW
  },
  gaveAlready: {
    teen: ['I gave you some. That was the whole budget.'], // NEW
    grown: ['I gave you some already. Don\'t push it.'], // NEW
    old: ['I gave you what I had. That was what I had.'], // NEW
  },
  ready: {
    teen: ['I heard you were doing the rounds. I\'m out.'], // NEW
    grown: ['I heard you\'d be asking. I left my credits at home.', 'Word gets round. The answer\'s no.'], // NEW
    old: ['I heard you\'re asking everyone. I\'ve nothing for you, love. Not even advice.'], // NEW
  },
};

// --- "Will you turn back with me tomorrow?" (only once the player has worked it out) ---
export const PLAN = {
  agree: {
    teen: ['...On the same morning. Everyone at once. Fine. Yes.', 'If you\'re in, I\'m in. Don\'t tell me more.'], // NEW
    grown: ['Turn back. Tomorrow. All of us. ...Yes. I\'ll do it.', 'If enough of us do it, they can\'t. Yes. Tomorrow.'], // NEW
    old: ['I\'ve waited a long time for someone to ask me that. Yes.', 'Tomorrow, then. I\'ll turn back. My knees can manage one turn.'], // NEW
  },
  afraid: {
    kid: ['I don\'t want to get in trouble.'], // NEW
    teen: ['Are you trying to get me taken? No.', 'No. My percentile. My mum. No.'], // NEW
    grown: ['I have children. Please don\'t ask me that again.', 'No. I can\'t. Not with a camera on every post.'], // NEW
    old: ['I\'m too old to be brave, and too slow to run. No.'], // NEW
  },
  unsure: {
    teen: ['Turn back on a clean loop? Why would anyone do that.'], // NEW
    grown: ['I don\'t know you well enough for whatever this is.', 'Turn back when nothing\'s changed? That\'s just failing.'], // NEW
    old: ['Ask me again when I know you better.'], // NEW
    kid: ['Turn back? Only if something\'s different. That\'s the rule.'], // NEW
  },
  official: {
    official: ['Turn back on a clean loop? That would be a very poor score.', 'An interesting idea. Who else have you told it to?'], // NEW
  },
  lost: {
    kid: ['Turn back? Why? Is something different?'], // NEW
    teen: ['Turn back? With you? Is that a date? No.'], // NEW
    grown: ['Turn back? From what?', 'I turn back when something\'s changed, like everybody.'], // NEW
    old: ['Turn back where? I don\'t follow you.'], // NEW
  },
};

// --- Quick things to say: the buttons under the talk box ---
export const SUGGEST = {
  who: { label: 'Who are you?', text: 'Who are you?' }, // NEW
  how: { label: 'How are you?', text: 'How are you?' }, // NEW
  doing: { label: 'What are you doing?', text: 'What are you doing?' }, // NEW
  money: { label: 'Spare a credit?', text: 'Can you spare a credit?' }, // NEW
  tiles: { label: 'The tiles?', text: 'Have the tiles changed?' }, // NEW
  okafor: { label: 'Mr. Okafor?', text: 'Where is Mr. Okafor?' }, // NEW
  wall: { label: 'The wall?', text: 'What is behind the wall?' }, // NEW
  plan: { label: 'Turn back with me?', text: 'Will you turn back with me tomorrow?' }, // NEW
  school: { label: 'Like school?', text: 'Do you like school?' }, // NEW
  time: { label: 'The time?', text: 'What time is it?' }, // NEW
  due: { label: 'What is due?', text: 'What is due today?' }, // NEW
  concern: { label: 'A concern', text: 'I want to log a concern.' }, // NEW
  bye: { label: 'Goodbye', text: 'Bye.' }, // NEW
};

// --- Overheard: two people who know each other, talking about the player as they pass ---
// By fact, then by who is speaking (kid or grown; old and official speak as grown unless they have their own).
export const OVERHEARD = {
  talked: {
    grown: ['That one stops everybody. Wants to chat.', 'Spoke to me this morning. Just... spoke.', 'Friendly. Too friendly? Just friendly.', 'Asked me how I was. I didn\'t know what to say.'], // NEW
    kid: ['That\'s the one who talks to everyone.', 'They talked to me! For ages!', 'I talked to them first.', 'They asked me how school was. I said fine. It\'s not.'], // NEW
  },
  kind: {
    grown: ['Lovely manners, that one.', 'Said thank you. Twice. Strange.', 'Polite. You don\'t get polite much.', 'Nice. I keep waiting for the catch.'], // NEW
    kid: ['They\'re nice. They said my jumper was cool.', 'I like them. They\'re funny.', 'They were nice to me. I\'m keeping them.', 'They laughed at my joke. Nobody laughs at my joke.'], // NEW
  },
  rude: {
    grown: ['Told me to mind my own business. In the street!', 'Rude. Young people.', 'Snapped at me. I was only saying good morning.', 'I wouldn\'t bother with that one.'], // NEW
    kid: ['They were mean.', 'They called me boring. I\'m not boring.', 'I\'m telling.', 'Don\'t talk to them, they\'re rude.'], // NEW
    old: ['Shouted at me. I\'ve been shouted at by better.', 'A mouth on them. Like my brother had.', 'Rude. I liked it a little.', 'Nobody\'s been rude to me in years. Refreshing.'], // NEW
  },
  begged: {
    grown: ['Asked me for credits. Out loud.', 'Going door to door for money, I heard.', 'If they ask you, say no. I did.', 'Begging. On our street.'], // NEW
    kid: ['They asked ME for money.', 'They haven\'t got any money. Not even one.', 'I gave them my rock. They didn\'t want it.', 'Are they poor? Is that allowed?'], // NEW
    official: ['Soliciting credits near the square.', 'Asking for money. Twice that we know of.', 'Note the hardship.', 'Hardship makes people talkative.'], // NEW
  },
  gave: {
    grown: ['I gave them a few credits. Don\'t tell anyone.', 'Somebody gave them money. Now they\'ll be back.', 'I gave. I feel better. Is that terrible?', 'Two credits. It\'s nothing. It felt like something.'], // NEW
    kid: ['Somebody gave them money!', 'They got credits from a lady.', 'Why does nobody give ME money?', 'They got a bun. I want a bun.'], // NEW
  },
  helped: {
    grown: ['Carried my bag the whole way.', 'Helped without being asked. Odd.', 'Good kid. Helped me out.', 'I didn\'t even have to ask.'], // NEW
    kid: ['They helped me!', 'They\'re a helper.', 'They helped and didn\'t want anything.', 'I want them on my team.'], // NEW
  },
  bought: {
    grown: ['Bought something at the counter. Counted every credit.', 'Spends carefully. Good.', 'A customer. Paid. In full.', 'Bought a bun and looked at it for a long time.'], // NEW
    kid: ['They bought a bun.', 'They bought chalk! For what?', 'They have money now.', 'They bought something and shared it. Not with me.'], // NEW
  },
  worked: {
    grown: ['Did a shift at the yard. Kept up, mostly.', 'Works hard. Asks questions, though.', 'Turned up on time. That\'s half of it.', 'Too many questions for a shift.'], // NEW
    kid: ['They had a job!', 'They work now. Like a grown-up.', 'They were carrying things.', 'They had dirty hands from work.'], // NEW
  },
  stole: {
    grown: ['Saw them take it. Bold as anything.', 'Count your things.', 'Light fingers, that one.', 'Took it and walked off like nothing.'], // NEW
    kid: ['They stole! I saw!', 'You\'re not allowed to steal. It\'s the rule.', 'Should we tell?', 'They took it and didn\'t even run.'], // NEW
    official: ['Theft. Minor. Noted.', 'They took something. We know what.', 'Small things first. Always small things first.', 'Keep watching.'], // NEW
  },
  bikehit: {
    grown: ['Rode straight into me. Didn\'t even ring.', 'That bike. Menace.', 'My hip. My actual hip.', 'They should take the bikes back.'], // NEW
    kid: ['They crashed! Into a man!', 'BIKE. Run.', 'They ride really fast. Cool.', 'They knocked my friend over.'], // NEW
  },
  tiles: {
    grown: ['Asked me if the tiles were changing. The tiles.', 'Looking at the ground all the time. Like they dropped something.', 'Floor questions. Don\'t answer them.', 'Asked about the paving. I said it\'s paving.'], // NEW
    kid: ['They think the floor is changing.', 'I looked at the tiles. They look normal. Do they?', 'Tile person!', 'They asked me what colour the floor is. It\'s floor colour.'], // NEW
    old: ['Asked about the tiles. Sharp eyes, that one.', 'Somebody\'s finally looking down.', 'Tiles. Oh dear.', 'They noticed. Someone was always going to.'], // NEW
    official: ['Interest in the paving.', 'Asking about surface colour.', 'They look down a great deal.', 'Note: tiles.'], // NEW
  },
  okafor: {
    grown: ['Asked me about number twelve. In the street.', 'Said his name out loud. Out loud!', 'Don\'t say it. I know who you mean. Don\'t.', 'Asking about him. Somebody should tell them.'], // NEW
    kid: ['They said Mr. Okafor. We\'re not supposed to.', 'They asked where the curtain man went.', 'I said he moved. That\'s what we say.', 'They want to find him.'], // NEW
    old: ['Asked after him. Good.', 'Somebody remembers him. Good.', 'They said his name. I nearly cried.', 'Asking about him. I\'ll tell them. Not yet.'], // NEW
    official: ['Asking after the resident at twelve.', 'Curiosity about a closed house.', 'They know the name.', 'Keep that one away from twelve.'], // NEW
  },
  lookedup: {
    grown: ['Staring at the lampposts. All of them.', 'Kept looking up. At what?', 'Walks about looking at the sky. They\'ll trip.', 'Looked right at the camera. Smiled.'], // NEW
    kid: ['They look up all the time.', 'They waved at the camera!', 'Is there something up there?', 'I looked up too. Nothing.'], // NEW
  },
  wall: {
    grown: ['Asked what\'s behind the wall. As if I\'d know.', 'Wall questions now.', 'The wall. That\'s what they asked about.', 'I said more city. It\'s what you say.'], // NEW
    kid: ['They want to know what\'s behind the wall.', 'I said dragons. They didn\'t laugh.', 'The wall is for keeping things. I don\'t know what things.', 'They want to climb it. I bet.'], // NEW
    official: ['Interest in the boundary.', 'Asked about the wall twice.', 'The wall is doing its job.', 'Watch the gate.'], // NEW
  },
  leaving: {
    grown: ['Talking about leaving. Leaving!', 'Wants to go somewhere else. Where else?', 'Asked how you get out. I walked away.', 'Leaving. Imagine. Don\'t imagine.'], // NEW
    kid: ['They want to go away.', 'Where would you even go?', 'They asked if there\'s outside.', 'I don\'t want them to go.'], // NEW
    official: ['Talk of leaving.', 'They asked about the gate.', 'Nobody needs to leave.', 'Noted. Again.'], // NEW
  },
  greycoats: {
    grown: ['Asked me about the grey coats. Loudly.', 'Asking who they are. Everybody knows who they are.', 'Don\'t talk about them near them.', 'Said they\'re always watching. Well, yes.'], // NEW
    kid: ['They asked about the grey men.', 'Grey coats gave me a sticker.', 'They don\'t like the grey coats.', 'I said they\'re nice. They are nice. They are.'], // NEW
  },
  sign: {
    grown: ['Read the old sign. Read it twice.', 'Stood there reading for ages.', 'Copying something into a notebook.', 'Reads everything. Everything.'], // NEW
    kid: ['They read all the signs.', 'They read the sign with the words scratched off.', 'They have a notebook. Paper\'s not allowed.', 'They read really slowly.'], // NEW
  },
  plan: {
    grown: ['About tomorrow morning. Have you heard?', 'Everyone at once, apparently. Turn back.', 'I said yes. I think I said yes.', 'Not here. Tomorrow.'], // NEW
    kid: ['Grown-ups are whispering about tomorrow.', 'Something\'s happening tomorrow.', 'Mum said to walk properly tomorrow. She looked funny.', 'Is tomorrow special?'], // NEW
    official: ['Something is planned for the morning.', 'Too many people are calm.', 'Count the turns tomorrow.', 'Tomorrow, then.'], // NEW
  },
  odd: {
    grown: ['Asked me the strangest thing.', 'Odd one. Asked me about... never mind.', 'I didn\'t know what to say to that.', 'Not right, that one. Or too right.'], // NEW
    kid: ['They said a weird thing.', 'They asked me to do their homework. I\'m EIGHT.', 'They talk funny.', 'They\'re strange. I like strange.'], // NEW
  },
  reportedby: {
    grown: ['Went to the kiosk about someone. Someone we know.', 'Mind what you say near that one.', 'The house is empty now. Because of them.', 'Don\'t look. Keep walking.'], // NEW
    kid: ['They told on somebody.', 'Somebody\'s gone because of them.', 'My friend\'s house is empty.', 'Telling is good. Right? Telling is good.'], // NEW
    official: ['A reliable citizen.', 'Very helpful.', 'One of ours, nearly.', 'Encourage that one.'], // NEW
  },
};
// When the teller only heard it third hand.
export const OVERHEARD_VAGUE = {
  grown: ['Somebody said something about that one. I forget what.', 'Isn\'t that the one people were talking about?', 'I heard a thing. Can\'t remember the thing.', 'That\'s the one. The one from the thing.'], // NEW
  kid: ['That\'s the one everyone talks about.', 'Somebody said something about them. Something big.', 'I heard about them. From someone. Who heard it.', 'Are they famous?'], // NEW
};

// --- Small talk: two people who know each other, about nothing in particular ---
// Each is [first, answer].
export const SMALL_TALK = [
  ['Fine again today.', 'It\'s always fine.'], // NEW
  ['Seventy-first percentile, Tuesday.', 'Up or down?'], // NEW
  ['Did you sleep?', 'I was told I did.'], // NEW
  ['The queue at the kiosk was round the corner.', 'Good. It means it\'s working.'], // NEW
  ['Your curtains were open last night.', 'Were they? I\'ll close them.'], // NEW
  ['Walk all right?', 'Clean. Eight in a row.'], // NEW
  ['Walk all right?', 'Started again twice. Don\'t tell.'], // NEW
  ['They\'ve painted the edges again.', 'Have they? I hadn\'t noticed.'], // NEW
  ['Nice weather.', 'It\'s the same weather.'], // NEW
  ['Is that a new coat?', 'Same coat. They washed it.'], // NEW
  ['The bus was on time.', 'It\'s always on time. That\'s the worrying part.'], // NEW
  ['My wristband dinged twice this morning.', 'Showing off.'], // NEW
  ['How\'s the little one?', 'Asleep, finally. Lap nine.'], // NEW
  ['Do you remember when the doors were different colours?', 'No.'], // NEW
  ['Do you remember when the doors were different colours?', 'Shh.'], // NEW
  ['Contribution went up.', 'Walk better, then.'], // NEW
  ['Another new house on the row.', 'Same as the last one?'], // NEW
  ['Another new house on the row.', 'Identical. Lovely.'], // NEW
  ['I had a dream last night.', 'About the walk?'], // NEW
  ['I had a dream last night.', 'You shouldn\'t say that out here.'], // NEW
  ['Bread\'s gone up.', 'Everything\'s gone up. Except us.'], // NEW
  ['Number twelve still has its curtains shut.', 'What number twelve?'], // NEW
  ['The camera on our post is new.', 'For our safety.'], // NEW
  ['For our safety.', 'Sleep soundly.'], // NEW
  ['See you at the walk.', 'See you at the walk.'], // NEW
  ['Are you going to the square later?', 'Only if I have to.'], // NEW
  ['The kids were chanting again.', 'They do it so nicely.'], // NEW
  ['I can\'t find my good shoes.', 'Look under the bed. They\'re always under the bed.'], // NEW
  ['Did they say why the street\'s closed?', 'For improvements.'], // NEW
  ['Seen the wall lately?', 'It\'s longer.'], // NEW
  ['Seen the wall lately?', 'It\'s exactly the same. I checked.'], // NEW
  ['Fifty-second percentile.', 'That\'s fine. That\'s the middle. The middle is fine.'], // NEW
  ['Your tea\'s gone cold.', 'It was never really hot.'], // NEW
  ['Lovely sunset.', 'It\'s two in the afternoon.'], // NEW
  ['They moved the bench.', 'Which bench?'], // NEW
  ['They moved the bench.', 'It was always there.'], // NEW
  ['Haven\'t seen your neighbour.', 'Resting, I expect.'], // NEW
  ['Haven\'t seen your neighbour.', 'Which neighbour?'], // NEW
  ['Did you hear the hum last night?', 'There isn\'t a hum.'], // NEW
  ['My knee says rain.', 'Your knee can say what it likes.'], // NEW
  ['Every walk begins clean.', 'Every single one.'], // NEW
  ['Never trust a face.', 'Not even yours.'], // NEW
  ['How was the shift?', 'Long. Then it ended.'], // NEW
  ['Long day.', 'They\'re all the same length. I asked.'], // NEW
  ['Do you think it\'ll be busy at the shop?', 'It\'s always just busy enough.'], // NEW
];

// The notebook's page of people: what somebody saw the player do, in the player's own words.
export const NOTE_OF = {
  talked: 'we have talked', // NEW
  kind: 'I was kind', // NEW
  rude: 'I was rude', // NEW
  begged: 'I asked for money', // NEW
  gave: 'they gave me something', // NEW
  helped: 'I helped', // NEW
  bought: 'I bought something', // NEW
  worked: 'I worked for them', // NEW
  stole: 'I took something', // NEW
  bikehit: 'I rode into them', // NEW
  tiles: 'I asked about the tiles', // NEW
  okafor: 'I asked about Mr. Okafor', // NEW
  lookedup: 'I looked up at the cameras', // NEW
  wall: 'I asked about the wall', // NEW
  leaving: 'I talked about leaving', // NEW
  greycoats: 'I asked about the grey coats', // NEW
  sign: 'I read the old sign', // NEW
  plan: 'I asked them to turn back with me', // NEW
  odd: 'I asked something strange', // NEW
  reportedby: 'I reported somebody they knew', // NEW
};
export const NOTE_PEOPLE = { more: 'And {n} more', moreFacts: 'People talk to each other here.' }; // NEW

const pick = (list, rng) => (list.length ? list[Math.floor(rng() * list.length) % list.length] : '');

// What two people say about the player as they pass. `teller`: the speaker's role (or a voice).
// -> { text } ('' when there is nothing for this fact).
export function overheard({ fact, teller = 'adult', vague = false, rng = Math.random } = {}) {
  const v = VOICE_OF[teller] || (['kid', 'teen', 'grown', 'old', 'official'].includes(teller) ? teller : 'grown');
  const kidish = v === 'kid';
  if (vague) return { text: pick(OVERHEARD_VAGUE[kidish ? 'kid' : 'grown'], rng) };
  const by = OVERHEARD[fact];
  if (!by) return { text: '' };
  return { text: pick(by[v] || by[kidish ? 'kid' : 'grown'] || by.grown || [], rng) };
}

// Two people who know each other, about nothing much. -> { first, answer }
export function smallTalk({ rng = Math.random } = {}) {
  const [first, answer] = pick(SMALL_TALK, rng);
  return { first, answer };
}
