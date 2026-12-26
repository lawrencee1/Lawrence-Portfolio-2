// Ronda: what a team can do, and how one night runs. Pure and repeatable from a seed. No page code in here.
import { ABILITIES, WATCH, FRIENDS, RIVALS, HOUSES, NIGHTS, LONG_NIGHT } from './crew.js';

// Every number worth arguing about
export const TUNE = {
  cap: 10,                    // an ability, of one monster or of a whole team
  sure: 0.76, saves: 3,       // from here up it simply works, until that has saved the player this often in a night
  floor: 0.15,                // a small chance is never smaller than this
  points: [0, 5, 10, 15],     // on top of the chance, by the level of a pair in step
  step: { friend: [0, 3, 6], plain: [3, 6, 9], rival: [5, 8, 11] }, // jobs that worked together, for level 1, 2 and 3
  feud: 2, letDown: 0.4,      // rivals with fewer jobs than this behind them, and how often one lets the other down
  root: 40, roots: 3,         // Akar: seconds on the bench for one more might and nerve, and how many
  grow: 90,                   // Akar, taught: seconds on the bench until a hurt has mended
  hold: 25,                   // Laci: seconds for one more try
  rest: 10,                   // seconds on the bench after a job
  road: (speed) => 10 / (6 + speed), // times the travel of the house: 1 at speed 4
  xp: (rank) => 6 + 4 * rank, share: 4, // experience to the next rank; a job is worth its needs added up, over this
  bandage: 3, bell: 5,        // from this night on
  scars: 2, late: 6, still: 3, // nights running down for a scar, from which night once is enough, and scars until it goes still
  grades: [0.85, 0.7, 0.55, 0.4], longGrades: [24, 18, 12, 7], // A, B, C, D: share that worked; in the Long Night, how many
  // How hard it is: every need in calls.js times the number of the night, times the number for its places
  ask: [0.8, 0.81, 0.98, 1, 1.03, 1.08, 1.18, 1.05], room: [0.9, 1.08, 1.12, 1.1],
  // how calls come in, by night
  first: [2, 2, 1.5, 1.5, 1.5, 1.5, 1.5], wave: [[1, 2], [2, 2], [2, 3], [2, 3], [2, 3], [2, 3], [2, 3]],
  alike: [0, 0.4, 0.75, 0.75, 0.8, 0.8, 0.85], // how often the next one in a wave wants the same monsters
  tail: 40, gap: [3, 11],  // seconds the last wave gets before the night is due to end; between two in a wave
  quiet: 7,                   // seconds with nothing going on before the next wave comes early
  again: 45,                  // a kid can call a second time in one night after this long
};

export const IDS = ABILITIES.map((a) => a.id);
const ONE = Object.fromEntries(WATCH.map((m) => [m.id, m]));
const HOUSE = Object.fromEntries(HOUSES.map((h) => [h.id, h]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const no = (why, more) => ({ ok: false, why, ...more });
const yes = () => ({ ok: true, why: '' });
const names = (ids) => ids.map((id) => ONE[id].name).join(' and ');

// The page can hand in the calls once, or with every night. This file never imports them.
let BOOK = [];
export function useCalls(calls) { BOOK = Array.isArray(calls) ? calls : []; }

// ---- seeded chance -------------------------------------------------------------------------
function hash(...parts) {
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const luck = (...parts) => rng(hash(...parts))();

// ---- experience and practice ---------------------------------------------------------------
export function gain(m, amount) { // adds to rank, xp and points; says whether a rank was reached
  let up = false;
  m.xp += amount;
  while (m.xp >= TUNE.xp(m.rank)) { m.xp -= TUNE.xp(m.rank); m.rank += 1; m.points += 1; up = true; }
  return up;
}
export function experience({ rank, xp }) { let all = xp; for (let r = 1; r < rank; r++) all += TUNE.xp(r); return all; }
// Payung has two shapes. `stats` is always the shut one; what it learns counts in both.
const turn = (stats, way) => stats.map((v, i) => clamp(v + way * (ONE.payung.open[i] - ONE.payung.start[i]), 0, TUNE.cap));
export function practise(id, stats, ability) { // one more in `stats`, if there is room for it
  const i = IDS.indexOf(ability);
  if (i < 0) return no('That cannot be practised.');
  if (Math.max(stats[i], id === 'payung' ? turn(stats, 1)[i] : 0) >= TUNE.cap) return no(`${ONE[id].name} cannot get any better at that.`);
  stats[i] += 1;
  return yes();
}

// ---- bonds ---------------------------------------------------------------------------------
export const bondKey = (a, b) => [a, b].sort().join('+');
const inList = (list, a, b) => list.some((p) => p.includes(a) && p.includes(b));
export const friendOf = (id) => FRIENDS.find((p) => p.includes(id))?.find((x) => x !== id) || null;
// {kind, jobs that worked together, level 0 to 3}. From level 1 they are in step.
export function bondOf(a, b, bonds) {
  const kind = inList(FRIENDS, a, b) ? 'friend' : inList(RIVALS, a, b) ? 'rival' : 'plain';
  const jobs = bonds?.[bondKey(a, b)] || 0;
  return { kind, jobs, level: TUNE.step[kind].filter((need) => jobs >= need).length };
}
const pairsIn = (ids) => ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b]));

// ---- what a team can do --------------------------------------------------------------------
// members as in night.crew: `stats` is what they can do now. slots: places on the job. open: the shape asked of a taught Payung.
// Give `bonds` too, or friends count as new friends and rivals as new rivals.
export function teamShape(members, { slots, empty, choice = false, bonds = {}, open } = {}) {
  const team = (members || []).filter(Boolean), ids = team.map((m) => m.id), notes = [];
  const left = empty ?? Math.max(0, (slots || team.length) - team.length), first = (m) => m.power1 !== false;
  const say = (m, k, text) => notes.push(`${ONE[m.id].powers[k].name}: ${text}`);
  const parts = team.map((m) => {
    const hurt = team.filter((x) => x !== m && x.hurt).map((x) => x.id);
    let s = m.stats.slice();
    const add = (by) => { s = s.map((v) => v + by); };
    if (m.id === 'payung') {
      const want = first(m) && (m.power2 && typeof open === 'boolean' ? open : team.length > 1);
      if (want !== !!m.open) s = turn(s, want ? 1 : -1);
      if (first(m)) say(m, 0, want ? 'open, big and brave.' : 'shut, quick and clever.');
    }
    if (m.id === 'remah' && first(m) && left > 0) { add(1); say(m, 0, 'a place is empty, +1 in everything.'); }
    if (m.id === 'akar' && m.roots) say(m, 0, `+${m.roots} might and nerve from the bench.`);
    if (m.id === 'gorden' && m.power2 && hurt.length) { s[0] += 2; say(m, 1, '+2 might beside somebody hurt.'); }
    if (m.id === 'potret' && m.power2 && choice) { add(2); say(m, 1, '+2 in everything.'); }
    if (m.id === 'kipas' && m.skips) say(m, 0, 'it has not rested. If this goes wrong, Kipas is down.');
    if (m.id === 'gorden' && first(m) && team.length > 1) say(m, 0, 'if it goes wrong, only Gorden is hurt.');
    if (m.id === 'bantal' && first(m) && hurt.length) say(m, 0, `${names(hurt)} mended if it works.`);
    if (m.id === 'laci' && first(m) && !m.held) say(m, 0, 'if it goes wrong, there is one more try.');
    return { id: m.id, stats: s };
  });
  const shape = IDS.map((_, i) => clamp(sum(parts.map((p) => p.stats[i])), 0, TUNE.cap));
  const all = pairsIn(ids).map((p) => ({ ids: p, ...bondOf(...p, bonds) }));
  const best = all.filter((p) => p.level).sort((a, b) => b.level - a.level)[0];
  return {
    shape, parts, notes,
    pair: best ? { ids: best.ids, level: best.level, points: TUNE.points[best.level] } : null,
    rivals: all.filter((p) => p.kind === 'rival' && p.jobs < TUNE.feud).map((p) => p.ids), // these can still let each other down
  };
}

// ---- the chart -----------------------------------------------------------------------------
// Corners at 72 degrees, the first straight up, then clockwise. y grows downwards, as on a screen.
export function corner(i, value = TUNE.cap) {
  const a = (i * 2 * Math.PI) / 5;
  return { x: (Math.sin(a) * value) / TUNE.cap, y: (-Math.cos(a) * value) / TUNE.cap };
}
const SLICE = Math.sin((2 * Math.PI) / 5) / 2 / (TUNE.cap * TUNE.cap);
// One fifth of the chart at a time. Inside a fifth each shape is one straight edge, and the two edges cross at most once.
export function overlap(shape, need) {
  let team = 0, want = 0, both = 0;
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5, [a, b, c, d] = [shape[i], shape[j], need[i], need[j]];
    team += a * b; want += c * d;
    if (!(a * b) || !(c * d)) continue;
    if ((a - c) * (b - d) >= 0) both += Math.min(a, c) * Math.min(b, d);
    else {
      const det = 1 / (a * d) - 1 / (b * c), u = (1 / d - 1 / b) / det, v = (1 / a - 1 / c) / det;
      both += Math.min(a, c) * v + Math.min(b, d) * u;
    }
  }
  const flat = sum(need) ? sum(need.map((v, i) => Math.min(v, shape[i]))) / sum(need) : 1; // for a need with no area at all
  return { team: team * SLICE, need: want * SLICE, both: both * SLICE, share: want ? clamp(both / want, 0, 1) : flat };
}
export function inside(shape, { x, y }) {
  const a = (Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI), i = Math.floor(a / ((2 * Math.PI) / 5)) % 5, p = corner(i), q = corner((i + 1) % 5);
  const det = p.x * q.y - p.y * q.x, u = ((x * q.y - y * q.x) / det) * TUNE.cap, v = ((p.x * y - p.y * x) / det) * TUNE.cap;
  const r = shape[i], s = shape[(i + 1) % 5];
  return r > 0 && s > 0 && u / r + v / s <= 1;
}
// Where the firefly stops: somewhere in the need, over the team when it worked and beside it when it did not
function firefly(need, shape, worked, draw) {
  const area = need.map((v, i) => v * need[(i + 1) % 5]);
  let p = { x: 0, y: 0 };
  if (!sum(area)) return p;
  for (let k = 0; k < 600; k++) {
    let r = draw() * sum(area), i = 0;
    while (i < 4 && (r -= area[i]) > 0) i++;
    let u = draw(), v = draw();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const a = corner(i, need[i]), b = corner((i + 1) % 5, need[(i + 1) % 5]);
    p = { x: a.x * u + b.x * v, y: a.y * u + b.y * v };
    if (inside(shape, p) === worked) return p;
  }
  if (worked) { // hardly any overlap: closer to the middle until it is in
    for (let k = 0; k < 40 && !inside(shape, p); k++) p = { x: p.x * 0.8, y: p.y * 0.8 };
    return p;
  }
  const i = need.reduce((m, v, k) => (v - shape[k] > need[m] - shape[m] ? k : m), 0); // hardly any gap: the corner that sticks out most
  return corner(i, need[i] * 0.98);
}

// What the i-th need of a call comes to on night n. Where it rounds differs a little from call to call, always the same way,
// so a small turn of the dial is a small change to the night.
export const asked = (v, n, call, i, ask) => clamp(Math.floor(v * (ask ?? TUNE.ask[Math.min(n, TUNE.ask.length) - 1] * TUNE.room[call.slots - 1]) + 0.2 + 0.6 * luck(call.id, i)), 1, TUNE.cap);

// ---- which calls, and when -----------------------------------------------------------------
const likeness = (a, b) => sum(a.need.map((v, i) => v * b.need[i])) / Math.sqrt(sum(a.need.map((v) => v * v)) * sum(b.need.map((v) => v * v)) || 1);
function follow(calls) { // calls that only come because of another one. Nobody came: as bad as going wrong, unless there is a call for just that.
  const lost = new Set(calls.flatMap((c) => [...(c.when && [c.when.was].flat().includes('missed') ? [c.when.call] : []), ...(c.after?.missed ? [c.id] : [])]));
  const how = (id, was) => (was[id] === 'missed' && !lost.has(id) ? 'bad' : was[id]);
  const late = new Set(calls.flatMap((c) => [...(c.when ? [c.id] : []), ...Object.values(c.after || {})]));
  return {
    is: (c) => late.has(c.id),
    due: (c, was) => (c.when ? [c.when.was].flat().includes(how(c.when.call, was)) : calls.some((p) => was[p.id] && p.after?.[how(p.id, was)] === c.id)),
  };
}

function plan({ n, calls, history, here, draw }) {
  const night = NIGHTS[n - 1], late = follow(calls), i = n - 1;
  const fits = (c) => (c.min || 1) <= n && (c.max || 99) >= n && (!c.about || here.has(c.about));
  const picked = calls.filter((c) => late.is(c) && fits(c) && !history[c.id] && late.due(c, history)).slice(0, night.calls);
  const doors = {}, kids = {};
  const note = (c) => { doors[c.house] = (doors[c.house] || 0) + 1; kids[c.caller?.name] = 1; };
  picked.forEach(note);
  // new ones first, then kids it went wrong for, then whoever is left. One kid does not call twice in a night if we can help it.
  for (const pool of [(c) => !history[c.id], (c) => history[c.id] && history[c.id] !== 'ok', (c) => history[c.id] === 'ok']) {
    const left = calls.filter((c) => pool(c) && !late.is(c) && fits(c) && !picked.includes(c));
    while (picked.length < night.calls && left.length) {
      // newest first, and before that whoever a longer story starts with, or whose last chance this is
      const w = left.map((c) => ((c.min || 1) === n ? 3 : 1) * (c.after ? 4 : c.about ? 2 : 1) * (c.max === n ? 8 : c.max === n + 1 ? 2 : 1) * 0.2 ** (doors[c.house] || 0) * (kids[c.caller?.name] ? 0.05 : 1));
      let r = draw() * sum(w), k = 0;
      while (k < left.length - 1 && (r -= w[k]) > 0) k++;
      const [c] = left.splice(k, 1);
      picked.push(c); note(c);
    }
  }
  for (let k = picked.length - 1; k > 0; k--) { const j = Math.floor(draw() * (k + 1)); [picked[k], picked[j]] = [picked[j], picked[k]]; }
  // the first one is the plainest there is
  const size = (c) => sum(c.need) + (c.choice || c.limit ? 40 : 0) + (late.is(c) ? 20 : 0) + c.slots * 4;
  if (picked.length) picked.unshift(...picked.splice(picked.reduce((m, c, k) => (size(c) < size(picked[m]) ? k : m), 0), 1));
  // then waves. Two in a wave often want the same monsters.
  const waves = [], [a, b] = TUNE.wave[i];
  for (let left = picked.length; left > 0;) {
    const count = waves.length ? a + Math.floor(draw() * (b - a + 1)) : n < 2 ? 1 : 2;
    waves.push(left - count === 1 ? count + 1 : Math.min(left, count)); left -= waves.at(-1); // nobody comes alone at the end
  }
  const span = (night.length - TUNE.tail) / Math.max(1, waves.length - 1), out = [];
  let k = 0;
  waves.forEach((count, w) => {
    let at = TUNE.first[i] + span * w * (1 - 0.06 * draw());
    for (let j = 0; j < count; j++, k++) {
      if (j && draw() < TUNE.alike[i]) {
        const last = picked[k - 1], twin = picked.reduce((m, c, x) => (x >= k && c.house !== last.house && (m < 0 || likeness(c, last) > likeness(picked[m], last)) ? x : m), -1);
        if (twin > k) [picked[k], picked[twin]] = [picked[twin], picked[k]];
      }
      if (j) at += TUNE.gap[0] + draw() * (TUNE.gap[1] - TUNE.gap[0]);
      out.push({ at, call: picked[k] });
    }
  });
  return out.sort((x, y) => x.at - y.at);
}

// ---- one night -----------------------------------------------------------------------------
// crew: from crewFor(save, n). refuse: save.refuse. fair: the true odds, with no quiet help either way. ask: a number in place of TUNE.ask and TUNE.room.
export function createNight({ n = 1, crew, bonds = {}, calls = BOOK, history = {}, seed = 1, fair = false, refuse = null, ask } = {}) {
  n = Math.max(1, Math.round(n) || 1);
  const asks = (v, call, i) => asked(v, n, call, i, ask);
  const endless = n > NIGHTS.length, table = endless ? LONG_NIGHT : NIGHTS[n - 1];
  const night = {
    n, title: table.title, endless, t: 0, length: table.length || Infinity, over: false, lives: endless ? table.lives : null,
    calls: [], crew: [], bonds: { ...bonds }, items: { bandage: 0, bell: 0 }, saved: 0, log: [], // log: [call id, how it ended], in the order it happened
  };
  const draw = rng(hash(seed, n, 'night')), jobs = {}, was = { ...history }, used = new Set();
  const own = {}; // what the page has no use for: seconds left to rest, seconds on the bench, what tonight brought

  night.crew = (crew || table.crew.map((id) => ({ id }))).filter((m) => ONE[m?.id]).map((m) => {
    own[m.id] = { rest: 0, of: 1, bench: 0, padded: false, worked: 0, xp: 0, down: 0 };
    const joined = NIGHTS.findIndex((x) => x.crew.includes(m.id)) + 1, grief = !!refuse && refuse.who === m.id && !m.still && n >= refuse.night;
    return {
      id: m.id, name: ONE[m.id].name, trained: (m.stats || ONE[m.id].start).slice(), stats: [], base: [], // `trained` is what goes into the save
      rank: m.rank || 1, xp: m.xp || 0, xpNext: 0, points: m.points || 0, jobs: m.jobs || 0, power1: m.power1 ?? n > joined, power2: !!m.power2, scar: m.scar || 0,
      state: 'bench', rest01: 1, hurt: false, down: false, still: !!m.still, open: false, roots: 0, held: false, skips: false, place: null, free: true,
      grief, refuses: grief && n === refuse.night,
    };
  });
  const mate = (id) => night.crew.find((m) => m.id === id), callOf = (id) => night.calls.find((c) => c.id === id);
  const here = new Set(night.crew.filter((m) => !m.still).map((m) => m.id));
  night.items.bandage = (n >= TUNE.bandage ? 1 : 0) + (here.has('laci') && mate('laci').power2 ? 1 : 0);
  night.items.bell = n >= TUNE.bell ? 1 : 0;

  // -- who calls, and when --
  const late = follow(calls), busyAt = (houseId) => night.calls.some((c) => c.houseId === houseId && c.status !== 'done' && c.status !== 'missed');
  const schedule = endless ? [] : plan({ n, calls, history, here, draw });
  schedule.forEach((s) => used.add(s.call.id));
  let nextAt = 1.5, idle = 0;
  // an empty town: whoever is next calls now, and the rest of the night moves up with them
  function hurry(s) {
    idle = night.crew.some((m) => m.place) || night.calls.some((c) => c.status !== 'done' && c.status !== 'missed') ? 0 : idle + s;
    if (idle < TUNE.quiet) return;
    if (endless) nextAt = Math.min(nextAt, night.t);
    const early = schedule.length ? Math.max(0, schedule[0].at - night.t) : 0;
    schedule.forEach((x) => { x.at -= early; }); night.length -= early;
  }
  function add(call, wait, id = call.id) {
    night.calls.push({
      id, houseId: call.house, call, need: call.need.map((v, i) => asks(v, call, i)), slots: call.slots, status: 'waiting', left01: 1, leftSeconds: wait, wait, work01: 0, team: [], open: undefined, tries: 0, peek: null, outcome: null, chosen: null,
    });
    return { type: 'call', callId: id, houseId: call.house, ids: [] };
  }
  function arrivals(events) {
    while (schedule.length && night.t >= schedule[0].at) {
      const k = schedule.findIndex((s) => !busyAt(s.call.house)); // never two at one house: somebody else calls first
      if (k < 0) { schedule.forEach((s) => { s.at = Math.max(s.at, night.t + 3); }); return; }
      if (k) [schedule[0].call, schedule[k].call] = [schedule[k].call, schedule[0].call];
      const { call } = schedule.shift();
      events.push(add(call, call.wait));
    }
    while (endless && night.t >= nextAt) {
      const fits = (c) => !busyAt(c.house) && (!c.about || here.has(c.about)) && (!late.is(c) || late.due(c, was));
      if (!calls.some((c) => fits(c) && !used.has(c.id))) used.clear(); // everybody has called: they may call again
      const pool = calls.filter((c) => fits(c) && !used.has(c.id)), w = pool.map((c) => (night.t < 20 ? 6 / c.slots ** 2 : 1));
      if (pool.length) {
        let r = draw() * sum(w), k = 0;
        while (k < pool.length - 1 && (r -= w[k]) > 0) k++;
        const c = pool[k], times = night.calls.filter((x) => x.call === c).length;
        used.add(c.id);
        events.push(add(c, c.wait * Math.max(0.7, 1 - night.t / 1500), times ? `${c.id}~${times + 1}` : c.id));
      }
      nextAt += Math.max(8, 19 - night.t / 30) * (0.7 + draw() * 0.6);
    }
  }
  // what happened can bring the next call tonight already, in the place of an ordinary one later on
  function settle(call, how) {
    was[call.call.id] = how; night.log.push([call.call.id, how]);
    if (endless) { if (how !== 'ok') night.lives = Math.max(0, night.lives - 1); return; }
    for (const c of calls) {
      if (!late.is(c) || used.has(c.id) || history[c.id] || (c.min || 1) > n || (c.max || 99) < n || (c.about && !here.has(c.about)) || !late.due(c, was)) continue;
      const spot = schedule.findLast((s) => s.at > night.t + TUNE.again && !late.is(s.call));
      if (spot) { used.delete(spot.call.id); used.add(c.id); spot.call = c; }
    }
  }

  // -- who can do what, and who can go --
  function refresh() {
    for (const m of night.crew) {
      const o = own[m.id], p = m.place, plus = m.id === 'akar' ? m.roots : 0;
      m.base = m.open ? turn(m.trained, 1) : m.trained.slice();
      m.stats = m.base.map((v, i) => clamp(v + (i < 2 ? plus : 0) - (m.hurt ? 1 : 0), 0, TUNE.cap));
      m.xpNext = TUNE.xp(m.rank); m.rest01 = o.rest ? clamp(1 - o.rest / o.of, 0, 1) : 1;
      m.state = m.still ? 'still' : m.down ? 'down' : p ? { out: 'out', there: 'working', back: 'back' }[p.phase] : o.rest ? 'resting' : 'bench';
      m.skips = m.id === 'kipas' && m.power1 && m.state === 'resting';
      m.free = m.state === 'bench' || m.skips;
    }
    const p = mate('potret'), sees = p?.power1 && p.state === 'bench';
    for (const c of night.calls) c.peek = sees && c.status === 'waiting' ? glimpse(c) : null;
  }
  function glimpse({ call, need }) { // one of its three highest needs, always the same one
    const top = need.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 3), [amount, i] = top[Math.floor(luck(seed, call.id, 'peek') * 3)];
    return { ability: IDS[i], amount };
  }

  night.canSend = (callId, team) => {
    const call = callOf(callId);
    if (night.over) return no('The night is over.');
    if (!call) return no('Nobody is calling from there.');
    if (call.status === 'missed') return no(`${call.call.caller?.name || 'That one'} has stopped calling.`);
    if (call.status === 'done') return no('That one is finished.');
    if (call.status !== 'waiting') return no('Somebody is already on it.');
    if (!Array.isArray(team) || !team.length) return no('Pick who goes.');
    if (new Set(team).size !== team.length) return no('Nobody can go twice.');
    if (team.length > call.slots) return no(`There is only room for ${['one', 'two', 'three', 'four'][call.slots - 1] || call.slots}.`);
    for (const id of team) {
      const m = mate(id);
      if (!m) return no(ONE[id] ? `${ONE[id].name} is not on the watch tonight.` : 'Nobody by that name on the watch.');
      if (m.still) return no(`${m.name} is only ${ONE[id].still || `a ${ONE[id].gloss}`} now.`);
      if (m.down) return no(`${m.name} is down for the night.`);
      if (m.place) return no(`${m.name} is still out.`);
      if (!m.free) return no(`${m.name} is resting.`);
    }
    for (const id of team) {
      const m = mate(id);
      if (m.refuses) return no(`${m.name} will not go. Send somebody else first.`, { refuse: id });
      const foe = m.grief && team.find((x) => { const b = bondOf(id, x, night.bonds); return b.kind === 'rival' && !b.level; });
      if (foe) return no(`${m.name} will not go with ${ONE[foe].name} any more.`, { refuse: id });
    }
    return yes();
  };
  night.preview = (callId, team, { open } = {}) => {
    const call = callOf(callId);
    return teamShape((team || []).map(mate), { slots: call?.slots, bonds: night.bonds, open: open ?? call?.open });
  };

  night.send = (callId, team, { open } = {}) => {
    const can = night.canSend(callId, team), call = callOf(callId);
    if (!can.ok) return can.refuse ? [{ type: 'refuse', callId, houseId: call.houseId, ids: team.slice(), by: can.refuse }] : [];
    const who = team.map(mate), members = who.map((m) => ({ ...m })), about = { slots: call.slots, bonds: night.bonds, open }; // as they were when they left
    const look = teamShape(members, about), slowest = Math.min(...look.parts.map((p) => p.stats[2]));
    jobs[callId] = { members, about, look, timer: 0, road: HOUSE[call.houseId].travel * TUNE.road(slowest), tripped: null };
    Object.assign(call, { team: team.slice(), status: 'coming', work01: 0, open });
    call.tries += 1;
    for (const m of who) {
      m.place = { callId, houseId: call.houseId, phase: 'out', t01: 0 };
      if (m.id === 'payung') m.open = m.power1 && (m.power2 && typeof open === 'boolean' ? open : team.length > 1);
      own[m.id].rest = 0;
    }
    night.crew.forEach((m) => { if (!team.includes(m.id)) m.refuses = false; }); // somebody else has gone first
    refresh();
    return [{ type: 'left', callId, houseId: call.houseId, ids: team.slice() }];
  };

  // -- getting hurt: who it falls on, and what that means for them --
  const falls = (team, id) => (team.includes('gorden') && mate('gorden').power1 ? 'gorden' : id);
  function toll(team, id) { // what it costs to let this one do it: `pays` is hurt, or down if it was hurt already
    const pays = falls(team, id), m = mate(pays);
    return { pays, cost: pays === 'bantal' && m.power2 && !own.bantal.padded ? null : m.hurt ? 'down' : 'hurt' };
  }
  function harm(id, out, tired = false) {
    const m = mate(id), o = own[id];
    if (id === 'bantal' && m.power2 && !o.padded) { o.padded = true; return; }
    if (!m.hurt && !tired) { m.hurt = true; out.hurt.push(id); return; }
    Object.assign(m, { hurt: true, down: true, place: null, open: false }); o.down += 1; out.down.push(id);
  }

  // -- something comes up halfway: no luck in it. Whoever can simply do it can, and pays for it --
  night.choices = (callId) => {
    const call = callOf(callId);
    if (call?.status !== 'choice') return [];
    return call.call.choice.options.map((o, index) => ({ label: o.label, index, who: o.who || null, ...(o.who && call.team.includes(o.who) ? toll(call.team, o.who) : {}) }))
      .filter((o) => !o.who || call.team.includes(o.who));
  };
  night.choose = (callId, index) => {
    const call = callOf(callId);
    if (!night.choices(callId).some((o) => o.index === index)) return no('Nothing to decide there.');
    call.chosen = index; call.status = 'working';
    return yes();
  };

  // -- opening a finished job --
  function verdict(call, { members, about, look, tripped }) {
    const { call: data } = call, v = { need: call.need.slice(), shape: look.shape.slice(), byChoice: null, limit: null, letDown: null };
    const share = () => overlap(v.shape, v.need).share;
    if (tripped) return { ...v, share: share(), chance: 0, worked: false, limit: tripped };
    if (call.chosen !== null) {
      const o = data.choice.options[call.chosen], i = IDS.indexOf(o.ability), had = i < 0 ? null : teamShape(members, { ...about, choice: true }).shape[i], needs = o.who ? null : asks(o.need, data, i), worked = !!o.who || had >= needs;
      return { ...v, share: share(), chance: worked ? 1 : 0, worked, byChoice: { label: o.label, index: call.chosen, ability: o.ability || null, need: needs, had, who: o.who || null } };
    }
    const feud = look.rivals.find(([a, b]) => luck(seed, n, call.id, call.tries, bondKey(a, b)) < TUNE.letDown);
    let { pair } = look;
    if (feud) {
      const total = (id) => sum(look.parts.find((p) => p.id === id).stats), weak = total(feud[0]) < total(feud[1]) ? feud[0] : feud[1];
      v.letDown = [weak, feud.find((id) => id !== weak)]; // the first one does not count
      v.shape = IDS.map((_, i) => clamp(sum(look.parts.map((p) => (p.id === weak ? 0 : p.stats[i]))), 0, TUNE.cap));
      if (pair?.ids.includes(weak)) pair = null;
    }
    const chance = Math.min(1, share() + (pair?.points || 0) / 100), u = luck(seed, n, call.id, call.tries, 'firefly');
    let worked = u < chance;
    if (!fair) {
      if (chance >= TUNE.sure && !worked && night.saved < TUNE.saves) { night.saved += 1; worked = true; }
      if (chance >= 0.005 && chance < TUNE.floor) worked = u < TUNE.floor;
    }
    return { ...v, share: share(), chance, worked };
  }

  const shortfall = ({ need, shape }) => need.map((v, i) => ({ ability: IDS[i], need: v, had: shape[i] })).filter((g) => g.need > g.had).sort((a, b) => b.need - b.had - (a.need - a.had)).slice(0, 2);

  night.open = (callId) => {
    const call = callOf(callId);
    if (call?.status !== 'ready') return null;
    const job = jobs[callId], team = call.team, data = call.call, { worked, ...v } = verdict(call, job), laci = team.includes('laci') && mate('laci');
    const out = {
      outcome: worked ? 'ok' : 'bad', ...v, spot: firefly(v.need, v.shape, worked, rng(hash(seed, n, callId, call.tries, 'spot'))), retry: !worked && !!laci && laci.power1 && !laci.held,
      gap: shortfall(v), hurt: [], down: [], mended: [], xp: [], bond: [],
    };
    for (const id of team) { const m = mate(id); m.place.phase = 'back'; own[id].bench = 0; m.roots = 0; m.jobs += 1; }
    const pays = v.byChoice?.who ? falls(team, v.byChoice.who) : null;
    if (worked) {
      const double = !!data.mark && job.look.shape[IDS.indexOf(data.mark.ability)] >= data.mark.min, gained = Math.round(sum(call.need) / TUNE.share) * (double ? 2 : 1);
      for (const id of team) {
        const m = mate(id), up = gain(m, gained);
        own[id].worked += 1; own[id].xp += gained;
        out.xp.push({ id, gained, double, rank: m.rank, up });
        if (m.hurt && id !== 'bantal' && id !== pays && team.includes('bantal') && mate('bantal').power1) { m.hurt = false; out.mended.push(id); }
      }
      for (const [a, b] of pairsIn(team)) {
        const key = bondKey(a, b), before = bondOf(a, b, night.bonds).level;
        night.bonds[key] = (night.bonds[key] || 0) + 1;
        const { level } = bondOf(a, b, night.bonds);
        out.bond.push({ ids: [a, b], level, up: level > before, became: !before && level > 0 });
      }
      if (pays) harm(pays, out);
    } else for (const id of new Set(team.map((x) => falls(team, x)))) harm(id, out, job.members.find((x) => x.id === id).skips); // Kipas without its rest is down at once
    if (out.retry) { // Laci holds the door: the same call waits a little longer
      laci.held = true;
      Object.assign(call, { status: 'waiting', wait: TUNE.hold, leftSeconds: TUNE.hold, left01: 1, work01: 0, team: [], open: undefined, chosen: null });
    } else {
      call.status = 'done'; call.outcome = out.outcome;
      settle(call, out.outcome);
    }
    refresh(); // the night itself only ends in step(), so the page can show this first
    return out;
  };

  // -- the few things Post has --
  night.bandage = (id) => {
    const m = mate(id);
    if (night.over) return no('The night is over.');
    if (!night.items.bandage) return no(n < TUNE.bandage ? 'There is no bandage yet.' : 'The bandage is used up.');
    if (!m || !m.hurt) return no(`${m ? m.name : 'That one'} is not hurt.`);
    if (m.down) return no(`A bandage is not enough for ${m.name}.`);
    if (m.place) return no(`${m.name} has to be home for that.`);
    night.items.bandage -= 1; m.hurt = false; refresh();
    return yes();
  };
  night.bell = (id) => {
    const m = mate(id);
    if (night.over) return no('The night is over.');
    if (!night.items.bell) return no(n < TUNE.bell ? 'There is no bell yet.' : 'The bell has been rung.');
    if (!m?.down) return no(`${m ? m.name : 'That one'} is not down.`);
    night.items.bell -= 1; m.down = false; m.hurt = true; own[id].rest = own[id].bench = 0; refresh();
    return yes();
  };
  night.train = (id, ability) => {
    const m = mate(id);
    if (!m || m.still) return no('Nobody by that name on the watch.');
    if (!(m.points >= 1)) return no(`${m.name} has nothing new to learn yet.`);
    const r = practise(id, m.trained, ability);
    if (r.ok) m.points -= 1;
    refresh();
    return r;
  };

  // -- the clock --
  function tick(s, events) {
    night.t += s;
    hurry(s); arrivals(events);
    for (const call of night.calls) {
      if (call.status !== 'waiting') continue;
      call.leftSeconds = Math.max(0, call.leftSeconds - s); call.left01 = call.leftSeconds / call.wait;
      if (call.leftSeconds > 1e-6) continue;
      call.status = 'missed';
      settle(call, 'missed');
      events.push({ type: 'missed', callId: call.id, houseId: call.houseId, ids: [] });
    }
    for (const m of night.crew) {
      const o = own[m.id], p = m.place;
      if (m.down || m.still) continue;
      if (!p) {
        o.bench += s;
        if (o.rest) {
          o.rest = Math.max(0, o.rest - s);
          if (o.rest < 1e-6) { o.rest = 0; events.push({ type: 'rested', ids: [m.id] }); }
        }
        if (m.id === 'akar' && m.power1) m.roots = Math.min(TUNE.roots, Math.floor(o.bench / TUNE.root + 1e-6));
        if (m.id === 'akar' && m.power2 && m.hurt && o.bench >= TUNE.grow) m.hurt = false;
      } else if (p.phase === 'out') {
        p.t01 = Math.min(1, p.t01 + s / jobs[p.callId].road);
        if (p.t01 >= 1) p.phase = 'there';
      } else if (p.phase === 'back') { // home at its own pace
        p.t01 = Math.max(0, p.t01 - s / (HOUSE[p.houseId].travel * TUNE.road(m.stats[2]) * (m.id === 'remah' && m.power2 ? 0.5 : 1)));
        if (p.t01 > 0) continue;
        m.place = null; m.open = false; o.bench = 0;
        o.rest = o.of = TUNE.rest * (m.id === 'kipas' && m.power2 ? 0.5 : 1);
        events.push({ type: 'back', callId: p.callId, houseId: p.houseId, ids: [m.id] });
      }
    }
    for (const call of night.calls) {
      const job = jobs[call.id], about = { callId: call.id, houseId: call.houseId, ids: call.team.slice() }, { limit, choice, work } = call.call;
      if (call.status === 'coming' && call.team.every((id) => mate(id).place?.phase === 'there')) {
        call.status = 'working';
        events.push({ type: 'arrive', ...about });
        const had = limit ? job.look.shape[IDS.indexOf(limit.ability)] : 0;
        if (limit && had > limit.max) { // wrong at once
          job.tripped = { ability: limit.ability, max: limit.max, had };
          call.status = 'ready'; call.work01 = 1;
          events.push({ type: 'ready', ...about, by: 'limit' });
        }
      } else if (call.status === 'working') {
        job.timer += s;
        call.work01 = clamp(job.timer / work, 0, 1);
        if (choice && call.chosen === null && call.work01 >= 0.5) { call.status = 'choice'; events.push({ type: 'choice', ...about }); }
        else if (call.work01 >= 1) { call.status = 'ready'; events.push({ type: 'ready', ...about }); }
      }
    }
    refresh();
    if (endless ? !night.lives : !schedule.length && night.calls.every((c) => c.status === 'done' || c.status === 'missed') && (night.t >= night.length || idle > TUNE.quiet / 2)) {
      night.over = true;
      events.push({ type: 'over', ids: [] });
    }
  }
  night.step = (dt) => {
    const events = [];
    let left = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    while (left > 1e-9 && !night.over) { const s = Math.min(left, 0.1); tick(s, events); left -= s; }
    return events;
  };

  night.review = () => {
    const by = (test) => night.calls.filter(test).map((c) => c.call.id);
    const worked = by((c) => c.outcome === 'ok'), wrong = by((c) => c.outcome === 'bad'), missed = by((c) => c.status === 'missed');
    const all = worked.length + wrong.length + missed.length, score = endless ? worked.length : all ? worked.length / all : 0;
    const k = (endless ? TUNE.longGrades : TUNE.grades).findIndex((x) => score >= x - 1e-9);
    const best = night.crew.filter((m) => own[m.id].worked).sort((a, b) => own[b.id].worked - own[a.id].worked || own[b.id].xp - own[a.id].xp)[0];
    return {
      worked, wrong, missed, grade: 'ABCDE'.at(k), best: best?.id || null, bonus: !endless && (k === 0 || k === 1), // -1 is E
      out: Object.fromEntries(night.crew.filter((m) => own[m.id].down).map((m) => [m.id, own[m.id].down])),
    };
  };
  refresh();
  return night;
}
