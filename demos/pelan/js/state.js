// The rules of the game. Pure functions on a plain object: no page, no 3D, no clock of its own.
// Every function that changes the save returns a list of things that happened, for the screens to show.
import { MOUNTAIN, REGIONS, STOPS, ITEMS, SIZES, LOOSE_FINDS, FIRST, WHOLE } from './content.js';

const HOUR = 36e5;
export const VERSION = 1;

// ---- days ----
// A "day" is a local calendar date that starts at `startHour`, so 1 am still counts as last night.
export function dayKey(now, startHour = 4) {
  const d = new Date(now);
  if (d.getHours() < startHour) d.setDate(d.getDate() - 1);
  return fmt(d);
}
const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const noon = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key, n) => { const d = noon(key); d.setDate(d.getDate() + n); return fmt(d); };
export const diffDays = (a, b) => Math.round((noon(b) - noon(a)) / (24 * HOUR));
export const weekday = key => noon(key).getDay();

// ---- the save ----
export function newSave(now) {
  return {
    v: VERSION, created: now, name: 'Siput', startHour: 4, sound: true, calm: false, ready: false,
    quests: [], log: {}, steps: 0, total: 0, dew: 0, mountain: 1,
    stops: {}, finds: {}, own: ['shell:cobalt', 'shell:ember', 'shell:plum', 'hat:none', 'trail:silver'],
    wear: { shell: 'cobalt', hat: 'none', trail: 'silver' },
    paths: {}, focus: null, lastReview: null, reviews: [], seq: 1,
  };
}

// Accepts a save from storage or from a file. Returns null when it is not one of ours.
export function readSave(raw, now) {
  let s;
  try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  if (!s || typeof s !== 'object' || s.v !== VERSION || !Array.isArray(s.quests) || typeof s.log !== 'object' || !s.log) return null;
  const base = newSave(now), out = { ...base };
  for (const k of Object.keys(base)) if (k in s && (s[k] === null || base[k] === null || typeof s[k] === typeof base[k])) out[k] = s[k];
  for (const k of ['steps', 'total', 'dew']) out[k] = Number.isFinite(out[k]) ? Math.max(0, Math.round(out[k])) : 0;
  out.mountain = Math.max(1, Math.round(out.mountain) || 1);
  out.name = cleanText(out.name, 14) || 'Siput';
  out.quests = out.quests.filter(q => q && q.id && q.title).map(q => makeQuest(q, q.id, q.from));
  out.own = [...new Set([...base.own, ...(Array.isArray(out.own) ? out.own : [])])].filter(i => ITEMS[i]);
  out.wear = { ...base.wear, ...out.wear };
  for (const k of Object.keys(base.wear)) if (!out.own.includes(`${k}:${out.wear[k]}`)) out.wear[k] = base.wear[k];
  for (const k of ['stops', 'finds', 'paths']) if (!out[k] || typeof out[k] !== 'object') out[k] = {};
  if (!Array.isArray(out.reviews)) out.reviews = [];
  const top = Math.max(0, ...out.quests.map(q => Number(String(q.id).slice(1)) || 0));
  out.seq = Math.max(Number(out.seq) || 1, top + 1);
  return out;
}

export const cleanText = (t, max) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

function makeQuest(q, id, from) {
  const days = Array.isArray(q.days) ? [...new Set(q.days.filter(d => d >= 0 && d <= 6))].sort() : [];
  return {
    id, title: cleanText(q.title, 48), after: cleanText(q.after, 40), tiny: cleanText(q.tiny, 48),
    area: ['body', 'mind', 'craft', 'people'].includes(q.area) ? q.area : 'mind',
    size: SIZES[q.size] ? q.size : 's', days: days.length ? days : [0, 1, 2, 3, 4, 5, 6],
    from, gone: q.gone || null,
  };
}

export function addQuest(s, q, now) {
  const quest = makeQuest(q, 'q' + s.seq++, dayKey(now, s.startHour));
  if (!quest.title) return null;
  s.quests.push(quest);
  return quest;
}
export function editQuest(s, id, patch) {
  const i = s.quests.findIndex(q => q.id === id);
  if (i < 0) return null;
  const next = makeQuest({ ...s.quests[i], ...patch }, id, s.quests[i].from);
  if (!next.title) return null;
  return (s.quests[i] = next);
}
// Stopping a quest keeps its history.
export function dropQuest(s, id, now) {
  const q = s.quests.find(q => q.id === id);
  if (q) q.gone = dayKey(now, s.startHour);
}

export const planned = (q, day) => q.from <= day && (!q.gone || day < q.gone) && q.days.includes(weekday(day));
export const questsOn = (s, day) => s.quests.filter(q => planned(q, day) || (s.log[day]?.q[q.id]));
const entry = (s, day) => (s.log[day] ??= { q: {}, focus: 0, steps: 0, rolled: {} });
const hasQuest = l => !!l && Object.keys(l.q).length > 0;
export const didSomething = l => hasQuest(l) || l?.focus > 0;

// ---- where the snail is ----
export function regionAt(steps) {
  let i = 0;
  REGIONS.forEach((r, k) => { if (steps >= r.at) i = k; });
  return { ...REGIONS[i], index: i, end: REGIONS[i + 1]?.at ?? MOUNTAIN };
}
export const nextStop = s => STOPS.find(x => x.at > s.steps) || null;
export const pathHere = s => s.paths[regionAt(s.steps).id] || null;

// Rings are the lifetime level. Ring n needs 60 more steps than ring n-1 did.
export function rings(total) {
  let n = 1, need = 60, left = total;
  while (left >= need) { left -= need; n++; need += 60; }
  return { n, into: left, need };
}

// ---- sleep ----
// The snail naps when planned quests went by with nothing done. Nothing is taken away.
export function napDays(s, today) {
  if (hasQuest(s.log[today])) return 0; // only a quest wakes it, so focusing first does not use up the welcome back
  const active = Object.keys(s.log).filter(d => d < today && didSomething(s.log[d])).sort();
  const last = active.at(-1);
  if (!last) return 0;
  let missed = 0;
  for (let d = addDays(last, 1); d < today; d = addDays(d, 1)) if (s.quests.some(q => planned(q, d))) missed++;
  return missed;
}

// ---- habit strength ----
// 0 to 1. Each time done closes 4.44% of the gap, so 66 in a row reach 95%. A miss costs 1.5%, never everything.
export const GAIN = 1 - Math.pow(0.05, 1 / 66);
export const FADE = 0.015;
export function strength(s, q, today) {
  let x = 0;
  const end = q.gone && q.gone < today ? addDays(q.gone, -1) : today;
  for (let d = q.from; d <= end; d = addDays(d, 1)) {
    if (s.log[d]?.q[q.id]) x += (1 - x) * GAIN;
    else if (d < today && planned(q, d)) x *= 1 - FADE;
  }
  return x;
}

// ---- moving ----
// Returns how far the snail really went, which is less than n at the very top.
function move(s, n, now, out) {
  if (!n) return 0;
  const before = s.steps;
  s.steps = Math.min(MOUNTAIN, s.steps + n);
  const r0 = rings(s.total).n;
  s.total += n;
  entry(s, dayKey(now, s.startHour)).steps += n;
  if (rings(s.total).n > r0) out.push({ type: 'ring', n: rings(s.total).n });
  for (const stop of STOPS) {
    if (stop.at <= before || stop.at > s.steps) continue;
    const key = `${s.mountain}:${stop.id}`;
    if (s.stops[key]) continue; // undoing and redoing a quest does not pay twice
    s.stops[key] = now;
    let dew = stop.dew || 0;
    if (stop.item) {
      if (s.own.includes(stop.item)) dew += 60; else s.own.push(stop.item);
    }
    if (stop.find) s.finds[stop.find] = (s.finds[stop.find] || 0) + 1;
    s.dew += dew;
    out.push({ type: 'stop', stop, dew });
  }
  return s.steps - before;
}

export function reward(s, q, how, today) {
  const size = SIZES[q.size], path = pathHere(s);
  const part = how === 'tiny' ? (path === 'stream' ? 1 : 0.6) : 1;
  let steps = Math.round(size.steps * part), dew = Math.round(size.dew * (how === 'tiny' ? 0.6 : 1));
  if (path === 'sun') dew += 3;
  const woke = napDays(s, today) > 0;
  if (woke) steps *= 2;
  return { steps, dew, woke };
}

export function complete(s, id, how, now, rnd = Math.random) {
  const day = dayKey(now, s.startHour), q = s.quests.find(q => q.id === id), out = [];
  if (!q || s.log[day]?.q[id]) return out;
  const { steps, dew, woke } = reward(s, q, how, day);
  const l = entry(s, day), path = pathHere(s), first = hasQuest(l) ? 0 : FIRST, got = (l.q[id] = { how, steps, dew, on: s.mountain });
  s.dew += dew;
  out.push({ type: 'quest', q, how, steps: steps + first, dew, woke, first: first > 0 });

  // One roll per quest per day, kept in the log so undoing cannot roll again.
  if (!l.rolled[id]) {
    l.rolled[id] = 1;
    if (rnd() < (path === 'shade' ? 0.4 : 0.2)) {
      const find = LOOSE_FINDS[Math.min(LOOSE_FINDS.length - 1, Math.floor(rnd() * LOOSE_FINDS.length))];
      s.finds[find] = (s.finds[find] || 0) + 1;
      out.push({ type: 'find', find });
    }
  }
  got.went = move(s, steps, now, out);
  if (first) l.first = { steps: first, went: move(s, first, now, out), on: s.mountain };
  const due = s.quests.filter(q => planned(q, day));
  if (!l.full && due.every(q => l.q[q.id])) {
    const n = path === 'meadow' ? WHOLE * 2 : WHOLE;
    out.push({ type: 'full', steps: n });
    l.full = { steps: n, went: move(s, n, now, out), on: s.mountain };
  }
  return out;
}

// Steps for something outside the quest list (the first breath).
export function gift(s, n, now) { const out = []; move(s, n, now, out); return out; }

// Takes back today's tick and what it paid. Stops and finds already reached stay.
export function undo(s, id, now) {
  const l = s.log[dayKey(now, s.startHour)], got = l?.q[id];
  if (!got) return false;
  delete l.q[id];
  const back = [got, l.full]; delete l.full;
  if (!hasQuest(l)) { back.push(l.first); delete l.first; }
  for (const b of back) {
    if (!b) continue;
    if (b.on === s.mountain) s.steps = Math.max(0, s.steps - b.went); // only what it really moved, and only on this mountain
    s.total = Math.max(0, s.total - b.steps); l.steps = Math.max(0, l.steps - b.steps);
  }
  s.dew = Math.max(0, s.dew - got.dew);
  return true;
}

export function choosePath(s, region, path) { if (!s.paths[region]) s.paths[region] = path; }
// The newest gate that was reached without picking a path.
export function openGate(s) {
  const here = regionAt(s.steps).id;
  if (s.paths[here]) return null;
  return STOPS.find(x => x.kind === 'gate' && x.id === 'gate-' + here && s.stops[`${s.mountain}:${x.id}`]) || null;
}

export function nextMountain(s) {
  if (s.steps < MOUNTAIN) return false;
  s.mountain++; s.steps = 0; s.paths = {};
  return true;
}

export function buy(s, item) {
  const it = ITEMS[item];
  if (!it || it.gift || s.own.includes(item) || s.dew < it.price) return false;
  s.dew -= it.price; s.own.push(item);
  return true;
}
export function wear(s, item) {
  if (!s.own.includes(item)) return false;
  const [slot, id] = item.split(':');
  s.wear[slot] = id;
  return true;
}

// ---- focus ----
// Time is worked out from the clock, so closing the page or locking the phone does not lose it.
export function startFocus(s, minutes, questId, now) {
  s.focus = { start: now, minutes, questId: questId || null, lost: 0, pausedAt: null };
}
export function focusLeft(f, now) {
  const spent = (f.pausedAt ?? now) - f.start - f.lost;
  return Math.max(0, f.minutes * 6e4 - spent);
}
export function pauseFocus(s, now) { if (s.focus && !s.focus.pausedAt) s.focus.pausedAt = now; }
export function resumeFocus(s, now) {
  if (s.focus?.pausedAt) { s.focus.lost += now - s.focus.pausedAt; s.focus.pausedAt = null; }
}
export function driftFocus(s, ms) { if (s.focus) s.focus.lost += Math.max(0, ms); }
// Ends the session. Whole minutes always count, even when it stops early.
export function endFocus(s, now) {
  const f = s.focus, out = [];
  if (!f) return out;
  const left = focusLeft(f, now), minutes = Math.floor((f.minutes * 6e4 - left) / 6e4), done = left <= 0;
  s.focus = null;
  if (minutes < 1) { out.push({ type: 'focus', minutes: 0, steps: 0, dew: 0, done: false, questId: f.questId }); return out; }
  const path = pathHere(s);
  const steps = Math.round((minutes + (done ? 5 : 0)) * (path === 'ridge' ? 1.5 : 1)), dew = Math.ceil(minutes / 3);
  entry(s, dayKey(now, s.startHour)).focus += minutes;
  s.dew += dew;
  out.push({ type: 'focus', minutes, steps, dew, done, questId: f.questId });
  move(s, steps, now, out);
  return out;
}

// ---- the weekly look back ----
export function reviewDue(s, today) {
  if (!s.ready) return false;
  const since = s.lastReview || dayKey(s.created, s.startHour);
  return diffDays(since, today) >= 7;
}
// What happened in the last 7 full days, and one suggestion per quest.
export function reviewReport(s, today) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 7));
  return s.quests.filter(q => !q.gone).map(q => {
    const plan = days.filter(d => planned(q, d)).length, did = days.filter(d => s.log[d]?.q[q.id]).length;
    const rate = plan ? did / plan : null;
    const hint = rate === null ? 'keep' : rate < 0.5 ? 'shrink' : rate >= 0.99 && plan >= 5 && q.size !== 'l' ? 'grow' : 'keep';
    return { q, plan, did, hint };
  });
}
export function finishReview(s, note, now) {
  const day = dayKey(now, s.startHour);
  s.lastReview = day;
  s.reviews.push({ day, note: cleanText(note, 240) });
  s.dew += 25;
}

// ---- numbers for the log screen ----
export function areaSteps(s) {
  const sum = { body: 0, mind: 0, craft: 0, people: 0 };
  const byId = Object.fromEntries(s.quests.map(q => [q.id, q]));
  for (const l of Object.values(s.log)) for (const [id, g] of Object.entries(l.q)) if (byId[id]) sum[byId[id].area] += g.steps;
  return sum;
}
export function totals(s) {
  let days = 0, focus = 0, quests = 0;
  for (const l of Object.values(s.log)) { if (didSomething(l)) days++; focus += l.focus; quests += Object.keys(l.q).length; }
  return { days, focus, quests };
}
