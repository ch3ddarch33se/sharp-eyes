import { HOURS, MINUTES_PER_SECOND, isWorkday, weekdayName, partOfDay, clockText } from './week.js';

// One citizen's life: the clock, what is due today, money, Mom's patience, and how closely the
// city is watching. Pure (no screen, no sound), tested with `npm test`. main.js owns one and
// tells it what happens; it answers with what that means.

export const START_CREDITS = 20;
export const PAY = 40; // for a shift; LATE_PAY for one begun late
export const LATE_PAY = 25;
export const TICKET = 60; // the bus
export const STRIKES_OUT = 3; // Mom's third strike is the last
export const ABSENCES_OUT = 2; // and the second missed shift
export const SUSPICION_MAX = 100;
export const ALLIES_NEEDED = 5;
export const INFORMED_NEEDED = 3;
export const CONCERNS_NEEDED = 2;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const at = (h, m = 0) => h * 60 + m;
const BLACKOUT = at(25, 30); // half past one at night: you fall asleep wherever you are

// What happens at a time of day if something has not been done by then. `walk`, `school` and
// `work` are who is asking: the door, Mom, and the telephone.
export const CALLS = Object.freeze([
  { id: 'school1', at: at(8, 10), about: 'school' },
  { id: 'school2', at: at(8, 45), about: 'school' },
  { id: 'walk1', at: HOURS.walkBell, about: 'walk' },
  { id: 'walk2', at: at(12, 15), about: 'walk' },
  { id: 'schoolMissed', at: HOURS.schoolCloses, about: 'school' },
  { id: 'work1', at: HOURS.workBell, about: 'work' },
  { id: 'walk3', at: at(16), about: 'walk' }, // this time they do not go away
  { id: 'workMissed', at: HOURS.workCloses, about: 'work' },
  { id: 'dusk', at: HOURS.dusk, about: '' },
  { id: 'walkMissed', at: HOURS.walkCloses, about: 'walk' },
  { id: 'curfew', at: HOURS.curfew, about: '' },
  { id: 'blackout', at: BLACKOUT, about: '' },
].sort((a, b) => a.at - b.at));

export function createLife({ rng = Math.random } = {}) {
  let s;
  reset();

  function reset() {
    s = {
      day: 1,
      minutes: HOURS.wake, // past 1440 after midnight, until you sleep
      credits: START_CREDITS,
      strikes: 0,
      absences: 0,
      fired: false,
      suspicion: 0,
      concerns: 0,
      robbed: 0, // cars they know you have been into
      informed: [], // who you have told the kiosk about
      allies: [], // who has told you they noticed too
      trust: new Map(), // person -> 0..3
      met: new Map(), // person -> conversations today
      clean: 0, // working days in a row with nothing missed
    };
    newDay();
  }
  function newDay() {
    s.walk = ''; // '' | 'done' | 'late'
    s.school = ''; // '' | 'done' | 'late' | 'missed' | 'excused'
    s.work = '';
    s.met = new Map();
    s.called = new Set();
  }

  const needs = (what) => {
    if (what === 'walk') return !s.walk;
    if (!isWorkday(s.day)) return false;
    if (what === 'work' && s.fired) return false;
    return !s[what] || s[what] === 'missed';
  };

  // Everything that comes due between two times, once each a day.
  function callsUntil(to) {
    const out = [];
    for (const c of CALLS) {
      if (c.at > to || s.called.has(c.id)) continue;
      s.called.add(c.id);
      if (c.about && !needs(c.about)) continue;
      if (c.id === 'schoolMissed') s.school = 'missed';
      if (c.id === 'workMissed') s.work = 'missed';
      out.push(c.id);
    }
    return out;
  }
  // Time spent asleep or behind a school door: what would have come in between never did.
  function skipTo(minutes) {
    s.minutes = Math.max(s.minutes, minutes);
    callsUntil(s.minutes);
  }

  const TIMES = {
    school: { opens: HOURS.schoolOpens, bell: HOURS.schoolBell, closes: HOURS.schoolCloses, done: HOURS.schoolDone },
    work: { opens: HOURS.workOpens, bell: HOURS.workBell, closes: HOURS.workCloses, done: HOURS.workDone },
  };

  const api = {
    get day() { return s.day; },
    get minutes() { return s.minutes; },
    get clock() { return clockText(s.minutes); },
    get weekday() { return weekdayName(s.day); },
    get credits() { return s.credits; },
    get strikes() { return s.strikes; },
    get fired() { return s.fired; },
    get suspicion() { return s.suspicion; },
    get concerns() { return s.concerns; },
    get allies() { return s.allies.slice(); },
    get informed() { return s.informed.slice(); },
    get robbed() { return s.robbed; },
    rob() { s.robbed += 1; },
    get walked() { return !!s.walk; },
    get school() { return s.school; },
    get work() { return s.work; },
    get cleanDays() { return s.clean; },
    reset,

    // Time goes by while somebody plays. -> ids from CALLS that have just come due.
    tick(dt) {
      if (!(dt > 0)) return [];
      s.minutes = Math.min(s.minutes + dt * MINUTES_PER_SECOND, BLACKOUT + 1);
      // They forget, slowly: a few points an hour.
      s.suspicion = Math.max(0, s.suspicion - (dt * MINUTES_PER_SECOND * 5) / 60);
      return callsUntil(s.minutes);
    },
    // Minutes that pass at once (a lap of the hallway is one).
    pass(minutes) {
      s.minutes = Math.min(s.minutes + Math.max(0, minutes), BLACKOUT + 1);
      return callsUntil(s.minutes);
    },

    // --- What is due ---
    needs,
    // -> [{ what: 'school'|'walk'|'work', by: minutes, late }], soonest first.
    due() {
      const list = [];
      if (needs('school') && s.minutes < HOURS.schoolCloses) list.push({ what: 'school', by: HOURS.schoolBell, late: s.minutes >= HOURS.schoolBell });
      if (needs('walk') && s.minutes < HOURS.walkCloses) list.push({ what: 'walk', by: HOURS.walkBell, late: s.minutes >= HOURS.walkBell });
      if (needs('work') && s.minutes < HOURS.workCloses) list.push({ what: 'work', by: HOURS.workBell, late: s.minutes >= HOURS.workBell });
      return list.sort((a, b) => a.by - b.by);
    },
    // Should be in class right now, and is not.
    get truant() {
      return isWorkday(s.day) && !['done', 'late', 'excused'].includes(s.school) && s.minutes >= HOURS.schoolBell && s.minutes < HOURS.schoolDone;
    },

    // In at the door of the school or of work. -> { ok: true, late, from, to, pay } and the
    // day has moved on, or { ok: false, why: 'weekend'|'done'|'early'|'closed'|'fired' }.
    enter(what) {
      const T = TIMES[what];
      if (!T) return { ok: false, why: 'closed' };
      if (what === 'work' && s.fired) return { ok: false, why: 'fired' };
      if (!isWorkday(s.day)) return { ok: false, why: 'weekend' };
      if (s[what] === 'done' || s[what] === 'late') return { ok: false, why: 'done' };
      if (s.minutes < T.opens) return { ok: false, why: 'early' };
      if (s.minutes >= T.closes) return { ok: false, why: 'closed' };
      const late = s.minutes >= T.bell;
      const from = s.minutes;
      const pay = what === 'work' ? (late ? LATE_PAY : PAY) : 0;
      s[what] = late ? 'late' : 'done';
      s.credits += pay;
      skipTo(T.done);
      return { ok: true, late, from, to: s.minutes, pay };
    },

    // Ill today, as far as they know. (Whoever turns up after all is let in.) -> true if it took
    excuse(what) {
      if (s[what] === 'done' || s[what] === 'late') return false;
      s[what] = 'excused';
      return true;
    },

    // The Daily Walk is over. -> { late }
    walkDone() {
      const late = s.minutes >= HOURS.walkBell;
      if (!s.walk) s.walk = late ? 'late' : 'done';
      return { late };
    },

    // --- Sleep ---
    // In the morning you doze off again and wake the same day: 9 at the earliest, 2 in the
    // afternoon at the latest. In the afternoon, an hour or three. From the evening on, morning.
    // -> { kind: 'nap', from, to } or { kind: 'night', from, to, summary }
    sleep() {
      const from = s.minutes;
      if (from < HOURS.bedtime) {
        const morning = from < at(12);
        const lo = morning ? Math.max(at(9), from + 60) : from + 60;
        const hi = morning ? HOURS.latestNap : Math.min(from + 180, at(20));
        const to = Math.round(lo + (Math.max(lo, hi) - lo) * rng());
        skipTo(to);
        return { kind: 'nap', from, to: s.minutes };
      }
      return { kind: 'night', from, to: HOURS.wake, summary: api.endDay() };
    },

    // The day is over: what was missed, what it cost, and then it is tomorrow.
    // -> { day, missed: [...], strike, strikes, out, fired, late: [...], promoted }
    endDay() {
      callsUntil(BLACKOUT - 1);
      const work = isWorkday(s.day);
      const missed = [];
      const late = [];
      if (!s.walk) missed.push('walk');
      else if (s.walk === 'late') late.push('walk');
      if (work) {
        for (const what of ['school', 'work']) {
          if (what === 'work' && s.fired) continue;
          if (s[what] === 'late') late.push(what);
          else if (s[what] !== 'done' && s[what] !== 'excused') missed.push(what);
        }
      }
      const wasFired = s.fired;
      const strike = missed.includes('school') || (missed.includes('walk') && !missed.includes('school') && s.strikes > 0);
      if (strike) s.strikes = Math.min(STRIKES_OUT, s.strikes + 1);
      if (missed.includes('work')) s.absences += 1;
      if (s.absences >= ABSENCES_OUT) s.fired = true;
      if (missed.includes('walk')) api.suspect(30);
      if (work) s.clean = missed.length || late.length ? 0 : s.clean + 1;
      else if (missed.length) s.clean = 0;
      const summary = {
        day: s.day,
        missed,
        late,
        strike,
        strikes: s.strikes,
        out: s.strikes >= STRIKES_OUT,
        fired: s.fired && !wasFired,
        promoted: s.clean >= 5,
        curtains: s.concerns >= CONCERNS_NEEDED,
      };
      s.day += 1;
      s.minutes = HOURS.wake;
      s.suspicion = Math.max(0, s.suspicion - 10);
      newDay();
      return summary;
    },

    // --- Money ---
    earn(n) {
      s.credits += Math.max(0, Math.round(n) || 0);
      return s.credits;
    },
    spend(n) {
      const cost = Math.max(0, Math.round(n) || 0);
      if (s.credits < cost) return false;
      s.credits -= cost;
      return true;
    },

    // --- How closely they watch ---
    // -> true when that was one too many: somebody is coming.
    suspect(n) {
      const before = s.suspicion;
      s.suspicion = clamp(before + (Number(n) || 0), 0, SUSPICION_MAX);
      return s.suspicion >= SUSPICION_MAX && before < SUSPICION_MAX;
    },
    // You got away: they are still looking, not as hard.
    lostThem() {
      s.suspicion = Math.min(s.suspicion, 55);
    },
    get watched() {
      return s.suspicion >= 70 ? 'closely' : s.suspicion >= 35 ? 'some' : '';
    },

    // --- Other people ---
    meet(person) {
      const n = (s.met.get(person) || 0) + 1;
      s.met.set(person, n);
      return n;
    },
    trustOf: (person) => s.trust.get(person) || 0,
    trust(person, n) {
      const v = clamp((s.trust.get(person) || 0) + (Number(n) || 0), 0, 3);
      s.trust.set(person, v);
      return v;
    },
    // Somebody admitted they have noticed too. -> how many so far
    ally(person) {
      if (person && !s.allies.includes(person)) s.allies.push(person);
      return s.allies.length;
    },
    // You told the kiosk about somebody. -> how many so far
    inform(person) {
      const who = person || `someone${s.informed.length}`;
      if (!s.informed.includes(who)) s.informed.push(who);
      return s.informed.length;
    },
    // You filed a concern of your own. -> how many so far
    concern() {
      s.concerns += 1;
      return s.concerns;
    },

    // What somebody talking to the player can tell about the moment. Plain values only.
    moment() {
      return { day: s.day, minutes: Math.floor(s.minutes), weekday: weekdayName(s.day), part: partOfDay(s.minutes), clock: clockText(s.minutes), walked: !!s.walk, truant: api.truant, watched: api.watched };
    },
  };
  return api;
}
