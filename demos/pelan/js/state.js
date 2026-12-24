// The rules of the game. Pure functions on a plain object: no page, no 3D, no clock of its own.
// Every function that changes the save returns a list of things that happened, for the screens to show.
import { MOUNTAIN, REGIONS, STOPS, ITEMS, SIZES, LOOSE_FINDS, FIRST, WHOLE, FINDS, PATHS } from './content.js';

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
    quests: [], log: {}, steps: 0, total: 0, dew: 0, owe: 0, mountain: 1,
    stops: {}, finds: {}, own: ['shell:cobalt', 'shell:ember', 'shell:plum', 'hat:none', 'trail:silver'],
    wear: { shell: 'cobalt', hat: 'none', trail: 'silver' },
    paths: {}, focus: null, lastReview: null, reviews: [], seq: 1,
  };
}

// Accepts a save from storage or from a file, and repairs what it can. Returns null when it is not one of ours.
const plain = x => !!x && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const num = (x, max = 1e9) => (Number.isFinite(x) ? Math.min(max, Math.max(0, Math.round(x))) : 0);
const isDay = k => typeof k === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(k);
const paid = x => (plain(x) ? { steps: num(x.steps, 1e4), went: num(x.went ?? x.steps, 1e4), on: num(x.on ?? 1, 1e4) } : null);
export function readSave(raw, now) {
  let s;
  try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  if (!plain(s) || s.v !== VERSION || !Array.isArray(s.quests) || !plain(s.log)) return null;
  const out = newSave(now);
  if (Number.isFinite(s.created) && s.created > 0 && s.created <= now + 864e5) out.created = s.created;
  for (const k of ['sound', 'calm', 'ready']) if (typeof s[k] === 'boolean') out[k] = s[k];
  out.name = cleanText(typeof s.name === 'string' ? s.name : '', 14) || 'Siput';
  if (Number.isInteger(s.startHour) && s.startHour >= 0 && s.startHour <= 6) out.startHour = s.startHour;
  out.steps = num(s.steps, MOUNTAIN); out.total = num(s.total, 1e7); out.dew = num(s.dew, 1e7); out.owe = num(s.owe, 1e4); out.mountain = Math.max(1, num(s.mountain, 1e4));
  const first = dayKey(out.created, out.startHour), ids = new Set();
  for (const q of s.quests) {
    if (!plain(q) || !/^q\d{1,9}$/.test(q.id) || ids.has(q.id) || !cleanText(q.title, 48)) continue;
    ids.add(q.id); out.quests.push(makeQuest(q, q.id, isDay(q.from) ? q.from : first));
  }
  for (const [day, l] of Object.entries(s.log)) {
    if (!isDay(day) || !plain(l)) continue;
    const e = { q: {}, focus: num(l.focus, 1440), steps: num(l.steps, 1e6), rolled: {} };
    if (plain(l.q)) for (const [id, g] of Object.entries(l.q)) if (ids.has(id) && plain(g)) e.q[id] = { how: g.how === 'tiny' ? 'tiny' : 'full', dew: num(g.dew, 1e3), ...paid(g) };
    if (plain(l.rolled)) for (const [id, m] of Object.entries(l.rolled)) if (ids.has(id) || id === 'first' || id === 'full') e.rolled[id] = num(m, 1e4);
    for (const k of ['first', 'full']) if (paid(l[k])) e[k] = paid(l[k]);
    if (ids.has(l.woke)) e.woke = l.woke;
    out.log[day] = e;
  }
  if (plain(s.stops)) for (const [k, t] of Object.entries(s.stops)) if (/^\d+:[\w-]+$/.test(k) && Number.isFinite(t)) out.stops[k] = t;
  if (plain(s.finds)) for (const [k, n] of Object.entries(s.finds)) if (has(FINDS, k) && num(n)) out.finds[k] = num(n);
  if (plain(s.paths)) for (const [k, p] of Object.entries(s.paths)) if (has(PATHS, p) && REGIONS.some(r => r.id === k)) out.paths[k] = p;
  if (Array.isArray(s.own)) out.own = [...new Set([...out.own, ...s.own.filter(i => has(ITEMS, i))])];
  if (plain(s.wear)) for (const k of Object.keys(out.wear)) if (out.own.includes(`${k}:${s.wear[k]}`)) out.wear[k] = s.wear[k];
  const f = s.focus;
  if (plain(f) && Number.isFinite(f.start) && Number.isFinite(f.minutes) && f.minutes > 0 && f.minutes <= 240 && f.start <= now + 864e5) out.focus = { start: f.start, minutes: f.minutes, questId: ids.has(f.questId) ? f.questId : null, lost: num(f.lost, 1e12), pausedAt: Number.isFinite(f.pausedAt) ? f.pausedAt : null };
  if (isDay(s.lastReview)) out.lastReview = s.lastReview;
  if (Array.isArray(s.reviews)) out.reviews = s.reviews.filter(r => plain(r) && isDay(r.day)).map(r => ({ day: r.day, note: cleanText(typeof r.note === 'string' ? r.note : '', 240) }));
  out.seq = Math.max(num(s.seq, 1e8), 1, ...[...ids].map(id => Number(id.slice(1)) + 1));
  return out;
}

export const cleanText = (t, max) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

function makeQuest(q, id, from) {
  const clean = list => (Array.isArray(list) ? [...new Set(list.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : []), days = clean(q.days);
  const was = Array.isArray(q.was) ? q.was.filter(w => w && isDay(w.until) && clean(w.days).length).map(w => ({ until: w.until, days: clean(w.days) })) : []; // the days it had before
  return {
    id, title: cleanText(q.title, 48), after: cleanText(q.after, 40), tiny: cleanText(q.tiny, 48),
    area: ['body', 'mind', 'craft', 'people'].includes(q.area) ? q.area : 'mind',
    size: has(SIZES, q.size) ? q.size : 's', days: days.length ? days : [0, 1, 2, 3, 4, 5, 6],
    from, gone: isDay(q.gone) ? q.gone : null, ...(was.length && { was }),
  };
}

export function addQuest(s, q, now) {
  const quest = makeQuest(q, 'q' + s.seq++, dayKey(now, s.startHour));
  if (!quest.title) return null;
  s.quests.push(quest);
  return quest;
}
// New days count from today on. What was planned before stays as it was.
export function editQuest(s, id, patch, now) {
  const i = s.quests.findIndex(q => q.id === id);
  if (i < 0) return null;
  const next = makeQuest({ ...s.quests[i], ...patch }, id, s.quests[i].from);
  if (!next.title) return null;
  const old = s.quests[i], today = dayKey(now, s.startHour);
  if (String(old.days) !== String(next.days) && old.from < today) next.was = [...(old.was || []).filter(w => w.until !== today), { until: today, days: (old.was || []).find(w => w.until === today)?.days || old.days }];
  return (s.quests[i] = next);
}
// Stopping a quest keeps its history.
export function dropQuest(s, id, now) {
  const q = s.quests.find(q => q.id === id);
  if (q) q.gone = dayKey(now, s.startHour);
}

export const planned = (q, day) => q.from <= day && (!q.gone || day < q.gone) && ((q.was || []).find(w => day < w.until) || q).days.includes(weekday(day));
export const questsOn = (s, day) => s.quests.filter(q => planned(q, day) || (s.log[day]?.q[q.id]));
// Moving the start of the day must not push a quest made today into tomorrow.
export function setStartHour(s, hour, now) {
  s.startHour = hour; const today = dayKey(now, hour);
  for (const q of s.quests) if (q.from > today) q.from = today;
}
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
function move(s, n, now, out, stay = false) {
  if (!n) return 0;
  const before = s.steps;
  if (!stay) s.steps = Math.min(MOUNTAIN, s.steps + n);
  const r0 = rings(s.total).n;
  s.total += n;
  entry(s, dayKey(now, s.startHour)).steps += n;
  if (rings(s.total).n > r0) out.push({ type: 'ring', n: rings(s.total).n });
  for (const stop of STOPS) {
    if (stop.at <= before || stop.at > s.steps) continue;
    const key = `${s.mountain}:${stop.id}`;
    if (s.stops[key]) continue; // undoing and redoing a quest does not pay twice
    s.stops[key] = now;
    const had = !!stop.item && s.own.includes(stop.item);
    let dew = stop.dew || 0;
    if (stop.item) {
      if (s.own.includes(stop.item)) dew += 60; else s.own.push(stop.item);
    }
    if (stop.find) s.finds[stop.find] = (s.finds[stop.find] || 0) + 1;
    s.dew += dew;
    out.push({ type: 'stop', stop, dew, had });
  }
  return s.steps - before;
}

// Dew that was spent before an undo is paid back out of the next dew.
function giveDew(s, n) { const back = Math.min(s.owe, n); s.owe -= back; s.dew += n - back; }

export function reward(s, q, how, today) {
  const size = SIZES[q.size], path = pathHere(s);
  const part = how === 'tiny' ? (path === 'stream' ? 1 : 0.6) : 1;
  let steps = Math.round(size.steps * part), dew = Math.round(size.dew * (how === 'tiny' ? 0.6 : 1));
  if (path === 'sun') dew += 3;
  const woke = napDays(s, today) > 0 || s.log[today]?.woke === q.id;
  if (woke) steps *= 2;
  return { steps, dew, woke };
}

export function complete(s, id, how, now, rnd = Math.random) {
  const day = dayKey(now, s.startHour), q = s.quests.find(q => q.id === id), out = [];
  if (!q || s.log[day]?.q[id]) return out;
  const { steps, dew, woke } = reward(s, q, how, day);
  // Something already paid for on the last mountain does not move the snail again on this one.
  const l = entry(s, day), path = pathHere(s), first = hasQuest(l) ? 0 : FIRST, stay = k => !!l.rolled[k] && l.rolled[k] !== s.mountain, again = stay(id), got = (l.q[id] = { how, steps, dew, on: s.mountain });
  if (woke) l.woke = id;
  giveDew(s, dew);
  out.push({ type: 'quest', q, how, steps: steps + first, dew, woke, first: first > 0 });

  // One roll per quest per day, kept in the log so undoing cannot roll again.
  if (!l.rolled[id]) {
    l.rolled[id] = s.mountain;
    if (rnd() < (path === 'shade' ? 0.4 : 0.2)) {
      const find = LOOSE_FINDS[Math.min(LOOSE_FINDS.length - 1, Math.floor(rnd() * LOOSE_FINDS.length))];
      s.finds[find] = (s.finds[find] || 0) + 1;
      out.push({ type: 'find', find });
    }
  }
  got.went = move(s, steps, now, out, again);
  if (first) { l.first = { steps: first, went: move(s, first, now, out, stay('first')), on: s.mountain }; l.rolled.first ||= s.mountain; }
  const due = s.quests.filter(q => planned(q, day));
  if (!l.full && due.every(q => l.q[q.id])) {
    const n = path === 'meadow' ? WHOLE * 2 : WHOLE;
    out.push({ type: 'full', steps: n });
    l.full = { steps: n, went: move(s, n, now, out, stay('full')), on: s.mountain }; l.rolled.full ||= s.mountain;
  }
  return out;
}

// Steps for something outside the quest list (the first breath).
export function gift(s, n, now) { const out = []; move(s, n, now, out); return out; }

// Takes back today's tick and what it paid. Stops and finds already reached stay.
export function undo(s, id, now) {
  const day = dayKey(now, s.startHour), l = s.log[day], got = l?.q[id];
  if (!got) return false;
  delete l.q[id];
  const back = [got], due = s.quests.filter(q => planned(q, day));
  if (l.full && !(due.length && due.every(q => l.q[q.id]))) { back.push(l.full); delete l.full; }
  if (!hasQuest(l)) { back.push(l.first); delete l.first; }
  for (const b of back) {
    if (!b) continue;
    if (b.on === s.mountain) s.steps = Math.max(0, s.steps - b.went); // only what it really moved, and only on this mountain
    s.total = Math.max(0, s.total - b.steps); l.steps = Math.max(0, l.steps - b.steps);
  }
  const have = Math.min(s.dew, got.dew); s.dew -= have; s.owe += got.dew - have;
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
  if (!has(ITEMS, item) || it.gift || s.own.includes(item) || s.dew < it.price) return false;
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
  giveDew(s, dew);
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
    return { q, plan, did, hint, days: days.map(d => (s.log[d]?.q[q.id] ? 'did' : planned(q, d) ? 'open' : 'off')) };
  });
}
export function finishReview(s, note, now) {
  const day = dayKey(now, s.startHour);
  s.lastReview = day;
  s.reviews.push({ day, note: cleanText(note, 240) });
  giveDew(s, 25);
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
