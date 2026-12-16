// How calm the player is: 0 (awake) to 100 (content, and that is the end of it). The Civic
// Comfort carts sell it by the piece; ordinary food, and nights without a voice by the bed,
// take some of it away again. Pure: src/ui/things.js uses the things, src/main.js shows it.

export const CALM_MAX = 100;
const NIGHT = 18; // how much a night takes away
const VOICE = 16; // or adds, with the bedside voice in the house
const WATCHED = { coat: 0.6 }; // how much of a suspicion still counts with the badge on

export function createComfort({ steps = [] } = {}) {
  let calm = 0;
  let told = 0; // how many of `steps` have been said
  const worn = new Map(); // place -> item id

  function soothe(n) {
    calm = Math.max(0, Math.min(CALM_MAX, calm + (Number(n) || 0)));
    // Coming back down, each can be said again.
    while (told > 0 && calm < steps[told - 1].at - 12) told -= 1;
    let text = '';
    while (told < steps.length && calm >= steps[told].at) text = steps[told++].text;
    return { calm, text, content: calm >= CALM_MAX };
  }

  return {
    get calm() {
      return calm;
    },
    soothe,
    wearing: (place) => worn.has(place),
    isWorn: (id) => [...worn.values()].includes(id),
    // Put on, or taken off if it was on. -> whether it is on now
    toggle(place, id) {
      const on = worn.get(place) !== id;
      if (on) worn.set(place, id);
      else worn.delete(place);
      return on;
    },
    // What a suspicion of `n` comes to: people nod at the badge.
    noticed: (n) => (n > 0 && worn.has('coat') ? n * WATCHED.coat : n),
    night: (voice = false) => soothe(voice ? VOICE : -NIGHT),
    reset() {
      calm = 0;
      told = 0;
      worn.clear();
    },
  };
}
