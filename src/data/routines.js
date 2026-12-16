// Who the people in the street are, and what they are out doing. Three things read this: the
// crowd (where they go), the hand-written replies (what they say about it) and the model's
// instructions (what it is told about the person it is playing). Every line is NEW: for the
// author to review.
//
// The browser sends the model's server only an id from these lists, never words of its own.

// `is` is told to the model. `label` is what the player sees on the "Talk to" prompt.
export const ROLES = {
  child: { label: 'Child', is: 'You are a child of about eight, at Eastgate Elementary. Blunt, cheerful, easily bored. You repeat what your teacher says.' },
  student: { label: 'Student', is: 'You are sixteen, in the top class at school. Bored, quick, a bit sarcastic. You compare percentiles with everyone.' },
  adult: { label: 'Citizen', is: 'You are an ordinary working adult, tired, eyes down, polite and in a hurry.' },
  parent: { label: 'Parent', is: 'You are a parent with small children. Kind, distracted, always counting heads.' },
  elder: { label: 'Elder', is: 'You are old. You are slow, dry and patient, and you remember the street when the doors had colours, though you stop yourself when you say so.' },
  worker: { label: 'Worker', is: 'You are a city worker in pale overalls. You were told what to do, not why. You do not ask.' },
  teacher: { label: 'Teacher', is: 'You are a teacher at Eastgate Elementary. Bright, precise, always half watching your class.' },
  official: { label: 'Official', is: 'You work for the city. Grey coat. Calm, courteous, in no hurry at all. You ask more than you answer.' },
  // Undercover: to the player they look and sound like anybody else, only a little too friendly.
  observer: { label: 'Citizen', is: 'You seem like an ordinary friendly citizen. You are a little too interested in what the other person thinks of the walk and the new building, and you say they can tell you anything. Never admit that you watch people for the city.' },
};

// `doing` is told to the model. `say` is what they answer when asked what they are up to or
// where they are going (the hand-written replies use it, with or without a model).
export const ERRANDS = {
  school_go: { doing: 'You are on your way to school. The bell is at nine.', say: ['School. Same as you, I thought.', 'To school. If I run I\'m early, and if I\'m early I have to help.'] },
  school_run: { doing: 'You are walking your child to school.', say: ['Dropping this one at school. Then work. Then this one again.', 'School, before the bell. We have a system. The system is shouting.'] },
  school_home: { doing: 'School has let out and you are on your way home.', say: ['Home. I have to do my walk again in my head before dinner.', 'School\'s done. Home, the long way, if nobody asks.'] },
  play: { doing: 'It is recess and you are playing.', say: ['We\'re playing Spot It. You\'re it. You were it already.', 'Recess! It\'s eleven minutes. It used to be fifteen.'] },
  chant: { doing: 'You are chanting in the square with your class.', say: ['We\'re doing the chant. You\'re allowed to join in.', 'Our class has the square till twelve.'] },
  walk_go: { doing: 'You are on your way to do your Daily Walk.', say: ['My walk. I like to get it over with.', 'To the walk. Don\'t talk to me about it, I\'m trying to keep loop zero clear.'] },
  queue: { doing: 'You are standing in the queue outside the hallway, waiting for your turn to go in and do your Daily Walk.', say: ['In there. The Daily Walk. When the queue moves.', 'I\'m in the queue for the walk. It goes down one at a time.', 'Nowhere, for now. In, when it\'s my turn.'] }, // NEW
  walk_back: { doing: 'You have just finished your Daily Walk and you are going home.', say: ['Just out. Eight clean. Nine, if you count the one I don\'t count.', 'Home. I\'ve done mine. My legs haven\'t stopped yet.'] },
  work_go: { doing: 'You are on your way to work.', say: ['Work. The long grey one. No, the other long grey one.', 'Work. I do forms. Forms about forms, mostly.'] },
  work_home: { doing: 'Work is over and you are on your way home.', say: ['Home. Shoes off. That\'s the whole plan.', 'Finished. I\'d tell you what I did, but I filed it.'] },
  shop_go: { doing: 'You are going to fetch the household\'s meal cartons.', say: ['Cartons. They\'re all the same, but you still have to choose.', 'Shopping. If I\'m quick there\'s one without a dent.'] },
  shop_home: { doing: 'You are carrying the shopping home.', say: ['Taking this home before my arms come off.', 'Home with the cartons. Six. One each, and one for if somebody visits. Nobody visits.'] },
  stroller: { doing: 'You are pushing the stroller round the block until the baby sleeps.', say: ['Round the block until this one sleeps. Lap nine.', 'Shh. Keep walking with me if you want to talk.'] },
  dog_walk: { doing: 'You are walking your dog round the square. The dog is beside you on a lead.', say: ['Twice round, then home. That\'s the dog\'s rule, not mine.', 'You can pet the dog. The dog\'s the friendly one.'] }, // NEW
  kiosk: { doing: 'You are going to the kiosk in the square to check your household\'s contribution.', say: ['To the kiosk. It knows what I owe before I do.', 'I want to see our number. Then I want to sit down.'] },
  visit: { doing: 'You are taking something to a neighbour who has not been seen for a few days.', say: ['Taking soup round to somebody. They haven\'t answered. I expect they\'re resting.', 'Visiting. Third time this week. Nobody\'s in.'] },
  deliver: { doing: 'You are delivering a box. You do not know what is in it.', say: ['Delivery. Don\'t ask me what. It\'s light.', 'It goes to the building by the park. They never open the door the whole way.'] },
  sit: { doing: 'You have sat down for five minutes.', say: ['Nowhere. I\'m sitting. It\'s still allowed.', 'Five minutes. Then up again.'] },
  bus: { doing: 'You are waiting for the bus.', say: ['Waiting for the bus.', 'The bus. It always comes back. That\'s what I like about it.'] },
  vendor: { doing: 'You are behind a Civic Comfort cart, selling approved things that make people feel better: calm tablets, soft glasses, The Good News. You use them all yourself. You are very kind, you mean it, and you have not worried about anything for years. You would like them to buy something.', say: ['Looking after people. It\'s hardly work at all.', 'I\'m here all day. I\'ve been here all day for years, I think.'] }, // NEW
  sweep: { doing: 'You are sweeping the street.', say: ['Sweeping. It\'s clean already. That\'s how you can tell I was here.', 'This side, then that side. Then somebody walks on it.'] },
  paint: { doing: 'You are painting. You were given the tins without labels.', say: ['Painting. Don\'t lean on anything.', 'Touching up. They send the tins. I just do the edges.'] },
  build: { doing: 'You are working on the site at the edge of the city.', say: ['Putting a wall up. It goes up faster than you\'d think.', 'We were told to finish the gap last week. And the week before.'] },
  chat: { doing: 'You are standing about with one or two people you know, chatting.', say: ['Just talking. About nothing. You can ask anyone.', 'We were saying how nice the light is.'] },
  evening: { doing: 'You are out for a little air before it gets dark.', say: ['Out for some air before the lamps come on.', 'Once round the square, then in. I like to be in.'] },
  late: { doing: 'You are late and almost running.', say: ['Late! I\'m late. Sorry. Late.', 'Can\'t stop. I\'ve been late twice this month.'] },
  watch: { doing: 'You are standing about, watching the street, as if you were waiting for somebody.', say: ['Oh, nothing. Enjoying the morning. How are you finding everything?', 'Waiting for a friend. You look like you want to talk about something.'] },
  school_drop: { doing: 'You have just left your child at the school gate and you are walking home.', say: ['Dropped off. Waved. Nobody waved back. That\'s normal now.', 'Home, then out again. The day is mostly in between.'] }, // NEW
  follow: { doing: 'You are walking along with the person you were just talking to, because they asked.', say: ['I\'m coming. Don\'t walk so fast, it looks odd.', 'Just going your way. It happens to be my way.'] }, // NEW
  wait: { doing: 'You were asked to wait here, so you are waiting.', say: ['I\'m waiting. You asked me to. I\'m good at it.', 'Still here. Standing still is allowed, I checked.'] }, // NEW
  patrol: { doing: 'It is after curfew and you are walking the streets, looking for anyone who is out.', say: ['It is late. You should be indoors.', 'We are only walking. Walk with us.'] }, // NEW
  escort: { doing: 'You are seeing that somebody does their Daily Walk.', say: ['We\'re just walking the same way as you.', 'After you. We insist.'] },
};
