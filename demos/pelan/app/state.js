// The rules. Pure functions on a plain object: no page, no 3D, no clock of its own.
// A visit grows a tuft of grass. A habit done grows a plant. Nothing is ever taken away. That is all.
import { VISITORS, MOST, WHEN } from './content.js';

export const VERSION = 2;
const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const noon = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
// A day starts at 4 in the morning, so a late night still counts as the evening before.
export function dayKey(now) { const d = new Date(now); if (d.getHours() < 4) d.setDate(d.getDate() - 1); return fmt(d); }
export const addDays = (key, n) => { const d = noon(key); d.setDate(d.getDate() + n); return fmt(d); };
export const diffDays = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
export const weekday = key => noon(key).getDay();
export const cleanText = (t, max) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export const newSave = now => ({ v: VERSION, created: now, sound: true, calm: false, habits: [], days: {}, next: 0, seen: {} });

// ---- habits ----
const makeHabit = (h, id, from) => ({ id, title: cleanText(h.title, 48), after: cleanText(h.after, 40).replace(/[.!,;\s]+$/, ''), tiny: cleanText(h.tiny, 48), from, gone: isDay(h.gone) ? h.gone : null });
export const active = s => s.habits.filter(h => !h.gone);
// The part of the day a habit belongs to. Without a hint it can come at any time.
export const when = h => WHEN.find(w => w[0].test(h.after)) || [null, 4, '09:00'];
export const byDay = list => list.map((h, i) => [h, i]).sort((a, b) => when(a[0])[1] - when(b[0])[1] || a[1] - b[1]).map(x => x[0]);
const hourOf = now => { const d = new Date(now); return d.getHours() < 4 ? d.getHours() + 24 : d.getHours(); };
export const isTime = (h, now) => hourOf(now) >= when(h)[1];
export function addHabit(s, h, now) {
  if (active(s).length >= MOST) return null;
  const top = Math.max(0, ...s.habits.map(x => Number(x.id.slice(1)))), habit = makeHabit({ ...h, gone: null }, 'h' + (top + 1), dayKey(now));
  if (!habit.title) return null;
  s.habits.push(habit); return habit;
}
export function editHabit(s, id, patch) {
  const i = s.habits.findIndex(h => h.id === id); if (i < 0) return null;
  const next = makeHabit({ ...s.habits[i], ...patch }, id, s.habits[i].from); if (!next.title) return null;
  return (s.habits[i] = next);
}
export function stopHabit(s, id, now) { const h = s.habits.find(h => h.id === id); if (h) h.gone = dayKey(now); } // what it grew stays

// ---- days ----
// days[key] = { visit: place, done: { h1: { how, at: place } }, gift: place }. `place` is a spot in the garden, given once.
const entry = (s, day) => (s.days[day] ??= { visit: null, done: {}, gift: null });
export const isDone = (s, id, day) => !!s.days[day]?.done[id];
export const doneAll = (s, day) => active(s).length > 0 && active(s).every(h => isDone(s, h.id, day));
export const count = (s, id) => Object.values(s.days).filter(d => d.done[id]).length;
export const total = s => Object.values(s.days).reduce((n, d) => n + Object.keys(d.done).length, 0);

// Opening the app. True when this is the first time today.
export function visit(s, now) {
  const d = entry(s, dayKey(now)); if (d.visit !== null) return false;
  d.visit = s.next++; return true;
}
// Has there been a gap? A quiet day or more since the last thing done.
export function wasAway(s, today) {
  const last = Object.keys(s.days).filter(k => k < today && Object.keys(s.days[k].done).length).sort().at(-1);
  return !!last && diffDays(last, today) > 1;
}
// The last thing ticked for a day, so undo takes back the right one.
export function latest(s, day) { const d = Object.entries(s.days[day]?.done || {}).filter(([id]) => s.habits.some(h => h.id === id && !h.gone)).sort((a, b) => b[1].at - a[1].at)[0]; return d ? d[0] : null; }
// Returns what grew: { at, gift, visitor }.
export function tick(s, id, how, day) {
  const h = s.habits.find(h => h.id === id && !h.gone); if (!h || isDone(s, id, day)) return null;
  const some = k => Object.keys(s.days[k]?.done || {}).length > 0, back = wasAway(s, day) && !some(day) && !Object.keys(s.days).some(k => k > day && some(k)), d = entry(s, day), before = total(s);
  d.done[id] = { how: how === 'tiny' ? 'tiny' : 'full', at: s.next++ };
  const out = { at: d.done[id].at, gift: false, visitor: VISITORS.find(v => v.at === before + 1) || null };
  if (back && d.gift === null) { d.gift = s.next++; out.gift = true; } // a little extra for coming back
  return out;
}
export function untick(s, id, day) {
  const d = s.days[day], x = d?.done[id]; if (!x) return false;
  delete d.done[id];
  if (x.at === s.next - 1) s.next--;
  if (!Object.keys(d.done).length && d.gift !== null) { if (d.gift === s.next - 1) s.next--; d.gift = null; if (x.at === s.next - 1) s.next--; }
  return true;
}

// Everything that stands in the garden, oldest first.
export function garden(s) {
  const out = [], order = Object.fromEntries(s.habits.map((h, i) => [h.id, i]));
  for (const k of Object.keys(s.days).sort()) {
    const d = s.days[k];
    if (d.visit !== null) out.push({ kind: 'grass', at: d.visit });
    for (const [id, x] of Object.entries(d.done)) out.push({ kind: 'plant', at: x.at, family: (order[id] || 0) % 3 });
    if (d.gift !== null) out.push({ kind: 'gift', at: d.gift });
  }
  return out.sort((a, b) => a.at - b.at);
}
export const visitors = s => { const n = total(s); return VISITORS.filter(v => v.at <= n); };

// Every second week from day 30 on: "did you do it without thinking?" Only the player can know.
export const askAuto = n => n >= 30 && (n - 30) % 14 === 0;

// ---- reading saves ----
const plain = x => !!x && typeof x === 'object' && !Array.isArray(x);
const isDay = k => typeof k === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(k);
const place = x => (Number.isInteger(x) && x >= 0 && x < 1e6 ? x : null);
// Accepts a save from storage or from a file and repairs what it can. Null when it is not one of ours.
export function readSave(raw, now) {
  let s; try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  if (!plain(s)) return null;
  if (s.v === 1) return fromFirst(s, now);
  if (s.v !== VERSION || !Array.isArray(s.habits) || !plain(s.days)) return null;
  const out = newSave(now), ids = new Set(), used = new Set();
  if (Number.isFinite(s.created) && s.created > 0 && s.created <= now + 864e5) out.created = s.created;
  for (const k of ['sound', 'calm']) if (typeof s[k] === 'boolean') out[k] = s[k];
  for (const h of s.habits) { if (!plain(h) || !/^h\d{1,9}$/.test(h.id) || ids.has(h.id) || !cleanText(h.title, 48)) continue; ids.add(h.id); out.habits.push(makeHabit(h, h.id, isDay(h.from) ? h.from : dayKey(out.created))); }
  let next = 0; const spot = x => { let p = place(x); if (p === null || used.has(p)) return null; used.add(p); next = Math.max(next, p + 1); return p; }, late = [];
  for (const k of Object.keys(s.days).filter(isDay).sort()) {
    const d = s.days[k]; if (!plain(d)) continue;
    const e = { visit: null, done: {}, gift: null };
    if (Number.isInteger(d.visit)) { e.visit = spot(d.visit); if (e.visit === null) late.push([e, 'visit']); }
    if (plain(d.done)) for (const [id, x] of Object.entries(d.done)) if (ids.has(id) && plain(x)) { e.done[id] = { how: x.how === 'tiny' ? 'tiny' : 'full', at: spot(x.at) }; if (e.done[id].at === null) late.push([e.done[id], 'at']); }
    if (Number.isInteger(d.gift)) { e.gift = spot(d.gift); if (e.gift === null) late.push([e, 'gift']); }
    out.days[k] = e;
  }
  for (const [o, k] of late) o[k] = next++;
  out.next = Math.max(next, place(s.next) ?? 0);
  if (plain(s.seen)) for (const k of ['install', 'auto']) if (typeof s.seen[k] === 'number' || typeof s.seen[k] === 'boolean') out.seen[k] = s.seen[k];
  return out;
}

// The first Pelan was a climb with quests. Every day done there becomes a plant here.
function fromFirst(s, now) {
  if (!Array.isArray(s.quests) || !plain(s.log)) return null;
  const out = newSave(now), map = {}; if (Number.isFinite(s.created) && s.created > 0) out.created = s.created;
  if (typeof s.sound === 'boolean') out.sound = s.sound; if (typeof s.calm === 'boolean') out.calm = s.calm;
  const days = Object.keys(s.log).filter(isDay).sort(), first = days[0] || dayKey(now);
  s.quests.filter(q => plain(q) && typeof q.id === 'string' && cleanText(q.title, 48)).forEach((q, i) => { const h = makeHabit(q, 'h' + (i + 1), isDay(q.from) ? q.from : first); map[q.id] = h.id; out.habits.push(h); });
  active(out).slice(MOST).forEach(h => { h.gone = dayKey(now); }); // three at most stay on the screen, the rest keep their history
  for (const k of days) {
    const l = s.log[k], e = { visit: out.next++, done: {}, gift: null };
    if (plain(l) && plain(l.q)) for (const [id, x] of Object.entries(l.q)) if (map[id]) e.done[map[id]] = { how: x?.how === 'tiny' ? 'tiny' : 'full', at: out.next++ };
    out.days[k] = e;
  }
  return out;
}
