// The animals of the city: what petting one says. Everything here is new writing, to be checked
// against the world bible. {name} is what is on the dog's tag.

export const ANIMALS = {
  dog: 'Pet the dog', // NEW
  cat: 'Pet the cat', // NEW
  names: ['Biscuit', 'Button', 'Major', 'Pepper', 'Crumb', 'Tuesday', 'Gravy', 'Socks', 'Admiral', 'Noodle', 'Duchess', 'Soup'], // NEW
  dogLines: [
    'The tag says {name}. The tail says the rest.', // NEW
    '{name} leans on your leg with the whole dog.', // NEW
    '{name} sits without being asked, in case that is worth something.', // NEW
    '{name} licks your hand. Nobody has asked {name} for a score.', // NEW
    '{name} looks you in the eye. Not many people here do.', // NEW
    '{name} would like you to know there was a squirrel.', // NEW
  ],
  catLines: [
    'It allows this.', // NEW
    'It purrs, then looks past you, as if it never did.', // NEW
    'It pushes its head into your hand, once. That was your turn.', // NEW
  ],
  // The one on the poster (src/data/cityToys.js: CAT MISSING).
  greyLines: [
    'Grey. You say a few names. It answers to nothing.', // NEW
    'There is a poster about this cat. The cat does not look missing.', // NEW
  ],
};
