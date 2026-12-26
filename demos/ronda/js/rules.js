// Ronda: what a team can do, and how one night runs. Pure and repeatable from a seed.
import { MONSTERS, PAIRS, HOUSES, NIGHTS, LONG_NIGHT, CALLS, RESULT, FEARS } from './content.js';

export const IDS = FEARS.map((f) => f.id);

// Every number worth arguing about
export const TUNE = {
  finger: 10,              // a team never counts for more than this against one fear
  cap: 8,                  // a skill can be trained up to this
  busy: [5, 6.5, 8],       // seconds in the room, by how many fit
  twistAt: 0.45,           // a twist comes up this far through the job
  rest: 9,                 // seconds on the bench after a job
  soft: 0.5,               // Bantal was there: rest this much of it
  calm: 25,                // seconds on the bench until a shaken monster is itself again
  hide: 45,                // seconds under the bench for one that is shaken twice
  white: 1.3,              // Kipas out: waiting kids wait this much longer
  short: 0.7,              // Akar, sent from the road, starts at most this far along the new lane
  xp: (level) => level + 1, // kids asleep for the next level: 2, 3, 4 and so on
  moons: [0.35, 0.6, 0.8],
  longMoons: [10, 18, 28], // Long Night: kids asleep
};

const byId = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
const houseById = Object.fromEntries(HOUSES.map((h) => [h.id, h]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const no = (why) => ({ ok: false, why });
const sum = (a) => a.reduce((x, y) => x + y, 0);
const main = (kase) => IDS.reduce((a, b) => ((kase.need[b] || 0) > (kase.need[a] || 0) ? b : a)); // the fear that matters most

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

// ---- what a team can do --------------------------------------------------------------------
export function pairsOf(ids) {
  return PAIRS.filter((p) => ids.includes(p.a) && ids.includes(p.b));
}
export const pairOf = (ids) => pairsOf(ids || [])[0] || null;

// The team's shadow: one finger per fear, in FEARS order, 0 to 10.
// `pair` is the first pair in it, `pairs` is all of them (three monsters can hold up to three).
export function shadow(team = []) {
  const now = (m) => IDS.map((_, i) => Math.max(0, (m.skills[i] || 0) - (m.shaken ? 1 : 0)));
  const rows = team.map(now);
  const l = team.findIndex((m) => m.id === 'laci');
  if (l >= 0 && team.length > 1) { // Laci copies the best skill it can find on a partner
    let fear = 0, best = 0;
    rows.forEach((row, k) => { if (k !== l) row.forEach((v, i) => { if (v > best) { best = v; fear = i; } }); });
    rows[l][fear] = Math.max(rows[l][fear], best - (team[l].shaken ? 1 : 0));
  }
  const pairs = pairsOf(team.map((m) => m.id));
  const mood = sum(pairs.map((p) => (p.kind === 'step' ? 1 : -1)));
  const fingers = IDS.map((_, i) => { const v = sum(rows.map((r) => r[i])); return v ? clamp(v + mood, 0, TUNE.finger) : 0; });
  return { fingers, pair: pairs[0] || null, pairs };
}

const toNeed = (need) => (Array.isArray(need) ? need : IDS.map((id) => need[id] || 0));
export function coverage(need, fingers) {
  const n = toNeed(need), all = sum(n);
  return all ? sum(n.map((v, i) => Math.min(v, fingers[i] || 0))) / all : 0;
}

export function moonsFor(share) { return TUNE.moons.filter((m) => share >= m).length; }

// One point, one step better, at once. Works on a member of the night's crew and on a member in the save.
export function teach(m, fearId) {
  const name = byId[m?.id]?.name, i = IDS.indexOf(fearId);
  if (!m || !name) return no('Nobody by that name on the watch.');
  if (i < 0) return no('That cannot be practised.');
  if (!(m.points >= 1)) return no(`${name} has nothing new to learn yet.`);
  if (m.skills[i] >= TUNE.cap) return no(`${name} cannot get any better at that.`);
  m.points -= 1; m.skills[i] += 1;
  return { ok: true, why: '' };
}

// ---- one night -----------------------------------------------------------------------------
// `met`: ids of kids from earlier nights. They stay away while there is anybody new.
export function createNight({ n = 1, crew, seed = 1, met = [] }) {
  const endless = n > NIGHTS.length;
  const plan = endless ? LONG_NIGHT : NIGHTS[Math.max(1, n) - 1];
  const night = {
    n, title: plan.title, tip: plan.tip, endless, t: 0, length: plan.length, over: false,
    lives: endless ? plan.lives : null, calls: [], crew: [],
  };
  const jobs = {}; // callId -> {trips, fingers, timer}
  const used = new Set(), houses = new Set(), seenBefore = new Set(met);
  const draw = rng(hash(seed, n, 'night'));
  let made = 0, nextAt = 1.5;

  night.crew = (crew || plan.crew.map((id) => byId[id])).map((m) => ({
    id: m.id, name: byId[m.id].name, skills: m.skills.slice(), level: m.level || 1, xp: m.xp || 0, xpNext: TUNE.xp(m.level || 1), points: m.points || 0,
    state: 'ready', rest01: 1, shaken: false, places: [], free: true,
  }));
  const own = Object.fromEntries(night.crew.map((m) => [m.id, { rest: 0, of: 1, calm: 0, hide: false, half: false }])); // timers
  const mate = (id) => night.crew.find((m) => m.id === id);
  const callOf = (id) => night.calls.find((c) => c.id === id);
  const lit = (houseId) => night.calls.some((c) => c.houseId === houseId && c.status !== 'done');
  const kidLine = (list, call, salt) => list[hash(seed, call.id, salt) % list.length].replaceAll('{kid}', call.case.kid.name);

  // -- who calls, when and from where --
  function take(pool, count) {
    const left = pool.filter((c) => !used.has(c.id)), out = [];
    while (out.length < count && left.length) {
      const w = left.map((c) => (seenBefore.has(c.id) ? 0.01 : 1) / (1 + (Math.min(n, 7) - c.min)) ** (endless ? 0 : 1.2)); // newer kids first
      let r = draw() * sum(w), i = 0;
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
  const pool = CALLS.filter((c) => c.min <= n);
  const schedule = [];
  if (!endless) {
    const twists = take(pool.filter((c) => c.twist && c.slots === 3), Math.min(1, plan.twists));
    twists.push(...take(pool.filter((c) => c.twist && c.slots < 3), plan.twists - twists.length));
    const more = (slots, want) => take(pool.filter((c) => c.slots === slots && !c.twist), Math.max(0, want - twists.filter((c) => c.slots === slots).length));
    const big = [...more(3, plan.threes), ...more(2, plan.twos)];
    const kids = shuffle([...twists, ...big, ...take(pool.filter((c) => c.slots === 1 && !c.twist), plan.calls - twists.length - big.length)]);
    const easy = kids.findIndex((c) => c.slots === 1 && !c.twist); // the first knock is a plain one
    if (easy > 0) kids.unshift(...kids.splice(easy, 1));
    const doors = [];
    while (doors.length < kids.length) doors.push(...shuffle(HOUSES.filter((h) => h.travel <= (plan.reach || 99)).map((h) => h.id)));
    // they come in waves, and two in a wave often want the same monster
    const waves = [];
    for (let left = kids.length; left > 0;) { const size = waves.length ? Math.min(left, plan.wave[0] + Math.floor(draw() * (plan.wave[1] - plan.wave[0] + 1))) : 1; waves.push(size); left -= size; }
    const span = (plan.length - 26) / Math.max(1, waves.length - 1);
    let k = 0;
    waves.forEach((size, w) => {
      for (let i = 0; i < size; i++, k++) {
        if (i && draw() < plan.clash) {
          const twin = kids.findIndex((x, j) => j >= k && main(x) === main(kids[k - 1]));
          if (twin > k) [kids[k], kids[twin]] = [kids[twin], kids[k]];
        }
        schedule.push({ at: 1.5 + span * w + i * (2.5 + draw() * 2.5), kase: kids[k], houseId: doors[k] });
      }
    });
    schedule.sort((a, b) => a.at - b.at);
  }
  function freeHouse(want) {
    if (want && !lit(want)) return want; // the planned door, or if somebody there is already up, another one
    const near = HOUSES.filter((h) => h.travel <= (plan.reach || 99) && !lit(h.id));
    const fresh = near.filter((h) => !houses.has(h.id));
    const from = fresh.length ? fresh : near;
    return from.length ? from[hash(seed, made, 'door') % from.length].id : null;
  }
  function addCall(kase, houseId, scale = 1) {
    const id = 'c' + (++made), luck = rng(hash(seed, id, kase.id)); // its own dice, so nothing the player does changes who waits how long
    houses.add(houseId);
    const [a, b] = plan.patience, patience = (a + luck() * (b - a)) * scale;
    night.calls.push({
      id, houseId, case: kase, slots: kase.slots, status: 'waiting', left01: 1, left: patience, patience, busy01: 0,
      team: [], read: false, outcome: null, twist: kase.twist || null, chosen: null,
    });
    return { type: 'call', callId: id, houseId };
  }
  function anybody(slots) { // the Long Night: when everyone has called, kids from earlier may call again
    const pick = () => take(pool.filter((c) => c.slots === slots), 1)[0];
    let kase = pick();
    if (!kase) {
      const live = new Set(night.calls.filter((c) => c.status !== 'done').map((c) => c.case.id));
      pool.forEach((c) => { if (c.slots === slots && !live.has(c.id)) used.delete(c.id); });
      kase = pick();
    }
    return kase;
  }

  // -- who can go --
  const onRoad = (m) => m.id === 'akar' && m.places.length > 0 && m.places.every((p) => p.phase === 'back');
  const canGo = (m) => !own[m.id].rest && !own[m.id].hide && (m.places.length === 0 || onRoad(m) || (m.id === 'remah' && m.places.length < 2));
  function refresh() {
    for (const m of night.crew) {
      const o = own[m.id], p = m.places.at(-1);
      m.free = canGo(m);
      m.rest01 = o.rest ? clamp(1 - o.rest / o.of, 0, 1) : 1;
      m.state = o.rest ? (o.hide ? 'hiding' : 'resting') : p ? { out: 'out', there: 'busy', back: 'back' }[p.phase] : 'ready';
      m.xpNext = TUNE.xp(m.level);
    }
  }
  function sit(m, seconds, hide = false) {
    const o = own[m.id];
    o.rest = o.of = seconds; o.hide = hide;
  }

  night.canSend = (callId, ids) => {
    const call = callOf(callId);
    if (night.over) return no('The night is over.');
    if (!call) return no('Nobody is calling from there.');
    if (call.status === 'done') return no(call.outcome === 'sleep' ? `${call.case.kid.name} is asleep.` : `${call.case.kid.name} is up for good.`);
    if (call.status !== 'waiting') return no('Someone is already on it.');
    if (!Array.isArray(ids) || !ids.length) return no('Pick who goes.');
    if (new Set(ids).size !== ids.length) return no('The same one twice does not help.');
    if (ids.length > call.slots) return no(['Only one fits in that room.', 'Only two fit in that room.', 'Only three fit in that room.'][call.slots - 1]);
    for (const id of ids) {
      const m = mate(id);
      if (!m) return no(byId[id] ? `${byId[id].name} is not on the watch tonight.` : 'Nobody by that name on the watch.');
      if (canGo(m)) continue;
      if (own[id].hide) return no(own[id].rest ? `${m.name} is under the bench and will not come out yet.` : `${m.name} has had enough for now.`);
      if (own[id].rest) return no(`${m.name} is still catching its breath.`);
      return no(id === 'remah' ? 'Remah is already in two places.' : `${m.name} is still out.`);
    }
    return { ok: true, why: '' };
  };

  night.send = (callId, ids) => {
    if (!night.canSend(callId, ids).ok) return [];
    const call = callOf(callId), team = ids.map(mate);
    Object.assign(call, { team: ids.slice(), status: 'coming', busy01: 0 });
    const pace = ids.includes('payung') ? Math.max(...ids.map((id) => byId[id].pace)) : 0; // Payung takes the wind with it
    const trips = team.map((m) => {
      let t01 = 0;
      if (onRoad(m)) { // Akar turns round where it is
        const p = m.places[0];
        t01 = Math.min(TUNE.short, (p.t01 * houseById[p.houseId].travel) / houseById[call.houseId].travel);
        m.places.length = 0;
      }
      const place = { callId, houseId: call.houseId, phase: 'out', t01, pace: pace || byId[m.id].pace };
      m.places.push(place);
      return place;
    });
    jobs[callId] = { trips, fingers: shadow(team).fingers, timer: 0 };
    call.fingers = jobs[callId].fingers.slice(); // what they left with, for the page to show
    refresh();
    return [{ type: 'left', callId, houseId: call.houseId, team: ids.slice() }];
  };

  // -- Potret reads a kid from the bench --
  night.canRead = (callId) => {
    const call = callOf(callId), m = mate('potret');
    if (night.over) return no('The night is over.');
    if (!m) return no('Potret is not on the watch tonight.');
    if (!call || call.status !== 'waiting') return no('Nobody to read there.');
    if (call.read) return no('Potret has read this one.');
    if (!canGo(m)) return no(own.potret.rest || own.potret.hide ? 'Potret has to rest its eyes first.' : 'Potret can only read from the bench.');
    return { ok: true, why: '' };
  };
  night.read = (callId) => {
    if (!night.canRead(callId).ok) return [];
    const call = callOf(callId);
    call.read = true;
    sit(mate('potret'), TUNE.rest);
    refresh();
    return [{ type: 'read', callId, houseId: call.houseId, team: ['potret'] }];
  };

  // -- a twist: whatever is picked is the only thing that counts --
  night.choose = (callId, i) => {
    const call = callOf(callId);
    if (!call || call.status !== 'twist' || !call.twist.options[i]) return no('Nothing to decide there.');
    call.chosen = i; call.status = 'busy';
    return { ok: true, why: '' };
  };

  // -- opening a finished job: the need, the team's shadow over it, and where the moth lands --
  night.open = (callId) => {
    const call = callOf(callId);
    if (!call || call.status !== 'ready') return null;
    const job = jobs[callId], fingers = job.fingers.slice(), need = toNeed(call.case.need).slice();
    const option = call.chosen === null ? null : call.twist.options[call.chosen];
    const only = option ? IDS.indexOf(option.fear) : null;
    if (option) need[only] = option.need;
    const test = option ? need.map((v, i) => (i === only ? v : 0)) : need;
    let u = rng(hash(seed, callId, call.case.id, 'moth'))() * sum(test), finger = 0;
    while (finger < 4 && u >= test[finger]) { u -= test[finger]; finger++; }
    const outcome = u <= fingers[finger] ? 'sleep' : 'up', slept = outcome === 'sleep';
    call.status = 'done'; call.outcome = outcome;

    const team = call.team.map(mate), shaken = [], hiding = [], xp = [];
    if (slept) {
      for (const m of team) {
        m.xp += 1;
        const up = m.xp >= TUNE.xp(m.level);
        if (up) { m.xp -= TUNE.xp(m.level); m.level += 1; m.points += 1; }
        xp.push({ id: m.id, gained: 1, level: m.level, up });
      }
    } else if (!call.team.includes('gorden')) {
      for (const m of team) {
        if (m.shaken) { own[m.id].hide = 'soon'; hiding.push(m.id); } else { m.shaken = true; shaken.push(m.id); }
        own[m.id].calm = 0;
      }
    }
    if (call.team.includes('bantal')) team.forEach((m) => { own[m.id].half = true; });
    job.trips.forEach((p) => { p.phase = 'back'; });
    const key = slept ? 'sleep' : 'fail', mine = call.team.flatMap((id) => RESULT.by[id]?.[key] || []);
    const list = mine.length && hash(seed, callId, 'own') % 2 ? mine : RESULT[key];
    const chance = coverage(test, fingers);
    lives(); refresh(); // the night itself only ends in step(), so the page can show this first
    return { outcome, need, fingers, chance, land: { finger, at: u }, only, line: kidLine(list, call, 'line'), shaken, hiding, xp };
  };

  night.train = (id, fearId) => { const r = teach(mate(id), fearId); refresh(); return r; };

  // -- the clock --
  function lives() { if (endless) night.lives = Math.max(0, plan.lives - night.calls.filter((c) => c.outcome === 'up').length); }
  function tick(s, events) {
    night.t += s;
    if (endless) {
      while (night.t >= nextAt) {
        const houseId = freeHouse(), r = draw(), slots = r < 0.55 || night.t < 20 ? 1 : r < 0.87 ? 2 : 3;
        if (houseId) events.push(addCall(anybody(slots) || anybody(1), houseId, Math.max(0.75, 1 - night.t / 1400)));
        nextAt += Math.max(7, 15 - night.t / 40) * (0.75 + draw() * 0.5);
      }
    } else {
      while (schedule.length && night.t >= schedule[0].at) {
        const houseId = freeHouse(schedule[0].houseId);
        if (!houseId) break;
        events.push(addCall(schedule.shift().kase, houseId));
      }
    }

    const slow = night.crew.some((m) => m.id === 'kipas' && m.places.length) ? 1 / TUNE.white : 1;
    for (const call of night.calls) {
      if (call.status !== 'waiting') continue;
      call.left -= s * slow;
      call.left01 = clamp(call.left / call.patience, 0, 1);
      if (call.left <= 0) {
        call.status = 'done'; call.outcome = 'up'; call.left = 0;
        events.push({ type: 'giveup', callId: call.id, houseId: call.houseId, team: [], line: kidLine(RESULT.giveup, call, 'giveup') });
      }
    }

    for (const m of night.crew) {
      const o = own[m.id];
      if (o.rest) {
        o.rest = Math.max(0, o.rest - s);
        if (o.rest < 1e-6) {
          o.rest = 0;
          if (o.hide === true) { o.hide = false; m.shaken = false; o.calm = 0; }
          events.push({ type: 'rested', team: [m.id] });
        }
      }
      if (m.shaken && !m.places.length && (o.calm += s) >= TUNE.calm) { m.shaken = false; o.calm = 0; }
      for (const p of m.places.slice()) {
        const move = (s * p.pace) / houseById[p.houseId].travel;
        if (p.phase === 'out') {
          p.t01 = Math.min(1, p.t01 + move);
          if (p.t01 >= 1) p.phase = 'there';
        } else if (p.phase === 'back') {
          p.t01 = Math.max(0, p.t01 - move);
          if (p.t01 <= 0) {
            m.places.splice(m.places.indexOf(p), 1);
            if (o.hide !== true) sit(m, o.hide ? TUNE.hide : TUNE.rest * (o.half ? TUNE.soft : 1), !!o.hide); // Remah may come home to find itself hiding
            o.half = false;
            events.push({ type: 'back', callId: p.callId, houseId: p.houseId, team: [m.id] });
          }
        }
      }
    }

    for (const call of night.calls) {
      const job = jobs[call.id], about = { callId: call.id, houseId: call.houseId, team: call.team.slice() };
      if (call.status === 'coming') {
        if (!job.trips.every((p) => p.phase === 'there')) continue; // the quick one waits at the door
        call.status = 'busy';
        events.push({ type: 'arrive', ...about });
      } else if (call.status === 'busy') {
        job.timer += s;
        call.busy01 = clamp(job.timer / TUNE.busy[call.slots - 1], 0, 1);
        if (call.twist && call.chosen === null && call.busy01 >= TUNE.twistAt) {
          call.status = 'twist';
          events.push({ type: 'twist', ...about });
        } else if (call.busy01 >= 1) {
          call.status = 'ready';
          events.push({ type: 'ready', ...about });
        }
      }
    }
    lives(); refresh();
    if (endless ? !night.lives : night.t >= night.length && !schedule.length && night.calls.every((c) => c.status === 'done')) {
      night.over = true;
      events.push({ type: 'over' });
    }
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
    const asleep = kids.filter((c) => c.outcome === 'sleep').length, share = kids.length ? asleep / kids.length : 0;
    return {
      asleep, up: kids.filter((c) => c.outcome === 'up').length, seen: kids.length, share,
      moons: endless ? TUNE.longMoons.filter((m) => asleep >= m).length : moonsFor(share),
    };
  };
  return night;
}
