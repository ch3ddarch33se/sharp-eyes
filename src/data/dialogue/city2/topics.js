// The ordinary things people type, and the words that find them. Each character in city2/ writes
// only lines; build() turns them into the shape every character file has (src/game/dialogue.js):
// their own groups first (`first`), then these topics in this order, so the earlier and more
// particular topic wins ("the man in the red scarf" is the scarf, not the colour red).
// Nobody says any of these words: what people answer is in their own files.

import { ANY_OFFICIAL } from '../words.js';

export const TOPICS = [
  ['okafor', ['okafor', 'number twelve', 'the man across', 'missing neighbour', 'neighbour who']],
  ['curtains', ['curtain', 'blind', 'window']],
  ['statue', ['statue', 'bronze', 'plaque', 'pointing', 'chant', 'hero', 'square']],
  ['greycoats', ANY_OFFICIAL],
  ['wall', ['wall', 'gap']],
  ['leaving', ['leave', 'leaving', 'escape', 'get out', 'outside', 'other side', 'beyond', 'somewhere else']],
  ['walk', ['walk', 'hallway', 'corridor', 'loop', 'wristband', 'ding']],
  ['tiles', ['tile', 'crosswalk', 'red', 'pink', 'colour', 'color', 'paint', 'redder']],
  ['percentile', ['percentile', 'score', 'rank', 'cutoff', 'tax', 'bill', 'bottom five']],
  ['money', ['money', 'credit', 'cash', 'afford', 'spare', 'price', 'cost', 'pay', 'expensive', 'cheap']],
  ['food', ['food', 'eat', 'hungry', 'lunch', 'dinner', 'breakfast', 'carton', 'apple', 'bread', 'coffee', 'tea', 'soup']],
  ['family', ['family', 'husband', 'wife', 'children', 'kids', 'mother', 'father', 'mum', 'mom', 'dad', 'married', 'son', 'daughter', 'parents']],
  ['friend', ['friend', 'lonely', 'alone', 'mate']],
  ['love', ['love', 'crush', 'marry', 'kiss', 'sweetheart', 'romance', 'go on a date']],
  ['school', ['school', 'class', 'teacher', 'lesson', 'homework', 'eastgate']],
  ['job', ['job', 'work', 'what do you do', 'shift', 'career', 'boss']],
  ['weather', ['weather', 'rain', 'sunny', 'cold', 'sky', 'wind', 'cloud', 'warm', 'snow']],
  ['jokes', ['joke', 'funny', 'laugh']],
  ['age', ['how old', 'your age', 'age', 'born', 'birthday']],
  ['bored', ['bored', 'boring', 'nothing to do', 'dull']],
  ['help', ['help', 'advice', 'what should i do', 'what do i do', 'stuck']],
  ['name', ['your name', 'name', 'called']],
  ['who', ['who are you', 'yourself', 'about you', 'who is this', 'where are you from']],
  ['how', ['how are you', 'how you doing', 'how is it going', 'you ok', 'you alright', 'how have you been', 'how is your day']],
  ['hello', ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 'morning', 'evening', 'greetings']],
  ['bye', ['bye', 'goodbye', 'see you', 'got to go', 'farewell', 'good night']],
];

// The kinds of small talk src/game/dialogue.js recognises before it looks at groups, and the
// topic whose lines the character answers them with (their own voice instead of anyone's).
export const INTENT_TOPIC = {
  greet: 'hello', how: 'how', who: 'who', name: 'name', age: 'age', joke: 'jokes', love: 'love', help: 'help',
  beg: 'money', broke: 'money', friend: 'friend', school: 'school', work: 'job', weather: 'weather', bye: 'bye',
};

// A group's keywords, without any that one of the character's own groups already listens for.
const without = (keywords, taken) => keywords.filter((k) => !taken.has(k));

function groupsOf(first = [], topics = {}, skip = []) {
  const taken = new Set([...first.flatMap((g) => g.keywords), ...skip]);
  const out = first.map((g) => ({ id: g.id, keywords: g.keywords, ...(g.also ? { also: g.also } : {}), lines: g.lines }));
  for (const [id, keywords] of TOPICS) {
    if (!Array.isArray(topics[id])) continue;
    out.push({ id, keywords: without(keywords, taken), lines: topics[id] });
  }
  return out;
}

// One character, from its file in city2/, in the shape src/game/dialogue.js reads.
export function build(spec) {
  const groups = groupsOf(spec.first, spec.topics, spec.skip);
  const says = {};
  for (const [intent, topic] of Object.entries(INTENT_TOPIC)) if (Array.isArray(spec.topics[topic])) says[intent] = spec.topics[topic];
  Object.assign(says, spec.says || {});
  const places = {};
  for (const [name, p] of Object.entries(spec.places || {})) {
    places[name] = { ...p, ...(p.first ? { groups: groupsOf(p.first, {}) } : {}) };
    delete places[name].first;
  }
  return {
    id: spec.id,
    name: spec.name,
    role: spec.role || 'adult',
    forbidden: 'own', // answers what nobody asks in their own words first; asked again, they go
    hint: spec.hint,
    greeting: spec.greeting,
    metAgain: spec.metAgain,
    groups,
    says,
    generic: spec.generic,
    goodbye: spec.goodbye,
    places,
  };
}
