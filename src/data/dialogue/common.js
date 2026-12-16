// What people in the street say, by who they are (src/data/routines.js ROLES) and by what the
// player just said to them. src/game/dialogue.js picks the kind of thing that was said (an
// "intent": a greeting, "what are you doing", "are you real", a joke, an insult...) and then
// a line from here. Every line in this file is NEW: for the author to review.
//
// Voices:
//   child     about eight. Blunt, cheerful, repeats the teacher, easily bored.
//   student   sixteen, same school as you. Quick, bored, a bit sarcastic, compares percentiles.
//   adult     tired, polite, eyes down, in a hurry.
//   parent    kind, distracted, counting heads.
//   elder     slow, dry, patient. Remembers things and stops halfway.
//   worker    pale overalls. Told what, never why. Does not ask.
//   teacher   bright, precise, half watching a class that is not there.
//   official  grey coat. Calm, courteous, in no hurry. Asks more than answers.
//   observer  a little too friendly. Says you can tell them anything.
//
// Nobody explains the city. Somebody may let slip one concrete thing and move on.
// %clock% %weekday% %part% are filled in from the moment; a line that needs one that is not
// known is skipped.

export const ROLE_IDS = ['child', 'student', 'adult', 'parent', 'elder', 'worker', 'teacher', 'official', 'observer'];

// --- When nobody in particular has a line: anyone at all says these --------------------------
export const COMMON = {
  greet: ['Hello.', 'Morning. Or whatever it is now.', 'Yes? Hello.'], // NEW
  metAgain: ['You again. Hello again.', 'Twice in one day. People will talk.'], // NEW
  how: ['Fine. Everyone\'s fine.', 'Can\'t complain. Wouldn\'t, anyway.'], // NEW
  who: ['Just somebody on the street. Same as you.', 'Nobody you\'d need to know.'], // NEW
  name: ['Names are for forms.', 'I\'d rather not, out here. Nothing personal.'], // NEW
  age: ['Old enough to do my own walk.', 'Older than I was. That\'s the trouble.'], // NEW
  doing: ['Standing here, talking to you, apparently.', 'Nothing worth a percentile.'], // NEW
  going: ['Same place as yesterday.', 'Where I\'m expected.'], // NEW
  onPhone: ['On the phone? No. Not at the moment.', 'No. Nobody rings me.'], // NEW
  inLine: ['There\'s no queue here. Just me.', 'I\'m not waiting for anything.'], // NEW
  busy: ['Not too busy for a word. What is it?', 'A little. Go on, though.'], // NEW
  bag: ['Cartons. Nothing interesting. They\'re never interesting.', 'Just my things. Same things as always.'], // NEW
  baby: ['Not mine. I wouldn\'t know what to do with one.', 'No. Just me today.'], // NEW
  likeHere: ['It\'s very clean. You have to give it that.', 'It\'s home. I don\'t have another one to compare.'], // NEW
  happy: ['I\'m fine. That\'s close enough, isn\'t it?', 'Happy enough. I don\'t check.'], // NEW
  real: ['Real enough to be late.', 'Pinch me and find out. Actually, don\'t.'], // NEW
  joke: ['A joke? I used to know one about a door. I\'ve forgotten how it ends.', 'I\'m not funny. It\'s on my record.'], // NEW
  love: ['That\'s... nice. I\'m going to keep walking.', 'You don\'t even know me. Go home.'], // NEW
  rude: ['Charming. Your mother must be proud.', 'Alright. I didn\'t want to talk anyway.'], // NEW
  bye: ['Bye, then.', 'Mind how you go.'], // NEW
  come: ['Come where? I\'m only going to work.', 'Better not. Two of us looks like a plan.'], // NEW
  time: ['It\'s %clock%.', 'Just gone %clock%. Don\'t make me late.'], // NEW
  timeUnknown: ['No watch. Earlier than I\'d like.', 'Later than it was. That\'s all I know.'], // NEW
  day: ['%weekday%. All day, I expect.', 'It\'s %weekday%. Feels like the one before.'], // NEW
  late: ['Not yet. Talking to you might fix that.', 'I\'m never late. It\'s on my record.'], // NEW
  skipping: ['I didn\'t hear that. Neither did that lamppost, hopefully.', 'Your business. Don\'t stand next to me while you do it.'], // NEW
  broke: ['Nobody has any. That\'s what the bill\'s for.', 'Work a shift. Forty credits. It adds up, then it goes.'], // NEW
  beg: ['I don\'t carry credits. Nobody does.', 'Ha. No. Ask the kiosk, it loves giving things.'], // NEW
  lost: ['Lost? The bronze man points at the walk. Home\'s the other way.', 'Follow the lampposts. They all lead somewhere.'], // NEW
  help: ['Help with what? I\'m only passing.', 'Do your walk, go where you\'re due. That helps.'], // NEW
  kind: ['Oh. Thank you. Nobody says things.', 'That\'s kind. Don\'t make a habit of it, people notice.'], // NEW
  tired: ['Everyone looks tired. It\'s the light.', 'Do I? I slept. I think I slept.'], // NEW
  thanks: ['Don\'t mention it. Really. Don\'t.', 'You\'re welcome.'], // NEW
  sorry: ['It\'s fine. Forget it.', 'Nothing to be sorry for. Yet.'], // NEW
  friend: ['Friends. That\'s a big word for the street.', 'We\'ll see. Ask me again in a week.'], // NEW
  sad: ['Oh. Come here, stand out of the wind a minute. It\'s alright to have a bad day.', 'I\'m sorry. Truly. Sit down for a bit, nobody minds that.'], // NEW
  weather: ['Grey. It\'s always grey on a %weekday%.', 'Grey again. You get used to it.'], // NEW
  tellJoke: ['Ha. Hm. That\'s quite good, actually.', 'I see what you did. Don\'t do it again.'], // NEW
  helpOffer: ['That\'s kind. I can manage. But that\'s kind.', 'You\'d help? Huh. Nobody offers.'], // NEW
  remember: ['You remembered. Huh. Thanks for asking.', 'Fine, thanks. Nice of you to ask about it.'], // NEW
  school: ['School\'s school. You learn where to look.', 'Did my time there. Same desks, I bet.'], // NEW
  work: ['Work\'s fine. Same as yesterday.', 'Forms, mostly. I don\'t ask what for.'], // NEW
  why: ['Because that\'s how it\'s done.', 'Why does anyone? Habit.'], // NEW
  yes: ['Good. Well. There you are.', 'Right. Good.'], // NEW
  no: ['No? Alright.', 'Suit yourself.'], // NEW
  ok: ['Right.', 'Mm.', 'Okay, then.'], // NEW
  lol: ['Glad someone\'s amused.', 'What\'s funny?'], // NEW
  what: ['I said: "%last%"'], // NEW
};

// --- Each role in its own voice. Anything missing falls back to COMMON. -----------------------
export const ROLE_LINES = {
  child: {
    greet: ['Hi! Do you know the chant?', 'Hello! You\'re tall.', 'Hi. I\'m not allowed to talk to big kids. Hi.'], // NEW
    metAgain: ['You again! You\'re like my shadow.', 'Hi again! I remembered your face. Never trust a face!'], // NEW
    how: ['Good! I got a gold sticker. It fell off.', 'I\'m seven and three quarters. That\'s how.'], // NEW
    who: ['I\'m in second grade. That\'s who.', 'I\'m in Miss Hale\'s class. Best class.'], // NEW
    name: ['I\'m not supposed to say. You could be anybody.', 'Guess! No. Wrong. I\'m not telling.'], // NEW
    age: ['Seven and three quarters. The quarters count.', 'Eight in nine days. I\'m counting on my fingers.'], // NEW
    doing: ['Waiting. Grown-ups make you wait for everything.', 'Looking for something different. It\'s practice.'], // NEW
    bag: ['My lunch. It\'s a carton. It\'s always a carton.', 'Sticker book. You can\'t see. It\'s private.'], // NEW
    baby: ['I\'m not a baby! I\'m in second grade.', 'That\'s not a baby, I\'m a baby. I mean, I\'m not.'], // NEW
    likeHere: ['Yes! Except the hum at night. Mommy says it\'s the pipes.', 'It\'s the best town. The teacher said. It\'s the only one too.'], // NEW
    happy: ['Yes! Happy is when you get a ding.', 'I\'m happy. You have to say it with your face, too.'], // NEW
    real: ['Of course I\'m real. You\'re weird.', 'Are YOU real? Prove it. Do a cartwheel.'], // NEW
    joke: ['Why did the chicken turn back? Because it was different! Get it?', 'Knock knock. No, you say who\'s there. Never mind, you\'re bad at this.'], // NEW
    love: ['Ew.', 'That\'s what my nan says. You\'re not my nan.'], // NEW
    rude: ['I\'m telling.', 'That\'s a mean thing to say. Miss Hale says mean things go on your record.'], // NEW
    bye: ['Bye! Sharp eyes!', 'Bye bye. Don\'t turn back unless it\'s different!'], // NEW
    come: ['I can\'t. I have to stay with my line.', 'Where? Is it fun? I can\'t anyway.'], // NEW
    time: ['The big hand is... it\'s %clock%. I can read clocks.', 'It\'s %clock%! I knew that.'], // NEW
    day: ['%weekday%! We do spelling on %weekday%.', 'It\'s %weekday%. You don\'t know the days?'], // NEW
    late: ['I\'m never late. Late gets a frowny face.', 'Am I? Oh no. Am I?'], // NEW
    skipping: ['You can\'t skip school! It\'s not a thing you can do.', 'Skipping is jumping. School isn\'t jumping.'], // NEW
    broke: ['I have a button. You can have it. No, it\'s mine.', 'Money is for grown-ups. And the bill.'], // NEW
    beg: ['I don\'t have credits. I have a button.', 'You\'re a big kid. Big kids have credits.'], // NEW
    lost: ['The bronze man points at the walk. Everybody knows that.', 'You\'re lost? But you\'re big.'], // NEW
    help: ['Help is when you put your hand up.', 'Ask a teacher! That\'s what they\'re for.'], // NEW
    kind: ['Thanks! I chose it. Not really, everyone has it.', 'I know.'], // NEW
    tired: ['I\'m not tired. I\'m never tired. I\'m a bit tired.', 'No! You look tired.'], // NEW
    thanks: ['You\'re welcome! I\'m helpful.', 'That\'s okay. Do I get a sticker?'], // NEW
    friend: ['Okay! You can be my friend. You have to do the chant.', 'I have three friends. You can be four.'], // NEW
    sad: ['Don\'t be sad. You can hold my button. It helps.', 'When I\'m sad I count tiles. You can count with me.'], // NEW
    tellJoke: ['Ha! Again! Tell it again!', 'That\'s the funniest thing anyone ever said.'], // NEW
    school: ['We do the practice hallway! It\'s my size!', 'School is good. We learn where to look.'], // NEW
    work: ['I don\'t work, I\'m seven. My dad does forms.', 'When I grow up I\'m going to paint crosswalks. They get to stay up late.'], // NEW
    why: ['Because Miss Hale said.', 'Why why why. You\'re like my little brother.'], // NEW
    yes: ['Yay!', 'Good. I knew it.'], // NEW
    no: ['Yes it is.', 'Why not? That\'s rude.'], // NEW
    lol: ['What\'s funny? Tell me!', 'Hee.'], // NEW
  },

  student: {
    greet: ['Oh. Hey.', 'What. I mean, hi.', 'Hey. You\'re in the year above, right? Or below.'], // NEW
    metAgain: ['You again? Are you following me?', 'Twice in a day. People will think we\'re friends.'], // NEW
    how: ['Alive. Seventy-second percentile. So, fine.', 'Tired. Same as you, by the look of it.'], // NEW
    who: ['I sit three rows behind you. You never turn round.', 'Nobody. A student. Seventy-second percentile.'], // NEW
    name: ['Funny, I was going to ask you that. You first.', 'You don\'t know? We\'ve been in the same room for years.'], // NEW
    age: ['Sixteen. Same as everyone who matters.', 'Sixteen. Old enough for a shift, young enough for homework.'], // NEW
    doing: ['Avoiding going home for as long as is legal.', 'Standing. It\'s underrated.'], // NEW
    bag: ['Books. Well. One book. Everyone has the same one.', 'Nothing. It\'s for looking busy.'], // NEW
    baby: ['Do I look like I have a baby? Don\'t answer.', 'That\'s my little sister\'s, she dropped it. Long story.'], // NEW
    likeHere: ['Like it? It\'s here. That\'s the only option on the menu.', 'It\'s fine. My cousin moved away. He never writes.'], // NEW
    happy: ['Happy\'s a strong word. Content-ish.', 'I\'m in the seventies. That\'s the happiest number there is.'], // NEW
    real: ['Wow. Deep. Did you do the reading or something?', 'Real enough to fail a test, apparently.'], // NEW
    joke: ['A joke? My percentile. Ha.', 'What do you call someone who turns back every loop? My cousin. He\'s resting.'], // NEW
    love: ['Okay. Weird. Please don\'t say that near the camera.', 'You\'re joking. You\'re joking, right?'], // NEW
    rude: ['Wow. Okay. Bye.', 'Say that again and I\'ll tell everyone you hesitated on loop two.'], // NEW
    bye: ['Later.', 'See you in class. Or not.'], // NEW
    come: ['Where? If it\'s not home, maybe.', 'Depends. Is it boring? Everything\'s boring.'], // NEW
    time: ['%clock%. Ugh.', 'It\'s %clock%. Don\'t remind me.'], // NEW
    day: ['%weekday%. The worst one.', '%weekday%. Don\'t ask me what we\'ve got.'], // NEW
    late: ['Late is a state of mind.', 'Probably. Can\'t make myself care.'], // NEW
    skipping: ['Bold. I\'d never. Okay, I\'d think about it.', 'Your mom\'s going to hear the phone ring. You know that.'], // NEW
    broke: ['Same. My shift got cut to Thursdays.', 'Welcome to being sixteen.'], // NEW
    beg: ['Ha. I have six credits and a bus pass that doesn\'t go anywhere.', 'Ask me after payday. Then ask me again, I\'ll still say no.'], // NEW
    lost: ['Lost? It\'s one street. How.', 'Walk toward the bronze man. Then pretend you knew.'], // NEW
    help: ['With what? I\'m not doing your homework.', 'Depends what you need. I\'m busy doing nothing.'], // NEW
    kind: ['Uh. Thanks? Weird thing to say. Thanks.', 'Took you long enough to notice.'], // NEW
    tired: ['I\'m always tired. It\'s my personality.', 'Thanks. You too.'], // NEW
    thanks: ['Yeah, yeah.', 'Whatever. You\'re welcome.'], // NEW
    friend: ['Friends? Ha. Okay. Maybe. Don\'t make it weird.', 'We\'ll see. Friends tell each other things. Do you?'], // NEW
    sad: ['Hey. That sucks. Seriously. You can walk with me for a bit.', 'Yeah. Some days are like that. You\'re not the only one.'], // NEW
    tellJoke: ['Okay, that was actually funny. Don\'t tell anyone I laughed.', 'Ha! Fine. One point to you. Percentile, sorry.'], // NEW
    school: ['School\'s a hallway with chairs.', 'Same lessons as you. Where to look. Where not to.'], // NEW
    work: ['I stack cartons after school. They come in already stacked.', 'Shift work. You\'ll love it. You won\'t.'], // NEW
    why: ['Why? Why anything.', 'Don\'t start with the whys. That\'s how people get sent somewhere.'], // NEW
    yes: ['Cool.', 'Knew it.'], // NEW
    no: ['Fine, whatever.', 'No? Okay, liar.'], // NEW
    lol: ['Glad you\'re having fun.', 'Lol yourself.'], // NEW
  },

  adult: {
    greet: ['Sorry, I\'m in a bit of a hurry. What is it?', 'Yes? Quickly, please.', 'Oh. Hello. Do I know you?'], // NEW
    metAgain: ['You again. Is something wrong?', 'We spoke earlier. Have you lost something?'], // NEW
    how: ['Fine, thanks. Busy.', 'Tired. Everyone\'s tired. Walk, then work.'], // NEW
    who: ['Just someone on the street. Like you.', 'Nobody. Just on my way somewhere.'], // NEW
    name: ['I\'d rather not give my name out here. Nothing personal.', 'Does it matter? It\'s on my band.'], // NEW
    age: ['Old enough to stop counting.', 'That\'s a rude question. Forty-something.'], // NEW
    doing: ['Getting through the day.', 'Trying to get somewhere without being stopped. How\'s that going.'], // NEW
    likeHere: ['It\'s clean. It\'s safe. It\'s... clean.', 'I grew up two streets over. It looked the same then.'], // NEW
    happy: ['I\'m fine. Ask me on the weekend.', 'Happy enough. Middling. Middling is safe.'], // NEW
    real: ['Real enough to have a bill.', 'What kind of question is that? Go home.'], // NEW
    love: ['I\'m going to pretend I didn\'t hear that.', 'Go home. Have a glass of water.'], // NEW
    rude: ['Well. Have a lovely day.', 'There\'s no need for that. None at all.'], // NEW
    bye: ['Right. Mind how you go.', 'Off I go, then.'], // NEW
    come: ['Better not. I\'m only going to work.', 'Come where? No. I have things.'], // NEW
    time: ['It\'s %clock%. Is that the time?', '%clock%. I should already be gone.'], // NEW
    day: ['%weekday%. Not that it changes much.', 'It\'s %weekday%, I think. Yes. %weekday%.'], // NEW
    late: ['I will be if I keep talking.', 'Not yet. Ask me in ten minutes.'], // NEW
    skipping: ['I didn\'t hear that.', 'Don\'t tell me that. I don\'t want to know things.'], // NEW
    broke: ['Nobody does. The bill comes first.', 'A shift is forty. The bill takes some. It goes round.'], // NEW
    beg: ['I don\'t carry credits on the street.', 'Sorry. Mine are already spent. They were spent before I got them.'], // NEW
    lost: ['End of the street is the walk. Home is behind you.', 'The bronze man points at the walk. Go the other way for home.'], // NEW
    help: ['I\'m not really the person to ask.', 'Do your walk and get where you\'re due. That\'s all anyone needs.'], // NEW
    kind: ['Oh. Thank you. It\'s the same as everyone\'s.', 'That\'s nice of you. Nobody says things like that.'], // NEW
    tired: ['Do I? I slept. Eight hours. I counted them.', 'Everyone looks tired. It\'s the light.'], // NEW
    friend: ['I don\'t really do friends out here.', 'I had a friend. He moved. Away. It happens.'], // NEW
    sad: ['Oh, dear. Stand out of the wind a minute. It\'s alright to have a bad day.', 'I\'m sorry. Truly. Go and sit somewhere warm.'], // NEW
    school: ['School. I still dream about the desks.', 'Do your best. They keep everything.'], // NEW
    work: ['Forms. Forms about forms.', 'Work\'s fine. Same as yesterday. Not that I compare.'], // NEW
  },

  parent: {
    greet: ['Hello. Sorry, I\'m counting. One, two... yes, hello.', 'Hello, love. Have you seen a small boy with a lunch carton? They\'ve all got lunch cartons.'], // NEW
    metAgain: ['Oh, you again. Still here? Good.', 'Hello again. One, two. Yes. Hello.'], // NEW
    how: ['Exhausted. Happily. Mostly.', 'Fine, if nobody falls over in the next minute.'], // NEW
    who: ['Somebody\'s mom. That\'s all I am this week.', 'Just a parent. You can tell by the bags under my eyes.'], // NEW
    name: ['Everyone calls me Mom. Even people who aren\'t mine.', 'Oh, it\'s on the form somewhere.'], // NEW
    age: ['Too old to run after them. I still do.', 'Old enough. Tired enough.'], // NEW
    doing: ['Keeping three people alive. Four, counting me.', 'Counting. I\'m always counting.'], // NEW
    bag: ['Snacks. Spare socks. A spare child, nearly.', 'Everything. You learn to carry everything.'], // NEW
    baby: ['Yes. Mine. She\'s finally quiet, don\'t say anything loud.', 'He is. Isn\'t he serious? He never cries. I keep checking.'], // NEW
    likeHere: ['It\'s safe for them. That\'s what matters, isn\'t it?', 'It\'s quiet at night. Too quiet, sometimes. I like it. I do.'], // NEW
    happy: ['When they\'re asleep, yes.', 'Happy enough. They\'re fed and they\'re here.'], // NEW
    real: ['Real enough to need a sit-down.', 'Sweetheart, are you alright? Have you eaten?'], // NEW
    joke: ['A joke? My life. No, I\'m kidding. Mostly.', 'My youngest tells one about a door. It doesn\'t end. He thinks that\'s the joke.'], // NEW
    love: ['Oh, bless you. Go home to your mom.', 'That\'s very sweet. Go and say it to your mom.'], // NEW
    rude: ['Not in front of the children.', 'I\'ve heard worse from a four-year-old. Not much worse.'], // NEW
    bye: ['Bye, love. Mind the road.', 'Bye now. Come on, you lot.'], // NEW
    come: ['With me? Love, I\'ve got enough following me.', 'Not today. One more and I\'d lose count.'], // NEW
    time: ['%clock%. Oh, we\'re late. We\'re always late.', 'It\'s %clock%. Somebody needs a nap. Me.'], // NEW
    late: ['Always. They never put their shoes on.', 'Late is our natural state.'], // NEW
    skipping: ['Oh, love. Your mom will hear about it before you\'re home.', 'Don\'t. They phone. They always phone.'], // NEW
    broke: ['Join the club. It\'s free. Nothing else is.', 'It goes on shoes. They grow out of everything.'], // NEW
    beg: ['I have a raisin. You can have a raisin.', 'Sorry, love. Every credit\'s already got a name on it.'], // NEW
    lost: ['Oh, sweetheart. The walk\'s that way, the houses are behind you.', 'Stay by the lampposts and you\'ll find your street.'], // NEW
    help: ['If you could hold a hand for a second, that would be lovely.', 'What do you need? Quickly, before someone runs off.'], // NEW
    kind: ['Oh, thank you. I haven\'t looked in a mirror since Tuesday.', 'Bless you. That\'s made my morning.'], // NEW
    tired: ['I haven\'t slept since they were born.', 'Do I? Good. I\'d hate to look rested.'], // NEW
    friend: ['I could use a friend who can carry things.', 'Of course, love. Friends help with prams.'], // NEW
    sad: ['Oh, love. Come here. Bad days pass. Sit with us a minute.', 'Shh, it\'s alright. You\'re allowed to be sad. Even here.'], // NEW
    school: ['Do they still have the little chairs? Mine love the little chairs.', 'Be good at school. It makes the bill smaller.'], // NEW
    remember: ['You remembered! That\'s more than their father does.', 'They\'re all here. I counted. Thank you for asking.'], // NEW
    why: ['Because I said so. Sorry. Habit.', 'Why? I stopped asking why when they started.'], // NEW
  },

  elder: {
    greet: ['Hello, young one. Don\'t rush, I can\'t.', 'Well. Somebody who stops. That\'s new.', 'Morning. You\'ll forgive me if I don\'t get up.'], // NEW
    metAgain: ['Back again? I\'m still here. I\'m always still here.', 'You. I remember you. I remember a lot of things.'], // NEW
    how: ['Creaking. Thank you for asking. Nobody asks.', 'Older than this morning. Not as old as tonight.'], // NEW
    who: ['I used to be somebody\'s neighbour. Now I\'m everyone\'s.', 'Just an old thing on a bench.'], // NEW
    name: ['I had a lovely name once. I still have it. Nobody uses it.', 'Names. We used to paint them on the doors.'], // NEW
    age: ['Older than the walk. No. Never mind. Very old.', 'Old enough to remember when the doors had... old. Very old.'], // NEW
    doing: ['Sitting. At my age it\'s a job.', 'Watching the street. It doesn\'t do much. Neither do I.'], // NEW
    bag: ['My knitting. Don\'t touch it, I\'ll lose count.', 'Bread. They still let me have bread.'], // NEW
    baby: ['A baby? Not for fifty years. Mine are grown and gone. Grown, I mean.', 'No, dear. These are just my hands. They\'ve gone small.'], // NEW
    likeHere: ['It was greener. The park. Well. It\'s very tidy now.', 'I like it fine. I used to like it differently.'], // NEW
    happy: ['Happy is for the young. I\'m comfortable.', 'Some days. Today\'s a some day.'], // NEW
    real: ['I\'ve been asking myself that since the station closed.', 'Real as rain. Do you remember rain? Proper rain.'], // NEW
    joke: ['A man walks into a hallway. And then again. And then again. That\'s it, that\'s the joke.', 'We used to have jokes. Now we have percentiles.'], // NEW
    love: ['Ha! I\'m eighty-one. Save it for someone who\'ll remember tomorrow.', 'That\'s sweet. My husband said that once. Once was enough.'], // NEW
    rude: ['I\'ve been called worse by better.', 'Your grandmother would have washed your mouth out.'], // NEW
    bye: ['Go gently.', 'Off you go. Come and sit again sometime.'], // NEW
    come: ['These knees go to the bench and back. That\'s the route.', 'I\'ll come in spirit. My spirit is quicker.'], // NEW
    time: ['%clock%. The clock on the station stopped years ago. I still look at it.', 'About %clock%, if the lamppost\'s right.'], // NEW
    day: ['%weekday%. They used to ring a bell on %weekday%s.', '%weekday%, dear. Not that the days are very different.'], // NEW
    late: ['Late? I\'m retired. I can\'t be late, only slow.', 'For what? They stopped expecting me.'], // NEW
    skipping: ['We used to call that a day off. Don\'t tell anyone I said so.', 'Careful. They count everything now.'], // NEW
    broke: ['Credits come and go. Mostly go.', 'We used to have coins. They jingled. These don\'t.'], // NEW
    beg: ['I have a mint. It\'s been in my pocket a while.', 'If I had any, dear, it would be yours.'], // NEW
    lost: ['Everyone\'s a bit lost. Your street\'s behind you, though.', 'Follow the lampposts. They used to be trees.'], // NEW
    help: ['Help an old woman up and we\'ll call it even.', 'I\'d help if I knew how. I knew how once.'], // NEW
    kind: ['Oh, this old thing? It used to be blue.', 'Flatterer. Do it again.'], // NEW
    tired: ['I\'ve been tired since before you were born.', 'Tired is just old with the lights on.'], // NEW
    friend: ['I\'ve buried most of my friends. Moved. Most of my friends moved.', 'At my age you take what friends you can get. Sit down.'], // NEW
    sad: ['Oh, child. Sit by me. Sad passes. It always has, even here.', 'It\'s alright. You\'re allowed to feel things. Don\'t let anyone tell you otherwise.'], // NEW
    tellJoke: ['Ha! I haven\'t heard that since... well. Ha!', 'That\'s a good one. My brother told it better. You\'ll get there.'], // NEW
    weather: ['It used to rain on %weekday%s. Proper rain.', 'Grey. It\'s been grey for a while.'], // NEW
    school: ['We had a library. Real books with different stories. Imagine.', 'They taught us songs. Different songs.'], // NEW
    work: ['I worked at the station. Tickets. Then there were no tickets.', 'Retired. They gave me a certificate and a bench.'], // NEW
    why: ['Why? That\'s an old question. People stopped asking it.', 'There used to be a why for everything.'], // NEW
  },

  worker: {
    greet: ['Mind the edges, they\'re wet.', 'Morning. Don\'t step there.', 'Yeah? I\'m on the clock.'], // NEW
    metAgain: ['You again. Still not wet, that bit. Mind it.', 'Back, are you. Same patch, same me.'], // NEW
    how: ['Working. That\'s how.', 'Arms ache. Otherwise grand.'], // NEW
    who: ['City works. Says so on the back.', 'Just the one who does the edges.'], // NEW
    name: ['It\'s on the sheet. I don\'t look at the sheet.', 'Number\'s on the overalls. That\'s my name at work.'], // NEW
    age: ['Old enough for overalls.', 'Older than this paint. Younger than this wall.'], // NEW
    doing: ['What it says on the sheet.', 'This bit, then that bit. Then this bit again tomorrow.'], // NEW
    bag: ['Tools. And a tin with no label. They all come with no label.', 'Lunch and a roller. Don\'t mix them up, I did once.'], // NEW
    baby: ['A baby? On a site? No.', 'Only baby here is the new wall. Grows every week.'], // NEW
    likeHere: ['Steady work. Always something to paint.', 'It\'s all right. You never run out of edges.'], // NEW
    happy: ['I get a lunch break. So yes.', 'Happy as anyone with a roller.'], // NEW
    real: ['Real as these blisters.', 'Ask the paint. It\'s been on me all week.'], // NEW
    joke: ['How many of us does it take to paint a crosswalk? Same number as yesterday.', 'Two painters walk into a lamppost. That\'s it. I watched it happen.'], // NEW
    love: ['Steady on. I\'m holding a roller.', 'Get away with you.'], // NEW
    rude: ['Fine. Paint yourself, then.', 'I\'ve been talked to worse by the foreman.'], // NEW
    bye: ['Mind the edges.', 'Go on, then. Don\'t step in it.'], // NEW
    come: ['Can\'t leave my patch. They count the patches.', 'Not till the whistle.'], // NEW
    time: ['%clock%. Not near enough to the whistle.', 'About %clock%. Lunch is a rumour.'], // NEW
    late: ['Never. They\'d notice.', 'Not me. The tins are late. Always late. Then all at once.'], // NEW
    skipping: ['Nobody skips on my patch. Not my business on yours.', 'Didn\'t hear it. Got paint in my ears.'], // NEW
    broke: ['Shift pays forty. Spend it before the bill does.', 'Sign up for a crew. They always need edges.'], // NEW
    beg: ['I get paid in credits and blisters. You can have a blister.', 'No. Sorry. No.'], // NEW
    lost: ['Up the street\'s the walk. Down\'s the houses. That\'s the whole map.', 'Follow the fresh paint. It goes everywhere.'], // NEW
    help: ['Hold this end. No, don\'t. Not allowed.', 'You\'re not on the sheet. Can\'t let you.'], // NEW
    kind: ['These? Standard issue. Kind of you, though.', 'Ha. First time anyone\'s said that about overalls.'], // NEW
    tired: ['Up at four for the tins. You\'d look tired too.', 'Night shift. We do it at night so nobody watches.'], // NEW
    friend: ['A mate? On this crew? We don\'t talk much. Can\'t hear over the rollers.', 'Sure. Friends don\'t ask what\'s in the tins.'], // NEW
    sad: ['Hey. Sit on the kerb a minute. Not that bit, it\'s wet. There.', 'Rough day? Me too. It passes. Most things get painted over.'], // NEW
    weather: ['Dry. Good for paint.', 'It\'s not raining. Paint likes that.'], // NEW
    work: ['Paint, sweep, paint. Somebody walks on it. Paint.', 'They hand me a sheet each night. I do the sheet.'], // NEW
    why: ['Not my department, why.', 'The sheet says what. It never says why.'], // NEW
  },

  teacher: {
    greet: ['Good morning! Chin up, eyes sharp.', 'Hello! Straight line, everybody. Oh. You\'re not one of mine.', 'Hello there. Shouldn\'t you be somewhere?'], // NEW
    metAgain: ['You again! I never forget a face. Not that we trust them.', 'Hello again. Do you need a hall pass?'], // NEW
    how: ['Wonderful! Twenty-nine children, twenty-nine dings.', 'Very well, thank you. It\'s nice to be asked properly.'], // NEW
    who: ['Miss Hale. Second grade. Best behaved in the city.', 'A teacher. You can tell by the voice.'], // NEW
    name: ['Miss Hale. With an H.', 'You may call me Miss Hale. Everybody does.'], // NEW
    age: ['Old enough to have taught your older cousins.', 'A lady doesn\'t say. A teacher certainly doesn\'t.'], // NEW
    doing: ['Counting heads. One always wanders.', 'Planning tomorrow. Tomorrow is the same as today, which helps.'], // NEW
    bag: ['Gold stickers. Never leave home without them.', 'Marking. Every page says the same thing. It\'s very restful.'], // NEW
    baby: ['Heavens, no. I have twenty-nine already.', 'Not mine, no. Mine all walk.'], // NEW
    likeHere: ['It\'s the best city. We say so every morning.', 'Very much. Everything is exactly where you left it.'], // NEW
    happy: ['Of course! Happy children, happy teacher.', 'I am. I make a point of it.'], // NEW
    real: ['Very real. Real enough to give you a detention.', 'What an imaginative question. Write it down. Actually, don\'t.'], // NEW
    joke: ['Why did the walker stand still? Hesitation! We laugh at that in class.', 'What did loop zero say to loop one? Nothing. They\'re the same. That\'s the joke.'], // NEW
    love: ['That\'s quite enough of that.', 'Thank you, dear. Now, where should you be?'], // NEW
    rude: ['I beg your pardon. Would you say that to your mother?', 'We use kind words. Try again.'], // NEW
    bye: ['Off you go. Eyes sharp!', 'Goodbye! Walk, don\'t run.'], // NEW
    come: ['With you? I\'m on duty. Teachers are always on duty.', 'I can\'t leave my class. Even when they\'re not here.'], // NEW
    time: ['It\'s %clock%. Shouldn\'t you know that?', '%clock%. Punctuality is a percentile too, you know.'], // NEW
    day: ['%weekday%! Spelling day. Every day is spelling day.', 'It\'s %weekday%. Write it at the top of the page.'], // NEW
    late: ['A teacher is never late. Everyone else is early.', 'Am I? Goodness. No. I\'m never late.'], // NEW
    skipping: ['I\'ll pretend I didn\'t hear that. Once.', 'Then I hope your mother has the telephone off the hook.'], // NEW
    broke: ['Then work hard, and the bill will be kind.', 'Credits follow percentiles. Mostly.'], // NEW
    beg: ['I have a gold sticker. That\'s my best offer.', 'Absolutely not. Ask nicely somewhere else.'], // NEW
    lost: ['The bronze man points at the walk. Turn round for the houses. Off you go.', 'Follow the lampposts, dear. They never wander.'], // NEW
    help: ['Of course. What\'s the question? Put your hand up. Well, go on.', 'Ask me properly and I\'ll answer properly.'], // NEW
    kind: ['Why, thank you. Manners! Someone raised you well.', 'That\'s very kind. Gold sticker for you.'], // NEW
    tired: ['Tired? A teacher is never tired. Only resting her eyes.', 'Twenty-nine children will do that.'], // NEW
    friend: ['I\'m your teacher. Well, someone\'s teacher. Not your friend.', 'Be friendly with everyone. Trust no face. That\'s the lesson.'], // NEW
    sad: ['Oh, dear heart. Breathe with me. In, out. You\'re doing fine.', 'It\'s alright. Even the best walkers have bad days. Take a minute.'], // NEW
    tellJoke: ['Very good! Very good. I may borrow that.', 'Ha! Oh, that\'s clever. Gold sticker.'], // NEW
    school: ['You should be IN school, at this hour.', 'We learn where to look. Then we learn not to look anywhere else.'], // NEW
    why: ['Because it\'s in the lesson plan.', 'Good question. Not one for today.'], // NEW
  },

  official: {
    greet: ['Good morning. Nothing to worry about.', 'Hello. Please, go on with your day. We\'re only walking.', 'Morning. Lovely weather for it.'], // NEW
    metAgain: ['We meet again. How nice.', 'Hello again. You get about, don\'t you?'], // NEW
    how: ['Very well. And you? Really, how are you?', 'Calm. It\'s our job to be calm.'], // NEW
    who: ['We work for the city. Same as everyone, really.', 'A civil servant. Here to serve.'], // NEW
    name: ['It\'s on file. Yours is too.', 'You can call me sir. What shall I call you? It\'s alright, I know.'], // NEW
    age: ['Old enough to be patient.', 'Why do you ask?'], // NEW
    doing: ['Walking. We do a lot of walking.', 'Seeing that the day goes smoothly.'], // NEW
    going: ['Wherever we\'re needed.', 'Oh, nowhere in particular. Where are you going?'], // NEW
    bag: ['Paperwork. There is always paperwork.', 'Forms. Would you like one? No? Perhaps later.'], // NEW
    baby: ['No. We don\'t bring family to work.', 'No children on duty. What a funny question.'], // NEW
    likeHere: ['Very much. Do you? I\'d like to know.', 'It\'s the safest city there is. Wouldn\'t you say?'], // NEW
    happy: ['Content. Are you happy? It matters to us.', 'Everyone is happy here. Aren\'t they?'], // NEW
    real: ['Very real. Is that a worry for you?', 'I\'m as real as the file with your name on it.'], // NEW
    joke: ['We\'re not here to be funny. But it\'s nice that you asked.', 'A joke. Hm. No. Do you know one?'], // NEW
    love: ['That\'s very kind. We\'ll make a note.', 'How warm. I\'ll put that down.'], // NEW
    rude: ['Noted.', 'There\'s no need for that. We\'re all friends here.'], // NEW
    bye: ['Have a good day. We\'ll be around.', 'Goodbye. Do keep to your day.'], // NEW
    come: ['Oh, you\'d rather we didn\'t come with you. Most people would.', 'Not today. Perhaps another time.'], // NEW
    time: ['%clock%. Plenty of day left.', 'It\'s %clock%. Where should you be at %clock%?'], // NEW
    day: ['%weekday%. A good day to do things properly.', 'It\'s %weekday%. You knew that.'], // NEW
    late: ['We\'re never late. We arrive when we arrive.', 'Not us. Are you?'], // NEW
    skipping: ['Really? Tell me more about that.', 'That\'s interesting. Shall we walk you there?'], // NEW
    broke: ['Work is available to everyone. The kiosk can help.', 'Money worries can be logged as a concern.'], // NEW
    beg: ['The city does not give credits on the street.', 'No. But I\'ll remember you asked.'], // NEW
    lost: ['Lost? We can walk you home. We know where you live.', 'Not lost, surely. Everyone here knows the way.'], // NEW
    help: ['Of course. That\'s what we\'re for. What\'s troubling you?', 'Tell me exactly what you need. Take your time.'], // NEW
    kind: ['Thank you. Standard issue.', 'How kind. We like courteous citizens.'], // NEW
    tired: ['We don\'t get tired. We take turns.', 'Do we? Then you\'ve been looking closely.'], // NEW
    friend: ['We\'re everybody\'s friend.', 'Of course. Friends tell each other things.'], // NEW
    sad: ['I\'m sorry to hear it. Go home and rest. Rest is very good for people.', 'That\'s alright. Everyone has hard days. Go somewhere quiet for a while.'], // NEW
    school: ['School is important. Very important. Why aren\'t you there?', 'Your school sends us its registers. Isn\'t that thorough?'], // NEW
    why: ['Why do you want to know why?', 'Good question. Why do you ask it?'], // NEW
    yes: ['Good. Good.', 'I thought so.'], // NEW
    no: ['No? Interesting.', 'Are you sure?'], // NEW
  },

  observer: {
    greet: ['Hi there! Lovely morning, isn\'t it?', 'Oh, hello! I was hoping someone would talk to me.', 'Hello, friend. You look like you\'ve got something on your mind.'], // NEW
    metAgain: ['You again! I hoped I\'d see you. How\'s your day been, really?', 'Twice! It\'s fate. Tell me everything.'], // NEW
    how: ['Wonderful! But how are YOU? Honestly.', 'Better now. You can tell me anything, you know.'], // NEW
    who: ['Just a neighbour. Someone who listens.', 'Nobody special. A friendly face. Ha, never trust one, right?'], // NEW
    name: ['Call me whatever you like! What\'s yours?', 'Oh, names. What do your friends call you?'], // NEW
    age: ['Old enough to be a good listener!', 'Ha! Guess. And then tell me about you.'], // NEW
    doing: ['Enjoying the morning. Talking to people. It\'s nice, talking.', 'Just waiting for a friend. You\'ll do!'], // NEW
    bag: ['Oh, just bits and bobs. What about yours? Anything interesting?', 'Notepad. For shopping lists. What\'s on your list?'], // NEW
    likeHere: ['I love it! Don\'t you? You can be honest with me.', 'It\'s wonderful. Though people do say things. What do you think?'], // NEW
    happy: ['So happy! Are you? You can say if you\'re not.', 'Very. Everything\'s perfect. Isn\'t it? Do you think it is?'], // NEW
    real: ['Ha! What a thought. Do you think people aren\'t? Tell me more.', 'Real as you. Do you ever wonder about things like that?'], // NEW
    joke: ['A joke! Okay. You first, though. What makes you laugh?', 'I love jokes. Especially ones about the walk. Do you know any?'], // NEW
    love: ['Aww! Then we can tell each other anything, can\'t we?', 'That\'s sweet. Friends share secrets, you know.'], // NEW
    rude: ['Oh! That\'s alright. You\'re upset. What\'s upsetting you?', 'Ha, fine. I like honesty. Be honest about other things too.'], // NEW
    bye: ['Bye! Come and find me if you want to talk. About anything.', 'See you soon. I\'m always around.'], // NEW
    come: ['I\'d love to! Where are we going? Anywhere secret?', 'Of course. I\'ll walk wherever you walk.'], // NEW
    time: ['It\'s %clock%! Aren\'t you meant to be somewhere?', '%clock%. Busy day? What have you been up to?'], // NEW
    late: ['Me? No. Are you? Where should you be?', 'Never! I\'m always exactly where I need to be.'], // NEW
    skipping: ['Ooh. I won\'t tell. Where are you going instead?', 'Rebel! I love it. Who else skips with you?'], // NEW
    broke: ['Oh no! Who do you think is to blame for that?', 'Money is so unfair, isn\'t it? Say what you really think.'], // NEW
    beg: ['Ha! No, but I\'ll buy you something warm if you tell me a secret.', 'Not on me. But I\'m a very good listener.'], // NEW
    lost: ['Lost? Me too, sometimes. In my head. Do you get that?', 'I\'ll walk you. And we can chat on the way.'], // NEW
    help: ['Anything! Is something bothering you? Something you\'ve seen?', 'That\'s what I\'m here for. What\'s on your mind?'], // NEW
    kind: ['Aw, thank you! You\'re very observant. What else have you noticed?', 'You noticed! You notice things, don\'t you?'], // NEW
    tired: ['Do I? Long night. Busy. What keeps YOU up?', 'Ha, you\'re sharp. Sharp eyes. What else do they see?'], // NEW
    friend: ['Yes! Best friends. Best friends tell each other everything.', 'I\'d love that. Who are your other friends?'], // NEW
    sad: ['Oh, no. Come here. Do you want to talk about it? Take your time.', 'I\'m sorry. That sounds hard. Sit with me a minute.'], // NEW
    school: ['How\'s school? Anyone saying anything odd there?', 'Do your friends at school talk about the walk much?'], // NEW
    why: ['Why indeed! Go on, why do YOU think?', 'Ooh, good question. What\'s your answer?'], // NEW
    yes: ['Yes! I knew it. Tell me more.', 'Go on, then.'], // NEW
    no: ['No? Really? You can tell me.', 'Not even a little?'], // NEW
  },
};

// --- Asked the same thing again: shorter, more irritated. ------------------------------------
export const AGAIN = {
  child: ['You asked that already! Are you a parrot?', 'Same answer. Duh.', 'I already SAID.'], // NEW
  student: ['You literally just asked me that.', 'Same answer as thirty seconds ago.', 'Are you okay? You keep asking that.'], // NEW
  adult: ['I just told you.', 'Same as a minute ago.', 'I\'ve answered that. Please.'], // NEW
  parent: ['I said, love. Already said.', 'Same as before, sweetheart. I\'m counting.'], // NEW
  elder: ['You asked. I answered. I\'m the one meant to be forgetful.', 'Again? Same answer. It keeps.'], // NEW
  worker: ['Told you once.', 'Same as before. I\'m busy.'], // NEW
  teacher: ['We covered this. Pay attention.', 'Asked and answered. Next question.'], // NEW
  official: ['You asked that already. Why does it matter so much?', 'Same answer. You seem very interested.'], // NEW
  observer: ['Ha, you asked! But go on, ask me something else. Anything.', 'Same answer! Ask me about something you\'re worried about.'], // NEW
};
// A third time, and the grown-ups walk off.
export const FED_UP = {
  child: ['I\'m going to play with someone who listens.', 'Bye. You\'re boring now.'], // NEW
  student: ['Okay, I\'m done. Bye.', 'You\'re broken. I\'m going.'], // NEW
  adult: ['I\'m going now.', 'I really have to go.'], // NEW
  parent: ['Come on, you lot. We\'re going.', 'Sorry, love, I have to get on.'], // NEW
  elder: ['I think I\'ll take my bench somewhere else.', 'Enough for one day.'], // NEW
  worker: ['Back to it. Mind the edges.', 'Right. Work.'], // NEW
  teacher: ['That will do. Off you go.', 'I have a class to find.'], // NEW
  official: ['We\'ll leave it there. For now.', 'That\'s enough for today.'], // NEW
  observer: ['I\'ll let you think. Find me when you want to really talk.', 'Okay! Later, friend.'], // NEW
};

// --- Questions nobody is meant to ask (src/game/dialogue.js FORBIDDEN) -----------------------
// first: they go pale (or very bright, when their mood is cheerful). leave: asked again, they go.
// report: a third time, they tell someone.
export const FORBIDDEN_LINES = {
  child: {
    first: ['Forty days lost, one rule found, sharp eyes keep us safe! Let\'s say it together!', 'That\'s a grown-up question. We don\'t do those.', 'Miss Hale says we don\'t look at the floor. We look at the details.'], // NEW
    cheerful: ['Everything is good! Everything is always good!', 'Want to see me hop on one leg? Watch!'], // NEW
    leave: ['I\'m going back to my line now.', 'I don\'t want to play this game. Bye.'], // NEW
    report: ['MISS HALE! The big kid is asking things!', 'I\'m telling a teacher. Teachers like knowing.'], // NEW
  },
  student: {
    first: ['Whoa. Don\'t. Not out loud.', 'Ha. Funny. Change the subject, quick.', 'Are you trying to get us both sent somewhere?'], // NEW
    cheerful: ['Ha! Everything\'s great. Isn\'t it great? It\'s great.', 'Seventy-second percentile and loving it! Next question.'], // NEW
    leave: ['Nope. I\'m going. Don\'t follow me.', 'I didn\'t hear any of that. Bye.'], // NEW
    report: ['Sorry. I have to tell someone. It\'s my family\'s bill too.', 'I\'m not losing my percentile over you. I\'m telling.'], // NEW
  },
  adult: {
    first: ['They go a bit pale. "I wouldn\'t know about that. Lovely day, isn\'t it?"', 'I keep my eyes down. You should too.', 'Don\'t ask people that. It worries them.'], // NEW
    cheerful: ['Oh, everything\'s perfect! Haven\'t you noticed how perfect it is?', 'I don\'t worry about things like that anymore. I feel wonderful.'], // NEW
    leave: ['I have to go. I really have to go.', 'I didn\'t hear that. I\'m going now.'], // NEW
    report: ['I\'m sorry. I have a family. I have to say something.', 'I\'m going to the kiosk. I\'m sorry. I am.'], // NEW
  },
  parent: {
    first: ['Not in front of the children. Please.', 'They pull the little one closer. "Let\'s talk about something else, love."', 'Shh. Small ears. Small ears repeat things.'], // NEW
    cheerful: ['Oh, everything\'s lovely! Isn\'t it lovely, kids? Say it\'s lovely.', 'We don\'t worry about anything in our house!'], // NEW
    leave: ['Come on, you lot. We\'re going. Now.', 'I can\'t. I\'ve got them to think of.'], // NEW
    report: ['I\'m sorry. I have to keep them safe. I have to tell someone.', 'You\'ll understand when you\'re older. I\'m telling.'], // NEW
  },
  elder: {
    first: ['Ah. I used to ask things like that. Then I stopped.', 'Hush. The lamppost has better ears than I do.', 'My memory isn\'t what it was. Isn\'t that lucky.'], // NEW
    cheerful: ['Everything was always like this. Always. Isn\'t that nice?', 'I don\'t remember anything different. Not a thing.'], // NEW
    leave: ['I\'m too old for this. Good day.', 'I\'ll move along now, slowly. Don\'t follow.'], // NEW
    report: ['I\'m sorry, young one. They\'d take my bench. I have to say.', 'I\'ve lived this long by telling. Forgive me.'], // NEW
  },
  worker: {
    first: ['Not my department. I just do the edges.', 'I don\'t ask about the tins. You shouldn\'t either.', 'Keep it down. The foreman hears everything.'], // NEW
    cheerful: ['Lovely colour, isn\'t it? Lovely colour.', 'It all looks smashing. I love my work.'], // NEW
    leave: ['I\'m moving to the other side. Don\'t follow.', 'Got a patch to finish. Away from you.'], // NEW
    report: ['Sorry, kid. It\'s my job or yours. I\'m telling the foreman.', 'I have to log that. It\'s on the sheet.'], // NEW
  },
  teacher: {
    first: ['We don\'t ask those questions. We focus on the details.', 'That isn\'t on the lesson plan. Let\'s keep to the plan.', 'Goodness. Where did you hear that?'], // NEW
    cheerful: ['What a wonderful city! Say it with me. What a wonderful city.', 'Everything is in its place. Isn\'t that marvellous?'], // NEW
    leave: ['I think this conversation is over.', 'I have a class to see to. Goodbye.'], // NEW
    report: ['I\'m afraid I have a duty. I\'ll have to pass that on.', 'This will need to go in a report. I am sorry.'], // NEW
  },
};
// Officials and observers love these questions.
export const WATCHERS = {
  official: ['Oh? Say that again for me?', 'That\'s interesting. Where did you hear that?', 'Go on. Who else thinks that?'], // NEW
  observer: ['Ooh. Say that again for me? I\'ve wondered too.', 'Really? You can tell me. Who else has noticed?', 'I knew it wasn\'t just me! Say more. Who told you?'], // NEW
  officialAgain: ['Thank you. That\'s all we needed.', 'We\'ll walk you home, I think.'], // NEW
  observerAgain: ['Thanks, friend. Really. That helps a lot.', 'You\'ve been very honest. I appreciate it. Truly.'], // NEW
};
// Somebody who trusts you, with nobody watching, lowers their voice. One small thing each, and
// none of them says what it means. `who` limits a line to some roles.
export const ADMISSIONS = [
  { who: ['child'], text: 'Quietly: "I counted the tiles by our door. Yesterday there were nine red. Today eleven."' }, // NEW
  { who: ['child'], text: 'Quietly: "My friend Pip sat next to me. Now there\'s a different boy. Miss Hale says he was always there."' }, // NEW
  { who: ['child'], text: 'Quietly: "My crayon was the same colour as the floor. Now it\'s lighter. I didn\'t use it."' }, // NEW
  { who: ['child'], text: 'Quietly: "The practice hallway sticker used to be blue. Everyone says gold. It was blue."' }, // NEW
  { who: ['child', 'student'], text: 'Quietly: "There\'s a song we used to sing at recess. Nobody remembers the end of it but me."' }, // NEW
  { who: ['student'], text: 'Low: "My desk had my initials scratched in it. Monday the desk was new. Same scratches. Wrong place."' }, // NEW
  { who: ['student'], text: 'Low: "My cousin\'s seat\'s still there in class. Nobody sits in it. Nobody says his name."' }, // NEW
  { who: ['student'], text: 'Low: "The bus goes out of town at six. I watched. It comes back in at six past. Same driver."' }, // NEW
  { who: ['student'], text: 'Low: "Somebody in my year writes things down. On paper. I\'m not saying who."' }, // NEW
  { who: ['adult', 'parent', 'worker'], text: 'Low: "There was a chair outside number twelve. For years. It went the same night as the curtains."' }, // NEW
  { who: ['adult', 'parent'], text: 'Low: "Our street had seventy-one doors when I moved in. I counted for something to do. It has sixty-eight."' }, // NEW
  { who: ['adult'], text: 'Low: "I wrote my walk score on the back of a carton once. Next morning, a new carton. Same shelf."' }, // NEW
  { who: ['adult'], text: 'Low: "My neighbour used to whistle on the stairs. Went to the Centre. Came back. Doesn\'t whistle. Smiles."' }, // NEW
  { who: ['adult', 'worker'], text: 'Low: "The trucks come at three. No lights on. I hear them reverse. Nobody ever unloads anything I can see."' }, // NEW
  { who: ['parent'], text: 'Low: "My little one asked why the floor was blushing. She\'s four. She hasn\'t asked since. I didn\'t tell her not to."' }, // NEW
  { who: ['parent'], text: 'Low: "They sent home a new photo for the class wall. Twenty-nine children. There were thirty."' }, // NEW
  { who: ['parent', 'adult'], text: 'Low: "Every bill has a line at the bottom that\'s blacked out. Every month a bit longer."' }, // NEW
  { who: ['elder'], text: 'Very quietly: "The doors had colours when I was a girl. Yellow, green. Yours is the last blue one."' }, // NEW
  { who: ['elder'], text: 'Very quietly: "The station clock stopped at twenty to eight. I was on the platform. The train didn\'t come in."' }, // NEW
  { who: ['elder'], text: 'Very quietly: "My sister had a letter from outside, once. Different stamp. They came for the letter. Only the letter."' }, // NEW
  { who: ['elder'], text: 'Very quietly: "The bronze man had a different face when they put him up. I was there. I clapped."' }, // NEW
  { who: ['elder', 'adult'], text: 'Very quietly: "There were trees where the lampposts are. Same spacing. Exactly the same."' }, // NEW
  { who: ['worker'], text: 'Low: "They count our tins out and they count them back in. I\'ve worked with money that got counted less."' }, // NEW
  { who: ['worker'], text: 'Low: "The gap in the wall was meant to close last week. It\'s wider. We\'re told to work on the other end."' }, // NEW
  { who: ['worker'], text: 'Low: "We took the curtains down at number twelve. Folded them. Somebody signed for them. Nobody I knew."' }, // NEW
  { who: ['teacher'], text: 'Very low: "I have a register from three years ago. Every name crossed out in the same pen. Not mine."' }, // NEW
  { who: ['teacher'], text: 'Very low: "We\'re told to stop the chant if a child asks what the forty days were. They never ask twice."' }, // NEW
  { who: ['teacher'], text: 'Very low: "The lesson plans used to have a page on the old station. Torn out. All the copies. Neatly."' }, // NEW
  { who: ['adult', 'worker', 'elder'], text: 'Low: "Somebody leaves a glass of water on Mr. Okafor\'s step every morning. It\'s gone by noon. Nobody\'s in."' }, // NEW
  { who: ['student', 'adult'], text: 'Low: "I hesitated on loop three, one morning, on purpose. They knew before I got home. Mom had the letter."' }, // NEW
];
// After somebody has admitted something, they will not do it twice.
export const SAID_ENOUGH = {
  child: ['Shh. I told you already. It\'s a secret now.', 'I\'m not saying it again. It\'s a secret.'], // NEW
  default: ['I\'ve said enough. More than enough.', 'Not again. Once was a lot.', 'Please. I\'ve told you what I know. Which is nothing.'], // NEW
};

// --- Being asked to come along, wait, or go somewhere (src/game/requests.js) ------------------
// %where% is a place's spoken name (PLACE_WORDS).
export const REQUEST_LINES = {
  child: {
    follows: ['Okay! Is it an adventure?', 'Okay, but walk slowly. My legs are short.'], // NEW
    waits: ['I\'ll wait here. I\'m good at waiting. I\'m the best.', 'Okay. I\'ll count. One... two...'], // NEW
    goes: ['Okay! See you at %where%!', 'Race you to %where%! No, I\'ll walk. Walking.'], // NEW
    leaves: ['Fine! I didn\'t like you anyway.', 'Okay. Bye.'], // NEW
    refuse: ['I can\'t. I have to stay with my line.', 'Miss Hale will notice. She always notices.'], // NEW
  },
  student: {
    follows: ['Fine. Anything\'s better than going home.', 'Okay. This had better be interesting.'], // NEW
    waits: ['Fine. Five minutes. I\'m counting.', 'Okay. Not because you said so.'], // NEW
    goes: ['Fine. %where%. Don\'t be late.', 'See you at %where%, then. Weirdo.'], // NEW
    leaves: ['Gladly.', 'Wow. Okay. Bye.'], // NEW
    refuse: ['Can\'t. If I\'m late again they phone my mom.', 'Not today. Not with that lamppost watching.'], // NEW
  },
  adult: {
    follows: ['Alright. Just for a bit.', 'Alright. You seem alright. Lead on.'], // NEW
    waits: ['Alright. Not long, mind.', 'I\'ll be here. I\'m usually here.'], // NEW
    goes: ['Alright. %where%. I\'ll see you there.', '%where%? Fine. It\'s on my way, sort of.'], // NEW
    leaves: ['Gladly.', 'Right. Sorry I spoke.'], // NEW
    refuse: ['I don\'t know you. I\'m not going anywhere with you.', 'No. Two of us walking together looks like a plan.'], // NEW
  },
  parent: {
    follows: ['Come on, kids, we\'re following the nice young person.', 'Alright. Slowly, though. Little legs.'], // NEW
    waits: ['We\'ll wait. We\'re always waiting for someone.', 'Alright, love. Not long, mind.'], // NEW
    goes: ['%where%? Alright. Come on, you lot.', 'We\'ll see you at %where%. Probably late.'], // NEW
    leaves: ['Alright, love. Come on, kids.', 'Fair enough. Bye now.'], // NEW
    refuse: ['Sorry, love. I\'ve got my hands full.', 'I can\'t drag them about after a stranger.'], // NEW
  },
  elder: {
    follows: ['Slowly, mind. I\'m coming.', 'Alright. You lead, I\'ll be along. Eventually.'], // NEW
    waits: ['Waiting\'s the one thing I\'m still good at.', 'I\'ll be right here. Where else.'], // NEW
    goes: ['%where%. I\'ll get there by teatime.', 'Off to %where%, then. Don\'t wait up.'], // NEW
    leaves: ['As you like. Go gently.', 'Very well. I\'ll sit somewhere quieter.'], // NEW
    refuse: ['These knees don\'t take orders from strangers.', 'At my age I go where I was going.'], // NEW
  },
  worker: {
    follows: ['Ten minutes. Then I\'m back on my patch.', 'Go on, then. Quick.'], // NEW
    waits: ['I\'m here till the whistle anyway.', 'Right. Here. Not going anywhere.'], // NEW
    goes: ['%where%. On my break. Fine.', 'See you at %where%. If the foreman asks, you didn\'t.'], // NEW
    leaves: ['Suits me.', 'Fine. Back to work.'], // NEW
    refuse: ['Can\'t leave my patch. They count the patches.', 'Not on the sheet. Sorry.'], // NEW
  },
  teacher: {
    follows: ['Very well. Single file, please.', 'Alright. Show me what\'s so important.'], // NEW
    waits: ['I\'ll wait. Don\'t dawdle.', 'Very well. I\'ll be here. Be quick.'], // NEW
    goes: ['%where%. Very well. Be punctual.', 'I\'ll meet you at %where%. On time, mind.'], // NEW
    leaves: ['Well! Very well.', 'Goodbye, then.'], // NEW
    refuse: ['A teacher doesn\'t follow pupils about.', 'I\'m on duty. Teachers are always on duty.'], // NEW
  },
  official: {
    leaves: ['Of course. We\'ll be around.', 'As you wish. We\'re never far.'], // NEW
    refuse: ['We walk where we walk.', 'That\'s not how this works. But thank you for asking.', 'We\'ll stay right here, thank you.'], // NEW
  },
  observer: {
    follows: ['Ooh, yes! Where are we going?', 'Lead the way! I love a secret walk.'], // NEW
    waits: ['I\'ll wait right here for you. Don\'t be long!', 'Of course! I\'ll be right here. Watching for you.'], // NEW
    goes: ['%where%! I\'ll be there. Who else is coming?', 'See you at %where%! I can\'t wait.'], // NEW
    leaves: ['Okay! I\'m always around if you change your mind.', 'Sure, sure. See you soon!'], // NEW
    refuse: ['Oh, I couldn\'t. Not right now. Later?'], // NEW
  },
};
// Places a request can name, as people say them.
export const PLACE_WORDS = {
  home: 'home', school: 'the school', square: 'the square', kiosk: 'the kiosk', walk: 'the walk', station: 'the old station', // NEW
  park: 'where the park was', work: 'work', centre: 'the Centre', bench: 'the bench', statue: 'the bronze man', wall: 'the wall', // NEW
};

// --- What they are carrying (about.carrying), asked "what's in the bag" ----------------------
export const CARRY = {
  stroller: ['The baby. Shh. Took nine laps to get her down.', 'A baby, and under the baby, the shopping. Don\'t tell her.'], // NEW
  shopping: ['Cartons. Six. All the same, and you still have to choose.', 'Dinner. It\'s a carton. It\'s always a carton.'], // NEW
  bag: ['My things. Nothing anyone would want.', 'Lunch and a form I haven\'t filled in.'], // NEW
  box: ['A delivery. Don\'t ask me what. It\'s light. It rattles a bit.', 'No idea. It\'s for the building by the park. They never open the door all the way.'], // NEW
  roller: ['A roller. Red on the end. Well. It\'s not red. It\'s the colour.', 'Paint roller. Tin\'s round the corner. No label.'], // NEW
  broom: ['A broom. For sweeping. That\'s the whole story.', 'This? It\'s for the bits nobody else sees.'], // NEW
  sheet: ['A form. Everyone\'s got a form.', 'The sheet. Tells me where to be. I do what it says.'], // NEW
  phone: ['My phone. It doesn\'t ring much. I hold it anyway.', 'Just my phone. Nothing on it.'], // NEW
  briefcase: ['Papers. Somebody else\'s. I carry them from one desk to another.', 'Work. It never stays at work.'], // NEW
  flowers: ['Flowers. For a neighbour. They\'re not answering, but they\'ll like them.', 'For someone. Don\'t ask who, I\'m still deciding.'], // NEW
  umbrella: ['An umbrella. Hasn\'t rained in years. I carry it in case.', 'In case. You never know.'], // NEW
};
// What anybody can see for themselves, asked about: the phone, the queue, whether they have a minute.
// Every line is NEW.
export const RIGHT_NOW = {
  phoneYes: ['I am, yes. It\'s home. They want to know when, and I keep saying soon.', 'Yes. One second. Not you, them. Go on.', 'I\'m on hold. There\'s music. It\'s the same four notes.'], // NEW
  phoneNo: ['On the phone? No. Who would I ring?', 'No. Both hands free, look.'], // NEW
  lineYes: ['It\'s the queue for the Daily Walk. I\'m not next.', 'The walk. One goes in, everybody shuffles up. That\'s the whole system.'], // NEW
  lineNext: ['It\'s the queue for the walk, and I\'m next. Don\'t wish me luck, it\'s unlucky.', 'For the walk. I\'m at the front. I was hoping somebody would push in.'], // NEW
  busYes: ['The bus. It comes when it comes.', 'For the bus. Ten minutes, it said. It said that ten minutes ago.'], // NEW
  lineNo: ['I\'m not in a queue. Am I in a queue?', 'No queue here. It\'s just me, standing.'], // NEW
  busyPhone: ['I\'m on a call, but go on. They\'re doing all the talking.', 'Half busy. This half can listen.'], // NEW
  busyLine: ['I\'m standing in a line. I\'ve never been less busy.', 'No. I\'ve got until the person in front moves.'], // NEW
  busyYes: ['A bit. I have to be somewhere. Quickly, though, what is it?', 'I am, sorry. One question. Then I\'m off.'], // NEW
  busyNo: ['Not really. What is it?', 'No, no. Go on.'], // NEW
};
// "Is that your baby?" from a parent who has none with them today.
export const NO_BABY = ['Not today. They\'re at school, counting things.', 'Mine are older. They don\'t let me push them anymore.']; // NEW

// --- Seen out when the player should be at school (about.truant) ---------------------------
export const TRUANT = {
  teacher: ['Shouldn\'t you be in a classroom right now? I know a register when I see one.', 'Out of school at this hour? Your teacher will have marked it.'], // NEW
  official: ['Good morning. No school today?', 'Hello. Isn\'t it a school day? Funny.'], // NEW
  parent: ['Shouldn\'t you be at school, love? Does your mom know?', 'School day, sweetheart. They phone the house, you know.'], // NEW
  elder: ['Playing truant? We used to call it that. Careful, they count it now.', 'Not at school? I won\'t ask. The lamppost might.'], // NEW
  observer: ['No school today? Ooh. What are you up to instead?', 'Out of class? I won\'t tell. Where are you off to?'], // NEW
};

// --- Didn't catch it: what each of them says to something they did not follow. --------------
// None of these may sound like a yes: nobody knows what was just said to them.
export const GENERIC = {
  child: ['What? Say it in little words.', 'I don\'t know that. Ask Miss Hale.', 'That\'s boring. Do you know the chant?', 'Huh? Do it again but slower.'], // NEW
  student: ['Sorry, I zoned out. What?', 'Is that a question? It didn\'t sound like one.', 'No idea what you mean. Try again, slower.', 'Cool story. I mean, what?'], // NEW
  adult: ['Sorry, I only heard half of that.', 'I don\'t really talk on the street. No offence.', 'Sorry? I wasn\'t listening. Long night.', 'I wouldn\'t know about that. I really wouldn\'t.'], // NEW
  parent: ['Sorry, love, someone was pulling my sleeve. What was that?', 'Hm? Sorry. Counting.', 'Say it again, sweetheart, I missed it.', 'I lost you there. Somebody dropped something.'], // NEW
  elder: ['Eh? Speak up, dear, the lampposts hum.', 'I didn\'t catch that. I don\'t catch much now.', 'Say that again, slower. I\'m not in a hurry.', 'Hm. I\'ll think about that. Ask me again later.'], // NEW
  worker: ['Didn\'t catch it. Rollers.', 'Say again? I had my head in a tin.', 'Not on the sheet, whatever that was.', 'Eh? I\'m working.'], // NEW
  teacher: ['Full sentences, please.', 'I didn\'t follow that. Try again, clearly.', 'Hands up and ask properly.', 'Pardon? Enunciate.'], // NEW
  official: ['Go on.', 'Take your time. I\'m listening.', 'Interesting. Say a little more.', 'I didn\'t quite follow. Again, for me?'], // NEW
  observer: ['Ooh, go on! Say more.', 'Sorry, say that again? I want to get it right.', 'Hm! Tell me more about that.', 'Interesting. What makes you say so?'], // NEW
};
