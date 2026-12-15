// Music: a small generative composer, synthesized with Web Audio (no files).
//
// Two halves:
//   createComposer(mood)  pure: writes one "piece" at a time as a list of note events.
//                         No AudioContext, so it can be tested on its own.
//   createMusic(ctx, dest) plays those events on a look-ahead timer, cross-fades moods,
//                         caps the voices and tears every node down when it is done.
//
// The composer has a memory: a piece repeats a motif, varies it and answers it, and the
// next piece may start from a variation of the last one. Tempo moves a little per piece,
// the key changes every minute or two, and quiet places leave real silences between pieces.

export const MUSIC_MOODS = ['none', 'title', 'home', 'street', 'square', 'edge', 'station', 'hallway', 'stairs', 'alarm', 'radio'];
export const STATION_COUNT = 5;

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  pent: [0, 2, 4, 7, 9],
};

// Chord roots as scale degrees, one per bar (pads: one per two bars).
const PROGS = [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3], [5, 3, 0, 4], [0, 3, 0, 4]];

// Phrase forms: A motif, a variation of A, B answer, b variation of B, C something new.
const FORMS = ['AaBAb', 'ABaBA', 'AaBCA', 'ABACa', 'AaBab'];

// Tunes as [slot, degree, length in slots, semitone offset]. Slots are eighth notes.
// The station's half-remembered tune, played slowly and with holes in it.
const OLD_TUNE = [[0, 0, 2], [2, 2, 2], [4, 4, 3], [7, 3, 1], [8, 2, 4], [12, 1, 2], [14, 0, 2]];
// The alarm's two-note figure: a note and the semitone above, again and again.
const FIGURE = [[0, 0, 1], [1, 0, 1, 1], [4, 0, 1], [5, 0, 1, 1], [8, 0, 1], [9, 0, 1, 1], [12, 0, 2], [14, 0, 1, 1]];

const MOODS = {
  // Slow, wide: two or three soft notes over a low pad.
  title: {
    scales: ['major', 'lydian'], root: [50, 55], bpm: [54, 62], phrases: [3, 4], restBar: 0.3,
    lead: { insts: ['bell', 'felt'], oct: 12, gain: 0.04, density: 0.1 },
    chords: { style: 'pad', insts: ['pad'], gain: 0.016, oct: -12 },
    gap: [3, 7], echo: 0.3,
  },
  // A small music box or felt piano, slightly out of tune, with long rests.
  home: {
    scales: ['major', 'pent'], root: [53, 60], bpm: [72, 84], phrases: [2, 4], restBar: 0.5,
    lead: { insts: ['box', 'felt'], oct: 12, gain: 0.035, density: 0.35, detune: 16 },
    chords: { style: 'arp', insts: ['felt'], gain: 0.014, oct: 0, detune: 12 },
    gap: [10, 25], echo: 0.15,
  },
  // Sunny municipal light music: plucked chords, a brushed pulse, a polite whistled tune.
  street: {
    scales: ['major'], root: [53, 60], bpm: [96, 112], phrases: [3, 4],
    lead: { insts: ['whistle', 'clarinet'], oct: 12, gain: 0.032, density: 0.45 },
    chords: { style: 'strum', insts: ['pluck'], gain: 0.013, oct: 0 },
    pulses: [{ inst: 'brush', beats: [1, 3], gain: 0.02 }],
    gap: [10, 25], early: 0.35, echo: 0.1,
  },
  // The same world, fuller: a little band, slightly too cheerful.
  square: {
    scales: ['major'], root: [55, 62], bpm: [114, 126], phrases: [4, 5],
    lead: { insts: ['brass', 'clarinet', 'flute'], oct: 12, gain: 0.032, density: 0.55 },
    chords: { style: 'oompah', insts: ['pluck'], bass: 'bass', gain: 0.014, oct: 0 },
    pulses: [{ inst: 'brush', beats: [1, 3], gain: 0.024 }],
    gap: [5, 12], early: 0.15, echo: 0.1,
  },
  // Near the wall: a wind-like drone and single far notes.
  edge: {
    scales: ['minor', 'dorian'], root: [45, 52], bpm: [50, 60], phrases: [2, 3], restBar: 0.6,
    lead: { insts: ['bell'], oct: 24, gain: 0.02, density: 0.04 },
    drones: [{ inst: 'wind', offset: 24, gain: 0.03 }],
    gap: [4, 10], echo: 0.55,
  },
  // Low bowed tones, an echo, a half-remembered tune played too slowly.
  station: {
    scales: ['minor'], root: [45, 50], bpm: [56, 64], phrases: [2, 3],
    lead: { insts: ['felt', 'flute'], oct: 12, gain: 0.026, tune: OLD_TUNE, slow: 2, skip: 0.25 },
    chords: { style: 'pad', insts: ['bow'], gain: 0.018, oct: -12 },
    gap: [5, 12], echo: 0.6,
  },
  // Very quiet: a hum a little out of tune, rare single tones. Tension adds a second,
  // rubbing hum, a slow heartbeat, then a faster one. Never loud.
  hallway: {
    scales: ['minor'], root: [43, 48], bpm: [52, 58], phrases: [3, 4],
    lead: { insts: ['bell', 'felt'], oct: 24, gain: 0.014, density: 0.03 },
    drones: [
      { inst: 'hum', offset: 0, cents: 30, gain: 0.03 },
      { inst: 'hum', offset: 13, cents: -20, gain: 0.014, minTension: 0.5 },
      { inst: 'hum', offset: 30, cents: 12, gain: 0.006, minTension: 0.85 },
    ],
    pulses: [
      { inst: 'heart', beats: [0], gain: 0.05, minTension: 0.3 },
      { inst: 'heart', beats: [2], gain: 0.045, minTension: 0.65 },
    ],
    gap: [0, 0], echo: 0.3, tense: true,
  },
  // Light breaking in: a slow rising chord.
  stairs: {
    scales: ['major', 'lydian'], root: [50, 55], bpm: [58, 64], phrases: [2, 2],
    lead: { insts: ['bell'], oct: 24, gain: 0.018, density: 0.1 },
    chords: { style: 'rising', insts: ['pad', 'strings'], gain: 0.012, oct: -12 },
    gap: [2, 4], echo: 0.4,
  },
  // Somebody is coming: a dry ticking pulse and a two-note figure. Tense, not loud.
  alarm: {
    scales: ['minor'], root: [48, 53], bpm: [120, 132], phrases: [4, 4],
    lead: { insts: ['pluck', 'clarinet'], oct: 0, gain: 0.03, tune: FIGURE },
    pulses: [{ inst: 'tick', beats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], gain: 0.03 }],
    drones: [{ inst: 'bow', offset: -12, gain: 0.012 }],
    gap: [0, 0], echo: 0.05,
  },
};

// What the radio at home plays. All of them go through a narrow band, like a small speaker.
const RADIO = [
  // Light orchestra.
  {
    scales: ['major'], root: [55, 60], bpm: [88, 100], phrases: [4, 5],
    lead: { insts: ['flute', 'clarinet'], oct: 12, gain: 0.03, density: 0.5 },
    chords: { style: 'pad', insts: ['strings'], gain: 0.014, oct: 0 },
    gap: [1, 3], band: true, echo: 0.1,
  },
  // A jingle that repeats, each time with one wrong note.
  {
    scales: ['major'], root: [57, 62], bpm: [118, 126], phrases: [1, 1],
    lead: { insts: ['box', 'pluck'], oct: 12, gain: 0.034, density: 0.6 },
    chords: { style: 'strum', insts: ['pluck'], gain: 0.012, oct: 0 },
    gap: [0.5, 1.5], jingle: true, band: true,
  },
  // A waltz.
  {
    scales: ['major', 'minor'], root: [53, 58], bpm: [132, 150], meter: 3, phrases: [3, 5],
    lead: { insts: ['flute', 'felt'], oct: 12, gain: 0.03, density: 0.5 },
    chords: { style: 'waltz', insts: ['pluck'], bass: 'bass', gain: 0.014, oct: 0 },
    gap: [1, 3], band: true,
  },
  // Static with something under it.
  {
    scales: ['minor'], root: [50, 55], bpm: [60, 70], phrases: [2, 3],
    lead: { insts: ['felt'], oct: 12, gain: 0.01, density: 0.3, skip: 0.3 },
    drones: [{ inst: 'static', offset: 0, gain: 0.022 }],
    gap: [0, 1], band: true,
  },
  // A slow choir-like hum.
  {
    scales: ['major', 'dorian'], root: [50, 55], bpm: [48, 56], phrases: [2, 3],
    lead: { insts: ['choir'], oct: 12, gain: 0.016, density: 0.12 },
    chords: { style: 'pad', insts: ['choir'], gain: 0.016, oct: 0 },
    gap: [1, 3], band: true, echo: 0.3,
  },
];

export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function degMidi(scale, d) {
  const n = scale.length;
  const o = Math.floor(d / n);
  return o * 12 + scale[d - o * n];
}

const clampDeg = (d) => Math.max(-3, Math.min(9, d));
const keyOf = (m) => m.map((n) => `${n.s}.${n.d}.${n.x}`).join(',');

// Each note lasts until the next one starts (at most four slots).
function fixLengths(notes, slots) {
  notes.sort((a, b) => a.s - b.s);
  for (let i = 0; i < notes.length; i++) {
    const next = i + 1 < notes.length ? notes[i + 1].s : slots;
    notes[i].l = Math.max(1, Math.min(4, next - notes[i].s));
  }
  return notes;
}

// Writes pieces for one mood. Returns null for 'none' or an unknown mood.
export function createComposer(mood, { rng = Math.random, station = 0 } = {}) {
  const cfg = mood === 'radio'
    ? RADIO[((Math.floor(station) % STATION_COUNT) + STATION_COUNT) % STATION_COUNT]
    : MOODS[mood];
  if (!cfg) return null;

  const r = (a, b) => a + rng() * (b - a);
  const ri = (a, b) => Math.min(b, Math.floor(r(a, b + 1)));
  const pick = (arr) => arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
  const chance = (p) => rng() < p;

  let root = ri(cfg.root[0], cfg.root[1]);
  let scale = SCALES[pick(cfg.scales)];
  let clock = 0; // seconds of music written so far
  let nextKey = r(60, 120);
  let memory = null; // the last piece's motif
  let lastKey = ''; // the last phrase written, so two in a row are never the same
  let jingle = null;
  let wrongAt = -1;

  const step = () => pick([-2, -1, -1, 0, 1, 1, 2, 3, -3]);

  function newMotif(slots, density) {
    const notes = [];
    let d = pick([0, 2, 4]);
    for (let s = 0; s < slots; s++) {
      const p = density * (s % 2 === 0 ? 1.4 : 0.6);
      if (s === 0 || chance(p)) {
        notes.push({ s, d, l: 1, x: 0 });
        d = clampDeg(d + step());
      }
    }
    if (notes.length > 1) notes[notes.length - 1].d = pick([0, 2, 4]); // land somewhere home-like
    return fixLengths(notes, slots);
  }

  const copy = (m) => m.map((n) => ({ ...n }));

  // A small change: one or two notes move, or the whole motif shifts, or one note moves in time.
  function vary(m, slots) {
    const out = copy(m);
    const mode = ri(0, 2);
    if (mode === 1) {
      const by = pick([-2, -1, 1, 2]);
      for (const n of out) n.d = clampDeg(n.d + by);
    } else if (mode === 2 && out.length > 1) {
      const n = out[ri(1, out.length - 1)];
      const s = n.s + pick([-1, 1]);
      if (s > 0 && s < slots && !out.some((o) => o.s === s)) n.s = s;
    } else {
      for (let i = 0, k = ri(1, 2); i < k; i++) {
        const n = out[ri(0, out.length - 1)];
        n.d = clampDeg(n.d + pick([-2, -1, 1, 2]));
      }
    }
    if (keyOf(out) === keyOf(m)) out[out.length - 1].d = clampDeg(out[out.length - 1].d + (out[out.length - 1].d < 9 ? 1 : -1));
    return fixLengths(out, slots);
  }

  // An answer: the contour turned upside down, coming home at the end.
  function answer(m, slots) {
    const first = m[0].d;
    const out = copy(m).map((n) => ({ ...n, d: clampDeg(2 * first - n.d) }));
    out[out.length - 1].d = 0;
    return keyOf(out) === keyOf(m) ? vary(m, slots) : fixLengths(out, slots);
  }

  const fromTune = (tune) => tune.map(([s, d, l, x = 0]) => ({ s, d, l, x }));

  function writePhrases(slots, lead) {
    if (cfg.jingle) {
      if (!jingle) jingle = newMotif(slots, lead.density);
      const m = copy(jingle);
      let i = ri(0, m.length - 1);
      if (i === wrongAt) i = (i + 1) % m.length;
      wrongAt = i;
      m[i].x = pick([-1, 1]);
      return [m];
    }
    let A;
    if (lead.tune) A = memory ? vary(memory, slots) : fromTune(lead.tune);
    else A = memory && chance(0.35) ? vary(memory, slots) : newMotif(slots, lead.density);
    memory = A;
    const n = ri(cfg.phrases[0], cfg.phrases[1]);
    const form = pick(FORMS);
    let B = null;
    const out = [];
    for (let i = 0; i < n; i++) {
      const c = form[i];
      let m;
      if (c === 'A') m = A;
      else if (c === 'a') m = vary(A, slots);
      else if (c === 'B') m = B || (B = answer(A, slots));
      else if (c === 'b') m = vary(B || (B = answer(A, slots)), slots);
      else m = lead.tune ? vary(A, slots) : newMotif(slots, lead.density);
      out.push(m);
    }
    return out;
  }

  // The chord's root (a scale degree) under bar b, matching what addChords plays.
  function chordDegAt(prog, b) {
    const ch = cfg.chords;
    if (ch.style === 'rising') return 0;
    return ch.style === 'pad' ? prog[Math.floor(b / 2) % prog.length] : prog[b % prog.length];
  }

  // On a strong beat, a tune note that is not in the chord moves one step to a chord
  // tone, so tune and chords agree where the ear checks (passing notes stay as written).
  function fitChord(d, chordDeg) {
    const n = scale.length;
    const rel = (((d - chordDeg) % n) + n) % n;
    if (rel === 0 || rel === 2 || rel === 4) return d;
    const up = (rel + 1) % n;
    return d + (up === 0 || up === 2 || up === 4 ? 1 : -1);
  }

  function addChords(notes, length, barLen, beat, meter, prog) {
    const ch = cfg.chords;
    if (!ch) return;
    const inst = pick(ch.insts);
    const bars = Math.max(1, Math.round(length / barLen));
    const chordAt = (b) => [0, 2, 4].map((k) => root + ch.oct + degMidi(scale, prog[b % prog.length] + k));
    const cents = () => (ch.detune ? r(-ch.detune, ch.detune) : 0);
    const add = (at, dur, midi, i = inst, g = ch.gain) => {
      if (at < length - 0.01) notes.push({ at, dur, midi, inst: i, gain: g * r(0.85, 1), cents: cents() });
    };
    if (ch.style === 'rising') {
      // Chord tones enter one by one, low to high, and hold to the end.
      [0, 2, 4, 7, 9, 11, 14].forEach((d, i) => add(i * beat * 1.5, length - i * beat * 1.5, root + ch.oct + degMidi(scale, d)));
      return;
    }
    for (let b = 0; b < bars; b++) {
      const t = b * barLen;
      if (ch.style === 'pad') {
        if (b % 2) continue;
        for (const m of chordAt(b / 2)) add(t, Math.min(barLen * 2, length - t) * 0.98, m);
      } else if (ch.style === 'strum') {
        for (const beatAt of [0, 2]) chordAt(b).forEach((m, i) => add(t + beatAt * beat + i * 0.02, beat, m));
      } else if (ch.style === 'oompah' || ch.style === 'waltz') {
        const tones = chordAt(b);
        add(t, beat * 0.8, tones[0] - 12, ch.bass, ch.gain * 1.4);
        if (ch.style === 'oompah') add(t + 2 * beat, beat * 0.8, tones[2] - 24, ch.bass, ch.gain * 1.2);
        const offs = ch.style === 'oompah' ? [1, 3] : [1, 2];
        for (const o of offs) if (o < meter) tones.forEach((m) => add(t + o * beat, beat * 0.5, m));
      } else if (ch.style === 'arp') {
        chordAt(b).forEach((m, i) => { if (chance(0.7)) add(t + i * beat, beat * 1.5, m); });
      }
    }
  }

  function piece() {
    if (clock >= nextKey) {
      let next = root + pick([-5, -3, -2, 2, 5, 7]);
      while (next > cfg.root[1] + 3) next -= 12;
      while (next < cfg.root[0] - 3) next += 12;
      root = next;
      scale = SCALES[pick(cfg.scales)];
      nextKey = clock + r(60, 120);
    }
    const meter = cfg.meter || 4;
    const beat = 60 / r(cfg.bpm[0], cfg.bpm[1]);
    const barLen = beat * meter;
    const lead = cfg.lead;
    const slow = lead.slow || 1;
    const slotDur = (beat / 2) * slow;
    const slots = meter * 4; // two bars of eighth notes
    const phraseLen = slots * slotDur;
    const inst = pick(lead.insts);
    const prog = pick(PROGS);
    const fit = !!cfg.chords && !lead.tune && !cfg.jingle;

    const phrases = writePhrases(slots, lead);
    for (let i = 0; i < phrases.length; i++) {
      if (keyOf(phrases[i]) === lastKey) phrases[i] = vary(phrases[i], slots);
      lastKey = keyOf(phrases[i]);
    }

    const notes = [];
    let t = 0;
    phrases.forEach((m, i) => {
      for (const n of m) {
        if (lead.skip && i > 0 && chance(lead.skip)) continue; // holes in a half-remembered tune
        const at = t + n.s * slotDur;
        const strong = fit && n.s % (meter === 4 ? 4 : 6) === 0; // beats 1 and 3, or a waltz's 1
        const d = strong ? fitChord(n.d, chordDegAt(prog, Math.floor(at / barLen + 1e-6))) : n.d;
        notes.push({
          at,
          dur: n.l * slotDur * 0.92,
          midi: root + lead.oct + degMidi(scale, d) + n.x,
          inst,
          gain: lead.gain * r(0.8, 1),
          cents: lead.detune ? r(-lead.detune, lead.detune) : 0,
        });
      }
      t += phraseLen;
      if (cfg.restBar && i < phrases.length - 1 && chance(cfg.restBar)) t += barLen; // a real rest
    });
    let length = t;

    addChords(notes, length, barLen, beat, meter, prog);
    for (const p of cfg.pulses || []) {
      for (let b = 0; b * barLen < length - 0.01; b++) {
        for (const at of p.beats) {
          const when = b * barLen + at * beat;
          if (when >= length - 0.01) continue;
          const accent = at === 0 ? 1 : 0.7;
          if (p.inst === 'heart') {
            // lub-dub
            notes.push({ at: when, dur: 0.15, midi: 45, inst: 'thump', gain: p.gain, cents: 0, minTension: p.minTension });
            notes.push({ at: when + 0.22, dur: 0.15, midi: 43, inst: 'thump', gain: p.gain * 0.7, cents: 0, minTension: p.minTension });
          } else {
            notes.push({ at: when, dur: 0.1, midi: 60, inst: p.inst, gain: p.gain * accent * r(0.8, 1), cents: 0, minTension: p.minTension });
          }
        }
      }
    }
    for (const d of cfg.drones || []) {
      notes.push({ at: 0, dur: length, midi: root + d.offset, inst: d.inst, gain: d.gain, cents: d.cents || 0, minTension: d.minTension });
    }

    // Street music now and then stops a beat too early.
    let out = notes;
    if (cfg.early && chance(cfg.early)) {
      length -= beat;
      out = notes.filter((n) => n.at < length - 0.001);
      for (const n of out) n.dur = Math.min(n.dur, length - n.at);
    }
    out.sort((a, b) => a.at - b.at);
    const gap = r(cfg.gap[0], cfg.gap[1]);
    clock += length + gap;
    return { notes: out, length, gap, root, bpm: 60 / beat, keys: phrases.map(keyOf) };
  }

  return {
    piece,
    echo: cfg.echo || 0.08,
    band: !!cfg.band,
    tense: !!cfg.tense,
  };
}

// ---------- player ----------

const LOOKAHEAD = 1.2; // seconds of notes queued ahead (covers a 1 s throttled timer)
const TICK_MS = 200;
const MAX_VOICES = 14;
const MUSIC_MAX = 1.25; // mix gain at level 1 (loud enough for a laptop in a classroom)
const PEAK_MAX = 0.08; // no single note louder than this
const SILENT = 0.0001;

// Instruments: one oscillator (two for bells) or one noise source, one gain, maybe a filter.
// Decaying ones: a (attack) and len (decay). Held ones: a, then rel after the note ends.
const INST = {
  bell: { wave: 'sine', a: 0.004, len: 2.2, over: 2.76, overGain: 0.18 },
  box: { wave: 'sine', a: 0.002, len: 1.0, over: 4, overGain: 0.12 },
  felt: { wave: 'triangle', a: 0.012, len: 1.3, lp: 1800 },
  pluck: { wave: 'triangle', a: 0.003, len: 0.45 },
  bass: { wave: 'triangle', a: 0.004, len: 0.5 },
  thump: { wave: 'triangle', a: 0.004, len: 0.16, glide: 0.6 }, // triangle: its overtones reach laptop speakers
  whistle: { wave: 'sine', a: 0.035, hold: true, rel: 0.08 },
  flute: { wave: 'triangle', a: 0.05, hold: true, rel: 0.12 },
  clarinet: { wave: 'square', a: 0.03, hold: true, rel: 0.1, lp: 1600 },
  brass: { wave: 'sawtooth', a: 0.03, hold: true, rel: 0.1, lp: 2000 },
  strings: { wave: 'sawtooth', a: 0.4, hold: true, rel: 0.8, lp: 1400 },
  pad: { wave: 'sawtooth', a: 1.0, hold: true, rel: 1.4, lp: 900 },
  bow: { wave: 'sawtooth', a: 0.7, hold: true, rel: 1.2, lp: 700 },
  choir: { wave: 'triangle', a: 0.8, hold: true, rel: 1.2, lp: 1200 },
  hum: { wave: 'sine', a: 2.0, hold: true, rel: 2.0 },
  brush: { noise: 'highpass', f: 5000, q: 0.7, a: 0.006, len: 0.1 },
  tick: { noise: 'bandpass', f: 3200, q: 3, a: 0.001, len: 0.025 },
  wind: { noise: 'bandpass', q: 1.5, a: 2.5, hold: true, rel: 2.5 },
  static: { noise: 'bandpass', f: 1800, q: 0.4, a: 0.2, hold: true, rel: 0.3 },
};

const clamp01 = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, 0), 1) : fallback);

export function createMusic(ctx, dest, {
  rng = Math.random,
  station = 0,
  every = (fn, ms) => setInterval(fn, ms),
  stopEvery = (id) => clearInterval(id),
} = {}) {
  let disposed = false;
  let mood = 'none'; // null after hush, so any mood starts again
  let level = 0.7;
  let tension = 0;
  let st = ((Math.floor(station) || 0) % STATION_COUNT + STATION_COUNT) % STATION_COUNT;
  let tenseGain = 1;
  const slots = []; // one per mood being heard (two during a cross-fade)
  const live = []; // { start, end, srcs, nodes } for every note still sounding or queued

  // Chain: slots -> mix -> high-pass -> low-pass -> dest, with an echo send off the low-pass.
  const mix = ctx.createGain();
  mix.gain.value = level * MUSIC_MAX;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 30;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 16000;
  const delay = ctx.createDelay(2);
  delay.delayTime.value = 0.38;
  const fb = ctx.createGain();
  fb.gain.value = 0.35;
  const wet = ctx.createGain();
  wet.gain.value = 0;
  mix.connect(hp);
  hp.connect(lp);
  lp.connect(dest);
  lp.connect(delay);
  delay.connect(fb);
  fb.connect(delay);
  fb.connect(wet);
  wet.connect(dest);
  const chain = [mix, hp, lp, delay, fb, wet];

  // A short noise buffer of our own for brushes, ticks, wind and static.
  const len = Math.floor(ctx.sampleRate);
  const noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = rng() * 2 - 1;

  const now = () => ctx.currentTime;

  // Counts every queued note that has not ended by t, including ones that start later.
  // That over-counts a little, which is what makes the cap hold at every instant.
  function voicesAt(t) {
    let n = 0;
    for (const v of live) if (v.end > t) n += v.srcs.length;
    return n;
  }

  // Voices actually sounding now (for tests and debugging).
  function sounding(t) {
    let n = 0;
    for (const v of live) if (v.start <= t && v.end > t) n += v.srcs.length;
    return n;
  }

  function play(n, t, slot) {
    if (n.minTension && tension < n.minTension) return;
    const spec = INST[n.inst];
    if (!spec) return;
    if (voicesAt(t) + (spec.over ? 2 : 1) > MAX_VOICES) return;
    const hz = midiHz(Math.min(Math.max(n.midi, 24), 100));
    const peak = Math.max(Math.min(n.gain * (slot.tense ? tenseGain : 1), PEAK_MAX), SILENT * 2);
    const g = ctx.createGain();
    const nodes = [g];
    const srcs = [];
    let head = g;
    if (spec.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = spec.lp;
      f.connect(g);
      head = f;
      nodes.push(f);
    }
    let end;
    if (spec.hold) {
      const off = t + Math.max(n.dur, spec.a);
      end = off + spec.rel;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + spec.a);
      g.gain.setValueAtTime(peak, off);
      g.gain.linearRampToValueAtTime(0, end);
    } else {
      end = t + spec.a + spec.len;
      g.gain.setValueAtTime(SILENT, t);
      g.gain.exponentialRampToValueAtTime(peak, t + spec.a);
      g.gain.exponentialRampToValueAtTime(SILENT, end);
    }
    if (spec.noise) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = spec.noise;
      f.frequency.value = spec.f || hz;
      f.Q.value = spec.q;
      src.connect(f);
      f.connect(head);
      nodes.push(f);
      srcs.push(src);
      src.start(t, rng() * 0.9);
    } else {
      const o = ctx.createOscillator();
      o.type = spec.wave;
      o.frequency.setValueAtTime(hz, t);
      if (spec.glide) o.frequency.exponentialRampToValueAtTime(hz * spec.glide, end);
      if (n.cents) o.detune.value = n.cents;
      o.connect(head);
      srcs.push(o);
      o.start(t);
      if (spec.over) {
        const o2 = ctx.createOscillator();
        o2.frequency.value = hz * spec.over;
        const og = ctx.createGain();
        og.gain.value = spec.overGain;
        o2.connect(og);
        og.connect(head);
        srcs.push(o2);
        nodes.push(og);
        o2.start(t);
      }
    }
    for (const s of srcs) s.stop(end + 0.05);
    g.connect(slot.gain);
    live.push({ start: t, end: end + 0.05, srcs, nodes, slot });
  }

  // Queue every note of this slot that starts before `horizon`.
  function schedule(slot, horizon, t0) {
    for (;;) {
      if (!slot.piece) {
        slot.piece = slot.comp.piece();
        slot.idx = 0;
      }
      const p = slot.piece;
      if (slot.idx < p.notes.length) {
        const n = p.notes[slot.idx];
        const t = slot.base + n.at;
        if (t > horizon) return;
        slot.idx++;
        if (t >= t0 - 0.05) play(n, t, slot); // a note already in the past is dropped, never piled up
        else if (n.dur - (t0 - t) > 1) play({ ...n, dur: n.dur - (t0 + 0.05 - t) }, t0 + 0.05, slot); // a long drone or pad joins late instead of leaving a whole piece silent
      } else {
        const next = slot.base + p.length + p.gap;
        if (next > horizon) return;
        slot.base = Math.max(next, t0 + 0.05);
        slot.piece = null;
      }
    }
  }

  // Disconnect notes that have finished, and slots that have faded out.
  function prune(t0) {
    for (let i = live.length - 1; i >= 0; i--) {
      const v = live[i];
      if (v.end >= t0 - 0.1) continue;
      for (const n of v.nodes) {
        try { n.disconnect(); } catch (e) { /* already gone */ }
      }
      for (const s of v.srcs) {
        try { s.disconnect(); } catch (e) { /* already gone */ }
      }
      live.splice(i, 1);
    }
    for (let i = slots.length - 1; i >= 0; i--) {
      const s = slots[i];
      if (s.dying && s.killAt < t0) {
        try { s.gain.disconnect(); } catch (e) { /* already gone */ }
        // Its long drones and pads would run on silently (and hold voices) until their end.
        for (const v of live) {
          if (v.slot !== s || v.end <= t0) continue;
          for (const src of v.srcs) {
            try { src.stop(t0); } catch (e) { /* already stopped */ }
          }
          v.end = t0;
        }
        slots.splice(i, 1);
      }
    }
  }

  // The timer body. Does nothing while the context is suspended (a paused game or a
  // hidden tab), so nothing queues up to play all at once later.
  function tick() {
    if (disposed || ctx.state !== 'running') return;
    const t0 = now();
    prune(t0);
    for (const s of slots) if (!s.dying || s.killAt > t0) schedule(s, t0 + LOOKAHEAD, t0);
  }

  const timer = every(() => {
    try { tick(); } catch (e) { /* never throw into a timer */ }
  }, TICK_MS);

  function fadeOutSlots(seconds) {
    const t = now();
    for (const s of slots) {
      if (s.dying) continue;
      const g = s.gain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + seconds);
      s.dying = true;
      s.killAt = t + seconds + 0.1;
    }
  }

  function startSlot(name, seconds) {
    const comp = createComposer(name, { rng, station: st });
    if (!comp) return;
    const t = now();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + seconds);
    gain.connect(mix);
    slots.push({ comp, gain, piece: null, idx: 0, base: t + 0.15, dying: false, killAt: 0, tense: comp.tense });
    // Colour of the room: radio band and echo amount.
    hp.frequency.setTargetAtTime(comp.band ? 380 : 30, t, 0.1);
    lp.frequency.setTargetAtTime(comp.band ? 2800 : 16000, t, 0.1);
    wet.gain.setTargetAtTime(comp.echo, t, 0.5);
  }

  function setMood(name, { seconds = 3 } = {}) {
    if (disposed) return;
    const m = MUSIC_MOODS.includes(name) ? name : 'none';
    if (m === mood) return;
    const s = Math.min(Math.max(typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : 3, 0.05), 20);
    if (mood === null) {
      // Back from a hush: bring the mix up again.
      const t = now();
      mix.gain.cancelScheduledValues(t);
      mix.gain.setValueAtTime(mix.gain.value, t);
      mix.gain.linearRampToValueAtTime(level * MUSIC_MAX, t + 0.1);
    }
    fadeOutSlots(s);
    mood = m;
    if (m !== 'none') startSlot(m, s);
    tick();
  }

  function setLevel(v) {
    if (disposed) return;
    level = clamp01(v, level);
    if (mood === null) return; // hushed: the next mood brings it back at this level
    const t = now();
    mix.gain.cancelScheduledValues(t);
    mix.gain.setValueAtTime(mix.gain.value, t); // a cancelled ramp must not jump back
    mix.gain.setTargetAtTime(level * MUSIC_MAX, t, 0.15);
  }

  function setTension(v) {
    tension = clamp01(v, tension);
    tenseGain = 0.7 + 0.6 * tension;
  }

  function nextStation() {
    st = (st + 1) % STATION_COUNT;
    if (!disposed && mood === 'radio') {
      fadeOutSlots(0.25);
      startSlot('radio', 0.25);
      tick();
    }
    return st;
  }

  function setStation(i) {
    st = ((Math.floor(i) || 0) % STATION_COUNT + STATION_COUNT) % STATION_COUNT;
  }

  function hush(seconds = 1.5) {
    if (disposed) return;
    const s = Math.min(Math.max(typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : 1.5, 0.05), 30);
    const t = now();
    mix.gain.cancelScheduledValues(t);
    mix.gain.setValueAtTime(mix.gain.value, t);
    mix.gain.linearRampToValueAtTime(0, t + s);
    fadeOutSlots(s);
    mood = null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopEvery(timer);
    const t = now();
    for (const v of live) {
      for (const s of v.srcs) {
        try { s.stop(t); } catch (e) { /* already stopped */ }
        try { s.disconnect(); } catch (e) { /* already gone */ }
      }
      for (const n of v.nodes) {
        try { n.disconnect(); } catch (e) { /* already gone */ }
      }
    }
    live.length = 0;
    for (const s of slots) {
      try { s.gain.disconnect(); } catch (e) { /* already gone */ }
    }
    slots.length = 0;
    for (const n of chain) {
      try { n.disconnect(); } catch (e) { /* already gone */ }
    }
  }

  return {
    setMood,
    setLevel,
    setTension,
    nextStation,
    setStation,
    hush,
    tick,
    dispose,
    get mood() { return mood; },
    get station() { return st; },
    get voices() { return sounding(now()); },
  };
}
