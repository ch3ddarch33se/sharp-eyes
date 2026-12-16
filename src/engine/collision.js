// Walking collision in the ground plane. Pure maths: no rendering, so it runs under `npm test`.
//
// The player is a circle. They may stand wherever the centre is inside one of the `walkable`
// rectangles and the circle does not overlap a `collider` rectangle. A blocked step is not
// refused: the player is moved to the nearest place they may stand, which is what makes
// them slide along walls and round corners instead of sticking.
//
// Rectangles are { minX, maxX, minZ, maxZ } in metres.

const clampTo = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createMover({ walkable = [], colliders = [], radius = 0.3, maxStep = 0.1 } = {}) {
  const inWalkable = (x, z) => walkable.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);

  // The nearest point of the walkable area (the point itself if it is already inside).
  function toWalkable(p) {
    if (!walkable.length || inWalkable(p.x, p.z)) return;
    let best = Infinity;
    let bx = p.x;
    let bz = p.z;
    for (const r of walkable) {
      const cx = clampTo(p.x, r.minX, r.maxX);
      const cz = clampTo(p.z, r.minZ, r.maxZ);
      const d = (cx - p.x) ** 2 + (cz - p.z) ** 2;
      if (d < best) {
        best = d;
        bx = cx;
        bz = cz;
      }
    }
    p.x = bx;
    p.z = bz;
  }

  // Push the circle out of one box. Returns true if it moved.
  function outOfBox(p, c) {
    const qx = clampTo(p.x, c.minX, c.maxX);
    const qz = clampTo(p.z, c.minZ, c.maxZ);
    const dx = p.x - qx;
    const dz = p.z - qz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) return false;
    if (d2 > 1e-12) {
      // Outside the box but too close: straight out from the nearest point (round corners).
      const d = Math.sqrt(d2);
      p.x = qx + (dx / d) * radius;
      p.z = qz + (dz / d) * radius;
      return true;
    }
    // Centre inside the box: out through the nearest face.
    const left = p.x - c.minX;
    const right = c.maxX - p.x;
    const near = p.z - c.minZ;
    const far = c.maxZ - p.z;
    const least = Math.min(left, right, near, far);
    if (least === left) p.x = c.minX - radius;
    else if (least === right) p.x = c.maxX + radius;
    else if (least === near) p.z = c.minZ - radius;
    else p.z = c.maxZ + radius;
    return true;
  }

  const blocked = (x, z) =>
    colliders.some((c) => {
      const dx = x - clampTo(x, c.minX, c.maxX);
      const dz = z - clampTo(z, c.minZ, c.maxZ);
      return dx * dx + dz * dz < radius * radius - 1e-9;
    });
  const allowed = (x, z) => (!walkable.length || inWalkable(x, z)) && !blocked(x, z);

  // Make `p` a place the player may stand, moving it as little as possible.
  function resolve(p) {
    for (let pass = 0; pass < 6; pass++) {
      toWalkable(p);
      let moved = false;
      for (const c of colliders) moved = outOfBox(p, c) || moved;
      if (!moved) return true;
    }
    toWalkable(p);
    return allowed(p.x, p.z);
  }

  // Where the player ends up when they try to go from (px, pz) to (x, z).
  function constrain(x, z, px, pz) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return { x: px, z: pz };
    const dx = x - px;
    const dz = z - pz;
    const steps = Math.max(1, Math.min(64, Math.ceil(Math.hypot(dx, dz) / maxStep)));
    const p = { x: px, z: pz };
    let lastX = px;
    let lastZ = pz;
    let free = true; // nothing has been in the way so far
    for (let i = 1; i <= steps; i++) {
      // An unobstructed step lands exactly where it was aimed (no rounding drift).
      const tx = free ? (i === steps ? x : px + (dx * i) / steps) : p.x + dx / steps;
      const tz = free ? (i === steps ? z : pz + (dz * i) / steps) : p.z + dz / steps;
      p.x = tx;
      p.z = tz;
      if (resolve(p)) {
        if (p.x !== tx || p.z !== tz) free = false;
        lastX = p.x;
        lastZ = p.z;
      } else {
        // Wedged (two obstacles closer together than the player is wide): stay put.
        p.x = lastX;
        p.z = lastZ;
        break;
      }
    }
    return { x: lastX, z: lastZ };
  }

  return { constrain, allowed };
}

// People are soft. You never walk through one, and you never stop dead against one either:
// what a step loses going into somebody is spent going round them, on the side you were
// already passing, or on the right if they are exactly in the way. `people` is [{ x, z }]
// (hidden: true is nobody). Returns the new place, or null when nobody was near.
export function slipPast(x, z, px, pz, people, room) {
  const sx = x - px;
  const sz = z - pz;
  const step = Math.hypot(sx, sz);
  let nx = x;
  let nz = z;
  let met = false;
  for (const q of people) {
    if (q.hidden) continue;
    const dx = nx - q.x;
    const dz = nz - q.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= room * room || d2 < 1e-8) continue;
    met = true;
    const d = Math.sqrt(d2);
    const ux = dx / d;
    const uz = dz / d;
    nx = q.x + ux * room;
    nz = q.z + uz * room;
    const into = -(sx * ux + sz * uz);
    if (into <= 0) continue;
    const along = sz * ux - sx * uz; // how much of the step already goes past them
    const slip = Math.min(into * 0.8, Math.max(0, step - Math.abs(along))) * (along > 1e-6 ? 1 : -1);
    nx -= uz * slip;
    nz += ux * slip;
  }
  return met ? { x: nx, z: nz } : null;
}
