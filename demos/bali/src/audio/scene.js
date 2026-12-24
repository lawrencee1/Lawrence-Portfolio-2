// The living surroundings: which beds of sound are up, and which animal, person or thing calls next, from what is really around the rider on the map.
import { LAND, ROAD } from '../world.js'; import { rng, clamp, lerp, smooth, calm } from './dsp.js';
/** 1 between a and b (hours, may pass midnight), sliding in and out over f hours. */
export const during = (h, a, b, f = .6) => { const w = (b - a + 24) % 24 || 24, x = (h - a + 24) % 24, y = x > w + f ? x - 24 : x; return clamp(Math.min((y + f) / f, (w + f - y) / f)); };
const NATURE = new Set([LAND.jungle, LAND.sanctuary]), BED = { wind: .4, grass: .34, leaves: .3, river: .5, trickle: .26, rain: .42, street: .32, market: .24, insects: .15, crickets: .22, frogs: .23 };
const VEHICLE = /scoot|motor|car|mpv|hatch|van|truck|bemo|bus|pickup/i;
export class Scene {
  constructor(ac, bank, out, wet, ear, ctx, seed = 5) {
    Object.assign(this, { ac, bank, out, wet, ear, ctx, r: rng(seed), beds: {}, live: 0, e: null, tick: 0, gust: 0, gt: 0, movers: [], temples: null, passT: 6, last: {} });
  }
  // ---------------------------------------------------------------- what is here
  look() {
    const { ear, ctx } = this, W = ctx.world, { x, z } = ear, h = ctx.hour, n = {}; let tot = 0, up = 0; const y = W.heightAt(x, z);
    for (const [R, w] of [[8, 3], [28, 2], [65, 1.2]]) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + R, k = W.landAt(x + Math.sin(a) * R, z + Math.cos(a) * R); n[k] = (n[k] || 0) + w; tot += w; if (R > 60) up += W.heightAt(x + Math.sin(a) * R, z + Math.cos(a) * R) - y; }
    const s = k => (n[k] || 0) / tot, road = W.nearestRoad(x, z, 70, { maxCls: ROAD.tertiary }), wat = W.nearestWater(x, z, 120, ['river', 'stream']), lane = W.nearestRoad(x, z, 12), big = wat?.w.kind === 'river' ? 1 : .42, homes = Math.min(1, W.buildingsIn(x - 45, z - 45, x + 45, z + 45).length / 26); this.temples ||= W.sites.filter(q => q.kind === 'temple' || /pura|dalem|gunung|saraswati/i.test(q.id)); let temple = null, td = 1e9; for (const q of this.temples) { const d = Math.hypot(q.x - x, q.z - z); if (d < td) { td = d; temple = q; } }
    const mk = W.site('market'), mkd = mk ? Math.hypot(mk.x - x, mk.z - z) : 1e9, open = s(LAND.ridge) + s(LAND.paddy) * .55 + s(LAND.grass) * .5 + s(LAND.pitch) * .4;
    return this.e = {
      h, y, jungle: s(LAND.jungle) + s(LAND.sanctuary), sanctuary: s(LAND.sanctuary), paddy: s(LAND.paddy), ridge: s(LAND.ridge), green: s(LAND.jungle) + s(LAND.sanctuary) + s(LAND.garden) + s(LAND.paddy) * .5, open, homes, up: clamp(ear.y - y - 6, 0, 80) / 80,
      road: road ? clamp(1 - Math.max(0, road.edge) / 70) * (road.e.cls <= ROAD.tertiary ? 1 : .6) : 0, roadAt: road, lane, water: wat ? big * (clamp(1 - Math.max(0, wat.dist) / 110)) ** 1.8 : 0, waterAt: wat, gorge: clamp(up / 8 / 14), temple, td, crowd: Math.max(clamp(1 - mkd / 110) * during(h, 6, 17), .75 * (road ? clamp(1 - Math.max(0, road.edge) / 25) : 0) * homes * during(h, 9, 21.5, 1)),
      dawn: during(h, 5, 7, .8), morn: during(h, 5.7, 10, 1.2), day: during(h, 7, 17.2, 1), late: during(h, 15.6, 18.3, .7), night: during(h, 18.7, 5.2, .7), dry: 1 - smooth(.05, .5, ctx.rain), rain: ctx.rain,
    };
  }
  // ---------------------------------------------------------------- beds
  bed(name, src, g, set) {
    let b = this.beds[name]; const now = this.ac.currentTime; if (!b) { if (g < .004 || !this.bank(src)) return; const s = this.ac.createBufferSource(), G = this.ac.createGain(), f = this.ac.createBiquadFilter(); s.buffer = this.bank(src); s.loop = true; s.playbackRate.value = set?.rate || 1; f.type = set?.type || 'lowpass'; f.frequency.value = set?.f || 12000; f.Q.value = set?.q || .4; G.gain.value = 0; calm(f.frequency, G.gain); s.connect(f); f.connect(G); G.connect(this.out); s.start(now, this.r() * s.buffer.duration); b = this.beds[name] = { s, G, f, off: 0, g: 0, hz: 0 }; }
    if (Math.abs(g - b.g) > .015 * (b.g + .05) || g < .004) { b.g = g; b.G.gain.setTargetAtTime(g * BED[name], now, set?.tc || 1.1); } if (set?.f && Math.abs(set.f - b.hz) > b.hz * .03) { b.hz = set.f; b.f.frequency.setTargetAtTime(set.f, now, .8); } if (g < .004) { b.off += .25; if (b.off > 7) { b.s.stop(); b.G.disconnect(); delete this.beds[name]; } } else b.off = 0;
  }
  mix(e) {
    const gust = this.gust, high = 1 - e.up * .75, dry = .35 + .65 * e.dry;
    this.bed('wind', 'wind', .05 + (.5 * e.ridge + .22 * e.open + .5 * e.up) * (.5 + gust), { f: 260 + 420 * gust * (.4 + e.open) });
    this.bed('grass', 'wind', (.75 * e.ridge + .3 * e.paddy + .2 * e.open) * (.15 + gust) * high, { type: 'bandpass', f: 3300 + 1500 * gust, q: .5, rate: 1.31 }); this.bed('leaves', 'wind', e.jungle * (.12 + .8 * gust) * high, { type: 'bandpass', f: 1500 + 700 * gust, q: .5, rate: .83 });
    this.bed('river', 'river', e.water * (.8 + .5 * e.gorge) * high, { f: 900 + 6500 * e.water, tc: .7 }); this.bed('trickle', 'trickle', clamp(e.paddy * 1.3 - .15) * .8 * high, { f: 5200 }); this.bed('rain', 'rain', smooth(.02, 1, e.rain) * (.35 + .75 * e.rain), { f: 3200 + 6500 * e.rain, tc: 1.6 });
    const traffic = lerp(.12, 1, during(e.h, 6.5, 21, 1.5)); this.bed('street', 'street', (e.road * .9 + e.homes * .25) * traffic * high, { f: 500 + 2600 * e.road }); this.bed('market', 'market', e.crowd * .8 * high * (.5 + .5 * e.dry), { f: 1500, type: 'lowpass' });
    this.bed('insects', 'insects', (e.green * .75 + .04) * e.day * dry * high, { f: 9000 }); this.bed('crickets', 'crickets', (.3 + .7 * e.green) * e.night * (.3 + .7 * e.dry) * high * (1 - .5 * e.road), { f: 9000 }); this.bed('frogs', 'frogs', clamp(e.paddy * 1.7 + (e.water > .4 ? .12 : 0) + e.rain * e.green * .3) * e.night * high, { f: 5200 });
  }
  // ---------------------------------------------------------------- single calls
  /** Play a sound at a place on the map. o: { g, ref, rate, wet, lp, at } */
  call(name, x, z, o = {}) {
    const b = this.bank(name); if (!b || this.live > 12) return; const { ac } = this, h = this.ear.hear(x, z, o.ref || 10), g = (o.g ?? .3) * 1.5 * h.g; if (g < .003) return; const t = Math.max(ac.currentTime, o.at || 0), s = ac.createBufferSource(), G = ac.createGain(), P = ac.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (.97 + this.r() * .06); G.gain.value = g; P.pan.value = h.pan;
    const lp = Math.min(h.lp, o.lp || 2e4); let n = s, f; if (lp < 9000) { f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = .3; s.connect(f); n = f; } n.connect(G); G.connect(P); P.connect(this.out); const w = ac.createGain(); w.gain.value = o.wet ?? clamp(.15 + h.d / 90, 0, 1.1); P.connect(w); w.connect(this.wet); this.live++; s.start(t); s.onended = () => { this.live--; P.disconnect(); w.disconnect(); }; return { s, G, P, f };
  }
  /** Somewhere d0 to d1 metres away, if possible on one of these land classes. */
  spot(d0, d1, lands) { const { ear, r } = this, W = this.ctx.world; let x, z; for (let i = 0; i < 7; i++) { const a = r() * 6.283, d = lerp(d0, d1, r()); x = ear.x + Math.sin(a) * d; z = ear.z + Math.cos(a) * d; if (!lands || lands.has(W.landAt(x, z))) break; } return [x, z]; }
  calls(e, dt) {
    const r = this.r, hi = 1 - e.up, dry = e.dry, now = this.ac.currentTime, p = (perMin, gap, key, f) => { if (perMin > 0 && r() < perMin * dt / 60 && now > (this.last[key] || 0)) { this.last[key] = now + gap; f(); } }, at = (n, d0, d1, o, lands) => this.call(n, ...this.spot(d0, d1, lands), o), of = (...a) => a[Math.floor(r() * a.length)], quiet = 1 - .5 * e.road, birds = dry * hi;
    // birds: a full morning, a slower day, a small evening
    p((7 * e.morn + 2 * e.day + 3 * e.late) * (.3 + e.green) * birds, 1, 'bulbul', () => { const s = this.spot(12, 55); this.call(of('bulbul0', 'bulbul1'), ...s, { g: .15, rate: .92 + r() * .16 }); if (r() < .5) this.call(of('bulbul0', 'bulbul1'), ...s, { g: .13, at: now + 1.7 + r() }); });
    p((3.2 * e.morn + 1.8 * e.day + 1.5 * e.late) * birds * (.4 + e.green), 6, 'dove', () => { const s = this.spot(20, 70), n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) this.call('dove', ...s, { g: .15, at: now + i * 1.9 }); });
    p((1.5 * e.morn + .8 * e.day) * birds * e.homes, 9, 'perkutut', () => { const s = this.spot(10, 35); for (let i = 0; i < 2; i++) this.call('perkutut', ...s, { g: .1, at: now + i * 3.1 }); });                                                     // kept in a cage under the eaves of many houses
    p((2.2 * e.morn + 1.4 * e.day) * birds * (.2 + e.green), 5, 'tailor', () => at('tailor', 10, 40, { g: .085, rate: .9 + r() * .2 })); p((3 * e.morn + 2 * e.day) * birds * (.2 + e.green), 3, 'sunbird', () => at('sunbird', 6, 28, { g: .06 })); p((.9 * e.morn + .6 * e.day + .5 * e.late) * birds * clamp(e.paddy + e.water), 14, 'king', () => at('kingfisher', 30, 90, { g: .16 }));
    p((3 * e.day + 6 * e.late) * birds * e.open, 2, 'swift', () => at('swift', 10, 45, { g: .05 })); p((1.1 * e.dawn + .35 * e.late + .2 * e.morn) * birds * e.green, 40, 'koel', () => at('koel', 70, 160, { g: .3 })); p(1.6 * e.night * dry * hi * e.green, 7, 'owl', () => { const s = this.spot(40, 110); for (let i = 0; i < 3; i++) this.call('owl', ...s, { g: .16, at: now + i * 3.4 }); });
    // yards: roosters at dawn (and whenever they like), dogs, brooms, the house gecko
    p((9 * during(e.h, 4.4, 6.8, .6) + 1.3 * e.day) * hi * clamp(e.homes * 1.2 + .15) * (.4 + .6 * dry), 1.5, 'rooster', () => at(of('rooster0', 'rooster1'), 25, 130, { g: .3, rate: .92 + r() * .16 })); p((1.1 * e.night + .5 * e.day) * hi * (.25 + e.homes), 9, 'dog', () => { const s = this.spot(50, 150), n = of('dog0', 'dog1'); for (let i = 0; i < 1 + r() * 2.5; i++) this.call(n, ...s, { g: .28, at: now + i * (1.9 + r()) }); });
    p(3 * during(e.h, 5.6, 8.4, .6) * e.homes * dry * (1 - e.road), 6, 'sweep', () => at('sweep', 8, 26, { g: .14, lp: 7000 })); p(1.3 * e.night * hi * clamp(.3 + e.homes + e.jungle), 22, 'tokek', () => at('tokek', 10, 45, { g: .22 }));
    // fields and forest
    p(6 * e.late * dry * hi * clamp(e.green * 1.2 + .12), 3, 'tonggeret', () => at(of('tonggeret0', 'tonggeret1'), 18, 80, { g: .15, rate: .93 + r() * .15, wet: .5 }, NATURE)); p(.8 * e.day * dry * hi * e.jungle, 12, 'tonggeret', () => at('tonggeret1', 40, 100, { g: .13, wet: .6 }, NATURE));
    p((5 * e.night + 3 * e.rain) * hi * clamp(e.paddy * 1.6), 3, 'bull', () => { const a = this.spot(8, 40), b = this.spot(8, 40); for (let i = 0; i < 4; i++) { this.call('bull0', ...a, { g: .17, at: now + i * 1.15 }); this.call('bull1', ...b, { g: .15, at: now + .52 + i * 1.15 }); } }); p((4 * e.night + 5 * e.rain) * hi * clamp(e.green + e.water), 2, 'tree', () => at('treefrog', 5, 30, { g: .08 }));
    p(2.6 * this.gust * clamp(e.paddy * 1.4) * hi, 5, 'pindekan', () => at(of('pindekan0', 'pindekan1'), 25, 80, { g: .16 }));
    p(13 * e.sanctuary * (e.day + .25 * e.late) * (.5 + .5 * dry), .7, 'coo', () => at(of('coo0', 'coo1', 'coo2'), 5, 32, { g: .13, rate: .9 + r() * .25 })); p(4 * e.sanctuary * e.day, 3, 'chatter', () => at(of('chatter0', 'chatter1'), 10, 38, { g: .1, rate: .95 + r() * .2 }));
    // town
    p(4.5 * e.road ** 2 * e.homes * during(e.h, 7, 20.5, 1), 2.5, 'horn', () => { const q = e.roadAt; if (q) { const s = (r() < .5 ? -1 : 1) * (18 + r() * 45); this.call(of('horn0', 'horn1'), q.x + q.dirx * s, q.z + q.dirz * s, { g: .12, lp: 3600 }); } }); if (e.temple && e.td < 420) p(.07 * (during(e.h, 6, 8) + during(e.h, 16.5, 19.5)), 400, 'kulkul', () => this.call('kulkul', e.temple.x, e.temple.z, { g: .42, ref: 24, lp: 2400 }));
    p(75 * smooth(.08, .7, e.rain) * clamp(e.homes + e.jungle * .6), .12, 'drip', () => at(of('drip0', 'drip1', 'drip2'), 2, 11, { g: .035 + r() * .05, rate: .8 + r() * .5, wet: .3 }));
  }
  /** The street life tells us which creature is close and exactly where: { kind, x, z, d }. Extra to the calls above, so nothing depends on it. */
  near(o) {
    if (!o || !Number.isFinite(o.x + o.z)) return; const r = this.r, now = this.ac.currentTime, k = o.kind, once = (gap, chance, f) => { if (now < (this.last['n' + k] || 0) || r() > chance) return; this.last['n' + k] = now + gap * (.7 + r() * .8); f(); }, say = (n, g, more) => this.call(n, o.x, o.z, { g, ref: 5, wet: .25, ...more });
    if (k === 'monkey') once(1.6, .6, () => (o.d < 4.5 && (this.ctx.player.speed || 0) > 2 || r() < .25) ? say(r() < .5 ? 'chatter0' : 'chatter1', .15, { rate: .95 + r() * .25 }) : say('coo' + Math.floor(r() * 3), .16, { rate: .9 + r() * .25 }));
    else if (k === 'dog') once(9, .3, () => say(r() < .6 ? 'dog1' : 'dog0', .2, { rate: .95 + r() * .25 })); else if (k === 'rooster') once(16, .35, () => say(r() < .5 ? 'rooster0' : 'rooster1', .2, { rate: .95 + r() * .12 })); else if (k === 'hen') once(5, .6, () => say('cluck', .13, { rate: .9 + r() * .2 })); else if (k === 'heron') once(2, 1, () => say('flap', .16));
  }
  /** v: { delay, power } from the sky, or nothing. */
  thunder(v) { const k = clamp(v?.power ?? this.r()), at = this.ac.currentTime + clamp(v?.delay ?? lerp(9, 1, k), 0, 12), a = this.r() * 6.28; this.call(k > .75 ? 'thunder0' : 'thunder1', this.ear.x + Math.sin(a) * 60, this.ear.z + Math.cos(a) * 60, { g: lerp(.14, .36, k), ref: 70, at, wet: .5 }); }
  // ---------------------------------------------------------------- scooters and cars going by
  traffic(e, dt) {
    const { ear, ctx, r } = this, list = ctx.modules?.life?.obstacles; let near = []; if (list?.length !== undefined || list?.values) { for (const o of list.values()) { const x = o.x ?? o.pos?.x, z = o.z ?? o.pos?.z, vx = o.vx || 0, vz = o.vz || 0; if (x === undefined || o.kind === '' || (o.kind ? !VEHICLE.test(o.kind) : vx * vx + vz * vz < 4)) continue; const d = Math.hypot(x - ear.x, z - ear.z); if (d < 55) near.push({ key: o, x, z, vx, vz, d, far: 35, big: o.kind ? !/scoot|motor/i.test(o.kind) : (o.r || 0) > .8 }); } }
    else { // no traffic module: let a scooter pass now and then on the closest street
      this.passT -= dt * (e.roadAt ? .4 + e.road : 0) * during(e.h, 6, 22, 1.5); if (this.passT < 0 && e.roadAt && ctx.mode !== 'intro') { this.passT = 5 + r() * 14; const q = e.roadAt, s = r() < .5 ? 1 : -1, v = 7 + r() * 5, w = q.e.w * .24; this.fake = [...(this.fake || []).slice(-1), { x: q.x - q.dirx * s * 52 + q.dirz * s * w, z: q.z - q.dirz * s * 52 - q.dirx * s * w, vx: q.dirx * s * v, vz: q.dirz * s * v }]; }
      this.fake = (this.fake || []).filter(o => { o.x += o.vx * dt; o.z += o.vz * dt; const d = Math.hypot(o.x - ear.x, o.z - ear.z); if (d < 56) near.push({ key: o, ...o, d, far: 56 }); return d < 70; });
    }
    near.sort((a, b) => a.d - b.d); near = near.slice(0, 4); const t = this.ac.currentTime;
    this.movers = this.movers.filter(m => { const o = near.find(q => q.key === m.key); if (!o) { m.G.gain.setTargetAtTime(0, t, .15); m.s.stop(t + 1.2); m.s.onended = () => m.P.disconnect(); return false; } o.seen = true; this.pass(m, o, t); return true; });
    for (const o of near) if (!o.seen && this.movers.length < 4 && this.bank('engine')) { const { ac } = this, s = ac.createBufferSource(), G = ac.createGain(), P = ac.createStereoPanner(), f = ac.createBiquadFilter(); s.buffer = this.bank('engine'); s.loop = true; f.type = 'lowpass'; G.gain.value = 0; calm(f.frequency, P.pan, s.playbackRate); s.connect(f); f.connect(G); G.connect(P); P.connect(this.out); s.start(t, r()); const m = { key: o.key, s, G, P, f, k: (o.big ? .62 : .92) + r() * .2 }; this.movers.push(m); this.pass(m, o, t, true); }
  }
  pass(m, o, t, now) { const h = this.ear.hear(o.x, o.z, 3), dx = (this.ear.x - o.x) / h.d, dz = (this.ear.z - o.z) / h.d, close = (o.vx - this.ear.vx) * dx + (o.vz - this.ear.vz) * dz, v = Math.hypot(o.vx, o.vz), set = (p, x, tc) => now ? p.setValueAtTime(x, t) : p.setTargetAtTime(x, t, tc); set(m.s.playbackRate, m.k * (.55 + v * .062) * 343 / (343 - clamp(close, -30, 30) * 1.4), .06); set(m.P.pan, h.pan, .05); set(m.f.frequency, clamp(h.lp * .4 * (o.big ? .5 : 1), 300, 5200), .08); m.G.gain.setTargetAtTime(.34 * h.g * Math.min(1, .3 + v * .085) * smooth(o.far, o.far * .5, h.d), t, .09); }
  // ----------------------------------------------------------------
  update(dt) {
    if (!this.ctx.world) return; this.gt -= dt; if (this.gt < 0) { this.gt = 2.5 + this.r() * 5; this.goal = this.r() ** 1.5 * (.75 + .5 * (this.ctx.rain || 0)); } this.gust += ((this.goal ?? .3) - this.gust) * Math.min(1, dt * .45);
    this.tick -= dt; if (this.tick < 0 || !this.e) { this.tick = .25; this.mix(this.look()); this.calls(this.e, .25); } this.traffic(this.e, dt);
  }
}
