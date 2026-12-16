import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoopSpace, hiddenFromLines, FORWARD, BACK } from '../src/game/loopSpace.js';

const L = 25.2;
const ARM = 0.3;
const make = () => createLoopSpace({ L, W: 3, D: 6, arm: ARM });

// Walk a player along a list of points in small steps, applying every shift a frame late
// (as the scene does), and collect what the lines report.
function walker(space, start) {
  const p = { ...start };
  const events = [];
  const stepTo = (x, w) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x - p.x, w - p.w) / 0.045));
    const dx = (x - p.x) / n;
    const dw = (w - p.w) / n;
    for (let i = 0; i < n; i++) {
      p.x += dx;
      p.w += dw;
      const ev = space.step(p.x, p.w);
      if (ev) {
        events.push(ev);
        p.x += ev.shift.x;
        p.w += ev.shift.w;
        return true; // the rest of this leg is in the old cell: the caller plans the next one
      }
    }
    return false;
  };
  return { p, events, stepTo };
}

// The legs of one lap, from a line: into the main corridor and either on or back.
function lap(space, me, choice) {
  const d = space.dir;
  const at = (s, x) => {
    const q = space.toWorld(s, x);
    return [q.x, q.w];
  };
  const before = me.events.length;
  me.stepTo(...at(-1.5, 0)); // the corner
  me.stepTo(...at(choice === FORWARD ? L + 1.5 : 6, 0)); // down the main corridor
  if (choice === FORWARD) me.stepTo(...at(L + 1.5, 6)); // round the far corner, over the line
  else {
    me.stepTo(...at(-1.5, 0));
    me.stepTo(...at(-1.5, -6)); // back round the corner behind, over the line
  }
  assert.equal(space.dir, choice === FORWARD ? d : -d);
  return me.events.slice(before);
}

test('a lap begins on the line of the entry passage, facing the corner', () => {
  const space = make();
  assert.deepEqual(space.entry(), { x: -4.5, w: -1.5, yaw: -Math.PI / 2 });
  assert.equal(space.dir, 1);
  assert.equal(space.armed, false, 'nothing can be decided before the main corridor is entered');
  assert.deepEqual(space.toLocal(1, 5), { s: 5, x: 1 });
  space.reset(-1);
  assert.deepEqual(space.entry(), { x: 4.5, w: L + 1.5, yaw: Math.PI / 2 });
  assert.deepEqual(space.toLocal(1, 5), { s: L - 5, x: -1 });
  const back = space.toWorld(L - 5, -1);
  assert.ok(Math.abs(back.x - 1) < 1e-9 && Math.abs(back.w - 5) < 1e-9);
});

test('walking on: one decision at the far line, and the player lands on the entry line', () => {
  const space = make();
  const me = walker(space, space.entry());
  const evs = lap(space, me, FORWARD);
  assert.equal(evs.length, 1);
  assert.equal(evs[0].move, FORWARD);
  assert.equal(evs[0].counted, true);
  assert.deepEqual(evs[0].shift, { x: -9, w: -(L + 3) });
  assert.equal(evs[0].laps, -1);
  // Moved by one cell: now just past the entry line of the same layout, heading in.
  assert.ok(Math.abs(me.p.x - -4.5) < 0.07 && Math.abs(me.p.w - -1.5) < 1e-9, `${me.p.x}, ${me.p.w}`);
  assert.equal(space.armed, false);
});

test('turning back: one decision at the line behind, and the next lap runs the other way', () => {
  const space = make();
  const me = walker(space, space.entry());
  const evs = lap(space, me, BACK);
  assert.equal(evs.length, 1);
  assert.equal(evs[0].move, BACK);
  assert.deepEqual(evs[0].shift, { x: 9, w: L + 3 });
  assert.equal(space.dir, -1);
  // Now on the north connector's line, about to walk the main corridor southward.
  assert.ok(Math.abs(me.p.x - 4.5) < 0.07 && Math.abs(me.p.w - (L + 1.5)) < 1e-9);
  // Loop-local, that is the same place a lap always begins.
  const l = space.toLocal(me.p.x, me.p.w);
  assert.ok(Math.abs(l.s - -1.5) < 1e-9 && Math.abs(l.x - -4.5) < 0.07);
  // Walking on from here is FORWARD, by the south line.
  const next = lap(space, me, FORWARD);
  assert.equal(next.length, 1);
  assert.equal(next[0].move, FORWARD);
  assert.equal(next[0].through, -1);
  assert.equal(space.dir, -1);
});

test('exactly one decision per lap over a long mixed walk', () => {
  const space = make();
  const me = walker(space, space.entry());
  const choices = [FORWARD, BACK, BACK, FORWARD, BACK, FORWARD, FORWARD, BACK, BACK, BACK, FORWARD, FORWARD];
  for (let round = 0; round < 6; round++) {
    for (const c of choices) {
      const evs = lap(space, me, c);
      assert.equal(evs.length, 1, 'one line crossed per lap');
      assert.equal(evs[0].counted, true);
      assert.equal(evs[0].move, c);
    }
  }
  assert.equal(me.events.length, choices.length * 6);
  // And the player never drifted: still within one cell of where the walk began.
  assert.ok(Math.abs(me.p.x) < 5 && me.p.w > -3 && me.p.w < L + 3);
});

// The player sees the difference from the corner (or even before it) and turns round at once.
// That is the lap's decision, however little of the corridor they walked.
test('turning back counts from the first step past the line, long before the main corridor', () => {
  for (const deep of [ARM + 0.06, 1, 2.5, 4.4]) {
    const space = make();
    const me = walker(space, space.entry());
    lap(space, me, FORWARD); // a real lap first: the player has just seen the number change
    const n = me.events.length;
    const d = space.dir;
    const into = space.toWorld(-1.5, -4.5 + deep);
    me.stepTo(into.x, into.w);
    assert.equal(space.armed, true, `armed ${deep} m past the line`);
    const out = space.toWorld(-1.5, -6);
    me.stepTo(out.x, out.w);
    assert.equal(me.events.length, n + 1);
    assert.equal(me.events.at(-1).counted, true, `${deep} m in and back is an answer`);
    assert.equal(me.events.at(-1).move, BACK);
    assert.equal(space.dir, -d, 'and the next lap runs the other way');
  }
});

test('from the corner, where the whole corridor can be seen, it is just the same', () => {
  const space = make();
  const me = walker(space, space.entry());
  const corner = space.toWorld(-1.5, 0);
  me.stepTo(corner.x, corner.w);
  const out = space.toWorld(-1.5, -6);
  me.stepTo(out.x, out.w);
  assert.equal(me.events.length, 1);
  assert.equal(me.events[0].move, BACK);
});

test('a wobble on the line itself is never an answer', () => {
  const space = make();
  const me = walker(space, space.entry());
  // Over the entry line and a little way past it, again and again.
  for (let i = 0; i < 20; i++) {
    const d = space.dir;
    const out = space.toWorld(-1.5, -4.5 - 0.1);
    me.stepTo(out.x, out.w);
    assert.equal(space.dir, -d, 'the lap now runs from the other end');
    const a = space.toWorld(-1.5, -4.5 + ARM - 0.06);
    me.stepTo(a.x, a.w);
    assert.equal(space.armed, false);
  }
  assert.equal(me.events.length, 20);
  assert.ok(me.events.every((e) => e.counted === false && e.move === null));
});

test('a line cannot fire twice: standing on it, or landing on the other one', () => {
  const space = make();
  const me = walker(space, space.entry());
  lap(space, me, FORWARD);
  const n = me.events.length;
  // Stand exactly where the shift put the player, for a while.
  for (let i = 0; i < 200; i++) assert.equal(space.step(me.p.x, me.p.w), null);
  // Shuffle a centimetre either way across where they landed.
  for (let i = 0; i < 200; i++) assert.equal(space.step(me.p.x + (i % 2 ? 0.01 : -0.01), me.p.w), null);
  assert.equal(me.events.length, n);
  // Being beyond a line's x in the main corridor's own span is not a crossing.
  assert.equal(space.step(0, 12), null);
});

// A line fires a little beyond where it is drawn (the slack), on both sides. So the player
// lands clear of the line they are moved to, and a wobble of a centimetre there is nothing.
test('a centimetre past a line, less than the slack, is not a crossing', () => {
  const space = make();
  const me = walker(space, space.entry());
  lap(space, me, FORWARD);
  const mid = space.chain.MID;
  assert.ok(me.p.x > -mid + 0.02, 'the shift lands the player clear of the other line');
  for (let i = 0; i < 50; i++) assert.equal(space.step(-mid - 0.01, me.p.w), null);
  assert.equal(space.step(-mid + 0.01, me.p.w), null);
  assert.equal(space.dir, 1);
  // Past the slack it is a crossing, and one that decides nothing.
  const ev = space.step(-mid - 0.03, me.p.w);
  assert.ok(ev);
  assert.equal(ev.counted, false);
});

test('stepping back over the line right after a decision decides nothing, and laps carry on', () => {
  const space = make();
  const me = walker(space, space.entry());
  lap(space, me, FORWARD);
  assert.equal(space.dir, 1);
  // One step back west, over the line the player has just landed on.
  me.p.x -= 0.1;
  const ev = space.step(me.p.x, me.p.w);
  assert.ok(ev, 'stepping back over the line crosses it');
  me.events.push(ev);
  me.p.x += ev.shift.x;
  me.p.w += ev.shift.w;
  assert.equal(ev.counted, false);
  assert.equal(ev.move, null);
  assert.equal(space.dir, -1, 'the lap now runs from the other end');
  assert.equal(space.armed, false);
  // Walking on from there is one counted lap, out by the south line.
  const on = lap(space, me, FORWARD);
  assert.equal(on.length, 1);
  assert.equal(on[0].counted, true);
  assert.equal(on[0].move, FORWARD);
  assert.equal(on[0].through, -1);
  // And turning back after that is one counted lap too.
  const back = lap(space, me, BACK);
  assert.equal(back.length, 1);
  assert.equal(back[0].counted, true);
  assert.equal(back[0].move, BACK);
});

// The walker is moved with the player at a crossing: `laps` whole laps along the path the
// walker follows must be exactly the `shift` the player is given, whichever line it was.
test('a crossing moves the path by the same step as the player', () => {
  const space = make();
  const me = walker(space, space.entry());
  const evs = [...lap(space, me, FORWARD), ...lap(space, me, BACK), ...lap(space, me, BACK), ...lap(space, me, FORWARD)];
  assert.deepEqual(evs.map((e) => e.through), [1, -1, 1, 1]);
  const { chain } = space;
  for (const ev of evs) {
    assert.equal(ev.laps, -ev.through);
    for (const u of [-20, -3.2, 0, 7.7, 25.2, 27.9, 33, 40]) {
      const before = chain.path(u);
      const after = chain.path(u + ev.laps * chain.P);
      assert.ok(Math.abs(after.x - (before.x + ev.shift.x)) < 1e-9 && Math.abs(after.w - (before.w + ev.shift.w)) < 1e-9, `u ${u}, through ${ev.through}`);
      assert.equal(after.hx, before.hx);
      assert.equal(after.hw, before.hw);
    }
  }
});

test('what changes between laps must be deeper than can be seen from a line', () => {
  const o = { L, depth: 2.64 };
  assert.equal(hiddenFromLines(5.4, o), true);
  assert.equal(hiddenFromLines(1.8, o), false, 'the first module can be seen from the entry line');
  assert.equal(hiddenFromLines(23.4, o), false, 'and the last from the far one');
  assert.equal(hiddenFromLines(3.6, o), true);
  assert.equal(hiddenFromLines(3.4, o), false);
  assert.equal(hiddenFromLines(3.4, { ...o, half: 0.1 }), true);
});
