// First-person controls, the way first-person games work.
//
// Starting the game takes the mouse (pointer lock), and it stays taken: no button is held to
// look round. Opening something that needs a cursor (typing, a menu, a close-up) gives the
// mouse back, and closing it takes the mouse again without a click.
//
// Which key does what comes from src/game/bindings.js. Esc is never a movement key: it is
// handed to the game as 'escape', which closes whatever is open or brings up the menu.
//
//   capture()   the game wants the mouse
//   release()   something on screen needs the cursor
//
// Why the two are kept apart from the browser's own idea of "locked": a lock the page gives
// back itself can be taken again at once, with no click. After the player leaves it with Esc
// the browser refuses for about a second and wants a click or a key. So while the game wants
// the mouse and does not have it, the view simply follows the pointer instead (free look), and
// the lock is asked for again whenever there is a chance.
//
// Movement is a velocity that eases toward what the keys ask for, so starts and stops are
// smooth. The scene owns its walls: update(dt, constrain) asks it where a step may end.

import { stepVelocity, wishDirection, lookDelta, stepJump, edgeTurn, EDGE_TURN, JUMP_SPEED, MAX_PITCH } from './movement.js';
import { BIKE, TRICKS, createRide, stepRide, stepTricks, followFront, headingDir, speedAfterWall } from '../game/bike.js';

const WALK_SPEED = 3.0; // metres per second
const EYE_HEIGHT = 1.6;
const CRAWL_EYE = 0.5; // metres: how low the eyes come
const CRAWL_SPEED = 0.38; // of a walk
const TAP_TWICE_MS = 300; // forward twice within this long is a sprint too
const RETRY_MS = 1350; // just longer than the browser's wait after Esc
const SAME_ESCAPE_MS = 280; // one press of Esc can arrive twice: as a key, and as a lost lock

const EVENTS = ['use', 'escape', 'map', 'notes', 'bag', 'jump', 'land', 'lock', 'blur', 'bell', 'bump', 'hop', 'skid', 'wheelDown'];
const RIDE = { ...BIKE, eye: 1.62, radius: 0.35, reach: 0 }; // reach: how far ahead the front wheel is (0: not looked at)
const PRESS = ['use', 'map', 'notes', 'bag']; // actions that happen once, when the key goes down

export function createControls(canvas, camera, { bindings, now = () => performance.now() } = {}) {
  const down = new Set(); // every key and mouse button held, by code
  const handlers = Object.fromEntries(EVENTS.map((e) => [e, new Set()]));
  const emit = (event, arg) => handlers[event].forEach((fn) => fn(arg));
  const vel = { x: 0, z: 0 };
  let wants = false; // the game wants the mouse
  let givingBack = false; // the lock is being let go by us, not by the player
  let lastEscape = -1e9;
  let escDownAt = -1e9; // when Esc went down; -1e9 when it is up
  const afterEsc = []; // what waits for it to come up
  let skipLookUntil = 0; // drop the bogus jump some browsers report right after capture
  let retryTimer = 0;
  let lastAsk = -1e9;
  let pointerX = -1; // free look: where the pointer is, or -1 when it has left the window
  let jumpY = 0;
  let jumpV = 0;
  let crouch = 0; // 0 standing, 1 down
  let tappedAt = -1e9; // when forward last went down
  let dash = false; // sprinting because forward was tapped twice: until it is let go
  let ride = null; // the bicycle being ridden (src/game/bike.js), or null on foot
  let rideOpts = RIDE;
  let leap = false; // the jump key has gone down on the bicycle since the last step
  let swing = 0; // radians the view still has to turn, after getting on facing a wall
  let lift = 0; // metres and radians the view rises on one wheel
  let roll = 0; // radians the view leans into a corner (eased back to 0 off the bicycle)
  let bob = 0; // metres: the small up and down of pedalling
  let bobPhase = 0;

  const c = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    short: 0, // 0 for a grown-up; a child's eyes are this share of the way down to a crawl
    eye: EYE_HEIGHT, // standing eye height (a scene may change it: a bed, a flight of stairs)
    enabled: false, // movement and look
    live: false, // the game has the keyboard (false in menus, where keys belong to the buttons)
    canMove: true, // false holds the player in place but still lets them look around
    canRun: false, // whether running is allowed here
    canJump: true,
    lent: false, // true while a text box has the mouse and keyboard
    frozen: false, // true ignores all input (the game is moving the camera itself)
    minPitch: -MAX_PITCH, // raise this to stop the player looking down
    locked: false,
    speed: WALK_SPEED,
    runFactor: 1.6,
    sensitivity: 1, // multiplies mouse movement (settings)
    invertY: false,
    steady: false, // 'reduced motion': no leaning into corners, no pedalling bob
    nose: null, // (x, z) => whether the front of the bicycle may be there, set by the scene
    rideLimit: Infinity, // a speed the bicycle will not pass this frame (somebody ahead), set by the scene
    moving: false, // true while the player is actually walking this frame
    running: false,
    distance: 0, // total metres walked (for footsteps)
    idleTime: 0, // seconds since the player last moved or looked
    lookTime: 0, // seconds since the player last turned the view
    on(event, fn) {
      handlers[event].add(fn);
      return () => handlers[event].delete(fn);
    },
    setPose({ x = c.x, z = c.z, yaw = c.yaw, pitch = c.pitch } = {}) {
      c.x = x;
      c.z = z;
      c.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); // keep within -PI..PI
      c.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch)); // the scene eases it up to minPitch
      apply();
    },
    // Move the player without touching where they look or how fast they are going (the
    // hallway's loop: every cell of it is the same, so a move of one cell cannot be seen).
    shift(dx, dz) {
      c.x += dx;
      c.z += dz;
      apply();
    },
    // Get on a bicycle: from now on forward pedals, back brakes, left and right steer.
    mount({ top = RIDE.top, accel = RIDE.accel, brake = RIDE.brake, coast = RIDE.coast, eye = RIDE.eye, radius = RIDE.radius, reach = RIDE.reach, heading = c.yaw } = {}) {
      rideOpts = { ...RIDE, top, accel, brake, coast, eye, radius, reach };
      // Whatever pace the player had on foot carries on, if it was forward.
      const d = headingDir(c.yaw);
      swing = Math.atan2(Math.sin(heading - c.yaw), Math.cos(heading - c.yaw));
      ride = createRide(heading, Math.abs(swing) > 0.2 ? 0 : Math.max(0, vel.x * d.x + vel.z * d.z));
      leap = false;
      vel.x = 0;
      vel.z = 0;
      jumpY = 0;
      jumpV = 0;
      c.rideLimit = Infinity;
    },
    unmount() {
      ride = null;
      vel.x = 0;
      vel.z = 0;
      c.rideLimit = Infinity;
      apply();
    },
    get riding() {
      return !!ride;
    },
    get rideSpeed() {
      return ride ? ride.speed : 0;
    },
    set rideSpeed(v) {
      if (ride && Number.isFinite(v)) ride.speed = v;
    },
    // The way the bicycle points, how far its handlebars are turned (radians, + is left) and
    // whether the rider is pushing the pedals: for drawing it.
    get rideHeading() {
      return ride ? ride.heading : c.yaw;
    },
    get rideSteer() {
      return ride ? ride.steer : 0;
    },
    get pedalling() {
      return !!ride && ride.pedalling;
    },
    // One wheel, the air under both, and the back one sliding (radians, metres, radians).
    get ridePitch() {
      return ride ? ride.pitch : 0;
    },
    get rideAir() {
      return ride ? ride.air : 0;
    },
    get rideSlide() {
      return ride ? ride.slide : 0;
    },
    get skidding() {
      return !!ride && ride.skid > 0.5;
    },
    get rideOptions() {
      return rideOpts;
    },
    get roll() {
      return roll;
    },
    // Drop all momentum (a cut to another place).
    stop() {
      vel.x = 0;
      vel.z = 0;
      if (ride) Object.assign(ride, { speed: 0, pitch: 0, pitchV: 0, up: 0, air: 0, airV: 0, skid: 0, slide: 0 });
      leap = false;
      lift = 0;
      jumpY = 0;
      jumpV = 0;
      c.moving = false;
      c.running = false;
    },
    get velocity() {
      return vel;
    },
    get airborne() {
      return jumpY > 0;
    },
    get crouching() {
      return crouch > 0.5;
    },
    // Where the eyes are now, crawling and jumping included.
    get eyeNow() {
      return eyeHeight();
    },
    get wantsMouse() {
      return wants;
    },
    // True while the view follows the pointer because the mouse is not captured.
    get freeLook() {
      return wants && !c.locked && c.enabled && !c.lent && !c.frozen;
    },
    held: (action) => isDown(action),
    capture() {
      wants = true;
      c.lent = false;
      ask(true);
      showCursor();
    },
    // Runs `fn` now, or when Esc comes up if it is being pressed.
    whenEscUp(fn) {
      if (escHeld()) afterEsc.push(fn);
      else fn();
    },
    release() {
      wants = false;
      clearTimeout(retryTimer);
      pointerX = -1;
      if (document.pointerLockElement === canvas && document.exitPointerLock) {
        givingBack = true;
        document.exitPointerLock();
      }
      showCursor();
    },
    clearKeys() {
      down.clear();
    },
    // `constrain(x, z, px, pz)` returns the allowed {x, z}; the scene owns its walls.
    update(dt, constrain) {
      c.moving = false;
      c.running = false;
      if (!c.enabled) {
        c.stop();
        return;
      }
      if (c.frozen) {
        c.stop();
        apply();
        return;
      }

      if (c.freeLook && pointerX >= 0) {
        const t = edgeTurn(pointerX, window.innerWidth);
        if (t) {
          turn(-t * EDGE_TURN * dt, 0);
          c.idleTime = 0;
        }
      }

      if (ride) {
        rideStep(dt, constrain);
        return;
      }
      if (roll !== 0 || bob !== 0) {
        roll = Math.abs(roll) < 1e-4 ? 0 : roll * (1 - Math.min(1, dt * 6));
        bob = 0;
      }
      lift = 0;

      const low = c.canMove && isDown('crouch');
      crouch += ((low ? 1 : 0) - crouch) * Math.min(1, dt * 12);
      if (jumpY > 0 || jumpV > 0) {
        const j = stepJump(jumpY, jumpV, dt);
        jumpY = j.y;
        jumpV = j.vy;
        if (j.landed) emit('land', j.landed);
      }

      let f = 0;
      let s = 0;
      if (c.canMove) {
        if (isDown('forward')) f += 1;
        if (isDown('back')) f -= 1;
        if (isDown('right')) s += 1;
        if (isDown('left')) s -= 1;
      }
      const wish = wishDirection(f, s, c.yaw);
      if (f <= 0) dash = false;
      const running = c.canRun && !low && (isDown('run') || dash) && (f !== 0 || s !== 0);
      const speed = c.speed * (running ? c.runFactor : low ? CRAWL_SPEED : 1);
      stepVelocity(vel, wish.x * speed, wish.z * speed, dt);

      if (vel.x !== 0 || vel.z !== 0) {
        const wantX = c.x + vel.x * dt;
        const wantZ = c.z + vel.z * dt;
        let nx = wantX;
        let nz = wantZ;
        if (constrain) ({ x: nx, z: nz } = constrain(wantX, wantZ, c.x, c.z));
        const mx = nx - c.x;
        const mz = nz - c.z;
        const moved = Math.hypot(mx, mz);
        // A wall takes away the part of the speed that pointed into it, and nothing else,
        // so sliding along it keeps its pace and leaving it is instant.
        if (dt > 0 && (Math.abs(nx - wantX) > 1e-6 || Math.abs(nz - wantZ) > 1e-6)) {
          vel.x = mx / dt;
          vel.z = mz / dt;
        }
        c.x = nx;
        c.z = nz;
        if (moved > 1e-5) {
          c.moving = true;
          c.running = running;
          c.distance += moved;
        }
      }
      c.lookTime += dt;
      c.idleTime = c.moving ? 0 : c.idleTime + dt;
      apply();
    },
  };

  const isDown = (action) => bindings.codes(action).some((code) => down.has(code));

  // One step on the bicycle. The keys pedal, brake and steer; the mouse looks round as always,
  // and the bicycle's heading follows the view while it moves.
  function rideStep(dt, constrain) {
    crouch += (0 - crouch) * Math.min(1, dt * 12);
    let pedal = 0;
    let steer = 0;
    if (c.canMove) {
      if (isDown('forward')) pedal += 1;
      if (isDown('back')) pedal -= 1;
      if (isDown('left')) steer += 1;
      if (isDown('right')) steer -= 1;
    } else ride.speed = 0;
    if (pedal <= 0) dash = false;
    const sprint = pedal > 0 && (isDown('run') || dash);
    // Jump: the whole bicycle leaves the ground, at once. The wheelie key, held: the front wheel
    // comes up. Crawl: the back wheel slides.
    const hop = leap && ride.air <= 0;
    leap = false;
    const skid = c.canMove && isDown('crouch');
    const slid = ride.skid > 0.5;
    const reach = c.nose ? rideOpts.reach : 0;
    const was0 = { x: c.x - Math.sin(ride.heading) * reach, z: c.z - Math.cos(ride.heading) * reach };
    const heading0 = ride.heading;
    const keyTurn = stepRide(ride, { pedal: skid ? Math.min(0, pedal) : pedal, sprint: sprint && !skid, steer, view: swing ? null : c.yaw, limit: c.rideLimit, skid }, dt, rideOpts);
    const down = stepTricks(ride, { wheelie: c.canMove && isDown('wheelie'), hop: hop && c.canMove }, dt);
    if (hop && ride.air > 0) emit('hop');
    if (down.hop) emit('land', down.hop);
    if (down.wheel) emit('wheelDown', down.wheel);
    if (!slid && ride.skid > 0.5) emit('skid');
    if (keyTurn) turn(keyTurn, 0); // the view turns with the handlebars
    if (swing) {
      const part = Math.abs(swing) < 0.01 ? swing : swing * Math.min(1, dt * 9);
      swing -= part;
      turn(part, 0);
    }
    const dx = -Math.sin(ride.heading);
    const dz = -Math.cos(ride.heading);
    const wantX = c.x + dx * ride.speed * dt;
    const wantZ = c.z + dz * ride.speed * dt;
    let nx = wantX;
    let nz = wantZ;
    if (constrain && ride.speed !== 0) ({ x: nx, z: nz } = constrain(wantX, wantZ, c.x, c.z, rideOpts.radius));
    // The front wheel has a place of its own: it slides along a wall and takes the bicycle with
    // it, and where it cannot go the rider does not go either.
    if (reach && constrain && c.nose(was0.x, was0.z)) {
      const tx = nx - Math.sin(ride.heading) * reach;
      const tz = nz - Math.cos(ride.heading) * reach;
      const front = constrain(tx, tz, was0.x, was0.z, rideOpts.radius);
      if (Math.hypot(front.x - tx, front.z - tz) > 1e-5) {
        const f = followFront(nx, nz, front, reach, ride.heading);
        const back = constrain(f.x, f.z, nx, nz, rideOpts.radius);
        if (Math.hypot(back.x - f.x, back.z - f.z) < 0.03) {
          nx = back.x;
          nz = back.z;
          ride.heading = f.heading;
        } else {
          nx = c.x;
          nz = c.z;
          ride.heading = heading0;
        }
      }
    }
    const mx = nx - c.x;
    const mz = nz - c.z;
    const moved = Math.hypot(mx, mz);
    // A wall takes away only the speed that went into it; a hard one is heard.
    if (Math.abs(nx - wantX) > 1e-6 || Math.abs(nz - wantZ) > 1e-6) {
      const was = Math.abs(ride.speed);
      speedAfterWall(ride, mx, mz, dt);
      const lost = was - Math.abs(ride.speed);
      if (lost > 1.5) emit('bump', lost);
    }
    c.x = nx;
    c.z = nz;
    vel.x = dx * ride.speed;
    vel.z = dz * ride.speed;
    if (moved > 1e-5) {
      c.moving = true;
      c.running = sprint;
      c.distance += moved;
    }
    // The view leans into corners and bobs a very little with the pedals.
    const k = Math.min(1, dt * 6);
    roll += ((c.steady ? 0 : ride.lean) - roll) * k;
    if (ride.pedalling && !c.steady) bobPhase += dt * (3 + ride.speed * 0.9);
    bob += ((ride.pedalling && !c.steady ? Math.sin(bobPhase * 2) * 0.008 : 0) - bob) * k;
    lift = c.steady ? 0 : ride.pitch;
    c.lookTime += dt;
    c.idleTime = c.moving ? 0 : c.idleTime + dt;
    apply();
  }

  // Sitting or lying is already lower than a crawl: then crawling changes nothing.
  const toCrawl = () => Math.max(0, Math.min(c.eye, EYE_HEIGHT) - CRAWL_EYE);
  const eyeHeight = () =>
    ride ? rideOpts.eye - c.short * 0.6 + bob + ride.air + lift * 0.2 : c.eye - (crouch + (1 - crouch) * c.short) * toCrawl() + jumpY;

  function apply() {
    camera.position.set(c.x, eyeHeight(), c.z);
    camera.rotation.set(Math.min(MAX_PITCH, c.pitch + lift * 0.16), c.yaw, roll);
  }

  function turn(dYaw, dPitch) {
    c.yaw = Math.atan2(Math.sin(c.yaw + dYaw), Math.cos(c.yaw + dYaw));
    c.pitch = Math.max(c.minPitch, Math.min(MAX_PITCH, c.pitch + dPitch));
  }

  function look(dx, dy) {
    if (!c.enabled || c.frozen || c.lent) return;
    const d = lookDelta(dx, dy, c.sensitivity, c.invertY);
    if (!d) return;
    turn(d.yaw, d.pitch);
    c.idleTime = 0;
    c.lookTime = 0;
    apply(); // the view follows the mouse at once, not on the next simulation step
  }

  // --- Having the mouse ---

  // Ask the browser for the mouse. `again`: if it says no, ask once more when its wait is over.
  function ask(again = false) {
    if (!wants || c.locked || document.pointerLockElement === canvas || !canvas.requestPointerLock) return;
    if (escHeld()) return; // asked again as soon as it is up
    lastAsk = now();
    const refused = () => {
      if (!again || !wants || c.locked) return;
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => ask(false), RETRY_MS);
    };
    try {
      // Raw input where the browser offers it: no pointer acceleration, like any shooter.
      const p = canvas.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) {
        p.catch((err) => {
          if (!err || err.name !== 'NotSupportedError') return refused();
          // Not with that option on this computer: ask the plain way.
          try {
            const q = canvas.requestPointerLock();
            if (q && q.catch) q.catch(refused);
          } catch {
            refused();
          }
          return undefined;
        });
      }
    } catch {
      refused();
    }
  }

  // The pointer is hidden over the game even when it could not be captured.
  function showCursor() {
    canvas.style.cursor = wants && !c.lent ? 'none' : '';
  }

  // A key or a click is a chance to get the mouse back, if it was refused.
  function chance() {
    if (wants && !c.locked && !c.lent && now() - lastAsk > 300) ask(false);
  }

  function escape(source) {
    const t = now();
    if (t - lastEscape < SAME_ESCAPE_MS) return; // the same press, heard twice
    lastEscape = t;
    emit('escape', { source });
  }

  // Firefox takes the mouse away, and leaves full screen, when Esc comes UP: anything asked for
  // while the key is still down would be lost again a moment later. (A key-up can go missing,
  // so after a second it counts as up.)
  const escHeld = () => now() - escDownAt < 1000;
  function escUp() {
    escDownAt = -1e9;
    if (wants && !c.lent) ask(true);
    afterEsc.splice(0).forEach((fn) => fn());
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !e.repeat) escDownAt = now();
  }, true);
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Escape') escUp();
  }, true);

  // --- Keys and buttons ---

  // Keys typed into a text field belong to the field. Sliders, buttons and checkboxes are
  // not text: Esc still works with one of those focused.
  function isTextEntry(el) {
    if (!el || !el.tagName) return false;
    if (el.isContentEditable || el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image'].includes(type);
  }

  // One input went down. Returns true if the game has a use for it.
  function press(code, source) {
    const actions = bindings.actionsFor(code);
    if (!actions.length) return false;
    down.add(code);
    for (const id of actions) {
      if (id === 'forward') {
        const t = now();
        if (t - tappedAt < TAP_TWICE_MS) dash = true;
        tappedAt = t;
      }
      if (PRESS.includes(id)) emit(id, { source, code });
      else if (id === 'bell') {
        if (ride && c.enabled && !c.frozen) emit('bell');
      } else if (id === 'jump' && ride) {
        if (c.enabled && c.canMove && !c.frozen) leap = true;
      } else if (id === 'jump' && c.enabled && c.canMove && c.canJump && !c.frozen && jumpY <= 0) {
        jumpV = JUMP_SPEED;
        jumpY = 1e-4;
        emit('jump');
      }
    }
    return true;
  }

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || c.lent || isTextEntry(e.target)) return;
    if (e.code === 'Escape') {
      if (!e.repeat) escape('key');
      return;
    }
    if (!c.live) return;
    if (e.metaKey) {
      down.clear(); // a Mac sends no key-up while Cmd is held
      return;
    }
    // The browser's own shortcuts, unless Ctrl is one of the game's keys: then it is being held
    // to sprint, and Ctrl with any other key must do what that key does in the game and nothing
    // else (Ctrl+W, Ctrl+S, Ctrl+D...).
    const ctrl = e.ctrlKey && !e.code.startsWith('Control');
    if (e.altKey && !e.code.startsWith('Alt')) return;
    if (ctrl) {
      if (!ctrlIsOurs()) return;
      e.preventDefault();
    }
    if (e.repeat) {
      if (bindings.actionsFor(e.code).length) e.preventDefault();
      return;
    }
    chance();
    if (press(e.code, 'key')) e.preventDefault(); // or the page scrolls, or Tab leaves the game
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  const ctrlIsOurs = () => bindings.actionsFor('ControlLeft').length > 0 || bindings.actionsFor('ControlRight').length > 0;

  // On a Mac a click with Ctrl held is a right click. Held to sprint, it is still a click.
  const buttonOf = (e) => (e.ctrlKey && e.button === 2 && ctrlIsOurs() ? 0 : e.button);
  window.addEventListener('mousedown', (e) => {
    if (!c.live || c.lent) return;
    if (!c.locked && e.target !== canvas) return; // a button or a close-up has it
    chance();
    if (press(`Mouse${buttonOf(e)}`, 'click')) e.preventDefault();
  });
  window.addEventListener('mouseup', (e) => {
    down.delete(`Mouse${e.button}`);
    down.delete(`Mouse${buttonOf(e)}`);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('mousemove', (e) => {
    if (c.locked) {
      if (now() >= skipLookUntil) look(e.movementX || 0, e.movementY || 0);
    } else if (c.freeLook) {
      pointerX = e.clientX;
      look(e.movementX || 0, e.movementY || 0);
    }
  });
  document.addEventListener('mouseleave', () => {
    pointerX = -1; // out of the window: stop turning
  });

  function away() {
    down.clear();
    pointerX = -1;
    emit('blur');
  }
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) away();
  });

  document.addEventListener('pointerlockchange', () => {
    const was = c.locked;
    const mine = givingBack;
    c.locked = document.pointerLockElement === canvas;
    if (!c.locked) givingBack = false;
    if (c.locked) {
      clearTimeout(retryTimer);
      pointerX = -1;
      if (!was) skipLookUntil = now() + 80;
      // A lock that arrives late, after a menu or a text box has opened, would hide the cursor.
      if (!wants || c.lent) c.release();
    }
    emit('lock', c.locked);
    // Esc while the mouse is captured only lets it go: the browser keeps the key to itself.
    if (was && !c.locked && !mine && wants) escape('unlock');
  });

  apply();
  return c;
}
