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

test('a line only counts while the player faces the way they are going', () => {
  const space = createLoopSpace({ L, backLine: 3, patience: 3 });
  const AHEAD = 0; // yaw 0 looks up the corridor
  const BEHIND = Math.PI;
  // Backing over the end line, still looking at the loop: nothing happens yet...
  assert.equal(space.step(L + 0.5, BEHIND), null);
  assert.equal(space.step(L + 2.9, BEHIND), null);
  assert.equal(space.step(L + 1, Math.PI / 2), null, 'side-on is not facing forward either');
  // ...until they turn round,
  const turned = space.step(L + 1, 0.4);
  assert.deepEqual(turned, { move: FORWARD, shift: -L });
  // or run out of patience.
  assert.deepEqual(space.step(L + 3, BEHIND), { move: FORWARD, shift: -L });
  // Walking forward normally counts on the line itself.
  assert.deepEqual(space.step(L, AHEAD), { move: FORWARD, shift: -L });
  assert.equal(space.step(L - 0.01, AHEAD), null);

  // The back line: walking back (facing back) counts at once.
  assert.equal(space.step(-3.5, AHEAD), null, 'backing over the back line while facing the loop waits');
  assert.equal(space.dir, 1);
  const back = space.step(-3.5, BEHIND);
  assert.equal(back.move, BACK);
  assert.equal(space.dir, -1);
  // Now travelling the other way: "ahead" is yaw pi.
  assert.equal(space.step(L - (L + 0.5), AHEAD), null, 'facing back along the new loop: wait');
  assert.deepEqual(space.step(L - (L + 0.5), BEHIND), { move: FORWARD, shift: L });
  // Patience on the back line too.
  space.reset(1);
  assert.equal(space.step(-5.9, AHEAD), null);
  assert.equal(space.step(-6, AHEAD).move, BACK);
  // The scene's clamp leaves room for all of it.
  space.reset(1);
  const { min, max } = space.limits();
  assert.ok(min < -6 && max > L + 3);
});
