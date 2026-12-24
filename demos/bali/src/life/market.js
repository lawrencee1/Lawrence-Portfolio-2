// The morning market behind the art market: sellers on the small stools that lib/center_goods.js draws, and shoppers who look at the goods and stroll from place to place.
// Open from 6 to 18 h: full in the morning, quiet after 14 h. The public path through the yard (1.7 m on both sides of LANE) stays free.
import { hash2, rng } from '../world.js';
import { seats, LANE } from '../lib/center_goods.js';
import { POSE, bits as B } from './people.js';
import { aside, onBike } from './walkers.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), FREE = 1.7 + .27;
export class Market {
  constructor(env) {
    this.env = env; this.L = []; const s = this.S = env.W.site?.('market'); if (!s) return; const m = seats(env.W, s); this.f = m.f; // sixteen places have a seller; where the umbrella pole stands at the stool the seller is away
    this.seats = m.seats.map((q, i) => ({ ...q, k: hash2(q.x, q.z) + (Math.abs(q.pole - q.at) < .3 ? 1 : 0) })).sort((a, b) => a.k - b.k).slice(0, 16);
    this.near = m.seats.flatMap(q => { const c = Math.cos(q.yaw), n = Math.sin(q.yaw), P = (x, z, yaw, front) => ({ x: q.x + (x - q.at) * c + (z + .86) * n, z: q.z - (x - q.at) * n + (z + .86) * c, yaw: q.yaw + yaw, front, seat: q }); return [P(-.42, 1, Math.PI, 1), P(.45, 1, Math.PI, 1), P(1.42, .1, -Math.PI / 2, 0), P(-1.42, .1, Math.PI / 2, 0)]; });
  }
  /** Metres from the middle of the public path. */
  lane(x, z) { const f = this.f, dx = x - f.x, dz = z - f.z, X = dx * f.c - dz * f.s; return Math.abs(dx * f.s + dz * f.c - LANE(X)); }
  free(x, z) { return this.lane(x, z) > FREE && !this.env.blocked(x, z, .24, .12); }
  open(a, b, me) { /* a straight way between two points: nothing in it, and nobody */ const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / .35); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (!this.free(x, z) || this.L.some(q => q !== me && Math.abs(q.x - x) < .6 && Math.abs(q.z - z) < .6)) return false; } return true; }
  fill() {
    const { env } = this, H = env.hour, r = rng(41 + (H | 0)), W = env.walkers, nSell = H < 6 || H >= 18 ? 0 : H < 11.5 ? 16 : H < 14 ? 11 : 5, nShop = Math.round((H < 6 || H >= 18 ? 0 : H < 6.5 ? 3 : H < 11 ? 8 : H < 14 ? 5 : 2) * (env.rain > .5 ? .5 : 1)); this.L = [];
    for (const q of this.seats.slice(0, nSell)) { const o = W.wear('shop', r); if (r() < .3 && !(o.bits & B('UDENG'))) { o.bits = o.bits & ~B('BUN') | B(r() < .5 ? 'CAPING' : 'SUNHAT'); o.hat = [0xd9bd86, 0xcbb079, 0xe6d3a4][r() * 3 | 0]; } this.L.push({ o, x: q.x + Math.sin(q.yaw) * .06, y: q.y, z: q.z + Math.cos(q.yaw) * .06, yaw: q.yaw, pose: POSE.sitlow, ph: r() * 9, look: 0, sit: 1 }); }
    this.pts ||= this.near.filter(p => this.free(p.x, p.z)); const used = []; for (const p of [...this.pts].sort((a, b) => hash2(a.x + H | 0, a.z) - hash2(b.x + H | 0, b.z) || a.x - b.x)) { if (used.length >= nShop) break; if (used.some(u => Math.hypot(u.x - p.x, u.z - p.z) < 1.1 || u.seat === p.seat && used.length % 3) || env.ctx.shot && onBike(env, p.x, p.z)) continue; used.push(p);
      const k = r(), kind = k < .5 ? 'localF' : k < .72 ? 'localM' : k < .82 || H < 8 ? 'shop' : r() < .5 ? 'visitorF' : 'visitorM', o = W.wear(kind, r); this.L.push({ o, at: p, x: p.x, z: p.z, x0: p.x, z0: p.z, y: this.y(p.x, p.z), yaw: p.yaw, face: p.yaw + (r() - .5) * .4, pose: [POSE.talk, POSE.stand, POSE.hips, POSE.bend, POSE.fold][r() * (p.front ? 5 : 3) | 0], step: o.bits & B('SARONG') ? POSE.slow : POSE.walk, ph: r() * 9, look: 0, v: 0, mix: 0, wait: used.length % 3 !== 1 ? 1e9 : 2 + r() * 7 }); }
  }
  y(x, z) { return this.env.W.heightAt(x, z) + .05; }
  update(dt, bell) {
    const { env, S } = this, C = env.C; if (!S) return; if (Math.hypot(C.x - S.x, C.z - S.z) > 140) { this.L.length = 0; this.key = -1; return; }
    const ready = env.solidReady(S.x, S.z) && this.seats.every(q => env.solidReady(q.x, q.z)), key = ready ? Math.floor(env.hour * 2) + (env.rain > .5 ? 99 : 0) : -1; if (key !== this.key || env.jump && ready) { this.key = key; if (ready) this.fill(); else this.L.length = 0; }
    const P = env.ctx.player.pos; if (dt) for (const p of this.L) {
      const d = Math.hypot(p.x - P.x, p.z - P.z); p.ph += dt * 1.25; if (bell && env.riding && d < 12) p.aware = 2.2; if (p.aware > 0) p.aware -= dt; const k = p.aware > 0 || env.riding && d < 4.5 ? clamp(wrap(Math.atan2(P.x - p.x, P.z - p.z) - p.yaw), -1.1, 1.1) : 0; p.look += (k - p.look) * Math.min(1, dt * 4); if (p.sit) continue;
      if ((p.wait -= dt) < 0 && !p.to) { /* on to another place that can be reached without crossing the path */ p.wait = 5; for (let i = 0; i < 12 && !p.to; i++) { const o = this.pts[env.rnd() * this.pts.length | 0]; if (o !== p.at && Math.hypot(o.x - p.x, o.z - p.z) < 14 && !this.L.some(q => q !== p && (q.to || q.at) && Math.hypot((q.to || q.at).x - o.x, (q.to || q.at).z - o.z) < 1) && this.open({ x: p.x0, z: p.z0 }, o, p)) p.to = o; } }
      let yaw = p.face; if (p.to) { const dx = p.to.x - p.x0, dz = p.to.z - p.z0, l = Math.hypot(dx, dz); yaw = Math.atan2(dx, dz); p.v += (Math.min(.7, l * 1.5 + .1) * (Math.abs(wrap(yaw - p.yaw)) > .9 ? .1 : 1) - p.v) * Math.min(1, dt * 5); const m = Math.min(l, p.v * dt); if (l < .04) { p.at = p.to; p.to = null; p.face = p.at.yaw + (env.rnd() - .5) * .4; p.wait = 5 + env.rnd() * 9; } else { p.x0 += dx / l * m; p.z0 += dz / l * m; } } else p.v += -p.v * Math.min(1, dt * 6);
      p.mix = clamp(p.v / .6, 0, 1); p.ph += p.v * dt * 4.75 / p.o.s; p.yaw += clamp(wrap(yaw - p.yaw), -dt * 3, dt * 3); aside(env, p, p.x0, p.z0, dt); p.x = p.x0 + p.ax; p.z = p.z0 + p.az; p.y = this.y(p.x, p.z);
    }
  }
  draw(M) { const env = this.env; for (const p of this.L) { const d = env.dist(p.x, p.z); if (d > 98 * env.reach || !env.show(p.x, p.z, 2, d)) continue; M.person(p.x, p.y, p.z, p.yaw, 0, 0, p.o, p.sit ? p.pose : p.pose + 256 * p.step, p.mix || 0, p.ph, p.look, d); } }
  /** The sellers sit inside the collider of their goods, so only the shoppers count. */
  obstacles(out, x, z) { for (const p of this.L) if (!p.sit && Math.abs(p.x - x) < 22 && Math.abs(p.z - z) < 22) { const o = p.ob ||= { r: .27, vx: 0, vz: 0, kind: 'person' }; o.x = p.x; o.z = p.z; out.push(o); } }
}
