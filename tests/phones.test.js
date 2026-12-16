import './helpers/fakeCanvas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { dial, incoming, step, effectsOf, endsHere, everyCall, clockWords, pickWrong, wrongCall, isLate, NUMBERS, BOX_NUMBERS } from '../src/game/phones.js';
import { CALLS, WRONG, INCOMING, PASSERS, BOX_WRITING, MOM } from '../src/data/phones.js';
import { CLUES } from '../src/data/clues.js';
import { PHONES } from '../src/scenes/town/townPlan.js';
import { createCityKit } from '../src/scenes/props/cityKit.js';
import { createPhoneBoxes, ringLevel, ringChance } from '../src/scenes/props/phoneBoxes.js';
import { createSound } from '../src/audio/sound.js';
import { auditHitboxes } from './helpers/hitboxes.js';

// The characters a call may hand over to (CITY2.md, "Characters").
const CHARACTERS = ['citizen', 'kiosk', 'neighbour', 'secondGrader', 'parent', 'grocer', 'cafe', 'barber', 'wife', 'gardener', 'bargee',
  'guard', 'caretaker', 'foreman', 'clerk', 'operator', 'stranger'];

const at = (h, m = 0) => h * 60 + m;
const flags = (o = {}) => (k) => o[k];
const ctx = (o = {}) => ({ minutes: at(12), day: 2, status: {}, box: 'market', flag: flags(), rng: () => 0.5, ...o });

// Walk every path of a call: each option leads to a node, every path ends, nothing loops for ever.
function walk(c, id = c.start, seen = new Set(), depth = 0) {
  assert.ok(depth < 12, `${c.digits} ${c.who}: a path that never ends`);
  const node = c.nodes[id];
  assert.ok(node, `${c.digits} ${c.who}: missing node ${id}`);
  assert.ok(Array.isArray(node.say), `${c.digits} ${id}: say is a list`);
  if (!node.talk) assert.ok(node.say.length > 0, `${c.digits} ${id}: says something`);
  for (const l of node.say) assert.ok(typeof l === 'string' && l.length > 0 && l.length < 220 && !/\{\w+\}/.test(l), `${c.digits} ${id}: line ${l}`);
  if (endsHere(node)) return 1;
  assert.ok(node.options.length <= 4, `${c.digits} ${id}: at most four options`);
  let ends = 0;
  node.options.forEach((o, i) => {
    assert.ok(o.say, `${c.digits} ${id}: option has words`);
    const to = step(c, id, i);
    assert.ok(to, `${c.digits} ${id}: option ${i} leads nowhere`);
    if (seen.has(to)) return; // a loop back is fine as long as another way out exists
    ends += walk(c, to, new Set([...seen, id]), depth + 1);
  });
  assert.ok(ends > 0, `${c.digits} ${id}: no way out`);
  return ends;
}

test('every call the game can make has no dead ends, and every path ends', () => {
  const calls = everyCall();
  assert.ok(calls.length > 300);
  for (const c of calls) {
    if (c.kind !== 'answer') continue;
    walk(c);
  }
});

test('every clue and character a call uses exists', () => {
  for (const c of everyCall()) {
    for (const node of Object.values(c.nodes || {})) {
      for (const fx of effectsOf(node)) {
        if (fx.clue) assert.ok(CLUES[fx.clue], `clue ${fx.clue}`);
        if (fx.talk) assert.ok(CHARACTERS.includes(fx.talk), `character ${fx.talk}`);
        if (fx.suspect) assert.ok(fx.suspect > 0 && fx.suspect <= 50);
      }
    }
  }
});

test('each number reaches the right place', () => {
  assert.equal(dial('12', ctx()), null);
  assert.equal(dial('0000', ctx()).nodes.start.talk, 'operator');
  assert.equal(dial('4060', ctx()).nodes.start.talk, 'wife');
  assert.equal(dial('4060', ctx()).nodes.start.say.at(-1), 'Is it you?');
  assert.equal(dial('7502', ctx()).kind, 'engaged', 'the box you are in is engaged');
  assert.notEqual(dial('7503', ctx()).kind, 'engaged');
  assert.equal(dial('7503', ctx({ rng: () => 0.9 })).kind, 'ringout');
  assert.equal(dial('7503', ctx({ rng: () => 0.9 })).box, 'oldQuarter');
  assert.equal(dial('7503', ctx({ rng: () => 0.1 })).kind, 'answer', 'now and then somebody passing picks up');
  assert.equal(dial('0417', ctx()).nodes.start.clue, 'colour.call');
  assert.equal(dial('2217', ctx()).nodes.start.clue, 'okafor.phone');
  assert.equal(dial('2217', ctx()).nodes.start.sound, 'farRing');
  assert.equal(dial('5505', ctx()).nodes.start.clue, 'okafor.bait');
  assert.equal(dial('5505', ctx()).nodes.give.suspect, 45);
  assert.equal(dial('5505', ctx()).nodes.quiet.suspect, undefined, 'hanging up costs nothing');
  assert.equal(dial('2020', ctx()).nodes.self.suspect, 40);
  assert.equal(dial('2020', ctx()).nodes.start.options.length, 4);
  for (const d of Object.keys(NUMBERS)) assert.ok(dial(d, ctx()).known, d);
  assert.equal(wrongCall('1234', 0).known, false);
});

test('the speaking clock tells the time, and changes after ten at night', () => {
  assert.equal(clockWords(at(7, 42)), 'seven forty-two');
  assert.equal(clockWords(at(21, 0)), "nine o'clock");
  assert.equal(clockWords(at(22, 5)), 'ten oh five');
  assert.equal(clockWords(at(0, 30)), 'twelve thirty');
  const day = dial('1111', ctx({ minutes: at(19, 15) })).nodes.start.say[0];
  const late = dial('1111', ctx({ minutes: at(22, 15) })).nodes.start.say[0];
  assert.ok(day.includes('seven fifteen') && !day.includes('home'));
  assert.ok(late.includes('ten fifteen') && late.includes('home'));
  assert.ok(isLate(at(23)) && isLate(at(2)) && !isLate(at(21, 59)));
});

test('the night desk, the hospital and 4001 keep their hours', () => {
  assert.equal(dial('8181', ctx({ minutes: at(15) })).nodes.start.options, undefined, 'by day: a recording');
  assert.ok(dial('8181', ctx({ minutes: at(21, 10) })).nodes.alone.say.some((l) => l.includes('door behind the walk')));
  assert.equal(dial('9040', ctx({ minutes: at(11) })).kind, 'ringout');
  const night = dial('9040', ctx({ minutes: at(23) }));
  assert.equal(night.kind, 'answer');
  assert.ok(night.ring >= 12, 'it rings for a long time first');
  assert.equal(night.nodes.start.say.at(-1), 'He does not take calls.');
  assert.equal(dial('4001', ctx({ minutes: at(15) })).kind, 'ringout');
  assert.equal(dial('4001', ctx({ minutes: at(22, 30) })).kind, 'answer');
  const old = dial('4001', ctx({ minutes: at(15), flag: flags({ knows4001: true }) }));
  assert.equal(old.kind, 'answer');
  assert.equal(old.nodes.start.clue, 'bronze.call');
  assert.equal(old.nodes.do.clue, 'one.alone');
  assert.ok(old.nodes.do.say.at(-1).includes('not by yourself'));
  // Asking what to do is never more than four exchanges away.
  const dist = { start: 0 };
  const todo = ['start'];
  while (todo.length) {
    const id = todo.shift();
    for (const o of old.nodes[id].options || []) if (!(o.to in dist)) { dist[o.to] = dist[id] + 1; todo.push(o.to); }
  }
  assert.ok(dist.do <= 4);
  const all = JSON.stringify(CALLS.old);
  assert.ok(!/marr/i.test(all), 'he never gives his name');
});

test('home and the school office: calling in sick once, and the second time is noticed', () => {
  const morning = dial('6142', ctx({ minutes: at(7, 40), day: 2 }));
  assert.equal(morning.open, 'morning');
  const ill = morning.nodes.start.options[1].to;
  assert.equal(ill, 'ill');
  assert.deepEqual(morning.nodes.ill.flags, [['momSaidIll', 2], ['calledInSick', 2]]);
  assert.equal(dial('6142', ctx({ minutes: at(10), day: 2 })).open, 'school');
  assert.equal(dial('6142', ctx({ minutes: at(10), day: 2, status: { school: 'missed' } })).open, 'missed');
  assert.equal(dial('6142', ctx({ minutes: at(23) })).open, 'night');
  assert.equal(dial('6142', ctx({ minutes: at(19) })).open, 'evening');
  assert.equal(dial('6142', ctx({ minutes: at(10), day: 2, flag: flags({ momSaidIll: 1 }) })).nodes.start.options[1].to, 'illAgain');
  assert.equal(dial('6142', ctx({ minutes: at(10), day: 6 })).nodes.start.options[1].to, 'illNoSchool');
  const office = dial('7300', ctx({ minutes: at(9), day: 3 }));
  assert.deepEqual(office.nodes.sick.flags, [['calledInSick', 3]]);
  const again = dial('7300', ctx({ minutes: at(9), day: 3, flag: flags({ calledInSick: 1 }) }));
  assert.equal(again.nodes.start.options[0].to, 'sickAgain');
  assert.ok(again.nodes.sickAgain.say[0].includes('monday'));
  assert.equal(again.nodes.sickAgain.suspect, 15);
  assert.equal(dial('7300', ctx({ minutes: at(20), day: 3 })).nodes.start.options, undefined, 'closed at night');
  assert.equal(dial('7300', ctx({ minutes: at(10), day: 7 })).nodes.start.options, undefined, 'closed on Sunday');
});

test('wrong numbers: many, varied, never the same twice running', () => {
  assert.ok(WRONG.length >= 25);
  assert.equal(new Set(WRONG.filter((w) => w.say).map((w) => w.say[0])).size, WRONG.filter((w) => w.say).length);
  let s = 1;
  const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  let last = -1;
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const c = dial('3456', ctx({ rng, lastWrong: last }));
    assert.notEqual(c.wrong, last);
    last = c.wrong;
    seen.add(c.wrong);
  }
  assert.ok(seen.size >= 25);
  assert.equal(pickWrong(() => 0, 0, [1, 2]), 1);
});

test('a ringing box: the stranger or a short written call', () => {
  const a = incoming({ rng: () => 0.1 });
  assert.equal(a.talk, 'stranger');
  const b = incoming({ rng: () => 0.9 });
  assert.ok(b.nodes.start.say.length > 0);
  assert.ok(INCOMING.length >= 6 && PASSERS.length >= 4);
});

test('every word is marked NEW, every box has its writing, and 4001 is printed nowhere', () => {
  const text = readFileSync(new URL('../src/data/phones.js', import.meta.url), 'utf8');
  for (const line of text.split('\n')) {
    const code = line.replace(/\/\/.*$/, '');
    if (/^\s*$/.test(code)) continue;
    const strings = [...code.matchAll(/'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2]);
    if (code.trim().startsWith('import')) continue;
    if (strings.some((x) => / /.test(x) || /^[A-Z]{3,}/.test(x))) assert.ok(line.includes('// NEW'), `not marked NEW: ${line.trim().slice(0, 80)}`);
  }
  for (const b of PHONES.filter((p) => !p.old)) {
    const w = BOX_WRITING[b.id];
    assert.ok(w && w.length >= 1 && w.length <= 2, b.id);
    for (const x of w) assert.ok(/^\d{4}$/.test(x.number) && NUMBERS[x.number] && x.read.length && x.card.length, b.id);
  }
  const shown = JSON.stringify([BOX_WRITING, WRONG, INCOMING, PASSERS, MOM]);
  assert.ok(!shown.includes('4001'));
  for (const id of Object.keys(BOX_NUMBERS)) assert.ok(PHONES.some((p) => p.id === id), id);
});

test('the boxes: built, exact colliders, a receiver and cards to read, rings now and then', () => {
  const kit = createCityKit();
  const got = { phone: [], number: [], read: [] };
  const sounds = [];
  const io = {
    phone: (id, o) => got.phone.push([id, o]), number: (d) => got.number.push(d), read: (r) => got.read.push(r),
    minutes: () => at(12), day: () => 2,
    sound: { streetRing: (l) => sounds.push(l), pickUp() {}, paper() {} },
  };
  let r = 7;
  const rng = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const boxes = createPhoneBoxes(kit, { boxes: PHONES, io, rng });
  assert.equal(boxes.parts.length, PHONES.length - 1, 'the old one is not built again');
  assert.equal(Object.keys(boxes.anchors).length, PHONES.length);
  // Cheap: under 3000 triangles and 6 materials a box.
  for (const p of boxes.parts) {
    let tris = 0;
    p.group.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    assert.ok(tris < 3000, `${p.name} ${tris}`);
    assert.ok(p.group.children.length <= 6, `${p.name} draws ${p.group.children.length}`);
    assert.equal(p.colliders.length, 1);
  }
  // What blocks is what is drawn.
  for (const p of boxes.parts) {
    p.group.updateMatrixWorld(true);
    const c = p.colliders[0];
    const walk = [{ minX: c.minX - 3, maxX: c.maxX + 3, minZ: c.minZ - 3, maxZ: c.maxZ + 3 }];
    const res = auditHitboxes({ roots: [p.group], walkable: walk, colliders: p.colliders });
    const bad = [...(res.phantom || []), ...(res.ghost || [])].filter((f) => f.area > 0.01);
    assert.deepEqual(bad.map((f) => `${f.x.toFixed(2)},${f.z.toFixed(2)} ${f.area}`), [], p.name);
    assert.ok(Math.abs(c.maxX - c.minX - 1) < 0.02 && Math.abs(c.maxZ - c.minZ - 1) < 0.02);
  }
  const market = boxes.spots.find((s) => s.id === 'phone:market');
  assert.equal(market.label(), 'Pick up the receiver');
  market.use();
  assert.deepEqual(got.phone[0], ['market', { name: 'the market', number: '7502', incoming: null }]);
  const card = boxes.spots.find((s) => s.id === 'phone:market:card0');
  card.use();
  assert.equal(got.number[0], '0417');
  assert.equal(got.read[0].kind, 'note');
  assert.equal(boxes.spots.find((s) => s.id === 'phone:square').label(), '', 'the square box: only while it rings');

  // Standing by the market box for twelve game hours (a minute every two seconds): it rings a few times.
  const player = { x: 24, z: 30 };
  let rings = 0;
  let was = '';
  for (let t = 0; t < 12 * 60 * 2; t += 0.1) {
    boxes.update(0.1, player, { minutes: (at(8) + Math.floor(t / 2)) % 1440, day: 2 });
    if (boxes.ringing && !was) rings++;
    assert.ok(!boxes.ringing || boxes.ringing === 'market', 'only a near box rings');
    was = boxes.ringing;
  }
  assert.ok(rings >= 2 && rings <= 12, `rang ${rings} times in 12 hours`);
  assert.ok(sounds.length > 0 && sounds.every((l) => l > 0 && l <= 1));
  // Far from every box: never.
  boxes.reset();
  for (let t = 0; t < 2000; t += 0.5) boxes.update(0.5, { x: 300, z: 300 }, { minutes: at(8) + Math.floor(t / 2), day: 2 });
  assert.equal(boxes.ringing, '');
  // Picking up a ringing box hands over an incoming call; never two at once.
  assert.ok(boxes.ringAt('market'));
  assert.equal(boxes.ringAt('gate'), false);
  assert.equal(market.label(), 'Answer the telephone');
  market.use();
  assert.ok(got.phone.at(-1)[1].incoming);
  assert.equal(boxes.ringing, '');
  assert.equal(ringLevel(0), 1);
  assert.equal(ringLevel(100), 0);
  assert.ok(ringChance(1, at(23)) > ringChance(1, at(12)));
  kit.dispose();
});

// A fake AudioContext that records every node, connection, start and stop.
function fakeContext() {
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    state: 'running',
    destination: { connect() {}, disconnect() {} },
    created: 0,
    alive: new Set(), // nodes connected and not yet disconnected
    sources: [],
    freqs: [],
    peaks: [],
  };
  const param = (v = 0, onSet) => ({
    value: v,
    setValueAtTime(x) { if (onSet) onSet(x); return this; },
    linearRampToValueAtTime(x) { if (onSet) onSet(x); return this; },
    exponentialRampToValueAtTime(x) { if (onSet) onSet(x); return this; },
    setTargetAtTime(x) { if (onSet) onSet(x); return this; },
    cancelScheduledValues() { return this; },
  });
  const node = (extra = {}) => {
    ctx.created++;
    const n = {
      connect(dest) { ctx.alive.add(n); return dest; },
      disconnect() { ctx.alive.delete(n); },
      ...extra,
    };
    return n;
  };
  const source = (extra) => {
    const n = node({
      started: null,
      stopped: null,
      start(t = 0) { n.started = t; },
      stop(t = 0) { n.stopped = t; },
      ...extra,
    });
    ctx.sources.push(n);
    return n;
  };
  ctx.createGain = () => {
    const g = node();
    g.gain = param(1, (x) => ctx.peaks.push(x));
    return g;
  };
  ctx.createBiquadFilter = () => node({ type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0) });
  ctx.createDelay = () => node({ delayTime: param(0) });
  ctx.createDynamicsCompressor = () => node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
  ctx.createOscillator = () => {
    const o = source({ type: 'sine', detune: param(0) });
    o.frequency = param(440, (x) => ctx.freqs.push(x));
    Object.defineProperty(o.frequency, 'value', {
      get() { return this._v ?? 440; },
      set(x) { this._v = x; ctx.freqs.push(x); },
    });
    return o;
  };
  ctx.createBufferSource = () => source({ buffer: null, loop: false, playbackRate: param(1) });
  ctx.createBuffer = (ch, len) => {
    const d = new Float32Array(len);
    return { getChannelData: () => d };
  };
  ctx.resume = () => { ctx.state = 'running'; return Promise.resolve(); };
  ctx.suspend = () => { ctx.state = 'suspended'; return Promise.resolve(); };
  ctx.close = () => { ctx.state = 'closed'; return Promise.resolve(); };
  return ctx;
}


test('sound: every new sound is there, makes sound, and never throws without audio', () => {
  const NAMES = ['streetRing', 'pickUp', 'hangUp', 'keyTone', 'phoneTone', 'bikeBell', 'bikeTick', 'bikeBrake', 'coins', 'shopBell', 'busDoor',
    'busEngine', 'splash', 'radioBlip', 'birds', 'crowdMurmur', 'machineHum', 'gullCry', 'switchOn', 'pageTurn'];
  const quiet = createSound();
  for (const n of NAMES) {
    assert.equal(typeof quiet[n], 'function', n);
    quiet[n](0.5);
  }
  quiet.dispose();
  const ctx = fakeContext();
  globalThis.AudioContext = function AudioContext() { return ctx; };
  const s = createSound();
  try {
    s.unlock();
    for (const n of NAMES) {
      const before = ctx.sources.length;
      const arg = n === 'keyTone' ? '5' : n === 'phoneTone' ? 'ring' : n === 'coins' ? 4 : 0.6;
      s[n](arg);
      assert.ok(ctx.sources.length > before, `${n} made a sound`);
    }
    for (const f of ctx.freqs) assert.ok(f > 0 && f <= 12000, `pitch ${f}`);
    for (const g of ctx.peaks) assert.ok(g >= 0 && g <= 1, `gain ${g}`);
    // Per-frame layers: calling them again builds nothing new.
    const n0 = ctx.sources.length;
    for (let i = 0; i < 30; i++) { s.busEngine(0.6); s.birds(0.6); s.crowdMurmur(0.6); s.machineHum(0.6); }
    assert.ok(ctx.sources.length - n0 < 20, `per-frame calls: ${ctx.sources.length - n0} new sources`);
    s.phoneTone('dial');
    s.phoneTone('busy');
    s.phoneTone('none');
  } finally {
    s.dispose();
    delete globalThis.AudioContext;
  }
});
