import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoopSpace, hiddenAtSeams, FORWARD, BACK } from '../src/game/loopSpace.js';

const L = 25.2;
const near = (a, b) => Math.abs(a - b) < 1e-9;

// A player at world w, walked by `dw` per step until something happens.
function walkUntilEvent(space, w, dw, max = 100000) {
  for (let i = 0; i < max; i++) {
    w += dw;
    const ev = space.step(w);
    if (ev) return { ev, w };
  }
  throw new Error('no event');
}

test('walking on: the player is slid back by exactly one loop, and stays in step with the pattern', () => {
  const space = createLoopSpace({ L, backLine: 2 });
  let w = 0;
  for (let loop = 0; loop < 5; loop++) {
    const before = walkUntilEvent(space, w, 0.047);
    assert.equal(before.ev.move, FORWARD);
    assert.equal(before.ev.shift, -L);
    w = before.w + before.ev.shift;
    assert.ok(w >= 0 && w < 0.05, `starts the next loop at its beginning (${w})`);
    assert.equal(space.dir, 1);
    assert.equal(space.step(w), null, 'one crossing is one event');
  }
});

test('turning back: nothing snaps; the next loop begins the way the player is now walking', () => {
  const space = createLoopSpace({ L, backLine: 2 });
  let w = 9; // part way down loop
  const out = walkUntilEvent(space, w, -0.05); // walk back the way we came
  assert.equal(out.ev.move, BACK);
  assert.equal(space.dir, -1);
  w = out.w + out.ev.shift;
  // In the new loop's own terms the player is a couple of metres in, heading down it.
  const local = space.toLocal(w, 0.7);
  assert.ok(local.s >= 2 && local.s < 2.06, `two metres into the new loop (${local.s})`);
  assert.equal(local.x, -0.7, 'their right is now the other wall');
  assert.equal(space.step(w), null);
  // Keep walking the same way (world -w): that is "forward" in this loop.
  const next = walkUntilEvent(space, w, -0.05);
  assert.equal(next.ev.move, FORWARD);
  assert.equal(space.dir, -1);
  w = next.w + next.ev.shift;
  assert.ok(near(space.toLocal(w).s % L, space.toLocal(w).s) && space.toLocal(w).s < 0.06);
  // Turn round again: back to walking up the corridor.
  const again = walkUntilEvent(space, w, +0.05);
  assert.equal(again.ev.move, BACK);
  assert.equal(space.dir, 1);
});

test('every slide is a whole loop, so the repeating corridor lines up exactly', () => {
  const space = createLoopSpace({ L, backLine: 2 });
  let w = 3;
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 400; i++) {
    const dw = (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 30);
    // walk in small steps toward w + dw
    const steps = Math.ceil(Math.abs(dw) / 0.06);
    for (let k = 0; k < steps; k++) {
      w += dw / steps;
      const ev = space.step(w);
      if (ev) {
        assert.ok(near(Math.abs(ev.shift), L));
        w += ev.shift;
        assert.equal(space.step(w), null);
      }
      const { min, max } = space.limits();
      assert.ok(w > min && w < max, `player stays within reach of the loop (${w})`);
      const s = space.toLocal(w).s;
      assert.ok(s > -2 && s < L, `local position is inside the loop (${s})`);
    }
  }
});

test('local and world coordinates agree, for the loop and for its neighbours', () => {
  const space = createLoopSpace({ L, backLine: 2 });
  for (const d of [1, -1]) {
    space.reset(d);
    const f = space.frames();
    for (const s of [0, 4.4, 12.6, 25.2]) {
      const p = space.toWorld(s, 1.2);
      const back = space.toLocal(p.w, p.x);
      assert.ok(near(back.s, s) && near(back.x, 1.2));
      assert.ok(p.w >= -1e-9 && p.w <= L + 1e-9, 'the loop being walked is always world 0..L');
    }
    // The loop ahead starts where this one ends; the loop behind starts where this one starts, reversed.
    assert.ok(near(space.toWorld(0, 0, f.ahead).w, space.toWorld(L).w));
    assert.equal(f.ahead.dir, d);
    assert.ok(near(space.toWorld(0, 0, f.behind).w, space.toWorld(0).w));
    assert.equal(f.behind.dir, -d);
    assert.ok(near(space.toWorld(5, 0, f.behind).w, space.toWorld(-5).w));
  }
  space.reset(1);
  assert.ok(space.facing(0) > 0.99 && space.facing(Math.PI) < -0.99);
  space.reset(-1);
  assert.ok(space.facing(0) < -0.99 && space.facing(Math.PI) > 0.99);
});

test('what can be changed at a seam without being seen', () => {
  const o = { L, backLine: 3 };
  assert.equal(hiddenAtSeams(9.35, 5, o), true);
  assert.equal(hiddenAtSeams(7.9, 5, o), false, 'too close to where a turned-back walker starts');
  assert.equal(hiddenAtSeams(16.2, 10, o), true, 'nine metres behind is far enough for a ten metre thing');
  assert.equal(hiddenAtSeams(19.8, 10, o), false, 'five metres behind is not');
  assert.equal(hiddenAtSeams(19.8, 10, { ...o, behind: 0.5 }), true);
});

test('a line does not count while the player is looking back at what would be cleared', () => {
  const space = createLoopSpace({ L, backLine: 3, patience: 3 });
  const AHEAD = 0; // yaw 0 looks up the corridor
  const BEHIND = Math.PI;
  // Stand inside the loop being walked, so the next decision is armed.
  const inside = () => space.step(space.dir > 0 ? 5 : L - 5, space.dir > 0 ? AHEAD : BEHIND);
  // Backing over the end line, still looking at the loop: nothing happens,
  assert.equal(space.step(L + 0.5, BEHIND), null);
  assert.equal(space.step(L + 2.9, BEHIND), null);
  assert.equal(space.step(L + 1, Math.PI * 0.6), null, 'looking over a shoulder is still looking back');
  // however far they go (the scene stops them instead),
  assert.equal(space.step(L + 30, BEHIND), null);
  // until they turn, and side-on is enough (someone reading the wall as they strafe along).
  assert.deepEqual(space.step(L + 1, Math.PI / 2), { move: FORWARD, shift: -L });
  inside();
  assert.deepEqual(space.step(L + 1, 0.4), { move: FORWARD, shift: -L });
  inside();
  // Walking forward normally counts on the line itself.
  assert.equal(space.step(L - 0.01, AHEAD), null);
  assert.deepEqual(space.step(L, AHEAD), { move: FORWARD, shift: -L });
  inside();

  // The back line: backing over it while facing the loop waits; turning counts.
  assert.equal(space.step(-3.5, AHEAD), null);
  assert.equal(space.dir, 1);
  const back = space.step(-3.5, BEHIND);
  assert.equal(back.move, BACK);
  assert.equal(space.dir, -1);
  inside();
  // Now travelling the other way: "ahead" is yaw pi.
  assert.equal(space.step(L - (L + 0.5), AHEAD), null, 'facing back along the new loop: wait');
  assert.deepEqual(space.step(L - (L + 0.5), BEHIND), { move: FORWARD, shift: L });
  space.reset(1);
  assert.equal(space.step(-3, -Math.PI / 2).move, BACK, 'side-on at the back line counts too');

  // The scene's clamp: three metres of walking backwards past the end line, and none to
  // speak of past the back line, so a new loop always starts where it was laid out for.
  space.reset(1);
  const { min, max } = space.limits();
  assert.ok(min <= -3 && min > -3.2);
  assert.equal(max, L + 3);
  space.step(-3, BEHIND); // turn back: the limits turn round with the loop
  const flipped = space.limits();
  assert.equal(flipped.min, -3);
  assert.ok(flipped.max >= L + 3 && flipped.max < L + 3.2);
});

test('one decision per lap: a line is disarmed the moment it counts', () => {
  const space = createLoopSpace({ L, backLine: 3 });
  assert.equal(space.armed, true);
  // The end line counts once...
  assert.equal(space.step(L + 0.01).move, FORWARD);
  assert.equal(space.armed, false);
  // ...and never again for the same crossing, even if the player were somehow still on
  // it (not slid back, or slid back late), for as many frames as you like.
  for (let i = 0; i < 100; i++) assert.equal(space.step(L + 0.01 + i * 0.01), null);
  assert.equal(space.step(-3.5), null, 'nor does the other line count while disarmed');
  assert.equal(space.dir, 1);
  // Just short of a line is not yet clear of it.
  assert.equal(space.step(L - 0.2), null);
  assert.equal(space.step(-2.8), null);
  assert.equal(space.armed, false);
  // Inside the next loop, clear of both lines: armed again, and the frame that arms
  // decides nothing.
  assert.equal(space.step(0.05), null);
  assert.equal(space.armed, true);
  assert.equal(space.step(L).move, FORWARD);

  // The same after turning back: where the player lands is inside the new loop.
  space.reset(1);
  const back = space.step(-3);
  assert.equal(back.move, BACK);
  assert.equal(space.armed, false);
  const landed = -3 + back.shift; // world w after the slide
  assert.equal(space.toLocal(landed).s, 3);
  assert.equal(space.step(landed), null); // arms
  assert.equal(space.armed, true);
  assert.equal(space.step(landed), null, 'and standing there decides nothing');

  // A whole walk, frame by frame, with the slide applied a frame late every time:
  // still exactly one decision per line crossed.
  space.reset(1);
  let w = 0.6;
  let count = 0;
  let pending = 0;
  for (let i = 0; i < 20000; i++) {
    w += 0.045; // 2.7 m/s at 60 frames a second
    if (pending) {
      w += pending;
      pending = 0;
    }
    const ev = space.step(w);
    if (ev) {
      count += 1;
      pending = ev.shift; // applied on the next frame, not this one
    }
  }
  assert.equal(count, Math.floor((0.6 + 20000 * 0.045) / L));
});
