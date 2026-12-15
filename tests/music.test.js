import test from 'node:test';
import assert from 'node:assert/strict';
import { createComposer, createMusic, MUSIC_MOODS, STATION_COUNT } from '../src/audio/music.js';
import { createSound } from '../src/audio/sound.js';

// Seeded random numbers, so runs are repeatable and two seeds differ.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

// Manual timer, so 5 minutes pass in a moment.
function fakeTimers() {
  const t = { fns: new Map(), next: 1 };
  t.every = (fn) => { const id = t.next++; t.fns.set(id, fn); return id; };
  t.stopEvery = (id) => t.fns.delete(id);
  t.run = () => { for (const fn of t.fns.values()) fn(); };
  return t;
}

function run(mood, seed, seconds = 300, opts = {}) {
  const ctx = fakeContext();
  const timers = fakeTimers();
  const music = createMusic(ctx, ctx.destination, { rng: seeded(seed), every: timers.every, stopEvery: timers.stopEvery });
  if (opts.tension) music.setTension(opts.tension);
  music.setMood(mood, { seconds: 1 });
  let maxAlive = 0;
  let maxVoices = 0;
  for (let t = 0; t < seconds; t += 0.2) {
    ctx.currentTime = t;
    timers.run();
    maxAlive = Math.max(maxAlive, ctx.alive.size);
    maxVoices = Math.max(maxVoices, music.voices);
  }
  return { ctx, timers, music, maxAlive, maxVoices };
}

const playing = MUSIC_MOODS.filter((m) => m !== 'none');

test('every mood plays 5 minutes: sane pitches and gains, bounded nodes and voices', () => {
  for (const mood of playing) {
    const r = run(mood, 7, 300, { tension: mood === 'hallway' ? 1 : 0 });
    assert.ok(r.ctx.sources.length > 5, `${mood} made sound`);
    for (const f of r.ctx.freqs) assert.ok(f >= 20 && f <= 8000, `${mood} pitch ${f}`);
    for (const g of r.ctx.peaks) assert.ok(g >= 0 && g <= 1, `${mood} gain ${g}`);
    assert.ok(r.maxVoices <= 14, `${mood} voices ${r.maxVoices}`);
    assert.ok(r.maxAlive < 200, `${mood} live nodes ${r.maxAlive}`);
  }
});

test('note peaks stay well under the effects', () => {
  for (const mood of playing) {
    const c = createComposer(mood, { rng: seeded(3) });
    for (let i = 0; i < 10; i++) {
      for (const n of c.piece().notes) {
        assert.ok(n.gain > 0 && n.gain <= 0.08, `${mood} ${n.gain}`);
        assert.ok(n.midi >= 24 && n.midi <= 100, `${mood} midi ${n.midi}`);
        assert.ok(n.at >= 0 && n.dur > 0);
      }
    }
  }
});

test('the composer works with no AudioContext, and unknown moods give nothing', () => {
  assert.equal(createComposer('none'), null);
  assert.equal(createComposer('disco'), null);
  const p = createComposer('street', { rng: seeded(1) }).piece();
  assert.ok(p.notes.length > 0 && p.length > 0 && p.gap >= 10 && p.gap <= 25);
});

test('two seeds give different music', () => {
  for (const mood of ['street', 'home', 'hallway', 'radio']) {
    const a = createComposer(mood, { rng: seeded(1) }).piece().notes.map((n) => n.midi).join();
    const b = createComposer(mood, { rng: seeded(2) }).piece().notes.map((n) => n.midi).join();
    assert.notEqual(a, b, mood);
  }
  const x = run('street', 1, 60).ctx.freqs.join();
  const y = run('street', 2, 60).ctx.freqs.join();
  assert.notEqual(x, y);
});

test('no two phrases in a row are the same, across pieces too', () => {
  for (const mood of playing) {
    for (let s = 0; s < STATION_COUNT; s++) {
      if (mood !== 'radio' && s > 0) break;
      const c = createComposer(mood, { rng: seeded(11 + s), station: s });
      let last = null;
      for (let i = 0; i < 30; i++) {
        for (const k of c.piece().keys) {
          assert.notEqual(k, last, `${mood}/${s}`);
          last = k;
        }
      }
    }
  }
});

test('the key changes over time', () => {
  const c = createComposer('street', { rng: seeded(5) });
  const roots = new Set();
  for (let i = 0; i < 30; i++) roots.add(c.piece().root);
  assert.ok(roots.size > 1);
});

test('setMood to the same mood does nothing; unknown is none', () => {
  const ctx = fakeContext();
  const timers = fakeTimers();
  const m = createMusic(ctx, ctx.destination, { rng: seeded(1), every: timers.every, stopEvery: timers.stopEvery });
  m.setMood('home');
  const n = ctx.created;
  m.setMood('home');
  assert.equal(ctx.created, n);
  m.setMood('nonsense');
  assert.equal(m.mood, 'none');
});

test('a suspended context schedules nothing and keeps the mood', () => {
  const ctx = fakeContext();
  const timers = fakeTimers();
  const m = createMusic(ctx, ctx.destination, { rng: seeded(1), every: timers.every, stopEvery: timers.stopEvery });
  ctx.state = 'suspended';
  m.setMood('square');
  const n = ctx.sources.length;
  for (let i = 0; i < 50; i++) timers.run();
  assert.equal(ctx.sources.length, n);
  assert.equal(m.mood, 'square');
  ctx.state = 'running';
  timers.run();
  assert.ok(ctx.sources.length > n);
});

test('hush fades out, the next setMood (even the same) brings it back', () => {
  const r = run('street', 1, 30);
  r.music.hush(1);
  assert.equal(r.music.mood, null);
  const n = r.ctx.created;
  r.music.setMood('street');
  assert.equal(r.music.mood, 'street');
  assert.ok(r.ctx.created > n);
});

test('radio steps through five stations', () => {
  const r = run('radio', 1, 10);
  const seen = [];
  for (let i = 0; i < 6; i++) seen.push(r.music.nextStation());
  assert.deepEqual(seen, [1, 2, 3, 4, 0, 1]);
});

test('dispose stops every source, disconnects everything and stops the timer', () => {
  const r = run('square', 4, 20);
  r.music.dispose();
  assert.equal(r.timers.fns.size, 0);
  for (const s of r.ctx.sources) assert.ok(s.stopped !== null, 'stopped');
  assert.equal(r.ctx.alive.size, 0);
  r.music.setMood('home'); // harmless after dispose
  r.timers.run();
});

test('sound: music and new one-shots are safe before unlock and with no Web Audio', () => {
  const s = createSound();
  for (const fn of ['right', 'knock', 'rattle', 'creak', 'doorShut', 'thud', 'chime', 'buzzer', 'star', 'kick', 'phoneUp', 'whisper', 'drip', 'whirr', 'shred', 'heart']) {
    assert.equal(typeof s[fn], 'function', fn);
    s[fn]();
  }
  s.setMusic('street');
  s.setMusicLevel(0.5);
  s.setTension(0.4);
  s.setVolume(0.3);
  assert.equal(s.volume, 0.3);
  assert.equal(s.nextStation(), 1);
  s.unlock(); // no AudioContext in Node: becomes a quiet no-op
  s.knock();
  s.dispose();
});

test('sound with a fake AudioContext: music starts on unlock, one-shots play, dispose is clean', () => {
  const ctx = fakeContext();
  globalThis.AudioContext = function AudioContext() { return ctx; };
  try {
    const s = createSound();
    s.setMusic('home');
    s.unlock();
    const before = ctx.sources.length;
    for (const fn of ['right', 'knock', 'rattle', 'creak', 'doorShut', 'thud', 'chime', 'buzzer', 'star', 'kick', 'phoneUp', 'whisper', 'drip', 'whirr', 'shred', 'heart', 'ding']) s[fn]();
    assert.ok(ctx.sources.length > before + 16);
    s.setVolume(0.5);
    s.setMuted(true);
    s.setMuted(false);
    s.hush(0.5);
    s.setMusic('home');
    assert.equal(s.nextStation(), 1);
    s.dispose();
  } finally {
    delete globalThis.AudioContext;
  }
});

test('on beats 1 and 3 the tune never rubs a semitone against the chord under it', () => {
  for (const mood of ['street', 'square', 'title', 'stairs']) {
    const c = createComposer(mood, { rng: seeded(9) });
    for (let i = 0; i < 20; i++) {
      const p = c.piece();
      const beat = 60 / p.bpm;
      const chordInsts = mood === 'title' ? ['pad'] : ['pluck', 'pad', 'strings', 'bass'];
      for (const n of p.notes) {
        const b = n.at / beat;
        if (chordInsts.includes(n.inst) || Math.abs(b - Math.round(b)) > 0.001 || Math.round(b) % 2) continue;
        if (!['bell', 'felt', 'whistle', 'clarinet', 'brass', 'flute'].includes(n.inst)) continue;
        for (const c2 of p.notes) {
          if (!chordInsts.includes(c2.inst) || c2.at > n.at + 0.05 || c2.at + c2.dur <= n.at + 0.01) continue;
          const iv = (((n.midi - c2.midi) % 12) + 12) % 12;
          assert.ok(iv !== 1 && iv !== 11, `${mood}: tune ${n.midi} against chord ${c2.midi}`);
        }
      }
    }
  }
});

test('a drone missed by a stalled timer joins late instead of leaving the piece silent', () => {
  const ctx = fakeContext();
  const timers = fakeTimers();
  const m = createMusic(ctx, ctx.destination, { rng: seeded(2), every: timers.every, stopEvery: timers.stopEvery });
  ctx.state = 'suspended';
  m.setMood('hallway', { seconds: 1 });
  ctx.state = 'running';
  ctx.currentTime = 1.5; // the first tick comes late: the drone was due at 0.15
  timers.run();
  assert.ok(m.voices >= 0);
  assert.ok(ctx.sources.some((s) => s.started >= 1.5 && s.stopped > 10), 'the hum started late and runs on');
});

test('a faded-out mood stops its long notes instead of running them silently', () => {
  const r = run('hallway', 3, 5);
  const longOnes = r.ctx.sources.filter((s) => s.stopped > 20);
  assert.ok(longOnes.length > 0);
  r.music.setMood('street', { seconds: 1 });
  for (let t = 5; t < 8; t += 0.2) {
    r.ctx.currentTime = t;
    r.timers.run();
  }
  for (const s of longOnes) assert.ok(s.stopped < 8, `still running until ${s.stopped}`);
});
