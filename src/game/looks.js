// What a person looks like today: the same body every day, other clothes, other things in their
// hands. Pure and cheap: the same numbers always give the same look, and nothing is random.
//   lookFor({ seed, role, errand, day }) -> options for crowd.add(), person.dress() and makePerson()
//
// The body (skin, face, hair, height, build) comes from `seed` alone. Clothes come from a small
// wardrobe of the person's own, worn by `day`; what is carried comes from `errand` (the ids in
// src/data/routines.js). The city is muted: greys, blues, greens, browns, ochres. No red at all:
// in this town red means something, and only the man with the scarf wears it.
import { isWorkday } from './week.js';

// Fourteen skin tones, evenly spaced from very light to very deep.
export const SKINS = ['#f7e1d3', '#efd1bc', '#e6c1a6', '#dbb192', '#cfa07e', '#c18f6b', '#b07d59', '#9e6c4a', '#8b5c3e', '#784d33', '#663f2a', '#553422', '#452a1b', '#382216'];
const HAIR_DARK = ['#1c1a19', '#24201d', '#2f2621', '#3b2e25'];
const HAIR_LIGHT = ['#54412f', '#6e5638', '#8f7650', '#b39a68', '#c9b285', '#7a6e62'];
const HAIR_OLD = ['#8d8a86', '#a6a39e', '#c4c2bc', '#dcdad4', '#5f5c59'];
const STYLES = {
  child: ['short', 'short', 'curls', 'afro', 'long', 'bob', 'ponytail', 'braids', 'bun', 'buzz'],
  young: ['short', 'buzz', 'curls', 'afro', 'long', 'bob', 'ponytail', 'bun', 'braids', 'short', 'long'],
  adult: ['short', 'short', 'buzz', 'curls', 'afro', 'long', 'bob', 'ponytail', 'bun', 'braids', 'bald'],
  elder: ['short', 'short', 'bald', 'bun', 'bob', 'buzz', 'curls', 'bald'],
};
const SHORT = ['short', 'buzz', 'bald', 'curls', 'afro'];

// Clothes.
const TOPS = ['#5d636b', '#6f747a', '#4b5361', '#3f4d63', '#56677a', '#5c6b5a', '#4f5e4a', '#6b6a4f', '#7a6a52', '#5e4e40', '#8a7a5c', '#9a8350', '#7d8a8c', '#3e4448', '#8c8a84', '#a7a59e', '#566b70', '#6c6478'];
const PANTS = ['#3e4146', '#34373b', '#45474a', '#2f3540', '#4a4b47', '#50524f', '#5b5144', '#4b4f3e', '#62605a', '#2a2c2f'];
const TIGHTS = ['#2f3136', '#3a3c42', '#4a4744', '#55524e'];
const SHOES = ['#2b2d30', '#38352f', '#25282b', '#3d3f42', '#4a3c30', '#5a5650'];
const KIDS_SHOES = ['#2b2d30', '#e3e1da', '#3f4d63', '#4a3c30'];
const WOOL = ['#5f6f7d', '#7a8a7a', '#a39a84', '#4e5a6e', '#8a7d6a', '#6d6a78', '#c2b79a', '#3f4a44', '#9a8350', '#6b7a60'];
const GEAR = ['#5a5650', '#4a4136', '#2e2c2a', '#6b6252', '#3f4a55', '#7a7466', '#8f8670', '#51584a'];
const FRAMES = ['#1f2124', '#3a342e', '#8a8e92', '#5a4a3a'];
const UNIFORM = { coat: '#6e7276', pants: '#45484c' };
const BADGE = { child: '#c9a640', student: '#3f6fa0' }; // the elementary school's, the upper school's
const OVERALLS = { pants: '#c9c4b8', shirt: ['#8c8a84', '#7d8a8c', '#a7a59e'] };
const OFFICIAL = { coat: '#7c7f82', pants: '#45474a', hat: '#5d5f61' };
// The odd stubborn bright thing: about one person in fifty a day.
const BRIGHT = { raincoat: '#e2bd1e', umbrella: '#2f7fd0', scarf: '#3fa04a', ball: '#e2bd1e' };

// What each errand has in its hands; one is chosen by the day. 'none' carries nothing.
const CARRY = {
  school_go: ['none', 'lunchbox', 'book', 'phone', 'none'],
  school_run: ['bag', 'none', 'cup', 'lunchbox', 'stroller'],
  school_home: ['none', 'ball', 'book', 'phone', 'lunchbox'],
  play: ['ball', 'none', 'none'],
  chant: ['none'],
  walk_go: ['none', 'cup', 'umbrella', 'phone', 'none'],
  walk_back: ['none', 'cup', 'phone', 'umbrella', 'bag'],
  work_go: ['briefcase', 'cup', 'umbrella', 'bag', 'phone', 'book'],
  work_home: ['briefcase', 'bag', 'phone', 'umbrella', 'none'],
  shop_go: ['none', 'bag', 'umbrella', 'phone'],
  shop_home: ['bags', 'bag', 'bags', 'box'],
  stroller: ['stroller'],
  kiosk: ['none', 'clipboard', 'sheet', 'bag'],
  visit: ['flowers', 'lunchbox', 'flowers', 'bag'],
  deliver: ['box'],
  sit: ['sheet', 'book', 'cup', 'none'],
  bus: ['suitcase', 'bag', 'umbrella', 'suitcase'],
  sweep: ['broom'],
  paint: ['roller'],
  build: ['toolbox'],
  chat: ['cup', 'none', 'bag', 'none'],
  evening: ['none', 'umbrella', 'none', 'cup'],
  late: ['briefcase', 'phone', 'bag', 'none'],
  watch: ['sheet', 'cup', 'phone', 'none'],
  escort: ['clipboard', 'none'],
};
// When the errand gives nothing, what the role sometimes has anyway.
const ROLE_CARRY = {
  child: ['none', 'ball', 'none', 'lunchbox'],
  student: ['phone', 'none', 'book', 'none'],
  adult: ['none', 'bag', 'phone', 'cup', 'none', 'umbrella'],
  parent: ['bag', 'stroller', 'none', 'bags'],
  elder: ['cane', 'cane', 'bag', 'none', 'flowers'],
  worker: ['toolbox', 'none', 'cup'],
  teacher: ['book', 'clipboard', 'cup', 'bag'],
  official: ['clipboard', 'none'],
  observer: ['sheet', 'cup', 'none', 'phone'],
};

// A number in [0, 1) from two integers: the same pair always gives the same number.
export function mix(a, b) {
  let h = (Math.imul(a | 0, 0x9e3779b1) + Math.imul((b | 0) ^ 0x7f4a7c15, 0x85ebca6b)) | 0;
  // Stir well, so neighbouring seeds look nothing alike (murmur3's finish).
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const of = (list, r) => list[Math.floor(r * list.length) % list.length];
const between = (lo, hi, r) => lo + (hi - lo) * r;
const whole = (v, def) => (Number.isFinite(v) ? Math.floor(v) : def);

const HEIGHTS = { child: [1.05, 1.4], student: [1.5, 1.82], elder: [1.45, 1.75], adult: [1.5, 2.0] };
const ageOf = (role) => (role === 'child' ? 'child' : role === 'student' ? 'student' : role === 'elder' ? 'elder' : 'adult');

// The body: the same for ever.
function bodyOf(seed, age) {
  const r = (k) => mix(seed, k);
  const [lo, hi] = HEIGHTS[age];
  // Two draws averaged: most people near the middle, a few very short or very tall.
  const height = Math.round(between(lo, hi, (r(1) + r(2)) / 2) * 100) / 100;
  const skinI = Math.floor(r(3) * SKINS.length);
  const deep = skinI >= 7;
  let hair;
  if (age === 'elder') hair = of(HAIR_OLD, r(4));
  else if (age === 'adult' && r(5) < 0.12) hair = of(HAIR_OLD, r(4));
  else hair = deep || r(6) < 0.45 ? of(HAIR_DARK, r(4)) : of(HAIR_LIGHT, r(4));
  const styles = STYLES[age === 'student' ? 'young' : age];
  const grown = age === 'adult' || age === 'elder';
  const covered = age !== 'child' && r(7) < 0.11; // wears a headscarf every day
  const hairStyle = covered ? 'headscarf' : of(styles, r(8));
  return {
    height,
    build: Math.round(r(9) * 100) / 100,
    stoop: age === 'elder' ? Math.round(between(0.5, 1, r(10)) * 100) / 100 : 0,
    skin: SKINS[skinI],
    hair,
    hairStyle,
    scarfColour: of(WOOL, r(11)),
    beard: grown && SHORT.includes(hairStyle) && r(12) < 0.3,
    glasses: r(13) < (age === 'child' ? 0.08 : age === 'elder' ? 0.4 : 0.18) ? of(FRAMES, r(14)) : null,
    skirts: r(15) < 0.4, // some people wear skirts and dresses
  };
}

// Clothes for today, from a wardrobe of three colours and a few kinds of top of their own.
function clothesOf(seed, age, role, day, body) {
  const r = (k) => mix(seed, day * 977 + k);
  const own = (k, list) => of(list, mix(seed, 300 + k)); // part of their wardrobe, every day
  const school = (age === 'child' || age === 'student') && isWorkday(day);
  const c = { hat: null, hatStyle: 'hat', scarf: null, skirt: null, badge: null, bag: null };
  if (role === 'official') {
    Object.assign(c, { top: 'long', coat: OFFICIAL.coat, pants: OFFICIAL.pants, hat: OFFICIAL.hat });
  } else if (role === 'worker') {
    Object.assign(c, { top: 'overalls', coat: of(OVERALLS.shirt, r(1)), pants: OVERALLS.pants, hat: r(2) < 0.5 ? '#e4e1d8' : null, hatStyle: 'cap' });
  } else if (school) {
    Object.assign(c, { top: 'uniform', coat: UNIFORM.coat, pants: UNIFORM.pants, badge: BADGE[age] });
    if (body.skirts) c.skirt = UNIFORM.pants;
  } else {
    const kinds =
      age === 'child' || age === 'student'
        ? ['hoodie', 'jacket', 'sweater', 'coat', 'hoodie']
        : age === 'elder'
          ? ['coat', 'long', 'sweater', 'coat', 'jacket']
          : ['coat', 'jacket', 'sweater', 'long', 'hoodie', 'coat', 'jacket'];
    const tops = [own(1, kinds), own(2, kinds), own(3, kinds)];
    const colours = [own(4, TOPS), own(5, TOPS), own(6, TOPS)];
    const i = Math.floor(r(1) * 3);
    c.top = tops[i];
    c.coat = colours[(i + Math.floor(r(2) * 2)) % 3];
    c.pants = own(7, PANTS);
    if (body.skirts && r(3) < 0.7) {
      if (r(4) < 0.4 && c.top !== 'long' && c.top !== 'coat') c.top = 'dress';
      else c.skirt = colours[(i + 1) % 3];
    }
  }
  if (c.top === 'dress' || c.skirt) c.pants = of(TIGHTS, r(5));
  // Hats and scarves on some days; never over big hair, a bun or a headscarf.
  const bigHair = ['afro', 'bun', 'curls', 'headscarf'].includes(body.hairStyle);
  if (!c.hat && !bigHair && role !== 'teacher' && r(6) < (age === 'elder' ? 0.55 : 0.22)) {
    c.hat = own(8, WOOL);
    c.hatStyle = age === 'elder' ? 'hat' : of(['beanie', 'cap', 'hat', 'beanie'], r(7));
  }
  if (role !== 'official' && r(8) < 0.25) c.scarf = body.scarfColour;
  c.shoes = age === 'child' ? own(9, KIDS_SHOES) : own(9, SHOES);
  return c;
}

// What is in their hands today, from the errand, or from the role if the errand says nothing.
function carryOf(seed, age, role, errand, day) {
  const r = (k) => mix(seed, day * 613 + k);
  let list = CARRY[errand];
  if (!list) list = ROLE_CARRY[role] || ROLE_CARRY.adult;
  let carry = of(list, r(1));
  if (carry === 'none' && !CARRY[errand]) carry = null;
  if (carry === 'none') carry = null;
  // An elder with nothing to carry takes the cane; a child never pushes a stroller.
  if (age === 'elder' && !carry && r(2) < 0.7) carry = 'cane';
  if (age === 'child' && (carry === 'stroller' || carry === 'briefcase' || carry === 'cup')) carry = 'lunchbox';
  if (role === 'official' && carry !== 'clipboard') carry = errand === 'escort' ? carry : 'clipboard';
  return carry;
}

export function lookFor({ seed = 0, role = 'adult', errand = '', day = 1 } = {}) {
  const s = whole(seed, 0);
  const d = Math.max(1, whole(day, 1));
  const age = ageOf(role);
  const body = bodyOf(s, age);
  const c = clothesOf(s, age, role, d, body);
  const carry = carryOf(s, age, role, errand, d);
  const school = age === 'child' || age === 'student';
  const look = {
    height: body.height,
    build: body.build,
    stoop: body.stoop,
    skin: body.skin,
    hair: body.hairStyle === 'headscarf' ? body.scarfColour : body.hair,
    hairStyle: body.hairStyle,
    beard: body.beard,
    glasses: body.glasses,
    top: c.top,
    longCoat: c.top === 'long',
    coat: c.coat,
    pants: c.pants,
    skirt: c.skirt,
    shoes: c.shoes,
    hat: c.hat,
    hatStyle: c.hatStyle,
    scarf: c.scarf,
    badge: c.badge,
    // Backpacks for school, worn on the back whatever is in the hands.
    bag: school && (errand.startsWith('school') || isWorkday(d)) && carry !== 'ball' ? of(GEAR.concat(WOOL), mix(s, 400)) : null,
    gear: of(GEAR, mix(s, d * 31 + 7)),
    carry,
    band: role !== 'official',
  };
  // One person in about fifty is the stubborn bright thing today.
  if (role !== 'official' && role !== 'worker' && mix(s, d * 7919 + 5) < 0.02) {
    const r = mix(s, d * 7919 + 6);
    if (carry === 'umbrella') look.gear = BRIGHT.umbrella;
    else if (carry === 'ball') look.gear = BRIGHT.ball;
    else if (r < 0.6) Object.assign(look, { top: 'raincoat', coat: BRIGHT.raincoat, longCoat: false, skirt: null, pants: c.skirt || c.top === 'dress' ? of(PANTS, r) : look.pants });
    else look.scarf = BRIGHT.scarf;
    look.bright = true;
  }
  return look;
}
