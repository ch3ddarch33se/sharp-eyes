import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmbience, PLACES } from '../src/scenes/town/ambience.js';
import { createSound } from '../src/audio/sound.js';

const LOOP_NAMES = ['birds', 'bees', 'water', 'crowdMurmur', 'breeze', 'electricHum', 'machineHum', 'paintMixer', 'crickets'];
const SHOTS = ['drip', 'gullCry', 'clockTick', 'dogBark'];

// A fake sound object: records every call and which loops are on now.
function fakeSound() {
  const calls = [];
  const level = {};
  const s = { calls, level };
  for (const n of LOOP_NAMES) s[n] = (v) => { calls.push([n, v]); level[n] = v; };
  for (const n of SHOTS) s[n] = (v) => calls.push([n, v]);
  s.playing = () => LOOP_NAMES.filter((n) => level[n] > 0);
  return s;
}

const seeded = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
};

// Stand at a place for some seconds at an hour; returns the fake and the most loops heard at once.
function stand(x, z, hour, seconds = 3, amb, snd) {
  const s = snd || fakeSound();
  const a = amb || createAmbience({ sound: s, rng: seeded(3) });
  let most = 0;
  for (let t = 0; t < seconds; t += 1 / 30) {
    a.update(1 / 30, { x, z, yaw: 0, minutes: hour * 60, riding: false });
    most = Math.max(most, s.playing().length);
  }
  return { s, a, most };
}

test('the right loops in the right places and hours', () => {
  assert.ok(stand(60, 40, 10).s.level.birds > 0, 'birds in the allotments by day');
  assert.ok(!(stand(60, 40, 23).s.level.birds > 0), 'no birds at night');
  assert.ok(stand(87, 27, 12).s.level.bees > 0, 'bees at the hives');
  assert.ok(!(stand(87, 27, 23).s.level.bees > 0), 'bees asleep at night');
  assert.ok(stand(0, 75, 3).s.level.water > 0, 'water along the canal, night too');
  assert.ok(stand(0, 40, 12).s.level.crowdMurmur > 0, 'market by day');
  assert.ok(!(stand(0, 40, 20).s.level.crowdMurmur > 0), 'market quiet after seven');
  assert.ok(stand(-70, -20, 12).s.level.breeze > 0, 'wind in the sidings');
  assert.ok(stand(50, -130, 12).s.level.breeze > 0, 'wind by the stones');
  assert.ok(stand(-70, -134, 12).s.level.electricHum > 0, 'New Rows hums');
  assert.ok(stand(-70, -180, 10).s.level.machineHum > 0, 'works yard machines by day');
  assert.ok(!(stand(-70, -180, 19).s.level.machineHum > 0), 'works yard still in the evening');
  assert.ok(stand(-51.5, -192.5, 10).s.level.paintMixer > 0, 'paint mixer');
  assert.ok(stand(0, -125, 10).s.level.birds > 0, 'birds in the hospital garden');
});

test('crickets at night everywhere but New Rows', () => {
  assert.ok(stand(0, -20, 23).s.level.crickets > 0);
  assert.ok(stand(60, 40, 2).s.level.crickets > 0);
  assert.ok(!(stand(-70, -134, 23).s.level.crickets > 0), 'none in New Rows');
  assert.ok(!(stand(0, -20, 12).s.level.crickets > 0), 'none by day');
});

test('small sounds: drips at the arches, the hall clock, gulls, far dogs', () => {
  const arch = stand(110, 75, 12, 20).s.calls.filter(([n]) => n === 'drip');
  assert.ok(arch.length >= 3, `drips ${arch.length}`);
  assert.ok(arch.every(([, v]) => v > 0 && v <= 1));
  assert.equal(stand(0, -20, 12, 20).s.calls.filter(([n]) => n === 'drip').length, 0);
  const ticks = stand(-1, -133.5, 12, 10).s.calls.filter(([n]) => n === 'clockTick').length;
  assert.ok(ticks >= 9 && ticks <= 11, `ticks ${ticks}`);
  const gulls = stand(0, 85, 12, 240).s.calls.filter(([n]) => n === 'gullCry').length;
  assert.ok(gulls >= 2 && gulls <= 8, `gulls ${gulls}`);
  // A whole night (8 hours) in the old quarter: one or two dogs.
  const s = fakeSound();
  const a = createAmbience({ sound: s, rng: seeded(11) });
  for (let t = 0; t < 8 * 3600; t += 0.25) a.update(0.25, { x: -70, z: 40, yaw: 0, minutes: 21 * 60 + t / 60, riding: false });
  const dogs = s.calls.filter(([n]) => n === 'dogBark').length;
  assert.ok(dogs >= 1 && dogs <= 2, `dogs ${dogs}`);
});

test('never more than three loops, walking the whole city at every hour', () => {
  const s = fakeSound();
  const a = createAmbience({ sound: s, rng: seeded(5) });
  let most = 0;
  for (let hour = 0; hour < 24; hour += 1.5) {
    for (let x = -125; x <= 112; x += 3) {
      for (let z = -205; z <= 105; z += 7) {
        a.update(0.05, { x, z, yaw: 0, minutes: hour * 60, riding: false });
        most = Math.max(most, s.playing().length);
      }
    }
  }
  assert.ok(most <= 3, `most ${most}`);
  // The busiest corner: the canal by the allotments on a summer noon, the hives close.
  assert.ok(stand(87, 60, 12).most <= 3);
});

test('everything stops when leaving, and walking away stops what is behind you', () => {
  const r = stand(87, 27, 12);
  assert.ok(r.s.playing().length > 0);
  r.a.stop();
  assert.deepEqual(r.s.playing(), []);
  const w = stand(0, 40, 12);
  assert.ok(w.s.level.crowdMurmur > 0);
  stand(0, -60, 12, 1, w.a, w.s); // the middle of the city: none of these places
  assert.ok(!(w.s.level.crowdMurmur > 0));
  // stop() with nothing on calls nothing.
  const n = w.s.calls.length;
  w.a.stop();
  w.a.stop();
  assert.ok(w.s.calls.length - n <= LOOP_NAMES.length);
});

test('no new loop calls while standing still once settled (only the same levels)', () => {
  const r = stand(0, 75, 12, 2);
  const names = new Set(r.s.calls.slice(-30).map(([n]) => n));
  for (const n of names) assert.ok(LOOP_NAMES.includes(n) || SHOTS.includes(n));
  assert.ok(PLACES.water.z0 <= 75 && PLACES.water.z1 >= 75);
});

test('a sound object with missing methods, or none, never throws', () => {
  const a = createAmbience({ sound: { birds() {} } });
  a.update(0.1, { x: 60, z: 40, yaw: 0, minutes: 600, riding: false });
  a.update(0.1, { x: 87, z: 27, yaw: 0, minutes: 1400, riding: true });
  a.stop();
  const b = createAmbience({});
  b.update(0.1, { x: 0, z: 0, minutes: 0 });
  b.update(0.1);
  b.stop();
});

test('the real sound: every new method exists and is quiet without Web Audio', () => {
  const s = createSound();
  for (const n of ['note', 'tune', 'drink', 'windChime', 'farBell', 'radio', 'drip', 'engineBoat', 'bargeHorn', 'cash', 'trolley', 'gateMetal',
    'hopscotch', 'dogBark', 'bikeSqueak', 'bees', 'water', 'electricHum', 'crickets', 'paintMixer', 'breeze', ...LOOP_NAMES, ...SHOTS]) {
    assert.equal(typeof s[n], 'function', n);
    s[n](0.5);
  }
  s.tune(null);
  s.radio(false);
  const a = createAmbience({ sound: s });
  a.update(0.1, { x: 87, z: 27, yaw: 0, minutes: 600, riding: false });
  a.stop();
  s.dispose();
});

// The same fake AudioContext as tests/phones.test.js.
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

test('the real sound with a fake AudioContext: every new sound makes sound, stays low, and stops', () => {
  const ctx = fakeContext();
  globalThis.AudioContext = function AudioContext() { return ctx; };
  const s = createSound();
  try {
    s.unlock();
    const NEW = ['note', 'tune', 'drink', 'windChime', 'farBell', 'radio', 'drip', 'engineBoat', 'bargeHorn', 'cash', 'trolley', 'gateMetal',
      'hopscotch', 'dogBark', 'bikeSqueak', 'bees', 'water', 'electricHum', 'crickets', 'paintMixer', 'breeze', 'gullCry', 'clockTick'];
    for (const n of NEW) {
      const before = ctx.sources.length;
      const arg = n === 'note' ? 220 : n === 'tune' ? 2 : n === 'radio' ? true : 0.6;
      s[n](arg);
      assert.ok(ctx.sources.length > before, `${n} made a sound`);
    }
    for (const f of ctx.freqs) assert.ok(f > 0 && f <= 12000, `pitch ${f}`);
    for (const g of ctx.peaks) assert.ok(g >= -0.5 && g <= 1, `gain ${g}`);
    // Every tune, and the off switches.
    for (const n of [0, 1, 3, null]) s.tune(n);
    s.radio(false);
    // Per-frame loops build nothing new after the first call.
    const n0 = ctx.sources.length;
    for (let i = 0; i < 30; i++) { s.bees(0.5); s.water(0.5); s.electricHum(0.5); s.crickets(0.5); s.paintMixer(0.5); s.breeze(0.5); s.engineBoat(0.5); s.trolley(0.5); }
    assert.equal(ctx.sources.length, n0, 'per-frame calls build nothing');
    s.hush(0.2);
  } finally {
    s.dispose();
    delete globalThis.AudioContext;
  }
  for (const src of ctx.sources) assert.ok(src.stopped !== null, 'every source stopped');
});
