import test from 'node:test';
import assert from 'node:assert/strict';
import { createChain } from '../src/game/chain.js';
import { CORRIDOR } from '../src/scenes/props/corridor.js';

const { L, W, D, WALL_MARGIN } = CORRIDOR; // 25.2, 3, 6 and 0.36: the numbers below are worked out for these
const chain = createChain({ L, W, D });
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test('the hallway is a staircase of identical cells', () => {
  assert.equal(chain.TX, 9);
  assert.ok(near(chain.TW, 28.2));
  assert.ok(near(chain.P, 37.2), 'one lap along the middle of the floor');
  assert.equal(chain.MID, 4.5);
  const m0 = chain.main(0);
  const m1 = chain.main(1);
  assert.deepEqual([m0.x0, m0.x1, m0.w0, m0.w1], [-1.5, 1.5, 0, L]);
  assert.ok(near(m1.x0 - m0.x0, chain.TX) && near(m1.w0 - m0.w0, chain.TW));
  // The bar at the end of a cell reaches exactly from its own main corridor to the next one.
  const b0 = chain.bar(0);
  assert.equal(b0.x0, m0.x0);
  assert.ok(near(b0.x1, m1.x1) && near(b0.w1, m1.w0) && near(b0.w0, m0.w1));
});

test('the path down the middle of the floor is continuous and stays on the floor', () => {
  const rects = chain.floor(-2, 2);
  let last = chain.path(-60);
  for (let u = -60; u <= 60; u += 0.05) {
    const p = chain.path(u);
    assert.ok(rects.some((r) => chain.inside(r, p.x, p.w)), `off the floor at u = ${u}`);
    assert.ok(Math.hypot(p.x - last.x, p.w - last.w) < 0.051, `a jump at u = ${u}`);
    last = p;
  }
  // One lap along it is one cell.
  const a = chain.path(3);
  const b = chain.path(3 + chain.P);
  assert.ok(near(b.x - a.x, chain.TX) && near(b.w - a.w, chain.TW));
  // It turns half a turn about the middle of the main corridor onto itself.
  for (const u of [-5, 0, 7, 26, 30, 36]) {
    const p = chain.path(u);
    const q = chain.path(L - u);
    assert.ok(near(q.x, -p.x) && near(q.w, L - p.w), `not symmetric at u = ${u}`);
  }
});

test('along() finds how far down the path a point is', () => {
  for (const u of [-30, -6, -1.5, 0, 4, 12.6, 25, 26.7, 28, 31.2, 35.7, 37.2, 50]) {
    const p = chain.path(u);
    assert.ok(Math.abs(chain.along(p.x, p.w) - u) < 1e-6, `u = ${u} came back as ${chain.along(p.x, p.w)}`);
  }
  // Off the middle line it is still close.
  assert.ok(Math.abs(chain.along(1, 10) - 10) < 1e-9);
  assert.ok(Math.abs(chain.along(4.5, L + 0.5) - (L + 1.5 + 4.5)) < 1e-9);
});

test('walls block the view: the main corridor cannot be seen from a line', () => {
  // Along the main corridor: clear.
  assert.equal(chain.sees({ x: 0, w: 1 }, { x: 1, w: 24 }), true);
  // Main corridor to the far connector: round a corner, blocked.
  assert.equal(chain.sees({ x: 0, w: 10 }, { x: 4, w: L + 1.5 }), false);
  // Corner square to the connector and to the main corridor: both clear.
  assert.equal(chain.sees({ x: 0, w: L + 1.5 }, { x: 7, w: L + 1.5 }), true);
  assert.equal(chain.sees({ x: 0, w: L + 1.5 }, { x: 0, w: 2 }), true);
  // One main corridor never sees the next.
  assert.equal(chain.sees({ x: 0, w: 20 }, { x: 9, w: L + 3 + 5 }), false);

  // From anywhere a player can stand on either line, nothing deeper into a main corridor
  // than seenDepth can be seen, in this cell or the next.
  const margin = WALL_MARGIN;
  const depth = chain.seenDepth(margin);
  assert.ok(near(depth, 2.64));
  for (let h = margin; h <= 3 - margin + 1e-9; h += 0.12) {
    const far = { x: chain.MID, w: L + h };
    const nearLine = { x: -chain.MID, w: -h };
    for (let x = -1.45; x <= 1.451; x += 0.29) {
      for (let w = 0.05; w < L; w += 0.25) {
        const hiddenFromFar = w <= L - depth - 0.01;
        const hiddenFromNear = w >= depth + 0.01;
        if (hiddenFromFar) assert.equal(chain.sees(far, { x, w }), false, `seen from the far line: ${x}, ${w} (h ${h})`);
        if (hiddenFromNear) assert.equal(chain.sees(nearLine, { x, w }), false, `seen from the near line: ${x}, ${w}`);
        // The next cell's main corridor, from the far line.
        if (w >= depth + 0.01) {
          assert.equal(chain.sees(far, { x: x + chain.TX, w: w + chain.TW }), false, `next cell seen: ${x}, ${w}`);
        }
      }
    }
  }
  // And the bound is tight: something is visible just inside it.
  assert.equal(chain.sees({ x: chain.MID, w: L + 3 - margin }, { x: -1.49, w: L - depth + 0.1 }), true);
});

test('a body is seen if any part of it is', () => {
  const eye = { x: 0, w: 10 };
  // Standing in the connector just past the corner: the middle is hidden, the edge shows.
  assert.equal(chain.sees(eye, { x: 1.8, w: L + 1.5 }), false);
  assert.equal(chain.seesBody(eye, { x: 1.8, w: L + 1.5 }, 0.4), true);
  assert.equal(chain.seesBody(eye, { x: 3.5, w: L + 1.5 }, 0.4), false);
  // A body pressed against a wall: the part of the disc inside the wall is simply not seen.
  assert.equal(chain.seesBody({ x: 0, w: 3 }, { x: 1.3, w: 20 }, 0.45), true);
  assert.equal(chain.seesBody({ x: 4, w: L + 1.5 }, { x: 1.3, w: 20 }, 0.45), false);
});

// The walker is taken away, or set off, only when seesBody says no part of it shows. A
// person is up to 0.39 m from their own middle (a shoulder, a hand mid-swing), so: wherever
// the player and the walker are, if any point that close to the walker's middle can be
// seen, seesBody with the scene's 0.45 m must say so.
const REACH = 0.39;
const SEEN = 0.45;
// The slow, plain way to ask: try every point of the body on a fine grid.
function shows(eye, body, step = 0.03) {
  for (let gx = -REACH; gx <= REACH + 1e-9; gx += step) {
    for (let gw = -REACH; gw <= REACH + 1e-9; gw += step) {
      if (Math.hypot(gx, gw) <= REACH && chain.sees(eye, { x: body.x + gx, w: body.w + gw })) return true;
    }
  }
  return false;
}
const lcg = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const at = (p) => `${p.x.toFixed(2)}, ${p.w.toFixed(2)}`;

test('the corners that can cut a view off are the inside corners of every turn', () => {
  const turns = chain.corners(chain.floor(-2, 2));
  const want = [];
  for (let k = -2; k <= 2; k++) want.push({ x: k * chain.TX + W / 2, w: k * chain.TW + L }); // out of a main corridor
  for (let k = -2; k <= 1; k++) want.push({ x: k * chain.TX + W / 2 + D, w: k * chain.TW + L + W }); // into the next
  assert.equal(turns.length, want.length, JSON.stringify(turns));
  for (const c of want) assert.ok(turns.some((t) => near(t.x, c.x) && near(t.w, c.w)), `no corner at ${at(c)}`);
  // An opening in a wall (the false exit) adds its two sides.
  const withOpening = [...chain.floor(-2, 2), { x0: -W / 2 - 0.6, x1: -W / 2, w0: 17.45, w1: 18.55 }];
  const more = chain.corners(withOpening);
  assert.equal(more.length, want.length + 2);
  for (const w of [17.45, 18.55]) assert.ok(more.some((t) => near(t.x, -W / 2) && near(t.w, w)));
  // And someone standing in the opening can see along the corridor, but not through its sides.
  const inOpening = { x: -W / 2 - 0.1, w: 18 };
  assert.equal(chain.sees(inOpening, { x: 0.8, w: 12 }, withOpening), true);
  assert.equal(chain.sees(inOpening, { x: -1.4, w: 12 }, withOpening), false, 'the side of the opening is in the way');
  assert.equal(chain.sees(inOpening, { x: 0.8, w: 12 }), false, 'without the opening there is no floor there to see from');
});

// (It once tried five points and missed a shoulder showing past a corner.)
test('seesBody never misses a body showing past a corner', () => {
  const rnd = lcg(12345);
  const walk = chain.floor(-1, 1, WALL_MARGIN); // where a player's eye can be
  const stand = chain.floor(-1, 1, 0.5); // where a walker's middle can be
  const pick = (rects) => {
    const r = rects[Math.floor(rnd() * rects.length)];
    return { x: r.x0 + rnd() * (r.x1 - r.x0), w: r.w0 + rnd() * (r.w1 - r.w0) };
  };
  const cases = [];
  // The case from the review: watching it go round the south corner from beside the west wall.
  cases.push([{ x: -1.14, w: 0.36 }, { x: -4.21, w: -2.3 }], [{ x: -1.14, w: 0.36 }, { x: -3.55, w: -1.65 }]);
  // Eyes near the ends of the main corridor, bodies in the passages just round its corners
  // (east of the north end, west of the south end): where a sliver is most likely.
  for (let i = 0; i < 2500; i++) {
    const eye = i % 2 ? pick(walk) : { x: -1.14 + rnd() * 2.28, w: rnd() < 0.5 ? rnd() * 4 : L - rnd() * 4 };
    const north = rnd() < 0.5;
    const body = i % 3 ? pick(stand) : { x: (north ? 1 : -1) * (2 + rnd() * 3.6), w: north ? L + 0.5 + rnd() * 2 : -0.5 - rnd() * 2 };
    cases.push([eye, body]);
  }
  let partly = 0;
  let slivers = 0;
  for (const [eye, body] of cases) {
    if (!shows(eye, body, 0.065)) continue;
    partly += 1;
    if (!chain.sees(eye, body)) slivers += 1;
    assert.equal(chain.seesBody(eye, body, SEEN), true, `missed a body at ${at(body)} from ${at(eye)}`);
  }
  assert.ok(partly > 300, `only ${partly} bodies were in view at all`);
  assert.ok(slivers > 20, `only ${slivers} cases had the middle hidden and an edge showing`);
});

// From the end of a main corridor you can look slantwise through the passage, between the
// two corners of the turn, into the start of the next corridor. What shows there is a strip
// that can be a hand's width: thinner than the gap between the points tried round a body's
// edge. (Sixteen points alone missed a walker a tenth of a metre of whom was still in view.)
test('seesBody never misses a strip of a body seen between two corners', () => {
  const ringOnly = (eye, body, n = 16) => chain.seesBody(eye, body, SEEN, undefined, n, []);
  // The two cases from the review, one at each end.
  for (const [eye, body] of [
    [{ x: -0.74, w: 24.12 }, { x: 8.2, w: 28.4 }],
    [{ x: -0.76, w: 0.36 }, { x: -8.2, w: -3.4 }],
  ]) {
    assert.equal(shows(eye, body, 0.01), true);
    assert.equal(ringOnly(eye, body), false, 'the points round the edge do not catch this one');
    assert.equal(chain.seesBody(eye, body, SEEN), true, `missed the strip at ${at(body)} from ${at(eye)}`);
  }
  // Eyes near the line through the two corners of the far turn, bodies near the same line
  // where it runs on into the next main corridor, on the lanes a walker keeps to; and the
  // same at the other end of the corridor (the hallway turned half a turn).
  const rnd = lcg(2468);
  const onLine = (x, off) => ({ x: x - off * 0.447, w: L + 0.5 * (x - W / 2) + off * 0.894 });
  let partly = 0;
  let strips = 0;
  for (let i = 0; i < 4000; i++) {
    let eye = onLine(-1.14 + rnd() * 2.28, (rnd() - 0.5) * 0.5);
    let body = onLine(7.9 + rnd() * 2.2, (rnd() - 0.5) * 0.9);
    const fromMiddle = Math.abs(body.x - chain.TX);
    if (fromMiddle < 0.15 || fromMiddle > 0.98 || Math.abs(eye.x) > 1.14) continue;
    if (i % 2) {
      eye = { x: -eye.x, w: L - eye.w };
      body = { x: -body.x, w: L - body.w };
    }
    if (!shows(eye, body)) continue;
    partly += 1;
    if (!ringOnly(eye, body)) strips += 1;
    assert.equal(chain.seesBody(eye, body, SEEN), true, `missed a strip at ${at(body)} from ${at(eye)}`);
  }
  assert.ok(partly > 500, `only ${partly} bodies were in view at all`);
  assert.ok(strips > 15, `only ${strips} cases were strips that the points round the edge miss`);

  // The same from a doorway in the side wall (where the false exit opens): out between
  // the doorway's own corner and the corner of the turn behind, into the passage beyond.
  const withDoorways = [
    ...chain.floor(-2, 2),
    { x0: -W / 2 - 0.6, x1: -W / 2, w0: 17.45, w1: 18.55 },
    { x0: W / 2, x1: W / 2 + 0.6, w0: L - 18.55, w1: L - 17.45 },
  ];
  const inDoorway = { x: 1.74, w: 7.2 };
  const beyond = { x: -1.78, w: -1.32 };
  assert.equal(chain.seesBody(inDoorway, beyond, SEEN, withDoorways, 16, []), false, 'the points round the edge do not catch this one');
  assert.equal(chain.seesBody(inDoorway, beyond, SEEN, withDoorways), true, 'missed a strip seen from the doorway');
  const ownCorners = chain.corners(withDoorways).filter((c) => near(c.x, W / 2) && (near(c.w, L - 18.55) || near(c.w, L - 17.45)));
  assert.equal(ownCorners.length, 2, 'the doorway has two corners of its own');
  assert.equal(chain.seesBody(inDoorway, beyond, SEEN, withDoorways, 16, ownCorners), true, 'a line grazing the doorway is enough to find it');

  // A line that runs exactly through both corners of a turn is not a view: it has no width.
  // (The grazing lines are tried a hair to either side of each corner, never through it.)
  assert.equal(chain.seesBody({ x: -1.14, w: 23.88 }, { x: 9.5, w: 29.3 }, SEEN), false);
});

test('keepIn holds a body on the floor and slides it along walls and round corners', () => {
  const rects = chain.floor(-1, 1, WALL_MARGIN);
  // On the floor: untouched.
  assert.deepEqual(chain.keepIn(0.3, 12, rects), { x: 0.3, w: 12 });
  // Into the side wall of the main corridor: x is held, w is kept (a slide).
  const a = chain.keepIn(2, 12, rects);
  assert.ok(near(a.x, 1.14) && a.w === 12);
  // Into the end wall beyond the corner square.
  const b = chain.keepIn(0, L + 5, rects);
  assert.ok(near(b.w, L + 3 - 0.36) && b.x === 0);
  // In the connector, and through the opening into the next main corridor.
  assert.deepEqual(chain.keepIn(4.5, L + 1.5, rects), { x: 4.5, w: L + 1.5 });
  assert.deepEqual(chain.keepIn(9, L + 6, rects), { x: 9, w: L + 6 });
  // Walking the whole lap pressed against the walls never leaves the floor or gets stuck.
  const open = chain.floor(-1, 1);
  let p = { x: 0, w: 1 };
  for (let i = 0; i < 4000; i++) {
    const want = p.w < L + 1 && p.x < 1 ? { x: p.x - 0.03, w: p.w + 0.045 } : p.x < 8.9 ? { x: p.x + 0.045, w: p.w + 0.03 } : { x: p.x + 0.03, w: p.w + 0.045 };
    p = chain.keepIn(want.x, want.w, rects);
    assert.ok(open.some((r) => chain.inside(r, p.x, p.w)));
  }
  assert.ok(p.x > 8 && p.w > L + 10, `ended at ${p.x}, ${p.w}`);
});
