// Ronda: how a fright is worked out, and how one night runs. Pure and repeatable from a seed.
import { MONSTERS, PAIRS, HOUSES, NIGHTS, LONG_NIGHT, CALLS, RESULT, FEARS } from './content.js';

export const IDS = FEARS.map((f) => f.id);

// Every number worth arguing about
export const TUNE = {
  bands: { 1: [27, 50], 2: [42, 66], 3: [62, 88] }, // just enough, by nerve
  spread: 11,       // a fresh monster lands this far either side of where you aimed
  spreadBurnt: 7,   // more for each candle already burnt (averaged over a pair)
  spreadStep: -4,   // a pair in step
  spreadBicker: 6,  // a pair that bickers
  half: 0.5,        // Payung half open
  soft: 8,          // Bantal catches a wail this far over the band
  candles: 3,
  relight: 18,      // seconds on the bench for one candle
  white: 1.3,       // Kipas out: waiting kids wait this much longer
  reopen: 0.6,      // patience left after a giggle
  look: 1.4,        // seconds in the room before the result
  after: 1.2,       // and after it
  twist: 12,        // a good answer moves the fright this far towards the middle, a bad one away from it
  odds: { likely: 0.85, even: 0.55, unlikely: 0.2 },
  short: 0.7,       // Akar, sent from the road, starts at most this far along the new lane
  moons: [0.4, 0.65, 0.85],
  longMoons: [10, 18, 28], // Long Night: kids asleep
};
export const NERVES = { 1: 'jumpy', 2: 'steady', 3: 'fearless' };

const byId = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
const houseById = Object.fromEntries(HOUSES.map((h) => [h.id, h]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

// ---- one fright ----------------------------------------------------------------------------
export function pairOf(ids) {
  if (!ids || ids.length !== 2) return null;
  return PAIRS.find((p) => (p.a === ids[0] && p.b === ids[1]) || (p.a === ids[1] && p.b === ids[0])) || null;
}

// Skills as they count on this job: Payung halved, Laci copying its partner
function onTheJob(weights, team, half) {
  const s = team.map((m) => IDS.map((_, i) => (m.skills[i] || 0) * (half && m.id === 'payung' ? TUNE.half : 1)));
  const l = team.findIndex((m) => m.id === 'laci');
  if (l >= 0 && team.length > 1) {
    let best = -1, fear = -1, skill = 0;
    s.forEach((row, k) => {
      if (k === l) return;
      row.forEach((v, i) => { if (v * weights[i] > best) { best = v * weights[i]; fear = i; skill = v; } });
    });
    if (best > 0) s[l][fear] = Math.max(s[l][fear], skill);
  }
  return IDS.map((_, i) => {
    const v = s.map((row) => row[i]).sort((a, b) => b - a);
    return Math.min(5, v[0] + v.slice(1).reduce((sum, x) => sum + x / 2, 0));
  });
}
const toWeights = (fears) => IDS.map((id) => fears[id] || 0);
function aim(weights, team, half) {
  if (!team.length) return 0;
  const skill = onTheJob(weights, team, half);
  return clamp((weights.reduce((sum, w, i) => sum + w * skill[i], 0) / 3) * 20, 0, 100);
}
function spreadOf(team) {
  if (!team.length) return 0;
  const pair = pairOf(team.map((m) => m.id));
  const burnt = team.reduce((sum, m) => sum + (m.burnt || 0), 0) / team.length;
  return TUNE.spread + TUNE.spreadBurnt * burnt
    + (pair ? (pair.kind === 'step' ? TUNE.spreadStep : TUNE.spreadBicker) : 0);
}
function chances(mid, spread, band, soft) {
  const lo = mid - spread, width = spread * 2, top = band[1] + soft;
  const giggle = clamp((band[0] - lo) / width, 0, 1);
  const wail = clamp((mid + spread - top) / width, 0, 1);
  return { giggle, sleep: Math.max(0, 1 - giggle - wail), wail };
}
function judge(fright, band, soft) {
  return fright < band[0] ? 'giggle' : fright > band[1] + soft ? 'wail' : 'sleep';
}

// Every way to share `left` weight between the fears the player has not seen
function guesses(weights, hidden, left) {
  if (!left) return [weights];
  const out = [];
  const fill = (w, from, n) => {
    if (!n) { out.push(w); return; }
    for (let k = from; k < hidden.length; k++) {
      const next = w.slice(); next[hidden[k]] += 1; fill(next, k, n - 1);
    }
  };
  fill(weights, 0, left);
  return out;
}

// What the player can fairly expect. Takes a live call or a plain case. Hidden fears are never read, only that
// something is missing: weights add up to 3, so whatever is not shown is a gap of that size.
export function forecast({ call, team = [], half = false, seen }) {
  const kase = call.case || call;
  const shown = new Set([...(call.case ? [...(call.known || []), ...(call.seen || [])] : []), ...(seen || [])]);
  if (!call.case && !seen) Object.keys(kase.fears).forEach((f) => shown.add(f)); // a bare case with nothing said: all shown
  const known = IDS.map((id) => (shown.has(id) ? kase.fears[id] || 0 : 0));
  const unknown = 3 - known.reduce((a, b) => a + b, 0);
  const hidden = IDS.map((id, i) => i).filter((i) => !shown.has(IDS[i]));
  const band = TUNE.bands[kase.nerve].slice();
  const soft = team.some((m) => m.id === 'bantal') ? TUNE.soft : 0;
  const pair = pairOf(team.map((m) => m.id));
  if (!team.length) return { lo: 0, hi: 0, mid: 0, band, chance: { giggle: 1, sleep: 0, wail: 0 }, unknown, soft, pair };
  const spread = spreadOf(team);
  const all = guesses(known, hidden, unknown).map((w) => aim(w, team, half));
  const chance = { giggle: 0, sleep: 0, wail: 0 };
  for (const m of all) {
    const c = chances(m, spread, band, soft);
    for (const k in chance) chance[k] += c[k] / all.length;
  }
  chance.giggle = Math.min(1, chance.giggle); chance.wail = Math.min(1 - chance.giggle, chance.wail);
  chance.sleep = 1 - chance.giggle - chance.wail;
  return {
    lo: clamp(Math.min(...all) - spread, 0, 100), hi: clamp(Math.max(...all) + spread, 0, 100),
    mid: clamp(all.reduce((a, b) => a + b, 0) / all.length, Math.min(...all), Math.max(...all)), band, chance, unknown, soft, pair,
  };
}

export function moonsFor(share) { return TUNE.moons.filter((m) => share >= m).length; }

// ---- one night -----------------------------------------------------------------------------
// `met`: ids of kids from earlier nights. They stay away while there is anybody new.
export function createNight({ n = 1, crew, seed = 1, met = [] }) {
  const endless = n > NIGHTS.length;
  const plan = endless ? LONG_NIGHT : NIGHTS[Math.max(1, n) - 1];
  const night = {
    n, title: plan.title, tip: plan.tip, endless, t: 0, length: plan.length, over: false,
    lives: endless ? plan.lives : null, calls: [], crew: [],
  };
  const jobs = {};      // callId -> what the player should not see: aim, spread, timers
  const used = new Set(), houses = new Set(), seenBefore = new Set(met);
  const draw = rng(hash(seed, n, 'night'));
  let made = 0, nextAt = 1.5, stopped = false;

  night.crew = (crew || plan.crew.map((id) => byId[id])).map((m) => {
    const max = m.candles || TUNE.candles;
    return { id: m.id, name: byId[m.id].name, skills: m.skills.slice(), candles: max, max, burnt: 0, relight01: 0, places: [], free: true };
  });
  const mate = (id) => night.crew.find((m) => m.id === id);
  const callOf = (id) => night.calls.find((c) => c.id === id);
  const waiting = (houseId) => night.calls.some((c) => c.houseId === houseId && c.status !== 'done');
  const kidLine = (list, call, salt) => list[hash(seed, call.id, salt) % list.length].replaceAll('{kid}', call.case.kid.name);

  // -- who calls, when and from where --
  function take(pool, count) {
    const left = pool.filter((c) => !used.has(c.id)), out = [];
    while (out.length < count && left.length) {
      const w = left.map((c) => (seenBefore.has(c.id) ? 0.01 : 1) / (1 + (Math.min(n, 7) - c.min)) ** (endless ? 0 : 1.2)); // newer kids first
      let r = draw() * w.reduce((a, b) => a + b, 0), i = 0;
      while (i < left.length - 1 && (r -= w[i]) > 0) i++;
      const [c] = left.splice(i, 1);
      used.add(c.id); out.push(c);
    }
    return out;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(draw() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const open = CALLS.filter((c) => c.min <= n);
  const schedule = [];
  if (!endless) {
    const twisty = take(open.filter((c) => c.twist), plan.twists);
    const twos = take(open.filter((c) => c.slots === 2 && !c.twist), Math.max(0, plan.twos - twisty.filter((c) => c.slots === 2).length));
    const ones = take(open.filter((c) => c.slots === 1 && !c.twist), plan.calls - twisty.length - twos.length);
    const kids = [...shuffle([...twisty, ...twos, ...ones])];
    const easy = kids.findIndex((c) => c.slots === 1 && !c.twist); // the first knock is a plain one
    if (easy > 0) kids.unshift(...kids.splice(easy, 1));
    const doors = [];
    while (doors.length < kids.length) doors.push(...shuffle(HOUSES.filter((h) => h.travel <= (plan.reach || 99)).map((h) => h.id)));
    const gap = (plan.length - 24) / (kids.length - 1);
    kids.forEach((kase, i) => schedule.push({
      at: i ? 1.5 + gap * (i + (i < kids.length - 1 ? (draw() - 0.5) * 0.7 : 0)) : 1.5,
      kase, houseId: doors[i], gap: i > 0 && draw() < plan.hidden,
    }));
  }

  function freeHouse(want) {
    // the planned door, or if somebody there is already up, another one
    if (want && !waiting(want)) return want;
    const near = HOUSES.filter((h) => h.travel <= (plan.reach || 99) && !waiting(h.id));
    const fresh = near.filter((h) => !houses.has(h.id));
    const from = fresh.length ? fresh : near;
    return from.length ? from[hash(seed, made, 'door') % from.length].id : null;
  }
  function addCall(kase, houseId, { hide = false, scale = 1, woken = false } = {}) {
    const id = 'c' + (++made), luck = rng(hash(seed, id, kase.id)); // its own dice, so a wail elsewhere changes nothing here
    houses.add(houseId);
    const fears = IDS.filter((f) => kase.fears[f]);
    let known = fears;
    if (hide) {
      // early on the small print is what goes missing, later it can be any of it
      const sorted = fears.slice().sort((a, b) => kase.fears[a] - kase.fears[b]);
      const gone = n < 5 ? sorted[0] : sorted[Math.floor(luck() * sorted.length)];
      known = fears.filter((f) => f !== gone);
    }
    const [a, b] = plan.patience;
    const patience = (a + luck() * (b - a)) * scale;
    const call = {
      id, houseId, case: kase, known, seen: known.slice(), band: TUNE.bands[kase.nerve].slice(), slots: kase.slots,
      status: 'waiting', left01: 1, left: patience, patience, team: [], half: false, arrived: false,
      reopened: false, woken, twist: n >= 5 ? kase.twist || null : null, outcome: null,
    };
    night.calls.push(call);
    return call;
  }
  function spareKid() {
    const pick = (list) => take(list, 1)[0];
    const plain = open.filter((c) => c.slots === 1 && !c.twist);
    let kase = pick(plain) || pick(open.filter((c) => !c.twist)) || pick(open);
    if (!kase) { // a very long night: kids from earlier may call again
      const live = new Set(night.calls.filter((c) => c.status !== 'done').map((c) => c.case.id));
      open.forEach((c) => { if (!live.has(c.id)) used.delete(c.id); });
      kase = pick(open);
    }
    return kase;
  }

  // -- sending --
  const travelFor = (m, houseId) => {
    const far = houseById[houseId].travel;
    let from = 0;
    if (m.id === 'akar' && m.places.length) {
      const p = m.places[0];
      from = Math.min(TUNE.short, (p.t01 * houseById[p.houseId].travel) / far);
    }
    return { from, time: ((1 - from) * far) / byId[m.id].pace };
  };
  const rate = () => (night.crew.some((m) => m.id === 'kipas' && m.places.length) ? 1 / TUNE.white : 1);
  const canGo = (m) => {
    if (m.places.length === 0) return true;
    if (m.id === 'remah') return m.places.length < 2;
    if (m.id === 'akar') return m.places.every((p) => p.phase === 'back');
    return false;
  };
  // Akar on the road is still burning the candle it left with
  const onTheRoad = (m) => m.id === 'akar' && m.places.length > 0;
  // a 4th candle is a spare: burning it does not make anyone less sure
  const refresh = () => night.crew.forEach((m) => {
    m.free = (m.candles > 0 || onTheRoad(m)) && canGo(m);
    // Remah's second half is as fresh as the first was, so the candle still out there is not counted yet
    m.burnt = Math.max(0, TUNE.candles - m.candles - (m.id === 'remah' ? m.places.length : 0));
  });
  const no = (why) => ({ ok: false, why });

  night.canSend = (callId, ids) => {
    const call = callOf(callId);
    if (night.over) return no('The night is over.');
    if (!call) return no('Nobody is calling from there.');
    if (call.status === 'done') return no(call.outcome === 'sleep' ? `${call.case.kid.name} is asleep.` : `${call.case.kid.name} is up for good.`);
    if (call.status !== 'waiting') return no('Someone is already on the way.');
    if (!Array.isArray(ids) || !ids.length) return no('Pick who goes.');
    if (new Set(ids).size !== ids.length) return no('The same one twice does not help.');
    if (ids.length > call.slots) return no(call.slots === 1 ? 'Only one fits in that room.' : 'Only two fit in that room.');
    for (const id of ids) {
      const m = mate(id);
      if (!m) return no(byId[id] ? `${byId[id].name} is not on the watch tonight.` : 'Nobody by that name on the watch.');
      if (!canGo(m)) return no(m.id === 'remah' ? 'Remah is already in two places.' : `${m.name} is still out.`);
      if (m.candles < 1 && !onTheRoad(m)) return no(`${m.name} has no candles left. Let it sit for a while.`);
    }
    return { ok: true, why: '' };
  };

  night.send = (callId, ids, { half = false } = {}) => {
    if (!night.canSend(callId, ids).ok) return [];
    const call = callOf(callId);
    const team = ids.map((id) => { const m = mate(id); return { id, skills: m.skills.slice(), burnt: m.burnt }; });
    call.half = !!half && ids.includes('payung');
    call.team = ids.slice(); call.status = 'coming'; call.arrived = false;
    const w = toWeights(call.case.fears);
    jobs[callId] = {
      try: (jobs[callId]?.try || 0) + 1, mid: aim(w, team, call.half), spread: spreadOf(team), skill: onTheJob(w, team, call.half),
      soft: ids.includes('bantal') ? TUNE.soft : 0, timer: 0,
    };
    const trips = jobs[callId].trips = [];
    for (const id of ids) {
      const m = mate(id), { from } = travelFor(m, call.houseId);
      if (onTheRoad(m)) m.places.length = 0; else m.candles -= 1;
      const place = { callId, houseId: call.houseId, phase: 'out', t01: from, half: call.half && id === 'payung' };
      m.places.push(place); trips.push(place);
    }
    refresh();
    return [{ type: 'left', callId, houseId: call.houseId, team: ids.slice() }];
  };

  // -- Potret reads a slip --
  night.canRead = (callId) => {
    const call = callOf(callId), m = mate('potret');
    if (night.over) return no('The night is over.');
    if (!m) return no('Potret is not on the watch tonight.');
    if (!call || call.status === 'done') return no('Nobody to read there.');
    if (call.seen.length === Object.keys(call.case.fears).length) return no('There are no gaps on this slip.');
    if (m.places.length) return no('Potret can only read from the bench.');
    if (m.candles < 1) return no('Potret has no candles left. Let it sit for a while.');
    return { ok: true, why: '' };
  };
  night.read = (callId) => {
    if (!night.canRead(callId).ok) return [];
    const call = callOf(callId);
    mate('potret').candles -= 1;
    call.seen = Object.keys(call.case.fears);
    refresh();
    return [{ type: 'read', callId, houseId: call.houseId, team: ['potret'] }];
  };

  // -- twists --
  const oddsOf = (call, i) => {
    const o = call?.twist?.options[i], job = call && jobs[call.id];
    if (!o || !job) return 'unlikely';
    const d = job.skill[IDS.indexOf(o.fear)] - o.need;
    return d >= 0 ? 'likely' : d >= -1 ? 'even' : 'unlikely';
  };
  night.optionOdds = (callId, i) => oddsOf(callOf(callId), i);
  night.choose = (callId, i) => {
    const call = callOf(callId);
    if (!call || call.status !== 'twist' || !call.twist.options[i]) return [];
    const ok = rng(hash(seed, callId, jobs[callId].try, 'twist'))() < TUNE.odds[oddsOf(call, i)];
    return settle(call, { index: i, label: call.twist.options[i].label, ok });
  };

  // -- the fright itself --
  function settle(call, twist) {
    const job = jobs[call.id], team = call.team.slice(), events = [];
    let fright = job.mid + (rng(hash(seed, call.id, job.try, 'fright'))() * 2 - 1) * job.spread;
    if (twist) {
      const d = (call.band[0] + call.band[1]) / 2 - fright;
      fright += twist.ok ? Math.sign(d) * Math.min(Math.abs(d), TUNE.twist) : (d > 0 ? -1 : 1) * TUNE.twist;
    }
    fright = clamp(fright, 0, 100);
    const outcome = judge(fright, call.band, job.soft);
    const soft = outcome === 'sleep' && fright > call.band[1];
    const muffled = outcome === 'wail' && team.includes('gorden');
    const own = team.map((id) => RESULT.by[id]?.[outcome]).filter(Boolean).flat();
    const list = soft ? RESULT.soft : muffled ? RESULT.muffled
      : own.length && hash(seed, call.id, job.try, 'own') % 2 ? own : RESULT[outcome];
    const again = outcome === 'giggle' && !call.reopened;
    events.push({
      type: 'result', callId: call.id, houseId: call.houseId, team, outcome, fright, band: call.band.slice(),
      line: kidLine(list, call, 'line' + job.try), reopened: again, muffled, soft, twist: twist || null,
    });
    call.seen = Object.keys(call.case.fears); // whoever went in tells the rest
    job.timer = 0;
    leaving.push(job);
    if (again) {
      jobs[call.id] = { try: job.try };
      Object.assign(call, { reopened: true, status: 'waiting', team: [], half: false, arrived: false });
      call.left = call.patience * TUNE.reopen; call.left01 = TUNE.reopen;
    } else {
      call.status = 'done'; call.outcome = outcome === 'sleep' ? 'sleep' : 'up';
      if (outcome === 'wail') {
        call.wailed = true;
        if (!muffled) events.push(...wake(call));
      }
    }
    return events;
  }
  function wake(from) {
    const near = houseById[from.houseId].next.filter((h) => !waiting(h));
    if (!near.length) return []; // next door is up already
    const fresh = near.filter((h) => !houses.has(h));
    const pick = (fresh.length ? fresh : near)[hash(seed, from.id, 'wake') % (fresh.length || near.length)];
    const call = addCall(spareKid(), pick, { hide: hash(seed, from.id, 'gap') % 100 < plan.hidden * 100, scale: 0.9, woken: true });
    return [{ type: 'woken', callId: call.id, houseId: pick, from: from.houseId, line: kidLine(RESULT.woken, call, 'woken') }];
  }
  const leaving = []; // teams that have had their result and are about to walk back

  // -- the clock --
  function tick(s, events) {
    night.t += s;
    if (endless) {
      while (!stopped && night.t >= nextAt) {
        const houseId = freeHouse();
        if (houseId) {
          const two = draw() < 0.35, pool = open.filter((c) => (c.slots === 2) === two);
          const call = addCall(take(pool, 1)[0] || spareKid(), houseId, { hide: night.t > 5 && draw() < plan.hidden, scale: Math.max(0.7, 1 - night.t / 1200) });
          events.push({ type: 'call', callId: call.id, houseId });
        }
        nextAt += Math.max(5.5, 13 - night.t / 36) * (0.75 + draw() * 0.5);
      }
    } else {
      while (schedule.length && night.t >= schedule[0].at) {
        const houseId = freeHouse(schedule[0].houseId);
        if (!houseId) break;
        const { kase, gap } = schedule.shift();
        const call = addCall(kase, houseId, { hide: gap });
        events.push({ type: 'call', callId: call.id, houseId });
      }
    }

    const r = rate();
    for (const call of night.calls) {
      if (call.status !== 'waiting') continue;
      call.left -= s * r;
      call.left01 = clamp(call.left / call.patience, 0, 1);
      if (call.left <= 0) {
        call.status = 'done'; call.outcome = 'up'; call.left = 0;
        events.push({ type: 'giveup', callId: call.id, houseId: call.houseId, team: [], line: kidLine(RESULT.giveup, call, 'giveup') });
      }
    }

    for (const m of night.crew) {
      const pace = byId[m.id].pace;
      for (const p of m.places.slice()) {
        const move = (s * pace) / houseById[p.houseId].travel;
        if (p.phase === 'out') {
          p.t01 = Math.min(1, p.t01 + move);
          if (p.t01 >= 1) p.phase = 'there';
        } else if (p.phase === 'back') {
          p.t01 = Math.max(0, p.t01 - move);
          if (p.t01 <= 0) {
            m.places.splice(m.places.indexOf(p), 1);
            events.push({ type: 'back', callId: p.callId, houseId: p.houseId, team: [m.id] });
          }
        }
      }
      if (!m.places.length && m.candles < m.max) {
        m.relight01 += s / TUNE.relight;
        if (m.relight01 >= 1) { m.candles += 1; m.relight01 = 0; events.push({ type: 'relight', team: [m.id] }); }
      }
    }

    for (const call of night.calls.slice()) {
      if (call.status !== 'coming') continue;
      const job = jobs[call.id];
      if (!call.arrived) {
        if (!job.trips.every((p) => p.phase === 'there')) continue; // the quick one waits at the door
        call.arrived = true;
        events.push({ type: 'arrive', callId: call.id, houseId: call.houseId, team: call.team.slice() });
        if (call.twist && !call.reopened) {
          call.status = 'twist';
          events.push({ type: 'twist', callId: call.id, houseId: call.houseId, team: call.team.slice() });
        }
      } else {
        job.timer += s;
        if (job.timer >= TUNE.look) events.push(...settle(call));
      }
    }
    for (const job of leaving.slice()) {
      job.timer += s;
      if (job.timer < TUNE.after) continue;
      leaving.splice(leaving.indexOf(job), 1);
      job.trips.forEach((p) => { p.phase = 'back'; });
    }
    refresh();

    if (endless) {
      const up = night.calls.filter((c) => c.outcome === 'up').length;
      night.lives = Math.max(0, plan.lives - up);
      if (!night.lives) { stopped = true; night.over = true; }
    } else if (night.t >= night.length && !schedule.length && night.calls.every((c) => c.status === 'done')) night.over = true;
    if (night.over) events.push({ type: 'over' });
  }
  night.step = (dt) => {
    const events = [];
    let left = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    while (left > 1e-9 && !night.over) { const s = Math.min(left, 0.1); tick(s, events); left -= s; }
    return events;
  };

  night.score = () => {
    // in the Long Night, kids still calling when it ends are not counted against you
    const kids = night.calls.filter((c) => !(endless && night.over && c.status !== 'done'));
    const asleep = kids.filter((c) => c.outcome === 'sleep').length;
    const share = kids.length ? asleep / kids.length : 0;
    return {
      asleep, up: kids.filter((c) => c.outcome === 'up').length, wails: kids.filter((c) => c.wailed).length, seen: kids.length, share,
      moons: endless ? TUNE.longMoons.filter((m) => asleep >= m).length : moonsFor(share), practice: asleep,
    };
  };
  return night;
}
