// People on foot: strollers, neighbours, school children, temple visitors, groups at the roadside, shopkeepers on stools, and the procession on Jalan Raya Ubud.
import { ROAD, FLAG, LAND, BKIND, hash2, rng } from '../world.js';
import { Track, chooser, RoadPool } from './track.js';
import { POSE, dress, bits, pick } from './people.js';
import { THING } from './vehicles.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), B = bits;
const FOOT = { 'Jalan Monkey Forest': .1, 'Jalan Raya Ubud': .075, 'Jalan Hanoman': .075, 'Jalan Dewisita': .075, 'Jalan Goutama': .07, 'Jalan Goutama Selatan': .05, 'Jalan Karna': .08, 'Jalan Arjuna': .03, 'Jalan Bisma': .03, 'Jalan Suweta': .025, 'Jalan Kajeng': .025, 'Campuhan Ridge Walk': .045, 'Jalan Jembawan': .03, 'Jalan Sugriwa': .03, 'Jalan Cok Gede Rai': .018, 'Jalan Subak Sok Wayah': .02 };
const TOURIST = /Monkey Forest|Raya Ubud|Hanoman|Dewisita|Goutama|Karna|Campuhan|Bisma|Arjuna|Subak|Juwuk/;
export class Walkers {
  constructor(env) {
    this.env = env; const W = this.W = env.W; this.L = []; this.t = 0; this.cap = { low: 20, medium: 46, high: 74 }[env.ctx.quality.level] || 46; this.pool = new RoadPool(); this.at = [1e9, 0, 0]; this.spots = new Spots(env); this.cross = [];
    this.next = chooser(W, env.rnd, e => e.cls !== ROAD.trunk || e.flags & FLAG.sidewalk || W.roadName(e) === 'Jalan Raya Ubud', e => 1 + 12 * this.dens(e), true); this.R = 125; this.proc = new Procession(env);
    this.foot = new Map(); for (const k in FOOT) { const i = W.names.indexOf(k); if (i >= 0) this.foot.set(i, FOOT[k]); }
  }
  dens(e) { let d = this.foot.get(e.name); if (d === undefined) d = e.cls <= 1 ? .012 : e.cls === 2 ? .02 : e.cls === 3 ? .013 : e.cls <= 6 ? .009 : e.cls === ROAD.pedestrian ? .06 : .007; if (e.cls >= 7 && e.land === undefined) { const m = this.W.along(e, e.len / 2); e.land = this.W.landAt(m.x, m.z); } if (e.land === LAND.sanctuary) d = .075; return d; }
  hourly(tour) { const h = this.env.hour; return tour ? clamp((h - 6.5) / 2.5, 0, 1) * clamp((22.5 - h) / 2.5, 0, 1) * (h > 11.5 && h < 15 ? .8 : 1) : clamp((h - 5) / 1.5, 0, 1) * clamp((21.5 - h) / 2.5, .04, 1); }
  isTour(e) { return e.land === LAND.sanctuary || TOURIST.test(this.W.roadName(e)); }
  /** Usual sideways place: on the pavement, on the verge, or along the edge of a lane. */
  lat(p, e) { const w = e.w / 2, a = Math.abs(p.sd); if (e.cls >= 7) return p.sd * Math.max(.15, w - .45) * (.3 + p.off * .7) + p.sd * p.push; const o = e.flags & FLAG.sidewalk ? w + .35 + p.off * .85 : e.cls <= 3 || e.cls === 12 ? w + .1 + p.off * .35 : w - .35 - p.off * .3; return p.sd * Math.max(.1, o + p.push * a); }
  spawn(x, z, now) {
    const { env, W } = this, r = env.rnd; if (!this.pool.L.length) return; const { e, s } = this.pool.pick(r), m = W.along(e, s), d = Math.hypot(m.x - x, m.z - z), dc = env.dist(m.x, m.z); if (now ? dc < 3 : d < 30 || (env.sees(m.x, m.z, 2) && dc < this.R * .8)) return;
    const tour = this.isTour(e), kind = this.who(e, m, tour, r); if (!kind) return; const p = { kind, sd: r() < .5 ? 1 : -1, st: 0, off: r(), push: 0, want: 0, v: 0, vm: .95 + r() * .45, ph: r() * 9, yaw: 0, look: 0, next: r() * .3, wait: 0, o: this.wear(kind, r), x: 0, y: 0, z: 0, tour }; p.st = p.sd; if (kind === 'templeF' || kind === 'shop') p.vm *= .8;
    p.pose = p.o.bits & B('SARONG') ? POSE.slow : POSE.walk; if (kind === 'templeF') { const k = r(); if (k < .5) { p.o.gear = B('GEBOGAN'); p.pose = r() < .7 ? POSE.carry : POSE.carry2; p.vm = .8; } else if (k < .85) { p.o.gear = B('TRAY'); p.pose = POSE.tray; } }
    if (tour && r() < .12) { p.o.bits |= B('PHONE'); p.photo = 1; } p.tr = new Track(W, this.next, f => this.lat(p, f)); const dir = r() < .5 ? 1 : -1; p.tr.reset(e, dir, dir > 0 ? s : e.len - s); this.place(p, 1); if (env.blocked(p.x, p.z, .25)) return; this.L.push(p);
    // friends walk together
    if (now !== 2 && r() < (tour ? .55 : kind === 'pupil' ? .8 : .3)) { const q = { ...p, off: (p.off + .55) % 1, ph: r() * 9, o: this.wear(kind === 'visitorM' ? 'visitorF' : kind === 'visitorF' ? (r() < .6 ? 'visitorM' : 'visitorF') : kind, r) }; if (p.o.gear) q.o.gear = p.o.gear; q.pose = q.o.bits & B('SARONG') ? (q.o.gear ? p.pose : POSE.slow) : POSE.walk; q.tr = new Track(W, (E, D, n) => { const i = p.tr.E.lastIndexOf(E); return i >= 0 && i + 1 < p.tr.E.length ? { e: p.tr.E[i + 1], dir: p.tr.D[i + 1] } : this.next(E, D, n); }, f => this.lat(q, f)); q.tr.reset(e, dir, Math.max(0, (dir > 0 ? s : e.len - s) - .25)); this.place(q, 1); this.L.push(q); }
  }
  /** Clothes for the time of day: no sun hats after dark. */
  wear(kind, r) { const o = dress(kind, r), h = this.env.hour; if (h > 18.2 || h < 6.5) o.bits &= ~B('SUNHAT', 'CAP', 'CAPING'); return o; }
  who(e, m, tour, r) { const h = this.env.hour, near = this.env.ceremony && this.env.templeNear(m.x, m.z, 110); if (e.land === LAND.sanctuary) return r() < .93 ? (r() < .5 ? 'visitorM' : 'visitorF') : 'templeF'; if (near && r() < .34) return r() < .62 ? 'templeF' : 'templeM'; if (((h > 6.4 && h < 7.6) || (h > 12 && h < 13.6)) && r() < .3) return 'pupil'; if (tour && r() < .72 * this.hourly(true)) return r() < .5 ? 'visitorM' : 'visitorF'; if (r() > this.hourly(false)) return null; const k = r(); return k < .4 ? 'localM' : k < .78 ? 'localF' : k < .9 ? 'shop' : k < .95 ? 'templeF' : 'templeM'; }
  place(p, snap) { const t = p.tr, a = t.at(.35, Q0); let x = a.x, z = a.z, dx = a.dx, dz = a.dz, y = a.y; const e = a.e; t.at(-.35, a); x = (x + a.x) / 2; z = (z + a.z) / 2; dx += a.dx; dz += a.dz; p.x = x; p.z = z; const kerb = e.flags & FLAG.sidewalk && Math.abs(this.lat(p, e)) > e.w / 2 ? .15 : 0; const g = y === y && a.y === a.y ? (y + a.y) / 2 : this.W.heightAt(x, z) + kerb; p.y = snap ? g : p.y + (g - p.y) * .3; p.ty = Math.atan2(dx, dz); if (snap) p.yaw = p.ty; }
  update(dt, bell) {
    const { env, W } = this, C = env.C, P = env.ctx.player.pos, pv = env.ctx.player.speed || 0, ph = env.ctx.player.heading; this.t += dt; if (env.jump) this.L.length = 0;
    if (env.jump || Math.hypot(C.x - this.at[0], C.z - this.at[1]) > 18 || Math.abs(env.hour - this.at[2]) > .3) { const w = e => this.dens(e) * this.hourly(this.isTour(e)); let R = 125; for (let i = 0; i < 3; i++) { const n = this.pool.fill(W, C.x, C.z, R, w) * 1.35; if (n < this.cap * 1.1 || R < 70) break; R = Math.max(65, R * Math.max(.7, Math.sqrt(this.cap / n))); } this.R = R; this.at = [C.x, C.z, env.hour]; }
    const goal = Math.min(this.cap, this.pool.sum * 1.35 * (1 - .55 * env.rain)); if (env.jump) for (let i = 0; i < goal * 6 && this.L.length < goal; i++) this.spawn(C.x, C.z, 1); else if (this.L.length < goal) this.spawn(C.x, C.z, 0);
    this.cross.length = 0; for (let i = this.L.length; i--;) { const p = this.L[i], d = Math.hypot(p.x - C.x, p.z - C.z); if (d > this.R + 14 || p.dead) { this.L[i] = this.L[this.L.length - 1]; this.L.pop(); continue; } if (dt) this.walk(p, dt, P, pv, ph, bell); }
    this.spots.update(dt, bell); this.proc.update(dt);
  }
  walk(p, dt, P, pv, ph, bell) {
    const env = this.env, dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz), riding = env.riding, e = p.tr.e;
    if (bell && d < 13 && riding) { p.wait = 1.4; p.aware = 2.5; } p.aware = Math.max(0, (p.aware || 0) - dt); const fx = Math.sin(ph), fz = Math.cos(ph), ahead = dx * fx + dz * fz, off = Math.abs(dz * fx - dx * fz);
    if (riding && d < 6 && pv > .6 && ahead > -.5 && off < 1.5) { p.aware = Math.max(p.aware, .7); p.step = clamp((p.step || 0) + dt * 2.4, 0, 1); } else p.step = Math.max(0, (p.step || 0) - dt * .5);
    if ((p.next -= dt) < 0) { p.next = .3 + env.rnd() * .15; const a = p.tr.at(1.3, Q0), r = p.tr.at(.1, Q1); p.want = env.blocked(a.x, a.z, .3) || env.blocked(r.x, r.z, .2) ? clamp(p.want - .5, -2.4, 0) : p.want < 0 ? Math.min(0, p.want + .12) : 0; if (p.photo && env.rnd() < .012) { p.wait = 4 + env.rnd() * 4; p.snap = 1; p.face = p.ty + (env.rnd() - .5) * 2.4; } else if (p.wait <= 0) p.snap = 0; if (e.cls > 2 && e.cls < 7 && env.rnd() < .006) p.st = -p.st; }
    p.push += clamp(p.want + (p.step || 0) * .8 - p.push, -dt * 1.1, dt * 1.6); if (p.sd !== p.st) { p.sd += clamp(p.st - p.sd, -dt * .55, dt * .55); if (Math.abs(p.sd) < .85 && e.cls < 7) this.cross.push(p.blk ||= { hw: .35, hl: .35, fx: 0, fz: 1, slow: false, pseudo: false, vx: 0, vz: 0 }), Object.assign(p.blk, { x: p.x, z: p.z }); }
    p.wait -= dt; const tv = p.wait > 0 ? 0 : p.vm * (riding && d < 1.6 && ahead < 0 ? .4 : 1); p.v += (tv - p.v) * Math.min(1, dt * 5); if (!p.tr.go(p.v * dt)) p.dead = 1; this.place(p); p.mix = clamp(p.v / .7, 0, 1); p.ph += p.v * dt * 4.75 / p.o.s + (p.mix < .5 ? dt * 1.2 : 0); const ty = p.snap && p.wait > 0 ? p.face : p.ty; p.yaw += clamp(wrap(ty - p.yaw), -dt * 4, dt * 4);
    const look = p.aware > 0 && d < 16 ? clamp(wrap(Math.atan2(-dx, -dz) - p.yaw), -1.15, 1.15) : 0; p.look += (look - p.look) * Math.min(1, dt * 5);
  }
  draw(M) {
    const env = this.env; for (const p of this.L) { const d = env.dist(p.x, p.z); if (d > 165 * env.reach || !env.sees(p.x, p.z, 2, d)) continue; const still = p.o.gear ? p.pose : p.snap ? POSE.photo : POSE.stand; M.person(p.x, p.y, p.z, p.yaw, 0, 0, p.o, still + 256 * p.pose, p.mix ?? 1, p.ph, p.look, d, p.o.gear); }
    this.spots.draw(M); this.proc.draw(M);
  }
  obstacles(out, x, z) { for (const p of this.L) if (Math.abs(p.x - x) < 26 && Math.abs(p.z - z) < 26) { const o = p.ob ||= { r: .26, kind: 'person' }; o.x = p.x; o.z = p.z; o.vx = Math.sin(p.yaw) * p.v; o.vz = Math.cos(p.yaw) * p.v; out.push(o); } this.spots.obstacles(out, x, z); this.proc.obstacles(out, x, z); }
}
const Q0 = {}, Q1 = {};
// ---------------------------------------------------------------- fixed places along the roads. The same corner has the same people each time you pass.
export class Spots {
  constructor(env) { this.env = env; this.W = env.W; this.edge = new Map(); this.on = new Map(); this.tick = 0; this.animals = []; }
  /** Candidate places beside edge e. */
  make(e) {
    const W = this.W, out = [], name = W.roadName(e), main = e.cls <= 2 || /Dewisita|Goutama|Karna/.test(name), tour = TOURIST.test(name), pave = e.flags & FLAG.sidewalk; if (e.cls > 8 && e.cls !== 12 || e.flags & FLAG.bridge) return out;
    for (const sd of [1, -1]) for (let s = 3 + hash2(e.id, sd) * 5; s < e.len - 2; s += 7.5) {
      const m = W.along(e, s), h = hash2(m.x * 1.7 + sd, m.z * 1.3), h2 = hash2(m.z + sd * 3, m.x), nx = -m.dz * sd, nz = m.dx * sd, P = main ? (tour ? .62 : .3) : .3; if (h > P) continue; const k = h / P, o = e.w / 2 + (pave ? .75 + h2 * .35 : main ? .55 : .35), x = m.x + nx * o, z = m.z + nz * o; if (W.nearestRoad(x, z, 1, { maxCls: 8 })?.edge < .12 || W.buildingAt(x, z, .15) >= 0) continue;
      const b = W.buildingAt(m.x + nx * (o + 2.6), m.z + nz * (o + 2.6), .2), shop = b >= 0 && W.bMeta[b * 4] === BKIND.shop, y = W.heightAt(x, z) + (pave ? .15 : 0), S = { x, y, z, out: Math.atan2(nx, nz), sd, e, seed: (e.id * 31 + s * 7 | 0) + (sd > 0 ? 5 : 0), h2, shop, pave, main, tour };
      if (main) S.kind = shop && k < .3 ? 'keeper' : k < .42 ? 'canang' : k < .56 ? 'talk' : k < .64 ? 'phone' : k < .74 && shop ? 'sitters' : k < .82 ? 'photo' : k < .9 ? 'dog' : 'talk'; else S.kind = k < .2 ? 'dog' : k < .36 ? 'hens' : k < .46 ? 'cage' : k < .56 ? 'cat' : k < .7 ? 'canang' : k < .85 ? 'talk' : 'keeper';
      if (this.env.templeNear(x, z, 34) && k > .3 && k < .6) S.kind = 'pecalang'; out.push(S);
    } return out;
  }
  /** The walls are known now: keep the place, move it a little towards the lane, or give it up. */
  fit(S) { const room = S.pave ? 0 : S.main ? 1 : Math.min(3, Math.floor((S.e.w / 2 - .45) / .3) + 1); for (let i = 0; i <= room; i++) { if (!this.env.blocked(S.x, S.z, .26)) { S.bad = false; if (i) S.y = this.W.heightAt(S.x, S.z); return; } S.x -= Math.sin(S.out) * .3; S.z -= Math.cos(S.out) * .3; } S.bad = true; }
  people(S) {
    const r = rng(S.seed + 11), H = this.env.hour, L = [], add = (kind, dx, dz, yaw, pose, more) => { const c = Math.cos(S.out), n = Math.sin(S.out), x = S.x + dx * c + dz * n, z = S.z - dx * n + dz * c; L.push({ o: this.env.walkers.wear(kind, r), x, y: S.y + (more?.up || 0), z, yaw: S.out + yaw, pose, ph: r() * 9, look: 0, ...more }); }, day = H > 7 && H < 22;
    const local = () => r() < .5 ? 'localM' : 'localF', vis = () => r() < .5 ? 'visitorM' : 'visitorF', T = S.tour && H > 8 && H < 22.3; switch (S.kind) {
      case 'talk': { if (!day) break; const n = r() < .55 ? 2 : 3, v = T && r() < .7, a0 = n === 2 && !S.main ? Math.PI / 2 + (r() - .5) * .7 : r() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2, R = n === 2 ? .42 : .5; add(v ? vis() : local(), Math.sin(a) * R, Math.cos(a) * R * .8, a + Math.PI, [POSE.talk, POSE.hips, POSE.stand, POSE.fold][(r() * 4) | 0]); } break; }
      case 'phone': if (day) { add(T ? vis() : local(), 0, 0, Math.PI + (r() - .5) * 2, POSE.phone); L[0].o.bits |= B('PHONE'); } break;
      case 'photo': if (T && H < 18.8) { add(vis(), 0, 0, Math.PI + (r() - .5) * 1.6, POSE.photo); L[0].o.bits |= B('PHONE'); if (r() < .6) add(vis(), .75, -.1, Math.PI + (r() - .5), POSE.stand); } break;
      case 'keeper': if (H > 8 && H < 21.5) { const st = r() < .6; add(r() < .6 ? 'shop' : local(), 0, .25, Math.PI + (r() - .5) * .7, st ? POSE.sit : POSE.hips); if (st) L[0].stool = r() < .6 ? THING.stool : THING.chair; } break;
      case 'sitters': if (H > 9 && H < 22.5) { const v = T; for (const s of [-1, 1]) { add(v ? vis() : local(), s * .62, .1, -s * Math.PI / 2, s > 0 ? POSE.sittalk : POSE.sit, { stool: THING.stool }); } L.table = 1; } break;
      case 'canang': if (H > 6 && H < 10.6) add('shop', 0, -.05, r() < .5 ? 0 : Math.PI, POSE.squat); L.canang = H > 6.4 && H < 20; break;
      case 'pecalang': if (this.env.ceremony) add('pecalang', 0, -.35, Math.PI + (r() - .5), r() < .5 ? POSE.signal : POSE.hips); else if (day) add('localM', 0, 0, Math.PI, POSE.fold); break;
    } /* nobody stands in a wall, and nobody is left talking to one */ if (/talk|photo|sitters/.test(S.kind) && L.some(p => this.env.blocked(p.x, p.z, .12))) return []; for (const p of L) p.y0 = p.y; return L;
  }
  update(dt, bell) {
    const env = this.env, C = env.C, W = this.W; if (env.jump || this.tick-- <= 0) {
      this.tick = 20; const R = 105, keep = new Set(); let made = 0; for (const e of W.edgesIn(C.x - R, C.z - R, C.x + R, C.z + R)) { let l = this.edge.get(e.id); if (!l) { if (!env.jump && made++ > 0) { this.tick = 1; continue; } this.edge.set(e.id, l = this.make(e)); } for (const S of l) { if (Math.hypot(S.x - C.x, S.z - C.z) > R) continue; keep.add(S); if (!this.on.has(S) || S.hr !== Math.floor(env.hour * 2)) { if (S.bad === undefined && !env.solidReady(S.x, S.z)) { if (!env.jump) continue; } else if (S.bad === undefined) this.fit(S); S.hr = Math.floor(env.hour * 2); this.on.set(S, S.bad ? [] : this.people(S)); } } }
      for (const S of this.on.keys()) if (!keep.has(S)) this.on.delete(S); this.animals = [...this.on.keys()].filter(S => !S.bad && 'dog hens cage cat'.includes(S.kind));
    } const P = env.ctx.player.pos; if (dt) for (const L of this.on.values()) for (const p of L) { p.ph += dt * 1.25; const d = Math.hypot(p.x - P.x, p.z - P.z); if (bell && env.riding && d < 12) p.aware = 2.2; if (p.aware > 0) p.aware -= dt; const k = p.aware > 0 || env.riding && d < 4.5 ? clamp(wrap(Math.atan2(P.x - p.x, P.z - p.z) - p.yaw), -1.1, 1.1) : 0; p.look += (k - p.look) * Math.min(1, dt * 4); }
  }
  draw(M) { const env = this.env; for (const [S, L] of this.on) { const d = env.dist(S.x, S.z); if (d > 98 * env.reach || !env.sees(S.x, S.z, 3, d)) continue; for (const p of L) { M.person(p.x, p.y, p.z, p.yaw, 0, 0, p.o, p.pose, 0, p.ph, p.look, d); if (p.stool && d < 70) M.thing(p.x - Math.sin(p.yaw) * .06, p.y, p.z - Math.cos(p.yaw) * .06, p.yaw, p.stool, [0xb0302a, 0x2f5f9a, 0xe6e2da, 0x3f8a5a][S.seed & 3]); } if (d < 60) { if (L.table) M.thing(S.x + Math.sin(S.out) * .1, S.y, S.z + Math.cos(S.out) * .1, S.out, THING.table, 0x8a5a34); if (L.canang) M.thing(S.x + Math.sin(S.out) * (L.length ? -.55 : .1) * (L[0]?.yaw === S.out ? -1 : 1), S.y, S.z + Math.cos(S.out) * (L.length ? -.55 : .1) * (L[0]?.yaw === S.out ? -1 : 1), S.seed, THING.canang, 0); } } }
  obstacles(out, x, z) { for (const L of this.on.values()) for (const p of L) if (Math.abs(p.x - x) < 22 && Math.abs(p.z - z) < 22) { out.push(p.ob ||= { x: p.x, z: p.z, r: .27, vx: 0, vz: 0, kind: 'person' }); } }
}
// ---------------------------------------------------------------- a small temple procession: pecalang, umbrellas, women with gebogan, families, and a beleganjur group. It walks west on Jalan Raya Ubud past the palace and Pura Desa.
export class Procession {
  constructor(env) {
    this.env = env; const W = env.W, id = W.names.indexOf('Jalan Raya Ubud'), all = W.edges.filter(e => e.name === id), mid = (x, z) => { let b = null, bd = 1e9; for (const e of all) { const m = W.along(e, e.len / 2), d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; b = e; } } return b; };
    // shortest way along the street between two points
    const from = mid(250, 95), to = mid(-330, -140); this.T = null; this.M = []; this.blockers = []; if (!from || !to) return; const D = new Map([[from.id, [null, 0]]]), Qn = [from]; while (Qn.length) { const e = Qn.shift(); if (e === to) break; for (const n of [e.a, e.b]) for (const f of W.nodeEdges[n]) if (f.name === id && !D.has(f.id)) { D.set(f.id, [e, n]); Qn.push(f); } } if (!D.has(to.id)) return;
    const E = [], N = []; for (let e = to; e; e = D.get(e.id)[0]) { E.unshift(e); N.unshift(D.get(e.id)[1]); } const Ds = E.map((e, i) => i ? (e.a === N[i] ? 1 : -1) : (e.b === N[1] ? 1 : -1)); this.T = new Track(W, () => null, e => -Math.max(.9, e.w / 2 - 1.55)); this.T.E = E; this.T.D = Ds; this.len = E.reduce((a, e) => a + e.len, 0);
    let c = 0, best = 1e9; for (let s = 0; s < this.len; s += 4) { this.T.i = 0; this.T.s = s; const p = this.T.at(0, Q0), d = Math.hypot(p.x + 8, p.z + 5); if (d < best) { best = d; c = s; } }
    const r = rng(77), add = (s, x, kind, pose, more = {}) => { const o = dress(kind, r); Object.assign(o, more.o); o.gear = more.gear || 0; if (more.bits) o.bits |= more.bits; this.M.push({ s, x, o, pose, ph: r() * 6.28, ob: { r: .27, vx: 0, vz: 0, kind: 'procession' }, thing: more.thing }); };
    let s = 0; add(s, -.75, 'pecalang', POSE.slow); add(s, .75, 'pecalang', POSE.slow); s += 2.4; add(s, -.8, 'templeM', POSE.tedung, { gear: B('TEDUNG'), o: { acc: 0xf4f1e6 } }); add(s, .8, 'templeM', POSE.tedung, { gear: B('TEDUNG'), o: { acc: 0xe8c840 } }); s += 2.1;
    for (let i = 0; i < 7; i++, s += 1.75) for (const x of [-.62, .62]) add(s + r() * .2, x, 'templeF', r() < .55 ? POSE.carry : POSE.carry2, { gear: B('GEBOGAN'), o: { top: [0xf4efe2, 0xf0d56a, 0xf4efe2][i % 3], pat: 5 + 8 * 2 } }); for (let i = 0; i < 2; i++, s += 1.6) for (const x of [-.7, .1, .8]) add(s + r() * .3, x, 'templeF', POSE.tray, { gear: B('TRAY'), o: { s: x === .1 ? .72 : .92 } });
    s += .5; add(s, -.8, 'templeM', POSE.tedung, { gear: B('TEDUNG'), o: { acc: 0xb8231f } }); add(s, .8, 'templeM', POSE.tedung, { gear: B('TEDUNG'), o: { acc: 0xf4f1e6 } }); s += 1.9; for (let i = 0; i < 2; i++, s += 1.5) for (const x of [-.75, 0, .75]) add(s + r() * .4, x, 'templeM', POSE.slow); s += 1;
    const band = { o: { top: 0x1a1a1c, hat: 0xb8231f, acc: 0x777777, bot: 0x5a2430 }, bits: B('LONGSLEEVE') }, bandP = (b) => ({ ...band, gear: B(b), o: { ...band.o, pat: 8 * 2 + 64 + 512 * 6 } }); for (const x of [-.6, .6]) add(s, x, 'templeM', POSE.drum, bandP('DRUM')); s += 1.7; for (let i = 0; i < 3; i++, s += 1.4) for (const x of [-.65, .65]) add(s, x, 'templeM', POSE.cymbal, bandP('CYMBAL')); for (let i = 0; i < 2; i++, s += 1.4) for (const x of [-.6, .6]) add(s, x, 'templeM', POSE.reyong, bandP('REYONG')); add(s, 0, 'templeM', POSE.pole, bandP('SASH')); add(s + 2.3, 0, 'templeM', POSE.pole, { ...bandP('SASH') }); this.gong = s + 1.15; for (const m of this.M) if (m.o.gear === B('SASH')) m.o.gear = 0; s += 4; for (const x of [-.6, .5]) add(s + r(), x, r() < .5 ? 'templeF' : 'templeM', POSE.slow);
    this.size = s + 1; this.start = c + 14; this.h = this.start; for (let q = 0; q < this.size; q += 2.4) this.blockers.push({ s: q, hw: 1.15, hl: 1.2, fx: 0, fz: 1, vx: 0, vz: 0, x: 0, z: 0, slow: true });
  }
  get active() { return this.T && this.env.procession; }
  update(dt) {
    this.live = false; if (!this.active) { this.h = this.start; return; } const env = this.env, V = .55, T = this.T; if (env.jump) this.h = this.start; this.h += V * dt; if (this.h > this.len + this.size) this.h = 0; T.i = 0; T.s = this.h; const m = T.at(-this.size / 2, Q0), d = Math.hypot(m.x - env.C.x, m.z - env.C.z); if (d > 230) return; this.live = true;
    for (const p of this.M) { const q = this.h - p.s; p.hide = q < 1 || q > this.len - 1; if (p.hide) continue; const a = T.at(-p.s, Q0); p.x0 = a.x - a.dz * p.x; p.z0 = a.z + a.dx * p.x; p.yaw = Math.atan2(a.dx, a.dz); p.y0 = this.env.W.heightAt(p.x0, p.z0); p.ph += dt * V * 6.4; }
    for (const b of this.blockers) { const a = T.at(-b.s, Q0); b.x = a.x; b.z = a.z; b.fx = a.dx; b.fz = a.dz; b.vx = a.dx * V; b.vz = a.dz * V; } if (d < 60 && env.riding) env.near('procession', m.x, m.z);
  }
  draw(M) { if (!this.live) return; const env = this.env; for (const p of this.M) { if (p.hide) continue; const d = env.dist(p.x0, p.z0); if (d > 200 || !env.sees(p.x0, p.z0, 2.5, d)) continue; M.person(p.x0, p.y0, p.z0, p.yaw, 0, 0, p.o, p.pose, 0, p.ph, 0, d, p.o.gear); } const a = this.T.at(-this.gong, Q0); if (this.h > this.gong) M.thing(a.x + a.dz * .24, this.env.W.heightAt(a.x, a.z) + .12, a.z - a.dx * .24, Math.atan2(a.dx, a.dz), THING.gong, 0); }
  obstacles(out, x, z) { if (this.live) for (const p of this.M) if (!p.hide && Math.abs(p.x0 - x) < 26 && Math.abs(p.z0 - z) < 26) { const o = p.ob; o.x = p.x0; o.z = p.z0; o.vx = Math.sin(p.yaw) * .55; o.vz = Math.cos(p.yaw) * .55; out.push(o); } }
}
