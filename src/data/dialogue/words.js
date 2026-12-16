// Words the game listens for in what the player typed, when several characters listen for the
// same ones. Nobody says any of these: what people answer is in their own files.

// How the player may put a question about the officials of the city: two at a time, long grey
// coats, never in a hurry. (Everyone has their own lines about them, under `officials` in their
// own file. Nobody says what happens to the people they stop.)
export const OFFICIAL_WORDS = [
  'grey coats', 'gray coats', 'people in grey', 'people in gray', 'two in grey', 'two in gray', 'men in grey', 'men in gray',
  'grey people', 'gray people', 'those two', 'these two', 'two people', 'with the list', 'with a list',
  'official', 'officer', 'police', 'cop', 'feds', 'agent', 'security', 'guard', 'arrest',
  'catch me', 'caught me', 'get caught', 'got caught', 'getting caught', 'coming for me', 'come for me', 'following me', 'chasing me',
  'they take people', 'they take you', 'they take him', 'they take them', 'they do to people', 'they do to you', 'run from them', 'hide from them',
];
// The same with one coat, for everybody but the second graders: to them "a man in a grey coat"
// is the man in the hallway.
export const ANY_OFFICIAL = [...OFFICIAL_WORDS, 'grey coat', 'gray coat'];

// The same for the man who walks past on every lap of the hallway, who also wears a grey coat:
// one of COAT_WORDS and one of HALLWAY_WORDS together. And for "are you one of them?".
export const COAT_WORDS = ['grey coat', 'gray coat', 'the man', 'a man', 'that man', 'the guy', 'a guy', 'that guy', 'somebody', 'someone'];
export const HALLWAY_WORDS = ['hallway', 'corridor', 'loop', 'in the walk', 'on the walk', 'on my walk', 'walks past', 'walking past', 'passes me', 'walks by'];
// What the model is told "they" and "him" mean, when that is what the player asked about. NEW.
export const OFFICIALS_ARE = 'the officials: two people in long grey coats who work for the city. They walk the streets together with a list, calm and polite, and never in a hurry. People do not know what the list is for';
export const THE_WALKER_IS = 'the man in a grey coat who walks past you, the other way, on every lap of the hallway. He never looks up. Nobody knows who he is';
export const ARE_YOU_ONE = [
  'you a cop', 'you the cops', 'you a police', 'you the police', 'you police', 'you an officer', 'you an official', 'you an agent',
  'you a guard', 'you a spy', 'you security', 'you undercover', 'you with them', 'you one of them', 'you working for them', 'you work for them', 'you a snitch', 'you an informant',
];
