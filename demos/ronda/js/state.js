// Ronda: what is remembered between visits. Storage is handed in, so tests can fake it. Nothing here throws.
import { WATCH, NIGHTS, LONG_NIGHT } from './crew.js';
import { TUNE, IDS, gain, experience, practise, friendOf, bondKey } from './rules.js';

export const KEY = 'ronda.v2';
const OLD = 'ronda.v1', LONG = LONG_NIGHT.n;
const no = (why, save) => ({ ok: false, why, save });
const whole = (v, lo, hi, or) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or);
const thing = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const known = (id) => WATCH.some((m) => m.id === id);

const newcomer = (m) => ({ stats: m.start.slice(), rank: 1, xp: 0, points: 0, power2: false, scar: 0, still: false, downs: 0, passed: false, jobs: 0 });
// next: the night to play, 8 is the Long Night. due: what the player still has to decide before it.
export function freshSave() {
  return {
    v: 2, next: 1, crew: Object.fromEntries(WATCH.map((m) => [m.id, newcomer(m)])), bonds: {}, history: {}, nights: {}, refuse: null,
    due: { bonus: false, cut: null, teach: null }, muted: false, told: {},
  };
}

// Takes whatever was found and keeps only what makes sense
function mend(raw) {
  const save = freshSave();
  raw = thing(raw);
  save.muted = raw.muted === true;
  if (raw.v !== 2 || !Array.isArray(raw.crew?.gorden?.stats)) return save; // the older game: its nights and skills mean something else now
  for (const k of Object.keys(raw)) if (!(k in save) && k !== '__proto__') save[k] = raw[k]; // the page keeps its own notes here
  save.told = thing(raw.told);
  save.next = whole(raw.next, 1, LONG, 1);
  for (const m of WATCH) {
    const c = thing(raw.crew[m.id]), rank = whole(c.rank, 1, 99, 1);
    save.crew[m.id] = {
      stats: m.start.map((v, i) => whole(c.stats?.[i], 0, TUNE.cap, v)), rank, xp: whole(c.xp, 0, TUNE.xp(rank) - 1, 0), points: whole(c.points, 0, 99, 0),
      power2: c.power2 === true, scar: whole(Number(c.scar), 0, 9, 0), still: c.still === true, downs: whole(c.downs, 0, 9, 0), passed: c.passed === true, jobs: whole(c.jobs, 0, 9999, 0),
    };
  }
  for (const [k, v] of Object.entries(thing(raw.bonds))) {
    const [a, b, more] = k.split('+');
    if (known(a) && known(b) && a !== b && more === undefined) save.bonds[bondKey(a, b)] = whole(v, 0, 9999, 0);
  }
  for (const [k, v] of Object.entries(thing(raw.history))) if (['ok', 'bad', 'missed'].includes(v)) save.history[k] = v;
  for (let n = 1; n <= LONG; n++) {
    const b = raw.nights?.[n];
    if (b && typeof b === 'object') save.nights[n] = { grade: 'ABCDE'.includes(b.grade) && b.grade ? b.grade : 'E', worked: whole(b.worked, 0, 9999, 0), wrong: whole(b.wrong, 0, 9999, 0), missed: whole(b.missed, 0, 9999, 0) };
  }
  if (known(raw.refuse?.who)) save.refuse = { who: raw.refuse.who, night: whole(raw.refuse.night, 1, LONG, LONG) };
  const two = (v) => (Array.isArray(v) && v.length && v.length <= 2 && v.every((id) => known(id) && !save.crew[id].still) ? v.slice() : null);
  save.due = { bonus: raw.due?.bonus === true, cut: two(raw.due?.cut), teach: two(raw.due?.teach) };
  return save;
}

export function loadSave(storage) {
  const read = (key) => { try { return JSON.parse(storage.getItem(key)); } catch { return null; } };
  return mend(read(KEY) || { muted: read(OLD)?.muted });
}
export function saveSave(storage, save) {
  try { storage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; }
}

// Everybody on the watch that night, the ones that went still included (`still`, for the empty hook)
export function crewFor(save, n) {
  const { crew } = mend(save), night = n > NIGHTS.length ? LONG_NIGHT : NIGHTS[Math.max(1, n) - 1];
  return night.crew.map((id) => ({ id, ...crew[id], power1: n > NIGHTS.findIndex((x) => x.crew.includes(id)) + 1 }));
}
export const bondsOf = (save) => mend(save).bonds;

// Writes a finished night into the save, once. Only the night that is next counts: an earlier one played again changes nothing,
// and the Long Night only keeps its best. So nothing can be earned twice, and what happened stays as it was.
export function finishNight(save, night) {
  const review = night.review(), out = { save, review, cut: null, teach: null, scars: [], stilled: [] }, { n } = night;
  if (!night.over || (!night.endless && n < save.next)) { review.bonus = false; return out; }
  const count = { grade: review.grade, worked: review.worked.length, wrong: review.wrong.length, missed: review.missed.length };
  if (night.endless) {
    if (!save.nights[LONG] || count.worked > save.nights[LONG].worked) save.nights[LONG] = count;
    return out;
  }
  for (const m of night.crew) {
    const c = save.crew[m.id];
    if (m.still) continue;
    Object.assign(c, { stats: m.trained.slice(), rank: m.rank, xp: m.xp, points: m.points, jobs: m.jobs });
    c.downs = m.down ? c.downs + 1 : 0; // the bell in time, and it does not count as down
    if (c.downs < TUNE.scars && !(m.down && n >= TUNE.late)) continue;
    c.stats[c.stats.indexOf(Math.max(...c.stats))] -= 1;
    c.scar += 1; c.downs = 0; out.scars.push(m.id);
    if (c.scar >= TUNE.still) { c.still = true; out.stilled.push(m.id); }
  }
  save.bonds = { ...save.bonds, ...night.bonds };
  for (const [id, how] of night.log) { delete save.history[id]; save.history[id] = how; } // the latest comes last
  save.nights[n] = count;
  save.next = Math.min(LONG, n + 1);

  const plan = NIGHTS[n - 1], watch = plan.crew.filter((id) => !save.crew[id].still), all = (id) => experience(save.crew[id]);
  const least = Math.min(...watch.map(all));
  for (const id of (NIGHTS[n] || plan).crew) if (!plan.crew.includes(id)) gain(save.crew[id], Math.max(0, least - all(id))); // a newcomer starts level with the last one here
  save.due = { bonus: review.bonus, cut: null, teach: null };
  // whoever has worked hardest has burnt the most oil. Nobody who came tonight.
  const jobs = (id) => save.crew[id].jobs, before = NIGHTS[n - 2]?.crew || [];
  if (plan.cut && watch.length > 7) save.due.cut = watch.filter((id) => before.includes(id)).sort((a, b) => jobs(b) - jobs(a) || all(b) - all(a)).slice(0, 2);
  if (plan.teach) {
    const who = watch.filter((id) => !save.crew[id].power2 && !save.crew[id].passed).sort((a, b) => all(b) - all(a)).slice(0, 2);
    save.due.teach = who.length ? who : null;
  }
  return Object.assign(out, { cut: save.due.cut?.slice() || null, teach: save.due.teach?.slice() || null });
}

const nameOf = (id) => WATCH.find((m) => m.id === id)?.name || 'Nobody by that name';

// After night 3: this one goes still, for good. Its friend refuses for a while, and keeps one point of what the gone one did best.
export function letGo(save, id) {
  if (!save?.due?.cut?.includes(id)) return no(`${nameOf(id)} is staying.`, save);
  const gone = save.crew[id], friend = friendOf(id), c = save.crew[friend];
  let inherits = null;
  gone.still = true; save.due.cut = null;
  if (c && !c.still) {
    save.refuse = { who: friend, night: save.next };
    for (const i of IDS.map((_, k) => k).sort((a, b) => gone.stats[b] - gone.stats[a])) {
      if (!inherits && practise(friend, c.stats, IDS[i]).ok) inherits = { id: friend, ability: IDS[i] };
    }
  }
  return { ok: true, why: '', save, inherits };
}

// After nights 2, 4 and 6: one learns its second power. The other will not ask again.
export function teach(save, id) {
  const two = save?.due?.teach;
  if (!two?.includes(id)) return no(`${nameOf(id)} is not asking.`, save);
  for (const x of two) if (x === id) save.crew[x].power2 = true; else save.crew[x].passed = true;
  save.due.teach = null;
  return { ok: true, why: '', save };
}

function learn(save, id, ability) {
  const c = save?.crew?.[id];
  return !c || c.still ? no('Nobody by that name on the watch.', save) : { ...practise(id, c.stats, ability), save };
}
export function spend(save, id, ability) { // a point it earned
  if (save?.crew?.[id] && !save.crew[id].still && !(save.crew[id].points >= 1)) return no(`${nameOf(id)} has nothing new to learn yet.`, save);
  const r = learn(save, id, ability);
  if (r.ok) save.crew[id].points -= 1;
  return r;
}
export function bonus(save, id, ability) { // the extra one after a good night
  if (!save?.due?.bonus) return no('There is no extra point.', save);
  const r = learn(save, id, ability);
  if (r.ok) save.due.bonus = false;
  return r;
}
