// Traffic on the real street map. Indonesia drives on the left: scooters keep near the edge and filter past queues, cars follow the lane, everyone slows for corners, junctions and the bike.
import { U as G } from '../uniforms.js';
import { ROAD, FLAG } from '../world.js';
import { signalState } from '../lib/street_net.js';
import { Track, chooser, RoadPool } from './track.js';
import { PROC } from './walkers.js';
import { VEIL } from './rig.js';
import { CARS, SIZE, V, PAINTS, LAMPS, carPaint } from './vehicles.js';
import { POSE, dress, helmet, bits, pick, shade } from './people.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const SPEED = { [ROAD.trunk]: 9, [ROAD.primary]: 8.4, [ROAD.secondary]: 8, [ROAD.tertiary]: 7, [ROAD.residential]: 5.4, [ROAD.living_street]: 4.2, [ROAD.service]: 3.4, [ROAD.unclassified]: 5.5 };
const DENS = { [ROAD.trunk]: .085, [ROAD.primary]: .08, [ROAD.secondary]: .062, [ROAD.tertiary]: .042, [ROAD.residential]: .017, [ROAD.living_street]: .011, [ROAD.service]: .003, [ROAD.unclassified]: .02 };
const curve = (h, K) => { for (let i = 1; i < K.length; i++) if (h <= K[i][0]) { const [a, x] = K[i - 1], [b, y] = K[i]; return x + (y - x) * (h - a) / (b - a); } return K[0][1]; };
/** How busy the streets are, 0..1, by the hour. */
export const rush = h => curve(h, [[0, .06], [4.5, .03], [6, .3], [7.2, .75], [8, 1], [10, 1], [11, .74], [14.5, .7], [16, 1], [19, 1], [20.5, .66], [22, .32], [24, .06]]);
export class Traffic {
  constructor(env) {
    this.env = env; const W = this.W = env.W; this.V = []; this.pool = new RoadPool(); this.poolAt = [1e9, 0, 0]; this.t = 0; this.cap = { low: 34, medium: 82, high: 110 }[env.ctx.quality.level] || 70; this.P = { pseudo: true, x: 0, z: 0, vx: 0, vz: 0, hw: .38, hl: .95, fx: 0, fz: 1, v: 0, id: -1 }; this.S = Array.from({ length: 6 }, () => ({})); this.id = 0;
    const nm = n => W.names.indexOf(n); this.jamN = new Map([[nm('Jalan Raya Ubud'), 1], [nm('Jalan Monkey Forest'), 1], [nm('Jalan Hanoman'), .55]]);
    const shut = env.walkers.proc.shut; this.okS = (e, d) => (e.cls <= ROAD.service || e.cls === ROAD.unclassified) && e.w >= 1.5 && !(e.flags & FLAG.oneway && d < 0) && !shut.has(e.id * d); this.okC = (e, d) => this.okS(e, d) && (e.cls <= ROAD.tertiary ? e.w >= 3.6 : e.w >= 4);
    const wt = e => e.cls <= 2 ? 2.4 : e.cls === 3 ? 1.6 : e.cls === ROAD.service ? .12 : e.cls === ROAD.living_street ? .55 : .9; this.nextS = chooser(W, env.rnd, this.okS, wt); this.nextC = chooser(W, env.rnd, this.okC, wt);
    // the traffic lights at the Arjuna statue: which road, which way, where to stop. Same order as the lamps in lib/street_net.js.
    const P = W.points.filter(p => p[0] === 'traffic_signals').map(([, x, z]) => W.nearestRoad(x, z, 12, { maxCls: 4 })), Q = P.filter(Boolean), jx = Q.reduce((a, q) => a + q.x, 0) / Q.length, jz = Q.reduce((a, q) => a + q.z, 0) / Q.length; this.lights = new Map(); P.forEach((q, i) => { if (!q) return; const d = (jx - q.x) * q.dirx + (jz - q.z) * q.dirz > 0 ? 1 : -1; this.lights.set(q.e, { d, s: d > 0 ? q.s : q.e.len - q.s, i }); });
  }
  jam(e) { const b = this.env.busy; return b > .82 ? (this.jamN.get(e.name) || 0) * (b - .82) / .18 : 0; }
  dens(e) { if (!this.okS(e, 1) && !this.okS(e, -1)) return 0; return (DENS[e.cls] || 0) * (e.cls === ROAD.residential && e.w < 2.4 ? .6 : 1) * (.05 + .95 * this.env.busy) * (1 + 1.8 * this.jam(e)); }
  /** Where traffic may appear. When the town is busier than the limit, the circle shrinks instead of the street looking empty. */
  refill(x, z) { const d = e => this.dens(e); let R = 200; for (let i = 0; i < 4; i++) { const n = this.pool.fill(this.W, x, z, R, d); if (n < this.cap * 1.12 || R < 90) break; R = Math.max(88, R * Math.max(.6, Math.sqrt(this.cap / n))); } this.poolAt = [x, z, this.env.busy]; }
  spawn(x, z, now) {
    const { env, W } = this, r = env.rnd; if (!this.pool.L.length) return null; const { e, s } = this.pool.pick(r), p = W.along(e, s), d = Math.hypot(p.x - x, p.z - z), c = env.cam, dc = Math.hypot(p.x - c.x, p.z - c.z), seen = env.sees(p.x, p.z, 6);
    if (now ? dc < 5 : d < 42 || (seen && dc < this.pool.R * .84)) return null;
    const cars = this.okC(e, 1) || this.okC(e, -1), jam = this.jam(e), pc = cars ? (e.cls <= 1 ? .17 : e.cls <= 3 ? .14 : .08) + jam * .09 : 0; let kind = 'scooter'; if (r() < pc) { const k = r(); kind = k < .52 ? 'mpv' : k < .74 ? 'hatch' : k < .86 ? 'van' : k < .95 ? (e.cls <= 3 ? 'truck' : 'mpv') : 'bemo'; }
    const car = kind !== 'scooter', ok = car ? this.okC : this.okS; let dir = r() < .5 ? 1 : -1; if (!ok(e, dir)) dir = -dir; if (!ok(e, dir)) return null; const [L, w, h] = SIZE[kind];
    const v = { id: this.id++, kind, car, hw: w / 2, hl: L / 2, h, wb: car ? L * .29 : .62, v: 0, vmax: (car ? .82 : .94) + r() * .22, lane: r(), dodge: 0, want: 0, next: r() * .35, stuck: 0, still: 0, bL: false, bR: false, cs: 1, /* the bike: where it is along my way, how far from the middle of the road, going my way or not; pb = which side I am passing it on */ bg: NaN, bl: 0, bc: 0, bt: 0, bv: 99, bk: false, pb: 0, pt: 0, bw: 0, cool: 0, or: 0, knot: 0, fade: 0, flip: 0, pw: 0, ow: 0, wait: 0, give: 0, cor: 0, tl: 0, turn: 0, red: 0, /* waiting for a light (1) or the procession (2) */ spin: 0, steer: 0, brake: 0, roll: 0, pitch: 0, yaw: 0, ox: 0, oz: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1, crew: [], bits: 0, ob: [] };
    v.tr = new Track(W, car ? this.nextC : this.nextS, (e, d) => this.lane(v, e, d)); v.tr.reset(e, dir, dir > 0 ? s : e.len - s); v.v = this.limit(v, e) * (jam ? .3 : .8);
    this.locate(v); if (env.riding) { // near the bike: keep the space behind it free, and come towards it on the proper side
      const q = this.bike(v, 0, this.V); if (v.bk && v.bc > 0 ? v.bg - v.hl - .95 < (car ? 12.5 : 9.5) && v.bg > -v.hl - 3.5 : !v.bk && Math.hypot(this.P.x - v.x, this.P.z - v.z) < v.hl + 4) return null; if (q === q) { v.want = v.dodge = q - this.base(v, e); v.over = 2; this.locate(v); v.fresh = 0; this.locate(v); if (v.bg > -v.hl - 2 && v.bg < 18 && Math.abs(this.lane(v, e, v.tr.dir) - v.bl) < v.hw + .7) return null; } }
    for (const l of [this.V, this.blk || []]) for (const o of l) if (Math.abs(o.x - v.x) + Math.abs(o.z - v.z) < 14) { const dx = o.x - v.x, dz = o.z - v.z, a = Math.abs(dx * v.fx + dz * v.fz), b = Math.abs(dz * v.fx - dx * v.fz), c = Math.abs(o.fx * v.fx + o.fz * v.fz), n = Math.sqrt(Math.max(0, 1 - c * c)); if (a < o.hl * c + o.hw * n + v.hl + 1.6 && b < o.hw * c + o.hl * n + v.hw + .15) return null; }
    this.clothe(v, e); for (let i = car ? 3 : 1; i--;) v.ob.push({ x: 0, z: 0, r: car ? w * .56 : .46, vx: 0, vz: 0, kind: car && i !== 1 ? '' : kind }); this.V.push(v); return v;
  }
  /** Colours, riders and loads. */
  clothe(v, e) {
    const r = this.env.rnd, H = this.env.hour; if (v.car) { v.c = [pick(r, PAINTS[v.kind]), v.kind === 'truck' ? pick(r, [0x2f7d3f, 0xe0ac20, 0x7a2f2a]) : 0x17181b, pick(r, [0x8a7a5a, 0x6b5a42, 0x5c7a34, 0x9a4a30])]; return; }
    const p = pick(r, PAINTS.scooter); v.c = [p[0], p[1], pick(r, [0xf0ece0, 0x7fc4c8, 0xe8803a, 0xd0342c]), pick(r, [0xe8c840, 0x2f6ab0, 0xf2efe6, 0x3f8a5a])];
    const k = r(), temple = this.env.ceremony && r() < .4, seat = (o, pose, z, hat = 1) => v.crew.push({ o: hat ? helmet(o, r) : o, pose, z, ph: r() * 9 }), day = H > 6 && H < 18.5;
    if (temple) { seat(dress('templeM', r), POSE.ride, -.16, r() < .3); if (r() < .7) { const o = dress('templeF', r); o.gear = bits('TRAY'); seat(o, POSE.side, -.53, 0); } v.bits = r() < .4 ? V.CANANG : 0; return; }
    if (day && k < .05) { v.bits = V.SURF; seat(dress(r() < .8 ? 'visitorM' : 'localM', r), POSE.ride, -.16); if (r() < .3) seat(dress('visitorF', r), POSE.pillion, -.52); return; }
    if (day && k < .14) { v.bits = [V.GAS, V.CABIN, V.BAGS, V.BASKET][(r() * 4) | 0]; if (v.bits === V.CABIN) v.c[2] = pick(r, [0x3f7a8a, 0x9a6b3d, 0x4a7a4a]), v.c[3] = pick(r, [0xe8c840, 0xd0342c, 0xe8e2d2]); else if (v.bits === V.BASKET) v.c[2] = pick(r, [0x4f8a34, 0xd8892c, 0xe2567d]), v.c[3] = pick(r, [0x7fae3a, 0xe8c840]); else v.c[2] = pick(r, [0xe8e4da, 0x7fae3a, 0xe8c840]), v.c[3] = pick(r, [0xe8e4da, 0xd0342c, 0x3f7a8a]); seat(dress(r() < .7 ? 'localM' : 'localF', r), POSE.ride, -.1); return; }
    const visitor = r() < .3 && H > 7, f = r() < .4; seat(dress(visitor ? (f ? 'visitorF' : 'visitorM') : f ? 'localF' : 'localM', r), POSE.ride, -.16, visitor || r() < .86); if (r() < .15) v.bits |= V.PARCEL; if (!visitor && r() < .35) v.bits |= V.CANANG;
    if (r() < .36) { const g = r(); if (visitor) seat(dress(f ? 'visitorM' : 'visitorF', r), POSE.pillion, -.52); else if (g < .3) seat({ ...dress('pupil', r), s: .8 }, POSE.pillion, -.5, r() < .4); else if (g < .55 && day) { const o = dress('shop', r); if (H < 11) o.gear = bits('TRAY'); seat(o, POSE.side, -.53, 0); } else seat(dress(r() < .6 ? 'localF' : 'localM', r), POSE.pillion, -.52); }
    for (const c of v.crew) if (c.pose !== POSE.side && c.o.bits & bits('SARONG') && c.pose !== POSE.ride) c.pose = POSE.side;
  }
  /** Usual sideways place on a road, metres to the right of its middle. */
  lane(v, e, dir) {
    const U = Math.max(0, e.w / 2 - v.hw - .12), one = e.flags & FLAG.oneway; let a;
    if (one) a = v.car ? (e.w > 5 ? -U * .5 : -U * .15) : v.lane < .5 ? -U * (.55 + v.lane * .8) : U * (.1 + (v.lane - .5) * 1.6); else if (v.car) a = -Math.min(U, e.w * .25); else a = -Math.min(U, e.w * (e.w > 5 ? .24 + v.lane * .17 : .23 + v.lane * .08));
    if (one && v.tl) a += (Math.sign(v.tl) * U * (v.car ? .45 : .3 + v.lane * .65) - a) * Math.abs(v.tl); // sorted by where they turn at the end
    let lo = -U, hi = one || v.over === 2 ? U : v.over ? U * .8 : Math.min(U, U * .16); const k = v.cor && this.env.walkers.proc.side(e, dir);
    // beside the procession: it has the kerb, traffic the rest. The same way passes it along the middle of the road, oncoming traffic keeps hard to its own kerb.
    if (k) { const K = PROC.off(e) - PROC.half - v.hw - .3; if (k > 0) { const t = Math.min(U, -K); a += (Math.max(a, t) - a) * v.cor; lo += (t - .08 - lo) * v.cor; hi = Math.max(hi, a + .4); } else { a += (Math.min(a, K, one ? U : -U * .92) - a) * v.cor; hi += (Math.min(hi, K + .1) - hi) * v.cor; } }
    return clamp(a + v.dodge, lo, hi); }
  /** Is the procession beside me, or about to be? */
  beside(v) {
    const p = this.env.walkers.proc, T = v.tr; if (!p.live) return 0; let k = p.side(T.e, T.dir), q = p.pos(T.e, T.dir, T.s); if (!k && T.i + 1 < T.E.length && T.e.len - T.s < 14) { k = p.side(T.E[T.i + 1], T.D[T.i + 1]); q = p.pos(T.E[T.i + 1], T.D[T.i + 1], 0); }
    return k && q > p.h - p.size - (k > 0 ? 17 : 5) && q < p.h + (k > 0 ? 7 : 19) ? k : 0; }
  /** The bike. Whatever follows it keeps well back, because the rider's camera is there too, and overtakes with a wide berth. Whatever comes towards it keeps left, so that it passes on the rider's right.
   *  Sets the highest speed v.bv and returns the sideways place to ride at, or NaN when there is no need to move over. */
  bike(v, dt, L) {
    const P = this.P, T = v.tr, e = T.e, dx = P.x - v.x, dz = P.z - v.z; v.bv = 99; v.cool = Math.max(0, v.cool - dt); if (dx * dx + dz * dz > 2500) { v.bk = false; v.pb = v.or = 0; v.bg = NaN; return NaN; }
    if ((v.bt -= dt) <= 0) { v.bt = .1; const lat = T.lat; let best = 2.6; T.lat = null; v.bg = NaN; for (let s = -v.hl - 10; s < 46; s += 4) { const a = T.at(s, A0), x = P.x - a.x, z = P.z - a.z, l = x * a.dx + z * a.dz, q = z * a.dx - x * a.dz; if (Math.abs(l) < best && Math.abs(q) < a.e.w / 2 + .3 /* not when it is on the pavement */) { best = Math.abs(l); v.bg = s + l; v.bl = q; v.bc = P.fx * a.dx + P.fz * a.dz; } } T.lat = lat; } else v.bg += (P.v * v.bc - v.v) * dt;
    v.bk = v.bg === v.bg && Math.abs(v.bc) > .5; if (!v.bk) { v.pb = v.or = 0; return NaN; }
    const U = Math.max(0, e.w / 2 - v.hw - .12), one = e.flags & FLAG.oneway, here = this.lane(v, e, T.dir), g = v.bg - v.hl - .95, bw = v.hw + .38, off = Math.abs(here - v.bl); // g = from my front to its back wheel
    if (v.bc < 0) { // towards me
      if (v.bg < -v.hl - 1.6) { v.or = 0; return NaN; } const keep = bw + .75, base = this.base(v, e); let at = Math.max(-U, Math.min(base, v.bl - keep)), room = v.bl - at - bw;
      v.ow = off < bw + .15 && v.v < 1.2 && g < 16 ? v.ow + dt : 0; if (room < .3 && v.bl + bw + .5 < U) { // the bike is on my side of the road: go round it on the other side, in my own half if that leaves half a metre, else when the way is clear (after waiting, a smaller gap will do)
        const q = Math.min(U, Math.max(v.bl + bw + .5, Math.min(v.bl + keep, .3 - v.hw))); if ((v.or || v.still > 3 || v.bl < -U * .55) && (one || q + v.hw < .5 || !this.oncoming(v, L, Math.max(11, 40 - v.ow * 6), true))) { v.or = 1; at = q; room = at - v.bl - bw; } else if (v.or) { at = here; room = 0; } }
      // last way out of a knot: nose to nose with a standing bike for a long time, and no side is free. It fades away.
      v.knot = off < bw + .15 && g < 3.5 && P.v < .4 && v.v < .3 ? v.knot + dt : Math.max(0, v.knot - dt * 2); if (v.knot > 8 && (v.fade += dt) > 1) v.dead = 1;
      v.bv = off < bw + .15 ? Math.max(.02, (g - 2.5) * .5) : Math.abs(here - at) > .5 && g < 20 ? 3 : room < .5 ? 2.6 : 6.5; return at; }
    if (v.bg < -v.hl - 5.5) { v.pb = 0; v.bw = 0; return NaN; } const need = v.car ? 12 : 9, slow = P.v < .4; v.bw = g < need + 4 && !v.pb ? v.bw + dt : v.pb ? v.bw : 0;
    if (g < 0) { /* beside it: go on, or drop back, but never move over into it */ if (!v.pb && v.bg > -v.hl - .95) { if (off > bw + .2 && (slow || v.cool <= 0)) { v.pb = here > v.bl ? 1 : -1; v.pw = Math.max(off, bw + .35); v.pt = 0; } else { v.bv = Math.max(.02, P.v * .55); return off > bw ? here : NaN; } } }
    else if (!v.pb && g < need + 9 && v.cool <= 0 && dt && v.cor < .1 && (this.limit(v, e) > P.v + .8 || slow)) { v.cool = .3; const b = bw + (v.bw > 14 ? .25 : v.bw > 9 ? .35 : v.car ? .75 : .95), far = slow ? Math.max(12, 48 - v.bw * 5) : Math.max(26, 48 - v.bw * 2);
      if (e.len - T.s > 12 || this.W.nodeEdges[T.node()].length < 3 || slow) for (const q of [1, -1]) { const sd = q * (v.flip || (here < v.bl - .25 ? -1 : 1)); const at = v.bl + sd * b; if (Math.abs(at) > U || !one && at + v.hw > .25 && this.oncoming(v, L, far, true) || !this.clear(v, at, L)) continue; v.pb = sd; v.pt = v.flip = 0; v.pw = b; break; } }
    if (v.pb) { const at = clamp(v.bl + v.pb * v.pw || 0, -U, U), k = clamp(off / Math.max(.3, v.pw - .25), 0, 1), o = clamp((k - .6) / .36, 0, 1), n = need * (1 - o) + 1.2 * o; const held = v.pb > 0 ? v.bR : v.bL; /* somebody is beside me on that side */ if (k < .97 && g > -.5) v.bv = Math.max(slow && !held ? .7 : .02, P.v + (g - n) * .5); if (held && k < .97 && v.v < .3 && slow) { if ((v.pt += dt) > 3) { v.flip = -v.pb; v.pb = 0; v.cool = .6; return NaN; } return at; } v.pt = v.v < P.v + .3 && g > -1.2 && (g > .5 || !slow) ? v.pt + dt : 0;
      if (v.pt > 2.5 || g > 2 && !one && at + v.hw > .25 && this.oncoming(v, L, slow ? 9 : 22, true)) { v.pb = 0; v.cool = 2.5; } return at; }
    if (g >= 0) v.bv = Math.max(.02, P.v + (g - need) * .45); return NaN; }
  /** Is there room to pass the bike at sideways place `at` and to go back in front of it? */
  clear(v, at, L) { const cur = this.lane(v, v.tr.e, v.tr.dir), far = Math.max(0, v.bg) + 7 + v.hl; for (const o of L) { if (o === v || o.pseudo) continue; const dx = o.x - v.x, dz = o.z - v.z, a = dx * v.fx + dz * v.fz; if (a < .3 || a > far + o.hl) continue; const b = dz * v.fx - dx * v.fz + cur - at; if (Math.abs(b) < v.hw + o.hw + .2 && o.vx * v.fx + o.vz * v.fz < this.P.v + 1.2) return false; } return true; }
  limit(v, e) { let s = (SPEED[e.cls] ?? 4) * v.vmax * (v.car ? .84 : 1) * (e.w < 2.3 ? .8 : 1); const j = this.jam(e); if (j > .05) { const w = .5 + .5 * Math.sin(v.tr.s * .09 + e.id * 1.7 - this.t * .35); s *= 1 - j * (v.car ? .92 - .22 * w : .55); } return Math.max(.5, s * (1 - .25 * this.env.rain)); }
  /** World position from the track: the mean of a few points in front and behind rounds the corners. */
  locate(v) {
    const a = A0, b = B0, T = v.tr, m = v.car ? 1.7 : 1.05; T.at(v.wb + m, a); let fx = a.x, fz = a.z, fy = a.y; T.at(v.wb - m * .8, a); fx = (fx + a.x) / 2; fz = (fz + a.z) / 2; const yF = fy === fy && a.y === a.y ? (fy + a.y) / 2 : NaN; T.at(-v.wb + m * .8, b); let rx = b.x, rz = b.z; const ry = b.y; T.at(-v.wb - m, b); rx = (rx + b.x) / 2; rz = (rz + b.z) / 2; const yR = ry === ry && b.y === b.y ? (ry + b.y) / 2 : NaN;
    v.nx = (fx + rx) / 2; v.nz = (fz + rz) / 2; const l = Math.hypot(fx - rx, fz - rz) || 1; v.tyaw = l > .15 ? Math.atan2(fx - rx, fz - rz) : v.yaw; if (v.fresh !== 1) { v.fresh = 1; v.x = v.nx; v.z = v.nz; v.yaw = v.tyaw; } const W = this.W, hF = yF === yF ? yF : W.heightAt(fx, fz), hR = yR === yR ? yR : W.heightAt(rx, rz); v.y = (hF + hR) / 2; v.pitch = Math.atan2(hF - hR, l); v.fx = Math.sin(v.yaw); v.fz = Math.cos(v.yaw);
  }
  update(dt, blockers) {
    const { env, W } = this, C = env.C; this.t += dt; const P = this.P, pl = env.ctx.player; P.x = pl.pos.x; P.z = pl.pos.z; P.fx = Math.sin(pl.heading); P.fz = Math.cos(pl.heading); P.v = pl.speed || 0; P.vx = P.fx * P.v; P.vz = P.fz * P.v; const riding = env.riding; this.blk = blockers;
    if (env.jump) this.V.length = 0; if (env.jump || Math.hypot(C.x - this.poolAt[0], C.z - this.poolAt[1]) > 25 || Math.abs(env.busy - this.poolAt[2]) > .08) this.refill(C.x, C.z); const R = this.pool.R + 12;
    const goal = Math.min(this.cap, Math.round(this.pool.sum)); if (env.jump) { for (let i = 0; i < goal * 6 && this.V.length < goal; i++) this.spawn(C.x, C.z, true); } else if (this.V.length < goal) for (let i = 0; i < 3; i++) this.spawn(C.x, C.z, false);
    for (let i = this.V.length; i--;) { const v = this.V[i], d = Math.hypot(v.x - C.x, v.z - C.z); if (v.dead || d > R + 25 || (this.V.length > goal + 4 && d > 70 && !env.sees(v.x, v.z, 5))) { this.V[i] = this.V[this.V.length - 1]; this.V.pop(); } }
    if (!dt) return; const L = this.near = riding ? [...this.V, P, ...blockers] : [...this.V, ...blockers]; L.bike = riding; for (const v of this.V) this.drive(v, dt, L);
  }
  drive(v, dt, L) {
    const env = this.env, T = v.tr, e = T.e, S = this.S; for (let k = 0; k < 6; k++) T.at(v.hl + 1 + k * 2.7, S[k]);
    // slow for bends and junctions
    let v0 = this.limit(v, e); const bend = 1 - (S[0].dx * S[2].dx + S[0].dz * S[2].dz), bend2 = 1 - (S[0].dx * S[4].dx + S[0].dz * S[4].dz); v0 = Math.min(v0, 9 / (1 + bend * 6), 11 / (1 + bend2 * 3.2)); const toNode = e.len - T.s, nodes = this.W.nodeEdges[T.node()].length; if (nodes > 2 && toNode < 9) v0 = Math.min(v0, e.cls > 3 ? 3.4 : 6); if (e.flags & FLAG.oneway) { if ((v.tn = (v.tn || 0) - dt) < 0) { v.tn = .5; v.turn = 0; for (let k = T.i, l = toNode; l < 40 && k + 1 < T.E.length && T.E[k].flags & FLAG.oneway && !v.turn; l += T.E[++k].len) { const a = T.at(l - .4, A0), x = a.dx, z = a.dz, b = T.at(l + 4, B0), c = b.dz * x - b.dx * z; v.turn = Math.abs(c) > .5 ? Math.sign(c) : 0; } } const m = clamp(v.turn - v.tl, -dt * .4, dt * .4); if (!(m > 0 ? v.bR : v.bL)) v.tl += m; } else v.tl = v.turn = 0; const side0 = this.beside(v); if (side0) v0 = Math.min(v0, side0 > 0 ? 2.7 : 3.4); { if (side0) v.cs = side0; const m = clamp((side0 ? 1 : 0) - v.cor, -dt * .5, dt * .75) * (v.v > .25 ? 1 : .35); if (m && !(m * v.cs > 0 ? v.bR : v.bL)) v.cor = clamp(v.cor + m, 0, 1); }
    const q = this.near.bike ? this.bike(v, dt, L) : NaN; if (!this.near.bike) v.bk = false; v0 = Math.min(v0, v.bv);
    // who is in the way along my own path
    let gap = 99, lead = 0, who = null, side = 0; const reach = 5 + v.v * 1.7; v.over = 0; v.red = 0; v.give = Math.max(0, v.give - dt * .15); v.bL = v.bR = false; /* somebody close on my left or right */
    if (this.lights.size) for (let k = T.i, l = -T.s - v.hl; k < T.E.length && l < 30; l += T.E[k++].len) { const q = this.lights.get(T.E[k]); if (!q || q.d !== T.D[k]) continue; const g = l + q.s, c = signalState(G.uTime.value, q.i); if (g > -.6 && g < reach + 4 && (c === 0 || c === 1 && g > v.v * v.v / 5)) { gap = Math.max(.1, g); who = LAMP; v.red = 1; } }
    for (const o of L) { if (o === v) continue; const dx = o.x - v.x, dz = o.z - v.z; if (dx * dx + dz * dz > 340) continue; const f = dx * v.fx + dz * v.fz, same = o.fx * v.fx + o.fz * v.fz; if (Math.abs(f) < v.hl + o.hl * Math.abs(same) + .15) { const l = dz * v.fx - dx * v.fz; if (Math.abs(l) < v.hw + o.hw + o.hl * Math.sqrt(Math.max(0, 1 - same * same)) + .22) { if (l > 0) v.bR = true; else v.bL = true; } } if (o.pseudo && v.bk) continue; if (f < (same > .5 ? (v.id < o.id ? .25 : 0) : -.4) || o.stuck > 4 && o.v < .2 && v.stuck > 7 + v.id % 5) continue;   // last rule: nobody waits for good
      if (o.still > 8 && o.still < 45 && !o.red && o.still > v.still + 3 && same > -.3 && dx * dx + dz * dz < 45 && v.give < 5 && v.hl - dx * o.fx - dz * o.fz < o.hl + .5) { v0 = Math.min(v0, .02); v.give += dt; }   // it has waited longer than I have, and I am not in front of it: let it go first
      for (let k = 0; k < 6; k++) { const s = S[k], a = o.x - s.x, b = o.z - s.z, lon = a * s.dx + b * s.dz; if (lon > 1.5 || lon < -1.5 && k) continue; const lat = b * s.dx - a * s.dz, w = v.hw + o.hw + (v.car ? .22 : .14), al = Math.abs(o.fx * s.dx + o.fz * s.dz), half = o.hl * al + o.hw * (1 - al);
        if (o.slow && al < .75) { /* the procession crosses my way: go when there is time before the next group */ const g = k * 2.7 + lon + 1 - half; if (g < -.2) continue; const sp = Math.max(1.8, v.v), vl = o.vz * s.dx - o.vx * s.dz, a1 = lat + vl * Math.max(0, g - .6) / sp, a2 = lat + vl * (g + 2 * (o.hw + v.hl) + .8) / sp, m = o.hl + v.hw + .3; if (Math.min(a1, a2) > m || Math.max(a1, a2) < -m) continue; if (g < gap) { gap = Math.max(.05, g); lead = 0; who = o; v.red = 2; } break; }
        if (Math.abs(lat) > w - (1 - al) * o.hw + (1 - al) * o.hl) continue;
        const g = k * 2.7 + lon + 1 - half; if (g < -1.6 || g < 0 && al > .8 && Math.abs(lat) > w - (v.car ? .19 : .11)) continue; /* beside me already: room enough */ if (g > reach) break; const vo = o.vx * s.dx + o.vz * s.dz;
        if (!o.pseudo && !o.slow && same < -.4) { side = -1; v0 = Math.min(v0, 2.2); if (Math.abs(lat) < w * .6 && v.stuck < 1.2 && g < gap) { gap = g; lead = 0; who = o; } break; }   // oncoming in a narrow lane: both squeeze left
        if (same > -.4 && same < .6 && !o.pseudo && !o.slow) { if (v.stuck > 2.5 || (e.cls < (o.tr?.e.cls ?? 9)) || (e.cls === o.tr?.e.cls && v.id < o.id)) if (g > 1 || v.stuck > 1) break; }   // crossing: smaller road waits
        if (o.pseudo) { if (v.stuck > 3.5) { side = lat > 0 ? -1 : 1; v0 = Math.min(v0, 1.6); if (v.stuck > 6) break; } else side = lat > 0 ? -1 : 1; }
        if (g < gap) { gap = g; lead = Math.max(0, vo); who = o; v.red = o.red || 0; } break; } }
    v.who = who; v.gap = gap;
    // intelligent driver model
    const A = v.car ? 1.7 : 2.4, B = v.car ? 2.6 : 3.2, s0 = v.car ? 1.5 : .7; let acc = A * (1 - (v.v / v0) ** (v.v > v0 ? 2 : 4)); if (who) { const s = s0 + v.v * (v.car ? .9 : .55) + v.v * (v.v - lead) / (2 * Math.sqrt(A * B)); acc = Math.min(acc, A * (1 - (Math.max(s0 * .4, s) / Math.max(.15, gap)) ** 2)); } acc = clamp(acc, who ? -8 : -4.5, A); const was = v.v; v.v = Math.max(0, v.v + acc * dt); if (v.v < .15 && who) v.stuck = v.red ? 0 : v.stuck + dt; else if (v.v > .6) v.stuck = Math.max(0, v.stuck - dt * 1.5); v.still = v.v < .15 ? v.still + (v.red === 1 ? 0 : dt) : Math.max(0, v.still - dt * 3); v.wait = v.red === 2 && v.v < .4 ? v.wait + dt : Math.max(0, v.wait - dt);
    v.brake += ((acc < -.9 || v.v < .2 ? 1 : 0) - v.brake) * Math.min(1, dt * 9);
    // choose a line: scooters filter past, cars give the bike room
    if (q === q) { const b = this.base(v, e); v.want = q - b; v.pass = q > Math.max(0, e.w / 2 - v.hw - .12) * .16 ? 2 : 0; } else if ((v.next -= dt) < 0) { v.next = .3 + env.rnd() * .2; const U = Math.max(0, e.w / 2 - v.hw - .12), base = this.base(v, e), one = e.flags & FLAG.oneway; let want = 0; const slowed = who && who !== LAMP && gap < 9 && lead < v0 * .7;
      if (side) { const go = side < 0 || one || !this.oncoming(v, L, 26); want = side < 0 ? -U - base : go ? (one ? U : U * .55) - base : 0; v.pass = side > 0 && go; } else if (slowed && (!v.car || who.pseudo)) { let best = -1e9; const clear = one || !this.oncoming(v, L, 30); for (const c of [-1, -.5, 0, .5, 1]) { const at = c * U; if (!one && at > U * (clear ? .75 : .16)) continue; const free = this.free(v, at, L), q = free - Math.abs(at - base) * .9 - Math.abs(at - (base + v.dodge)) * .7; if (q > best) { best = q; want = at - base; v.pass = at > U * .16; } } } else v.pass = 0; v.want = want; }
    v.over = v.pass === 2 ? 2 : v.pass ? 1 : 0; { const w = q === q ? (v.car ? 1.5 : 2.2) : v.car ? .8 : 1.5, m = clamp(v.want - v.dodge, -dt * w, dt * w) * (v.v > .25 ? 1 : v.stuck > 3 || q === q ? .6 : .15); if (!(m > 0 ? v.bR : v.bL)) v.dodge += m; }
    if (!T.go(v.v * dt)) { if (env.sees(v.x, v.z, 4) && !v.car) { const x = v.nx, z = v.nz; T.turnBack(); v.dodge = 0; this.locate(v); v.ox += x - v.nx; v.oz += z - v.nz; } else v.dead = env.sees(v.x, v.z, 4) ? 0 : 1; if (v.car) v.v = 0; }
    // move, turn, lean
    const px = v.x, pz = v.z, y0 = v.yaw; this.locate(v); const k = Math.exp(-dt * 1.6); v.ox *= k; v.oz *= k; v.x = v.nx + v.ox; v.z = v.nz + v.oz; const jump = Math.hypot(v.x - px, v.z - pz); if (jump > v.v * dt * 2.2 + .12) { const f = 1 - (v.v * dt * 1.6 + .05) / jump; v.ox -= (v.x - px) * f; v.oz -= (v.z - pz) * f; v.x = v.nx + v.ox; v.z = v.nz + v.oz; }
    const turn = wrap(v.tyaw - v.yaw), mx = dt * (.4 + v.v * (v.car ? .42 : .8)); v.yaw += clamp(turn * Math.min(1, dt * 9), -mx, mx); const rate = dt ? wrap(v.yaw - y0) / dt : 0; v.fx = Math.sin(v.yaw); v.fz = Math.cos(v.yaw); v.vx = v.fx * v.v; v.vz = v.fz * v.v; const lean = v.car ? -rate * v.v * .006 : -clamp(rate * v.v / 9.8, -.5, .5); v.roll += (lean - v.roll) * Math.min(1, dt * 6); v.steer += (clamp(rate * 1.4 / Math.max(1.5, v.v), -.5, .5) - v.steer) * Math.min(1, dt * 8); v.spin += v.v * dt / (v.car ? .31 : .28); v.nod = clamp((v.v - was) / dt, -6, 3) * (v.car ? -.004 : -.008);
  }
  base(v, e) { const d = v.dodge; v.dodge = 0; const b = this.lane(v, e, v.tr.dir); v.dodge = d; return b; }
  /** Room ahead if I rode at sideways place `at`. */
  free(v, at, L) { const cur = this.lane(v, v.tr.e, v.tr.dir); let f = 16; for (const o of L) { if (o === v) continue; const dx = o.x - v.x, dz = o.z - v.z, a = dx * v.fx + dz * v.fz; if (a < -1.2 || a > 17) continue; const b = dz * v.fx - dx * v.fz + cur - at; if (Math.abs(b) < v.hw + o.hw + .16) f = Math.min(f, Math.max(0, a - o.hl - v.hl) + Math.max(0, o.vx * v.fx + o.vz * v.fz) * 1.5); } return f; }
  /** Is someone coming the other way within d metres? */
  oncoming(v, L, d, others) { for (const o of L) { if (others && o.pseudo) continue; const dx = o.x - v.x, dz = o.z - v.z, a = dx * v.fx + dz * v.fz; if (a > 0 && a < d && Math.abs(dz * v.fx - dx * v.fz) < 4 && o.fx * v.fx + o.fz * v.fz < -.5 && !o.slow) return true; } return false; }
  /** Fill the instanced models. */
  draw(M) {
    const env = this.env, night = env.night, r = env.view, dim = Math.max(night, env.rain * .7); for (const v of this.V) {
      const d = env.dist(v.x, v.z); if (d > 235 * env.reach || !env.show(v.x, v.z, v.car ? 6 : 3, d, v.hw, v.hl, v.fx, v.fz)) continue; if (v.fade) VEIL.k = Math.max(VEIL.k, Math.min(15, Math.round(v.fade * 15))); const light = v.car ? (dim > .15 ? 1 : 0) : .22 + .78 * Math.min(1, dim * 3), pit = v.pitch + (v.nod || 0);
      if (v.car) { const i = CARS.indexOf(v.kind), near = d < r.car, c = near ? M.cars[i] : M.far, o = c.add(v.x, v.y, v.z, 1, v.yaw, pit, v.roll, near ? 0 : 1 << i, v.spin, v.steer, light, v.brake); if (near) carPaint(c, o, v.kind, v.c); else c.paint(o, v.c[0], v.c[1], v.c[2], 0); }
      else { const c = d < r.scooter ? M.scooter : M.scooterFar; c.paint(c.add(v.x, v.y, v.z, 1, v.yaw, pit, v.roll, v.bits, v.spin, v.steer, light, v.brake), v.c[0], v.c[1], v.c[2], v.c[3]); for (const p of v.crew) { const cp = Math.cos(pit) * p.z; M.person(v.x + v.fx * cp, v.y + Math.sin(pit) * p.z, v.z + v.fz * cp, v.yaw, pit, v.roll, p.o, p.pose, 0, p.ph + this.t * 1.3, 0, d, p.o.gear); } }
      if (dim > .2 && VEIL.k < 8) { const [[s, h, z], [ts, th, tz]] = LAMPS[v.kind], up = Math.tan(v.pitch); for (const q of v.car ? [-s, s] : [0]) M.glow(v.x + v.fx * z + v.fz * q, v.y + h + up * z, v.z + v.fz * z - v.fx * q, .3 + d * .005, 0, 0xfff0d0, .9 * dim, v.fx, v.fz); for (const q of v.car ? [-ts, ts] : [0]) M.glow(v.x + v.fx * tz + v.fz * q, v.y + th + up * tz, v.z + v.fz * tz - v.fx * q, .16 + d * .003 + v.brake * .12, 0, 0xff2412, (.4 + .6 * v.brake) * dim, -v.fx, -v.fz); 
        if (d < 130) { /* the beam: from the front wheel, over the road as it rises or falls */ const a = v.hl - (v.car ? .1 : .25), l = v.car ? 10 : 7.5, y0 = v.y + up * a; let r = this.W.heightAt(v.x + v.fx * (a + l), v.z + v.fz * (a + l)) - y0; if (Math.abs(r - up * l) > 1) r = up * l; M.glow(v.x + v.fx * a, y0 + .03, v.z + v.fz * a, l, wrap(v.yaw) + 10, 0xffe2b0, (v.car ? .5 : .42) * dim * Math.min(1, (130 - d) / 40), r, v.car ? s : 0); } }
    } }
  obstacles(out, x, z) { for (const v of this.V) { if (Math.abs(v.x - x) > 32 || Math.abs(v.z - z) > 32) continue; v.ob.forEach((o, i) => { const k = v.car ? (i - 1) * v.hl * .62 : 0; o.x = v.x + v.fx * k; o.z = v.z + v.fz * k; o.vx = v.vx; o.vz = v.vz; out.push(o); }); } }
}
const A0 = {}, B0 = {}, LAMP = { id: -2, kind: 'red light' };
