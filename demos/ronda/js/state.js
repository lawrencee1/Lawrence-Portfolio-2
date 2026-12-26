// Ronda: what is remembered between visits. Storage is handed in, so tests can fake it. Nothing here throws.
import { MONSTERS, NIGHTS, LONG_NIGHT } from './content.js';
import { TUNE, teach } from './rules.js';

export const KEY = 'ronda.v1';
const LONG = LONG_NIGHT.n;

// {v, next: the night to play (8 is the Long Night), nights: {1: {moons, share, asleep, seen}}, crew: {gorden: {skills, level, xp, points}}, muted}
export function freshSave() {
  return {
    v: 2, next: 1, nights: {}, muted: false,
    crew: Object.fromEntries(MONSTERS.map((m) => [m.id, { skills: m.skills.slice(), level: 1, xp: 0, points: 0 }])),
  };
}

const whole = (v, lo, hi, or) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or);
const member = (m, c) => {
  const level = whole(c?.level, 1, 99, 1);
  return {
    skills: m.skills.map((v, i) => whole(c?.skills?.[i], v, TUNE.cap, v)), level,
    xp: whole(c?.xp, 0, TUNE.xp(level) - 1, 0), points: whole(c?.points, 0, 99, 0),
  };
};

// Takes whatever was found and keeps only what makes sense
function mend(raw) {
  const save = freshSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return save;
  for (const k of Object.keys(raw)) if (!(k in save) && k !== '__proto__' && k !== 'practice') save[k] = raw[k]; // the page keeps its own notes here
  save.next = whole(raw.next, 1, LONG, 1);
  save.muted = raw.muted === true;
  if ('met' in raw) save.met = Array.isArray(raw.met) ? raw.met.filter((x) => typeof x === 'string').slice(0, 60) : [];
  for (let n = 1; n <= LONG; n++) {
    const b = raw.nights?.[n];
    if (!b || typeof b !== 'object') continue;
    save.nights[n] = {
      moons: whole(b.moons, 0, 3, 0), share: Number.isFinite(b.share) ? Math.max(0, Math.min(1, b.share)) : 0,
      asleep: whole(b.asleep, 0, 9999, 0), seen: whole(b.seen, 0, 9999, 0),
    };
  }
  for (const m of MONSTERS) save.crew[m.id] = member(m, raw.crew?.[m.id]);
  // the first version had one pot of practice: every 5 become a point, handed round to whoever has been on the watch
  const on = (NIGHTS[Math.min(save.next, NIGHTS.length) - 1]).crew;
  for (let i = 0; i < Math.floor(whole(raw.practice, 0, 500, 0) / 5); i++) save.crew[on[i % on.length]].points += 1;
  return save;
}

export function loadSave(storage) {
  try { return mend(JSON.parse(storage.getItem(KEY))); } catch { return freshSave(); }
}
export function saveSave(storage, save) {
  try { storage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; }
}

export function crewFor(save, n) {
  const night = n > NIGHTS.length ? LONG_NIGHT : NIGHTS[Math.max(1, n) - 1];
  const crew = mend(save).crew;
  return night.crew.map((id) => ({ id, ...crew[id] }));
}

// Writes the night and what the crew learned into the save (and returns it). The best night counts, the next one always opens.
export function applyNight(save, n, score, crew) {
  save.nights ||= {};
  const best = save.nights[n], s = score || {};
  const now = { moons: s.moons || 0, share: s.share || 0, asleep: s.asleep || 0, seen: s.seen || 0 };
  const better = !best || (n >= LONG ? now.asleep > best.asleep : now.moons > best.moons || (now.moons === best.moons && now.share > best.share));
  if (better) save.nights[n] = now;
  save.crew ||= freshSave().crew;
  for (const c of crew || []) { const m = MONSTERS.find((x) => x.id === c.id); if (m) save.crew[m.id] = member(m, c); }
  save.next = Math.min(LONG, Math.max(save.next || 1, n + 1));
  return save;
}

// One point for +1 to a skill, between nights. Changes the save only when it is ok.
export function train(save, id, fearId) {
  const mine = save?.crew?.[id];
  if (!mine) return { ok: false, why: 'Nobody by that name on the watch.', save };
  const m = { id, points: mine.points, skills: mine.skills }, r = teach(m, fearId);
  mine.points = m.points;
  return { ...r, save };
}
