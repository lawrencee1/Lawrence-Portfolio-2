// The ride as plain rules: steering, the swaying tower, what the road does to it, what each thing changes. No screen in here.
import { STUFF } from './stuff.js';
import { HALF } from './route.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const SEAT = 0.98;                                   // where the tower starts, above the road
export const CRUISE = 13;
export const TUNE = { damp: 0.13, felt: 0.088, limit: 0.21, stiff: 8.6, soft: 0.15, side: 0.09, jolt: 1.5 };

export class Ride {
  constructor(route, { roll = Math.random } = {}) {
    this.route = route; this.roll = roll;
    this.z = 0; this.speed = 0; this.t = 0;
    this.x = 0; this.vx = 0; this.ax = 0;
    this.items = []; this.uid = 0;
    this.log = [];                                   // recent sideways pushes: the top of the tower feels them later
    this.next = 0; this.live = []; this.events = [];
    this.phase = 'ride';                             // ride, land, done
    this.near = 0; this.saves = 0; this.lost = 0; this.air = 0; this.vy = 0; this.y = 0; this.best = 0; this.guests = 0; this.eat = 0;
    this.push = 0; this.curve = 0; this.wind = 0; this.monkeyWait = 0; this.hensWait = 0; this.shield = 0; this.more = [];
    this.add('rice', true);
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
    for (const [m, name] of [[5, 'house'], [8.5, 'palm'], [12, 'tower'], [15.5, 'birds']]) if (was < m && this.best >= m && !quiet) this.say('taller', { than: name });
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
    if (this.phase === 'land') { this.speed = Math.max(0, this.speed - dt * 6.5); this.z += this.speed * dt; this.steer(dt, 0); this.sway(dt); if (this.speed <= 0) { this.phase = 'done'; this.say('stopped'); } return; }
    const stopAhead = this.live.find((e) => e.type === 'stop' && !e.done && e.z - this.z < 44);
    const goal = this.slow > 0 ? 6 : stopAhead ? 10 : CRUISE;
    if (this.slow > 0) this.slow -= dt;
    this.speed += clamp(goal - this.speed, -14 * dt, 6 * dt);
    this.z += this.speed * dt;
    if (this.shield > 0) this.shield -= dt;
    this.steer(dt, want);
    this.fly(dt);
    this.road(dt);
    this.sway(dt);
    this.guest(dt);
    if (this.z > this.route.length) { this.phase = 'land'; this.say('land'); }
  }

  steer(dt, want) {
    const edge = HALF - 0.55;
    const a = clamp((clamp(want, -edge, edge) - this.x) * 34 - this.vx * 10.5, -34, 34);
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
    if (this.has('mattress')) s *= 0.55;
    const lean = Math.sign(this.items.reduce((q, i) => q + i.a, 0)) || (this.roll() < 0.5 ? -1 : 1);
    this.items.forEach((i, k) => { i.v += lean * s * TUNE.jolt * (0.5 + this.roll() * 0.5) * (0.32 + 0.5 * (k / Math.max(4, this.items.length))); });
  }

  sway(dt) {
    const n = this.items.length;
    let above = 0;                                   // how much tower stands on each joint
    const load = new Array(n);
    for (let k = n - 1; k >= 0; k--) { above += this.items[k].h; load[k] = above; }
    const rice = this.items.filter((i) => i.id === 'rice').length, bath = this.has('bath'), granny = this.has('granny');
    const damp = TUNE.damp + (bath ? 0.13 : 0) + this.guests * 0.006, firm = 1 + rice * 0.05;
    const limit = TUNE.limit * (granny ? 1.32 : 1);
    const side = this.push + this.curve + this.wind * (this.has('balloons') ? 1.35 : 1);
    let lean = 0, worst = 0, at = -1;
    for (let k = 0; k < n; k++) {
      const i = this.items[k];
      const felt = this.log[Math.max(0, this.log.length - 1 - Math.round(k * 1.6))] || 0;
      const w = (TUNE.stiff * firm) / Math.sqrt(1 + load[k] * TUNE.soft);
      lean += i.a;
      const force = -w * w * i.a - 2 * damp * w * i.v - felt * TUNE.felt - side * TUNE.side * (0.6 + (0.8 * k) / n) + lean * 1.5;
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
    if (worst > 0.72) this.near = 0.25; else if (this.near > 0) { this.near -= dt; if (this.near <= 0 && worst < 0.6) { this.saves++; this.say('phew'); } }
    if (worst > 1) { if (this.shield > 0) for (const i of this.items) { i.a *= 0.96; i.v *= 0.9; } else this.drop(Math.max(at, Math.ceil(n * 0.72)));   // only the top comes down, never the whole ride
    }
  }

  /** Everything from place k up falls off. The first sack never does. */
  drop(k, why = 'lean') {
    k = Math.max(1, k);
    if (k >= this.items.length) return;
    const where = this.tower(), gone = this.items.splice(k);
    const list = gone.map((i, j) => ({ ...i, at: where[k + j] }));
    const monkey = gone.some((i) => i.id === 'monkey') ? null : this.items.find((i) => i.id === 'monkey');
    if (monkey && this.monkeyWait <= 0) {
      const back = list.shift(); this.monkeyWait = 16;
      const it = this.add(back.id, true); it.uid = back.uid; this.say('caught', { id: back.id, uid: back.uid });
    }
    if (gone.some((i) => i.folk)) this.guests = Math.min(this.guests, this.has('stall') ? 6 : 2);
    for (const i of this.items) { i.v *= 0.2; i.a *= 0.4; }
    this.shield = 1.6; this.near = 0;
    if (list.length) { this.lost += list.length; this.say('fall', { list, why }); }
  }

  guest(dt) {
    if (!this.has('stall')) return;
    this.eat += dt;
    if (this.eat > 6.5 && this.guests < 9) { this.eat = 0; this.guests++; this.say('guest', { n: this.guests }); }
  }

  // ------------------------------------------------ the road
  road(dt) {
    const { events } = this.route;
    while (this.next < events.length && events[this.next].z - this.z < 95) {
      const e = { ...events[this.next++], n: this.next };
      if (e.type === 'cable') {
        // Hangs low in the middle and high at the sides, always just right for the tower you have.
        const grow = events.filter((o) => o.z > this.z && o.z < e.z && (o.type === 'toss' || o.type === 'stop')).length * 0.7;
        const top = this.height + grow;
        e.low = Math.max(2.6, top - 1.5); e.high = top + 1.5;
      }
      if (e.type === 'branch') e.low = Math.max(2.6, this.height - 1.3);
      this.live.push(e); this.say('ahead', { e });
    }
    // running behind? then people are extra generous
    if (this.more.length && this.t > this.more[0].at) this.add(this.more.shift().id);
    this.curve = 0; this.wind = 0;
    for (const e of this.live) {
      const d = e.z - this.z;
      if (e.type === 'bend' && d < 0 && -d < e.len) this.curve = e.k * 6.5 * Math.sin((Math.PI * -d) / e.len);
      else if (e.type === 'wind' && d < 0 && -d < e.len) { this.wind = e.f * (6 + 4 * Math.sin(this.t * 2.6)) * Math.sin((Math.PI * -d) / e.len); if (!e.on) { e.on = true; this.say('wind', { f: e.f }); } }
      else if (e.type === 'truck') { e.z += e.v * dt; if (this.has('horn') && d < 34 && d > 0) { if (!e.moved) { e.moved = true; this.say('honk'); } e.x += Math.sign(e.x) * dt * 2.6; e.x = clamp(e.x, -HALF - 1.4, HALF + 1.4); } this.bump(e, 1.05, 2.2, 'truck'); }
      else if (e.type === 'cow') { if (this.has('horn') && d < 30 && d > 0) { if (!e.moved) { e.moved = true; this.say('honk'); } e.x += Math.sign(e.x || 1) * dt * 3; } this.bump(e, 0.95, 1.0, 'cow'); }
      else if (e.type === 'ducks' && d < 40) {
        if (this.has('horn') && !e.moved && d < 32) { e.moved = true; this.say('honk'); }
        e.walk = (e.walk ?? 0) + dt * (e.moved ? 3.4 : 1.0); e.x = e.dir * (-2.2 + e.walk); this.bump(e, 1.0, 0.5, 'ducks');
      }
      if (e.done || d > 0) continue;
      if (e.type === 'holes') { e.done = true; if (this.y < 0.15) for (const x of e.xs) if (Math.abs(x - this.x) < 0.72) { if (this.has('balloons')) this.say('float', { x }); else { this.jolt(1.0); this.say('hole', { x }); } } }
      else if (e.type === 'toss') { if (e.side * this.x > -0.5) { e.done = e.took2 = true; this.add(e.id); if (this.items.length < 3 + this.z / 260) this.more.push({ at: this.t + 0.4, id: e.id === 'box' ? 'pot' : 'box' }); } else { e.done = true; this.say('missed', { id: e.id }); } }
      else if (e.type === 'stop') { e.done = true; e.took = this.x < 0 ? 'left' : 'right'; this.add(e[e.took]); }
      else if (e.type === 'gate') { e.done = true; if (Math.abs(this.x - e.x) > 0.95) { this.say('gate'); this.drop(this.items.length - 1, 'gate'); this.jolt(1.0); } }
      else if (e.type === 'cable' || e.type === 'branch') { e.done = true; this.overhead(e); }
      else if (e.type === 'river') { e.done = true; this.jump(e); }
    }
    this.live = this.live.filter((e) => e.z + (e.len || 0) - this.z > -30);
  }

  bump(e, r, len, what) {
    if (e.done || this.y > 0.4 || Math.abs(e.z - this.z) > len || Math.abs(e.x - this.x) > r) return;
    e.done = true; this.slow = 0.7; this.speed *= 0.55;
    this.say('bump', { what, x: e.x });
    if (what !== 'ducks') this.drop(this.items.length - 1, 'bump');            // a real crash always costs the top thing
    this.jolt(what === 'ducks' ? 0.9 : 1.1);
  }

  /** Height of a cable over place x. */
  static cableAt(e, x) { const k = Math.min(1, Math.abs(x) / 2.5); return e.low + (e.high - e.low) * k * k; }

  overhead(e) {
    if (this.has('pole')) { this.say('lifted', { e }); return; }
    const hit = this.tower().findIndex((o) => o.topY > (e.type === 'cable' ? Ride.cableAt(e, o.topX) : e.side * o.topX > -0.35 ? e.low : 99) + 0.1);
    if (hit < 0) { this.say('under', { e }); return; }
    this.say('snag', { e, k: hit });
    this.drop(Math.max(hit, this.items.length - 1), e.type);
    this.jolt(0.45);
  }

  jump(e) {
    if (this.has('boat')) { this.say('sail', { e }); return; }
    const far = e.len / Math.max(9, this.speed), g = this.has('balloons') ? 7 : 17;
    this.vy = (g * far) / 2 + 0.6; this.air = far; this.y = 0.01;
    this.say('jump', { e });
  }
}
