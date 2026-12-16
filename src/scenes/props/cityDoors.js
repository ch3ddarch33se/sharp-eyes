import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLOURS, DOOR, makeCanvas, toTexture, seededRandom, fitFont, FONT, clamp } from './cityKit.js';
import { planDoors, makeCycler, createStory, knockStory, sceneById, doorKey } from '../../game/doorPlan.js';
import { HOURS, MINUTES_PER_SECOND } from '../../game/week.js';
import * as TEXT from '../../data/doors.js';

// Every front door in the city. All the leaves are one instanced mesh (and their handles a
// second), so any door can swing by setting its matrix; painted doors are a third. What a door
// is, and the one scene behind it, is decided each day by doorPlan.js; knocking again moves
// that door's own scene on, and it comes to rest and stays there. What is behind or under a
// door (a brick wall, a light under it, an eye in the gap) is one of a small pool of reveal
// groups, moved to the door that needs it: at most POOL - 1 doors show something at once, and
// the first group is kept for the day's nest of doors, which stays open as far as you got.
//
// Door local frame (see cityKit): origin at the middle of the opening's bottom on the wall face,
// +Z out to the street, +X along the front. The leaf hinges on the left (-X, as seen from the
// street) and opens inward (-Z), into the recess DOOR.depth deep.

const POOL = 4; // the first is the nest of doors'
const LEAF_W = DOOR.w - 0.02;
const LEAF_H = DOOR.h - 0.01;
const LEAF_T = 0.05;
const HINGE_Z = -0.085; // the back face of a shut leaf
const OPEN = 1.42; // radians; still inside the recess
const OPEN_NEST = 1.55; // flat against the side, out of the way of the doors behind it
const CRACK = 0.42; // a hand's width at the far edge
const AWAY = 6; // metres: an open door shuts when the player is further than this
const HEARD = 16; // metres: how far off a door shutting can be heard
const HANDLE = new THREE.Vector3(0.86, 1.0, LEAF_T); // on the leaf, from the hinge
const SAY_GAP = 2.2; // seconds between two lines from inside
const PEST_DOORS = 6; // doors knocked on within a minute...
const PEST_SAME = 8; // ...or knocks on the same door, before the street notices
const PEST_SUSPECT = 6;

// The nest of doors, behind the front door: each smaller, a different colour, painted a little
// more simply, with a number one lower. From the third of these (the fourth door counting the
// front one) they are only in reach of somebody crawling.
const NEST = [
  { w: 0.7, h: 1.7, z: -0.2, c: '#b8322a' },
  { w: 0.56, h: 1.3, z: -0.38, c: '#d9a531' },
  { w: 0.44, h: 0.95, z: -0.55, c: '#2f7d4f' },
  { w: 0.36, h: 0.7, z: -0.7, c: '#2d5fa8' },
  { w: 0.28, h: 0.5, z: -0.84, c: '#7a3f8f' },
  { w: 0.2, h: 0.28, z: -0.96, c: '#e6dcc4' },
];
const NEST_STANDING = 2; // inner doors that can be opened standing up
const NEST_SWING = 1.2; // radians, outward toward the street

// --- Geometry --------------------------------------------------------------------------------

function tinted(g, shade) {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3).fill(shade);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// A leaf with its origin at the hinge (back, bottom, left): x 0..LEAF_W, y 0..LEAF_H, z 0..LEAF_T.
function leafGeometry() {
  const parts = [
    tinted(new THREE.BoxGeometry(LEAF_W, LEAF_H, LEAF_T).translate(LEAF_W / 2, LEAF_H / 2, LEAF_T / 2), 1),
    // Two pressed panels, a shade darker.
    tinted(new THREE.BoxGeometry(0.66, 0.62, 0.01).translate(LEAF_W / 2, 1.5, LEAF_T + 0.002), 0.86),
    tinted(new THREE.BoxGeometry(0.66, 0.78, 0.01).translate(LEAF_W / 2, 0.55, LEAF_T + 0.002), 0.86),
    // The letter slot.
    tinted(new THREE.BoxGeometry(0.3, 0.05, 0.012).translate(LEAF_W / 2, 1.08, LEAF_T + 0.004), 0.22),
  ];
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

// A lever handle: the rose at the origin, the lever reaching back toward the hinge (-X).
function handleGeometry() {
  const parts = [
    new THREE.BoxGeometry(0.05, 0.1, 0.02).translate(0, 0, 0.01),
    new THREE.BoxGeometry(0.03, 0.03, 0.06).translate(0, 0, 0.04),
    new THREE.BoxGeometry(0.15, 0.025, 0.025).translate(-0.06, 0, 0.07),
  ];
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

// --- Canvas pictures ---------------------------------------------------------------------------

// A door painted on the wall: right from across the street, wrong from close by.
function paintTexture() {
  const W = 256;
  const H = 540;
  const [c, g] = makeCanvas(W, H);
  const rnd = seededRandom(31);
  g.fillStyle = COLOURS.door;
  g.fillRect(0, 0, W, H);
  // Brush strokes.
  for (let i = 0; i < 60; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    g.fillRect(rnd() * W, rnd() * H, 4 + rnd() * 50, 2 + rnd() * 3);
  }
  // The painted shadow: on the hinge side and along the top, where no real door has one.
  const sh = g.createLinearGradient(0, 0, 26, 0);
  sh.addColorStop(0, 'rgba(20,22,26,0.55)');
  sh.addColorStop(1, 'rgba(20,22,26,0)');
  g.fillStyle = sh;
  g.fillRect(0, 0, 26, H);
  g.fillStyle = 'rgba(20,22,26,0.3)';
  g.fillRect(0, 0, W, 10);
  // Wobbly panels.
  const wobbly = (x, y, w, h) => {
    g.beginPath();
    const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    g.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k <= 4; k++) {
      const [ax, ay] = pts[k - 1];
      const [bx, by] = pts[k % 4];
      for (let s = 1; s <= 6; s++) g.lineTo(ax + ((bx - ax) * s) / 6 + (rnd() - 0.5) * 5, ay + ((by - ay) * s) / 6 + (rnd() - 0.5) * 5);
    }
    g.closePath();
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fill();
    g.strokeStyle = 'rgba(40,42,46,0.7)';
    g.lineWidth = 4;
    g.stroke();
  };
  wobbly(40, 50, 176, 150);
  wobbly(44, 300, 170, 200);
  // A crooked letter slot.
  g.save();
  g.translate(128, 262);
  g.rotate(0.06);
  g.fillStyle = '#2a2c30';
  g.fillRect(-40, -7, 80, 14);
  g.restore();
  // The handle, with a drip running down from it.
  g.fillStyle = '#5c6064';
  g.fillRect(204, 268, 16, 24);
  g.fillRect(180, 272, 38, 8);
  g.fillRect(208, 292, 5, 46);
  g.beginPath();
  g.arc(210.5, 340, 5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fillRect(182, 272, 30, 2);
  return toTexture(c);
}

function brickTexture() {
  const [c, g] = makeCanvas(256, 512);
  g.fillStyle = '#c9c2b5'; // mortar
  g.fillRect(0, 0, 256, 512);
  const rnd = seededRandom(17);
  const bw = 64;
  const bh = 24;
  for (let row = 0; row * bh < 512; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let col = -1; col < 5; col++) {
      const v = Math.floor(rnd() * 24);
      g.fillStyle = `rgb(${150 - v},${78 - v / 2},${60 - v / 2})`;
      g.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }
  return toTexture(c);
}

// The hallway, seen down its length: white walls, tiles, lights, and the yellow sign.
function hallwayTexture() {
  const W = 256;
  const H = 540;
  const [c, g] = makeCanvas(W, H);
  const vx = W / 2;
  const vy = H * 0.5;
  const quad = (pts, fill) => {
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  const fx = 70; // half size of the far end
  const fy = 90;
  quad([0, 0, W, 0, vx + fx, vy - fy, vx - fx, vy - fy], '#f4f3ee'); // ceiling
  quad([0, H, W, H, vx + fx, vy + fy, vx - fx, vy + fy], '#e8e2da'); // floor
  quad([0, 0, vx - fx, vy - fy, vx - fx, vy + fy, 0, H], '#ecebe6'); // left wall
  quad([W, 0, vx + fx, vy - fy, vx + fx, vy + fy, W, H], '#e2e1dc'); // right wall
  g.fillStyle = '#f8f8f4';
  g.fillRect(vx - fx, vy - fy, fx * 2, fy * 2); // the far wall: around the corner
  // Floor tile lines run to the far end.
  g.strokeStyle = 'rgba(150,140,130,0.5)';
  g.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    g.beginPath();
    g.moveTo((W * i) / 6, H);
    g.lineTo(vx - fx + (fx * 2 * i) / 6, vy + fy);
    g.stroke();
  }
  for (let k = 1; k < 7; k++) {
    const t = 1 - 1 / (1 + k * 0.6);
    const y = H + (vy + fy - H) * t;
    const x0 = (vx - fx) * t;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(W - x0, y);
    g.stroke();
  }
  // Ceiling lights.
  g.fillStyle = '#ffffff';
  for (let k = 0; k < 4; k++) {
    const t = 0.15 + k * 0.22;
    const y = (vy - fy) * t;
    const w = 50 * (1 - t * 0.7);
    g.fillRect(vx - w / 2, y, w, 6 * (1 - t * 0.6));
  }
  // The yellow EXIT sign hanging near the far end.
  g.fillStyle = '#e9c95a';
  g.fillRect(vx - 44, vy - fy + 12, 88, 40);
  g.fillStyle = '#2a2c30';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, TEXT.HALLWAY_SIGN.exit, 18, 50);
  g.fillText(TEXT.HALLWAY_SIGN.exit, vx - 14, vy - fy + 32);
  g.font = `bold 22px ${FONT}`;
  g.fillText(TEXT.HALLWAY_SIGN.count, vx + 28, vy - fy + 33);
  return toTexture(c);
}

function tileTexture() {
  const [c, g] = makeCanvas(128, 128);
  g.fillStyle = '#e6dfd6';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(140,130,120,0.5)';
  for (let i = 0; i < 4; i++) {
    g.fillRect(i * 32, 0, 2, 128);
    g.fillRect(0, i * 32, 128, 2);
  }
  const t = toTexture(c, true);
  t.repeat.set(3, 3);
  return t;
}

// A stripped wall: paler rectangles where the pictures hung.
function strippedTexture() {
  const [c, g] = makeCanvas(256, 512);
  g.fillStyle = '#cbc6bc';
  g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#e4e1d9';
  g.fillRect(30, 130, 80, 100);
  g.fillRect(140, 110, 70, 56);
  g.fillRect(150, 190, 56, 70);
  g.fillRect(60, 280, 120, 70);
  g.fillStyle = '#7d786f';
  for (const [x, y] of [[70, 126], [175, 106], [178, 186], [120, 276]]) g.fillRect(x, y, 3, 3); // nail holes
  return toTexture(c);
}

function eyeTexture() {
  const [c, g] = makeCanvas(128, 64);
  g.fillStyle = '#000000';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#e8e4da';
  g.beginPath();
  g.ellipse(64, 32, 54, 22, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#4b3a2a';
  g.beginPath();
  g.arc(70, 32, 17, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#050505';
  g.beginPath();
  g.arc(70, 32, 8, 0, Math.PI * 2);
  g.fill();
  return toTexture(c);
}


// Light from under a door: a bright line along the bottom, fading up the leaf. With `feet`,
// somebody is standing in it.
function underTexture(feet) {
  const [c, g] = makeCanvas(128, 32);
  const glow = g.createLinearGradient(0, 32, 0, 0);
  glow.addColorStop(0, 'rgba(255,214,140,0.95)');
  glow.addColorStop(0.18, 'rgba(255,200,120,0.55)');
  glow.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 32);
  if (feet) {
    g.fillStyle = 'rgba(10,8,6,0.92)';
    g.fillRect(40, 20, 18, 12);
    g.fillRect(70, 21, 18, 11);
  }
  return toTexture(c);
}

// Two eyes looking out through the letter flap.
function flapTexture() {
  const [c, g] = makeCanvas(128, 32);
  g.fillStyle = '#050505';
  g.fillRect(0, 0, 128, 32);
  for (const x of [44, 84]) {
    g.fillStyle = '#e8e4da';
    g.beginPath();
    g.ellipse(x, 16, 15, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3a2c20';
    g.beginPath();
    g.arc(x + 2, 16, 6, 0, Math.PI * 2);
    g.fill();
  }
  return toTexture(c);
}

// Four fingers round the edge of a door.
function handTexture() {
  const [c, g] = makeCanvas(64, 64);
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = '#d9b9a0';
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.ellipse(30, 12 + k * 13, 26, 5.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(120,80,60,0.5)';
  for (let k = 0; k < 4; k++) g.fillRect(50, 10 + k * 13, 3, 4); // nails
  return toTexture(c);
}

// The painted fronts of the nest of doors, side by side, and a patch of brass for the knockers.
// Each is painted like a nesting doll, more simply than the one before.
const ATLAS_W = 1024;
const ATLAS_H = 320;
const BRASS = [1000 / ATLAS_W, 1 - 10 / ATLAS_H];
function nestTiles() {
  let x = 0;
  return NEST.map((d) => {
    const w = Math.round((ATLAS_H * d.w) / d.h);
    const t = { x, w };
    x += w + 4;
    return t;
  });
}
function nestAtlas(numbers) {
  const [c, g] = makeCanvas(ATLAS_W, ATLAS_H);
  const tiles = nestTiles();
  const H = ATLAS_H;
  const flower = (x, y, r, petal, centre) => {
    g.fillStyle = petal;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      g.beginPath();
      g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.7, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = centre;
    g.beginPath();
    g.arc(x, y, r * 0.6, 0, Math.PI * 2);
    g.fill();
  };
  NEST.forEach((d, k) => {
    const { x, w } = tiles[k];
    const cx = x + w / 2;
    g.fillStyle = d.c;
    g.fillRect(x, 0, w, H);
    const light = 'rgba(255,248,230,0.85)';
    g.strokeStyle = light;
    g.lineWidth = Math.max(2, 6 - k);
    g.strokeRect(x + 10, 10, w - 20, H - 20);
    // Fewer and plainer flowers each time; the last has a single dot.
    if (k === 0) {
      g.fillStyle = light;
      for (let y = 22; y < H - 16; y += 18) {
        g.beginPath();
        g.arc(x + 20, y, 3, 0, Math.PI * 2);
        g.arc(x + w - 20, y, 3, 0, Math.PI * 2);
        g.fill();
      }
      flower(cx, H * 0.55, 16, '#f2e3b3', '#2a5a3a');
      flower(cx - 26, H * 0.75, 11, '#f2e3b3', '#2a5a3a');
      flower(cx + 26, H * 0.75, 11, '#f2e3b3', '#2a5a3a');
      g.strokeStyle = '#2a5a3a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx, H * 0.6);
      g.quadraticCurveTo(cx - 30, H * 0.68, cx - 26, H * 0.75);
      g.moveTo(cx, H * 0.6);
      g.quadraticCurveTo(cx + 30, H * 0.68, cx + 26, H * 0.75);
      g.stroke();
    } else if (k === 1) {
      flower(cx, H * 0.58, 18, '#b8322a', '#f7f0dc');
      flower(cx - 22, H * 0.8, 9, '#b8322a', '#f7f0dc');
      flower(cx + 22, H * 0.8, 9, '#b8322a', '#f7f0dc');
    } else if (k === 2) {
      flower(cx - 18, H * 0.55, 10, '#f2d36b', '#b8322a');
      flower(cx + 14, H * 0.62, 8, '#f2d36b', '#b8322a'); // and then they stopped
    } else if (k === 3) {
      flower(cx, H * 0.6, 14, '#f7f0dc', '#d9a531');
    } else if (k === 4) {
      g.fillStyle = light;
      for (let a = 0; a < 8; a++) {
        g.beginPath();
        g.arc(cx + Math.cos((a / 8) * Math.PI * 2) * 22, H * 0.6 + Math.sin((a / 8) * Math.PI * 2) * 22, 5, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.fillStyle = '#7a3f8f';
      g.beginPath();
      g.arc(cx, H * 0.6, 12, 0, Math.PI * 2);
      g.fill();
    }
    // The number, in a little oval near the top, and a painted knocker ring under it.
    g.fillStyle = '#f2e3b3';
    g.beginPath();
    g.ellipse(cx, H * 0.18, Math.min(30, w * 0.28), 26, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a2420';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 34px ${FONT}`;
    g.fillText(numbers[k] || '', cx, H * 0.18 + 2);
    g.strokeStyle = '#c9a548';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, H * 0.34, 12, 0, Math.PI * 2);
    g.stroke();
  });
  g.fillStyle = '#c9a548';
  g.fillRect(ATLAS_W - 30, 0, 30, 20);
  return toTexture(c);
}

// One inner door of the nest: a slab whose front shows its painted tile, with a little brass
// knocker. Origin at the hinge on its front face, bottom left; x 0..w, z -t..0.
function nestLeafGeometry(k) {
  const d = NEST[k];
  const tile = nestTiles()[k];
  const w = d.w - 0.01;
  const h = d.h - 0.005;
  const t = 0.03;
  const slab = new THREE.BoxGeometry(w, h, t).translate(w / 2, h / 2, -t / 2);
  const uv = slab.attributes.uv;
  const u0 = tile.x / ATLAS_W;
  const u1 = (tile.x + tile.w) / ATLAS_W;
  for (let v = 0; v < uv.count; v++) {
    if (v >= 16 && v < 20) uv.setXY(v, u0 + uv.getX(v) * (u1 - u0), uv.getY(v)); // the front
    else uv.setXY(v, u0 + 4 / ATLAS_W, 0.5); // edges: the plain base colour
  }
  const s = Math.max(0.012, d.w * 0.05);
  const knocker = new THREE.BoxGeometry(s, s * 1.4, s * 0.8).translate(w / 2, h * 0.66, s * 0.4);
  const kuv = knocker.attributes.uv;
  for (let v = 0; v < kuv.count; v++) kuv.setXY(v, BRASS[0], BRASS[1]);
  const g = mergeGeometries([slab, knocker]);
  slab.dispose();
  knocker.dispose();
  return g;
}

// The walls of the nest, merged: each fills the doorway in front of it and has the next,
// smaller doorway in it, painted the colour of the door that opened onto it (a shade darker).
function nestWallsGeometry() {
  const parts = [];
  const col = new THREE.Color();
  NEST.forEach((d, k) => {
    const ww = k === 0 ? 0.86 : NEST[k - 1].w + 0.04;
    const wh = k === 0 ? DOOR.h - 0.01 : NEST[k - 1].h + 0.03;
    col.set(k === 0 ? '#9a958b' : NEST[k - 1].c).multiplyScalar(0.72);
    const side = (ww - d.w) / 2;
    const add = (w, h, x, y) => {
      const p = new THREE.PlaneGeometry(w, h).translate(x, y, d.z);
      const a = new Float32Array(p.attributes.position.count * 3);
      for (let v = 0; v < a.length; v += 3) [a[v], a[v + 1], a[v + 2]] = [col.r, col.g, col.b];
      p.setAttribute('color', new THREE.BufferAttribute(a, 3));
      p.deleteAttribute('uv');
      parts.push(p);
    };
    add(side, wh, -d.w / 2 - side / 2, wh / 2);
    add(side, wh, d.w / 2 + side / 2, wh / 2);
    add(d.w, wh - d.h, 0, d.h + (wh - d.h) / 2);
  });
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

// --- The doors -----------------------------------------------------------------------------------

// createCityDoors(kit, { doors, io, rng, extra }): see the end of this file for what it returns.
// io (all optional): say, talk, sound, minutes(), suspect(amount, why), ending(id).
export function createCityDoors(kit, { doors = kit.doors, io = {}, rng = Math.random, extra = [] } = {}) {
  const sound = io.sound || {};
  const say = (text, speaker = '') => text && io.say?.(text, speaker);
  const group = new THREE.Group();
  group.name = 'cityDoors';
  const n = doors.length;

  const textures = [];
  const keep = (t) => (textures.push(t), t);
  const geometries = [];
  const geo = (g) => (geometries.push(g), g);
  const materials = [];
  const lambert = (o) => (materials.push(new THREE.MeshLambertMaterial(o)), materials[materials.length - 1]);
  const basic = (o) => (materials.push(new THREE.MeshBasicMaterial(o)), materials[materials.length - 1]);

  // Leaves, handles and painted doors: one instanced mesh each.
  const leafGeo = geo(leafGeometry());
  const leafMat = lambert({ vertexColors: true });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, Math.max(1, n));
  leaves.name = 'doorLeaves';
  const handles = new THREE.InstancedMesh(geo(handleGeometry()), lambert({ color: COLOURS.metal }), Math.max(1, n));
  handles.name = 'doorHandles';
  const paint = new THREE.InstancedMesh(geo(new THREE.PlaneGeometry(DOOR.w, DOOR.h)), lambert({ map: keep(paintTexture()) }), Math.max(1, n));
  paint.name = 'paintedDoors';
  for (const m of [leaves, handles, paint]) {
    m.frustumCulled = false; // spread over the whole city
    group.add(m);
  }
  leaves.count = handles.count = paint.count = n;

  // Fixed matrices per door: its frame, the hinge, the painted picture.
  const frames = doors.map((d) => new THREE.Matrix4().makeRotationY(d.rotY).setPosition(d.x, 0, d.z));
  const hingeOf = doors.map((d, i) => frames[i].clone().multiply(new THREE.Matrix4().makeTranslation(-LEAF_W / 2, d.y + 0.005, HINGE_Z)));
  const paintAt = doors.map((d, i) => frames[i].clone().multiply(new THREE.Matrix4().makeTranslation(0, d.y + DOOR.h / 2, 0.004)));
  const handleAt = new THREE.Matrix4().makeTranslation(HANDLE.x, HANDLE.y, HANDLE.z);
  const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
  const col = new THREE.Color();
  doors.forEach((d, i) => leaves.setColorAt(i, col.set(d.color || COLOURS.door)));

  // --- The pool of things behind and under doors ---
  const M = {
    brick: lambert({ map: keep(brickTexture()) }),
    black: basic({ color: '#000000', side: THREE.BackSide }),
    hall: basic({ map: keep(hallwayTexture()) }),
    tiles: basic({ map: keep(tileTexture()) }),
    hallWall: basic({ color: '#e9e8e2' }),
    roomFloor: lambert({ color: '#5f5a53' }),
    roomWall: lambert({ color: '#827d74' }),
    chair: lambert({ color: '#6a553f' }),
    stripped: lambert({ map: keep(strippedTexture()) }),
    bare: lambert({ color: '#bdb8ae' }),
    bareFloor: lambert({ color: '#9c968b' }),
    eye: basic({ map: keep(eyeTexture()) }),
    light: basic({ map: keep(underTexture(false)), transparent: true, depthWrite: false }),
    shadow: basic({ map: keep(underTexture(true)), transparent: true, depthWrite: false }),
    flap: basic({ map: keep(flapTexture()) }),
    hand: lambert({ map: keep(handTexture()), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, forceSinglePass: true }),
    chain: lambert({ color: '#9a9ea3' }),
    nest: lambert({ map: keep(nestAtlas(TEXT.NESTED_NUMBERS)) }),
    nestWall: lambert({ vertexColors: true }),
    glow: basic({ color: '#ffd98a' }),
  };
  const D = DOOR.depth;
  const planeGeo = geo(new THREE.PlaneGeometry(1, 1));
  const boxGeo = geo(new THREE.BoxGeometry(1, 1, 1));
  // A rectangle facing +Z (or up, or sideways), by its size and centre, in the door's frame.
  const quad = (mat, w, h, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(planeGeo, mat);
    m.scale.set(w, h, 1);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    return m;
  };
  const block = (mat, w, h, d, x, y, z) => {
    const m = new THREE.Mesh(boxGeo, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    return m;
  };
  const W = DOOR.w - 0.02;
  const Hh = DOOR.h - 0.01;
  // Where the free edge of a leaf opened a hand's width is, in the door's frame.
  const edgeX = -LEAF_W / 2 + LEAF_W * Math.cos(CRACK);
  const edgeZ = HINGE_Z - LEAF_W * Math.sin(CRACK);
  const nestLeafGeos = NEST.map((_, k) => geo(nestLeafGeometry(k)));
  const nestWallGeo = geo(nestWallsGeometry());

  // The nest of doors: walls with smaller and smaller doorways, a leaf in each, and at the
  // very back a tiny lit room.
  function nestGroup() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(nestWallGeo, M.nestWall));
    const last = NEST[NEST.length - 1];
    g.add(quad(M.glow, last.w + 0.04, last.h + 0.03, 0, (last.h + 0.03) / 2, last.z - 0.1));
    const inner = NEST.map((d, k) => {
      const pivot = new THREE.Mesh(nestLeafGeos[k], M.nest);
      pivot.position.set(-d.w / 2 + 0.005, 0.008, d.z - 0.005);
      g.add(pivot);
      return pivot;
    });
    return { g, inner };
  }

  function revealGroup(k) {
    const g = new THREE.Group();
    g.visible = false;
    const v = {};
    // A brick wall just past the leaf's swing.
    v.brick = quad(M.brick, W, Hh, 0, Hh / 2, -1.15);
    // Nothing at all: a black box with no floor to it. Lifted 4 mm so its bottom is not in the
    // same plane as the recess lining's floor (5 mm above the sill), which would flicker.
    v.nothing = block(M.black, W - 0.01, Hh - 0.01, D - 0.1, 0, Hh / 2 + 0.004, -0.06 - (D - 0.1) / 2);
    // The hallway: tiles running in, white sides, and the corridor painted at the end.
    v.hallway = new THREE.Group();
    v.hallway.add(quad(M.hall, W, Hh, 0, Hh / 2, -1.2));
    v.hallway.add(quad(M.tiles, W, 1.1, 0, 0.012, -0.65, -Math.PI / 2));
    v.hallway.add(quad(M.hallWall, 1.1, Hh, 0.485, Hh / 2, -0.65, 0, -Math.PI / 2));
    v.hallway.add(quad(M.hallWall, 1.1, Hh, -0.485, Hh / 2, -0.65, 0, Math.PI / 2));
    v.hallway.add(quad(M.hallWall, W, 1.1, 0, Hh - 0.004, -0.65, Math.PI / 2));
    // A tiny room, one chair facing the wall.
    v.chair = new THREE.Group();
    v.chair.add(quad(M.roomWall, W, Hh, 0, Hh / 2, -1.25));
    v.chair.add(quad(M.roomFloor, W, 1.15, 0, 0.012, -0.68, -Math.PI / 2));
    v.chair.add(block(M.chair, 0.42, 0.04, 0.4, 0.1, 0.44, -0.85)); // seat
    v.chair.add(block(M.chair, 0.42, 0.46, 0.04, 0.1, 0.69, -0.67)); // back, toward the door
    for (const [x, z] of [[-0.09, -1.03], [0.29, -1.03], [-0.09, -0.67], [0.29, -0.67]]) v.chair.add(block(M.chair, 0.035, 0.42, 0.035, x, 0.21, z));
    // A stripped room.
    v.empty = new THREE.Group();
    v.empty.add(quad(M.stripped, W, Hh, 0, Hh / 2, -1.25));
    v.empty.add(quad(M.bareFloor, W, 1.15, 0, 0.012, -0.68, -Math.PI / 2));
    v.empty.add(quad(M.bare, 1.15, Hh, 0.485, Hh / 2, -0.68, 0, -Math.PI / 2));
    // An eye in the gap by the door's free edge.
    v.eye = quad(M.eye, 0.1, 0.05, 0.445, 1.52, -0.62);
    // Light under a shut door, with or without somebody standing in it.
    v.light = quad(M.light, W, 0.09, 0, 0.045, -0.028);
    v.shadow = quad(M.shadow, W, 0.09, 0, 0.045, -0.028);
    // Eyes at the letter flap of a shut leaf (the slot is 1.085 up, on its front face).
    v.flap = quad(M.flap, 0.28, 0.06, 0, 1.087, HINGE_Z + LEAF_T + 0.016);
    // Fingers round the free edge of a door opened a hand's width.
    const nx = Math.sin(CRACK) * (LEAF_T + 0.008); // just off the leaf's front face
    const nz = Math.cos(CRACK) * (LEAF_T + 0.008);
    v.hand = quad(M.hand, 0.13, 0.13, edgeX + nx - 0.04 * Math.cos(CRACK), 1.3, edgeZ + nz + 0.04 * Math.sin(CRACK), 0, CRACK);
    // A chain across the gap, from the frame to the leaf.
    const jx = DOOR.w / 2 - 0.01;
    const jz = -0.2;
    const len = Math.hypot(edgeX - jx, edgeZ - jz);
    v.chain = block(M.chain, 0.014, 0.014, len, (jx + edgeX) / 2, 1.32, (jz + edgeZ) / 2);
    v.chain.rotation.y = Math.atan2(edgeX - jx, edgeZ - jz);
    let inner = [];
    if (k === 0) {
      const nest = nestGroup();
      v.another = nest.g;
      inner = nest.inner;
    }
    for (const key of Object.keys(v)) {
      v[key].visible = false;
      g.add(v[key]);
    }
    group.add(g);
    return { group: g, views: v, inner, owner: -1 };
  }
  const pool = Array.from({ length: POOL }, (_, k) => revealGroup(k));

  // --- Per door state ---
  let plan = { kinds: [], knock: [], hallway: -1, nested: -1, scenes: [], wet: [], offset: [] };
  let day = 1;
  let clock = 0; // seconds since the day's plan was made
  let startMinutes = HOURS.wake;
  let carried = null; // what today's plan followed on from
  const now = () => {
    const m = io.minutes?.();
    return typeof m === 'number' && Number.isFinite(m) ? m : startMinutes + clock * MINUTES_PER_SECOND;
  };
  const state = doors.map(() => ({
    kind: '',
    knock: false,
    angle: 0,
    target: 0,
    speed: 1.6,
    dip: 0,
    slot: -1,
    open: 0, // seconds since it was opened
    hold: 0, // and how long it stays open
    keep: 0, // seconds a shut door keeps its reveal (a light under it)
    passing: false, // open for somebody who lives there, not for the player
    step: 0, // for 'another': how many inner doors are open
    story: createStory(''),
    tries: 0, // for a door that opens onto something: the next line in its list
    offset: 0,
    wet: false,
    after: false,
    uses: 0,
    queue: [], // [{ at, fn }]: things that happen a little later, by the clock
    toPaint: false,
    cooldown: 0,
    dirty: true,
  }));
  const homeIndex = doors.findIndex((d) => d.id === 'home');

  const leafM = new THREE.Matrix4();
  const handleM = new THREE.Matrix4();
  const rot = new THREE.Matrix4();
  function place(i) {
    const s = state[i];
    if (s.kind === 'paint') {
      leaves.setMatrixAt(i, HIDDEN);
      handles.setMatrixAt(i, HIDDEN);
      paint.setMatrixAt(i, paintAt[i]);
    } else {
      leafM.multiplyMatrices(hingeOf[i], rot.makeRotationY(s.angle));
      leaves.setMatrixAt(i, leafM);
      handleM.multiplyMatrices(leafM, handleAt).multiply(rot.makeRotationZ(s.dip));
      handles.setMatrixAt(i, handleM);
      paint.setMatrixAt(i, HIDDEN);
    }
    s.dirty = false;
    leaves.instanceMatrix.needsUpdate = true;
    handles.instanceMatrix.needsUpdate = true;
    paint.instanceMatrix.needsUpdate = true;
  }

  // Show these views (a Set or one name) in door i's reveal.
  function show(i, see) {
    const p = pool[state[i].slot];
    if (!p) return;
    for (const [name, obj] of Object.entries(p.views)) obj.visible = typeof see === 'string' ? name === see : see.has(name);
  }
  // Take a reveal from the pool and put it at door i (only ever while it is shut). The first
  // is kept for the nest of doors.
  function takeSlot(i, see) {
    const nest = state[i].kind === 'another';
    const k = nest ? (pool[0].owner < 0 ? 0 : -1) : pool.findIndex((p, j) => j > 0 && p.owner < 0);
    if (k < 0) return false;
    const p = pool[k];
    p.owner = i;
    p.group.matrixAutoUpdate = false;
    p.group.matrix.copy(frames[i]).multiply(rot.makeTranslation(0, doors[i].y, 0));
    p.group.matrixWorldNeedsUpdate = true;
    p.inner.forEach((q) => {
      q.rotation.y = 0;
      q.userData.target = 0;
    });
    p.group.visible = true;
    state[i].slot = k;
    show(i, see);
    return true;
  }
  function freeSlot(i) {
    const s = state[i];
    if (s.slot < 0) return;
    const p = pool[s.slot];
    p.group.visible = false;
    p.owner = -1;
    s.slot = -1;
  }

  // Swing door i open onto `see` for `hold` seconds. False if the pool is full.
  function openDoor(i, see, { hold = 6, to = OPEN, speed = 1.6 } = {}) {
    const s = state[i];
    if (s.slot < 0 && !takeSlot(i, see)) return false;
    if (s.slot >= 0) show(i, see);
    s.target = to;
    s.speed = speed;
    s.open = 0;
    s.hold = hold;
    s.passing = false;
    return true;
  }
  // Somebody who lives there is on their way in or out: the door opens onto a dark hall, and
  // shuts behind them. Not when the player is busy with that door, or knows it to be bolted.
  const lives = (i) => state[i].kind === 'locked' || state[i].kind === 'answers';
  // Could somebody come out of door i just now, with the player looking on?
  function canPass(i) {
    const s = state[i];
    if (!s || i === homeIndex || s.busy || s.story.facts.lock || !lives(i)) return false;
    if (s.slot >= 0) return s.passing && s.target > 0; // already open, for the rest of the family
    return pool.some((p, j) => j > 0 && p.owner < 0);
  }
  function pass(i) {
    if (!canPass(i)) return false;
    const s = state[i];
    if (s.slot >= 0) {
      s.open = 0; // held for the next one
      return true;
    }
    if (!openDoor(i, 'nothing', { hold: 1.3, speed: 2.6 })) return false;
    s.passing = true;
    return true;
  }
  function shutDoor(i, speed = 2.2) {
    const s = state[i];
    s.target = 0;
    s.speed = speed;
    s.queue.length = 0;
    s.busy = false;
  }
  // Something door i does `t` seconds from now. Kept in time order.
  const later = (i, t, fn) => {
    const q = state[i].queue;
    q.push({ at: clock + t, fn });
    q.sort((a, b) => a.at - b.at);
  };
  const isOpen = (s) => s.angle > 0.001 || s.target > 0;
  // The next line from a door's own list: it walks through it in order, never at random.
  const line = (i, key) => {
    const list = TEXT[key] || [];
    const s = state[i];
    return list.length ? list[(s.offset + s.tries++) % list.length] : '';
  };

  // --- Knocking: the door's own scene, a beat at a time ---
  function knock(i) {
    const s = state[i];
    const scene = sceneById(s.story.scene);
    const tryIt = s.kind === 'eyes' || (scene?.label === 'try' && s.story.knocks === 0);
    if (tryIt) {
      sound.rattle?.();
      s.dip = 0.45;
    } else sound.knock?.();
    const { beat, from, see } = knockStory(s.story, { minutes: now(), day });
    if (!beat) return;
    s.busy = true;
    later(i, tryIt ? 0.5 : 1 + rng() * 0.4, () => playBeat(i, beat, see, scene, from));
  }

  function playBeat(i, beat, see, scene, from) {
    const s = state[i];
    const speaker = scene?.speaker || TEXT.ANSWERS_SPEAKER;
    const lines = [];
    for (const l of [].concat(beat.speak || [])) lines.push([l, speaker]);
    if (beat.say) lines.push([beat.say, '']);
    const crack = see.has('crack') && s.kind !== 'eyes';
    see.delete('crack');
    const end = 0.3 + lines.length * SAY_GAP;
    if (crack) {
      if (openDoor(i, see, { hold: 60, to: CRACK, speed: 0.9 })) sound.creak?.();
    } else if (see.size && s.angle === 0 && (s.slot >= 0 || takeSlot(i, see))) {
      show(i, see);
      s.keep = end + 2;
    }
    if (beat.light === 'off') {
      later(i, 1.1, () => {
        const p = pool[s.slot];
        if (p) p.views.light.visible = p.views.shadow.visible = false;
        sound.click?.();
      });
    }
    if (beat.echo) later(i, 1, () => sound.knock?.());
    if (beat.sound) later(i, 0.4, () => sound[beat.sound]?.());
    if (beat.suspect) io.suspect?.(beat.suspect, 'door');
    lines.forEach(([text, who], k) => later(i, 0.3 + k * SAY_GAP, () => say(text, who)));
    later(i, end, () => {
      s.busy = false;
      if (!crack) return;
      if (beat.talk && from === 'day') {
        if (s.far) return void shutDoor(i, 1.2); // you have already gone
        s.hold = s.open + 25; // stays ajar while you talk
        io.talk?.('citizen', { place: 'nervous' });
      } else shutDoor(i, 1.2);
    });
  }

  // --- Knocking like a pest ---
  const recent = []; // [{ t, i }]: doors used in the last minute
  let pestQuiet = 0;
  function pester(i) {
    const s = state[i];
    s.uses++;
    while (recent.length && recent[0].t < clock - 60) recent.shift();
    recent.push({ t: clock, i });
    const many = new Set(recent.map((r) => r.i)).size >= PEST_DOORS;
    const scene = sceneById(s.story.scene);
    // Asked once too often: tomorrow there is a chain.
    if (scene && s.story.knocks >= scene.beats.length + 2 && !s.story.marks.includes('pest')) s.story.marks.push('pest');
    if ((many || s.uses === PEST_SAME) && clock >= pestQuiet) {
      pestQuiet = clock + 60;
      recent.length = 0;
      io.suspect?.(PEST_SUSPECT, 'knocking');
      later(i, 3 + (s.busy ? SAY_GAP * 2 : 0), () => {
        sound.notice?.();
        say(TEXT.PEST[Math.floor(rng() * TEXT.PEST.length)]);
      });
    }
  }

  // --- The nest of doors ---
  function nest(i, low) {
    const s = state[i];
    if (!isOpen(s)) {
      if (!openDoor(i, 'another', { hold: Infinity, to: OPEN_NEST, speed: 1.4 })) {
        sound.rattle?.();
        return;
      }
      sound.creak?.({ pitch: 1 });
      later(i, 0.7, () => say(TEXT.NESTED.first));
      return;
    }
    if (s.angle < OPEN_NEST * 0.8 || s.slot < 0) return;
    const inner = pool[s.slot].inner;
    if (s.step >= inner.length) return void say(TEXT.NESTED.shut);
    if (s.step >= NEST_STANDING && !low) return void say(TEXT.NESTED.tooLow);
    const k = s.step++;
    inner[k].userData.target = -NEST_SWING; // outward, toward you
    sound.creak?.({ pitch: 1 + 0.25 * (k + 1) }); // higher each time, where the sound can
    later(i, 0.8, () => say(TEXT.NESTED.open[k]));
    if (k === inner.length - 1) later(i, 4, () => io.ending?.('doors'));
  }

  function use(i) {
    const s = state[i];
    if (s.busy) return;
    if (s.kind === 'another') return nest(i, false);
    pester(i);
    // An open door: shut it.
    if (isOpen(s) && s.kind !== 'eyes') {
      shutDoor(i);
      return;
    }
    switch (s.kind) {
      case 'eyes':
        if (isOpen(s)) shutDoor(i, 8);
        s.cooldown = 4;
        knock(i);
        break;
      case 'locked':
      case 'answers':
        knock(i);
        break;
      case 'paint':
        sound.thud?.();
        say(line(i, s.wasHallway ? 'HALLWAY_AFTER' : 'PAINT'));
        break;
      case 'brick':
      case 'chair':
      case 'empty':
      case 'nothing':
      case 'hallway': {
        const hold = { brick: 6, chair: 8, empty: 10, nothing: 5, hallway: 4 }[s.kind];
        if (!openDoor(i, s.kind, { hold, speed: s.kind === 'nothing' ? 0.9 : 1.6 })) {
          sound.rattle?.();
          s.dip = 0.45;
          break;
        }
        sound.creak?.();
        if (s.kind === 'nothing') later(i, 0.8, () => sound.whisper?.());
        if (s.kind === 'hallway') {
          later(i, 0.4, () => sound.flicker?.());
          s.toPaint = true;
        }
        const key = s.wet ? 'BRICK_WET' : s.after ? 'EMPTY_AFTER' : s.kind.toUpperCase();
        say(line(i, key));
        break;
      }
      default:
        sound.rattle?.();
        s.dip = 0.45;
    }
  }

  function label(i) {
    const s = state[i];
    if (s.busy || (s.angle > 0.001 && Math.abs(s.angle - s.target) > 0.05 && s.kind !== 'eyes')) return '';
    if (s.kind === 'another') {
      if (!isOpen(s)) return TEXT.LABELS.try;
      if (s.step < NEST_STANDING) return TEXT.LABELS.next;
      return s.step < NEST.length ? TEXT.LABELS.tooLow : '';
    }
    if (isOpen(s) && s.kind !== 'eyes') return TEXT.LABELS.shut;
    if (s.story.scene && s.kind !== 'eyes') {
      if (s.story.knocks > 0) return TEXT.LABELS.knockAgain;
      return s.knock ? TEXT.LABELS.knock : TEXT.LABELS.try;
    }
    return TEXT.LABELS.try;
  }

  const spots = [];
  doors.forEach((d, i) => {
    if (i === homeIndex) return;
    spots.push({
      id: d.id ? `door:${d.id}` : `door:${i}`,
      pos: new THREE.Vector3(0, d.y + 1.1, 0.25).applyMatrix4(frames[i]),
      radius: 2.4,
      minDot: 0.7,
      label: () => label(i),
      use: () => use(i),
    });
  });
  // The low doors of the nest, for somebody crawling. Moved to the day's nest on reset.
  const nestSpot = {
    id: 'door:nest-low',
    pos: new THREE.Vector3(0, -100, 0),
    radius: 2.2,
    minDot: 0.55,
    low: true,
    bonus: 0.3, // when crawling, the low door is the one you meant
    enabled: () => plan.nested >= 0 && isOpen(state[plan.nested]),
    label: () => {
      const s = state[plan.nested];
      if (!s || s.busy || Math.abs(s.angle - s.target) > 0.05 || s.step >= NEST.length) return '';
      return TEXT.LABELS.next;
    },
    use: () => plan.nested >= 0 && nest(plan.nested, true),
  };
  spots.push(nestSpot);
  const wellness = makeCycler(TEXT.WELLNESS, rng);
  for (const e of extra || []) {
    if (!e || !e.pos) continue;
    spots.push({
      id: e.id || 'wellness',
      pos: e.pos,
      radius: 2.4,
      minDot: 0.7,
      label: TEXT.LABELS.try,
      use: () => {
        sound.rattle?.();
        say(wellness());
      },
    });
  }

  // What happened at the doors today, for tomorrow's plan: { day, doors: { [key]: { scene, beat, marks } } }.
  // Plain data, so it can be kept anywhere.
  function remember() {
    const out = {};
    state.forEach((s, i) => {
      if (!s.story.scene && !s.story.marks.length) return;
      out[doorKey(doors[i], i)] = { scene: s.story.scene, beat: s.story.beat, marks: s.story.marks.slice() };
    });
    return { day, doors: out };
  }

  // A new day. `memory` (optional) is what remember() gave on the day before; without it the
  // doors follow on from the last day they were reset for, if that was earlier. `gone`:
  // keys of houses that have been emptied. `minutes`: the time now, if io.minutes is missing.
  function reset({ day: d = 1, seed, minutes, gone, lived, memory } = {}) {
    const sd = typeof seed === 'number' && Number.isFinite(seed) ? seed : Math.floor(rng() * 1e9);
    const today = Math.max(1, Math.floor(Number(d)) || 1);
    const before = memory && typeof memory === 'object' ? memory : remember();
    let past = before.doors && (before.day === undefined || before.day < today) ? before.doors : null;
    if (!past && !memory && today === day) past = carried; // the same day again: the same follow-ons
    carried = past;
    day = today;
    clock = 0;
    pestQuiet = 0;
    recent.length = 0;
    startMinutes = typeof minutes === 'number' && Number.isFinite(minutes) ? minutes : HOURS.wake;
    plan = planDoors(doors, { day, seed: sd, past, gone, lived });
    const why = (i) => past?.[doorKey(doors[i], i)]?.marks || [];
    state.forEach((s, i) => {
      s.angle = 0;
      s.target = 0;
      s.dip = 0;
      s.queue.length = 0;
      s.busy = false;
      s.toPaint = false;
      s.wasHallway = false;
      s.step = 0;
      s.keep = 0;
      s.passing = false;
      s.cooldown = 0;
      s.tries = 0;
      s.uses = 0;
      freeSlot(i);
      s.kind = plan.kinds[i];
      s.knock = !!plan.knock[i];
      s.wet = !!plan.wet[i];
      s.after = s.kind === 'empty' && why(i).includes('centre');
      s.offset = plan.offset[i] || 0;
      s.story = createStory(plan.scenes[i], s.offset);
      // A house that was bricked up or emptied is still so tomorrow, and the day after.
      if (s.kind === 'brick' && (s.wet || why(i).includes('sealed'))) s.story.marks.push('sealed');
      if (s.after) s.story.marks.push('centre');
      place(i);
    });
    if (plan.nested >= 0) nestSpot.pos.set(0, doors[plan.nested].y + 0.35, 0.1).applyMatrix4(frames[plan.nested]);
    else nestSpot.pos.set(0, -100, 0);
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  }

  const look = { x: 0, z: 0 };
  // player: { x, z, yaw } or { position: Vector3, yaw }. yaw 0 faces -Z.
  function update(dt, player) {
    const step = Math.min(Math.max(num(dt), 0), 0.1);
    clock += step;
    const px = player?.position ? player.position.x : num(player?.x);
    const pz = player?.position ? player.position.z : num(player?.z);
    const yaw = num(player?.yaw);
    look.x = -Math.sin(yaw);
    look.z = -Math.cos(yaw);
    for (let i = 0; i < n; i++) {
      const s = state[i];
      if (i === homeIndex) continue;
      // Things that happen a little later.
      while (s.queue.length && s.queue[0].at <= clock) s.queue.shift().fn();
      if (s.cooldown > 0) s.cooldown -= step;
      if (s.keep > 0) s.keep -= step;
      const dx = doors[i].x - px;
      const dz = doors[i].z - pz;
      const dist = Math.hypot(dx, dz);
      s.far = dist > 2.8; // too far to be talking to whoever is inside
      // A door that watches: opens a crack while you look away, shuts when you look.
      if (s.kind === 'eyes' && dist < 3 && s.cooldown <= 0 && !s.busy) {
        const facing = dist > 0.01 ? (dx * look.x + dz * look.z) / dist : 1;
        if (s.target === 0 && s.angle < 0.001 && facing < 0.6) {
          if (openDoor(i, 'eye', { hold: 30, to: CRACK * 0.8, speed: 0.25 })) s.open = 0;
        } else if (s.target > 0 && facing > 0.85) {
          shutDoor(i, 8);
          s.cooldown = 2;
        }
      }
      // An open door shuts itself after a while, or when you walk off. Not the nest of doors:
      // it stays as far open as you got, all day.
      if (s.target > 0 && s.kind !== 'another') {
        s.open += step;
        if (s.open > s.hold || (dist > AWAY && !s.passing)) shutDoor(i, s.kind === 'eyes' ? 8 : 1.8);
      }
      if (s.angle !== s.target) {
        const most = s.speed * step;
        s.angle += clamp(s.target - s.angle, -most, most);
        s.dirty = true;
        if (s.angle === 0) {
          if (dist < HEARD) sound.doorShut?.();
          s.passing = false;
        }
      }
      // Shut again (or never got going), and nothing left to show: the reveal goes back.
      if (s.slot >= 0 && s.angle === 0 && s.target === 0 && s.keep <= 0 && !s.busy) {
        freeSlot(i);
        if (s.toPaint) {
          s.toPaint = false;
          s.wasHallway = true;
          s.kind = 'paint';
          s.dirty = true;
        }
      }
      if (s.dip > 0) {
        s.dip = Math.max(0, s.dip - step * 1.5);
        s.dirty = true;
      }
      // The inner doors of the nest.
      if (s.slot >= 0 && s.kind === 'another') {
        for (const q of pool[s.slot].inner) {
          const t = q.userData.target || 0;
          if (q.rotation.y !== t) q.rotation.y += clamp(t - q.rotation.y, -1.6 * step, 1.6 * step);
        }
      }
      if (s.dirty) place(i);
    }
  }

  function openHome(t) {
    if (homeIndex < 0) return;
    state[homeIndex].angle = clamp(num(t), 0, 1) * OPEN;
    place(homeIndex);
  }

  function dispose() {
    group.removeFromParent();
    leaves.dispose();
    handles.dispose();
    paint.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  }

  reset({ day: 1 });

  return {
    group,
    spots,
    reset,
    update,
    openHome,
    remember,
    canPass,
    pass,
    // Houses whose people are not there any more today: bricked up, or standing empty.
    emptied: () => plan.kinds.map((k, i) => (k === 'empty' || (k === 'brick' && state[i].story.marks.includes('sealed')) ? i : -1)).filter((i) => i >= 0),
    dispose,
    // For tests only: what each door is and how it stands.
    debug: { state, pool, leaves, handles, paint, frames, get plan() { return plan; }, use, label, nest, nestSpot },
  };
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
