// Easy mode: the bike finds its own way through the streets, keeps left, slows for corners and people, and picks a new turn at every junction.
// Steer left or right before a junction to choose the turn, hold the pedal to go faster, brake to stop and look around.
import { FLAG } from '../world.js';
import { clamp, wrap } from './physics.js';
const STEP = 1.5, LINES = [0, .45, .9, 1.4, 2, 2.6, -.4, -.8];
export class Auto {
  constructor(ctx, walls) { this.ctx = ctx; this.W = ctx.world; this.walls = walls; this.seen = new Map(); this.plan = null; this.wish = 0; this.shift = 0; this.wait = 0; this.tick = 0; this.turn = null; this.rand = 12345; const W = this.W, m = 40; /* streets that run off the edge of the map */ this.rim = new Set(W.edges.filter(e => { for (let i = 0; i < e.n; i++) if (!W.inWorld(e.P[i * 3], e.P[i * 3 + 2], m)) return true; return false; }).map(e => e.id)); this._core(); }
  _r() { this.rand = Math.imul(this.rand ^ this.rand >>> 15, 0x2c1b3c6d) + 0x297a2d39 | 0; return (this.rand >>> 0) / 4294967296; }
  ok(e) { return !e.shut && !this.rim.has(e.id) && e.cls !== 11 && !(e.flags & FLAG.tunnel) && (e.cls <= 8 || e.cls === 12 || (e.w >= 1.5 && e.len > 25)) && e.len > .5; }
  /** Streets that lead somewhere: take away dead ends again and again until none is left. */
  _core() { const W = this.W, deg = W.nodeEdges.map(l => l.filter(e => this.ok(e)).length), out = this.dead = new Set(), q = []; for (let i = 0; i < deg.length; i++) if (deg[i] === 1) q.push(i); while (q.length) { const n = q.pop(); if (deg[n] !== 1) continue; const e = W.nodeEdges[n].find(e => this.ok(e) && !out.has(e.id)); if (!e) continue; out.add(e.id); deg[n]--; const m = e.a === n ? e.b : e.a; if (--deg[m] === 1) q.push(m); } }
  start(ride) { const W = this.W, any = { skip: e => !this.ok(e) }, near = max => W.nearestRoad(ride.x, ride.z, max, { skip: e => !this.ok(e) || this.dead.has(e.id) }), r = near(3) || W.nearestRoad(ride.x, ride.z, 6, any) /* in a dead end: ride out of it */ || near(60) || W.nearestRoad(ride.x, ride.z, 900, any); if (!r) return false; const d = Math.sin(ride.h) * r.dirx + Math.cos(ride.h) * r.dirz >= 0 ? 1 : -1; this.plan = []; this.raw = []; this.i = 0; this.shift = 0; this._add(r.e, d, r.s); this._grow(); return true; }
  stop() { this.plan = null; this.turn = null; }
  _add(e, dir, from) { const s0 = from ?? (dir > 0 ? 0 : e.len), L = dir > 0 ? e.len - s0 : s0, n = Math.max(1, Math.round(L / STEP)), k = this.plan.length; this.plan.push({ e, dir, at: this.raw.length }); for (let i = k ? 1 : 0; i <= n; i++) { const p = this.W.along(e, s0 + dir * L * i / n); this.raw.push({ x: p.x, z: p.z, w: e.w, k }); } }
  _next(node, e, dir) {
    const p = this.W.along(e, dir > 0 ? e.len : 0), hx = p.dx * dir, hz = p.dz * dir; let best = null, bs = -1; const opts = [];
    for (const n of this.W.nodeEdges[node]) { if (n === e || !this.ok(n)) continue; const d = n.a === node ? 1 : -1, q = this.W.along(n, d > 0 ? 0 : n.len), dx = q.dx * d, dz = q.dz * d, dot = dx * hx + dz * hz, right = hx * dz - hz * dx; opts.push({ e: n, dir: d, right, dot }); // right > 0: turns right
      let s = (n.cls <= 5 ? 1 : n.cls === 6 ? .35 : n.cls === 12 ? .8 : .3) * (.35 + .65 * (dot + 1) / 2) / (1 + 2.2 * (this.seen.get(n.id) || 0)) * (.55 + .9 * this._r()); if (this.dead.has(n.id)) s *= .02; if (n.w < 2.4 && e.w >= 2.4) s *= .12;   /* a lane as wide as a footpath: only now and then */ if (n.flags & FLAG.oneway && d < 0) s *= .06; if (dot < -.75) s *= .15; if (this.wish) s *= (right * this.wish > .35 ? 30 : 1); if (s > bs) { bs = s; best = opts.at(-1); } }
    if (best) best.many = opts.filter(o => !this.dead.has(o.e.id)).length > 1; return best || { e, dir: -dir, right: 0, dot: -1 };
  }
  _grow() { for (let g = 0; g < 30 && this.raw.length - this.i < 50; g++) { const l = this.plan.at(-1), n = this._next(l.dir > 0 ? l.e.b : l.e.a, l.e, l.dir); this._add(n.e, n.dir); Object.assign(this.plan.at(-1), { right: n.right, dot: n.dot, many: n.many }); this.seen.set(n.e.id, (this.seen.get(n.e.id) || 0) + 1); } this._lane(); }
  _lane() { // left-hand lane, rounded at the corners
    const r = this.raw, n = r.length; for (let i = 0; i < n; i++) { const a = r[Math.max(0, i - 2)], b = r[Math.min(n - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, o = r[i].w < 2.4 ? r[i].w * .1 : Math.min(r[i].w * .24, 1.5); r[i].dx = (b.x - a.x) / l; r[i].dz = (b.z - a.z) / l; r[i].px = r[i].x + r[i].dz * o; r[i].pz = r[i].z - r[i].dx * o; }
    for (let t = 0; t < 4; t++) { let ax = r[0].px, az = r[0].pz; for (let i = 1; i + 1 < n; i++) { const x = r[i].px, z = r[i].pz; r[i].px = x * .5 + (ax + r[i + 1].px) * .25; r[i].pz = z * .5 + (az + r[i + 1].pz) * .25; ax = x; az = z; } }
  }
  /** Metres that are free on a line s metres to the right of the lane (99 = nothing in the way). People are looked for where they will be by then. */
  _free(s, ride, v, near, push, noWalls) {
    const R = this.raw, y0 = ride.y + .3, y1 = ride.y + 1.5; for (let i = this.i, n = Math.min(R.length, i + 9); i < n; i++) { const p = R[i], k = i - this.i; if (!noWalls && Math.abs(s) > p.w * (s > 0 ? .75 : .2) + .02) return k ? k * STEP : 0; const x = p.px - p.dz * s, z = p.pz + p.dx * s; if (!noWalls && k && this.walls.blocked(x, z, .46, y0, y1)) return k * STEP; if (push) continue;
      const t = Math.min(4, k * STEP / Math.max(v, 1.5)); for (const o of near) { const ox = o.x + (o.vx || 0) * t - x, oz = o.z + (o.vz || 0) * t - z, a = ox * p.dx + oz * p.dz, b = ox * -p.dz + oz * p.dx, q = (o.r || .4) + .52; if (Math.abs(a) < STEP / 2 + .35 && Math.abs(b) < q && (o.x - ride.x) * p.dx + (o.z - ride.z) * p.dz > -.2) return Math.max(0, k * STEP + a - (o.r || .4)); } } return 99;
  }
  /** Set the bike down on its own lane, at the first free point ahead. */
  _put(ride) { for (const k of [0, 2, 4, 7, 10, 14]) { const q = this.raw[this.i + k]; if (!q) break; const y = this.W.surfaceAt(q.px, q.pz); if (this.walls.blocked(q.px, q.pz, .45, y + .25, y + 1.5)) continue; ride.place(q.px, q.pz, Math.atan2(q.dx, q.dz)); this.i += k; this.wait = 0; this.ctx.emit('reset'); return true; } this.plan = null; return ride.reset(); }
  /** Turn round and go back the way we came. */
  _flip(ride) { const c = this.plan[this.raw[this.i].k]; this.start(ride); const l = this.plan[0]; if (l.e === c.e && l.dir === c.dir) { const r = this.W.nearestRoad(ride.x, ride.z, 30, { skip: e => e !== c.e }); if (!r) return; this.plan = []; this.raw = []; this.i = 0; this.shift = 0; this._add(c.e, -c.dir, r.s); this._grow(); } }
  /** Fills inp (steer, gas, brake, limit) and returns nothing; hand = what the person is pressing. */
  drive(dt, ride, spec, inp, hand) {
    if (!this.plan && !this.start(ride)) return; const r = this.raw; this.tick++;
    for (let b = 1e9, i = this.i, e = Math.min(r.length - 1, i + 8), at = i; i <= e; i++) { const d = (r[i].px - ride.x) ** 2 + (r[i].pz - ride.z) ** 2; if (d < b) { b = d; at = i; } if (i === e) { this.i = at; if (b > 400) { if (!this.lost) { this.lost = true; this.start(ride); return; } } else this.lost = false; } }   // lost: far from any street, so ride straight to the closest one (physics puts the bike on the road if something is in the way)
    // the person chooses the next turn
    if (Math.abs(hand.steer) > .45) { const w = Math.sign(hand.steer); if (w !== this.wish || !this.wishT) { this.wish = w; const j = this.plan.findIndex((p, k) => k > r[this.i].k && p.at - this.i > 3); if (j > 0) { this.raw.length = this.plan[j].at; this.plan.length = j; this._grow(); } } this.wishT = 3; } else if (this.wishT && (this.wishT -= dt) <= 0) { this.wishT = 0; this.wish = 0; }
    if (this.raw.length - this.i < 40) { if (this.i > 60) { const k = r[this.i - 20].k; if (k > 0) { const c = this.plan[k].at; this.raw.splice(0, c); this.plan.splice(0, k); for (const q of this.raw) q.k -= k; for (const q of this.plan) q.at -= c; this.i -= c; } } this._grow(); }
    const R = this.raw, v = Math.max(0, ride.v); let want = hand.gas > .3 ? (hand.sprint ? spec.sprint : spec.vmax) : Math.min(spec.motor ? 6.2 : 4.7, spec.vmax);
    // corners ahead
    for (let i = this.i + 1; i < Math.min(R.length - 3, this.i + 14); i++) { const a = R[i - 1], b = R[Math.min(R.length - 1, i + 2)], t = Math.abs(wrap(Math.atan2(b.dx, b.dz) - Math.atan2(a.dx, a.dz))) / (3 * STEP); if (t > .03) want = Math.min(want, Math.max(2.1, Math.sqrt(2.1 / t)) + Math.max(0, i - this.i - 3) * .45); }
    // people, dogs and scooters: take the first line past them that is free (a little to the right, seldom to the left), otherwise wait behind
    const near = this.near ||= []; near.length = 0; const obs = this.ctx.modules.life?.obstacles; if (obs) for (const o of obs) if (Math.abs(o.x - ride.x) < 17 && Math.abs(o.z - ride.z) < 17) near.push(o);
    const push = this.wait > 3; if (this.tick % 5 === 1) { let pick = 0, far = -1; for (const s of LINES) { const f = this._free(s, ride, v, near, push) + (s === this.goal ? .8 : 0); if (f > far + .01) { far = f; pick = s; } if (f >= 90) break; } this.goal = pick; }
    this.shift += clamp((this.goal || 0) - this.shift, -dt * (.7 + v * .12), dt * (.7 + v * .12)); const gap = push ? 99 : this._free(this.shift, ride, v, near, false, true); this.gap = gap; if (gap < 90) want = Math.min(want, Math.max(0, gap - 1.5) * .8); for (const o of near) if (Math.hypot(o.x - ride.x, o.z - ride.z) < 2.4 + (o.r || .4)) want = Math.min(want, 3.2);
    // nobody waits for ever: ring the bell, then squeeze past at walking pace, then turn round
    if (push) want = Math.min(want, 1.3); if (ride.v < .5 && !hand.brake) this.wait += dt; else this.wait = Math.max(0, this.wait - dt * (push ? .35 : 1.5)); if (this.wait > .9 && !this.rang) { this.rang = true; this.ctx.emit('bell'); } if (this.wait < .5) this.rang = false; if (this.wait > 8) { this.wait = 0; this._flip(ride); return; }
    // pure pursuit of a point ahead on the lane
    const Ld = clamp(1.9 + v * .7, 2.4, 8), n = Math.min(R.length - 1, this.i + Ld / STEP), i0 = Math.floor(n), f = n - i0, a = R[i0], b = R[Math.min(R.length - 1, i0 + 1)], px = a.px + (b.px - a.px) * f - a.dz * this.shift, pz = a.pz + (b.pz - a.pz) * f + a.dx * this.shift, al = wrap(Math.atan2(px - ride.x, pz - ride.z) - ride.h), kk = 2 * Math.sin(clamp(al, -1.5, 1.5)) / clamp(Math.hypot(px - ride.x, pz - ride.z), 1.5, 9); inp.steer = clamp(-kk / ride.kMax(spec), -1, 1);
    // the way goes back behind us (end of a lane, or a fresh start): stop almost, and swing the bike round on the spot, because a lane is too narrow for a curve
    this.swing = Math.abs(al) > (this.swing ? .7 : 1.7); if (this.swing) { want = Math.min(want, .8); if (v < 1.7) ride.h = wrap(ride.h + clamp(al, -1, 1) * dt * 1.9); }
    this.off = ride.onRoad ? 0 : (this.off || 0) + dt; if (this.off > (this.lost ? 25 : 6)) { this.off = 0; this.lost = false; this._put(ride); return; }   // still beside the road: put the bike back on it
    if (hand.brake) want = 0; inp.sprint = hand.sprint && hand.gas > .3; inp.back = false; inp.limit = clamp(want / (inp.sprint ? spec.sprint : spec.vmax), .02, 1); inp.gas = want > .3 ? 1 : 0; inp.brake = v > want + .5 ? clamp((v - want - .4) * .35, .1, 1) : want < .3 ? 1 : 0; if (inp.brake) inp.gas = 0;
    this.turn = null; for (let j = 1; j < this.plan.length; j++) { const p = this.plan[j], d = (p.at - this.i) * STEP; if (d <= 0 || !p.many) continue; this.turn = { dist: Math.round(d), side: p.right > .35 ? 1 : p.right < -.35 ? -1 : 0, name: this.W.roadName(p.e) }; break; }
  }
}
