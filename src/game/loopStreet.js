// The endless street in New Rows: pure rules, no drawing. The district asks every frame what to do.
//
// After dark, alone, on foot, in the middle of the street, a player who walks out of the middle
// stretch of the street (one period long) is moved back by exactly one period. Everything there
// repeats with that period, so nothing can be seen to change: the end simply never comes nearer.
//
// Ways out, never told:
//   - turning round: crossing the stretch the other way lets go at once ('back')
//   - a mark: something made different, seen once more the next time round, then the end is there ('mark');
//     for the rest of that night it does not take hold again
//   - waiting: after `hold` seconds the lamps go out behind the player, one after another, and then it
//     lets go by itself; at the end of the street the clock has moved on ('time', `wait` minutes)
//
//   const loop = createLoopStreet({ cx, zc, x0, x1 });
//   const r = loop.update(dt, { x, z, minutes, alone, riding });   // r is the same object every frame
//   r.shift   metres to move the player along x this frame (0: none)
//   r.clue    true on the frame the third shift happens (once a night)
//   r.wait    minutes for the clock to jump, on the frame the player leaves after a 'time' release
//   r.dark    lamps whose (lampX - x) * r.dir is below -r.dark are out (Infinity: none are)
//   r.closed  true while the far view should be closed (dark planes near the player)
//   r.echo    true while footsteps should come back half a second late
//   r.let     what let go this frame: '', 'back', 'mark', 'time'

export const LOOP = Object.freeze({
  period: 6.5, // one house, one lamp, one tree, one bench
  from: 21 * 60 + 30, // after dark: from half past nine...
  until: 5 * 60, // ...until five in the morning
  near: 20, // nobody else within this many metres (the brief says 15; a little more is safer)
  band: 2.4, // how far from the middle line of the street the player may be
  hold: 60, // seconds before it starts to let go by itself
  dim: 12, // seconds for the lamps behind to go out, one after another
  wait: 120, // how far the clock moves on when it lets go by itself
  needShifts: 3, // the clue comes with this shift
});

// Is it dark enough? minutes may run past midnight (the game counts up to 25:30).
export function isLate(minutes, o = LOOP) {
  const m = ((Number(minutes) % 1440) + 1440) % 1440;
  return m >= o.from || m < o.until;
}

export function createLoopStreet({ cx, zc, x0, x1, period = LOOP.period, opts = {} } = {}) {
  const o = { ...LOOP, period, ...opts };
  const half = period / 2;
  const st = {
    phase: 'free', // free | held | dimming | gone
    dir: 0, // +1 walking east, -1 west, 0 not yet decided
    shifts: 0,
    heldFor: 0,
    dimFor: 0,
    marked: false, // a mark made tonight: it does not take hold again tonight
    markedHeld: false, // the mark was made while it held
    sinceMark: 0, // shifts since the mark
    clued: false,
    lockout: false, // let go: nothing until the player has left the street
    timeOut: false, // let go by itself: the clock jumps when the player leaves
    prevX: NaN,
    night: -1, // which night this is (to forget a mark in the morning)
  };
  const r = { shift: 0, clue: false, wait: 0, dark: Infinity, dir: 0, closed: false, echo: false, let: '' };

  const onStreet = (x, z) => Math.abs(z - zc) <= o.band + 3 && x >= x0 && x <= x1;
  function letGo(why) {
    r.let = why;
    st.phase = why === 'time' ? 'gone' : 'free';
    st.lockout = true;
    if (why === 'time') st.timeOut = true;
  }

  function update(dt, { x, z, minutes, alone = true, riding = false }) {
    r.shift = 0;
    r.clue = false;
    r.wait = 0;
    r.let = '';
    const late = isLate(minutes, o);
    const prev = Number.isFinite(st.prevX) ? st.prevX : x;
    st.prevX = x;
    // Off the street: whatever had hold of the player has let go.
    if (!onStreet(x, z)) {
      if (st.timeOut) r.wait = o.wait;
      st.timeOut = false;
      st.lockout = false;
      st.phase = 'free';
      st.dir = 0;
      st.heldFor = 0;
      st.dimFor = 0;
      st.shifts = 0;
      st.markedHeld = false;
      st.sinceMark = 0;
      return out();
    }
    const middle = Math.abs(z - zc) <= o.band;
    const inside = x >= cx - half && x <= cx + half;
    if (st.phase === 'free') {
      if (late && alone && !riding && middle && inside && !st.marked && !st.lockout) {
        st.phase = 'held';
        st.dir = 0;
        st.heldFor = 0;
        st.dimFor = 0;
        st.shifts = 0;
      }
      return out();
    }
    if (st.phase === 'gone') return out();
    // Held (or dimming). Somebody else about, a bicycle, daylight: it lets go quietly, without a lockout.
    if (!late || !alone || riding || !middle) {
      st.phase = 'free';
      st.dir = 0;
      return out();
    }
    if (st.dir !== 0) st.heldFor += dt;
    if (st.phase === 'held' && st.heldFor >= o.hold) st.phase = 'dimming';
    if (st.phase === 'dimming') st.dimFor += dt;
    const east = prev <= cx + half && x > cx + half;
    const west = prev >= cx - half && x < cx - half;
    if (east || west) {
      const d = east ? 1 : -1;
      if (st.dir === -d) letGo('back');
      else if (st.markedHeld && st.sinceMark >= 1) letGo('mark');
      else if (st.phase === 'dimming' && st.dimFor >= o.dim) letGo('time');
      else {
        st.dir = d;
        r.shift = -d * period;
        st.prevX = x + r.shift;
        st.shifts += 1;
        if (st.markedHeld) st.sinceMark += 1;
        if (st.shifts === o.needShifts && !st.clued) {
          st.clued = true;
          r.clue = true;
        }
      }
    }
    return out();
  }

  function out() {
    const holding = st.phase === 'held' || st.phase === 'dimming';
    r.dir = st.dir;
    r.closed = holding;
    r.echo = holding || st.phase === 'gone';
    if (st.phase === 'dimming') r.dark = Math.max(0, 1 - st.dimFor / o.dim) * 26;
    else if (st.phase === 'gone') r.dark = 0;
    else r.dark = Infinity;
    return r;
  }

  return {
    update,
    state: st,
    get phase() {
      return st.phase;
    },
    // Something was made different on this street tonight.
    mark() {
      st.marked = true;
      if (st.phase === 'held' || st.phase === 'dimming') {
        st.markedHeld = true;
        st.sinceMark = 0;
      }
    },
    // A new morning: the mark has been washed off; the clue stays found.
    morning() {
      st.marked = false;
      st.markedHeld = false;
      st.sinceMark = 0;
      st.phase = 'free';
      st.dir = 0;
      st.lockout = false;
      st.timeOut = false;
      st.prevX = NaN;
    },
  };
}
