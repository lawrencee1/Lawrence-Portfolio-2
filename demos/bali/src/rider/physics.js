// How the bike moves: pedal power against slope, wind and ground; turning with lean; sliding along walls.
import { LAND } from '../world.js';
const G = 9.81, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (dt, k) => 1 - Math.exp(-dt * k);
/** roll = resistance, cap = share of the normal speed, bump = shake in metres, grip in turns. */
export const GROUND = {
  asphalt: { roll: .07, cap: 1, bump: .0012, grip: 1 }, paving: { roll: .1, cap: .95, bump: .0035, grip: .95 }, dirt: { roll: .22, cap: .78, bump: .009, grip: .8 }, yard: { roll: .3, cap: .66, bump: .006, grip: .85 }, plaza: { roll: .1, cap: .85, bump: .003, grip: .95 },
  grass: { roll: .5, cap: .58, bump: .011, grip: .8 }, jungle: { roll: .9, cap: .4, bump: .016, grip: .75 }, paddy: { roll: .95, cap: .42, bump: .013, grip: .7 }, water: { roll: 1.5, cap: .28, bump: .004, grip: .7 }, steps: { roll: .6, cap: .4, bump: .02, grip: .8 }, deck: { roll: .09, cap: .95, bump: .002, grip: 1 },
};
const LANDS = { [LAND.yard]: 'yard', [LAND.paddy]: 'paddy', [LAND.jungle]: 'jungle', [LAND.grass]: 'grass', [LAND.garden]: 'grass', [LAND.water]: 'water', [LAND.pitch]: 'grass', [LAND.cemetery]: 'grass', [LAND.sanctuary]: 'jungle', [LAND.ridge]: 'grass', [LAND.plaza]: 'plaza' };
export class Ride {
  constructor(ctx, walls) { this.ctx = ctx; this.W = ctx.world; this.walls = walls; this.terrace = this.pave = null; import('../lib/fields.js').then(m => { this.terrace = m.terraceHeight || null; }).catch(() => {}); import('../layers/roadside.js').then(m => { this.pave = m.pavementAt || null; }).catch(() => {}); Object.assign(this, { x: 0, y: 0, z: 0, h: 0, v: 0, k: 0, lean: 0, leanV: 0, grade: 0, slope: 0, dist: 0, bumpT: 0, stuck: 0, shake: 0, shakeV: 0, surface: 'asphalt', road: null, near: null, onRoad: true, back: 0, power: 0, hit: 0 }); }
  /** What a wheel rolls on: bridge deck, raised pavement, rice terrace or plain ground. */
  height(x, z, y) { const s = this.W.surfaceAt(x, z, y), g = this.W.heightAt(x, z); if (s > g + .05) return s; if (this.pave) { const p = this.pave(this.W, x, z); if (p) return s + p; } if (!this.terrace) return s; const t = this.terrace(this.W, x, z); return t === null || t === undefined || Number.isNaN(t) ? s : t; }
  place(x, z, h, v = 0) { Object.assign(this, { x, z, h, v, k: 0, lean: 0, leanV: 0, stuck: 0, shake: 0, back: 0 }); this.y = this.height(x, z, 1e9); this._look(); this._ground(1); this.slope = this.grade; }
  _look() { // which road, which ground
    const W = this.W, r = this.near = W.nearestRoad(this.x, this.z, 14); this.onRoad = !!r && r.edge < .4; this.road = r && r.edge < 7 ? r.e : null; const deck = this.onRoad && r.e.flags & 1 && Math.abs(r.y - this.y) < 1.2;
    if (deck) this.surface = 'deck'; else if (this.onRoad) this.surface = r.e.cls === 11 ? 'steps' : r.e.surf >= 2 ? 'dirt' : r.e.surf === 1 ? 'paving' : r.e.cls >= 9 || r.e.cls === 5 || r.e.cls === 7 ? 'paving' : 'asphalt'; else { const w = W.nearestWater(this.x, this.z, 1); this.surface = w && w.dist < -.2 ? 'water' : r && r.edge < 2 && r.e.flags & 8 ? 'paving' : LANDS[W.landAt(this.x, this.z)] || 'yard'; }
  }
  _ground(dt) { const b = this.spec?.wb / 2 || .57, s = Math.sin(this.h) * b, c = Math.cos(this.h) * b, y = this.y + 1.2, f = this.height(this.x + s, this.z + c, y), r = this.height(this.x - s, this.z - c, y); this.yf = f; this.yr = r; const g = clamp((f - r) / (2 * b), -.9, .9), my = (f + r) / 2; if (dt >= 1) { this.y = my; this.grade = g; } else { this.y += (my - this.y) * ease(dt, Math.abs(my - this.y) > .25 ? 9 : 22); this.y = Math.max(this.y, my - .06); this.grade += (g - this.grade) * ease(dt, 12); } }
  step(dt, inp, spec) {
    this.spec = spec; if (dt <= 0) return; this._look(); const n = Math.ceil(dt / .012), d = dt / n; for (let i = 0; i < n; i++) this._sub(d, inp, spec); this._ground(dt); this._after(dt, inp);
  }
  _sub(dt, inp, spec) {
    const g = GROUND[this.surface], tough = spec.rough ?? 1, cap = 1 - (1 - g.cap) * tough, roll = g.roll * (.4 + .6 * tough), wet = 1 - .22 * (this.ctx.U.uWet.value || 0), W = this.W;
    // --- along the road. Hills use the ground 2.5 m before and behind, so small steps in the map do not jerk.
    const fx = Math.sin(this.h), fz = Math.cos(this.h), s = clamp((W.surfaceAt(this.x + fx * 2.5, this.z + fz * 2.5, this.y + 1.5) - W.surfaceAt(this.x - fx * 2.5, this.z - fz * 2.5, this.y + 1.5)) / 5, -.45, .45); this.slope += (s - this.slope) * ease(dt, 7);
    const hill = G * .72 * this.slope / Math.hypot(1, this.slope), spr = inp.sprint && !inp.back, top = (spr ? spec.sprint : spec.vmax) * cap * (inp.limit ?? 1); let v = this.v, a = 0; const gas = inp.gas * (inp.brake > .5 ? 0 : 1);
    if (gas > 0 && v > -.3) { const push = Math.min(spec.motor ? 2.7 : spr ? 2.5 : 1.75, (spec.motor ? 9 : (spr ? 6.4 : 3.3)) * spec.power / 1.7 / Math.max(v, .8)); this.power = gas * clamp((top * (.35 + .65 * gas) - v) / .7, 0, 1); a += push * this.power; } else this.power = 0;
    const dir = Math.sign(v) || 0; a -= dir * (roll + .0044 * spec.drag * v * v); a -= hill;
    if (v > top * 1.02 && cap < .99) a -= (v - top) * 1.6;                                    // soft ground slows you down
    if (inp.brake > 0 && v > 0) a -= spec.brake * inp.brake * wet;
    let nv = v + a * dt; const hold = inp.brake > 0 || (!gas && !inp.back);
    if (v > 0 && nv < 0 && (hold || v < .3)) nv = 0; if (v === 0 && hold && (inp.brake > 0 || Math.abs(hill) < .9)) nv = 0; else if (v === 0 && hold && !inp.brake) nv = clamp(nv, -.0, 2);   // rolls away only on a steep slope, forwards
    if (gas > .3 && nv < 1.25) nv = Math.max(nv, Math.min(.75 + .5 * cap, v + 1.6 * dt));                                                                     // push the bike when a hill is too steep
    if (inp.back && v <= .02) { this.back += dt; if (this.back > .12) nv = Math.max(-1.25, Math.min(v, 0) - 2 * dt); } else if (v < 0) nv = Math.min(0, v + 5 * dt); if (!inp.back) this.back = 0; this.v = v = clamp(nv, -1.25, 16);
    // --- turning: the tighter the curve and the faster, the more lean; limited by grip
    const av = Math.abs(v), kt = -inp.steer * this.kMax(spec); this.k += (kt - this.k) * ease(dt, av < 3 ? 8 : 5.2); const yaw = v * this.k; this.yaw = yaw; this.h = wrap(this.h + yaw * dt);
    const lt = clamp(-Math.atan(v * v * this.k / G) * .96, -.62, .62); this.leanV += ((lt - this.lean) * 90 - this.leanV * 15) * dt; this.lean += this.leanV * dt;
    this.x += Math.sin(this.h) * v * dt; this.z += Math.cos(this.h) * v * dt; this.dist += av * dt; this._walls(dt, inp); this._edge(dt);
  }
  /** Tightest curve (1 / radius) possible at this speed on this ground. */
  kMax(spec) { const wet = 1 - .22 * (this.ctx.U.uWet.value || 0); return Math.min(1 / 1.75, 5.4 * GROUND[this.surface].grip * wet / Math.max(this.v * this.v, .5)) * (spec.id === 'lipat' ? 1.08 : 1); }
  _walls(dt, inp) {
    const y0 = this.y + .25, y1 = this.y + 1.5; for (const [o, r] of [[.55, .3], [-.4, .28]]) {
      const cx = this.x + Math.sin(this.h) * o, cz = this.z + Math.cos(this.h) * o, on = (nx, nz, dep, soft) => {
        dep = Math.min(dep, .35); this.x += nx * dep * (soft || 1); this.z += nz * dep * (soft || 1); const fx = Math.sin(this.h), fz = Math.cos(this.h), dot = (fx * nx + fz * nz) * Math.sign(this.v || 1); if (dot >= -.02) return; const imp = -dot * Math.abs(this.v);
        if (imp > .9 && this.bumpT <= 0) { this.bumpT = .4; this.hit = Math.min(1, imp / 7); this.shakeV += .25 * this.hit; this.ctx.emit('bump', this.hit); } this.v *= 1 - Math.min(.97, dot * dot * (imp > .9 ? .85 : .18)); if (o < 0 || this.v < 0) return;
        let tx = fx - nx * (fx * nx + fz * nz), tz = fz - nz * (fx * nx + fz * nz); if (Math.hypot(tx, tz) < .12) { const s = inp.steer > .1 ? 1 : inp.steer < -.1 ? -1 : this.side || (this.side = this._open(nx, nz)); tx = -nz * -s; tz = nx * -s; } else this.side = 0; const da = wrap(Math.atan2(tx, tz) - this.h); this.h = wrap(this.h + clamp(da, -1, 1) * Math.min(1, dt * (2.2 + Math.abs(this.v) * 2.4))); };
      this.walls.hit(cx, cz, r, y0, y1, on); const ob = this.ctx.modules.life?.obstacles; if (ob) for (const b of ob) { const dx = cx - b.x, dz = cz - b.z, q = (b.r || .4) + r; if (dx > q || dx < -q || dz > q || dz < -q) continue; const l = Math.hypot(dx, dz); if (l < q && l > 1e-4) on(dx / l, dz / l, q - l, .5); }
    }
  }
  _open(nx, nz) { let best = 1, bd = -1; for (const s of [1, -1]) { let d = 0; for (; d < 5; d += .5) if (this.walls.blocked(this.x + nx * .3 + nz * s * d, this.z + nz * .3 - nx * s * d, .3, this.y + .25, this.y + 1.5)) break; if (d > bd) { bd = d; best = s; } } return best; }
  _edge(dt) { const W = this.W, m = 36, dx = this.x < W.x0 + m ? 1 : this.x > W.x1 - m ? -1 : 0, dz = this.z < W.z0 + m ? 1 : this.z > W.z1 - m ? -1 : 0; this.atEdge = !!(dx || dz); if (!this.atEdge) return; if (Math.sin(this.h) * dx + Math.cos(this.h) * dz < .35) this.h = wrap(this.h + clamp(wrap(Math.atan2(dx, dz) - this.h), -1, 1) * Math.min(1, dt * .45 * Math.max(1, this.v))); this.x = clamp(this.x, W.x0 + 6, W.x1 - 6); this.z = clamp(this.z, W.z0 + 6, W.z1 - 6); }
  _after(dt, inp) {
    this.bumpT -= dt; this.hit *= Math.exp(-dt * 5); const g = GROUND[this.surface], f = Math.min(1, Math.abs(this.v) / 4), q = this.dist; const a = g.bump * (this.spec.rough ? .7 : 1) * f; this.rough = a; const n = Math.sin(q * 7.3) * .5 + Math.sin(q * 13.7 + 1) * .35 + Math.sin(q * 23.1 + 2) * .3; this.shakeV += (-this.shake * 520 - this.shakeV * 24) * Math.min(dt, .02); this.shake += this.shakeV * dt; this.wob = n * a;
    if (inp.gas > .5 && !inp.brake && Math.abs(this.v) < .35) { this.stuck += dt; if (this.stuck > 3.5) { this.stuck = 0; this.reset(); } } else this.stuck = Math.max(0, this.stuck - dt * 2);
  }
  /** After being put somewhere (map, link, still picture): slide out of any wall, or use the closest free spot, or else the closest street. */
  unwall() {
    const at = [[.55, .3], [-.4, .28]], inside = (x, z) => at.some(([o, r]) => this.walls.blocked(x + Math.sin(this.h) * o, z + Math.cos(this.h) * o, r - .02, this.y + .25, this.y + 1.5)); if (!inside(this.x, this.z)) return false; const x0 = this.x, z0 = this.z, d = this.dist, put = (x, z) => { this.place(x, z, this.h, this.v); this.dist = d; return true; };
    for (let n = 0; n < 10 && inside(this.x, this.z); n++) for (const [o, r] of at) this.walls.hit(this.x + Math.sin(this.h) * o, this.z + Math.cos(this.h) * o, r, this.y + .25, this.y + 1.5, (nx, nz, dep) => { this.x += nx * dep; this.z += nz * dep; }); if (!inside(this.x, this.z) && Math.hypot(this.x - x0, this.z - z0) < 4) return put(this.x, this.z);
    for (let r = .75; r < 7; r += .75) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r; if (!inside(x, z)) return put(x, z); } this.x = x0; this.z = z0; return this.reset();
  }
  /** Back onto the closest street, on the left-hand side, facing the way you were going. */
  reset() {
    const W = this.W, r = W.nearestRoad(this.x, this.z, 60, { maxCls: 9 }) || W.nearestRoad(this.x, this.z, 500, { maxCls: 9 }); if (!r) return false; const f = Math.sin(this.h) * r.dirx + Math.cos(this.h) * r.dirz >= 0 ? 1 : -1;
    for (const o of [0, 3, -3, 6, -6, 10, -10, 16, -16]) { const p = W.along(r.e, clamp(r.s + o, 0, r.e.len)), dx = p.dx * f, dz = p.dz * f, k = Math.min(r.e.w * .24, 1.5), x = p.x + dz * k, z = p.z - dx * k; if (this.walls.blocked(x, z, .5, p.y + .2, p.y + 1.5)) continue; const d = this.dist; this.place(x, z, Math.atan2(dx, dz)); this.dist = d; this.ctx.emit('reset'); return true; } return false;
  }
}
export { clamp, wrap, ease };
