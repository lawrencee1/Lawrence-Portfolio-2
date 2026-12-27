// The ride as plain rules: steering, the swaying tower, what the road does to it, what each thing changes. No screen in here.
import { RIDES, STUFF } from './stuff.js';
import { HALF, LEG, nameOf, placeAt } from './route.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const LIGHT = ['box', 'pot', 'melon', 'case', 'basket'];
/** How near the edge you must be to grab what somebody holds out there. */
export const REACH = 1.5;
/** Who helps against the road works once, then rests for so many seconds. The road stays dangerous. */
export const REST = { horn: 16, pole: 22, wreck: 22, spring: 20, rocket: 30, boat: 45, tramp: 20, lamp: 30, octo: 14, jet: 45, hens: 13, ufo: 18, monkey: 30 };
/** With these a star shortens the rest a lot, with the ones against the road only a little: the road stays dangerous. */
const SAVES = new Set(['hens', 'ufo', 'monkey', 'octo', 'jet']);
const SEAT = 0.98;                                   // where the tower starts, above the road
/** How fast you go: quicker the further you get. */
export const pace = (z) => 15 + Math.min(10, z / 185);
export const TUNE = {
  back: 5.6,          // how firmly a leaning tower comes back by itself, inside the tipping point
  damp: 0.75,         // how fast it calms down
  under: 0.12,        // what every metre of driving does to the lean: under it helps, away from it hurts
  start: 0.022,       // the short kick of pulling away
  flick: 6,           // how fast you can move before more speed stops mattering
  save: 4.3,          // how much more driving under it counts while it tips
  over: 1.4, fast: 0.38,   // how it goes over: slowly enough for a person to answer
  throw: 1.2,       // what a caught thing does to the tower
  jolt: 0.7, side: 0.05, wild: 1.7, far: 1000, top: 7, thin: 0.12, calm: 6, knock: 0.9,
};
/** The further from home, the rougher the ride: the power-ups are what keeps a giant standing out there. */
export const rough = (z) => 1 + TUNE.wild * Math.max(0, z - 250) / TUNE.far;

/** The first stretch is kinder, so there is time to find out what your finger does. */
export const ease = (z) => 0.72 + 0.28 * clamp((z - 60) / 280, 0, 1);

export class Ride {
  constructor(route, { roll = Math.random, ride = 'scooter', lesson = 0, stars = {} } = {}) {
    this.stars = stars; this.took = {}; this.caught = 0; this.backs = 0; this.great = 0;      // stars: how often you have carried a thing makes it bigger and quicker
    this.lesson = lesson;                            // so many tips wait for you until you have found out how to save them
    this.route = route; this.roll = roll; this.kind = ride; this.R = RIDES[ride];
    this.z = 0; this.speed = 0; this.t = 0;
    this.x = 0; this.vx = 0; this.ax = 0;
    this.items = []; this.uid = 0;
    this.log = [];                                   // recent sideways pushes: the top of the tower feels them later
    this.B = 0; this.Bv = 0;                         // the lean of the whole tower and how fast it changes; right is positive
    this.teeter = false; this.peak = 0; this.strain = 0; this.slideAt = 0; this.streak = 0; this.rest = {}; this.edge = 0;
    this.next = 0; this.live = []; this.events = [];
    this.phase = 'ride';                             // ride, land, done
    this.near = 0; this.saves = 0; this.lost = 0; this.air = 0; this.vy = 0; this.y = 0; this.best = 0; this.guests = 0; this.eat = 0;
    this.push = 0; this.curve = 0; this.wind = 0; this.shield = 0; this.more = [];
    this.beam = 0; this.jet = 0; this.meal = 9; this.slip = 0; this.crash = null; this.settled = 0;
    for (const id of this.R.start) this.add(id, true);
  }

  say(type, more) { this.events.push({ type, ...more }); }
  drain() { const e = this.events; this.events = []; return e; }
  has(id) { return this.items.some((i) => i.id === id); }
  /** Aboard and awake? */
  awake(id) { return !(this.rest[id] > 0) && this.has(id); }
  tire(id, s = REST[id]) { this.rest[id] = s * (1 - (SAVES.has(id) ? 0.13 : 0.05) * (this.stars[id] || 0)); }
  /** How strongly a thing does its job: each star adds a little. */
  power(id) { return this.has(id) ? 1 + 0.16 * (this.stars[id] || 0) : 0; }
  /** What a real crash knocks off: more of a taller tower. */
  cost(least) { return Math.max(1, this.items.length - Math.max(least, Math.ceil(this.items.length * 0.14))); }
  get height() { return SEAT + this.items.reduce((s, i) => s + i.h, 0); }
  get folk() { return 1 + this.items.reduce((s, i) => s + (i.folk || 0), 0) + this.guests; }

  add(id, quiet, from = 0) {
    const s = STUFF[id];
    const star = this.stars[id] || 0; if (from) { this.caught++; if (s.big) this.took[id] = (this.took[id] || 0) + 1; }
    const it = { id, uid: ++this.uid, star, h: s.h * (1 + 0.1 * star), m: s.m, folk: s.folk || 0, a: 0, v: 0, born: this.t };
    this.items.push(it);
    if (!quiet) { it.v = (this.roll() - 0.5) * 0.5; if (from) this.Bv -= from * TUNE.throw * (0.7 + 0.3 * Math.min(3, it.m)) * Math.min(1, 6 / (this.items.length + 1) + 0.35) * this.R.calm * ease(this.z); this.say('add', { id, uid: it.uid, n: this.items.length }); }
    if (from && this.lesson > 1 && this.items.length > 3 && !this.taught) { this.taught = true; this.pull = -from; }          // the very first scare comes early, on purpose
    const was = this.best; this.best = Math.max(this.best, this.height);
    for (const [m, name] of [[6, 'house'], [10, 'palm'], [15, 'tower'], [21, 'birds'], [28, 'clouds'], [38, 'moon']]) if (was < m && this.best >= m && !quiet) this.say('taller', { than: name });
    return it;
  }

  /** Where every thing in the tower is: its middle, and how far it leans. Leaning right is positive. */
  tower() {
    const n = this.items.length; let x = this.x, y = SEAT + this.y, a = this.B * 0.65;          // it bends like a banana: the top leans more than the bottom
    return this.items.map((i) => {
      a += i.a + (this.B * 0.7) / n;
      const s = Math.sin(a), c = Math.cos(a);
      const o = { x: x + s * i.h * 0.5, y: y + c * i.h * 0.5, a };
      x += s * i.h; y += c * i.h;
      o.topX = x; o.topY = y;
      return o;
    });
  }

  /** want: where across the road the finger points. */
  step(dt, want) {
    if (this.phase === 'done') return;
    this.t += dt;
    if (this.phase === 'land' || this.phase === 'over') {
      this.speed = Math.max(0, this.speed - dt * (this.phase === 'over' ? 19 : this.brake)); this.z += this.speed * dt; this.steer(dt, this.phase === 'over' ? this.x : 0); this.wind = this.curve = 0; this.sway(dt); this.fly(dt);
      if (this.speed <= 0) { const over = this.phase === 'over'; this.phase = 'done'; this.say(over ? 'ended' : 'stopped'); }
      return;
    }
    const read = this.live.find((e) => (e.type === 'stop' || e.type === 'fork') && !e.done && e.z - this.z < 46);
    const top = pace(this.z) * this.R.quick * (this.has('cement') ? 0.84 : 1), goal = this.slow > 0 ? top * 0.5 : read ? top * 0.72 : top;
    if (this.slow > 0) this.slow -= dt;
    this.speed += clamp(goal - this.speed, -15 * dt, 7 * dt);
    this.z += this.speed * dt;
    this.slip = nameOf(placeAt(this.z)) === 'rain' ? 1 : 0;
    if (this.shield > 0) this.shield -= dt;
    for (const id in this.rest) if (this.rest[id] > 0 && (this.rest[id] -= dt) <= 0 && this.has(id)) this.say('rested', { id });
    this.steer(dt, want);
    this.fly(dt);
    this.road(dt);
    if (this.phase !== 'ride') return;
    this.sway(dt);
    this.guest(dt);
    if (this.z > this.route.length - 30) { this.phase = 'land'; this.brake = 9; this.say('land', { place: placeAt(this.z) }); }
  }

  steer(dt, want) {
    const edge = HALF - 0.55 - this.R.wide, grip = this.slip ? 0.5 : 1;       // wet roads answer late and slide on
    const a = clamp((clamp(want, -edge, edge) - this.x) * 40 * grip - this.vx * 11 * (this.slip ? 0.62 : 1), -40 * grip, 40 * grip);
    this.ax = a; this.pushing = Math.abs(want) > edge && Math.abs(this.x) > edge - 0.05 ? Math.sign(want) : 0;
    this.vx += a * dt;
    this.x = clamp(this.x + this.vx * dt, -edge, edge);
    this.log.push(a); if (this.log.length > 110) this.log.shift();
  }

  fly(dt) {
    if (this.phase === 'ride' && this.y <= 0 && this.awake('jet')) { this.jet = 3.6; this.tire('jet'); this.say('jet'); }
    if (this.jet > 0) { this.jet -= dt; this.y += (3.4 - this.y) * Math.min(1, dt * 2.6); this.vy = 0; if (this.jet <= 0 || this.phase !== 'ride') { this.jet = 0; this.air = 1; this.soft = true; } return; }
    if (this.air <= 0 && this.y <= 0) return;
    this.air -= dt;
    this.vy -= (this.has('balloons') || this.soft ? 7 : 17) * dt;
    this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0; this.air = 0;
      const hard = clamp(-this.vy / 6, 0.3, 1.2) * (this.has('balloons') || this.soft ? 0.35 : 1); this.soft = false;
      this.vy = 0;
      // land straight and a tower of any height is fine; land leaning and the lean gets a shove
      const bad = clamp((this.strain || 0) - 0.18, 0, 1); this.jolt(hard * (0.14 + 1.7 * bad)); this.say('down', { hard, clean: bad < 0.12 });
    }
  }

  /** The lean at which the tower stops coming back by itself. Tall towers reach it sooner, holding things push it out. */
  get crit() {
    const hold = 0.26 * this.power('granny') + 0.34 * this.power('void') + 0.4 * this.power('elephant') + 0.02 * this.items.reduce((q, i) => q + i.star, 0) + this.items.filter((i) => i.id === 'rice').length * 0.03;
    return clamp(0.31 - this.height * 0.0062, 0.15, 0.31) * (1 + Math.min(0.8, hold)) * (2 - this.R.calm) / (1 + (rough(this.z) - 1) * TUNE.thin);
  }
  /** The lean at which everything goes. */
  get fall() { return this.crit + clamp(0.46 - this.height * 0.009, 0.26, 0.46); }

  /** Shake the tower. s about 1 is a good knock. */
  jolt(s) {
    if (this.has('mattress')) s *= 0.85;
    if (this.has('elephant')) s *= 0.8;
    const dir = Math.sign(this.B + this.Bv * 0.3) || (this.roll() < 0.5 ? -1 : 1);
    this.Bv += dir * s * TUNE.jolt * (this.z < LEG ? 0.75 : 1) * Math.min(1.6, rough(this.z)) * (0.85 + this.roll() * 0.3);
    if (s > 1.5) this.B += dir * this.crit * TUNE.knock * Math.min(1.2, s / 2.9);      // a real crash throws it halfway over at once
    this.items.forEach((i, k) => { i.v += dir * s * (0.2 + this.roll() * 0.4) * Math.min(1, 10 / this.items.length); });
  }

  sway(dt) {
    this.wobble(dt);
    if (this.phase !== 'ride') { this.B *= 1 - Math.min(1, dt * 3); this.Bv *= 1 - Math.min(1, dt * 6); this.strain = 0; this.teeter = false; return; }
        if (this.beam > 0) this.beam -= dt;
    const wild = rough(this.z), crit = this.crit, fall = this.fall, u = this.B / crit, s = Math.sign(this.B) || 1, tall = Math.min(1.5, 0.6 + this.height / 26);
    // driving: under the lean lifts it, away from it pushes it over
    const go = this.vx || 0, help = go * s > 0, firm = this.pushing && this.pushing === s ? s * 3.2 : go, vx = this.teeter && firm * s > 0 ? firm : firm / (1 + Math.abs(firm) / TUNE.flick);          // a hasty swipe does not count for everything, a rescue does
    const strong = this.has('sumo') ? 1.45 : 1;      // the sumo throws his weight after every move, for good or bad
    let f = -strong * (vx * TUNE.under * TUNE.back * 0.42 + this.ax * TUNE.start) * (this.teeter && (help || this.pushing === s) ? TUNE.save / Math.sqrt(wild) : 1) * this.R.calm * (this.teeter ? 1 : ease(this.z));
    // inside the tipping point it comes back by itself, beyond it goes over, slowly at first
    const slow = Math.min(TUNE.top, wild);
    if (Math.abs(u) < 1) f -= TUNE.back * this.B * (1 - u * u * 0.85); else f += s * Math.min(1, (Math.abs(this.B) - crit) * 5 + 0.25) * TUNE.over * slow;
    f -= (this.push + this.curve + (this.has('mill') ? 0.45 : 1) * this.wind * (this.has('balloons') ? 1.35 : 1)) * TUNE.side * tall * Math.min(1.5, wild);
    if (this.has('snake') && !this.teeter) f += Math.sin(this.t * 2.05) * 0.42 * this.R.calm;      // the snake dances, and the tower dances along
    f -= this.Bv * (TUNE.damp + 0.38 * this.power('bath') + Math.min(24, this.guests) * 0.012);
    if (this.beam > 0) f -= this.B * 30 + this.Bv * 7;
    if (this.B * this.Bv < 0 && Math.abs(u) < 0.55) f -= this.Bv * TUNE.calm;          // on its way back it loses its swing: chasing every lean never rocks it over
    if (this.pull) { if (this.teeter) this.pull = 0; else f += this.pull * 5; }
    this.Bv += f * dt;
    if (this.teeter && this.Bv * s > 0) this.Bv = s * Math.min(Math.abs(this.Bv), TUNE.fast * slow);          // never too fast for a person
    this.B += this.Bv * dt;
    if (this.shield > 0 && Math.abs(this.B) > crit * 0.7) { this.B *= 1 - Math.min(1, dt * 5); this.Bv *= 1 - Math.min(1, dt * 9); }
    const a = Math.abs(this.B), p = clamp((a - crit) / (fall - crit), 0, 1);
    this.strain = a < crit ? (0.7 * a) / crit : 0.7 + 0.3 * p;
    if (!this.teeter) { if (a > crit) { this.teeter = true; this.peak = 0; this.teeterAt = this.t; this.slideAt = this.t + 0.5; this.say('teeter', { side: s }); } else return; }
    if (this.lesson > 0 && p > 0.42) { this.B = s * (crit + 0.42 * (fall - crit)); if (this.Bv * s > 0) this.Bv = 0; }
    this.peak = Math.max(this.peak, p);
    // helpers, each after a rest
    if (p > 0.5 && this.awake('hens')) { this.Bv = -s * 0.75; this.tire('hens'); this.say('flap'); }
    else if (p > 0.3 && this.beam <= 0 && this.awake('ufo')) { this.beam = 1.5; this.tire('ufo'); this.say('beam'); }
    if (a < crit * 0.62) {                             // saved: people love a close call, and the closer the better
      this.teeter = false; this.Bv *= 0.35; this.saves++; if (this.lesson > 0) this.lesson--; const grade = this.peak > 0.72 ? 3 : this.peak > 0.34 ? 2 : 1, more = [0, 1, 2, 5][grade] * (this.has('disco') ? 3 : 1); if (this.has('seal')) this.more.push({ at: this.t + 0.3, id: LIGHT[Math.floor(this.roll() * LIGHT.length)] }); if (grade > 1) this.great++;
      this.guests = Math.min(40, this.guests + more); this.say('phew', { n: this.guests, more, grade }); return;
    }
    if (p > 0.55 && !(this.lesson > 0) && this.t > this.slideAt && this.items.length > 9 && !this.awake('monkey')) { this.slideAt = this.t + 0.4; this.Bv -= s * 0.16; this.drop(this.items.length - 1, 'slide'); }      // it comes apart from the top first
    if (p >= 1 && !(this.lesson > 0)) this.drop(1, 'lean');
  }

  /** The small wobble between the things. It is only for the eye. */
  wobble(dt) {
    const n = this.items.length, solid = this.items.findIndex((i) => i.id === 'cement'), firm = 1;
    for (let k = 0; k < n; k++) {
      const i = this.items[k]; if (k <= solid && k > solid - 8) { i.a = i.v = 0; continue; }
      const felt = this.log[this.log.length - 1 - Math.round((k * 0.02) / dt)] || 0, w = (7.5 * firm) / Math.sqrt(1 + Math.min(12, (n - k) * 0.7) * 0.15);          // the top feels a turn a moment later than the bottom
      i.v += (-w * w * i.a - 0.34 * w * i.v - felt * 0.034 * Math.min(1, 9 / n)) * dt; i.a = clamp(i.a + i.v * dt, -0.11, 0.11);
    }
  }

  /** Everything from place k up falls off. Left with almost nothing? Then the ride is over, and your things lie where you fell. */
  drop(k, why = 'lean') {
    k = Math.max(1, k);
    if (k >= this.items.length || this.phase !== 'ride') return;
    const where = this.tower(), gone = this.items.splice(k);
    const list = gone.map((i, j) => ({ ...i, at: where[k + j] }));
    const monkey = why === 'lean' ? gone.some((i) => i.id === 'monkey') : this.items.some((i) => i.id === 'monkey');
    if (monkey && !(this.rest.monkey > 0) && why !== 'slide') { this.tire('monkey'); const n = why === 'lean' ? list.length : Math.min(list.length, 3); for (let j = 0; j < n; j++) { const back = list.shift(), it = this.add(back.id, true); it.uid = back.uid; } if (why === 'lean') { this.B *= 0.2; this.Bv = 0; this.teeter = false; } this.say('caught'); }
    // the trampoline throws knocked-off things straight back up
    if (why !== 'lean' && why !== 'slide' && list.length && this.awake('tramp')) { this.tire('tramp'); list.forEach((i, j) => this.more.push({ at: this.t + 0.55 + j * 0.14, id: i.id, back: true })); this.say('bounce', { list }); return; }
    this.guests = Math.min(this.guests, Math.ceil(this.guests * (this.items.length / (this.items.length + list.length))));
    if (!list.length) return;
    if (why === 'lean') { this.B *= 0.3; this.Bv = 0; this.teeter = false; }
    this.lost += list.length; this.spillAt = this.t; (this.spilled ||= []).push(...list.map((i) => i.id));
    this.say('fall', { list, why });
    if (this.items.length <= 2) {
      this.phase = 'over'; this.crash = { z: Math.round(this.z), x: clamp(this.x, -2, 2), ids: this.spilled.slice(-22) }; this.say('over', { why });
    }
  }

  guest(dt) {
    // what fell a while ago is not part of this pile any more
    if (this.spilled && this.t - (this.spillAt || 0) > 9) this.spilled = null;
    if (this.has('void') && (this.meal -= dt) < 0) { this.meal = 8; const k = this.items.findIndex((i, n) => n > 1 && !STUFF[i.id].big); if (k > 0) { const i = this.items.splice(k, 1)[0]; this.say('eaten', { uid: i.uid, id: i.id }); } }
    if (this.has('walker') && Math.abs(this.x) > REACH && this.guests < 40 && (this.edge += dt) > 2.2) { this.edge = 0; this.guests++; this.say('guest', { n: this.guests }); }
    if (!this.has('stall')) return;
    this.eat += dt;
    if (this.eat > 5 && this.guests < 40) { this.eat = 0; this.guests++; this.say('guest', { n: this.guests }); }
  }

  // ------------------------------------------------ the road
  road(dt) {
    const { events } = this.route;
    while (this.next < events.length && events[this.next].z - this.z < 105) {
      const e = { ...events[this.next++], n: this.next };
      if (e.type === 'cable') {
        // Hangs low in the middle and high at the sides, always just right for the tower you have.
        const grow = events.filter((o) => o.z > this.z && o.z < e.z && ['toss', 'stop', 'pile'].includes(o.type)).reduce((q, o) => q + (o.type === 'pile' ? o.ids.reduce((h, i) => h + STUFF[i].h, 0) : 0.7), 0);
        const top = this.height + grow;
        e.low = Math.max(2.4, top - 1.4); e.high = top + 2.3;
      }
      if (e.type === 'branch') e.low = Math.max(2.6, this.height - 1.3);
      this.live.push(e); this.say('ahead', { e });
    }
    while (this.more.length && this.t > this.more[0].at) { const q = this.more.shift(); this.add(q.id); }
    this.curve = 0; this.wind = 0;
    for (const e of this.live) {
      const d = e.z - this.z;
      if (e.type === 'bend' && d < 0 && -d < e.len) this.curve = e.k * 7.5 * Math.sin((Math.PI * -d) / e.len);
      else if (e.type === 'wind' && d < 0 && -d < e.len) { this.wind = e.f * (7 + 4.5 * Math.sin(this.t * 2.6)) * Math.sin((Math.PI * -d) / e.len); if (!e.on) { e.on = true; this.say('wind', { f: e.f }); } }
      else if (e.type === 'truck') { e.z += e.v * dt; if ((e.moved || this.awake('horn')) && d < 34 && d > 0) { if (!e.moved) { e.moved = true; this.tire('horn'); this.say('honk'); } e.x += Math.sign(e.x) * dt * 2.6; e.x = clamp(e.x, -HALF - 1.4, HALF + 1.4); } this.bump(e, 1.05, 2.2, 'truck'); }
      else if (e.type === 'bike' || e.type === 'log') {
        if (d < 85) e.z += e.v * dt;
        if (e.type === 'bike' && (e.moved || this.awake('horn')) && d < 34 && d > 0) { if (!e.moved) { e.moved = true; this.tire('horn'); this.say('honk'); } e.x = clamp(e.x + Math.sign(e.x) * dt * 3.2, -HALF - 1.2, HALF + 1.2); }
        this.bump(e, e.type === 'log' ? 1.75 : 0.85, e.type === 'log' ? 0.6 : 1.1, e.type);
      }
      else if (e.type === 'cow') { if ((e.moved || this.awake('horn')) && d < 30 && d > 0) { if (!e.moved) { e.moved = true; this.tire('horn'); this.say('honk'); } e.x += Math.sign(e.x || 1) * dt * 3; } this.bump(e, 0.95, 1.0, 'cow'); }
      else if (e.type === 'ducks' && d < 40) {
        if (!e.moved && d < 32 && this.awake('horn')) { e.moved = true; this.tire('horn'); this.say('honk'); }
        e.walk = (e.walk ?? 0) + dt * (e.moved ? 3.4 : 1.0); e.x = e.dir * (-2.2 + e.walk); this.bump(e, 1.0, 0.5, 'ducks');
      }
      if (e.done || d > 0) continue;
      if (e.type === 'holes') { e.done = true; if (this.y < 0.15) for (const x of e.xs) if (Math.abs(x - this.x) < 0.74 + this.R.wide * 0.4) { if (this.float()) this.say('float', { x }); else if (this.dodge(e, 'hole')) break; else { this.drop(this.cost(this.z > LEG ? 2 : 1), 'hole'); this.jolt(this.has('elephant') ? 3.2 : 1.9); this.say('hole', { x }); } } }
      else if (e.type === 'toss') { if (e.side * this.x > (this.has('magnet') ? 0.2 : REACH)) { e.done = e.took2 = true; this.add(e.id, false, e.side); if (this.has('snake')) this.more.push({ at: this.t + 0.3, id: e.id }); } else { e.done = true; this.say('missed', { id: e.id }); } }
      else if (e.type === 'stop') {      // the edge you ride at decides, the middle takes nothing, the octopus takes both
        e.done = true; const near = this.x < -REACH ? 'left' : this.x > REACH ? 'right' : ''; if (!near) { this.say('missed', { big: true }); continue; }
        e.took = near; const id = e[near]; this.add(id, false, near === 'left' ? -1 : 1); if (this.has('copy') && id !== 'copy') this.more.push({ at: this.t + 0.3, id });
        if (id !== 'octo' && this.awake('octo')) { this.tire('octo'); e.both = true; this.more.push({ at: this.t + 0.35, id: e[near === 'left' ? 'right' : 'left'] }); this.say('both'); }
      }
      else if (e.type === 'fork') { e.done = true; const stay = this.x < 0; e.took = stay ? 'left' : 'right'; if (stay) { this.phase = 'land'; this.settled = e.place; this.brake = (this.speed * this.speed) / 52; this.say('land', { place: e.place }); return; } this.say('onward', { place: e.place }); }
      else if (e.type === 'pile') { e.done = true; if (Math.abs(this.x - e.x) < 1.6) { e.got = true; this.backs++; this.shield = 3.2 + e.ids.length * 0.12; e.ids.forEach((id, k) => this.more.push({ at: this.t + 0.05 + k * 0.11, id, back: true })); this.say('pile', { n: e.ids.length }); } else this.say('pilemiss'); }
      else if (e.type === 'thief') { e.done = true; if (this.jet <= 0 && e.side * this.x > -0.6 && this.items.length > 3 && !this.has('monkey') && !(this.awake('lamp') && (this.tire('lamp'), true))) { const i = this.items[this.items.length - 1]; e.took = i.id; this.items.pop(); this.lost++; this.say('stolen', { id: i.id, uid: i.uid, e }); } }
      else if (e.type === 'gate') { e.done = true; if (this.y < 2 && Math.abs(this.x - e.x) > 1.0 - this.R.wide) { if (this.dodge(e, 'gate') || this.blast()) continue; this.say('gate'); this.drop(this.cost(3), 'gate'); this.jolt(2.8); } }
      else if (e.type === 'cable' || e.type === 'branch') { e.done = true; this.overhead(e); }
      else if (e.type === 'river') { e.done = true; this.jump(e); }
    }
    this.live = this.live.filter((e) => e.z + (e.len || 0) - this.z > -30);
  }

  bump(e, r, len, what) {
    if (e.done || this.y > 0.4 || Math.abs(e.z - this.z) > len || Math.abs(e.x - this.x) > r + this.R.wide) return;
    e.done = true; if (this.dodge(e, what)) return; if (what !== 'ducks' && this.blast()) { e.blown = true; return; } this.slow = 0.7; this.speed *= 0.55;
    this.say('bump', { what, x: e.x });
    if (what !== 'ducks') this.drop(this.cost(this.z > LEG ? 3 : 2), 'bump');   // a real crash always costs what is on top
    this.jolt(what === 'ducks' ? 1.1 : 2.9);
  }

  /** The wrecking ball clears one hard thing out of the way, the spring hops over one. Then they rest. */
  dodge(e, what) {
    if (what !== 'cow' && what !== 'ducks' && what !== 'hole' && this.awake('wreck')) { this.tire('wreck'); e.blown = e.smashed = true; this.say('smash', { e, what }); return true; }
    if (what !== 'gate' && this.awake('spring')) { this.tire('spring'); this.vy = 7.4; this.air = 0.8; this.y = 0.02; this.soft = true; this.say('hop'); return true; }
    return false;
  }
  /** A bunch of balloons floats over three holes, then it is empty. */
  float() { const b = this.items.find((i) => i.id === 'balloons' && (i.left ?? 3 + i.star) > 0); if (!b) return false; b.left = (b.left ?? 3 + b.star) - 1; return true; }
  /** Fireworks blow one crash away, then rest. */
  blast() { if (!this.awake('rocket')) return false; this.tire('rocket'); this.say('blast'); return true; }

  /** Height of a cable over place x. */
  static cableAt(e, x) { const k = Math.min(1, Math.abs(x) / 2.5); return e.low + (e.high - e.low) * k * k; }

  overhead(e) {
    if (this.jet > 0) { this.say('under', { e }); return; }
    if (this.awake('pole')) { this.tire('pole'); this.say('lifted', { e }); return; }
    const hit = this.tower().findIndex((o) => o.topY > (e.type === 'cable' ? Ride.cableAt(e, o.topX) : e.side * o.topX > -0.35 ? e.low : 99) + 0.1);
    if (hit < 0) { this.say('under', { e }); return; }
    this.say('snag', { e, k: hit });
    this.drop(Math.max(1, hit, this.cost(this.z > LEG ? 2 : 1)), e.type);
    this.jolt(1.6);
  }

  jump(e) {
    if (this.jet > 0) return;
    if (this.awake('boat')) { this.tire('boat'); this.say('sail', { e }); return; }
    const far = e.len / Math.max(9, this.speed), g = this.has('balloons') ? 7 : 17;
    this.vy = (g * far) / 2 + 0.6; this.air = far; this.y = 0.01;
    this.say('jump', { e });
  }
}
