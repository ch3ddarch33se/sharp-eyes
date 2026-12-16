import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookFor, SKINS } from '../src/game/looks.js';
import { ROLES, ERRANDS } from '../src/data/routines.js';
import { CARRIES } from '../src/scenes/props/crowd.js';

const ROLE_IDS = Object.keys(ROLES);
const BODY = ['height', 'build', 'stoop', 'skin', 'hairStyle', 'beard', 'glasses'];

// Hue in degrees, saturation and lightness 0..1, of '#rrggbb'.
function hsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l };
}
const reddish = (hex) => {
  const { h, s, l } = hsl(hex);
  return s > 0.25 && l > 0.12 && l < 0.9 && (h < 20 || h > 330);
};

test('the same seed is the same body every day; clothes change with the day', () => {
  for (const role of ROLE_IDS) {
    for (let seed = 0; seed < 40; seed++) {
      const a = lookFor({ seed, role, errand: 'walk_go', day: 1 });
      assert.deepEqual(a, lookFor({ seed, role, errand: 'walk_go', day: 1 }), 'deterministic');
      for (const day of [2, 5, 9]) {
        const b = lookFor({ seed, role, errand: 'shop_home', day });
        for (const k of BODY) assert.deepEqual(b[k], a[k], `${role} ${seed} ${k}`);
      }
    }
  }
  // Across a crowd, most people wear something different from one day to the next.
  let changed = 0;
  for (let seed = 0; seed < 60; seed++) {
    const a = lookFor({ seed, role: 'adult', day: 2 });
    const b = lookFor({ seed, role: 'adult', day: 3 });
    if (a.coat !== b.coat || a.top !== b.top || a.hat !== b.hat || a.scarf !== b.scarf) changed++;
  }
  assert.ok(changed > 35, `${changed} of 60 changed`);
});

test('heights by age, a stoop for the old, every skin tone in use', () => {
  const range = { child: [1.05, 1.4], student: [1.5, 1.82], adult: [1.5, 2.0], elder: [1.45, 1.75] };
  const skins = new Set();
  const styles = new Set();
  for (const role of ROLE_IDS) {
    const [lo, hi] = range[role] || range.adult;
    for (let seed = 0; seed < 300; seed++) {
      const l = lookFor({ seed, role });
      assert.ok(l.height >= lo && l.height <= hi, `${role} ${l.height}`);
      assert.ok(l.build >= 0 && l.build <= 1);
      if (role === 'elder') assert.ok(l.stoop >= 0.5);
      else assert.equal(l.stoop, 0);
      if (role === 'child') assert.ok(!l.beard && l.hairStyle !== 'bald' && l.hairStyle !== 'headscarf');
      skins.add(l.skin);
      styles.add(l.hairStyle);
    }
  }
  assert.ok(SKINS.length >= 12);
  assert.equal(skins.size, SKINS.length);
  // Evenly spread from very light to very deep: lightness only ever goes down, in even steps.
  const ls = SKINS.map((s) => hsl(s).l);
  for (let i = 1; i < ls.length; i++) assert.ok(ls[i] < ls[i - 1] && ls[i - 1] - ls[i] < 0.08, `step ${i}`);
  for (const s of ['short', 'buzz', 'curls', 'afro', 'long', 'bob', 'ponytail', 'bun', 'braids', 'bald', 'headscarf']) assert.ok(styles.has(s), s);
});

test('no red anywhere, school uniforms on school days, overalls for workers', () => {
  for (const role of ROLE_IDS) {
    for (let seed = 0; seed < 150; seed++) {
      for (const day of [1, 6]) {
        const l = lookFor({ seed, role, day, errand: 'walk_back' });
        for (const [k, v] of Object.entries(l)) {
          if (typeof v === 'string' && v.startsWith('#') && k !== 'skin') assert.ok(!reddish(v), `${role} ${seed} ${k} ${v}`);
        }
        if ((role === 'child' || role === 'student') && day === 1) {
          assert.equal(l.top === 'uniform' || l.bright, true, `${role} ${seed} in uniform`);
          if (!l.bright) assert.ok(l.badge);
        }
        if (role === 'worker') assert.equal(l.top, 'overalls');
        if (role === 'official') assert.equal(l.band, false);
      }
    }
  }
  for (const s of SKINS) assert.ok(hsl(s).h >= 18 && hsl(s).h <= 40, `skin ${s} is not pink`);
});

test('the bright thing is rare: about one person in fifty a day', () => {
  for (const day of [1, 2, 3]) {
    let bright = 0;
    for (let seed = 0; seed < 1000; seed++) if (lookFor({ seed, role: 'adult', day }).bright) bright++;
    assert.ok(bright >= 8 && bright <= 35, `${bright} of 1000 on day ${day}`);
  }
});

test('the errand decides what is carried; everything carried is something the crowd can draw', () => {
  const seen = new Set();
  for (const errand of Object.keys(ERRANDS)) {
    for (const role of ROLE_IDS) {
      for (let seed = 0; seed < 30; seed++) {
        const l = lookFor({ seed, role, errand, day: 1 + (seed % 7) });
        assert.ok(l.carry === null || CARRIES.includes(l.carry), `${errand} ${l.carry}`);
        if (l.carry) seen.add(l.carry);
        if (role === 'child') assert.notEqual(l.carry, 'stroller');
      }
    }
  }
  assert.equal(lookFor({ seed: 4, role: 'parent', errand: 'stroller' }).carry, 'stroller');
  assert.equal(lookFor({ seed: 4, role: 'worker', errand: 'sweep' }).carry, 'broom');
  assert.equal(lookFor({ seed: 4, role: 'adult', errand: 'deliver' }).carry, 'box');
  const shopping = new Set();
  for (let seed = 0; seed < 40; seed++) shopping.add(lookFor({ seed, errand: 'shop_home' }).carry);
  assert.ok(shopping.has('bag') && shopping.has('bags'));
  for (const k of CARRIES) if (k !== 'backpack') assert.ok(seen.has(k), `${k} is carried by someone`);
  // School children wear a backpack.
  assert.ok(lookFor({ seed: 1, role: 'child', errand: 'school_go', day: 1 }).bag);
});

test('nothing breaks on odd input', () => {
  for (const args of [undefined, {}, { seed: -5 }, { seed: 2.7, day: 0 }, { role: 'nobody', errand: 'nothing' }, { seed: NaN, day: NaN }]) {
    const l = lookFor(args);
    assert.ok(l.height > 1 && typeof l.skin === 'string');
  }
});
