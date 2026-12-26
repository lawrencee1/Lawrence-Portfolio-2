// The ride as plain rules: steering, the swaying tower, what the road does to it, what each thing changes. No screen in here.
import { RIDES, STUFF } from './stuff.js';
import { HALF, LEG, nameOf, placeAt } from './route.js';

/** How near the edge you must be to grab what somebody holds out there. */
export const REACH = 1.55;
/** The higher you are, the bigger the things: that is how a scooter gets to space. h is in metres. */
export const growth = (h) => (1 + Math.max(0, h - TUNE.from) / TUNE.grow) ** TUNE.bend;
/** How tall a tower of h metres is drawn, so that you can still see the road. */
export const drawn = (h) => (h <= 24 ? h : 24 + 5.5 * Math.log(1 + (h - 24) / 5.5));

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const LIGHT = ['box', 'pot', 'melon', 'case', 'basket'];
const SEAT = 0.98;                                   // where the tower starts, above the road
/** How fast you go: quicker the further you get. */
export const pace = (z) => 15 + Math.min(10, z / 185);
export const TUNE = {
  back: 5.6,          // how firmly a leaning tower comes back by itself, inside the tipping point
  damp: 0.75,         // how fast it calms down
  under: 0.2,         // what every metre of driving does to the lean: under it helps, away from it hurts
  start: 0.022,       // the short kick of pulling away
  flick: 6,           // how fast you can move before more speed stops mattering
  save: 3.4,          // how much more driving under it counts while it tips
  over: 1.4, fast: 0.34,   // how it goes over: slowly enough for a person to answer
  throw: 0.85,       // what a caught thing does to the tower
  jolt: 0.36, side: 0.05, wild: 3, far: 1000, top: 7, thin: 0.12, calm: 6,
  slow: 30, heavy: 0.36,   // a tall tower swings slower and heavier: more time to answer, more to answer for
  from: 8, grow: 10, bend: 0.76, tired: 0.7, heft: 0.35, air: 0.5,
};
/** The further from home, the rougher the ride: the power-ups are what keeps a giant standing out there. */
export const rough = (z) => 1 + TUNE.wild * Math.max(0, z - 250) / TUNE.far;

/** The first stretch is kinder, so there is time to find out what your finger does. */
export const ease = (z) => 0.72 + 0.28 * clamp((z - 60) / 280, 0, 1);

/** What you grow past. */
export const SKY = [[6, 'house'], [10, 'palm'], [16, 'tower'], [26, 'birds'], [42, 'clouds'], [65, 'planes'], [100, 'space'], [160, 'sats'], [240, 'moon'], [400, 'planet'], [700, 'sun'], [1200, 'stars']];

export class Ride {
  constructor(route, { roll = Math.random, ride = 'scooter', lesson = 0 } = {}) {
    this.lesson = lesson;                            // so many tips wait for you until you have found out how to save them
    this.route = route; this.roll = roll; this.kind = ride; this.R = RIDES[ride];
    this.z = 0; this.speed = 0; this.t = 0;
    this.x = 0; this.vx = 0; this.ax = 0;
    this.items = []; this.uid = 0;
    this.log = [];                                   // recent sideways pushes: the top of the tower feels them later
    this.B = 0; this.Bv = 0;                         // the lean of the whole tower and how fast it changes; right is positive
    this.reach = 0; this.q = 1; this.teeter = false; this.peak = 0; this.strain = 0; this.slideAt = 0; this.streak = 0;
    this.next = 0; this.place = 0; this.live = []; this.events = [];
    this.phase = 'ride';                             // ride, land, done
    this.near = 0; this.saves = 0; this.lost = 0; this.air = 0; this.vy = 0; this.y = 0; this.best = 0; this.guests = 0; this.eat = 0;
    this.push = 0; this.curve = 0; this.wind = 0; this.monkeyWait = 0; this.hensWait = 0; this.shield = 0; this.more = [];
    this.boom = 0; this.beam = 0; this.beamWait = 0; this.stomp = 3; this.bounce = 0; this.hop = 0; this.ball = 0; this.jet = 0; this.jetWait = 0; this.meal = 9; this.slip = 0; this.crash = null;
    for (const id of this.R.start) this.add(id, true); this.layout(1);
  }

  say(type, more) { this.events.push({ type, ...more }); }
  drain() { const e = this.events; this.events = []; return e; }
  has(id) { return this.items.some((i) => i.id === id); }
  /** In metres, as you read it. */
  get height() { return SEAT + this.items.reduce((s, i) => s + i.h * i.g, 0); }
  /** As it is drawn and as the road meets it. */
  get tall() { return SEAT + this.items.reduce((s, i) => s + i.d, 0); }
  layout(k) { const h = this.height, q = drawn(h) / h; this.q += (q - this.q) * k; for (const i of this.items) { i.s = i.g * this.q; i.d = i.h * i.s; } }
  get folk() { return 1 + this.items.reduce((s, i) => s + (i.folk || 0), 0) + this.guests; }

  add(id, quiet, from = 0, size = 0) {
    const s = STUFF[id];
    const g = size || growth(this.height), it = { id, uid: ++this.uid, h: s.h, g, s: g * this.q, d: s.h * g * this.q, m: s.m, folk: s.folk || 0, a: 0, v: 0, born: this.t };
    this.items.push(it);
    if (!quiet) { it.v = (this.roll() - 0.5) * 0.5; if (from) this.Bv -= from * TUNE.throw * Math.min(2, rough(this.z) ** TUNE.heft) * (0.7 + 0.3 * Math.min(3, it.m)) * Math.min(1, 6 / (this.items.length + 1) + 0.35) * this.R.calm * ease(this.z); this.say('add', { id, uid: it.uid, n: this.items.length }); }
    if (from && this.lesson > 1 && this.items.length > 3 && !this.taught) { this.taught = true; this.pull = -from; }          // the very first scare comes early, on purpose
    const was = this.best; this.best = Math.max(this.best, this.height);
    for (const [m, name] of SKY) if (was < m && this.best >= m && !quiet) this.say('taller', { than: name, m });
    return it;
  }

  /** Where every thing in the tower is: its middle, and how far it leans. Leaning right is positive. */
  tower() {
    const n = this.items.length; let x = this.x, y = SEAT + this.y, a = this.B * 0.65;          // it bends like a banana: the top leans more than the bottom
    return this.items.map((i) => {
      a += i.a + (this.B * 0.7) / n;
      const s = Math.sin(a), c = Math.cos(a);
      const o = { x: x + s * i.d * 0.5, y: y + c * i.d * 0.5, a };
      x += s * i.d; y += c * i.d;
      o.topX = x; o.topY = y;
      return o;
    });
  }

  /** want: where across the road the finger points. */
  step(dt, want) {
    if (this.phase === 'done') return;
    this.t += dt; this.layout(Math.min(1, dt * 3));
    if (this.phase === 'over') {
      this.speed = Math.max(0, this.speed - dt * 19); this.z += this.speed * dt; this.steer(dt, this.x); this.wind = this.curve = 0; this.sway(dt); this.fly(dt);
      if (this.speed <= 0) { this.phase = 'done'; this.say('ended'); }
      return;
    }
    const read = this.live.find((e) => e.type === 'stop' && !e.done && e.z - this.z < 34);
    const top = pace(this.z) * this.R.quick, goal = this.slow > 0 ? top * 0.5 : read ? top * 0.85 : top;
    if (this.slow > 0) this.slow -= dt;
    if (this.boom > 0) this.boom -= dt;
    this.speed += clamp(goal - this.speed, -15 * dt, 7 * dt);
    this.z += this.speed * dt;
    this.slip = nameOf(placeAt(this.z)) === 'rain' ? 1 : 0;
    if (this.shield > 0) this.shield -= dt;
    this.steer(dt, want);
    this.fly(dt);
    this.road(dt);
    if (this.phase !== 'ride') return;
    this.sway(dt);
    this.guest(dt);
    if (placeAt(this.z) > this.place) { this.place = placeAt(this.z); this.say('place', { place: this.place }); }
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
    if (this.bounce > 0) this.bounce -= dt; if (this.hop > 0) this.hop -= dt; if (this.ball > 0) this.ball -= dt; if (this.jetWait > 0) this.jetWait -= dt;
    if (this.has('jet') && this.jetWait <= 0 && this.phase === 'ride' && this.y <= 0) { this.jet = 5.5; this.jetWait = 34; this.say('jet'); }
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
    const hold = (this.has('granny') ? 0.28 : 0) + (this.has('snake') ? 0.24 : 0) + (this.has('void') ? 0.4 : 0) + (this.has('octo') ? 0.2 : 0) + (this.has('walker') ? 0.16 : 0) + (this.has('seal') ? 0.26 : 0) + (this.has('elephant') ? 0.35 : 0) + (this.has('cement') ? 0.3 : 0) + this.items.filter((i) => i.id === 'rice').length * 0.03;
    return clamp(0.31 - this.tall * 0.0056, 0.17, 0.31) * (1 + Math.min(0.55, hold)) * (2 - this.R.calm) / (1 + (rough(this.z) - 1) * TUNE.thin) / (1 + Math.max(0, Math.log(this.height / 60)) * TUNE.air);      // above the clouds the air gets thin and the balance fine
  }
  /** The lean at which everything goes. */
  get fall() { return this.crit + clamp(0.46 - this.tall * 0.009, 0.24, 0.46); }

  /** Shake the tower. s about 1 is a good knock. */
  jolt(s) {
    if (this.has('mattress')) s *= 0.85;
    if (this.has('elephant')) s *= 0.8;
    const dir = Math.sign(this.B + this.Bv * 0.3) || (this.roll() < 0.5 ? -1 : 1);
    this.Bv += dir * s * TUNE.jolt * (this.z < LEG ? 0.75 : 1) * Math.min(1.6, rough(this.z)) * (0.85 + this.roll() * 0.3);
    this.items.forEach((i, k) => { i.v += dir * s * (0.2 + this.roll() * 0.4) * Math.min(1, 10 / this.items.length); });
  }

  sway(dt) {
    this.wobble(dt);
    if (this.phase !== 'ride') { this.B *= 1 - Math.min(1, dt * 3); this.Bv *= 1 - Math.min(1, dt * 6); this.strain = 0; this.teeter = false; return; }
    for (const q of ['hensWait', 'monkeyWait', 'beamWait', 'stomp']) if (this[q] > 0) this[q] -= dt;
    if (this.beam > 0) this.beam -= dt;
    const wild = rough(this.z), crit = this.crit, fall = this.fall, u = this.B / crit, s = Math.sign(this.B) || 1, tall = Math.min(1.5, 0.6 + this.tall / 26), real = dt, lazy = (1 + this.height / TUNE.slow) ** -TUNE.heavy;
    // driving: under the lean lifts it, away from it pushes it over
    dt *= lazy;
    // only new ground under the lean counts as a rescue: shaking your finger does not
    const go = (this.vx || 0) / Math.sqrt(lazy), under = this.x * s, edge = this.pushing && this.pushing === s, help = (go * s > 0 && under > this.reach) || edge; if (this.teeter) this.reach = Math.max(this.reach, under);
    const firm = edge ? s * 3.2 : go, vx = this.teeter && help ? firm : firm / (1 + Math.abs(firm) / TUNE.flick);          // a hasty swipe does not count for everything, a rescue does
    let f = -(vx * TUNE.under * TUNE.back * 0.42 + this.ax * TUNE.start) * (this.teeter && help ? TUNE.save / Math.sqrt(wild) : 1) * this.R.calm * (this.teeter ? 1 : ease(this.z));
    // inside the tipping point it comes back by itself, beyond it goes over, slowly at first
    const slow = (this.has('walker') ? 0.6 : 1) * (this.has('balloons') ? 0.8 : 1) * (this.has('seal') ? 0.62 : 1) * Math.min(TUNE.top, wild);
    if (Math.abs(u) < 1) f -= TUNE.back * this.B * (1 - u * u * 0.85); else f += s * Math.min(1, (Math.abs(this.B) - crit) * 5 + 0.25) * TUNE.over * slow;
    f -= (this.push + this.curve + (this.has('mill') ? 0 : this.wind * (this.has('balloons') ? 1.35 : 1))) * TUNE.side * tall * Math.min(1.5, wild);
    f -= this.Bv * (TUNE.damp + (this.has('bath') ? 0.7 : 0) + (this.has('giraffe') ? 0.9 : 0) + Math.min(24, this.guests) * 0.012);
    if (this.beam > 0) f -= this.B * 30 + this.Bv * 7;
    if (this.B * this.Bv < 0 && Math.abs(u) < 0.55) f -= this.Bv * TUNE.calm;          // on its way back it loses its swing: chasing every lean never rocks it over
    if (this.pull) { if (this.teeter) this.pull = 0; else f += this.pull * 5; }
    this.Bv += f * dt;
    if (this.teeter && this.Bv * s > 0) this.Bv = s * Math.min(Math.abs(this.Bv), TUNE.fast * slow);          // never too fast for a person
    this.B += this.Bv * dt; dt = real;
    if (this.shield > 0 && Math.abs(this.B) > crit * 0.7) { this.B *= 1 - Math.min(1, dt * 5); this.Bv *= 1 - Math.min(1, dt * 9); }
    const a = Math.abs(this.B), p = clamp((a - crit) / (fall - crit), 0, 1);
    this.strain = a < crit ? (0.7 * a) / crit : 0.7 + 0.3 * p;
    if (!this.teeter) { if (a > crit) { this.teeter = true; this.peak = 0; this.reach = this.x * s; this.teeterAt = this.t; this.slideAt = this.t + 0.5; this.say('teeter', { side: s }); } else return; }
    if (this.lesson > 0 && p > 0.42) { this.B = s * (crit + 0.42 * (fall - crit)); if (this.Bv * s > 0) this.Bv = 0; }
    this.peak = Math.max(this.peak, p);
    // helpers, each after a rest, and a longer one far from home
    const rest = Math.min(3, wild ** TUNE.tired);
    if (p > 0.5 && this.has('hens') && this.hensWait <= 0) { this.Bv = -s * 0.75; this.hensWait = 13 * rest; this.say('flap'); }
    else if (p > 0.3 && this.has('ufo') && this.beamWait <= 0 && this.beam <= 0) { this.beam = 1.5; this.beamWait = 16 * rest; this.say('beam'); }
    else if (p > 0.25 && this.has('sumo') && this.stomp <= 0) { this.B *= 0.45; this.Bv = -s * 0.2; this.stomp = 14 * rest; this.say('stomp'); }
    if (a < crit * 0.62) {                             // saved: people love a close call, and the closer the better
      this.teeter = false; this.Bv *= 0.35; this.saves++; if (this.lesson > 0) this.lesson--; const grade = this.peak > 0.72 ? 3 : this.peak > 0.34 ? 2 : 1, more = [0, 1, 2, 5][grade] * (this.has('disco') ? 3 : 1); if (grade > 1) this.great = (this.great || 0) + 1;
      this.guests = Math.min(40, this.guests + more); for (let j = 0; j < [0, 0, 1, 3][grade]; j++) this.more.push({ at: this.t + 0.25 + j * 0.2, id: LIGHT[Math.floor(this.roll() * LIGHT.length)], gift: true }); this.say('phew', { n: this.guests, more, grade }); return;
    }
    if (p > 0.55 && this.t > this.slideAt && this.items.length > 9 && !this.has('monkey')) { this.slideAt = this.t + 0.4; this.Bv -= s * 0.16; this.drop(this.items.length - 1, 'slide'); }      // it comes apart from the top first
    if (p >= 1) this.drop(1, 'lean');
  }

  /** The small wobble between the things. It is only for the eye. */
  wobble(dt) {
    const n = this.items.length, solid = this.items.findIndex((i) => i.id === 'cement'), firm = this.has('snake') ? 1.5 : 1;
    for (let k = 0; k < n; k++) {
      const i = this.items[k]; if (k <= solid && k > solid - 8) { i.a = i.v = 0; continue; }
      const felt = this.log[this.log.length - 1 - Math.round((k * 0.02) / dt)] || 0, w = (7.5 * firm) / Math.sqrt(1 + Math.min(12, (n - k) * 0.7) * 0.15);          // the top feels a turn a moment later than the bottom
      i.v += (-w * w * i.a - 0.34 * w * i.v - felt * 0.034 * Math.min(1, 9 / n)) * dt; i.a = clamp(i.a + i.v * dt, -0.09, 0.09);
    }
  }

  /** Everything from place k up falls off. Left with almost nothing? Then the ride is over, and your things lie where you fell. */
  drop(k, why = 'lean') {
    k = Math.max(1, k);
    if (k >= this.items.length || this.phase !== 'ride') return;
    const where = this.tower(), gone = this.items.splice(k);
    const list = gone.map((i, j) => ({ ...i, at: where[k + j] }));
    const monkey = why === 'lean' ? gone.some((i) => i.id === 'monkey') : this.items.some((i) => i.id === 'monkey');
    if (monkey && this.monkeyWait <= 0 && why !== 'slide') { this.monkeyWait = 22 * Math.min(3, rough(this.z) ** TUNE.tired); const n = why === 'lean' ? list.length : Math.min(list.length, 3); for (let j = 0; j < n; j++) { const back = list.shift(), it = this.add(back.id, true, 0, back.g); it.uid = back.uid; } if (why === 'lean') { this.B *= 0.2; this.Bv = 0; this.teeter = false; } this.say('caught'); }
    // the trampoline throws knocked-off things straight back up
    if (why !== 'lean' && list.length && this.has('tramp') && this.bounce <= 0) { this.bounce = 4; list.forEach((i, j) => this.more.push({ at: this.t + 0.55 + j * 0.14, id: i.id, g: i.g, back: true })); this.say('bounce', { list }); return; }
    this.guests = Math.min(this.guests, Math.ceil(this.guests * (this.items.length / (this.items.length + list.length))));
    if (!list.length) return;
    if (why === 'lean') { this.B *= 0.3; this.Bv = 0; this.teeter = false; }
    this.lost += list.length; this.spillAt = this.t; (this.spilled ||= []).push(...list.map((i) => i.id));
    this.say('fall', { list, why });
    if (this.items.length <= 2) {
      this.phase = 'over'; this.crash = { z: Math.round(this.z), x: clamp(this.x, -1, 1), ids: this.spilled.slice(-18) }; this.say('over', { why });
    }
  }

  guest(dt) {
    // what fell a while ago is not part of this pile any more
    if (this.spilled && this.t - (this.spillAt || 0) > 9) this.spilled = null;
    if (this.has('void') && (this.meal -= dt) < 0) { this.meal = 8; const k = this.items.findIndex((i, n) => n > 1 && !STUFF[i.id].big); if (k > 0) { const i = this.items.splice(k, 1)[0]; this.say('eaten', { uid: i.uid, id: i.id }); } }
    if (!this.has('stall')) return;
    this.eat += dt;
    if (this.eat > 5 && this.guests < 40) { this.eat = 0; this.guests++; this.say('guest', { n: this.guests }); }
  }

  /** Cables hang low in the middle and high at the sides, always just right for the tower you have. */
  hang(e) { const top = this.tall; if (e.type === 'cable') { e.low = Math.max(2.4, top - 1.4); e.high = top + 2.3; } else e.low = Math.max(2.6, top - 1.3); }

  // ------------------------------------------------ the road
  road(dt) {
    const { events } = this.route;
    while (this.next < events.length && events[this.next].z - this.z < 105) {
      const e = { ...events[this.next++], n: this.next };
      // nothing hangs that high: up there it becomes something on the road instead
      if ((e.type === 'cable' || e.type === 'branch') && this.tall > 22) { e.type = 'holes'; e.xs = this.roll() < 0.5 ? [-2.1, 0] : [0, 2.1]; }
      if (e.type === 'cable' || e.type === 'branch') { this.hang(e); e.low0 = e.low; }
      this.live.push(e); this.say('ahead', { e });
    }
    while (this.more.length && this.t > this.more[0].at) { const q = this.more.shift(); this.add(q.id, false, 0, q.g); }
    this.curve = 0; this.wind = 0;
    for (const e of this.live) {
      const d = e.z - this.z;
      if (e.type === 'bend' && d < 0 && -d < e.len) this.curve = e.k * 7.5 * Math.sin((Math.PI * -d) / e.len);
      else if (e.type === 'wind' && d < 0 && -d < e.len) { this.wind = e.f * (7 + 4.5 * Math.sin(this.t * 2.6)) * Math.sin((Math.PI * -d) / e.len); if (!e.on) { e.on = true; this.say('wind', { f: e.f }); } }
      else if (e.type === 'truck') { e.z += e.v * dt; if (this.has('horn') && d < 34 && d > 0) { if (!e.moved) { e.moved = true; this.say('honk'); } e.x += Math.sign(e.x) * dt * 2.6; e.x = clamp(e.x, -HALF - 1.4, HALF + 1.4); } this.bump(e, 1.05, 2.2, 'truck'); }
      else if (e.type === 'bike' || e.type === 'log') {
        if (d < 85) e.z += e.v * dt;
        if (e.type === 'bike' && this.has('horn') && d < 34 && d > 0) { if (!e.moved) { e.moved = true; this.say('honk'); } e.x = clamp(e.x + Math.sign(e.x) * dt * 3.2, -HALF - 1.2, HALF + 1.2); }
        this.bump(e, e.type === 'log' ? 1.75 : 0.85, e.type === 'log' ? 0.6 : 1.1, e.type);
      }
      else if (e.type === 'cow') { if (this.has('horn') && d < 30 && d > 0) { if (!e.moved) { e.moved = true; this.say('honk'); } e.x += Math.sign(e.x || 1) * dt * 3; } this.bump(e, 0.95, 1.0, 'cow'); }
      else if (e.type === 'ducks' && d < 40) {
        if (this.has('horn') && !e.moved && d < 32) { e.moved = true; this.say('honk'); }
        e.walk = (e.walk ?? 0) + dt * (e.moved ? 3.4 : 1.0); e.x = e.dir * (-2.2 + e.walk); this.bump(e, 1.0, 0.5, 'ducks');
      }
      if ((e.type === 'cable' || e.type === 'branch') && !e.done && d > 14) this.hang(e);
      if (e.done || d > 0) continue;
      if (e.type === 'holes') { e.done = true; if (this.y < 0.15) for (const x of e.xs) if (Math.abs(x - this.x) < 0.72) { if (this.has('balloons')) this.say('float', { x }); else if (this.dodge(e, 'hole')) break; else { this.jolt(1.7); this.say('hole', { x }); } } }
      else if (e.type === 'toss') { if (e.side * this.x > REACH || this.has('magnet')) { e.done = e.took2 = true; this.add(e.id, false, e.side); if (this.has('copy')) this.more.push({ at: this.t + 0.3, id: e.id }); } else { e.done = true; this.say('missed', { id: e.id }); } }
      else if (e.type === 'stop') {      // somebody with something big on each side: the edge you are at decides, the middle takes nothing
        e.done = true; const near = this.x < -REACH ? 'left' : this.x > REACH ? 'right' : ''; if (!near && !this.has('magnet')) { this.say('missed', { big: true }); continue; }
        e.took = near || 'left'; const id = e[e.took]; this.add(id, false, e.took === 'left' ? -1 : 1); if (this.has('copy') && id !== 'copy') this.more.push({ at: this.t + 0.3, id });
        if (this.has('magnet')) { e.both = true; this.more.push({ at: this.t + 0.35, id: e[e.took === 'left' ? 'right' : 'left'] }); }
      }
      else if (e.type === 'pile') { e.done = true; if (Math.abs(this.x - e.x) < 2.1) { e.got = true; this.shield = 3.2 + e.ids.length * 0.12; const g = growth(this.height); e.ids.forEach((id, k) => this.more.push({ at: this.t + 0.05 + k * 0.11, id, g, back: true }));      // all at one size: a boost, not a jackpot
        this.say('pile', { n: e.ids.length }); } else this.say('pilemiss'); }
      else if (e.type === 'thief') { e.done = true; if (this.jet <= 0 && e.side * this.x > -0.6 && this.items.length > 3 && !this.has('lamp') && !this.has('monkey')) { const i = this.items[this.items.length - 1]; e.took = i.id; this.items.pop(); this.lost++; this.say('stolen', { id: i.id, uid: i.uid, e }); } }
      else if (e.type === 'gate') { e.done = true; if (this.y < 2 && Math.abs(this.x - e.x) > 1.0 - this.R.wide) { if (this.dodge(e, 'gate') || this.blast()) continue; this.say('gate'); this.drop(this.items.length - 1, 'gate'); this.jolt(2.4); } }
      else if (e.type === 'cable' || e.type === 'branch') { e.done = true; this.overhead(e); }
      else if (e.type === 'river') { e.done = true; this.jump(e); }
    }
    this.live = this.live.filter((e) => e.z + (e.len || 0) - this.z > -30);
  }

  bump(e, r, len, what) {
    if (e.done || this.y > 0.4 || Math.abs(e.z - this.z) > len || Math.abs(e.x - this.x) > r + this.R.wide) return;
    e.done = true; if (this.dodge(e, what)) return; if (what !== 'ducks' && this.blast()) { e.blown = true; return; } this.slow = 0.7; this.speed *= 0.55;
    this.say('bump', { what, x: e.x });
    if (what !== 'ducks') this.drop(Math.max(1, this.items.length - (this.z > LEG ? 2 : 1)), 'bump');   // a real crash always costs what is on top
    this.jolt(what === 'ducks' ? 1.1 : 2.6);
  }

  /** The wrecking ball clears hard things out of the way, the spring hops over them. */
  dodge(e, what) {
    if (this.has('wreck') && this.ball <= 0 && what !== 'cow' && what !== 'ducks') { this.ball = 2.2; e.blown = e.smashed = true; this.say('smash', { e, what }); return true; }
    if (this.has('spring') && this.hop <= 0 && what !== 'gate') { this.hop = 1.6; this.vy = 7.4; this.air = 0.8; this.y = 0.02; this.soft = true; this.say('hop'); return true; }
    return false;
  }

  /** Fireworks blow one crash away, then need twenty seconds. */
  blast() { if (!this.has('rocket') || this.boom > 0) return false; this.boom = 20; this.say('blast'); return true; }

  /** Height of a cable over place x. */
  static cableAt(e, x) { const k = Math.min(1, Math.abs(x) / 2.5); return e.low + (e.high - e.low) * k * k; }

  overhead(e) {
    if (this.jet > 0) { this.say('under', { e }); return; }
    if (this.has('pole')) { this.say('lifted', { e }); return; }
    const hit = this.tower().findIndex((o) => o.topY > (e.type === 'cable' ? Ride.cableAt(e, o.topX) : e.side * o.topX > -0.35 ? e.low : 99) + 0.1);
    if (hit < 0) { this.say('under', { e }); return; }
    this.say('snag', { e, k: hit });
    this.drop(Math.max(1, hit, this.items.length - (this.z > LEG ? 2 : 1)), e.type);
    this.jolt(1.6);
  }

  jump(e) {
    if (this.jet > 0) return;
    if (this.has('boat')) { this.say('sail', { e }); return; }
    const far = e.len / Math.max(9, this.speed), g = this.has('balloons') ? 7 : 17;
    this.vy = (g * far) / 2 + 0.6; this.air = far; this.y = 0.01;
    this.say('jump', { e });
  }
}
