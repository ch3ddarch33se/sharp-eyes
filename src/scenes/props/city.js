import * as THREE from 'three';
import { HAIR, HAND, HEAD, LEG, LIMB, RBOX, ROUND, SHOE, SKIRT, TORSO } from './headShapes.js';
import { sloganTexture } from '../../engine/textures.js';
import { CITY } from './cityPlan.js';
import { COLOURS, FONT, makeCanvas, toTexture, fitFont, wrapLines, signTexture, worldUV, clamp, num, colour } from './cityKit.js';
import { newsTexture, flyerTexture, plaqueTexture, graffitiTexture, observersTexture } from './cityArt.js';

// The middle of the city: home street, the square, the street past the Okafor house, and the
// entrance to the Daily Walk; and the blocks around it: two roads, two avenues, and the same
// house front again and again. What stands at the end of each road is built in eastSide.js and
// westSide.js. Measurements are in cityPlan.js, materials and house fronts in cityKit.js.

export { CITY };

const textOf = (texts, key) => {
  const v = texts && typeof texts === 'object' ? texts[key] : undefined;
  return typeof v === 'string' ? v.trim() : '';
};
const listOf = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []);

function kioskTexture(text) {
  const w = 320;
  const h = 400;
  const [c, g] = makeCanvas(w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#eef6f6');
  grad.addColorStop(1, '#cfe2e4');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, w * 0.8);
  glow.addColorStop(0, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  if (text) {
    g.fillStyle = '#23343a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 30px ${FONT}`;
    const lines = wrapLines(g, text, w * 0.82);
    const lh = 38;
    const top = h / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => g.fillText(l, w / 2, top + i * lh));
  }
  return toTexture(c);
}

// Locker fronts: 8 columns x 2 rows of doors with vents and small handles.
function lockerTexture() {
  const [c, g] = makeCanvas(512, 256);
  g.fillStyle = '#a2a6aa';
  g.fillRect(0, 0, 512, 256);
  const cw = 64;
  const rh = 128;
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 8; k++) {
      const x = k * cw;
      const y = r * rh;
      g.strokeStyle = '#6f7377';
      g.lineWidth = 3;
      g.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
      g.fillStyle = '#7d8185';
      for (let v = 0; v < 4; v++) g.fillRect(x + 14, y + 12 + v * 7, cw - 28, 3);
      g.fillRect(x + cw - 16, y + rh / 2 - 8, 5, 16);
    }
  }
  return toTexture(c);
}

// --- The middle ----------------------------------------------------------------------------------------

export function buildCentre(kit, { text: texts = {}, things = {} } = {}) {
  const C = CITY;
  const P = kit.part('centre');
  const { box, plane, flat, push, facade } = P;
  const { frame, worldOf, lambert, keepTex, mats } = kit;
  const group = P.group;

  kit.mats.lockerFront = lambert('#ffffff', { map: keepTex(lockerTexture()) });

  // Ground and pavements.
  P.paving(-C.PAVE_HALF, C.PAVE_HALF, C.HOME_Z, C.HOME_STREET.z1);
  P.paving(C.SQUARE.x0, C.SQUARE.x1, C.SQUARE.z0, C.SQUARE.z1);
  P.paving(-C.PAVE_HALF, C.PAVE_HALF, C.STREET_B.z0, C.STREET_B.z1);
  P.paving(C.PLAZA.x0, C.PLAZA.x1, C.PLAZA.z0, C.PLAZA.z1);

  // Covers over the drains, set in the paving the same way everywhere.
  for (const [x, z] of [[0, -7.5], [0, -19.5], [6.5, -36], [-7, -49.5], [0, -58.5]]) {
    flat('kerb', x - 0.42, x + 0.42, z - 0.42, z + 0.42, 0.005);
    flat('metal', x - 0.33, x + 0.33, z - 0.33, z + 0.33, 0.007);
  }

  // --- 1. Home street ---
  // The last house on each side is a narrow one: the pavement of the south road goes by it.
  const narrow = C.HOME_STREET.z1 - C.SOUTH_FRONT; // how much of a block the pavement takes
  for (const [zc, w, doorX] of [[-3, 6, 1.9], [-9, 6, 1.9], [-15, 6, 1.9], [-21 - narrow / 2, 6 + narrow, 0.87]]) {
    facade(frame(-C.PAVE_HALF, zc, Math.PI / 2), { w, doorX }); // mirrored, so both doors sit at zc - doorX
    facade(frame(C.PAVE_HALF, zc, -Math.PI / 2), { w, doorX: -doorX });
  }
  for (const s of [-1, 1]) P.paving(s * C.PAVE_HALF, s * 11.5, C.SOUTH_FRONT, C.HOME_STREET.z1);
  // The player's home closes the street behind them; door at x = 0.
  const homeM = frame(0, C.HOME_Z, Math.PI);
  facade(homeM, { w: 7, doorX: 0, door: { id: 'home', color: COLOURS.paintBlue } }); // the one door you can tell from the others
  box('wall', 8, C.HOUSE_H, 9.5, -7.5, C.HOUSE_H / 2, 4.75);
  box('wall', 8, C.HOUSE_H, 9.5, 7.5, C.HOUSE_H / 2, 4.75);
  box('roof', 23, 0.25, 9.2, 0, C.HOUSE_H + 0.125, 4.9);
  P.footprint(-11.5, -3.5, 0, 9.5);
  P.footprint(3.5, 11.5, 0, 9.5);

  // --- 3. The square ---
  const sqN = C.SQUARE.z0 - C.PAVE; // the pavement of the south road goes by the first house
  const sqW = (sqN - C.SQUARE.z1) / 3;
  for (const s of [-1, 1]) P.paving(s * C.SQUARE.x1, s * 19, C.SQUARE.z0, sqN);
  for (let i = 0; i < 3; i++) {
    const zc = sqN - sqW * (i + 0.5);
    const f = { w: sqW, h: 9, floors: 3, doorX: 0 };
    facade(frame(C.SQUARE.x0, zc, Math.PI / 2), f);
    facade(frame(C.SQUARE.x1, zc, -Math.PI / 2), f);
  }

  // Banners on the fronts round the square: the city's colours, nothing written on them.
  kit.mat('banner', '#6f87a3');
  for (let i = 0; i < 3; i++) {
    const zc = sqN - sqW * (i + 0.5);
    for (const [x0, rot] of [[C.SQUARE.x0, Math.PI / 2], [C.SQUARE.x1, -Math.PI / 2]]) {
      const m = frame(x0, zc, rot);
      if (Math.abs(worldOf(m, 0.95, 0, 0).z - C.NEWS.z) < C.NEWS.w / 2 + 0.6) continue; // not over the news screen
      box('metal', 0.04, 0.04, 0.5, 0.95, 6.05, 0.25, m);
      box('metal', 0.6, 0.03, 0.03, 0.95, 6.0, 0.48, m);
      box('banner', 0.5, 2.4, 0.02, 0.95, 4.78, 0.48, m);
      for (const sx of [-1, 1]) box('signPlate', 0.06, 2.4, 0.025, 0.95 + sx * 0.17, 4.78, 0.48, m);
    }
  }

  // Statue: a man in a long coat facing +Z, right arm raised and pointing back toward -Z. He is
  // cast from the same shapes as everybody he looks down on (headShapes.js), turned about.
  const S = C.STATUE;
  box('stone', 1.6, S.plinthH - 0.12, 1.6, S.x, (S.plinthH - 0.12) / 2, S.z);
  box('stone', 1.8, 0.12, 1.8, S.x, S.plinthH - 0.06, S.z);
  box('stone', 1.8, 0.1, 1.8, S.x, 0.05, S.z);
  box('plaque', 0.6, 0.34, 0.02, S.x, 0.62, S.z + 0.81);
  P.solid(S.x - 0.9, S.x + 0.9, S.z - 0.9, S.z + 0.9);
  const b = S.plinthH; // statue base
  const about = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const cast = (shape, w, h, d, x, y, z, turn = null) => {
    const g = shape.clone();
    g.deleteAttribute('color');
    const at = g.attributes.position;
    const uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i++) {
      uv[i * 2] = at.getX(i) + at.getZ(i) + 0.5;
      uv[i * 2 + 1] = at.getY(i) + 0.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const q = turn ? turn.clone().multiply(about) : about;
    push('bronze', g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(S.x + x, b + y, S.z + z), q, new THREE.Vector3(w, h, d))));
  };
  const tip = (rx, rz = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz));
  // Facing +Z, his right side is -X.
  for (const sx of [-1, 1]) {
    cast(SHOE, 0.28, 0.17, 0.56, sx * 0.2, 0.085, 0.1);
    cast(LEG, 0.34, 1.15, 0.36, sx * 0.19, 0.7, 0);
    cast(RBOX, 0.2, 0.62, 0.05, sx * 0.15, 2.32, 0.28, tip(-0.06, sx * -0.2)); // lapels
    cast(RBOX, 0.22, 0.05, 0.05, sx * 0.24, 1.72, 0.33); // pocket flaps
  }
  cast(SKIRT, 1.0, 0.95, 0.72, 0, 1.28, 0); // the coat to the knee
  cast(TORSO, 0.96, 1.25, 0.6, 0, 2.15, 0);
  cast(RBOX, 0.9, 0.1, 0.56, 0, 1.93, 0); // belt
  cast(RBOX, 0.13, 0.13, 0.05, 0, 1.93, 0.29);
  for (const y of [1.45, 1.65, 2.1]) cast(ROUND, 0.06, 0.06, 0.04, 0.07, y, 0.33);
  cast(TORSO, 0.6, 0.24, 0.46, 0, 2.76, -0.02); // a collar turned up
  cast(HEAD, 0.44, 0.52, 0.48, 0, 3.02, 0.02);
  cast(HAIR, 0.45, 0.53, 0.49, 0, 3.03, 0.01);
  for (const sx of [-1, 1]) cast(ROUND, 0.12, 0.035, 0.05, sx * 0.075, 3.085, 0.245); // brows
  // Left arm (+X) round a book held against his side.
  cast(LIMB, 0.27, 1.1, 0.3, 0.5, 2.15, 0.02, tip(0, 0.07));
  cast(HAND, 0.2, 0.24, 0.24, 0.55, 1.53, 0.03);
  cast(RBOX, 0.1, 0.44, 0.32, 0.67, 1.78, 0.04);
  // Right arm: from the shoulder, up and back over his shoulder toward the entrance.
  const shoulder = new THREE.Vector3(-0.44, 2.6, 0);
  const dir = new THREE.Vector3(-0.18, 0.62, -0.76).normalize();
  const armQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  const along = (shape, w, len, d, k) => cast(shape, w, len, d, shoulder.x + dir.x * k, shoulder.y + dir.y * k, shoulder.z + dir.z * k, armQ);
  along(LIMB, 0.28, 1.15, 0.3, 0.5);
  along(HAND, 0.2, 0.24, 0.24, 1.16);
  along(LIMB, 0.055, 0.24, 0.055, 1.36); // the finger
  // The plinth: a moulding round its top and foot, and slabs laid in rings round it.
  box('stone', 1.7, 0.08, 1.7, S.x, S.plinthH - 0.16, S.z);
  box('stone', 1.7, 0.16, 1.7, S.x, 0.18, S.z);
  for (const [r, key] of [[1.5, 'kerb'], [2.4, 'stone'], [2.6, 'kerb']]) {
    const y = 0.012 - r * 0.003;
    flat(key, S.x - r, S.x + r, S.z - r, S.z + r, y);
  }


  // The words on the plaque: small, but there.
  if (things.plaque) {
    P.sign(plaqueTexture(listOf(things.plaque.lines)), 0.56, 0.3, S.x, 0.62, S.z + 0.822).name = 'statuePlaque';
  }

  // Civic Kiosk, facing -X.
  const K = C.KIOSK;
  box('kiosk', 0.3, K.h, 0.9, K.x, K.h / 2, K.z);
  box('trim', 0.4, 0.08, 1.0, K.x, 0.04, K.z);
  box('camera', 0.02, 0.92, 0.72, K.x - 0.15, 1.35, K.z); // dark bezel
  box('trim', 0.42, 0.08, 1.04, K.x, K.h + 0.04, K.z); // a cap over the housing
  box('trim', 0.05, 1.02, 0.06, K.x - 0.17, 1.35, K.z - 0.42); // and a rim round the screen
  box('trim', 0.05, 1.02, 0.06, K.x - 0.17, 1.35, K.z + 0.42);
  P.solid(K.x - 0.17, K.x + 0.16, K.z - 0.46, K.z + 0.46);
  const screen = P.sign(kioskTexture(textOf(texts, 'kiosk')), 0.62, 0.8, K.x - 0.165, 1.35, K.z, -Math.PI / 2, { basic: true, color: '#f0f8f8' });
  screen.name = 'kioskScreen';
  // A flyer taped to the back of it.
  const flyerPos = new THREE.Vector3(K.x + 0.157, 1.4, K.z);
  if (things.vigilance) {
    P.sign(flyerTexture(things.vigilance), 0.44, 0.6, flyerPos.x, flyerPos.y, flyerPos.z, Math.PI / 2).name = 'vigilanceFlyer';
  }

  // The news screen on the east side.
  const N = C.NEWS;
  const newsPos = new THREE.Vector3(C.SQUARE.x1 - 0.2, N.y, N.z);
  box('camera', 0.16, N.h + 0.24, N.w + 0.24, C.SQUARE.x1 - 0.09, N.y, N.z);
  // Its housing: a grey frame, a hood against the rain, two arms into the wall.
  box('metal', 0.2, 0.08, N.w + 0.4, C.SQUARE.x1 - 0.11, N.y + N.h / 2 + 0.16, N.z);
  box('metal', 0.2, 0.08, N.w + 0.4, C.SQUARE.x1 - 0.11, N.y - N.h / 2 - 0.16, N.z);
  box('metal', 0.34, 0.05, N.w + 0.5, C.SQUARE.x1 - 0.17, N.y + N.h / 2 + 0.23, N.z);
  for (const s of [-1, 1]) box('metal', 0.2, N.h + 0.4, 0.08, C.SQUARE.x1 - 0.11, N.y, N.z + s * (N.w / 2 + 0.16));
  if (things.news) {
    P.sign(newsTexture(things.news.title || '', listOf(things.news.lines)), N.w, N.h, newsPos.x, N.y, N.z, -Math.PI / 2, { basic: true }).name = 'newsScreen';
  }

  // Benches, all the same.
  for (const bx of [-8.5, 5.5, 8.5]) P.bench(bx, -47, 0);

  // --- 4. Street B ---
  let okaforM = null;
  const bEnd = C.STREET_B.z1 + C.PAVE; // and here too, the north road's pavement
  for (const [zc, w, doorX] of [[-55, 6, -1.9], [-61, 6, -1.9], [(-64 + bEnd) / 2, -64 - bEnd, -0.87]]) {
    const m = frame(C.PAVE_HALF, zc, -Math.PI / 2);
    const empty = zc === C.OKAFOR_Z;
    if (empty) okaforM = m;
    facade(m, { w, doorX, curtains: !empty, door: empty ? { id: 'okafor' } : {} });
  }
  P.paving(C.PAVE_HALF, 11.5, bEnd, C.STREET_B.z1);
  P.paving(C.BACKYARD.x0, -C.PAVE_HALF, bEnd, C.STREET_B.z1, 0.006);
  // The long grey building: no windows, one plain double door.
  const WX = C.WELLNESS_X;
  const WB = C.WELLNESS_BACK;
  const wLen = C.STREET_B.z0 - bEnd;
  const wMid = (C.STREET_B.z0 + bEnd) / 2;
  box('grey', WX - WB, C.WELLNESS_H, wLen, (WX + WB) / 2, C.WELLNESS_H / 2, wMid);
  box('trim', 0.04, 0.3, wLen, WX + 0.02, 0.15, wMid);
  box('roof', WX - WB - 0.3, 0.2, wLen - 0.3, (WX + WB) / 2, C.WELLNESS_H + 0.1, wMid);
  box('trim', 0.06, 2.4, 2.0, WX + 0.03, 1.2, C.WELLNESS_DOOR_Z);
  box('door', 0.05, 2.3, 0.89, WX + 0.07, 1.15, C.WELLNESS_DOOR_Z - 0.455);
  box('door', 0.05, 2.3, 0.89, WX + 0.07, 1.15, C.WELLNESS_DOOR_Z + 0.455);
  flat('grass', WX, -C.PAVE_HALF, C.STREET_B.z0, bEnd, 0.008);
  box('kerb', 0.08, 0.08, wLen, -C.PAVE_HALF, 0.04, wMid);
  P.footprint(WB, WX, C.STREET_B.z0, bEnd);
  const wellText = textOf(texts, 'wellness').toUpperCase();
  const wellnessSignPos = new THREE.Vector3(WX + 0.02, 4.6, -60);
  if (wellText) {
    const t = signTexture(wellText, 2048, 192, { bg: null, fg: '#2b2d31', border: false });
    P.sign(t, 12, 1.125, wellnessSignPos.x, wellnessSignPos.y, wellnessSignPos.z, Math.PI / 2, { transparent: true, depthWrite: false }).name = 'wellnessSign';
  }

  // --- 6. The entrance ---
  const EZ = C.PLAZA.z1; // front wall face
  const EH = C.ENTRANCE_H;
  const DW = C.DOOR_W;
  const DH = C.DOOR_H;
  const T = 0.3; // wall thickness
  const sx = C.STUDENTS_X;
  const ax = C.ADULTS_X;
  // Solid pieces between and around the two doorways.
  for (const [x0, x1] of [
    [C.PLAZA.x0, sx - DW / 2],
    [sx + DW / 2, ax - DW / 2],
    [ax + DW / 2, C.PLAZA.x1],
  ]) {
    const w = x1 - x0;
    const xc = (x0 + x1) / 2;
    box('concrete', w, EH - 1, T, xc, 1 + (EH - 1) / 2, EZ - T / 2);
    // The old tiled base is thicker than the concrete sitting on it.
    worldUV(box('oldTile', w, 1, T + 0.04, xc, 0.5, EZ - T / 2 + 0.02), 0.6, 0.3, 'xy');
  }
  for (const dx of [sx, ax]) {
    box('concrete', DW, EH - DH, T, dx, DH + (EH - DH) / 2, EZ - T / 2);
    plane('interior', DW, DH, dx, DH / 2, EZ - T + 0.01);
  }
  box('concrete', 24, EH, 10, 0, EH / 2, EZ - T - 5);
  box('trim', 24.2, 0.2, 0.4, 0, EH - 0.1, EZ - 0.05); // coping
  P.footprint(-12, 12, EZ, EZ - T - 10);
  box('concrete', 8, 0.12, 1.6, 0, 2.8, EZ + 0.8); // canopy
  box('trim', 8.02, 0.2, 0.04, 0, 2.8, EZ + 1.6);
  // Where the new concrete has cracked, the old tiles go on up behind it.
  const crack = new THREE.Shape();
  [[-0.34, 0], [-0.2, 0.42], [-0.38, 0.86], [-0.1, 1.3], [-0.16, 1.72], [0.06, 2.1], [0.12, 1.66], [0.3, 1.34], [0.16, 0.9], [0.42, 0.5], [0.3, 0]].forEach(([px, py], i) =>
    i ? crack.lineTo(px, py) : crack.moveTo(px, py),
  );
  const crackAt = { x: 5.6, y: 0.98 };
  push('void', new THREE.ShapeGeometry(crack).scale(1.12, 1.03, 1).translate(crackAt.x, crackAt.y, EZ + 0.004));
  worldUV(push('oldTile', new THREE.ShapeGeometry(crack).translate(crackAt.x, crackAt.y, EZ + 0.008)), 0.6, 0.3, 'xy');
  const plaquePos = new THREE.Vector3(4.1, 1.62, EZ + 0.03);
  if (things.entrance) {
    box('plaque', 0.84, 0.54, 0.03, plaquePos.x, plaquePos.y, EZ + 0.015);
    P.sign(plaqueTexture([things.entrance.title || '', ...listOf(things.entrance.lines)]), 0.78, 0.48, plaquePos.x, plaquePos.y, EZ + 0.034).name = 'entrancePlaque';
  }

  // Sliding doors: they move sideways into the wall, students' to -X, adults' to +X.
  const doorGeo = new THREE.BoxGeometry(DW + 0.02, DH, 0.04);
  const doors = {
    students: { mesh: new THREE.Mesh(doorGeo, mats.slideDoor), x: sx, dir: -1 },
    adults: { mesh: new THREE.Mesh(doorGeo, mats.slideDoor), x: ax, dir: 1 },
  };
  for (const [name, d] of Object.entries(doors)) {
    d.mesh.position.set(d.x, DH / 2, EZ - T / 2);
    d.mesh.name = `${name}Door`;
    group.add(d.mesh);
  }

  // Entrance signs.
  const wallSign = (text, w, h, x, y, cw, ch) => P.sign(signTexture(text, cw, ch), w, h, x, y, EZ + 0.07);
  wallSign(textOf(texts, 'entrance'), 5.2, 0.7, 0, 3.75, 1024, 138).name = 'entranceSign';
  wallSign(textOf(texts, 'studentsDoor'), 1.3, 0.28, sx, 2.52, 512, 110).name = 'studentsSign';
  wallSign(textOf(texts, 'adultsDoor'), 1.3, 0.28, ax, 2.52, 512, 110).name = 'adultsSign';

  // A poster on the wall beside the students' door, at eye height. `text.poster` is a list
  // of lines (a single string is one line); no lines, no poster.
  const posterLines = (Array.isArray(texts.poster) ? texts.poster : [texts.poster])
    .filter((l) => typeof l === 'string' && l.trim() !== '')
    .map((l) => l.trim());
  const posterPos = new THREE.Vector3(sx - DW / 2 - 1.2, 1.6, EZ + 0.06);
  if (posterLines.length) {
    P.sign(sloganTexture(posterLines), 0.9, 1.25, posterPos.x, posterPos.y, posterPos.z).name = 'neverTrustPoster';
  }

  // Wristband scanner post.
  const SC = C.SCANNER;
  box('metal', 0.14, 0.95, 0.14, SC.x, 0.475, SC.z);
  box('metal', 0.24, 0.04, 0.24, SC.x, 0.02, SC.z);
  const tilt = new THREE.Matrix4().makeRotationX(0.5).setPosition(SC.x, 1.0, SC.z);
  box('reader', 0.26, 0.04, 0.2, 0, 0, 0, tilt);
  const lightMat = new THREE.MeshBasicMaterial({ color: '#3a3d40' });
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.04), lightMat);
  light.position.set(0.08, 0.03, 0.06).applyMatrix4(tilt);
  light.rotation.x = 0.5; // the plate tilts up toward the approaching player
  light.name = 'scannerLight';
  group.add(light);
  P.solid(SC.x - 0.13, SC.x + 0.13, SC.z - 0.1, SC.z + 0.1);

  // Lockers against the front wall.
  const L = C.LOCKERS;
  const lw = L.x1 - L.x0;
  const lx = (L.x0 + L.x1) / 2;
  box('locker', lw, 1.9, 0.5, lx, 0.95, EZ + 0.25 + 0.04);
  plane('lockerFront', lw - 0.04, 1.86, lx, 0.95, EZ + 0.545);
  P.solid(L.x0, L.x1, EZ, EZ + 0.55);

  // --- 7. Lampposts: arms reach toward the middle of the street ---
  const LEFT = Math.PI / 2; // an arm reaching toward -X
  for (const z of [-4, -12, -20, -56, -64]) {
    P.lamp(-C.LAMP_X, z, -LEFT);
    P.lamp(C.LAMP_X, z, LEFT);
  }
  P.lamp(-10.4, -51.1, -LEFT);
  P.lamp(10.4, -51.1, LEFT);
  // The two on the near side of the square stand at the kerb of the south road.
  for (const x of [-10.4, 10.4]) P.lamp(x, C.CROSS1.z1 - C.LAMP_KERB, Math.PI, { kerb: true });

  P.finish();

  // --- Where the player may walk ---
  const M = C.MARGIN;
  const ph = C.PAVE_HALF - M;
  P.walk(-ph, ph, C.CROSS1.z0 - 0.6, C.HOME_Z - M);
  P.walk(C.SQUARE.x0 + M, C.SQUARE.x1 - M, C.SQUARE.z1 + M, C.SQUARE.z0 + 0.6);
  P.walk(C.WELLNESS_X + M, ph, C.STREET_B.z1 - 0.6, C.STREET_B.z0 + 1.0); // the grass strip too, up to the grey wall
  P.walk(C.PLAZA.x0 + M, C.PLAZA.x1 - M, EZ + 0.6, C.PLAZA.z0 + 0.6);

  // --- Anchors ---
  const okM = okaforM || frame(C.PAVE_HALF, C.OKAFOR_Z, -Math.PI / 2);
  const anchors = {
    spawn: { x: 0, z: -0.4, yaw: 0 },
    exitSpawn: { x: sx, z: EZ + 1.4, yaw: Math.PI },
    crosswalk1: new THREE.Vector3(0, 0, (C.CROSS1.z0 + C.CROSS1.z1) / 2),
    crosswalk2: new THREE.Vector3(0, 0, (C.CROSS2.z0 + C.CROSS2.z1) / 2),
    statueHead: new THREE.Vector3(S.x, b + 2.98, S.z),
    statuePlaque: new THREE.Vector3(S.x, 0.62, S.z + 0.82),
    chantSpot: { x: S.x, z: S.z + 0.8 + 3 },
    kioskScreen: screen.position.clone(),
    kioskStand: { x: K.x - 0.9, z: K.z },
    flyer: flyerPos,
    news: newsPos,
    okaforWindow: worldOf(okM, 0, 1.5, 0.07),
    okaforDoor: worldOf(okM, -1.9, 1.15, 0.09),
    wellnessSign: wellnessSignPos.clone(),
    wellnessDoor: new THREE.Vector3(WX + 0.1, 1.15, C.WELLNESS_DOOR_Z),
    entranceDoor: new THREE.Vector3(sx, DH / 2, EZ - T / 2),
    adultDoor: new THREE.Vector3(ax, DH / 2, EZ - T / 2),
    entrancePlaque: plaquePos,
    scanner: new THREE.Vector3(SC.x, 1.0, SC.z),
    lockers: new THREE.Vector3(lx, 0.95, EZ + 0.55),
    poster: posterPos.clone(),
    homeDoor: new THREE.Vector3(0, 1.17, C.HOME_Z - 0.09),
  };

  return {
    part: P,
    anchors,
    setDoorOpen(which, t) {
      const d = doors[which];
      if (d) d.mesh.position.x = d.x + d.dir * DW * clamp(num(t, 0), 0, 1);
    },
    setScannerLight(color) {
      lightMat.color.set(colour(color, '#3a3d40'));
    },
  };
}

// --- The blocks around it ---------------------------------------------------------------------------------

export function buildBlocks(kit, { things = {} } = {}) {
  const C = CITY;
  const { frame } = kit;
  const { x0: A0, x1: A1 } = C.AVE;
  const { inner, outer } = C.AVE_FRONTS;
  const H = C.BLOCK_H;
  const M = C.MARGIN;
  const { z0: S0, z1: S1 } = C.CROSS1; // the south road
  const { z0: N0, z1: N1 } = C.CROSS2; // the north road
  const parts = [];
  const anchors = {};

  // Pale blocks behind the houses, where nobody gets to. (The ground, the rest of the streets and the
  // wall round the city are in ../town/streets.js.)
  const far = kit.part('far');
  parts.push(far);
  const block = (x0, x1, z0, z1, h = 12) => far.box('backdrop', x1 - x0, h, Math.abs(z1 - z0), (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[-41, -50], [-52, -58]]) block(Math.min(s * 48, s * 60), Math.max(s * 48, s * 60), z0, z1);
  }
  far.finish();

  // The roads, in one part each so that the one behind you is not drawn.
  const zebraGap = [-C.ZEBRA_HALF, C.ZEBRA_HALF];
  const south = kit.part('southRoad');
  const north = kit.part('northRoad');
  parts.push(south, north);
  const mouths = [[A0, A1], [-A1, -A0]];
  const overRoad = [[27.4, 29.9], [-29.9, -27.4]]; // crossings beside the avenues
  south.road('x', -44, 44, S0, S1, [zebraGap, ...mouths, ...overRoad]);
  north.road('x', -46, 55, N0, N1, [zebraGap, ...mouths, ...overRoad]);
  for (const [part, z0, z1] of [[south, S0, S1], [north, N0, N1]]) {
    part.zebra('z', z0 - 0.4, z1 + 0.4, -2.225, 2.225);
    for (const [a, b] of overRoad) part.zebra('z', z0 - 0.4, z1 + 0.4, a + 0.1, b - 0.1);
  }
  for (const s of [-1, 1]) {
    south.zebra('x', s * (A0 + 0.4), s * (A1 - 0.4), S1 - 0.2, S1 - 2.3);
    north.zebra('x', s * (A0 + 0.4), s * (A1 - 0.4), N0 + 0.2, N0 + 2.3);
  }

  for (const s of [1, -1]) {
    const side = s > 0 ? 'east' : 'west';
    const yIn = s * (Math.PI / 2); // a front facing away from the middle
    const ave = kit.part(`${side}Avenue`);
    parts.push(ave);
    const sx = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];

    // Pavements.
    south.paving(...sx(11.5, 41), C.SOUTH_FRONT, S0);
    south.paving(...sx(19, 41), S1, S1 - 2.5);
    ave.paving(...sx(inner, A0), S1 - 2.5, N0 + 2.5);
    ave.paving(...sx(A1, outer), S1 - 2.5, N0 + 2.5);
    ave.paving(...sx(outer, 41), S1 - 2.5, C.OUTER_START);
    north.paving(...sx(s > 0 ? 11.5 : 14.1, s > 0 ? 54 : 46.5), N0 + 2.5, N0);
    north.paving(...sx(12, s > 0 ? 54 : 46.5), N1, N1 - 2.5);

    // The avenue and its fronts.
    ave.road('z', S1, N0, s * A0, s * A1, [[S1, S1 - 2.6], [N0, N0 + 2.6]]);
    const innerZ = s > 0 ? [-36, -43, -50, -57, -64] : [-36, -43, -50]; // the west side is open behind the Wellness Centre
    for (const zc of innerZ) ave.facade(frame(s * inner, zc, yIn), { w: 7, h: H, d: 8.5, floors: 3, doorX: 0 });
    for (const zc of [-43, -50, -57, -64]) ave.facade(frame(s * outer, zc, -yIn), { w: 7, h: H, floors: 3, doorX: 0 });
    // Between the houses (they meet at -39.5, -46.5, -53.5 and -60.5), never in front of a door.
    for (const z of s > 0 ? [-39.5, -53.5, -60.5] : [-39.5, -46.5]) ave.lamp(s * (A0 - C.LAMP_KERB), z, -yIn, { kerb: true });
    for (const z of [-46.5, -60.5, -67]) ave.lamp(s * (A1 + C.LAMP_KERB), z, yIn, { kerb: true });
    ave.bench(s * (outer - 0.5), -53.5, -yIn);

    // Along the roads.
    // The avenues go on to the south and to the north, so the houses stop at their corners.
    for (let i = 0; i < 2; i++) {
      // (On the east the first of them is gone: the passage in ../town/cut.js.)
      if (s < 0 || i > 0) south.facade(frame(s * (11.5 + 8 * (i + 0.5)), C.SOUTH_FRONT, Math.PI), { w: 8, h: H, floors: 3, doorX: 0 });
      north.facade(frame(s * (12 + 7.75 * (i + 0.5)), C.NORTH_ROAD_N, 0), { w: 7.75, h: H, floors: 3, doorX: 0 });
    }
    if (s > 0) {
      for (let i = 0; i < 2; i++) north.facade(frame(outer + 7.75 * (i + 0.5), C.NORTH_ROAD_N, 0), { w: 7.75, h: H, floors: 3, doorX: 0 });
      north.facade(frame(15.25, C.NORTH_ROAD_S, Math.PI), { w: 7.5, h: H, floors: 3, doorX: 0 });
      north.facade(frame(50.25, C.NORTH_ROAD_S, Math.PI), { w: 7.5, h: H, floors: 3, doorX: 0 });
    }
    for (const x of [15, 25, 42.5]) south.lamp(s * x, S0 + C.LAMP_KERB, 0, { kerb: true });
    for (const x of s > 0 ? [17, 25.5, 42, 49.5] : [17, 25.5, 42]) north.lamp(s * x, N1 - C.LAMP_KERB, Math.PI, { kerb: true });

    // --- Where the player may walk ---
    const w = (a, b, z0, z1) => ave.walk(s * a, s * b, z0, z1);
    w(0, 41.5, S0 - M, S1 + M); // the south road itself
    w(0, 41.5, C.SOUTH_FRONT - M, S0 - 1); // and its pavements
    w(0, 41.5, S1 + 1, S1 - 2.5 + M);
    w(inner + M, outer - M, S1 + 1, N1 - 2.5 + M); // the avenue
    w(A1, s > 0 ? 44.08 : 41.5, S1 + 1, C.OUTER_START + M); // east: up to 0.28 from the schoolyard fence (x 44.36..44.44)
    w(0, s > 0 ? 54.5 : 47, N0 - M, N1 + M); // the north road
    w(0, s > 0 ? 54.5 : 47, N0 + 2.5 - M, N0 - 1);
    w(10, s > 0 ? 54.5 : 47, N1 + 1, N1 - 2.5 + M);
  }

  // --- Things on these walls ---
  const east = parts.find((p) => p.name === 'eastAvenue');
  const west = parts.find((p) => p.name === 'westAvenue');
  // Between two windows on the east avenue.
  anchors.observers = new THREE.Vector3(inner + 0.08, 1.65, -50 + 1.1);
  if (things.observers) east.sign(observersTexture(listOf(things.observers.lines)), 0.78, 1.1, anchors.observers.x, anchors.observers.y, anchors.observers.z, Math.PI / 2).name = 'observersPoster';
  // On the blind end wall across from the school.
  anchors.crazy = new THREE.Vector3(42.4, 1.75, C.OUTER_START + 0.03);
  if (things.crazy) east.sign(graffitiTexture(listOf(things.crazy.lines), { seed: 5 }), 3.6, 1.8, anchors.crazy.x, anchors.crazy.y, anchors.crazy.z, 0, { transparent: true, depthWrite: false }).name = 'graffitiCrazy';
  // On the blind end wall behind the Wellness Centre, right underneath a camera.
  anchors.lookup = new THREE.Vector3(-23.2, 1.75, -53.5 - 0.03);
  anchors.lookupCamera = new THREE.Vector3(-23.2, 5.3, -53.5 - 0.4);
  if (things.lookup) west.sign(graffitiTexture(listOf(things.lookup.lines), { seed: 11 }), 3.2, 1.6, anchors.lookup.x, anchors.lookup.y, anchors.lookup.z, Math.PI, { transparent: true, depthWrite: false }).name = 'graffitiLookUp';
  const bracket = kit.part('wallCamera');
  parts.push(bracket);
  bracket.box('metal', 0.08, 0.08, 0.36, anchors.lookupCamera.x, anchors.lookupCamera.y, -53.5 - 0.18);
  bracket.finish();
  kit.lampHeads.push({ x: anchors.lookupCamera.x, y: anchors.lookupCamera.y, z: anchors.lookupCamera.z, yaw: 0 });

  south.finish();
  north.finish();
  east.finish();
  west.finish();
  return { parts, anchors };
}
