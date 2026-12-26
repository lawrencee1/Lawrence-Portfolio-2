// Ronda: what is remembered between visits. Storage is handed in, so tests can fake it. Nothing here throws.
import { MONSTERS, NIGHTS, LONG_NIGHT, FEARS } from './content.js';

export const KEY = 'ronda.v1';
export const COST = { skill: 5, candle: 7 };
export const MAX = { skill: 5, candles: 4 };
const START_CANDLES = 3;
const FEAR_IDS = FEARS.map((f) => f.id);
const LONG = LONG_NIGHT.n;

// {v, next: the night to play (8 is the Long Night), practice, nights: {1: {moons, share, asleep, seen}}, crew: {gorden: {skills, candles}}, muted}
export function freshSave() {
  return {
    v: 1, next: 1, practice: 0, nights: {}, muted: false,
    crew: Object.fromEntries(MONSTERS.map((m) => [m.id, { skills: m.skills.slice(), candles: START_CANDLES }])),
  };
}

const whole = (v, lo, hi, or) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or);

// Takes whatever was found and keeps only what makes sense
function mend(raw) {
  const save = freshSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return save;
  for (const k of Object.keys(raw)) if (!(k in save) && k !== '__proto__') save[k] = raw[k]; // the page may keep its own notes here
  save.next = whole(raw.next, 1, LONG, 1);
  save.practice = whole(raw.practice, 0, 9999, 0);
  save.muted = raw.muted === true;
  for (let n = 1; n <= LONG; n++) {
    const b = raw.nights?.[n];
    if (!b || typeof b !== 'object') continue;
    save.nights[n] = {
      moons: whole(b.moons, 0, 3, 0), share: Number.isFinite(b.share) ? Math.max(0, Math.min(1, b.share)) : 0,
      asleep: whole(b.asleep, 0, 9999, 0), seen: whole(b.seen, 0, 9999, 0),
    };
  }
  for (const m of MONSTERS) {
    const c = raw.crew?.[m.id];
    if (!c || typeof c !== 'object') continue;
    if (Array.isArray(c.skills)) save.crew[m.id].skills = m.skills.map((v, i) => whole(c.skills[i], v, MAX.skill, v));
    save.crew[m.id].candles = whole(c.candles, START_CANDLES, MAX.candles, START_CANDLES);
  }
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
  return night.crew.map((id) => ({ id, skills: crew[id].skills.slice(), candles: crew[id].candles }));
}

// Writes the night into the save (and returns it). The best night counts, practice always adds up, the next night always opens.
export function applyNight(save, n, score) {
  save.nights ||= {};
  const best = save.nights[n], s = score || {};
  const now = { moons: s.moons || 0, share: s.share || 0, asleep: s.asleep || 0, seen: s.seen || 0 };
  const better = !best || (n >= LONG ? now.asleep > best.asleep : now.moons > best.moons || (now.moons === best.moons && now.share > best.share));
  if (better) save.nights[n] = now;
  save.practice = Math.max(0, save.practice || 0) + (s.practice || 0);
  save.next = Math.min(LONG, Math.max(save.next || 1, n + 1));
  return save;
}

// what: a fear id for +1 to that skill, or 'candle' for a 4th candle. Changes the save only when it is ok.
export function spend(save, monsterId, what) {
  const no = (why) => ({ ok: false, why, save });
  const m = MONSTERS.find((x) => x.id === monsterId), mine = save?.crew?.[monsterId];
  if (!m || !mine) return no('Nobody by that name on the watch.');
  const fear = FEAR_IDS.indexOf(what);
  if (what !== 'candle' && fear < 0) return no('That cannot be practised.');
  const cost = what === 'candle' ? COST.candle : COST.skill;
  if (what === 'candle' && mine.candles >= MAX.candles) return no(`${m.name} cannot carry more than ${MAX.candles} candles.`);
  if (fear >= 0 && mine.skills[fear] >= MAX.skill) return no(`${m.name} cannot get any better at that.`);
  if (!(save.practice >= cost)) return no(`That takes ${cost} practice. You have ${save.practice || 0}.`);
  save.practice -= cost;
  if (fear >= 0) mine.skills[fear] += 1; else mine.candles += 1;
  return { ok: true, why: '', save };
}
