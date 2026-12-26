// The ride as plain rules: steering, the swaying tower, what the road does to it, what each thing changes. No screen in here.
import { RIDES, STUFF } from './stuff.js';
import { HALF, LEG, nameOf, placeAt } from './route.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const SEAT = 0.98;                                   // where the tower starts, above the road
/** How fast you go: quicker the further you get. */
export const pace = (z) => 15 + Math.min(10, z / 185);
export const TUNE = { damp: 0.13, felt: 0.066, limit: 0.21, stiff: 8.6, soft: 0.15, side: 0.09, jolt: 1.6 };

export class Ride {
  constructor(route, { roll = Math.random, ride = 'scooter' } = {}) {
    this.route = route; this.roll = roll; this.kind = ride; this.R = RIDES[ride];
    this.z = 0; this.speed = 0; this.t = 0;
    this.x = 0; this.vx = 0; this.ax = 0;
    this.items = []; this.uid = 0;
    this.log = [];                                   // recent sideways pushes: the top of the tower feels them later
    this.next = 0; this.live = []; this.events = [];
    this.phase = 'ride';                             // ride, land, done
    this.near = 0; this.saves = 0; this.lost = 0; this.air = 0; this.vy = 0; this.y = 0; this.best = 0; this.guests = 0; this.eat = 0;
    this.push = 0; this.curve = 0; this.wind = 0; this.monkeyWait = 0; this.hensWait = 0; this.shield = 0; this.more = [];
    this.boom = 0; this.slip = 0; this.crash = null; this.settled = 0;
    for (const id of this.R.start) this.add(id, true);
  }

  say(type, more) { this.events.push({ type, ...more }); }
  drain() { const e = this.events; this.events = []; return e; }
  has(id) { return this.items.some((i) => i.id === id); }
  get height() { return SEAT + this.items.reduce((s, i) => s + i.h, 0); }
  get folk() { return 1 + this.items.reduce((s, i) => s + (i.folk || 0), 0) + this.guests; }

  add(id, quiet) {
    const s = STUFF[id];
    const it = { id, uid: ++this.uid, h: s.h, m: s.m, folk: s.folk || 0, a: 0, v: 0, born: this.t };
    this.items.push(it);
    if (!quiet) { it.v = (this.roll() - 0.5) * 0.5; this.say('add', { id, uid: it.uid, n: this.items.length }); }
    const was = this.best; this.best = Math.max(this.best, this.height);
    for (const [m, name] of [[6, 'house'], [10, 'palm'], [15, 'tower'], [21, 'birds'], [28, 'clouds'], [38, 'moon']]) if (was < m && this.best >= m && !quiet) this.say('taller', { than: name });
    return it;
  }

  /** Where every thing in the tower is: its middle, and how far it leans. Leaning right is positive. */
  tower() {
    let x = this.x, y = SEAT + this.y, a = clamp(-this.vx * 0.035, -0.2, 0.2);
    return this.items.map((i) => {
      a += i.a;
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
      this.speed = Math.max(0, this.speed - dt * (this.phase === 'over' ? 13 : this.brake)); this.z += this.speed * dt; this.steer(dt, this.phase === 'over' ? this.x : 0); this.wind = this.curve = 0; this.sway(dt); this.fly(dt);
      if (this.speed <= 0) { const over = this.phase === 'over'; this.phase = 'done'; this.say(over ? 'ended' : 'stopped'); }
      return;
    }
    const read = this.live.find((e) => (e.type === 'stop' || e.type === 'fork') && !e.done && e.z - this.z < 46);
    const top = pace(this.z) * this.R.quick, goal = this.slow > 0 ? top * 0.5 : read ? top * 0.72 : top;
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
    if (this.z > this.route.length - 30) { this.phase = 'land'; this.brake = 9; this.say('land', { place: placeAt(this.z) }); }
  }

  steer(dt, want) {
    const edge = HALF - 0.55 - this.R.wide, grip = this.slip ? 0.5 : 1;       // wet roads answer late and slide on
    const a = clamp((clamp(want, -edge, edge) - this.x) * 40 * grip - this.vx * 11 * (this.slip ? 0.62 : 1), -40 * grip, 40 * grip);
    this.ax = a;
    this.vx += a * dt;
    this.x = clamp(this.x + this.vx * dt, -edge, edge);
    this.log.push(a); if (this.log.length > 60) this.log.shift();
  }

  fly(dt) {
    if (this.air <= 0 && this.y <= 0) return;
    this.air -= dt;
    this.vy -= (this.has('balloons') ? 7 : 17) * dt;
    this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0; this.air = 0;
      const hard = clamp(-this.vy / 6, 0.3, 1.2) * (this.has('balloons') ? 0.35 : 1);
      this.vy = 0;
      this.jolt(hard * 0.75); this.say('down', { hard });
    }
  }

  /** Shake the tower. s about 1 is a good knock. */
  jolt(s) {
    s *= (1 + 0.9 * Math.max(0, 1 - this.items.length / 12)) * (this.z < LEG ? 0.78 : 1);          // short towers feel it just as much
    if (this.has('mattress')) s *= 0.7;
    const lean = Math.sign(this.items.reduce((q, i) => q + i.a, 0)) || (this.roll() < 0.5 ? -1 : 1);
    this.items.forEach((i, k) => { i.v += lean * s * TUNE.jolt * (0.5 + this.roll() * 0.5) * (0.32 + 0.5 * (k / Math.max(4, this.items.length))); });
  }

  sway(dt) {
    const n = this.items.length;
    let above = 0;                                   // how much tower stands on each joint
    const load = new Array(n);
    for (let k = n - 1; k >= 0; k--) { above += this.items[k].h; load[k] = above; }
    const rice = this.items.filter((i) => i.id === 'rice').length, bath = this.has('bath'), granny = this.has('granny'), jumbo = this.items.findIndex((i) => i.id === 'elephant');
    const live = (1 + 0.85 * Math.max(0, 1 - n / 11)) * this.R.calm;          // short towers wobble like tall ones, so the fun starts at once
    const damp = TUNE.damp + (bath ? 0.13 : 0) + this.guests * 0.006, firm = 1 + rice * 0.05;
    const limit = TUNE.limit * (granny ? 1.32 : 1);
    const side = this.push + this.curve + (this.has('mill') ? 0 : this.wind * (this.has('balloons') ? 1.35 : 1));
    let lean = 0, worst = 0, at = -1;
    for (let k = 0; k < n; k++) {
      const i = this.items[k];
      const felt = this.log[Math.max(0, this.log.length - 1 - Math.round(k * 1.6))] || 0;
      const w = ((TUNE.stiff * firm) / Math.sqrt(1 + Math.min(15, load[k]) * TUNE.soft)) * (k < jumbo ? 1.45 : 1);
      lean += i.a;
      const force = -w * w * i.a - 2 * damp * w * i.v - felt * TUNE.felt * live - side * TUNE.side * live * (0.6 + (0.8 * k) / n) + lean * 1.5;
      i.v += force * dt; i.a += i.v * dt;
      const r = Math.abs(i.a) / limit;
      if (r > worst) { worst = r; at = k; }
    }
    const tip = Math.abs(lean) / (granny ? 1.05 : 0.85);
    if (tip > worst) { worst = tip; at = Math.max(1, Math.floor(n * 0.6)); }
    this.strain = worst;
    if (this.hensWait > 0) this.hensWait -= dt;
    if (this.monkeyWait > 0) this.monkeyWait -= dt;
    if (worst > 0.86 && this.has('hens') && this.hensWait <= 0) {
      for (const i of this.items) { i.v *= -0.25; i.a *= 0.8; }
      this.hensWait = 7; this.say('flap');
    }
    if (worst > 0.72) this.near = 0.25; else if (this.near > 0) { this.near -= dt; if (this.near <= 0 && worst < 0.6) { this.saves++; this.guests = Math.min(24, this.guests + 1); this.say('phew', { n: this.guests }); } }     // people love a close call: somebody jumps on
    if (worst > 1) { if (this.shield > 0 || this.phase !== 'ride') for (const i of this.items) { i.a *= 0.96; i.v *= 0.9; } else this.drop(1, 'lean'); }   // it tips: everything goes
  }

  /** Everything from place k up falls off. Left with almost nothing? Then the ride is over, and your things lie where you fell. */
  drop(k, why = 'lean') {
    k = Math.max(1, k);
    if (k >= this.items.length || this.phase !== 'ride') return;
    const where = this.tower(), gone = this.items.splice(k);
    const list = gone.map((i, j) => ({ ...i, at: where[k + j] }));
    const monkey = why === 'lean' ? gone.some((i) => i.id === 'monkey') : this.items.some((i) => i.id === 'monkey');
    if (monkey && this.monkeyWait <= 0) { this.monkeyWait = 14; const n = why === 'lean' ? list.length : Math.min(list.length, 3); for (let j = 0; j < n; j++) { const back = list.shift(), it = this.add(back.id, true); it.uid = back.uid; } this.say('caught'); }
    this.guests = Math.min(this.guests, Math.ceil(this.guests * (this.items.length / (this.items.length + list.length))));
    for (const i of this.items) { i.v *= 0.2; i.a *= 0.4; }
    this.shield = Math.max(this.shield, why === 'lean' ? 1.3 : 0.12); this.near = 0;
    if (!list.length) return;
    this.lost += list.length; this.spillAt = this.t; (this.spilled ||= []).push(...list.map((i) => i.id));
    this.say('fall', { list, why });
    if (this.items.length <= 2) {
      this.phase = 'over'; this.crash = { z: Math.round(this.z), x: clamp(this.x, -2, 2), ids: this.spilled.slice(-22) }; this.say('over', { why });
    }
  }

  guest(dt) {
    // what fell a while ago is not part of this pile any more
    if (this.spilled && this.t - (this.spillAt || 0) > 9) this.spilled = null;
    if (!this.has('stall')) return;
    this.eat += dt;
    if (this.eat > 5 && this.guests < 24) { this.eat = 0; this.guests++; this.say('guest', { n: this.guests }); }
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
      if (e.done || d > 0) continue;
      if (e.type === 'holes') { e.done = true; if (this.y < 0.15) for (const x of e.xs) if (Math.abs(x - this.x) < 0.72) { if (this.has('balloons')) this.say('float', { x }); else { this.jolt(2.0); this.say('hole', { x }); } } }
      else if (e.type === 'toss') { if (e.side * this.x > -0.5 || this.has('magnet')) { e.done = e.took2 = true; this.add(e.id); } else { e.done = true; this.say('missed', { id: e.id }); } }
      else if (e.type === 'stop') { e.done = true; e.took = this.x < 0 ? 'left' : 'right'; this.add(e[e.took]); if (this.has('magnet')) { e.both = true; this.more.push({ at: this.t + 0.35, id: e[e.took === 'left' ? 'right' : 'left'] }); } }
      else if (e.type === 'fork') { e.done = true; const stay = this.x < 0; e.took = stay ? 'left' : 'right'; if (stay) { this.phase = 'land'; this.settled = e.place; this.brake = (this.speed * this.speed) / 52; this.say('land', { place: e.place }); return; } this.say('onward', { place: e.place }); }
      else if (e.type === 'pile') { e.done = true; if (Math.abs(this.x - e.x) < 1.6) { e.got = true; this.shield = 3.2 + e.ids.length * 0.12; e.ids.forEach((id, k) => this.more.push({ at: this.t + 0.05 + k * 0.11, id, back: true })); this.say('pile', { n: e.ids.length }); } else this.say('pilemiss'); }
      else if (e.type === 'thief') { e.done = true; if (e.side * this.x > -0.6 && this.items.length > 3 && !this.has('lamp') && !this.has('monkey')) { const i = this.items[this.items.length - 1]; e.took = i.id; this.items.pop(); this.lost++; this.say('stolen', { id: i.id, uid: i.uid, e }); } }
      else if (e.type === 'gate') { e.done = true; if (Math.abs(this.x - e.x) > 1.0 - this.R.wide) { if (this.blast()) continue; this.say('gate'); this.drop(this.items.length - 1, 'gate'); this.jolt(3.6); } }
      else if (e.type === 'cable' || e.type === 'branch') { e.done = true; this.overhead(e); }
      else if (e.type === 'river') { e.done = true; this.jump(e); }
    }
    this.live = this.live.filter((e) => e.z + (e.len || 0) - this.z > -30);
  }

  bump(e, r, len, what) {
    if (e.done || this.y > 0.4 || Math.abs(e.z - this.z) > len || Math.abs(e.x - this.x) > r + this.R.wide) return;
    e.done = true; if (what !== 'ducks' && this.blast()) { e.blown = true; return; } this.slow = 0.7; this.speed *= 0.55;
    this.say('bump', { what, x: e.x });
    if (what !== 'ducks') this.drop(Math.max(1, this.items.length - (this.z > LEG ? 2 : 1)), 'bump');   // a real crash always costs what is on top
    this.jolt(what === 'ducks' ? 0.8 : 4.0);
  }

  /** Fireworks blow one crash away, then need twenty seconds. */
  blast() { if (!this.has('rocket') || this.boom > 0) return false; this.boom = 20; this.say('blast'); return true; }

  /** Height of a cable over place x. */
  static cableAt(e, x) { const k = Math.min(1, Math.abs(x) / 2.5); return e.low + (e.high - e.low) * k * k; }

  overhead(e) {
    if (this.has('pole')) { this.say('lifted', { e }); return; }
    const hit = this.tower().findIndex((o) => o.topY > (e.type === 'cable' ? Ride.cableAt(e, o.topX) : e.side * o.topX > -0.35 ? e.low : 99) + 0.1);
    if (hit < 0) { this.say('under', { e }); return; }
    this.say('snag', { e, k: hit });
    this.drop(Math.max(1, hit, this.items.length - (this.z > LEG ? 2 : 1)), e.type);
    this.jolt(1.6);
  }

  jump(e) {
    if (this.has('boat')) { this.say('sail', { e }); return; }
    const far = e.len / Math.max(9, this.speed), g = this.has('balloons') ? 7 : 17;
    this.vy = (g * far) / 2 + 0.6; this.air = far; this.y = 0.01;
    this.say('jump', { e });
  }
}
