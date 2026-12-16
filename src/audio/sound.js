// Sound: every noise in the game, synthesized with the Web Audio API (no audio files).
//
// Signal path:
//   beds (ambience + chant) ────┐
//   layers (hum, station, wind) ┤
//   music (see music.js) ───────┤
//   fx (one-shot sounds) ───────┴─> master (mute, volume) ─> compressor ─> speakers
//
// Nothing sounds until unlock() is called from a user gesture (browser autoplay rules).
// If the browser has no AudioContext, or it throws, every method is a silent no-op.

import { createMusic, MUSIC_MOODS, STATION_COUNT } from './music.js';

const MASTER_LEVEL = 0.5;
const FADE = 0.5; // ambience cross-fade, seconds
const SILENT = 0.0001; // exponential ramps cannot reach 0

// Ambience target levels (on the beds bus).
const LEVEL = { hallway: 0.2, kitchen: 0.05 };
const AMBIENCES = ['none', 'hallway', 'kitchen', 'outside'];
const SURFACES = ['stone', 'grass', 'metal'];

// Layers: quiet loops over the ambience. Full-level gain per layer (on the layers bus).
// The last four are "called each frame" layers: they fade out by themselves when the caller stops.
const LAYERS = ['hum', 'station', 'wind', 'birds', 'crowd', 'machine', 'bus',
  'bees', 'water', 'mains', 'crickets', 'mixer', 'breeze', 'boat', 'trolley'];
const LAYER_MAX = {
  hum: 0.12, station: 0.1, wind: 0.12, birds: 0.09, crowd: 0.08, machine: 0.07, bus: 0.1,
  bees: 0.06, water: 0.1, mains: 0.06, crickets: 0.05, mixer: 0.06, breeze: 0.1, boat: 0.1, trolley: 0.08,
};
const PULSED = ['birds', 'crowd', 'machine', 'bus', 'bees', 'water', 'mains', 'crickets', 'mixer', 'breeze', 'boat', 'trolley'];

// The street fiddler's four tunes (made up for this game): [semitones above D4, beats], and how
// long each one lasts in seconds. -1 is a rest.
const FIDDLE_ROOT = 293.66;
const TUNES = [
  { seconds: 11, notes: [[0, 1], [4, 1], [7, 1], [9, 2], [7, 1], [4, 1], [5, 1], [4, 1], [2, 2], [0, 1], [2, 1], [4, 1], [7, 2], [9, 1], [11, 1],
    [12, 3], [11, 1], [9, 1], [7, 1], [9, 2], [7, 1], [4, 1], [2, 1], [4, 1], [0, 4]] },
  { seconds: 13, notes: [[7, 2], [5, 1], [3, 1], [2, 2], [-1, 1], [2, 1], [3, 1], [5, 1], [7, 3], [8, 1], [7, 1], [5, 1], [3, 2], [2, 2],
    [0, 2], [2, 1], [3, 1], [5, 2], [3, 1], [2, 1], [0, 1], [-2, 1], [0, 2], [-1, 1], [7, 1], [10, 2], [8, 1], [7, 1], [5, 1], [3, 1], [2, 4]] },
  { seconds: 12, notes: [[0, 1], [0, 1], [7, 1], [7, 1], [9, 1], [7, 1], [5, 2], [4, 1], [5, 1], [7, 2], [2, 1], [4, 1], [5, 2], [4, 1], [2, 1],
    [0, 2], [12, 1], [11, 1], [9, 1], [7, 1], [9, 1], [11, 1], [12, 2], [7, 1], [5, 1], [4, 1], [2, 1], [4, 1], [2, 1], [0, 4]] },
  { seconds: 14, notes: [[-5, 2], [0, 2], [2, 1], [3, 1], [5, 3], [3, 1], [2, 2], [0, 2], [-2, 2], [-5, 4], [-1, 1], [0, 1], [3, 1], [7, 2],
    [5, 1], [3, 1], [2, 1], [3, 2], [5, 1], [7, 1], [8, 3], [7, 1], [5, 2], [3, 2], [2, 2], [0, 4]] },
];

// The radio in another room: a dance band tune of four bars (made up), in eighths from C5.
// -1 holds the note before. Bass roots per bar in semitones above C3.
const RADIO_EIGHTH = 0.24;
const RADIO_TUNE = [
  0, -1, 4, 7, 9, -1, 7, 4, 5, -1, 9, -1, 12, 9, 7, 5, 7, -1, 11, 7, 14, -1, 12, 11, 12, -1, 7, -1, 4, -1, -1, -1,
  0, -1, 4, 7, 9, -1, 12, 9, 10, -1, 9, 5, 2, -1, 5, 9, 7, -1, 5, 4, 2, -1, 7, 11, 12, -1, -1, -1, 0, -1, -1, -1,
];
const RADIO_ROOTS = [0, 5, 7, 0, 0, 5, 7, 0];
const RADIO_SECONDS = 45;
const PULSE_GAP = 0.3; // seconds without a call before a pulsed layer fades

// Telephone tones heard in the receiver: [freq A, freq B, pattern of [on, off] seconds or null for steady].
const PHONE_TONES = {
  dial: [350, 440, null],
  ring: [400, 450, [0.4, 0.2, 0.4, 2.0]],
  busy: [480, 620, [0.375, 0.375]],
};
// Key tones: the two frequencies of each button.
const DTMF_ROW = [697, 770, 852, 941];
const DTMF_COL = [1209, 1336, 1477];
const DTMF_KEYS = '123456789*0#';

// Chant: 16 beats per cycle. Numbers are pitches (Hz, a child's range), 0 is a rest.
const CHANT_BEAT = 0.36;
const CHANT_STEPS = [
  294, 294, 330, 0,
  294, 294, 262, 0,
  294, 294, 294, 330, 294, 0, 0, 0,
];
// Vowel formants (F1, F2) for a child's voice; cycled per syllable.
const VOWELS = [[1000, 1500], [620, 1050], [460, 1200]];
const CHANT_MAX = 0.15;

const rand = (a, b) => a + Math.random() * (b - a);
const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

// Wrap a method so it can never throw into game code.
const safe = (fn) => (...args) => {
  try {
    return fn(...args);
  } catch (e) {
    return undefined;
  }
};

// Promises from resume()/suspend()/close() may reject; swallow that quietly.
const quiet = (p) => {
  if (p && typeof p.catch === 'function') p.catch(() => {});
};

export function createSound() {
  let ctx = null;
  let failed = false;
  let disposed = false;
  let master = null;
  let beds = null;
  let fx = null;
  let noiseBuf = null;

  let muted = false;
  let wantedAmbience = 'none'; // remembered before unlock
  let ambienceName = null; // what is playing now (null after hush, so any name restarts)
  let ambience = null; // { gain, sources, nodes, gate }

  let chant = null; // persistent chant voices while it runs

  let volume = 1; // player's volume setting, 0..1, on top of MASTER_LEVEL

  let music = null; // created on unlock
  let wantedMusic = 'none'; // remembered before unlock and across a hush
  let musicLevel = 0.7;
  let tension = 0;
  let station = 0;

  let layersBus = null;
  const layers = Object.fromEntries(LAYERS.map((n) => [n, null]));
  const wantedLayers = Object.fromEntries(LAYERS.map((n) => [n, 0])); // remembered before unlock
  const pulsedAt = Object.fromEntries(PULSED.map((n) => [n, -1])); // when each was last called
  let pulseTimer = null;
  let phoneLine = null; // { a, b, gate } while a receiver tone is playing

  // ---------- setup ----------

  function unlock() {
    if (disposed || failed) return;
    if (!ctx) {
      const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (typeof Ctor !== 'function') {
        failed = true;
        return;
      }
      try {
        ctx = new Ctor();
        build();
      } catch (e) {
        failed = true;
        ctx = null;
        return;
      }
      applyMute(true);
      startAmbience(wantedAmbience);
      for (const name of LAYERS) applyLayer(name, wantedLayers[name]);
      try {
        startMusic();
      } catch (e) {
        music = null; // music is a nicety: the rest of the sound still works without it
      }
    }
    if (ctx.state !== 'running') quiet(ctx.resume());
  }

  function build() {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 12;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    comp.connect(ctx.destination);

    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_LEVEL * volume;
    master.connect(comp);

    beds = ctx.createGain();
    beds.connect(master);
    fx = ctx.createGain();
    fx.connect(master);
    layersBus = ctx.createGain();
    layersBus.connect(master);

    // One shared 2 s white-noise buffer; every noisy sound reads from a random offset.
    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  const ready = () => !!ctx && !failed && !disposed;
  const now = () => ctx.currentTime;

  // ---------- small building blocks ----------

  // Disconnect a chain once its source has stopped, so long sessions do not leak.
  function cleanupOnEnd(src, nodes) {
    src.onended = () => {
      for (const n of nodes) {
        try { n.disconnect(); } catch (e) { /* already gone */ }
      }
    };
  }

  // Percussive envelope: fast rise to peak, exponential fall.
  function envelope(param, t, peak, attack, decay) {
    param.setValueAtTime(SILENT, t);
    param.exponentialRampToValueAtTime(Math.max(peak, SILENT * 2), t + attack);
    param.exponentialRampToValueAtTime(SILENT, t + attack + decay);
  }

  // One oscillator note with an envelope; optional pitch glide to freqEnd.
  function tone({ type = 'sine', freq = 440, freqEnd = 0, t = now(), attack = 0.005, decay = 0.2, peak = 0.1, dest = fx }) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd > 0) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + decay);
    envelope(g.gain, t, peak, attack, decay);
    osc.connect(g);
    g.connect(dest);
    cleanupOnEnd(osc, [osc, g]);
    osc.start(t);
    osc.stop(t + attack + decay + 0.05);
  }

  // A burst of filtered noise with an envelope; optional filter sweep to freqEnd.
  function noise({ t = now(), attack = 0.005, decay = 0.1, peak = 0.1, filter = 'lowpass', freq = 1000, freqEnd = 0, q = 0.7, rate = 1, dest = fx }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd > 0) f.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + decay);
    f.Q.value = q;
    const g = ctx.createGain();
    envelope(g.gain, t, peak, attack, decay);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    cleanupOnEnd(src, [src, f, g]);
    src.start(t, rand(0, 1.8));
    src.stop(t + attack + decay + 0.05);
  }

  // Short electrical tick (flicker, relay).
  function tick(t, peak = 0.05) {
    noise({ t, attack: 0.001, decay: 0.012, peak, filter: 'highpass', freq: 3000 });
  }

  // Relay clack: a bright snap plus a small low knock.
  function clack(t, strength = 1) {
    noise({ t, attack: 0.001, decay: 0.03, peak: 0.16 * strength, filter: 'bandpass', freq: 2200, q: 1.5 });
    tone({ type: 'sine', freq: 160, freqEnd: 90, t, attack: 0.002, decay: 0.06, peak: 0.12 * strength });
  }

  // ---------- ambience ----------

  // Sources for a bed; returns { gain, sources, nodes, gate } or null for silence.
  function makeAmbience(name) {
    if (name === 'hallway') return makeBuzz();
    if (name === 'kitchen') return makeFridge();
    return null; // 'none' and 'outside' are deliberate silence
  }

  function makeBuzz() {
    const out = ctx.createGain();
    out.gain.value = 0;
    const gate = ctx.createGain(); // flicker / lights-out cut the buzz here
    const wobble = ctx.createGain();
    gate.connect(wobble);
    wobble.connect(out);
    out.connect(beds);
    const sources = [];
    const nodes = [out, gate, wobble];

    // Mains hum: pure 100 Hz plus a buzzy 100 Hz saw softened by a low-pass (gives harmonics).
    const hum = ctx.createOscillator();
    hum.frequency.value = 100;
    const humG = ctx.createGain();
    humG.gain.value = 0.35;
    hum.connect(humG);
    humG.connect(gate);

    const buzz = ctx.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.value = 100;
    const buzzLp = ctx.createBiquadFilter();
    buzzLp.type = 'lowpass';
    buzzLp.frequency.value = 700;
    buzzLp.Q.value = 1.2;
    const buzzG = ctx.createGain();
    buzzG.gain.value = 0.22;
    buzz.connect(buzzLp);
    buzzLp.connect(buzzG);
    buzzG.connect(gate);

    // 200 / 300 Hz carry the hum on small laptop speakers that cannot play 100 Hz.
    const h2 = ctx.createOscillator();
    h2.frequency.value = 200;
    const h2G = ctx.createGain();
    h2G.gain.value = 0.18;
    h2.connect(h2G);
    h2G.connect(gate);
    const h3 = ctx.createOscillator();
    h3.frequency.value = 300;
    const h3G = ctx.createGain();
    h3G.gain.value = 0.08;
    h3.connect(h3G);
    h3G.connect(gate);

    // Thin high whine from the ballast, kept very quiet so it is not tiring.
    const whine = ctx.createOscillator();
    whine.frequency.value = 7350;
    const whineG = ctx.createGain();
    whineG.gain.value = 0.012;
    whine.connect(whineG);
    whineG.connect(gate);

    // Slow wobble in loudness, and a slower drift in the whine's pitch, so it feels alive.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.23;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.12;
    lfo.connect(lfoDepth);
    lfoDepth.connect(wobble.gain);
    const drift = ctx.createOscillator();
    drift.frequency.value = 0.07;
    const driftDepth = ctx.createGain();
    driftDepth.gain.value = 9; // cents
    drift.connect(driftDepth);
    driftDepth.connect(whine.detune);

    sources.push(hum, buzz, h2, h3, whine, lfo, drift);
    nodes.push(humG, buzzLp, buzzG, h2G, h3G, whineG, lfoDepth, driftDepth);
    return { gain: out, sources, nodes, gate, level: LEVEL.hallway };
  }

  function makeFridge() {
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(beds);
    const sources = [];
    const nodes = [out];
    // Compressor hum with a few harmonics, plus a whisper of low rumble.
    for (const [freq, g] of [[60, 0.5], [120, 0.35], [180, 0.18], [240, 0.1]]) {
      const o = ctx.createOscillator();
      o.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(out);
      sources.push(o);
      nodes.push(og);
    }
    const rumble = ctx.createBufferSource();
    rumble.buffer = noiseBuf;
    rumble.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const rg = ctx.createGain();
    rg.gain.value = 0.25;
    rumble.connect(lp);
    lp.connect(rg);
    rg.connect(out);
    sources.push(rumble);
    nodes.push(lp, rg);
    return { gain: out, sources, nodes, gate: null, level: LEVEL.kitchen };
  }

  function stopAmbience(fade) {
    const old = ambience;
    ambience = null;
    if (!old) return;
    const t = now();
    const g = old.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + fade);
    const end = t + fade + 0.1;
    const all = [...old.sources, ...old.nodes];
    old.sources.forEach((s, i) => {
      if (i === 0) cleanupOnEnd(s, all); // one handler tears the whole bed down
      s.stop(end);
    });
  }

  function startAmbience(name) {
    ambienceName = name;
    stopAmbience(FADE);
    const bed = makeAmbience(name);
    if (!bed) return;
    const t = now();
    for (const s of bed.sources) s.start(t);
    bed.gain.gain.setValueAtTime(0, t);
    bed.gain.gain.linearRampToValueAtTime(bed.level, t + FADE);
    ambience = bed;
  }

  function setAmbience(name) {
    const n = AMBIENCES.includes(name) ? name : 'none';
    wantedAmbience = n;
    if (!ready()) return;
    fx.gain.cancelScheduledValues(now());
    fx.gain.setValueAtTime(1, now()); // in case a hush is still fading
    beds.gain.cancelScheduledValues(now());
    beds.gain.setValueAtTime(1, now());
    if (n === ambienceName) return;
    startAmbience(n);
  }

  // The buzz gate, if the hallway buzz is playing.
  const buzzGate = () => (ambience && ambience.gate ? ambience.gate.gain : null);

  // ---------- mute ----------

  function applyMute(instant) {
    if (!ready()) return;
    const t = now();
    const g = master.gain;
    g.cancelScheduledValues(t);
    const target = muted ? 0 : MASTER_LEVEL * volume;
    if (instant) g.setValueAtTime(target, t);
    else g.setTargetAtTime(target, t, 0.05);
  }

  function setMuted(flag) {
    muted = !!flag;
    applyMute(false);
  }

  // Master volume 0..1. Covers everything, music included, because it all goes through master.
  function setVolume(v) {
    volume = Math.min(Math.max(num(v, volume), 0), 1);
    applyMute(false);
  }

  // ---------- music ----------

  // The composer lives in music.js; it gets its own bus into the master.
  function startMusic() {
    const bus = ctx.createGain();
    bus.connect(master);
    music = createMusic(ctx, bus, { station });
    music.setLevel(musicLevel);
    music.setTension(tension);
    music.setMood(wantedMusic, { seconds: 2 });
  }

  function setMusic(mood, opts) {
    const m = MUSIC_MOODS.includes(mood) ? mood : 'none';
    const o = opts && typeof opts === 'object' ? opts : {};
    wantedMusic = m;
    if (!ready() || !music) return;
    music.setMood(m, { seconds: num(o.seconds, 3) });
  }

  function setMusicLevel(v) {
    musicLevel = Math.min(Math.max(num(v, musicLevel), 0), 1);
    if (ready() && music) music.setLevel(musicLevel);
  }

  // Hallway tension 0..1 (from the EXIT sign's number): more layers, a slow heartbeat.
  function setTension(v) {
    tension = Math.min(Math.max(num(v, tension), 0), 1);
    if (ready() && music) music.setTension(tension);
  }

  // The radio at home: step to the next of five stations. Returns its index 0..4.
  function nextStation() {
    if (ready() && music) station = music.nextStation();
    else station = (station + 1) % STATION_COUNT;
    return station;
  }

  // ---------- one-shot sounds ----------

  function footstep(opts) {
    if (!ready()) return;
    const o = opts && typeof opts === 'object' ? opts : {};
    const soft = !!o.soft;
    const surface = SURFACES.includes(o.surface) ? o.surface : 'stone';
    // Pick the random variation once so the echo repeats the same step.
    const p = {
      surface,
      peak: (soft ? 0.09 : 0.2) * rand(0.8, 1.1),
      freq: rand(240, 340),
      rate: rand(0.85, 1.15),
      decay: rand(0.09, 0.14),
      click: rand(0.015, 0.03) * (soft ? 0.5 : 1),
      clickFreq: rand(2500, 4000),
      ring: rand(380, 460),
    };
    playStep(now(), p, 1, 1);
    if (o.echo) playStep(now() + 0.5, p, 0.35, 0.55); // comes back half a second late, duller
  }

  function playStep(t, p, gain, dull) {
    if (p.surface === 'grass') {
      // Grass: a soft thud with a dry rustle and no hard heel click.
      noise({ t, attack: 0.006, decay: p.decay, peak: p.peak * 0.5 * gain, filter: 'lowpass', freq: p.freq * 0.8 * dull, q: 0.7, rate: p.rate });
      noise({ t, attack: 0.01, decay: p.decay * 1.2, peak: p.peak * 0.18 * gain * dull, filter: 'bandpass', freq: 2400 * dull, q: 0.6 });
      return;
    }
    noise({ t, attack: 0.004, decay: p.decay, peak: p.peak * gain, filter: 'lowpass', freq: p.freq * dull, q: 1, rate: p.rate });
    noise({ t, attack: 0.001, decay: 0.012, peak: p.click * gain * dull, filter: 'highpass', freq: p.clickFreq * dull });
    if (p.surface === 'metal') {
      // Metal: the plate rings faintly after the step.
      tone({ type: 'triangle', freq: p.ring * dull, t, attack: 0.002, decay: 0.22, peak: 0.03 * gain });
      tone({ freq: p.ring * 2.71 * dull, t, attack: 0.002, decay: 0.12, peak: 0.012 * gain * dull });
    }
  }

  // Wristband ding: a clean bell, identical every time (no randomness). The loudest sound.
  function ding() {
    if (!ready()) return;
    const t = now();
    tone({ freq: 1318.5, t, attack: 0.004, decay: 0.6, peak: 0.18 });
    tone({ freq: 1975.5, t, attack: 0.004, decay: 0.42, peak: 0.07 });
    tone({ freq: 2637, t, attack: 0.003, decay: 0.25, peak: 0.04 });
  }

  // Wristband warning: two short low beeps.
  function blip() {
    if (!ready()) return;
    const t = now();
    tone({ type: 'triangle', freq: 392, t, attack: 0.006, decay: 0.09, peak: 0.16 });
    tone({ type: 'triangle', freq: 392, t: t + 0.16, attack: 0.006, decay: 0.09, peak: 0.16 });
  }

  // Scanner: two quick rising tones.
  function scan() {
    if (!ready()) return;
    const t = now();
    tone({ freq: 880, freqEnd: 1180, t, attack: 0.005, decay: 0.07, peak: 0.12 });
    tone({ freq: 1175, freqEnd: 1568, t: t + 0.1, attack: 0.005, decay: 0.08, peak: 0.12 });
  }

  // Fluorescent flicker: the buzz stutters a few times, with electrical ticks.
  function flicker() {
    if (!ready()) return;
    const t = now();
    const gate = buzzGate();
    const gaps = 2 + Math.floor(Math.random() * 3); // 2-4
    const slot = 0.3 / gaps;
    if (gate) {
      gate.cancelScheduledValues(t);
      gate.setValueAtTime(1, t);
    }
    for (let i = 0; i < gaps; i++) {
      const start = t + i * slot + rand(0, slot * 0.4);
      const len = rand(0.02, 0.05);
      if (gate) {
        gate.setTargetAtTime(0, start, 0.003);
        gate.setTargetAtTime(1, start + len, 0.004);
      }
      tick(start, rand(0.03, 0.06));
      if (Math.random() < 0.5) tick(start + len, rand(0.02, 0.04));
    }
  }

  // Lights cut out: relay clack, buzz silent at once, back after `duration` with a softer clack.
  function lightsOut(duration) {
    if (!ready()) return;
    const d = Math.min(Math.max(num(duration, 0.31), 0.02), 30);
    const t = now();
    clack(t, 1);
    clack(t + d, 0.5);
    const gate = buzzGate();
    if (gate) {
      gate.cancelScheduledValues(t);
      gate.setValueAtTime(gate.value, t);
      gate.setTargetAtTime(0, t, 0.003);
      gate.setTargetAtTime(1, t + d, 0.01);
    }
  }

  // Heavy door: short slide, low thud, brief hiss. About 1.2 s.
  function doorSeal() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.08, decay: 0.5, peak: 0.12, filter: 'bandpass', freq: 700, freqEnd: 300, q: 1.2 });
    tone({ freq: 75, freqEnd: 38, t: t + 0.55, attack: 0.004, decay: 0.3, peak: 0.22 });
    noise({ t: t + 0.55, attack: 0.003, decay: 0.15, peak: 0.16, filter: 'lowpass', freq: 220 });
    noise({ t: t + 0.7, attack: 0.02, decay: 0.45, peak: 0.05, filter: 'highpass', freq: 4000, freqEnd: 6000 });
  }

  // Door opening: a soft pneumatic slide of about 0.8 s.
  function doorSlide() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.15, decay: 0.6, peak: 0.1, filter: 'bandpass', freq: 900, freqEnd: 1500, q: 0.9 });
    noise({ t, attack: 0.05, decay: 0.25, peak: 0.04, filter: 'highpass', freq: 3500 });
    noise({ t, attack: 0.2, decay: 0.55, peak: 0.06, filter: 'lowpass', freq: 160 });
  }

  // Old wall telephone: two bells struck by a fast clapper, one double ring of about 1.6 s.
  // The clapper only moves one gain, so a ring costs a handful of nodes, not one per strike.
  function ring(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0) return;
    const t = now();
    const peak = 0.07 * l;
    const strike = ctx.createGain();
    strike.gain.setValueAtTime(0, t);
    const lp = ctx.createBiquadFilter(); // an old bell behind a metal cover, not a bright one
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    strike.connect(lp);
    lp.connect(fx);
    const bells = [[1150, 0.5], [1390, 0.4], [1150 * 2.76, 0.12]].map(([freq, g]) => {
      const o = ctx.createOscillator();
      o.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(strike);
      return [o, og];
    });
    for (const start of [0, 0.85]) {
      const s0 = t + start;
      for (let i = 0; i < 12; i++) {
        const ts = s0 + i * 0.05; // a 20 Hz clapper
        strike.gain.setTargetAtTime(peak, ts, 0.002);
        strike.gain.setTargetAtTime(peak * 0.4, ts + 0.008, 0.02);
      }
      strike.gain.setTargetAtTime(0, s0 + 0.6, 0.07);
    }
    const end = t + 1.85;
    const all = [strike, lp];
    for (const [o, og] of bells) all.push(o, og);
    cleanupOnEnd(bells[0][0], all);
    for (const [o] of bells) {
      o.start(t);
      o.stop(end);
    }
  }

  // A sheet of paper picked up or turned: a soft swish and two small crinkles.
  function paper() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.04, decay: 0.18, peak: 0.05, filter: 'bandpass', freq: 1800, freqEnd: 3200, q: 0.8 });
    noise({ t: t + rand(0.03, 0.06), attack: 0.002, decay: 0.03, peak: 0.025, filter: 'highpass', freq: 4000 });
    noise({ t: t + rand(0.1, 0.15), attack: 0.002, decay: 0.025, peak: 0.018, filter: 'highpass', freq: 5000 });
  }

  // "You noticed something": two short, dry notes stepping down. Quieter than the ding.
  function notice() {
    if (!ready()) return;
    const t = now();
    tone({ type: 'triangle', freq: 523, t, attack: 0.004, decay: 0.08, peak: 0.07 });
    tone({ type: 'triangle', freq: 494, t: t + 0.11, attack: 0.004, decay: 0.12, peak: 0.06 });
  }

  // Jump: soles leaving the floor and a brush of cloth.
  function jump() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.002, decay: 0.05, peak: 0.07, filter: 'lowpass', freq: 400 });
    noise({ t, attack: 0.03, decay: 0.14, peak: 0.035, filter: 'bandpass', freq: 1100, freqEnd: 1800, q: 0.7 });
  }

  // Landing: a heavier thud than a step, a low body knock and a settle of cloth.
  function land(strength = 1) {
    if (!ready()) return;
    const s = Math.min(Math.max(num(strength, 1), 0.2), 1.2);
    const t = now();
    noise({ t, attack: 0.003, decay: 0.16, peak: 0.24 * s, filter: 'lowpass', freq: 260, q: 1 });
    tone({ freq: 95, freqEnd: 50, t, attack: 0.003, decay: 0.12, peak: 0.1 * s });
    noise({ t: t + 0.02, attack: 0.02, decay: 0.12, peak: 0.03 * s, filter: 'bandpass', freq: 1300, q: 0.7 });
  }

  // Menu click: barely there.
  function click() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.001, decay: 0.008, peak: 0.03, filter: 'highpass', freq: 2500 });
    tone({ freq: 1800, t, attack: 0.001, decay: 0.02, peak: 0.012 });
  }

  // One dry clock tick. `level` (0..1) is how near the clock is.
  function clockTick(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0.01) return;
    const t = now();
    noise({ t, attack: 0.001, decay: 0.015, peak: 0.06 * l, filter: 'bandpass', freq: 3500, q: 4 });
    tone({ freq: 2400, t, attack: 0.001, decay: 0.01, peak: 0.015 * l });
  }

  // Correct answer on the wristband: the ding's bell, then a second one a fourth higher.
  // Shares bell() with nothing random in it, so it sounds the same every time.
  function bell(t, freq, scale) {
    tone({ freq, t, attack: 0.004, decay: 0.5, peak: 0.16 * scale });
    tone({ freq: freq * 1.5, t, attack: 0.004, decay: 0.35, peak: 0.06 * scale });
    tone({ freq: freq * 2, t, attack: 0.003, decay: 0.2, peak: 0.035 * scale });
  }

  function right() {
    if (!ready()) return;
    const t = now();
    bell(t, 1318.5, 0.8);
    bell(t + 0.12, 1760, 1);
  }

  // Three knuckles on a wooden door.
  function knock() {
    if (!ready()) return;
    const t = now();
    for (const [dt, s] of [[0, 1], [0.17, 0.9], [0.32, 1]]) {
      tone({ freq: rand(170, 190), freqEnd: 120, t: t + dt, attack: 0.002, decay: 0.08, peak: 0.2 * s });
      noise({ t: t + dt, attack: 0.001, decay: 0.04, peak: 0.12 * s, filter: 'bandpass', freq: 900, q: 1.5 });
    }
  }

  // A fist on a wooden door, and the whole frame with it.
  function pound() {
    if (!ready()) return;
    const t = now();
    for (const [dt, s] of [[0, 1], [0.3, 0.95], [0.6, 1], [0.86, 1.1]]) {
      tone({ freq: rand(92, 104), freqEnd: 52, t: t + dt, attack: 0.002, decay: 0.2, peak: 0.3 * s });
      noise({ t: t + dt, attack: 0.001, decay: 0.09, peak: 0.24 * s, filter: 'lowpass', freq: 520, q: 1 });
      noise({ t: t + dt + 0.03, attack: 0.002, decay: 0.09, peak: 0.05 * s, filter: 'bandpass', freq: 2500, q: 4 });
    }
  }

  // --- The street: cars and the bus. `level` (0 to 1) is how near they are. ---

  // --- Animals ---
  // A dog, once or twice. `size` (0.6 to 1.3): the smaller, the higher.
  function bark(size = 1) {
    if (!ready()) return;
    const t = now();
    const f = 430 / Math.min(Math.max(num(size, 1), 0.5), 1.5);
    for (const [dt, g] of rand(0, 1) < 0.5 ? [[0, 1]] : [[0, 1], [0.24, 0.85]]) {
      tone({ type: 'sawtooth', freq: f * 0.8, freqEnd: f * 0.55, t: t + dt, attack: 0.012, decay: 0.11, peak: 0.05 * g });
      tone({ type: 'triangle', freq: f * 1.5, freqEnd: f * 0.8, t: t + dt, attack: 0.008, decay: 0.1, peak: 0.12 * g });
      noise({ t: t + dt, attack: 0.006, decay: 0.08, peak: 0.07 * g, filter: 'bandpass', freq: f * 3, q: 1.2 });
    }
  }
  // A cat, pleased.
  function purr() {
    if (!ready()) return;
    const t = now();
    for (let i = 0; i < 30; i++) noise({ t: t + i * 0.042, attack: 0.006, decay: 0.03, peak: (i % 16 < 8 ? 0.07 : 0.05) * Math.sin(((i + 1) / 31) * Math.PI), filter: 'lowpass', freq: 190, q: 1 });
  }
  // Pigeons, all at once.
  function flutter(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0) return;
    const t = now();
    for (let i = 0; i < 18; i++) noise({ t: t + i * 0.052 + rand(0, 0.02), attack: 0.004, decay: 0.035, peak: 0.05 * l * (1 - i / 22), filter: 'bandpass', freq: rand(900, 1700), q: 1 });
  }

  // A small, polite car horn.
  function horn(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0) return;
    const t = now();
    for (const [freq, g] of [[392, 1], [494, 0.8]]) {
      tone({ type: 'square', freq, t, attack: 0.012, decay: 0.34, peak: 0.045 * g * l });
      tone({ type: 'triangle', freq, t, attack: 0.012, decay: 0.36, peak: 0.07 * g * l });
    }
  }
  // Tyres that stop in time.
  function brake(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0) return;
    const t = now();
    noise({ t, attack: 0.03, decay: 0.42, peak: 0.07 * l, filter: 'bandpass', freq: 2300, freqEnd: 1500, q: 5 });
    noise({ t: t + 0.36, attack: 0.004, decay: 0.12, peak: 0.12 * l, filter: 'lowpass', freq: 240 });
  }
  // Air let out: the doors of the bus.
  function hiss(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0) return;
    const t = now();
    noise({ t, attack: 0.02, decay: 0.75, peak: 0.09 * l, filter: 'highpass', freq: 2600, freqEnd: 5200 });
    noise({ t: t + 0.55, attack: 0.004, decay: 0.1, peak: 0.12 * l, filter: 'lowpass', freq: 320 });
  }
  // One car going by.
  function carPass(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0) return;
    const t = now();
    noise({ t, attack: 0.75, decay: 1.2, peak: 0.1 * l, filter: 'lowpass', freq: 620, freqEnd: 260, q: 0.6 });
    tone({ type: 'triangle', freq: 82, freqEnd: 64, t, attack: 0.75, decay: 1.1, peak: 0.035 * l });
  }
  // A coin dropped into a machine.
  function coin() {
    if (!ready()) return;
    const t = now();
    [[0, 2350], [0.07, 3140], [0.19, 1980]].forEach(([dt, freq]) => {
      tone({ type: 'triangle', freq, t: t + dt, attack: 0.001, decay: 0.16, peak: 0.06 });
      noise({ t: t + dt, attack: 0.001, decay: 0.02, peak: 0.04, filter: 'highpass', freq: 5200 });
    });
    noise({ t: t + 0.34, attack: 0.002, decay: 0.07, peak: 0.1, filter: 'lowpass', freq: 500 });
  }
  // Cloth and hands along the ground.
  function rustle() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.07, decay: 0.16, peak: rand(0.035, 0.05), filter: 'bandpass', freq: rand(900, 1500), freqEnd: 700, q: 0.7 });
    noise({ t: t + 0.12, attack: 0.004, decay: 0.07, peak: 0.05, filter: 'lowpass', freq: 300 });
  }
  // Somebody whistling two notes, a street away.
  function whistle() {
    if (!ready()) return;
    const t = now();
    tone({ freq: 1180, freqEnd: 1320, t, attack: 0.05, decay: 0.3, peak: 0.035 });
    tone({ freq: 1320, freqEnd: 990, t: t + 0.42, attack: 0.05, decay: 0.5, peak: 0.035 });
  }

  // A locked handle: two short metal clacks that go nowhere.
  function rattle() {
    if (!ready()) return;
    const t = now();
    for (const dt of [0, 0.09, 0.2, 0.28]) {
      noise({ t: t + dt, attack: 0.001, decay: 0.03, peak: 0.09, filter: 'bandpass', freq: rand(2200, 2800), q: 4 });
      tone({ type: 'triangle', freq: rand(600, 700), t: t + dt, attack: 0.001, decay: 0.05, peak: 0.025 });
    }
  }

  // A door opening slowly on a dry hinge: a rising, scratchy groan. `pitch` above 1 is a
  // smaller door.
  function creak({ pitch = 1 } = {}) {
    if (!ready()) return;
    const k = Math.min(Math.max(num(pitch, 1), 0.5), 4);
    const t = now();
    tone({ type: 'sawtooth', freq: 160 * k, freqEnd: 240 * k, t, attack: 0.15 / k, decay: 0.7 / k, peak: 0.035 });
    tone({ type: 'sawtooth', freq: 330 * k, freqEnd: 410 * k, t: t + 0.1 / k, attack: 0.1 / k, decay: 0.5 / k, peak: 0.015 });
    noise({ t, attack: 0.2 / k, decay: 0.6 / k, peak: 0.04, filter: 'bandpass', freq: 1200 * k, freqEnd: 1700 * k, q: 3 });
  }

  // A door closing: a latch click and a low thump.
  function doorShut() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.003, decay: 0.18, peak: 0.22, filter: 'lowpass', freq: 240 });
    tone({ freq: 90, freqEnd: 50, t, attack: 0.003, decay: 0.18, peak: 0.16 });
    noise({ t: t + 0.04, attack: 0.001, decay: 0.03, peak: 0.08, filter: 'bandpass', freq: 2600, q: 3 });
  }

  // Something heavy and soft hits the floor.
  function thud() {
    if (!ready()) return;
    const t = now();
    tone({ freq: 70, freqEnd: 40, t, attack: 0.004, decay: 0.25, peak: 0.22 });
    noise({ t, attack: 0.003, decay: 0.2, peak: 0.18, filter: 'lowpass', freq: 180 });
  }

  // A public address chime: three notes up, then a faint room tone as the line stays open.
  function chime() {
    if (!ready()) return;
    const t = now();
    [523.3, 659.3, 784].forEach((f, i) => {
      tone({ type: 'triangle', freq: f, t: t + i * 0.42, attack: 0.006, decay: 1.1, peak: 0.09 });
      tone({ freq: f * 2, t: t + i * 0.42, attack: 0.004, decay: 0.5, peak: 0.02 });
    });
    noise({ t: t + 1.3, attack: 0.3, decay: 1.4, peak: 0.02, filter: 'lowpass', freq: 400 });
  }

  // Wrong: a soft, comic two-step buzz down.
  function buzzer() {
    if (!ready()) return;
    const t = now();
    tone({ type: 'square', freq: 196, t, attack: 0.01, decay: 0.16, peak: 0.04 });
    tone({ type: 'square', freq: 147, t: t + 0.2, attack: 0.01, decay: 0.3, peak: 0.045 });
  }

  // A tiny reward jingle: four quick rising notes.
  function star() {
    if (!ready()) return;
    const t = now();
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
      tone({ type: 'triangle', freq: f, t: t + i * 0.07, attack: 0.003, decay: 0.25, peak: 0.07 });
    });
  }

  // A rubber ball kicked: a hollow bonk.
  function kick() {
    if (!ready()) return;
    const t = now();
    tone({ freq: 220, freqEnd: 140, t, attack: 0.002, decay: 0.12, peak: 0.16 });
    noise({ t, attack: 0.001, decay: 0.03, peak: 0.08, filter: 'lowpass', freq: 600 });
  }

  // A receiver lifted, then the line hums for a second.
  function phoneUp() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.002, decay: 0.06, peak: 0.1, filter: 'bandpass', freq: 800, q: 1.5 });
    tone({ freq: 350, t: t + 0.15, attack: 0.03, decay: 1.1, peak: 0.03 });
    tone({ freq: 440, t: t + 0.15, attack: 0.03, decay: 1.1, peak: 0.03 });
  }

  // Breath without words: two soft swells of high noise.
  function whisper() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.25, decay: 0.45, peak: 0.035, filter: 'bandpass', freq: 2600, freqEnd: 3400, q: 2 });
    noise({ t: t + 0.6, attack: 0.2, decay: 0.5, peak: 0.03, filter: 'bandpass', freq: 3000, freqEnd: 2200, q: 2 });
  }

  // One drop of water in a tiled room, with a little echo. `level` (0..1) is how near.
  function drip(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0.01) return;
    const t = now();
    const f = rand(1400, 2000);
    tone({ freq: f, freqEnd: f * 1.6, t, attack: 0.002, decay: 0.07, peak: 0.08 * l });
    tone({ freq: f, freqEnd: f * 1.6, t: t + 0.19, attack: 0.002, decay: 0.07, peak: 0.025 * l });
  }

  // A vending machine: a motor for a second, then something drops into the tray.
  function whirr() {
    if (!ready()) return;
    const t = now();
    tone({ type: 'sawtooth', freq: 70, freqEnd: 64, t, attack: 0.08, decay: 0.95, peak: 0.03 });
    noise({ t, attack: 0.08, decay: 0.95, peak: 0.04, filter: 'bandpass', freq: 500, q: 1 });
    tone({ freq: 140, freqEnd: 70, t: t + 1.1, attack: 0.003, decay: 0.12, peak: 0.16 });
    noise({ t: t + 1.1, attack: 0.002, decay: 0.08, peak: 0.1, filter: 'bandpass', freq: 1800, q: 2 });
  }

  // A paper shredder: motor and tearing for about a second.
  function shred() {
    if (!ready()) return;
    const t = now();
    tone({ type: 'sawtooth', freq: 48, t, attack: 0.05, decay: 1.1, peak: 0.035 });
    noise({ t, attack: 0.05, decay: 1.1, peak: 0.08, filter: 'bandpass', freq: 2200, q: 0.8 });
    noise({ t: t + 0.1, attack: 0.05, decay: 0.8, peak: 0.05, filter: 'highpass', freq: 5000 });
  }

  // One heartbeat: lub-dub. Triangle plus a dull knock of noise, because a pure 60 Hz sine
  // is silent on laptop speakers.
  function heart() {
    if (!ready()) return;
    const t = now();
    tone({ type: 'triangle', freq: 90, freqEnd: 50, t, attack: 0.005, decay: 0.15, peak: 0.2 });
    noise({ t, attack: 0.004, decay: 0.08, peak: 0.08, filter: 'lowpass', freq: 320 });
    tone({ type: 'triangle', freq: 82, freqEnd: 46, t: t + 0.22, attack: 0.005, decay: 0.13, peak: 0.14 });
    noise({ t: t + 0.22, attack: 0.004, decay: 0.07, peak: 0.05, filter: 'lowpass', freq: 300 });
  }

  // ---------- telephones ----------

  // A telephone box ringing out in the street: a lighter, quicker bell than the one in a house,
  // and duller the further away it is. `level` 0..1 is how near; one double ring each call.
  function streetRing(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0.01) return;
    const t = now();
    const peak = 0.06 * l;
    const strike = ctx.createGain();
    strike.gain.setValueAtTime(0, t);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900 + 3000 * l; // far away: only the low part of the bell carries
    strike.connect(lp);
    lp.connect(fx);
    const bells = [[1480, 0.5], [1760, 0.35], [1480 * 2.4, 0.08]].map(([freq, g]) => {
      const o = ctx.createOscillator();
      o.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(strike);
      return [o, og];
    });
    for (const start of [0, 0.6]) {
      const s0 = t + start;
      for (let i = 0; i < 10; i++) {
        const ts = s0 + i * 0.04; // a 25 Hz clapper
        strike.gain.setTargetAtTime(peak, ts, 0.002);
        strike.gain.setTargetAtTime(peak * 0.35, ts + 0.007, 0.015);
      }
      strike.gain.setTargetAtTime(0, s0 + 0.4, 0.05);
    }
    const end = t + 1.3;
    const all = [strike, lp];
    for (const [o, og] of bells) all.push(o, og);
    cleanupOnEnd(bells[0][0], all);
    for (const [o] of bells) {
      o.start(t);
      o.stop(end);
    }
  }

  // The receiver comes off the hook: a plastic knock and a click of the cradle.
  function pickUp() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.002, decay: 0.05, peak: 0.1, filter: 'bandpass', freq: 900, q: 1.4 });
    tone({ type: 'triangle', freq: 210, freqEnd: 120, t: t + 0.01, attack: 0.002, decay: 0.06, peak: 0.08 });
    tick(t + 0.09, 0.05);
  }

  // The receiver put back: the cradle clunks and the bell inside answers faintly.
  function hangUp() {
    if (!ready()) return;
    phoneTone('none');
    const t = now();
    noise({ t, attack: 0.002, decay: 0.07, peak: 0.12, filter: 'lowpass', freq: 700 });
    tone({ type: 'triangle', freq: 150, freqEnd: 80, t, attack: 0.002, decay: 0.09, peak: 0.12 });
    tone({ freq: 1150, t: t + 0.01, attack: 0.002, decay: 0.25, peak: 0.008 });
  }

  // One key on the telephone: the two tones of that key, as the receiver hears them.
  function keyTone(key) {
    if (!ready()) return;
    const i = DTMF_KEYS.indexOf(String(key));
    if (i < 0) return;
    const t = now();
    tick(t, 0.03); // the button itself
    for (const f of [DTMF_ROW[Math.floor(i / 3)], DTMF_COL[i % 3]]) tone({ freq: f, t, attack: 0.004, decay: 0.16, peak: 0.035 });
  }

  // What the receiver hums: 'dial', 'ring' (the ringing tone of the far end), 'busy' or 'none'.
  // Two steady oscillators behind one gate; a pattern is scheduled on the gate for a long while.
  function phoneTone(kind) {
    if (!ready()) return;
    const spec = PHONE_TONES[kind];
    const t = now();
    if (phoneLine) {
      const old = phoneLine;
      phoneLine = null;
      old.gate.gain.cancelScheduledValues(t);
      old.gate.gain.setValueAtTime(old.gate.gain.value, t);
      old.gate.gain.linearRampToValueAtTime(0, t + 0.03);
      old.a.stop(t + 0.06);
      old.b.stop(t + 0.06);
    }
    if (!spec) return;
    const [fa, fb, pattern] = spec;
    const gate = ctx.createGain();
    gate.gain.value = 0;
    const band = ctx.createBiquadFilter(); // a telephone line: nothing below 300 Hz or above 3.4 kHz
    band.type = 'bandpass';
    band.frequency.value = 1000;
    band.Q.value = 0.5;
    gate.connect(band);
    band.connect(fx);
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.frequency.value = fa;
    b.frequency.value = fb;
    a.connect(gate);
    b.connect(gate);
    cleanupOnEnd(a, [a, b, gate, band]);
    const peak = 0.025;
    const g = gate.gain;
    if (!pattern) {
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(peak, t + 0.02);
    } else {
      let s0 = t + 0.05;
      while (s0 < t + 90) {
        for (let i = 0; i < pattern.length; i += 2) {
          g.setValueAtTime(0, s0);
          g.linearRampToValueAtTime(peak, s0 + 0.01);
          g.setValueAtTime(peak, s0 + pattern[i] - 0.01);
          g.linearRampToValueAtTime(0, s0 + pattern[i]);
          s0 += pattern[i] + pattern[i + 1];
        }
      }
    }
    a.start(t);
    b.start(t);
    a.stop(t + 95);
    b.stop(t + 95);
    phoneLine = { a, b, gate };
  }

  // ---------- small sounds for the streets ----------

  // A bicycle bell: two bright dings of a small dome.
  function bikeBell() {
    if (!ready()) return;
    const t = now();
    for (const d of [0, 0.16]) {
      tone({ freq: 2350, t: t + d, attack: 0.002, decay: 0.45, peak: 0.05 });
      tone({ freq: 2350 * 2.7, t: t + d, attack: 0.002, decay: 0.2, peak: 0.012 });
    }
  }

  // The freewheel: one click per call; `level` (0..1) is how fast the wheel turns.
  function bikeTick(level = 0.5) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 0.5), 0), 1);
    if (l <= 0) return;
    noise({ t: now(), attack: 0.001, decay: 0.008, peak: 0.012 + 0.018 * l, filter: 'highpass', freq: 3500 + 2000 * l });
  }

  // Rim brakes: a short rubbery squeal.
  function bikeBrake() {
    if (!ready()) return;
    const t = now();
    tone({ type: 'triangle', freq: 1900, freqEnd: 1500, t, attack: 0.03, decay: 0.35, peak: 0.02 });
    noise({ t, attack: 0.02, decay: 0.3, peak: 0.03, filter: 'bandpass', freq: 2400, q: 3 });
  }

  // A few coins dropped into a tin cup.
  function coins(n = 3) {
    if (!ready()) return;
    const count = Math.min(Math.max(Math.round(num(n, 3)), 1), 8);
    const t = now();
    let at = t;
    for (let i = 0; i < count; i++) {
      at += rand(0.05, 0.13);
      const f = rand(2800, 4200);
      tone({ freq: f, t: at, attack: 0.001, decay: rand(0.12, 0.25), peak: 0.035 });
      tone({ freq: f * 1.48, t: at, attack: 0.001, decay: 0.08, peak: 0.015 });
      noise({ t: at, attack: 0.001, decay: 0.02, peak: 0.03, filter: 'highpass', freq: 4000 });
    }
  }

  // The bell over a shop door: a little spring bell that shakes three or four times.
  function shopBell() {
    if (!ready()) return;
    const t = now();
    for (let i = 0; i < 4; i++) {
      const at = t + i * 0.09 + rand(0, 0.02);
      tone({ freq: 3100, t: at, attack: 0.002, decay: 0.3, peak: 0.04 / (1 + i * 0.5) });
      tone({ freq: 4650, t: at, attack: 0.002, decay: 0.15, peak: 0.015 / (1 + i * 0.5) });
    }
  }

  // Bus doors: air let out, then the doors fold with a thump.
  function busDoor() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.02, decay: 0.45, peak: 0.08, filter: 'highpass', freq: 2500 });
    noise({ t: t + 0.35, attack: 0.01, decay: 0.25, peak: 0.05, filter: 'bandpass', freq: 600, q: 1 });
    tone({ type: 'triangle', freq: 120, freqEnd: 70, t: t + 0.6, attack: 0.003, decay: 0.12, peak: 0.12 });
  }

  // Something going into water: a dull plop and a spray.
  function splash() {
    if (!ready()) return;
    const t = now();
    tone({ freq: 300, freqEnd: 900, t, attack: 0.002, decay: 0.08, peak: 0.08 });
    noise({ t, attack: 0.005, decay: 0.5, peak: 0.08, filter: 'lowpass', freq: 3000, freqEnd: 600 });
    noise({ t: t + 0.05, attack: 0.01, decay: 0.3, peak: 0.03, filter: 'highpass', freq: 5000 });
  }

  // A radio between stations, a beep of a signal, then gone.
  function radioBlip() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.01, decay: 0.18, peak: 0.04, filter: 'bandpass', freq: 1800, q: 0.8 });
    tone({ type: 'square', freq: 1320, t: t + 0.12, attack: 0.003, decay: 0.08, peak: 0.015 });
    tone({ type: 'square', freq: 990, t: t + 0.22, attack: 0.003, decay: 0.08, peak: 0.012 });
  }

  // A gull overhead: a falling cry, twice. `level` (0..1) is how near.
  function gullCry(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0.01) return;
    const t = now();
    const k = rand(0.9, 1.12); // not the same bird every time
    for (const d of [0, rand(0.36, 0.5)]) {
      tone({ type: 'sawtooth', freq: 1500 * k, freqEnd: 900 * k, t: t + d, attack: 0.04, decay: 0.3, peak: 0.012 * l });
      tone({ freq: 1500 * k, freqEnd: 950 * k, t: t + d, attack: 0.04, decay: 0.3, peak: 0.02 * l });
    }
  }

  // A light switch: a stiff click.
  function switchOn() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.001, decay: 0.015, peak: 0.08, filter: 'bandpass', freq: 3000, q: 2 });
    tone({ freq: 900, freqEnd: 400, t, attack: 0.001, decay: 0.02, peak: 0.03 });
  }

  // A page of a book turned: a soft flick and a settle.
  function pageTurn() {
    if (!ready()) return;
    const t = now();
    noise({ t, attack: 0.06, decay: 0.12, peak: 0.04, filter: 'bandpass', freq: 2500, freqEnd: 1400, q: 0.9 });
    noise({ t: t + 0.17, attack: 0.002, decay: 0.05, peak: 0.02, filter: 'lowpass', freq: 1200 });
  }


  // ---------- sounds for the bigger city ----------

  // An oscillator that swells, holds and fades (a horn, not a struck thing).
  function held({ type = 'sine', freq = 440, t = now(), attack = 0.05, hold = 0.5, release = 0.3, peak = 0.05, dest = fx }) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.linearRampToValueAtTime(0, t + attack + hold + release);
    osc.connect(g);
    g.connect(dest);
    cleanupOnEnd(osc, [osc, g]);
    osc.start(t);
    osc.stop(t + attack + hold + release + 0.05);
    return osc;
  }

  // One key of an old upright piano: three strings that no longer quite agree, and a felt hammer.
  function note(freqHz) {
    if (!ready()) return;
    const f = Math.min(Math.max(num(freqHz, 261.6), 30), 4200);
    const t = now();
    const decay = Math.min(Math.max(2.4 - f / 900, 0.6), 2.2); // low strings ring longer
    const cents = (c) => Math.pow(2, c / 1200);
    for (const c of [rand(-9, -4), rand(-1.5, 1.5), rand(4, 10)]) {
      tone({ type: 'triangle', freq: f * cents(c), t, attack: 0.004, decay, peak: 0.035 });
    }
    tone({ freq: f * 2.003, t, attack: 0.004, decay: decay * 0.6, peak: 0.018 });
    tone({ freq: f * 3.01, t, attack: 0.004, decay: decay * 0.35, peak: 0.007 });
    noise({ t, attack: 0.001, decay: 0.03, peak: 0.03, filter: 'bandpass', freq: Math.min(f * 4, 5000), q: 1.2 });
  }

  // The street fiddler: tune(0..3) plays one of four short tunes (10 to 15 s); tune(null) stops it.
  // Two bowed voices behind one gate; the notes are scheduled on their frequencies, so a tune costs
  // a handful of nodes.
  let fiddle = null;

  function stopTune(fade = 0.3) {
    const f = fiddle;
    fiddle = null;
    if (!f) return;
    clearTimeout(f.timer);
    const t = now();
    const g = f.gate.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + fade);
    for (const s of f.sources) s.stop(t + fade + 0.05);
  }

  function tune(n) {
    if (!ready()) return;
    stopTune(0.15);
    if (n === null || n === undefined || n === false) return;
    const spec = TUNES[((Math.round(num(n, 0)) % 4) + 4) % 4];
    const t0 = now() + 0.18;
    const gate = ctx.createGain();
    gate.gain.value = 0;
    const body = ctx.createBiquadFilter(); // the wooden body: a broad hump around 1 kHz
    body.type = 'peaking';
    body.frequency.value = 1000;
    body.Q.value = 0.8;
    body.gain.value = 6;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    const out = ctx.createGain();
    out.gain.value = 0.5;
    gate.connect(body);
    body.connect(lp);
    lp.connect(out);
    out.connect(fx);
    const a = ctx.createOscillator();
    a.type = 'sawtooth';
    const b = ctx.createOscillator();
    b.type = 'sawtooth';
    b.detune.value = 7;
    const ag = ctx.createGain();
    ag.gain.value = 0.6;
    const bg = ctx.createGain();
    bg.gain.value = 0.4;
    a.connect(ag);
    b.connect(bg);
    ag.connect(gate);
    bg.connect(gate);
    const vib = ctx.createOscillator(); // vibrato, a little late on each long note like a real player
    vib.frequency.value = 5.4;
    const vibD = ctx.createGain();
    vibD.gain.value = 9;
    vib.connect(vibD);
    vibD.connect(a.detune);
    vibD.connect(b.detune);
    let beats = 0;
    for (const [, d] of spec.notes) beats += d;
    const beat = spec.seconds / beats;
    const peak = 0.07;
    const g = gate.gain;
    g.setValueAtTime(0, t0);
    let at = t0;
    for (const [semi, d] of spec.notes) {
      const len = d * beat;
      if (semi !== -1) {
        const freq = FIDDLE_ROOT * Math.pow(2, semi / 12);
        a.frequency.setTargetAtTime(freq, at, 0.012);
        b.frequency.setTargetAtTime(freq, at, 0.012);
        g.setTargetAtTime(peak, at, 0.025); // the bow bites
        g.setTargetAtTime(peak * 0.7, at + Math.min(0.12, len * 0.4), 0.06); // and settles
        g.setTargetAtTime(peak * 0.15, at + len - 0.04, 0.012); // a breath between strokes
      } else {
        g.setTargetAtTime(0, at, 0.03);
      }
      at += len;
    }
    g.setTargetAtTime(0, at, 0.08);
    const end = at + 0.6;
    const sources = [a, b, vib];
    cleanupOnEnd(a, [a, b, vib, vibD, ag, bg, gate, body, lp, out]);
    for (const s of sources) {
      s.start(now());
      s.stop(end);
    }
    const me = { gate, sources, timer: null };
    me.timer = setTimeout(safe(() => { if (fiddle === me) fiddle = null; }), (end - now() + 0.1) * 1000);
    fiddle = me;
  }

  // A drink: the glass lifted off the table, three swallows, the glass put down.
  function drink() {
    if (!ready()) return;
    const t = now();
    tone({ type: 'triangle', freq: 2650, t, attack: 0.001, decay: 0.12, peak: 0.025 });
    for (const [dt, f] of [[0.55, 190], [0.9, 175], [1.28, 200]]) {
      tone({ freq: f, freqEnd: f * 1.7, t: t + dt, attack: 0.012, decay: 0.08, peak: 0.07 });
      noise({ t: t + dt, attack: 0.01, decay: 0.07, peak: 0.03, filter: 'lowpass', freq: 450 });
    }
    noise({ t: t + 1.75, attack: 0.002, decay: 0.05, peak: 0.06, filter: 'bandpass', freq: 1500, q: 1.5 });
    tone({ type: 'triangle', freq: 2300, t: t + 1.75, attack: 0.001, decay: 0.15, peak: 0.02 });
  }

  // Wind chimes: five to eight soft strikes of tuned tubes over two seconds or so.
  const CHIME_NOTES = [1046.5, 1174.7, 1396.9, 1568, 1760, 2093];
  function windChime() {
    if (!ready()) return;
    const t = now();
    const count = 5 + Math.floor(rand(0, 4));
    let at = t;
    for (let i = 0; i < count; i++) {
      const f = CHIME_NOTES[Math.floor(rand(0, CHIME_NOTES.length))];
      const p = rand(0.6, 1);
      tone({ freq: f, t: at, attack: 0.002, decay: rand(1.2, 1.8), peak: 0.025 * p });
      tone({ freq: f * 2.76, t: at, attack: 0.002, decay: 0.5, peak: 0.007 * p });
      at += rand(0.12, 0.45);
    }
  }

  // A station bell a long way off: three slow strokes, dull, with the yard answering.
  function farBell() {
    if (!ready()) return;
    const t = now();
    for (let i = 0; i < 3; i++) {
      for (const [dt, k] of [[0, 1], [0.32, 0.3]]) {
        const at = t + i * 1.5 + dt;
        tone({ freq: 523, t: at, attack: 0.006, decay: 2.2, peak: 0.03 * k });
        tone({ freq: 523 * 2.01, t: at, attack: 0.006, decay: 1.1, peak: 0.009 * k });
        tone({ freq: 523 * 0.5, t: at, attack: 0.01, decay: 1.6, peak: 0.012 * k });
      }
    }
  }

  // An old radio in another room: a voice talking (filtered babble, never words), then a dance
  // band (made up), then the voice again. radio() or radio(true) turns it on for about 45 s,
  // radio(false) turns it off.
  let radioSet = null;

  function stopRadio(fade = 0.4) {
    const r = radioSet;
    radioSet = null;
    if (!r) return;
    clearTimeout(r.timer);
    const t = now();
    const g = r.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + fade);
    for (const s of r.sources) s.stop(t + fade + 0.05);
  }

  function radio(on = true) {
    if (!ready()) return;
    if (on === false || on === 0 || on === null) {
      stopRadio();
      return;
    }
    if (radioSet) return; // already playing
    const t = now();
    const T = t + RADIO_SECONDS;
    const nodes = [];
    const g = (v) => {
      const n = ctx.createGain();
      n.gain.value = v;
      nodes.push(n);
      return n;
    };
    const out = g(0);
    const speaker = ctx.createBiquadFilter(); // a small speaker: no bass, no top
    speaker.type = 'bandpass';
    speaker.frequency.value = 1000;
    speaker.Q.value = 0.8;
    const wall = ctx.createBiquadFilter(); // and a wall between
    wall.type = 'lowpass';
    wall.frequency.value = 1500;
    nodes.push(speaker, wall);
    speaker.connect(wall);
    wall.connect(out);
    out.connect(fx);
    const sources = [];
    // The voice: speech-band noise chopped into syllables by two unrelated wobbles.
    const voice = ctx.createBufferSource();
    voice.buffer = noiseBuf;
    voice.loop = true;
    const vf = ctx.createBiquadFilter();
    vf.type = 'bandpass';
    vf.frequency.value = 650;
    vf.Q.value = 2.5;
    const syl = g(0.25);
    const talk = g(0);
    voice.connect(vf);
    vf.connect(syl);
    syl.connect(talk);
    talk.connect(speaker);
    nodes.push(vf);
    sources.push(voice);
    for (const [freq, depth, param] of [[3.7, 0.2, syl.gain], [5.3, 0.12, syl.gain], [0.8, 220, vf.frequency]]) {
      const o = ctx.createOscillator();
      o.frequency.value = freq;
      const d = g(depth);
      o.connect(d);
      d.connect(param);
      sources.push(o);
    }
    // The band: a muted trumpet-ish lead and a plucked bass, gated per note.
    const lead = ctx.createOscillator();
    lead.type = 'square';
    const leadG = g(0);
    const bass = ctx.createOscillator();
    bass.type = 'triangle';
    const bassG = g(0);
    lead.connect(leadG);
    leadG.connect(speaker);
    bass.connect(bassG);
    bassG.connect(speaker);
    sources.push(lead, bass);
    const talkUntil = t + 9;
    const bandUntil = talkUntil + 2 * RADIO_TUNE.length * RADIO_EIGHTH + 0.5; // the tune twice
    talk.gain.setValueAtTime(1, t);
    talk.gain.setTargetAtTime(0, talkUntil, 0.2);
    talk.gain.setTargetAtTime(1, bandUntil + 0.6, 0.2);
    let at = talkUntil + 0.5;
    let hold = 0;
    for (let i = 0; i < 2 * RADIO_TUNE.length; i++) {
      const s = RADIO_TUNE[i % RADIO_TUNE.length];
      if (s >= 0) {
        lead.frequency.setValueAtTime(523.25 * Math.pow(2, s / 12), at);
        leadG.gain.setTargetAtTime(0.05, at, 0.01);
        hold = 0;
      } else hold++;
      leadG.gain.setTargetAtTime(hold > 1 ? 0 : 0.03, at + RADIO_EIGHTH * 0.6, 0.04);
      if (i % 4 === 0) { // bass on beats one and three: root, then fifth
        const root = RADIO_ROOTS[Math.floor(i / 8) % RADIO_ROOTS.length];
        const semi = root + (i % 8 === 4 ? 7 : 0);
        bass.frequency.setValueAtTime(130.81 * Math.pow(2, semi / 12), at);
        bassG.gain.setValueAtTime(0.12, at);
        bassG.gain.setTargetAtTime(0, at + 0.02, 0.15);
      }
      at += RADIO_EIGHTH;
    }
    leadG.gain.setTargetAtTime(0, at, 0.05);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.6, t + 0.4);
    out.gain.setValueAtTime(0.6, T - 1);
    out.gain.linearRampToValueAtTime(0, T);
    cleanupOnEnd(voice, [...sources, ...nodes]);
    for (const s of sources) {
      s.start(t);
      s.stop(T + 0.05);
    }
    const me = { out, sources, timer: null };
    me.timer = setTimeout(safe(() => { if (radioSet === me) radioSet = null; }), (RADIO_SECONDS + 0.2) * 1000);
    radioSet = me;
  }

  // A barge's horn: two low notes together, held, from across the water.
  function bargeHorn() {
    if (!ready()) return;
    const t = now();
    for (const [f, p] of [[147, 1], [185, 0.8]]) {
      held({ type: 'triangle', freq: f, t, attack: 0.12, hold: 1.1, release: 0.5, peak: 0.05 * p });
      held({ type: 'sawtooth', freq: f, t, attack: 0.12, hold: 1.1, release: 0.5, peak: 0.01 * p });
    }
  }

  // An old till: three keys, the bell, the drawer sliding out and stopping.
  function cash() {
    if (!ready()) return;
    const t = now();
    for (const dt of [0, 0.11, 0.2]) {
      noise({ t: t + dt, attack: 0.001, decay: 0.02, peak: 0.07, filter: 'bandpass', freq: 2400, q: 2 });
      tone({ type: 'triangle', freq: 700, t: t + dt, attack: 0.001, decay: 0.03, peak: 0.02 });
    }
    tone({ freq: 2093, t: t + 0.36, attack: 0.002, decay: 0.7, peak: 0.05 });
    tone({ freq: 2093 * 2.4, t: t + 0.36, attack: 0.002, decay: 0.3, peak: 0.012 });
    noise({ t: t + 0.4, attack: 0.03, decay: 0.22, peak: 0.05, filter: 'bandpass', freq: 900, q: 1 });
    tone({ freq: 120, freqEnd: 70, t: t + 0.66, attack: 0.002, decay: 0.1, peak: 0.12 });
    noise({ t: t + 0.66, attack: 0.002, decay: 0.05, peak: 0.06, filter: 'bandpass', freq: 1800, q: 3 });
  }

  // A metal gate: the latch, a clang of the bars, a short ring.
  function gateMetal() {
    if (!ready()) return;
    const t = now();
    tick(t, 0.05);
    const f = rand(290, 330);
    const at = t + 0.18;
    noise({ t: at, attack: 0.001, decay: 0.05, peak: 0.1, filter: 'bandpass', freq: 1800, q: 1.2 });
    tone({ type: 'triangle', freq: f, t: at, attack: 0.002, decay: 0.9, peak: 0.06 });
    tone({ freq: f * 2.42, t: at, attack: 0.002, decay: 0.5, peak: 0.025 });
    tone({ freq: f * 3.87, t: at, attack: 0.002, decay: 0.28, peak: 0.012 });
    noise({ t: at + 0.02, attack: 0.003, decay: 0.12, peak: 0.08, filter: 'lowpass', freq: 300 });
  }

  // Hopscotch: four light hops (the third on two feet) and the stone skittering on.
  function hopscotch() {
    if (!ready()) return;
    const t = now();
    for (const [dt, k] of [[0, 1], [0.34, 0.9], [0.66, 1.2], [0.7, 0.9], [1.0, 1]]) {
      noise({ t: t + dt, attack: 0.003, decay: 0.07, peak: 0.06 * k, filter: 'lowpass', freq: rand(260, 340) });
    }
    for (const dt of [1.35, 1.48, 1.56, 1.62]) noise({ t: t + dt, attack: 0.001, decay: 0.02, peak: 0.03, filter: 'bandpass', freq: rand(2500, 3500), q: 2 });
  }

  // A dog a long way off: two or three barks and the street giving them back.
  function dogBark(level = 1) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 1), 0), 1);
    if (l <= 0.01) return;
    const t = now();
    const f = rand(330, 520);
    const n = 2 + Math.floor(rand(0, 2));
    for (let i = 0; i < n; i++) {
      for (const [dt, k] of [[0, 1], [0.27, 0.25]]) {
        const at = t + i * rand(0.3, 0.42) + dt;
        tone({ type: 'sawtooth', freq: f, freqEnd: f * 0.65, t: at, attack: 0.01, decay: 0.12, peak: 0.018 * l * k });
        noise({ t: at, attack: 0.008, decay: 0.1, peak: 0.03 * l * k, filter: 'bandpass', freq: f * 1.6, q: 2 });
      }
    }
  }

  // A bicycle chain that wants oil: one small squeak; `level` (0..1) is how fast.
  function bikeSqueak(level = 0.5) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 0.5), 0), 1);
    if (l <= 0) return;
    const f = rand(2600, 3200);
    tone({ type: 'triangle', freq: f, freqEnd: f * 1.08, t: now(), attack: 0.01, decay: 0.05, peak: 0.006 + 0.008 * l });
  }

  // ---------- layers ----------

  // Quiet loops on top of the ambience. Each lives on its own gain into the layers bus,
  // is built the first time its level goes above 0, and is torn down a while after it
  // goes back to 0. setAmbience never touches them.

  function makeLayer(name) {
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(layersBus);
    const layer = { name, gain: out, sources: [], nodes: [out], level: 0, timer: null, stopTimer: null };
    if (name === 'hum') buildHum(layer);
    else if (name === 'station') buildStation(layer);
    else if (name === 'birds') buildBirds(layer);
    else if (name === 'crowd') buildCrowd(layer);
    else if (name === 'machine') buildMachine(layer);
    else if (name === 'bus') buildBus(layer);
    else if (name === 'bees') buildBees(layer);
    else if (name === 'water') buildWater(layer);
    else if (name === 'mains') buildMains(layer);
    else if (name === 'crickets') buildCrickets(layer);
    else if (name === 'mixer') buildMixer(layer);
    else if (name === 'boat') buildBoat(layer);
    else if (name === 'trolley') buildTrolley(layer);
    else buildWind(layer); // 'wind' and 'breeze'
    return layer;
  }

  // Shorthand for a steady oscillator into a gain, recorded on the layer.
  function layerOsc(layer, type, freq, gain, dest) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    o.connect(g);
    g.connect(dest);
    layer.sources.push(o);
    layer.nodes.push(g);
    return o;
  }

  // Looping noise through one filter into a gain, recorded on the layer.
  function layerNoise(layer, type, freq, q, gain, dest, rate = 1) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    layer.sources.push(src);
    layer.nodes.push(f, g);
    return g;
  }

  // A slow oscillator that wobbles a gain, so a loop never sounds static.
  function layerLfo(layer, freq, depth, param) {
    const o = ctx.createOscillator();
    o.frequency.value = freq;
    const d = ctx.createGain();
    d.gain.value = depth;
    o.connect(d);
    d.connect(param);
    layer.sources.push(o);
    layer.nodes.push(d);
  }

  // A huge windowless data building: mains hum, fans, a faint high whine.
  function buildHum(layer) {
    const out = layer.gain;
    layerOsc(layer, 'sine', 50, 0.4, out);
    layerOsc(layer, 'sine', 100, 0.3, out);
    // 150 / 200 Hz so small laptop speakers still carry the hum.
    layerOsc(layer, 'sine', 150, 0.1, out);
    layerOsc(layer, 'sine', 200, 0.08, out);
    const fans = layerNoise(layer, 'bandpass', 420, 0.6, 0.35, out);
    layerLfo(layer, 0.11, 0.06, fans.gain);
    layerNoise(layer, 'highpass', 5000, 0.5, 0.03, out); // air leaving the fan grilles
    const whine = layerOsc(layer, 'sine', 11200, 0.01, out);
    layerLfo(layer, 0.05, 12, whine.detune);
  }

  // An old underground corridor: cold air moving, and a slow drip with a short echo.
  function buildStation(layer) {
    const out = layer.gain;
    const air = layerNoise(layer, 'bandpass', 500, 0.5, 0.35, out, 0.7);
    layerLfo(layer, 0.07, 0.15, air.gain);
    layerNoise(layer, 'lowpass', 120, 0.7, 0.3, out);

    const drip = ctx.createGain();
    drip.gain.value = 1;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.19;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    drip.connect(out);
    drip.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    fb.connect(wet);
    wet.connect(out);
    layer.nodes.push(drip, delay, fb, wet);
    layer.drip = drip;
    scheduleDrip(layer, rand(0.8, 2));
  }

  // Drips come at uneven gaps of 1.5 to 5 s. Skipped while the context is suspended,
  // so a paused game does not pile drips up to play all at once on resume.
  function scheduleDrip(layer, wait) {
    layer.timer = setTimeout(safe(() => {
      if (!ready() || layers[layer.name] !== layer) return;
      if (ctx.state === 'running') {
        const t = now();
        const freq = rand(1300, 2100);
        tone({ freq, freqEnd: freq * 1.6, t, attack: 0.002, decay: 0.07, peak: 0.25, dest: layer.drip });
      }
      scheduleDrip(layer, rand(1.5, 5));
    }), wait * 1000);
  }

  // Open air at a tall wall: soft gusts from two slow, unrelated wobbles.
  function buildWind(layer) {
    const out = layer.gain;
    const low = layerNoise(layer, 'lowpass', 380, 0.6, 0.35, out, 0.6);
    layerLfo(layer, 0.09, 0.2, low.gain);
    const high = layerNoise(layer, 'bandpass', 900, 0.9, 0.12, out);
    layerLfo(layer, 0.053, 0.1, high.gain);
    layerLfo(layer, 0.13, 0.05, high.gain);
  }

  // Birds in the trees: no loop, only chirps at uneven gaps, a few notes each.
  function buildBirds(layer) {
    const song = ctx.createGain();
    song.gain.value = 1;
    song.connect(layer.gain);
    layer.nodes.push(song);
    layer.drip = song;
    layerNoise(layer, 'highpass', 6000, 0.5, 0.04, layer.gain); // leaves
    scheduleBirds(layer, rand(0.3, 1.2));
  }

  function scheduleBirds(layer, wait) {
    layer.timer = setTimeout(safe(() => {
      if (!ready() || layers[layer.name] !== layer) return;
      if (ctx.state === 'running') {
        const t = now();
        const base = rand(2600, 4200);
        const notes = 2 + Math.floor(rand(0, 4));
        for (let i = 0; i < notes; i++) {
          const f = base * rand(0.85, 1.2);
          tone({ freq: f, freqEnd: f * rand(1.1, 1.5), t: t + i * rand(0.08, 0.14), attack: 0.004, decay: rand(0.04, 0.09), peak: 0.3, dest: layer.drip });
        }
      }
      scheduleBirds(layer, rand(0.6, 3.2));
    }), wait * 1000);
  }

  // People talking at a distance: speech-band noise that swells and falls, never words.
  function buildCrowd(layer) {
    const out = layer.gain;
    const a = layerNoise(layer, 'bandpass', 480, 1.4, 0.4, out, 0.8);
    layerLfo(layer, 2.3, 0.18, a.gain);
    const b = layerNoise(layer, 'bandpass', 1100, 2.2, 0.18, out, 0.9);
    layerLfo(layer, 3.1, 0.1, b.gain);
    layerLfo(layer, 0.17, 0.08, b.gain);
    layerNoise(layer, 'lowpass', 250, 0.7, 0.25, out);
  }

  // A machine in a yard or a shop: a low motor, a belt, a faint rattle.
  function buildMachine(layer) {
    const out = layer.gain;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.connect(out);
    layer.nodes.push(lp);
    layerOsc(layer, 'sawtooth', 58, 0.35, lp);
    layerOsc(layer, 'square', 116.5, 0.08, lp);
    const belt = layerNoise(layer, 'bandpass', 1400, 3, 0.12, out);
    layerLfo(layer, 6.5, 0.08, belt.gain);
  }

  // A bus engine: its pitch follows the level (set in busEngine below).
  function buildBus(layer) {
    const out = layer.gain;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 300;
    lp.connect(out);
    layer.nodes.push(lp);
    layer.engine = layerOsc(layer, 'sawtooth', 42, 0.5, lp);
    layer.engine2 = layerOsc(layer, 'sawtooth', 42 * 1.5, 0.18, lp);
    layer.filter = lp;
    layerNoise(layer, 'lowpass', 180, 0.8, 0.35, out);
  }


  // Bees round the hives: two buzzing voices that wander in pitch, and wings.
  function buildBees(layer) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 480;
    bp.Q.value = 1.1;
    bp.connect(layer.gain);
    layer.nodes.push(bp);
    const a = layerOsc(layer, 'sawtooth', 208, 0.35, bp);
    const b = layerOsc(layer, 'sawtooth', 233, 0.25, bp);
    const c = layerOsc(layer, 'sawtooth', 262, 0.12, bp);
    layerLfo(layer, 0.37, 35, a.detune);
    layerLfo(layer, 0.29, 40, b.detune);
    layerLfo(layer, 0.43, 30, c.detune);
    layerLfo(layer, 6.8, 12, a.detune);
    layerLfo(layer, 0.21, 60, bp.frequency); // the swarm turning
  }

  // Water against the canal wall: slow slaps and a low wash, and now and then a little plop.
  function buildWater(layer) {
    const out = layer.gain;
    const wash = layerNoise(layer, 'lowpass', 420, 0.7, 0.35, out, 0.7);
    layerLfo(layer, 0.31, 0.2, wash.gain);
    const slap = layerNoise(layer, 'bandpass', 1100, 1.4, 0.12, out);
    layerLfo(layer, 0.47, 0.1, slap.gain);
    layerLfo(layer, 0.19, 0.05, slap.gain);
    const plop = ctx.createGain();
    plop.gain.value = 1;
    plop.connect(out);
    layer.nodes.push(plop);
    layer.drip = plop;
    scheduleBlips(layer, rand(1, 3), 'plop');
  }

  // The low electric hum of New Rows: mains and its harmonics, beating very slowly. No fans.
  function buildMains(layer) {
    const out = layer.gain;
    layerOsc(layer, 'sine', 50, 0.3, out);
    layerOsc(layer, 'sine', 100, 0.4, out);
    layerOsc(layer, 'sine', 100.35, 0.15, out); // beats against the 100 Hz, about every three seconds
    layerOsc(layer, 'sine', 150, 0.14, out);
    layerOsc(layer, 'sine', 200, 0.08, out);
    const buzz = layerNoise(layer, 'bandpass', 2400, 6, 0.02, out);
    layerLfo(layer, 0.06, 0.012, buzz.gain);
  }

  // Crickets: short trills at uneven gaps; sometimes a second one answers.
  function buildCrickets(layer) {
    const song = ctx.createGain();
    song.gain.value = 1;
    song.connect(layer.gain);
    layer.nodes.push(song);
    layer.drip = song;
    layerNoise(layer, 'highpass', 7000, 0.5, 0.015, layer.gain); // night air (and a source to tear down by)
    scheduleBlips(layer, rand(0.2, 0.8), 'cricket');
  }

  // A paint mixer: a motor and the tin rattling in its clamp.
  function buildMixer(layer) {
    const out = layer.gain;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    lp.connect(out);
    layer.nodes.push(lp);
    layerOsc(layer, 'sawtooth', 96, 0.3, lp);
    const rattle = layerNoise(layer, 'bandpass', 1600, 1.6, 0.18, out);
    layerLfo(layer, 9.2, 0.15, rattle.gain);
    layerLfo(layer, 0.13, 0.05, rattle.gain);
  }

  // A slow barge engine: a deep chug, thump after thump. Its speed follows the level (engineBoat).
  function buildBoat(layer) {
    const out = layer.gain;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const thump = ctx.createGain();
    thump.gain.value = 0.55;
    lp.connect(thump);
    thump.connect(out);
    layer.nodes.push(lp, thump);
    layer.engine = layerOsc(layer, 'sawtooth', 34, 0.5, lp);
    layer.engine2 = layerOsc(layer, 'square', 68, 0.12, lp);
    const chug = ctx.createOscillator();
    chug.frequency.value = 2.2;
    const depth = ctx.createGain();
    depth.gain.value = 0.42;
    chug.connect(depth);
    depth.connect(thump.gain);
    layer.sources.push(chug);
    layer.nodes.push(depth);
    layer.chug = chug;
    layerNoise(layer, 'lowpass', 150, 0.8, 0.3, out);
  }

  // A hand trolley on rails: a rumble, a faint squeal, and the wheels knocking over the joints.
  function buildTrolley(layer) {
    const out = layer.gain;
    layerNoise(layer, 'lowpass', 280, 0.8, 0.35, out, 0.8);
    const squeal = layerNoise(layer, 'bandpass', 2900, 9, 0.05, out);
    layerLfo(layer, 0.4, 0.04, squeal.gain);
    const knock = ctx.createGain();
    knock.gain.value = 1;
    knock.connect(out);
    layer.nodes.push(knock);
    layer.drip = knock;
    layer.speed = 0.5;
    scheduleBlips(layer, 0.4, 'joint');
  }

  // Small sounds a layer makes by itself at gaps, like the drips and the birds. Skipped while the
  // context is suspended.
  function scheduleBlips(layer, wait, kind) {
    layer.timer = setTimeout(safe(() => {
      if (!ready() || layers[layer.name] !== layer) return;
      const t = now();
      let next = 1;
      if (kind === 'plop') {
        if (ctx.state === 'running') {
          const f = rand(380, 700);
          tone({ freq: f, freqEnd: f * 1.8, t, attack: 0.003, decay: 0.06, peak: 0.2, dest: layer.drip });
        }
        next = rand(1.5, 6);
      } else if (kind === 'cricket') {
        if (ctx.state === 'running') {
          const f = Math.random() < 0.3 ? rand(4700, 5000) : rand(4250, 4450);
          const n = 3 + Math.floor(rand(0, 3));
          for (let i = 0; i < n; i++) tone({ freq: f, t: t + i * 0.045, attack: 0.003, decay: 0.022, peak: 0.25, dest: layer.drip });
        }
        next = rand(0.45, 1.6);
      } else {
        const s = layer.speed;
        if (ctx.state === 'running' && s > 0.02) {
          for (const dt of [0, 0.1]) {
            tone({ type: 'triangle', freq: rand(820, 900), t: t + dt, attack: 0.001, decay: 0.05, peak: 0.25, dest: layer.drip });
            noise({ t: t + dt, attack: 0.001, decay: 0.03, peak: 0.3, filter: 'lowpass', freq: 500, dest: layer.drip });
          }
        }
        next = 1.4 - 1.0 * Math.min(s, 1) + rand(0, 0.06);
      }
      scheduleBlips(layer, next, kind);
    }), wait * 1000);
  }

  function startLayer(name) {
    const layer = makeLayer(name);
    const t = now();
    for (const s of layer.sources) s.start(t);
    layers[name] = layer;
    return layer;
  }

  // Fade a layer to silence over `fade` seconds, then stop and disconnect everything.
  function killLayer(layer, fade) {
    if (layers[layer.name] === layer) layers[layer.name] = null;
    clearTimeout(layer.timer);
    clearTimeout(layer.stopTimer);
    const t = now();
    const g = layer.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + fade);
    const end = t + fade + 0.05;
    const all = [...layer.sources, ...layer.nodes];
    layer.sources.forEach((s, i) => {
      if (i === 0) cleanupOnEnd(s, all);
      s.stop(end);
    });
  }

  function applyLayer(name, l) {
    let layer = layers[name];
    if (!layer) {
      if (l <= 0) return;
      layer = startLayer(name);
    }
    // Called every frame with the same level: nothing to do, nothing allocated.
    // Only skip tiny changes between two audible levels, so a fresh layer always gets its
    // ramp and a step to 0 always starts the teardown.
    if (l === layer.level || (l > 0 && layer.level > 0 && Math.abs(l - layer.level) < 0.002)) return;
    layer.level = l;
    const t = now();
    const g = layer.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.setTargetAtTime(l * LAYER_MAX[name], t, 0.13); // about 0.4 s to settle
    clearTimeout(layer.stopTimer);
    layer.stopTimer = null;
    if (l <= 0) {
      layer.stopTimer = setTimeout(safe(() => {
        if (layers[name] === layer && ready()) killLayer(layer, 0.05);
      }), 1200);
    }
  }

  function setLayer(name, level) {
    if (!LAYERS.includes(name)) return;
    const l = Math.min(Math.max(num(level, 0), 0), 1);
    wantedLayers[name] = l;
    if (!ready()) return;
    applyLayer(name, l);
  }

  // A layer the caller sets every frame: if the calls stop, it fades by itself.
  function pulse(name, level) {
    const l = Math.min(Math.max(num(level, 0), 0), 1);
    pulsedAt[name] = l > 0 ? Date.now() / 1000 : -1;
    setLayer(name, l);
    if (l > 0 && pulseTimer === null) pulseTimer = setInterval(safe(checkPulses), 150);
  }

  function checkPulses() {
    const t = Date.now() / 1000;
    let alive = false;
    for (const name of PULSED) {
      if (pulsedAt[name] < 0) continue;
      if (t - pulsedAt[name] > PULSE_GAP) {
        pulsedAt[name] = -1;
        setLayer(name, 0);
      } else alive = true;
    }
    if (!alive) {
      clearInterval(pulseTimer);
      pulseTimer = null;
    }
  }

  function busEngine(level) {
    pulse('bus', level);
    const layer = ready() ? layers.bus : null;
    if (!layer || !layer.engine) return;
    const l = Math.min(Math.max(num(level, 0), 0), 1);
    const f = 38 + l * 30;
    const t = now();
    layer.engine.frequency.setTargetAtTime(f, t, 0.3);
    layer.engine2.frequency.setTargetAtTime(f * 1.5, t, 0.3);
    layer.filter.frequency.setTargetAtTime(240 + l * 500, t, 0.3);
  }

  // The barge engine: its chug quickens and its pitch rises a little with the level.
  function engineBoat(level) {
    pulse('boat', level);
    const layer = ready() ? layers.boat : null;
    if (!layer || !layer.engine) return;
    const l = Math.min(Math.max(num(level, 0), 0), 1);
    if (l <= 0) return;
    const t = now();
    layer.engine.frequency.setTargetAtTime(30 + l * 12, t, 0.5);
    layer.engine2.frequency.setTargetAtTime((30 + l * 12) * 2, t, 0.5);
    layer.chug.frequency.setTargetAtTime(1.6 + l * 1.6, t, 0.5);
  }

  // The hand trolley: `level` (0..1) is how fast it rolls, so how often the joints knock.
  function trolley(level) {
    pulse('trolley', level);
    const layer = ready() ? layers.trolley : null;
    if (layer) layer.speed = Math.min(Math.max(num(level, 0), 0), 1);
  }

  function stopLayers(fade) {
    for (const name of PULSED) pulsedAt[name] = -1;
    for (const name of LAYERS) {
      wantedLayers[name] = 0;
      if (layers[name]) killLayer(layers[name], fade);
    }
  }

  // ---------- chant ----------

  // Persistent voices (three detuned children) gated per syllable, so no nodes pile up.
  function startChant() {
    const voices = [['sawtooth', 0], ['triangle', 9], ['sawtooth', -8]].map(([type, cents]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = 294;
      o.detune.value = cents;
      return o;
    });
    const pulse = ctx.createGain();
    pulse.gain.value = 0;
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 6;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 8;
    const f2g = ctx.createGain();
    f2g.gain.value = 0.6;
    // Muffled, as if through a wall, with a faint room echo for eeriness.
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.23;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const out = ctx.createGain();
    out.gain.value = 0;

    for (const v of voices) v.connect(pulse);
    pulse.connect(f1);
    pulse.connect(f2);
    f1.connect(lp);
    f2.connect(f2g);
    f2g.connect(lp);
    lp.connect(out);
    lp.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    fb.connect(out);
    out.connect(beds);

    const t = now();
    for (const v of voices) v.start(t);
    chant = {
      voices, pulse, f1, f2, out,
      nodes: [...voices, pulse, f1, f2, f2g, lp, delay, fb, out],
      step: 0, syllable: 0, next: t + 0.1, timer: null, stopTimer: null,
    };
    chant.timer = setInterval(safe(scheduleChant), 150);
    scheduleChant();
  }

  // Look-ahead scheduler: queue syllables up to 0.6 s ahead of the audio clock.
  function scheduleChant() {
    if (!chant || !ready()) return;
    const c = chant;
    const t0 = now();
    if (c.next < t0 - 0.5) c.next = t0 + 0.05; // after a long stall, do not burst to catch up
    while (c.next < t0 + 0.6) {
      const pitch = CHANT_STEPS[c.step];
      if (pitch > 0) {
        const t = c.next;
        const [a, b] = VOWELS[c.syllable % VOWELS.length];
        c.syllable++;
        for (const v of c.voices) v.frequency.setTargetAtTime(pitch, t, 0.015);
        c.f1.frequency.setTargetAtTime(a, t, 0.02);
        c.f2.frequency.setTargetAtTime(b, t, 0.02);
        c.pulse.gain.setTargetAtTime(1, t, 0.025);
        c.pulse.gain.setTargetAtTime(0, t + CHANT_BEAT * 0.6, 0.04);
      }
      c.next += CHANT_BEAT;
      c.step = (c.step + 1) % CHANT_STEPS.length;
    }
  }

  function killChant() {
    const c = chant;
    chant = null;
    if (!c) return;
    clearInterval(c.timer);
    clearTimeout(c.stopTimer);
    const t = now();
    for (const v of c.voices) {
      try { v.stop(t); } catch (e) { /* already stopped */ }
    }
    for (const n of c.nodes) {
      try { n.disconnect(); } catch (e) { /* already gone */ }
    }
  }

  function fadeChantOut(seconds) {
    const c = chant;
    if (!c) return;
    const t = now();
    const g = c.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + seconds);
    clearTimeout(c.stopTimer);
    c.stopTimer = setTimeout(safe(() => {
      if (chant === c) killChant();
    }), (seconds + 0.2) * 1000);
  }

  function setChant(level) {
    if (!ready()) return;
    const l = Math.min(Math.max(num(level, 0), 0), 1);
    if (l <= 0) {
      fadeChantOut(1);
      return;
    }
    if (!chant) startChant();
    clearTimeout(chant.stopTimer);
    chant.stopTimer = null;
    const t = now();
    const g = chant.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(l * CHANT_MAX, t + 0.6);
  }

  // ---------- endings, pause, teardown ----------

  // Fade everything out. With keepFx, one-shot sounds (a door, a ding) are left alone and
  // only the beds (ambience, hum, chant) and the layers go.
  function hush(seconds, { keepFx = false } = {}) {
    if (!ready()) return;
    const s = Math.min(Math.max(num(seconds, 1.5), 0.05), 30);
    const t = now();
    for (const bus of keepFx ? [beds] : [beds, fx]) {
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(0, t + s);
    }
    if (!keepFx) fx.gain.setValueAtTime(1, t + s + 0.05); // one-shots played after the hush are heard again
    stopAmbience(s);
    ambienceName = null;
    fadeChantOut(s);
    stopLayers(s);
    stopTune(s);
    stopRadio(s);
    if (music) music.hush(s);
    wantedMusic = 'none'; // the next setMusic brings it back
  }

  function suspend() {
    if (ready()) quiet(ctx.suspend());
  }

  function resume() {
    if (ready()) quiet(ctx.resume());
  }

  function dispose() {
    if (disposed) return;
    if (ctx) {
      if (music) music.dispose();
      music = null;
      killChant();
      phoneTone('none');
      clearInterval(pulseTimer);
      pulseTimer = null;
      stopAmbience(0.01);
      stopLayers(0.01);
      stopTune(0.01);
      stopRadio(0.01);
      quiet(ctx.close());
    }
    disposed = true;
    ctx = null;
  }

  return {
    unlock: safe(unlock),
    setMuted: safe(setMuted),
    get muted() { return muted; },
    setAmbience: safe(setAmbience),
    footstep: safe(footstep),
    ding: safe(ding),
    blip: safe(blip),
    flicker: safe(flicker),
    lightsOut: safe(lightsOut),
    scan: safe(scan),
    doorSeal: safe(doorSeal),
    doorSlide: safe(doorSlide),
    setChant: safe(setChant),
    setLayer: safe(setLayer),
    ring: safe(ring),
    paper: safe(paper),
    notice: safe(notice),
    jump: safe(jump),
    land: safe(land),
    click: safe(click),
    clockTick: safe(clockTick),
    setVolume: safe(setVolume),
    get volume() { return volume; },
    setMusic: safe(setMusic),
    setMusicLevel: safe(setMusicLevel),
    setTension: safe(setTension),
    nextStation: safe(nextStation),
    right: safe(right),
    knock: safe(knock),
    pound: safe(pound),
    horn: safe(horn),
    bark: safe(bark),
    purr: safe(purr),
    flutter: safe(flutter),
    brake: safe(brake),
    hiss: safe(hiss),
    carPass: safe(carPass),
    coin: safe(coin),
    rustle: safe(rustle),
    whistle: safe(whistle),
    rattle: safe(rattle),
    creak: safe(creak),
    doorShut: safe(doorShut),
    thud: safe(thud),
    chime: safe(chime),
    buzzer: safe(buzzer),
    star: safe(star),
    kick: safe(kick),
    phoneUp: safe(phoneUp),
    whisper: safe(whisper),
    drip: safe(drip),
    whirr: safe(whirr),
    shred: safe(shred),
    heart: safe(heart),
    streetRing: safe(streetRing),
    pickUp: safe(pickUp),
    hangUp: safe(hangUp),
    keyTone: safe(keyTone),
    phoneTone: safe(phoneTone),
    bikeBell: safe(bikeBell),
    bikeTick: safe(bikeTick),
    bikeBrake: safe(bikeBrake),
    coins: safe(coins),
    shopBell: safe(shopBell),
    busDoor: safe(busDoor),
    busEngine: safe(busEngine),
    splash: safe(splash),
    radioBlip: safe(radioBlip),
    birds: safe((level) => pulse('birds', level)),
    crowdMurmur: safe((level) => pulse('crowd', level)),
    machineHum: safe((level) => pulse('machine', level)),
    gullCry: safe(gullCry),
    switchOn: safe(switchOn),
    pageTurn: safe(pageTurn),
    // The bigger city.
    note: safe(note),
    tune: safe(tune),
    drink: safe(drink),
    windChime: safe(windChime),
    farBell: safe(farBell),
    radio: safe(radio),
    bargeHorn: safe(bargeHorn),
    cash: safe(cash),
    gateMetal: safe(gateMetal),
    hopscotch: safe(hopscotch),
    dogBark: safe(dogBark),
    bikeSqueak: safe(bikeSqueak),
    engineBoat: safe(engineBoat),
    trolley: safe(trolley),
    bees: safe((level) => pulse('bees', level)),
    water: safe((level) => pulse('water', level)),
    electricHum: safe((level) => pulse('mains', level)),
    crickets: safe((level) => pulse('crickets', level)),
    paintMixer: safe((level) => pulse('mixer', level)),
    breeze: safe((level) => pulse('breeze', level)),
    hush: safe(hush),
    suspend: safe(suspend),
    resume: safe(resume),
    dispose: safe(dispose),
  };
}
