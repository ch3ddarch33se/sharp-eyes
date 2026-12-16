import { JOBS, JOB_BOARD, JOB_COUNT } from '../data/jobs.js';

// Odd jobs: the board, the one the player has taken, and its steps. Pure: it hands back what
// should happen (captions, items to give or take, credits) and the caller does it.

const fill = (text, vals) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in vals ? String(vals[k]) : m));
const BY_ID = new Map(JOBS.map((j) => [j.id, j]));
export const DOORS = 14; // New Rows: two streets, doors 1 to 14 on each
export const COUNT_RANGE = [5, 13]; // how many windows the count job's street has lit

// A small seeded generator, so a day's board is the same each time it is looked at.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, n) => Math.min(n - 1, Math.floor(rng() * n));

// 'job:parcel', 'job:parcel:9' or 'job:parcel:2:9', with the door and row from ctx if given.
function parseSpot(spotId, ctx) {
  const parts = String(spotId || '').split(':');
  const base = parts.slice(0, 2).join(':');
  let door = ctx && ctx.door != null ? Number(ctx.door) : null;
  let row = ctx && ctx.row != null ? Number(ctx.row) : null;
  if (base === 'job:parcel' && parts.length === 3) door = Number(parts[2]);
  if (base === 'job:parcel' && parts.length === 4) {
    row = Number(parts[2]);
    door = Number(parts[3]);
  }
  return { base, door, row };
}

export function createJobs({ rng = Math.random } = {}) {
  const salt = Math.floor(rng() * 1e6);
  let day = 1;
  let today = null; // { day, ids }
  let doneToday = new Set();
  let job = null; // the job taken
  let stepAt = 0; // ordered jobs: the next step
  let left = null; // 'any' jobs: indexes of steps still to do
  let target = {}; // parcel: { door, row }; count: { lit }

  function boardIds(d) {
    if (today && today.day === d) return today.ids;
    const r = seeded(d * 7919 + salt);
    const pool = JOBS.map((j) => j.id);
    const n = 3 + (r() < 0.5 ? 1 : 0);
    const ids = [];
    while (ids.length < n && pool.length) ids.push(pool.splice(pick(r, pool.length), 1)[0]);
    today = { day: d, ids };
    return ids;
  }

  const stepsOf = (j) => j.steps;

  function nextStep() {
    if (!job) return null;
    if (job.order === 'any') return left.length ? stepsOf(job)[left[0]] : null;
    return stepsOf(job)[stepAt] || null;
  }

  function finish(paid, line, extra = {}) {
    const j = job;
    doneToday.add(j.id);
    job = null;
    left = null;
    stepAt = 0;
    return { done: true, id: j.id, pay: paid, line, takes: (j.takes || []).slice(), ...extra };
  }

  // Which of the job's steps this spot is for, if any (the next one, or any left for 'any').
  function stepFor(base) {
    const steps = stepsOf(job);
    if (job.order === 'any') {
      const i = left.find((k) => steps[k].spot === base);
      return i == null ? -1 : i;
    }
    return steps[stepAt] && steps[stepAt].spot === base ? stepAt : -1;
  }

  function at(spotId, minutes, ctx = {}) {
    if (!job) return null;
    const { base, door, row } = parseSpot(spotId, ctx);
    const steps = stepsOf(job);
    const i = stepFor(base);
    if (i < 0) {
      // A spot of a later step: say why not yet, if there is a line for it.
      const later = steps.find((s) => s.spot === base);
      return later && later.early ? { step: stepAt, line: later.early } : null;
    }
    const s = steps[i];
    if (s.from != null && Number(minutes) < s.from) return { step: i, line: s.early || '' };
    if (s.until != null && Number(minutes) >= s.until) return { step: i, line: s.late || '' };
    if (s.choose && ctx.lit) target.lit = Math.round(Number(ctx.lit)) || target.lit; // how many are really lit
    if (s.needs && ctx.bag && typeof ctx.bag.has === 'function' && !ctx.bag.has(s.needs)) return { step: i, line: s.needLine || '' };
    if (base === 'job:parcel') {
      if (door !== target.door) return { step: i, line: fill(s.wrongDoor, target), wrong: true };
      if (row != null && target.row != null && row !== target.row) return { step: i, line: fill(s.wrongRow, target), wrong: true };
    }
    if (s.choose) return { step: i, choose: countChoice() };
    const last = job.order === 'any' ? left.length === 1 : stepAt === steps.length - 1;
    const wait = s.wait ? { ...s.wait } : null;
    if (last) return finish(job.pay, job.done, wait ? { wait } : {});
    if (job.order === 'any') left = left.filter((k) => k !== i);
    else stepAt += 1;
    return { step: job.order === 'any' ? steps.length - left.length : stepAt, line: s.line || '', ...(wait ? { wait } : {}) };
  }

  // Three numbers for the count, the right one among them, in order.
  function countChoice() {
    const lit = target.lit;
    const set = new Set([lit]);
    const r = seeded(lit * 31 + salt);
    while (set.size < 3) {
      const d = 1 + pick(r, 3);
      const v = r() < 0.5 ? lit - d : lit + d;
      if (v >= 0) set.add(v);
    }
    const nums = [...set].sort((a, b) => a - b);
    return { title: JOB_COUNT.title, lines: JOB_COUNT.lines.slice(), options: nums.map((n) => ({ id: `count:${n}`, label: String(n) })) };
  }

  function answer(id) {
    if (!job || job.id !== 'count' || id == null) return null;
    const n = Number(String(id).split(':')[1]);
    const right = n === target.lit;
    return finish(right ? job.pay : Math.round(job.pay / 2), right ? job.done : job.wrong, { right });
  }

  function take(id) {
    const j = BY_ID.get(id);
    if (!j) return { ok: false, line: '' };
    if (job) return { ok: false, line: JOB_BOARD.busy };
    if (doneToday.has(id)) return { ok: false, line: JOB_BOARD.done };
    job = j;
    stepAt = 0;
    left = j.order === 'any' ? j.steps.map((_, i) => i) : null;
    target = {
      door: 1 + pick(rng, DOORS),
      row: 1 + pick(rng, 2),
      lit: COUNT_RANGE[0] + pick(rng, COUNT_RANGE[1] - COUNT_RANGE[0] + 1),
    };
    return { ok: true, id, line: fill(j.took, target), gives: (j.gives || []).slice(), target: { ...target } };
  }

  function drop() {
    if (!job) return null;
    const j = job;
    job = null;
    left = null;
    stepAt = 0;
    return { ok: true, id: j.id, line: JOB_BOARD.dropped, takes: (j.takes || []).slice() };
  }

  // Today's jobs, for the board: each with whether it can be taken and why not.
  function board(d = day) {
    return boardIds(d).map((id) => {
      const j = BY_ID.get(id);
      const mine = job && job.id === id;
      const off = mine ? JOB_BOARD.taken : doneToday.has(id) ? JOB_BOARD.done : job ? JOB_BOARD.busy : '';
      return { id, title: j.title, note: j.note, pay: j.pay, taken: !!mine, done: doneToday.has(id), off };
    });
  }

  // The board as io.choose wants it; with a job taken, the last line gives it up ('drop').
  function boardChoice(d = day) {
    const list = board(d);
    const options = list.map((b) => ({ id: b.id, label: b.title, note: fill(JOB_BOARD.pay, b), detail: b.note, off: b.off }));
    if (job) options.push({ id: 'drop', label: JOB_BOARD.drop, note: '' });
    return { title: JOB_BOARD.title, lines: list.length ? JOB_BOARD.lines.slice() : [JOB_BOARD.none], options };
  }

  return {
    board,
    boardChoice,
    take,
    drop,
    at,
    answer,
    // The prompt for a spot while it is part of the job taken ('' when it is not).
    label(spotId, ctx = {}) {
      if (!job) return '';
      const { base } = parseSpot(spotId, ctx);
      const i = stepFor(base);
      return i < 0 ? '' : stepsOf(job)[i].label || '';
    },
    get current() {
      if (!job) return null;
      const s = nextStep();
      return { id: job.id, title: job.title, pay: job.pay, step: job.order === 'any' ? job.steps.length - left.length : stepAt, steps: job.steps.length, spot: s ? s.spot : '', target: { ...target } };
    },
    reset() {
      job = null;
      left = null;
      stepAt = 0;
      doneToday = new Set();
      today = null;
      day = 1;
    },
    newDay(d) {
      day = Number.isFinite(Number(d)) ? Number(d) : day + 1;
      doneToday = new Set();
    },
  };
}
