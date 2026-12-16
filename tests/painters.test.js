import './helpers/fakeCanvas.js';
import { createTown } from '../src/scenes/town/town.js';
import { trafficPaths } from '../src/scenes/props/traffic.js';
import { poseAt, makeCar, outOfBox } from '../src/game/traffic.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import v8 from 'node:v8';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { createCityKit } from '../src/scenes/props/cityKit.js';
import { buildCentre, buildBlocks } from '../src/scenes/props/city.js';
import { createCrowd } from '../src/scenes/props/crowd.js';
import { cityRoutes } from '../src/scenes/props/cityRoutes.js';
import { createPainters, crossingOf, cityCrossings, crossingsFor, SHIFTS } from '../src/scenes/props/painters.js';
import * as T from '../src/data/painters.js';

const BOX = new THREE.BoxGeometry(1, 1, 1).attributes.position;

// A small stand-in for life.adopt(), written from the interface the lead gave (cityLife.js).
function fakeLife(crowd, { seen = () => false } = {}) {
  const people = [];
  const said = [];
  const player = { x: 0, z: 0, yaw: 0, eyeY: 1.6, moving: false, speed: 0 };
  const tools = {
    player,
    time: 0,
    minutes: 0,
    day: 1,
    moveTo(a, x, z, speed, dt) {
      const dx = x - a.x;
      const dz = z - a.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.06) {
        a.v = 0;
        return true;
      }
      const s = Math.min(d, speed * dt);
      a.x += (dx / d) * s;
      a.z += (dz / d) * s;
      a.v = speed;
      a.yawT = Math.atan2(-dx, -dz);
      return false;
    },
    seek(a, x, z, dt, speed = 1.3) {
      return tools.moveTo(a, x, z, speed, dt);
    },
    lookAt() {},
    lookAtPlayer() {},
    raise(a, side, f, o) {
      a.person.setArmRaise(side, f, o);
    },
    setCarry(a, kind) {
      a.person.setCarry(kind);
    },
    say(a, text, speaker) {
      if (Math.hypot(a.x - player.x, a.z - player.z) > 12) return false;
      said.push({ text, speaker });
      return true;
    },
    show(a, x, z, yaw) {
      a.hidden = false;
      a.x = x;
      a.z = z;
      a.yaw = a.yawT = yaw;
      a.person.group.visible = true;
    },
    hide(a) {
      a.hidden = true;
      a.person.group.visible = false;
    },
    inView: (x, z) => seen(x, z),
    distP: (x, z) => Math.hypot(x - player.x, z - player.z),
    clear: () => true,
  };
  return {
    people,
    said,
    player,
    tools,
    adopt(spec) {
      const person = crowd.add(spec.opts);
      if (spec.carry) person.setCarry(spec.carry);
      person.group.visible = false;
      const a = { key: `${spec.kind}${people.length}`, person, x: 0, z: 0, yaw: 0, yawT: 0, v: 0, hidden: true, role: spec.role, spec };
      people.push(a);
      return a;
    },
    start(info) {
      for (const a of people) a.spec.start?.(a, info);
    },
    update(dt, minutes) {
      tools.time += dt;
      tools.minutes = minutes;
      for (const a of people) {
        a.spec.drive(a, dt, tools);
        a.yaw = a.yawT;
        a.person.group.position.set(a.x, 0, a.z);
        a.person.group.rotation.y = a.yaw;
      }
    },
  };
}

function setup({ day = 1, minutes = 7 * 60, seen } = {}) {
  const kit = createCityKit();
  const crowd = createCrowd({ max: 4 });
  const life = fakeLife(crowd, { seen });
  const painters = createPainters(kit, { life, rng: () => 0.5, io: { say: (t) => life.said.push({ text: t, speaker: '' }) } });
  life.player.x = 100; // out of the way
  life.player.z = 100;
  painters.start({ day, minutes, walked: false });
  life.start({ day, minutes, walked: false });
  return { kit, crowd, life, painters };
}

// Run the clock from `from` to `to` (minutes), calling `each` every frame.
function run(s, from, to, each, dt = 1 / 20) {
  let m = from;
  while (m < to) {
    m += dt * 0.5;
    s.life.update(dt, m);
    s.painters.update(dt, s.life.player, m);
    each?.(m);
  }
  return m;
}

const visible = (s) => s.life.people.filter((a) => !a.hidden).length;

test('crossingOf makes exactly the stripes zebra() draws', () => {
  const kit = createCityKit();
  for (const args of [['z', -24.4, -29.6, -2.225, 2.225], ['x', 30.4, 35.6, -30.2, -32.3], ['z', -24.4, -29.6, 27.5, 29.8]]) {
    const part = kit.part('t');
    part.zebra(...args);
    part.finish();
    const drawn = [];
    part.group.traverse((o) => {
      if (!o.isMesh || !/stripes/.test(o.name)) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 4) {
        const b = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(p.array.slice(i * 3, i * 3 + 12), 3));
        drawn.push(b);
      }
    });
    const c = crossingOf('t', ...args);
    assert.equal(c.stripes.length, drawn.length);
    for (const s of c.stripes) {
      assert.ok(drawn.some((b) => Math.abs(b.min.x - s.minX) < 1e-4 && Math.abs(b.max.x - s.maxX) < 1e-4 && Math.abs(b.min.z - s.minZ) < 1e-4 && Math.abs(b.max.z - s.maxZ) < 1e-4), JSON.stringify(s));
    }
  }
});

test('the bars of every crossing lie along the way the traffic goes, side by side across the road', () => {
  for (const c of cityCrossings()) {
    assert.equal(c.stripes.length, 6, c.id);
    for (const s of c.stripes) {
      const along = c.axis === 'z' ? s.maxX - s.minX : s.maxZ - s.minZ; // the traffic's way
      const over = c.axis === 'z' ? s.maxZ - s.minZ : s.maxX - s.minX; // the walker's way
      assert.ok(Math.abs(over - 0.5) < 1e-6 && along > 1.9, `${c.id}: ${along} by ${over}`);
    }
  }
});

test('working days only, a different pair of crossings each day', () => {
  const n = cityCrossings().length;
  assert.equal(crossingsFor(6, n), null);
  assert.equal(crossingsFor(7, n), null);
  let last = '';
  for (let d = 1; d <= 26; d++) {
    const p = crossingsFor(d, n);
    if ((d - 1) % 7 >= 5) continue;
    assert.ok(p && p[0] !== p[1], `day ${d}`);
    assert.notEqual(p.join(), last, `day ${d}`);
    assert.deepEqual(p, crossingsFor(d, n), 'the same every time');
    last = p.join();
  }
});

test('nobody before half past nine, at lunch, after half past three, at night or at the weekend', () => {
  const s = setup({ day: 2, minutes: 7 * 60 });
  const check = (m, on) => {
    run(s, s.painters.now.t >= -1 ? m - 1 : m - 1, m);
    if (on) {
      assert.equal(visible(s), 2, `two at ${m}`);
      assert.ok(s.painters.cones.length > 0, `cones at ${m}`);
      assert.ok(s.painters.cart.on && s.painters.closed.length > 0, `cart and closed road at ${m}`);
    } else {
      assert.equal(visible(s), 0, `nobody at ${m}`);
      assert.equal(s.painters.cones.length, 0, `no cones at ${m}`);
      assert.ok(!s.painters.cart.on && !s.painters.sign.on && s.painters.closed.length === 0, `nothing at ${m}`);
    }
  };
  check(9 * 60 + 20, false);
  run(s, 9 * 60 + 20, 10 * 60);
  check(10 * 60 + 1, true);
  run(s, 10 * 60 + 1, 12 * 60 + 25);
  check(12 * 60 + 30, false);
  run(s, 12 * 60 + 30, 14 * 60);
  check(14 * 60 + 1, true);
  run(s, 14 * 60 + 1, 15 * 60 + 50);
  check(16 * 60, false);
  // Everything gone at night, the paint dry, nothing scuffed.
  s.painters.start({ day: 2, minutes: 22 * 60 });
  run(s, 22 * 60, 22 * 60 + 1);
  assert.equal(visible(s), 0);
  const mesh = (name) => s.painters.group.getObjectByName(name);
  assert.equal(mesh('painters:scuffed').count, 0);
  assert.equal(mesh('painters:wet').count, 0);
  assert.equal(mesh('painters:cones').count, 0);
  // A Saturday: nothing all day.
  const w = setup({ day: 6, minutes: 9 * 60 });
  run(w, 9 * 60, 11 * 60, () => {
    assert.equal(visible(w), 0);
    assert.equal(w.painters.cones.length, 0);
  }, 1 / 4);
  assert.equal(w.painters.group.getObjectByName('painters:scuffed').count, 0);
});

test('coming out late finds them at work, the stripes done so far already done', () => {
  const s = setup({ day: 3, minutes: 10 * 60 + 30 });
  run(s, 10 * 60 + 30, 10 * 60 + 30.2);
  assert.equal(visible(s), 2);
  const p = s.painters.progress(0);
  assert.ok(p[0] === 1 && p[p.length - 1] < 1, 'half way through');
});

// The roller's head, from what the crowd draws.
function rollerHead(person) {
  person.group.updateWorldMatrix(true, true);
  const m = new THREE.Matrix4();
  for (const pc of person.pieces) {
    if (!pc.on || pc.kind !== 'carry' || pc.node !== person.group) continue;
    m.multiplyMatrices(pc.node.matrixWorld, pc.local);
    const b = new THREE.Box3().setFromBufferAttribute(BOX).applyMatrix4(m);
    if (b.max.y - b.min.y < 0.12) return b; // the head, not the pole
  }
  return null;
}

test('a whole morning: the roller on the ground, the paint behind it, every stripe done', () => {
  const s = setup({ day: 1, minutes: 9 * 60 + 25 });
  const tt = s.painters.timetable(0);
  assert.ok(tt.D >= 12 && tt.D <= 30, `a stripe takes ${tt.D} s`);
  const done = new Array(tt.pieces).fill(false);
  const reached = new Array(tt.pieces).fill(0);
  const last = [null, null];
  let painted = 0;
  let walking = 0;
  run(s, 9 * 60 + 25, 12 * 60 + 5, () => {
    for (const a of s.life.people) {
      const i = s.life.people.indexOf(a);
      const plan = s.painters.now[`mode${i}`];
      const prog = s.painters.progress(0);
      // Walking to the stripe the roller is held up; it goes down on the stripe.
      if (plan === 'paint' && !a.hidden && a.person.carry === 'rollerUp') walking++;
      else if (plan === 'paint' && !a.hidden) {
        assert.equal(a.person.carry, 'roller');
        painted++;
        const b = rollerHead(a.person);
        assert.ok(b, 'a roller');
        assert.ok(b.min.y > -0.005 && b.min.y < 0.06, `roller head on the ground: ${b.min.y}`);
        const c = b.getCenter(new THREE.Vector3());
        const ahead = Math.hypot(c.x - a.x, c.z - a.z);
        assert.ok(ahead > 0.5 && ahead < 1.2, `roller ${ahead} m ahead`);
        // The paint never gets ahead of the roller.
        const k = s.painters.now[`k${i}`];
        const pc = s.painters.pieceAt(0, k);
        const f = ((c.x - pc.from.x) * (pc.to.x - pc.from.x) + (c.z - pc.from.z) * (pc.to.z - pc.from.z)) / pc.len ** 2;
        reached[k] = Math.max(reached[k], f);
        assert.ok(prog[k] <= reached[k] + 0.04, `piece ${k}: paint ${prog[k]} ahead of roller ${reached[k]}`);
        last[i] = k;
      } else if (last[i] !== null) {
        // The stripe was finished by the roller itself, before its time was up.
        assert.ok(prog[last[i]] > 0.99, `piece ${last[i]} done by the roller: ${prog[last[i]]}`);
        done[last[i]] = true;
        last[i] = null;
      }
    }
  });
  assert.ok(painted > 1000, `painting seen ${painted} frames`);
  assert.ok(walking < painted * 0.05, `walking to the stripe in painting time: ${walking} frames of ${painted}`);
  assert.ok(done.every(Boolean), `every stripe rolled: ${done}`);
  assert.ok([...s.painters.progress(0)].every((p) => p === 1));
  assert.equal(visible(s), 0, 'gone by twelve');
});

test('a cone goes down or comes up only where its carrier is; the cart is pushed, never jumps; nobody waits in the open lane', () => {
  for (const day of [1, 2]) {
    const s = setup({ day, minutes: 9 * 60 + 25 });
    let cones = 0;
    let last = null;
    let maxJump = 0;
    let was = null;
    let checked = 0;
    let still = 0;
    const carrier = s.life.people[1];
    const prev = s.life.people.map(() => ({ x: NaN, z: NaN }));
    run(s, 9 * 60 + 25, 15 * 60 + 50, () => {
      const now = s.painters.cones;
      if (now.length !== cones && s.painters.now.job >= 0) {
        // The cone that changed is within reach of the one carrying them.
        const near = Math.min(...[...now, ...(last || [])].map((c) => Math.hypot(c.x - carrier.x, c.z - carrier.z)));
        assert.ok(near < 1.0, `day ${day}: a cone changed ${near.toFixed(2)} m from its carrier`);
        checked++;
      }
      cones = now.length;
      last = now.map((c) => ({ x: c.x, z: c.z }));
      // (This stand-in for cityLife turns people at once, so frames where the pusher turned are left out.)
      const ct = s.painters.cart;
      const p0 = s.life.people[0];
      if (ct.on && was && Math.abs(p0.yaw - was.yaw) < 0.05) maxJump = Math.max(maxJump, Math.hypot(ct.x - was.x, ct.z - was.z));
      was = ct.on ? { x: ct.x, z: ct.z, yaw: p0.yaw } : null;
      // Standing still on the crossing, they are in the coned half.
      const cr = s.painters.crossings.find((x) => x.id === s.painters.now.crossing);
      s.life.people.forEach((a, i) => {
        const stood = Math.hypot(a.x - prev[i].x, a.z - prev[i].z) < 1e-4;
        prev[i].x = a.x;
        prev[i].z = a.z;
        if (!cr || a.hidden || !stood) return;
        if (a.x > cr.minX && a.x < cr.maxX && a.z > cr.minZ && a.z < cr.maxZ) {
          still++;
          assert.ok(s.painters.closedAt(a.x, a.z), `day ${day}: painter ${i} stands in the open lane at ${a.x.toFixed(2)}, ${a.z.toFixed(2)} (${s.painters.now[`mode${i}`]})`);
        }
      });
    });
    assert.ok(checked >= 20, `${checked} cones seen put down or picked up`);
    assert.ok(maxJump < 0.2, `the cart jumped ${maxJump.toFixed(2)} m`);
    assert.ok(still > 100, `${still} frames standing on the crossing`);
  }
});

test('wet paint: footprints after it, and the nearest painter says so', () => {
  const s = setup({ day: 1, minutes: 9 * 60 + 25 });
  const tt = s.painters.timetable(0);
  // Into the third piece, then step onto the stripe that was just done.
  const at = 9 * 60 + 30 + (tt.tPaint[0] + 2 * (tt.D + 4.5) + 4.5 + tt.D * 0.3) * 0.5;
  run(s, 9 * 60 + 25, at);
  const cr = s.painters.crossings.find((x) => x.id === s.painters.now.crossing);
  const pl = s.life.player;
  const stripe = s.painters.pieceAt(0, 1);
  const zAxis = cr.axis === 'z';
  const prog = s.painters.progress(0);
  assert.ok(prog[1] === 1, 'the second stripe is done');
  // Find a wet point on it, then walk across it.
  let wx = NaN;
  let wz = NaN;
  for (let f = 0; f <= 1; f += 0.02) {
    const x = stripe.from.x + f * (stripe.to.x - stripe.from.x);
    const z = stripe.from.z + f * (stripe.to.z - stripe.from.z);
    if (s.painters.wetAt(x, z)) {
      wx = x;
      wz = z;
      break;
    }
  }
  assert.ok(Number.isFinite(wx), 'some of it is wet');
  pl.x = wx - (zAxis ? 1.5 : 0);
  pl.z = wz - (zAxis ? 0 : 1.5);
  let m = at;
  for (let i = 0; i < 120; i++) {
    if (zAxis) pl.x += 0.05;
    else pl.z += 0.05;
    m = run(s, m, m + 0.025);
  }
  const prints = s.painters.group.getObjectByName('painters:footprints');
  assert.ok(prints.count >= 4, `${prints.count} footprints`);
  assert.ok(s.life.said.some((l) => T.WET_LINES.includes(l.text) && l.speaker === T.SPEAKER), 'told off');
  // Standing near them for a while: they talk.
  run(s, m, m + 20);
  assert.ok(s.life.said.some((l) => T.NEAR_LINES.includes(l.text)), 'a word while you watch');
});

test('the tins can be read up close: the batch number', () => {
  const s = setup({ day: 1, minutes: 10 * 60 });
  run(s, 10 * 60, 10 * 60 + 0.2);
  const spot = s.painters.spots.find((x) => x.id === 'painters:tin');
  assert.ok(spot.enabled() && spot.label() === T.TIN_LABEL);
  assert.ok(Math.abs(spot.pos.x - s.painters.cart.x) < 0.01);
  spot.use();
  assert.ok(s.life.said.some((l) => l.text.includes('SURFACE COLOUR 0417/52')), JSON.stringify(s.life.said));
  // A week later, a slightly different tin.
  const n = setup({ day: 8, minutes: 10 * 60 });
  run(n, 10 * 60, 10 * 60 + 0.2);
  n.painters.spots[0].use();
  assert.ok(n.life.said.some((l) => l.text.includes('0417/53')));
});

test('cones, the sign and the cart keep off every walker\'s line and out of the buildings', () => {
  const routes = cityRoutes();
  const segs = routes.edges.map(([a, b]) => [routes.nodes[a], routes.nodes[b]]);
  const toSeg = (x, z, [p, q]) => {
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / L)) : 0;
    return Math.hypot(x - p.x - t * dx, z - p.z - t * dz);
  };
  const minDist = (x, z) => Math.min(...segs.map((sg) => toSeg(x, z, sg)));
  const kit = createCityKit();
  const parts = [buildCentre(kit).part, ...buildBlocks(kit).parts];
  parts.push(...createTown(kit, { io: {}, rng: () => 0.5 }).parts);
  const colliders = parts.flatMap((p) => p.colliders || []);
  const walkable = parts.flatMap((p) => p.walkable || []);
  const inside = (r, x, z, m = 0) => x >= r.minX - m && x <= r.maxX + m && z >= r.minZ - m && z <= r.maxZ + m;
  const s = setup({ day: 1, minutes: 7 * 60 });
  for (let day = 1; day <= 12; day++) {
    if ((day - 1) % 7 >= 5) continue;
    for (const shift of [0, 1]) {
      s.painters.start({ day, minutes: SHIFTS[shift][0] });
      s.life.start({ day, minutes: SHIFTS[shift][0] });
      const tt = s.painters.timetable(shift);
      for (const t of [tt.tPaint[0] + 2, tt.tPaint[1] + 2]) {
        const m = SHIFTS[shift][0] + t * 0.5;
        s.painters.update(0, s.life.player, m);
        const name = s.painters.now.crossing;
        assert.ok(s.painters.cones.length >= 4, name);
        for (const c of s.painters.cones) {
          assert.ok(minDist(c.x, c.z) > 0.5, `${name}: cone at ${c.x.toFixed(2)}, ${c.z.toFixed(2)} on a walker's line (${minDist(c.x, c.z).toFixed(2)})`);
          assert.ok(s.painters.closed.some((r) => inside(r, c.x, c.z)), `${name}: cone in the closed road`);
        }
        const sg = s.painters.sign;
        assert.ok(minDist(sg.x, sg.z) > 0.5, `${name}: the sign`);
        // The cart: every corner of it clear of the lines and of the walls, on ground you can walk.
        const ct = s.painters.cart;
        for (const [ax, az] of [[-0.36, -0.62], [0.36, -0.62], [-0.36, 0.62], [0.36, 0.62], [0, 0]]) {
          const x = ct.x + ax * Math.cos(ct.yaw) + az * Math.sin(ct.yaw);
          const z = ct.z - ax * Math.sin(ct.yaw) + az * Math.cos(ct.yaw);
          assert.ok(minDist(x, z) > 0.35, `${name}: cart corner on a walker's line (${minDist(x, z).toFixed(2)})`);
          assert.ok(!colliders.some((r) => inside(r, x, z)), `${name}: cart in a wall`);
          assert.ok(walkable.some((r) => inside(r, x, z, 0.45)), `${name}: cart off the ground (${x.toFixed(2)}, ${z.toFixed(2)})`);
        }
        assert.ok(s.painters.solidAt(ct.x, ct.z) > 0.3 && s.painters.solidAt(ct.x + 3, ct.z + 3) === 0);
      }
    }
  }
});

test('the coned half leaves one lane free and is known to the traffic', () => {
  const s = setup({ day: 1, minutes: 9 * 60 + 25 });
  const tt = s.painters.timetable(0);
  const m = 9 * 60 + 30 + (tt.tPaint[0] + 5) * 0.5;
  run(s, 9 * 60 + 25, m);
  const cr = s.painters.crossings.find((x) => x.id === s.painters.now.crossing);
  assert.equal(s.painters.closed.length, 1);
  const r = s.painters.closed[0];
  const zAxis = cr.axis === 'z';
  const uMid = zAxis ? (cr.minZ + cr.maxZ) / 2 : (cr.minX + cr.maxX) / 2;
  const [lo, hi] = zAxis ? [r.minZ, r.maxZ] : [r.minX, r.maxX];
  assert.ok(Math.abs(lo - uMid) < 0.01 || Math.abs(hi - uMid) < 0.01, 'up to the middle line');
  // The other lane is open.
  const [u0, u1] = zAxis ? [cr.minZ, cr.maxZ] : [cr.minX, cr.maxX];
  const other = Math.abs(lo - uMid) < 0.01 ? (uMid + u0) / 2 : (uMid + u1) / 2;
  const cx = zAxis ? (cr.minX + cr.maxX) / 2 : other;
  const cz = zAxis ? other : (cr.minZ + cr.maxZ) / 2;
  assert.ok(!s.painters.closedAt(cx, cz), 'one lane free');
  assert.ok(s.painters.closedAt(zAxis ? cx : (lo + hi) / 2, zAxis ? (lo + hi) / 2 : cz));
});

test('nothing is allocated per frame that matters', () => {
  v8.setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc');
  const s = setup({ day: 1, minutes: 9 * 60 + 40 });
  run(s, 9 * 60 + 40, 9 * 60 + 45); // warm up
  gc();
  const before = process.memoryUsage().heapUsed;
  run(s, 9 * 60 + 45, 9 * 60 + 85); // 80 s, 1600 frames, painting
  gc();
  const grown = process.memoryUsage().heapUsed - before;
  assert.ok(grown < 400_000, `${grown} bytes kept`);
});

test('every word is in the data, marked as new, and there are enough of them', () => {
  assert.ok(T.WET_LINES.length >= 6);
  assert.ok(T.NEAR_LINES.length >= 8);
  const src = readFileSync(new URL('../src/data/painters.js', import.meta.url), 'utf8');
  for (const line of src.split('\n')) {
    if (/^\s*('|export const \w+ = ')/.test(line)) assert.ok(line.includes('// NEW'), line);
  }
  const code = readFileSync(new URL('../src/scenes/props/painters.js', import.meta.url), 'utf8');
  for (const word of ['WET PAINT', 'SURFACE', 'Oi']) assert.ok(!code.includes(word), word);
});

test('nothing that drives by reaches into the work: not the bus, not on a corner', () => {
  const s = setup({ day: 1, minutes: 7 * 60 });
  const { bus, outer } = trafficPaths();
  const at = { x: 0, z: 0, yaw: 0, turn: 0, steer: 0 };
  const out = { x: 0, z: 0 };
  for (const day of [1, 2, 3, 4, 5]) for (const shift of [0, 1]) {
    s.painters.start({ day, minutes: SHIFTS[shift][0] });
    s.painters.update(0, s.life.player, SHIFTS[shift][0] + (s.painters.timetable(shift).tPaint[0] + 2) * 0.5);
    assert.ok(s.painters.cones.length >= 4);
    for (const [path, L, W, off] of [[bus, 7.4, 2.1, -0.55], [outer, 4.4, 1.8, 0]]) {
      const c = makeCar(path, 0, { L, W });
      for (let d = 0; d < path.length; d += 0.5) {
        poseAt(c, d, off, at);
        for (const k of s.painters.cones) assert.ok(!outOfBox(at.x, at.z, at.yaw, L, W, k.x, k.z, 0.15, out), `${s.painters.now.crossing}: a cone at ${k.x.toFixed(1)}, ${k.z.toFixed(1)}`);
      }
    }
  }
});
