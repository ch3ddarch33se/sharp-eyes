import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCityKit, seededRandom } from '../src/scenes/props/cityKit.js';
import { newsTexture, flyerTexture, plaqueTexture, graffitiTexture, observersTexture } from '../src/scenes/props/cityArt.js';
import { buildCentre, buildBlocks } from '../src/scenes/props/city.js';
import { buildToys, TOY_PLACES, toyFootprint } from '../src/scenes/props/cityToys.js';
import { THINGS } from '../src/data/world.js';
import * as DATA from '../src/data/cityToys.js';
import { cityRoutes } from '../src/scenes/props/cityRoutes.js';

const THING = Object.fromEntries(THINGS.map((t) => [t.id, t]));
const LONG = 'A'.repeat(300);

test('the art draws whatever it is given', () => {
  const odd = [[], [''], ['', '', ''], [LONG], [`${LONG} ${LONG} short words after`], [null, 3, 'ok'], undefined, 'not a list'];
  for (const lines of odd) {
    assert.ok(newsTexture('', lines));
    assert.ok(newsTexture(LONG, lines));
    assert.ok(flyerTexture({ title: LONG, lines }));
    assert.ok(plaqueTexture(lines));
    assert.ok(graffitiTexture(lines, { seed: 5 }));
    assert.ok(graffitiTexture(lines, {}));
    assert.ok(observersTexture(lines));
  }
  assert.ok(flyerTexture(undefined));
  assert.ok(flyerTexture(null));
});

function build() {
  const kit = createCityKit({ lampText: 'INSTALLED FOR YOUR SAFETY. SLEEP SOUNDLY.' });
  const centre = buildCentre(kit, { text: { kiosk: 'K', wellness: 'W', entrance: 'E', poster: ['P'] }, things: THING });
  const blocks = buildBlocks(kit, { things: THING });
  const log = [];
  const io = {
    say: (text, who = '') => log.push(`say:${who}:${text}`),
    read: (item) => log.push(`read:${JSON.stringify(item)}`),
    sit: (seat) => log.push(`sit:${seat.x},${seat.z}`),
    talk() {},
    sound: { ring: (l) => assert.ok(Number.isFinite(l) && l >= 0 && l <= 1) },
  };
  const seats = [centre.part, ...blocks.parts].flatMap((p) => p.seats);
  const toys = buildToys(kit, { things: THING, io, rng: seededRandom(42), seats });
  toys.reset({ day: 2 });
  return { kit, centre, blocks, toys, log, seats };
}

const run = (toys, secs, player = { x: 0, z: 0 }) => {
  for (let t = 0; t < secs; t += 0.1) toys.update(0.1, player);
};
const label = (s) => (typeof s.label === 'function' ? s.label() : s.label);

test('the toys build, and every spot is sound', () => {
  const { toys, seats } = build();
  assert.ok(toys.part.group.children.length > 0);
  assert.ok(toys.group);
  for (const s of toys.spots) {
    for (const v of [s.pos.x, s.pos.y, s.pos.z, s.radius, s.minDot]) assert.ok(Number.isFinite(v), s.id);
    assert.equal(typeof s.use, 'function');
    assert.ok(label(s), s.id);
  }
  // A seat for every bench, the bus stop's included.
  assert.equal(toys.spots.filter((s) => s.id.startsWith('bench')).length, seats.length + 1);
  for (const c of toys.part.colliders) for (const v of Object.values(c)) assert.ok(Number.isFinite(v));
});

test('every toy can be used ten times running without saying the same thing twice', () => {
  const { toys, log } = build();
  for (const s of toys.spots) {
    if (s.id.startsWith('bench') || s.id === 'phone') continue;
    let last = null;
    for (let i = 0; i < 10; i++) {
      log.length = 0;
      s.use();
      run(toys, 4);
      const got = log.join('|');
      assert.ok(got, s.id);
      assert.notEqual(got, last, `${s.id} repeated itself`);
      assert.ok(!/NaN|undefined|\{\w+\}/.test(got), `${s.id}: ${got}`);
      last = got;
    }
  }
});

test('the phone: a dead line when quiet, a call when it rings', () => {
  const { toys, log } = build();
  const phone = toys.spots.find((s) => s.id === 'phone');
  let last = null;
  for (let i = 0; i < 10; i++) {
    log.length = 0;
    phone.use();
    run(toys, 2, { x: 0, z: 0 }); // far away: it never rings
    assert.notEqual(log.join('|'), last);
    last = log.join('|');
  }
  // Stand near it and walk about until it rings.
  const near = { x: 5, z: -46 };
  let calls = 0;
  let lastCall = null;
  for (let tries = 0; tries < 10; tries++) {
    run(toys, 70, near);
    near.x = near.x === 5 ? 4 : 5;
    log.length = 0;
    phone.use();
    run(toys, 6, near);
    const got = log.join('|');
    assert.ok(!/NaN|undefined|\{\w+\}/.test(got), got);
    assert.notEqual(got, lastCall);
    lastCall = got;
    if (log.length >= 2) calls++;
  }
  assert.ok(calls > 0, 'it never rang');
});

test('the benches sit you down', () => {
  const { toys, log } = build();
  for (const s of toys.spots.filter((x) => x.id.startsWith('bench'))) s.use();
  assert.ok(log.every((l) => l.startsWith('sit:')));
});

test('the toys keep clear of doors, signs and the zebras', () => {
  const { kit, centre, blocks, toys } = build();
  const gap = (f, x, z) => Math.hypot(Math.max(f.minX - x, 0, x - f.maxX), Math.max(f.minZ - z, 0, z - f.maxZ));
  const boxGap = (a, b) => Math.hypot(Math.max(a.minX - b.maxX, 0, b.minX - a.maxX), Math.max(a.minZ - b.maxZ, 0, b.minZ - a.maxZ));
  const prints = Object.entries(TOY_PLACES).filter(([, p]) => p.w).map(([id, p]) => [id, toyFootprint(p)]);
  for (const [id, f] of prints) {
    for (const v of Object.values(f)) assert.ok(Number.isFinite(v), id);
    for (const d of kit.doors) assert.ok(gap(f, d.x, d.z) >= 1.2, `${id} is in front of a door at ${d.x}, ${d.z}`);
    const a = centre.anchors;
    for (const s of [a.news, a.flyer, a.poster, a.entrancePlaque, a.statuePlaque, a.lockers, blocks.anchors.observers, a.scanner, a.kioskScreen]) {
      assert.ok(gap(f, s.x, s.z) >= 1.5, `${id} is in front of something at ${s.x}, ${s.z}`);
    }
    // Zebras: across both roads at x -2.5..2.5.
    assert.ok(f.maxX < -2.6 || f.minX > 2.6 || f.maxZ < -76.4 || (f.minZ > -23.6 && f.maxZ < -69.6) || f.minZ > -23.6, `${id} on a zebra`);
    // Room to walk past: nothing anyone else built within 1.4 m.
    for (const p of [centre.part, ...blocks.parts]) {
      for (const c of p.colliders) assert.ok(boxGap(f, c) >= 1.4, `${id} crowds something at ${c.minX}, ${c.minZ}`);
    }
  }
  assert.ok(toys.part.colliders.length >= prints.length);
});

test('every line in the data is a plain string', () => {
  const lists = [DATA.PHONE_DEAD, DATA.VENDING_LINES, DATA.SUGGESTION_THANKS, DATA.NOTICE_FOOTERS, DATA.BUS_BELL, DATA.SCALE_KIND, DATA.BUS_FOOTERS];
  for (const l of lists) {
    assert.ok(l.length >= 6);
    for (const s of l) assert.ok(typeof s === 'string' && s.trim());
  }
  assert.ok(DATA.PHONE_CALLS.length >= 6);
  assert.ok(DATA.VIEWER_VIEWS.length >= 6);
  for (const call of DATA.PHONE_CALLS) for (const line of call) assert.ok(line.who === '' || DATA.TOY_SPEAKERS[line.who]);
});

test('the people walking about never walk through a toy', () => {
  const { nodes, edges } = cityRoutes();
  const gap = (f, x, z) => Math.hypot(Math.max(f.minX - x, 0, x - f.maxX), Math.max(f.minZ - z, 0, z - f.maxZ));
  for (const [id, p] of Object.entries(TOY_PLACES)) {
    if (!p.w) continue;
    const f = toyFootprint(p);
    for (const [a, b] of edges) {
      const A = nodes[a];
      const B = nodes[b];
      for (let t = 0; t <= 1; t += 0.02) {
        const d = gap(f, A.x + (B.x - A.x) * t, A.z + (B.z - A.z) * t);
        assert.ok(d >= 0.25, `${id} is ${d.toFixed(2)} m from the path ${a} - ${b}`);
      }
    }
  }
});
