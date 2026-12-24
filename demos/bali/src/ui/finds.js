// The game: notices when you come near something, keeps the passport, the distance, your track and how much of each street you have ridden.
import { FINDS } from '../content/finds.js'; import { LAND } from '../world.js'; import { load, save, clamp } from './dom.js'; import { pinOf } from './mapart.js';
const KEY = 'keliling.save', BIN = 20;
export class Finds {
  constructor(ctx) {
    this.ctx = ctx; this.W = ctx.world; const s = this.s = load(KEY, { v: 1, found: {}, dist: 0, wet: 0, bins: {}, track: [], last: null }); this.byId = Object.fromEntries(FINDS.map(f => [f.id, f])); this.clock = 0; this.slow = 0; this.saveIn = 0; this.prev = null; this.spots = []; this.stay = 0; this.roll = 0;
    this.pins = FINDS.map(f => ({ f, at: pinOf(this.W, f) })); this.cover = {};
    for (const f of FINDS) if (f.where.ride === 'cover') { const E = this.W.edges.filter(e => this.W.roadName(e) === f.where.street), off = new Map(); let n = 0; for (const e of E) { off.set(e, n); n += Math.max(1, Math.ceil(e.len / BIN)); } this.cover[f.id] = { off, n, set: new Set(s.bins[f.id] || []) }; }
    const names = this.W.placeNames, P = this.W.placeXZ; this.warung = []; for (let i = 0; i < names.length; i++) if (/warung/i.test(names[i])) this.warung.push(P[i * 3] / 10, P[i * 3 + 1] / 10);
    this.lists = { kulkul: this.W.sites.filter(q => q.kind === 'temple' || q.id === 'puradesa' || q.id === 'dalemubud' || q.id === 'gununglebah').map(q => [q.x, q.z, Math.max(q.w, q.d) / 2]).concat([[-127, 414, 8], [52, -515, 8]]) };
    ctx.on('bell', () => this.rang = 1); ctx.on('teleport', () => { this.prev = null; const t = s.track; if (t.length && t[t.length - 1] !== null) t.push(null); }); addEventListener('pagehide', () => this.store());
  }
  has(id) { return !!this.s.found[id]; }
  get count() { return FINDS.filter(f => this.has(f.id)).length; }
  get total() { return FINDS.length; }
  progress(f) { const w = f.where; if (this.has(f.id)) return 1; if (w.ride === 'cover') { const c = this.cover[f.id]; return clamp(c.set.size / c.n / w.need, 0, 1); } if (w.ride === 'dist') return clamp(this.s.dist / w.need, 0, 1); if (w.ride === 'rain') return clamp(this.s.wet / w.need, 0, 1); return 0; }
  store() { const s = this.s, p = this.ctx.player; for (const k in this.cover) s.bins[k] = [...this.cover[k].set]; if (this.moved) s.last = [Math.round(p.pos.x), Math.round(p.pos.z), Math.round(p.heading * 57.3)]; const T = s.track; if (T.length > 6000) { let i = 0; while (T.length - i > 5400) i += T[i] === null ? 1 : 2; T.splice(0, i); } /* whole points only: x and z must stay in step */ save(KEY, s); }
  reset() { this.s.found = {}; this.s.dist = this.s.wet = 0; this.s.track = []; this.s.bins = {}; for (const k in this.cover) this.cover[k].set.clear(); this.store(); }
  hours(f) { if (!f.when) return true; const h = ((this.ctx.hour % 24) + 24) % 24, [a, b] = f.when.hours; return a <= b ? h >= a && h <= b : h >= a || h <= b; }
  /** Distance from the rider to the nearest matching prop, or Infinity. fn collects the positions. */
  props(re, r, fn) { const { x, z } = this.ctx.player.pos, R = new RegExp(re, 'i'); let d = Infinity; this.ctx.tiles?.near(x, z, r, t => { for (const k in t.insts) if (R.test(k)) for (let a = t.insts[k], i = 0; i < a.length; i += 11) { const q = Math.hypot(a[i] - x, a[i + 2] - z); if (q < d) d = q; if (fn && q < r) fn(a[i], a[i + 2]); } }); return d; }
  /** The same for the little field shrines, which are known by their round post (radius w.post) standing in a rice field. */
  posts(w, r, fn) { const { x, z } = this.ctx.player.pos, W = this.W; let d = Infinity; this.ctx.tiles?.near(x, z, r, t => { const c = t.cols; if (c) for (let i = 0; i < c.length; i += 7) if (Math.abs(c[i + 2] - w) < .001 && !c[i + 3] && W.landAt(c[i], c[i + 1]) === LAND.paddy) { const q = Math.hypot(c[i] - x, c[i + 1] - z); if (q < d) d = q; if (fn && q < r) fn(c[i], c[i + 1]); } }); return d; }
  beside(land, r) { const { x, z } = this.ctx.player.pos, L = LAND[land], W = this.W; for (let i = 0; i < 9; i++) { const a = i * .785, q = i ? r : 0; if (W.landAt(x + Math.cos(a) * q, z + Math.sin(a) * q) === L) return true; } return false; }
  near(f) {
    const w = f.where, { x, z } = this.ctx.player.pos, W = this.W; if (w.ride) { if (w.ride === 'bell') return this.rang && Math.hypot(x - w.at[0], z - w.at[1]) < w.r; return this.progress(f) >= 1; }
    if (w.at && Math.hypot(x - w.at[0], z - w.at[1]) < w.r) return true;
    if (w.street) { const r = W.nearestRoad(x, z, w.r); if (r && w.street.split('|').includes(W.roadName(r.e))) return true; }
    if (w.site) { const s = W.site(w.site), dx = x - s.x, dz = z - s.z, c = Math.cos(s.rot), n = Math.sin(s.rot), a = Math.max(0, Math.abs(dx * c - dz * n) - s.w / 2), b = Math.max(0, Math.abs(dx * n + dz * c) - s.d / 2); if (Math.hypot(a, b) < w.r) return true; }
    if (w.near && this.lists[w.near].some(q => Math.hypot(x - q[0], z - q[1]) < q[2] + w.r * .5)) return true;
    if (w.post) return this.posts(w.post, w.r) < w.r;
    if (w.place === 'warung') return this.stay > .8 && this.closest(this.warung, x, z) < w.r;
    if (w.prop && this.props(w.prop, w.r) < w.r) return !w.land || f.id === 'herons' || this.beside(w.land, 14);
    if (w.land && (!w.prop || f.id === 'herons') && this.beside(w.land, f.id === 'herons' ? 22 : w.r)) return true;
    return false;
  }
  closest(L, x, z) { let d = 1e9; for (let i = 0; i < L.length; i += 2) { const q = Math.hypot(L[i] - x, L[i + 1] - z); if (q < d) d = q; } return d; }
  update(dt) {
    const p = this.ctx.player, s = this.s, { x, z } = p.pos; if (this.prev) { const d = Math.hypot(x - this.prev[0], z - this.prev[1]); if (d < 8) { s.dist += d; this.roll += d; if (this.ctx.rain > .25) s.wet += d; if (d > .01) this.moved = true; } } this.prev = [x, z];
    this.stay = Math.abs(p.speed) < .6 ? this.stay + dt : 0; const t = s.track, n = t.length; if (n < 2 || t[n - 1] === null || Math.hypot(t[n - 2] - x, t[n - 1] - z) > 9) t.push(Math.round(x), Math.round(z));
    if ((this.clock += dt) < .25) return; this.clock = 0; if ((this.saveIn += .25) > 12) { this.saveIn = 0; this.store(); }
    for (const id in this.cover) { const c = this.cover[id], r = this.W.nearestRoad(x, z, 1.6, { skip: e => !c.off.has(e) }); if (r) c.set.add(c.off.get(r.e) + Math.min(Math.ceil(r.e.len / BIN) - 1, Math.floor(r.s / BIN))); }
    if (this.roll > 14 || this.rang) for (const f of FINDS) if (!this.has(f.id) && this.hours(f) && (this.roll > 14 || f.where.ride) && this.near(f)) { s.found[f.id] = Date.now(); this.store(); this.ctx.emit('found', f.id); break; } this.rang = 0;
    if ((this.slow += .25) > 1.5) { this.slow = 0; this.look(); }
  }
  /** Finds you could reach from here, for the little flowers on the round map. */
  look() { const { x, z } = this.ctx.player.pos, out = []; for (const { f, at } of this.pins) if (at && Math.hypot(at[0] - x, at[1] - z) < 1200) out.push([at[0], at[1], this.has(f.id), f.id]); for (const f of FINDS) if (!this.has(f.id) && (f.where.prop || f.where.post) && this.hours(f)) { let b = null, d = 1e9; this[f.where.post ? 'posts' : 'props'](f.where.post || f.where.prop, 130, (a, c) => { const q = Math.hypot(a - x, c - z); if (q < d) { d = q; b = [a, c, false, f.id]; } }); if (b) out.push(b); } this.spots = out; }
  /** The closest find still missing that has a fixed place. */
  next() { const { x, z } = this.ctx.player.pos; let b = null, d = 1e9; for (const { f, at } of this.pins) if (at && f.g === 'places' && !this.has(f.id)) { const q = Math.hypot(at[0] - x, at[1] - z); if (q < d) { d = q; b = { f, at, d }; } } return b; }
}
