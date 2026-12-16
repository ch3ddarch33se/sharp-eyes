// What a person looks like today: the same body every day, other clothes, other things in their
// hands. Pure: the same numbers always give the same look.
//   lookFor({ seed, role, errand, day }) -> options for crowd.add() and person.dress()

const SKINS = ['#f2d3bd', '#e3b795', '#c98f66', '#a56d45', '#7d4e30', '#543322'];
const COATS = ['#4a4f58', '#5b5f5a', '#6b6660', '#3f4d63', '#70757a', '#58504a'];

const mix = (a, b) => {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
const of = (list, r) => list[Math.floor(r * list.length) % list.length];

export function lookFor({ seed = 0, role = 'adult', day = 1 } = {}) {
  const child = role === 'child';
  return {
    height: child ? 1.1 + mix(seed, 1) * 0.25 : 1.5 + mix(seed, 1) * 0.4,
    skin: of(SKINS, mix(seed, 2)),
    coat: of(COATS, mix(seed, 100 + day)),
  };
}
