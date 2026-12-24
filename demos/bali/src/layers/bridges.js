// Bridges: road decks with girders, piers and railings, small footbridges, and the old suspension bridge at Campuhan.
// Materials: 'pavement' for asphalt and slabs (see roadside.js), 'concrete' for everything else (aux.y = wood, aux.z = painted metal).
import { FLAG, hash2 } from '../world.js';
import { KIND, WALK, beside, clamp, inside, pavementAt } from './roadside.js';
const GREY = 0xa8a296, DARK = 0x7f7a6e, STEEL = 0x2f4a3a, RUST = 0x5a4632, PLANK = 0x7a624a;
export function bridges(t, W, out) {
  if (t.lod < 2) for (const r of W.ramps) if (inside(t, r.x, r.z)) ramp(t, W, out, r);
  for (const e of W.edgesIn(t.x0, t.z0, t.x1, t.z1)) {
    if (!(e.flags & FLAG.bridge) || e.len < 3) continue; const c = W.along(e, e.len / 2); if (!inside(t, c.x, c.z) || W.siteAt(c.x, c.z, 2)) continue; // a landmark builder looks after its own bridge
    const B = profile(W, e); if (B.gap < .35) { if (t.lod < 2) curbs(W, out, e, B); continue; } if (t.lod === 2) { if (e.len > 25) far(W, out, e, B); continue; }
    if (/uspension/.test(W.roadName(e))) suspension(t, W, out, e, B); else if (e.w >= 2.6) road(t, W, out, e, B); else foot(t, W, out, e, B);
  }
}
/** A stone ramp from the end of a bridge down to a path (W.ramps): paved top, low walls, solid down to the ground. */
function ramp(t, W, out, r) {
  const e = r.e, m = out.mesh('concrete').at(), S = Array.from({ length: Math.ceil(r.run) + 1 }, (_, i, n = Math.ceil(r.run)) => r.run * i / n).map(s => r.end ? e.len - s : s).sort((a, b) => a - b), h = e.w / 2 + .35, y = s => r.y - .24 * (r.end ? e.len - s : s) + .02, B = { p: (s, o, k = 0) => { const q = beside(W, e, s, 1, o - e.w / 2); return [q[0], y(s) + k, q[1]]; } };
  m.setAux(80, 0, 0, 90); band(m, S, B, -h, h, 0, 0x9d978b); for (const q of [-1, 1]) { const o = q * h; m.setAux(170, 0, 0, 60); side(m, S, B, o + q * .22, -3.4, .34, 0x7f7a6e, q); side(m, S, B, o, -.1, .34, GREY, -q); m.setAux(120, 0, 0, 90); band(m, S, B, Math.min(o, o + q * .22), Math.max(o, o + q * .22), .34, 0xb4aea1); if (t.lod === 0) for (const s of [S[0], S.at(-1)]) { at(m, B.p(s, o + q * .11), dirAt(B, s)); m.box(0, .1, 0, .34, 1, .34, 0xa8a296); m.at(); } rails(out, B, S, o + q * .11); }
  m.setAux();
}
/** Deck height every metre or so: the mapped height, lifted where the bank is higher. y(s) = deck, g(s) = ground. */
function profile(W, e) {
  const n = Math.max(2, Math.ceil(e.len)), Y = [], Gd = []; let gap = 0; const wide = e.w / 2 + (e.flags & FLAG.sidewalk ? 1.2 : .1);
  for (let i = 0; i <= n; i++) { const s = e.len * i / n, p = W.along(e, s); let hi = -1e9; for (const o of [-1, -.5, 0, .5, 1]) { const q = beside(W, e, s, 1, o * wide - e.w / 2); hi = Math.max(hi, W.heightAt(q[0], q[1])); } const g = W.heightAt(p.x, p.z); Y.push(Math.max(p.y + .03, hi + .045)); Gd.push(g); gap = Math.max(gap, p.y - g); }
  const f = A => s => { const x = clamp(s / e.len, 0, 1) * n, i = Math.min(n - 1, x | 0); return A[i] + (A[i + 1] - A[i]) * (x - i); }; const y = f(Y), g = f(Gd);
  /** First and last place where the deck stands more than d above the ground. */
  const free = d => { let a = 0, b = e.len; while (a < e.len && y(a) - g(a) < d) a += .5; while (b > 0 && y(b) - g(b) < d) b -= .5; return a < b ? [a, b] : [e.len * .4, e.len * .6]; };
  return { y, g, gap, free, p: (s, o, h = 0) => { const q = beside(W, e, s, 1, o - e.w / 2); return [q[0], y(s) + h, q[1]]; } };
}
// ---------------------------------------------------------------- small parts
/** Long bar between two points, w wide and h high. */
function bar(m, a, b, w, h, col) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, H = Math.hypot(dx, dz), sx = H < 1e-3 ? 1 : -dz / H, sz = H < 1e-3 ? 0 : dx / H, ux = dx / l, uy = dy / l, uz = dz / l;
  const X = -sz * uy, Y = sz * ux - sx * uz, Z = sx * uy, P = (o, i, j) => [o[0] + (sx * i * w + X * j * h) / 2, o[1] + Y * j * h / 2, o[2] + (sz * i * w + Z * j * h) / 2]; // side = (sx,0,sz), up = side x along
  const A = [P(a, -1, -1), P(a, 1, -1), P(a, 1, 1), P(a, -1, 1)], C = [P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1)]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad(A[j], A[i], C[i], C[j], col); }
}
const post = (m, p, w, h, col, down = .1) => { m.at(p[0], p[1], p[2], 0); m.box(0, (h - down) / 2, 0, w, h + down, w, col, 'b'); m.at(); };
const at = (m, p, rot) => m.at(p[0], p[1], p[2], rot);
/** Ribbon over rows of s, between offsets a and b at height h above the deck. face: 1 up, -1 down. */
function band(m, S, B, a, b, h, col, face = 1, h2 = h) { for (let i = 0; i + 1 < S.length; i++) { const s = S[i], q = S[i + 1], A = B.p(s, a, h), C = B.p(s, b, h2), D = B.p(q, b, h2), E = B.p(q, a, h), uv = [[a, s], [b, s], [b, q], [a, q]]; if (face > 0) m.quad(A, C, D, E, col, uv); else m.quad(C, A, E, D, col, [uv[1], uv[0], uv[3], uv[2]]); } }
/** Upright face along the deck at offset o, from h0 to h1, seen from the +o side (out = 1) or the other (-1). */
function side(m, S, B, o, h0, h1, col, out) { for (let i = 0; i + 1 < S.length; i++) { const s = S[i], q = S[i + 1], a = B.p(s, o, h0), b = B.p(q, o, h0), c = B.p(q, o, h1), d = B.p(s, o, h1), uv = [[s, h0], [q, h0], [q, h1], [s, h1]]; if (out > 0) m.quad(a, b, c, d, col, uv); else m.quad(b, a, d, c, col, [uv[1], uv[0], uv[3], uv[2]]); } }
const rowsOf = (len, step, a = 0, b = len) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
/** True where another road or path joins the bridge at p: no railing there, or the way would be shut. */
const joins = (W, e, p) => { const r = W.nearestRoad(p[0], p[2], 6, { skip: q => q === e }); return !!r && r.edge < .15 && Math.abs(r.y - p[1]) < 1.6; };
/** The rows S without the panels where a way joins: a list of unbroken runs. */
const runs = (W, e, B, S, o) => { const out = []; let l = null; for (let i = 0; i + 1 < S.length; i++) { if ([.1, .5, .9].some(k => joins(W, e, B.p(S[i] + (S[i + 1] - S[i]) * k, o)))) { l = null; continue; } if (!l) out.push(l = [S[i]]); l.push(S[i + 1]); } return out; };
/** Something to stop the bike along a railing. */
function rails(out, B, R, o, w = .2) { const S = [R[0]]; for (let i = 1; i < R.length; i++) { const n = Math.ceil((R[i] - R[i - 1]) / 2.5); for (let k = 1; k <= n; k++) S.push(R[i - 1] + (R[i] - R[i - 1]) * k / n); } /* short pieces, or a long one cuts the corner of a bend */ for (let i = 0; i + 1 < S.length; i++) { const a = B.p(S[i], o), b = B.p(S[i + 1], o); out.collide((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.hypot(b[0] - a[0], b[2] - a[2]) + .1, w, Math.atan2(b[0] - a[0], b[2] - a[2]) - Math.PI / 2, Math.min(a[1], b[1]) - 1, Math.max(a[1], b[1]) + 1.2); } }
const dirAt = (B, s) => { const a = B.p(s - .3, 0), b = B.p(s + .3, 0); return Math.atan2(b[0] - a[0], b[2] - a[2]); };
/** Block of concrete across the deck from the ground up to h below the deck. */
function footing(W, m, B, s, w, d, h, col, moss = 200) { const p = B.p(s, 0), r = dirAt(B, s), c = Math.cos(r), n = Math.sin(r); let lo = 1e9; for (const q of [-1, 1]) for (const v of [-1, 1]) lo = Math.min(lo, W.heightAt(p[0] + c * q * w / 2 + n * v * d / 2, p[2] - n * q * w / 2 + c * v * d / 2)); const top = p[1] - h, y0 = lo - .8; if (top - y0 < .3) return; m.at(p[0], 0, p[2], r); m.setAux(moss, 0, 0, 90); m.box(0, (top + y0) / 2, 0, w, top - y0, d, col); m.at(); m.setAux(); }
// ---------------------------------------------------------------- bridges that lie on the ground: only a low kerb each side
function curbs(W, out, e, B) { const m = out.mesh('concrete').at(); for (const s of [-1, 1]) { const o = s * (e.w / 2 + .12); for (const S of runs(W, e, B, rowsOf(e.len, 1.5), o)) { m.setAux(120, 0, 0, 90); side(m, S, B, o + .1, -.8, .42, GREY, 1); side(m, S, B, o - .1, -.8, .42, GREY, -1); band(m, S, B, o - .1, o + .1, .42, 0xc2bcae); for (const q of [S[0], S.at(-1)]) { const p = B.p(q, o); at(m, p, dirAt(B, q)); m.box(0, .1, 0, .3, 1.1, .3, 0xc9c3b5); } m.at(); rails(out, B, S.length > 6 ? S.filter((_, i) => i % 4 === 0 || i === S.length - 1) : [S[0], S.at(-1)], o); } } m.setAux(); }
// ---------------------------------------------------------------- road bridges
function road(t, W, out, e, B) {
  const hi = t.lod === 0, m = out.mesh('concrete').at(), pv = out.mesh('pavement').at(), h = e.w / 2, sw = e.flags & FLAG.sidewalk ? 1.15 : .35, ed = h + sw, S = rowsOf(e.len, hi ? 1.5 : 6), [f0, f1] = B.free(.9), depth = e.len > 90 ? 1.5 : e.len > 40 ? 1.15 : .7;
  pv.setAux(KIND.asphalt, e.flags & FLAG.marked ? 255 : 0, 0, 100); if (hi && h > 2) { band(pv, S, B, -h, 0, 0, 0xffffff); band(pv, S, B, 0, h, 0, 0xffffff); } else band(pv, S, B, -h, h, 0, 0xffffff);
  const top = e.flags & FLAG.sidewalk ? .15 : .22;
  for (const q of [-1, 1]) { const a = q * h, b = q * ed, lo = Math.min(a, b), up = Math.max(a, b);
    pv.setAux(KIND.kerb, 255, 0, 100); side(pv, S, B, a, -.05, top, 0xffffff, -q); if (sw > 1) { band(pv, S, B, Math.min(a, a + q * .14), Math.max(a, a + q * .14), top, 0xffffff); pv.setAux(KIND.slab, 0, 0, 90); band(pv, S, B, Math.min(a + q * .14, b), Math.max(a + q * .14, b), top, 0xf0ece4); } else { m.setAux(60, 0, 0, 90); band(m, S, B, lo, up, top, 0xc2bcae); }
    // edge beam, girders and the shaded underside
    const L = rowsOf(e.len, hi ? 3 : 12, f0, f1); m.setAux(110, 0, 0, 90); side(m, S, B, b, -.45, top, 0xb4aea1, q); m.setAux(150, 0, 0, 60); for (const g of e.w > 5 ? [.8, .3] : [.7]) { const o = q * h * g; band(m, L, B, o - .22, o + .22, -depth, DARK, -1); side(m, L, B, o + .22, -depth, -.3, DARK, 1); side(m, L, B, o - .22, -depth, -.3, DARK, -1); }
    railing(hi, W, out, m, e, B, q * (ed - .12), top);
  }
  m.setAux(90, 0, 0, 60); band(m, rowsOf(e.len, hi ? 3 : 12, f0, f1), B, -ed, ed, -.45, 0x6f6a5f, -1);
  footing(W, m, B, f0, e.w + sw * 2, 1.4, .3, 0x99938a); footing(W, m, B, f1, e.w + sw * 2, 1.4, .3, 0x99938a);
  if (f1 - f0 > 70) { const n = Math.ceil((f1 - f0) / 32); for (let i = 1; i < n; i++) { const s = f0 + (f1 - f0) * i / n; if (B.y(s) - B.g(s) < 2.5) continue; const p = B.p(s, 0, -depth), r = dirAt(B, s); m.at(p[0], p[1], p[2], r); m.setAux(120, 0, 0, 60); m.box(0, -.5, 0, e.w + 1, 1, 1.4, 0x99938a, ''); for (const q of [-1, 1]) { const y = W.heightAt(p[0] + Math.cos(r) * q * h * .6, p[2] - Math.sin(r) * q * h * .6) - 1.5 - p[1]; m.cyl(q * h * .6, y, 0, .62, -1, .55, 0x99938a, hi ? 10 : 6, false); } m.at(); } }
  m.setAux(); pv.setAux();
}
/** Concrete posts with two painted pipes; carved end pillars. */
function railing(hi, W, out, m, e, B, o, base) {
  const N = Math.max(2, Math.round(e.len / (hi ? (e.len > 120 ? 3.6 : 2.2) : 10))), H = 1.02; for (const S of runs(W, e, B, rowsOf(e.len, e.len / N), o)) { const n = S.length - 1; m.setAux(100, 0, 0, 90);
  S.forEach((s, i) => { const p = B.p(s, o, base), end = i === 0 || i === n, r = dirAt(B, s); at(m, p, r); if (end) { m.setAux(150, 0, 0, 60); m.box(0, .5, 0, .5, 1.5, .5, 0x9a9486); m.box(0, 1.3, 0, .62, .12, .62, 0xb7b1a3); m.taper(0, 1.36, 0, .44, .44, 1.75, .08, .08, 0x8f8a7e, false); m.setAux(100, 0, 0, 90); } else m.box(0, H / 2, 0, .2, H, .2, 0xd0cabc); }); m.at();
  if (!hi) { m.setAux(60, 0, 0, 90); for (const h of [.5, .92]) for (let i = 0; i < n; i++) bar(m, B.p(S[i], o, base + h), B.p(S[i + 1], o, base + h), .1, .16, 0xc9c3b5); } else { m.setAux(0, 0, 200, 90); for (const h of [.42, .78]) for (let i = 0; i < n; i++) bar(m, B.p(S[i], o, base + h), B.p(S[i + 1], o, base + h), .07, .07, 0x6f8a80); m.setAux(60, 0, 0, 90); for (let i = 0; i < n; i++) bar(m, B.p(S[i], o, base + H + .03), B.p(S[i + 1], o, base + H + .03), .24, .1, 0xd4cec0); }
  rails(out, B, S.filter((_, i) => i % 3 === 0 || i === n), o, .3); } m.setAux();
}
// ---------------------------------------------------------------- footbridges
function foot(t, W, out, e, B) {
  const hi = t.lod === 0, m = out.mesh('concrete').at(), h = e.w / 2 + .1, S = rowsOf(e.len, hi ? 1.5 : 4), wild = e.cls === 10, [f0, f1] = B.free(.5), th = wild ? .1 : .22, top = wild ? PLANK : 0xa8a296;
  m.setAux(wild ? 40 : 90, wild ? 255 : 0, 0, 90); band(m, S, B, -h, h, 0, top); m.setAux(wild ? 60 : 130, 0, 0, 90); for (const q of [-1, 1]) side(m, S, B, q * h, -th - .1, 0, wild ? 0x5f4a34 : DARK, q); band(m, S, B, -h, h, -th - .1, 0x5c5648, -1);
  for (const q of [-1, 1]) { const o = q * (h - .06), col = wild ? 0xa88f55 : 0x3f6f73; for (const P of runs(W, e, B, rowsOf(e.len, 1.7), o)) { m.setAux(wild ? 40 : 0, wild ? 0 : 0, wild ? 0 : 200, 90); if (hi) for (const s of P) post(m, B.p(s, o), wild ? .09 : .06, 1, col, .25); for (const y of [.5, .98]) for (let i = 0; i + 1 < P.length; i++) bar(m, B.p(P[i], o, y), B.p(P[i + 1], o, y), .06, .06, col); rails(out, B, P.filter((_, i) => i % 3 === 0 || i === P.length - 1), o); } }
  footing(W, m, B, f0, h * 2 + .5, .9, .2, 0x8c8779); footing(W, m, B, f1, h * 2 + .5, .9, .2, 0x8c8779); ends(W, m, e, B, h); m.setAux();
}
/** Steps down to the path where the deck ends above the ground. */
function ends(W, m, e, B, h) { for (const [s, dir] of [[0, -1], [e.len, 1]]) { const g = B.y(s) - B.g(s), n = Math.ceil((g - .06) / .18), p = B.p(s, 0), r = dirAt(B, s); if (n < 1 || W.ramps.some(q => Math.hypot(q.x - p[0], q.z - p[2]) < 1)) continue; m.at(p[0], 0, p[2], r); m.setAux(120, 0, 0, 90); const y0 = B.g(s) - .5; for (let i = 0; i < n; i++) { const y = p[1] - (i + 1) * g / (n + 1); m.box(0, (y + y0) / 2, dir * (.16 + i * .3), h * 2, y - y0, .32, 0x9a9486); } m.at(); } m.setAux(); }
// ---------------------------------------------------------------- the old suspension bridge beside the Campuhan road bridge
/** Where the planks begin and end: the mapped line runs on to the middle of the street, the bridge stops at its pavement. */
function shores(W, e) {
  const h = e.w / 2, ok = s => [-h, 0, h].every(o => { const p = beside(W, e, s, 1, o - h), r = W.nearestRoad(p[0], p[1], 4, { skip: f => f === e || f.cls > 8 }); return !r || r.edge > (r.e.flags & FLAG.sidewalk ? .95 : .15); });
  let a = 0, b = e.len; while (a < e.len / 3 && !ok(a)) a += .1; while (b > e.len / 2 && !ok(b)) b -= .1; return [a, b];
}
/** A place for a cable's anchor block: straight on from the tower if it can, else the furthest free spot beside the way and off every road. */
function anchor(W, e, B, s, dir, o) {
  const p = B.p(s, o), q = B.p(s - dir, o), l = Math.hypot(p[0] - q[0], p[2] - q[2]), dx = (p[0] - q[0]) / l, dz = (p[2] - q[2]) / l, c = B.p(s, 0), k = 1 / Math.abs(o), nx = (p[0] - c[0]) * k, nz = (p[2] - c[2]) * k; let best = null, bv = -1e9;
  for (let d = 1.75; d <= 9; d += .25) for (let v = -.2; v <= 2.6; v += .2) {
    const x = p[0] + dx * d + nx * v, z = p[2] + dz * d + nz * v, val = d - v * 1.2; if (val <= bv || W.buildingAt(x, z, .8) >= 0 || W.siteAt(x, z, .8)) continue; const m = W.nearestRoad(x, z, 3, { skip: f => f === e || f.cls > 8 }), f = W.nearestRoad(x, z, 3, { skip: f => f.cls <= 8 });
    if (m && m.edge < (m.e.flags & FLAG.bridge ? 1.15 : m.e.flags & FLAG.sidewalk ? WALK : .2) + .5 || f && f.edge < .75) continue; best = [x, z]; bv = val;
  }
  return best;
}
function suspension(t, W, out, e, B) {
  const hi = t.lod === 0, m = out.mesh('concrete').at(), h = e.w / 2, TH = 5.4, [g0, g1] = B.free(1.1), [c0, c1] = shores(W, e), a = Math.max(c0 + 3, g0 - .5), b = Math.min(c1 - 5, g1 + .3), S = rowsOf(0, hi ? 1.4 : 4, c0, c1), span = b - a, X = h + .32, metal = (moss = 0) => m.setAux(moss, 0, 230, 90);
  // plank deck on steel joists
  m.setAux(30, 255, 0, 90); band(m, S, B, -h, h, .02, PLANK); for (const q of [-1, 1]) side(m, S, B, q * h, -.08, .02, 0x5c4833, q); band(m, S, B, -h, h, -.08, 0x4a3a2a, -1); metal();
  for (const [s, d] of [[c0, -1], [c1, 1]]) { /* a sill down to the pavement or the path */ const l = B.p(s, -h, .02), r = B.p(s, h, .02), g = [l, r].map(q => { const n = dirAt(B, s), x = q[0] + Math.sin(n) * d * .9, z = q[2] + Math.cos(n) * d * .9; return [x, W.heightAt(x, z) + pavementAt(W, x, z) + .015, z]; }); if (l[1] - Math.min(g[0][1], g[1][1]) < .04) continue; m.setAux(60, 0, 0, 90); if (d > 0) m.quad(l, r, g[1], g[0], 0xa8a296); else m.quad(r, l, g[0], g[1], 0xa8a296); const u = q => [q[0], W.heightAt(q[0], q[2]) - .15, q[2]]; for (const [A, C] of d > 0 ? [[l, g[0]], [g[1], r]] : [[g[0], l], [r, g[1]]]) m.quad(A, C, u(C), u(A), 0x8f897c); metal(); }
  const J = rowsOf(e.len, hi ? 1.5 : 6, a, b); for (const q of [-1, 1]) for (let i = 0; i + 1 < J.length; i++) bar(m, B.p(J[i], q * (h - .15), -.24), B.p(J[i + 1], q * (h - .15), -.24), .12, .3, STEEL); if (hi) for (const s of J) bar(m, B.p(s, -X - .08, -.16), B.p(s, X + .08, -.16), .1, .14, STEEL);
  // cables: from the anchor block over the tower, down to the middle of the span and up again
  const cab = s => { const u = (s - a) / span * 2 - 1; return 1.25 + (TH - 1.25) * u * u; };
  for (const q of [-1, 1]) {
    const o = q * X, C = rowsOf(1, hi ? 1 / 26 : 1 / 10).map(u => a + u * span); metal(); for (let i = 0; i + 1 < C.length; i++) bar(m, B.p(C[i], o, cab(C[i])), B.p(C[i + 1], o, cab(C[i + 1])), .09, .09, 0x3a3f3b);
    if (hi) for (const s of J.slice(1, -1)) bar(m, B.p(s, o, -.1), B.p(s, o, cab(s)), .028, .028, 0x3a3f3b);
    for (const [s, d] of [[a, -1], [b, 1]]) { const n = anchor(W, e, B, s, d, o); if (!n) continue; const g = W.heightAt(...n), T = B.p(s, o, TH), rot = Math.atan2(n[0] - T[0], n[1] - T[2]); bar(m, T, [n[0], g + .55, n[1]], .07, .07, 0x3a3f3b); m.setAux(210, 0, 0, 60); m.at(n[0], g, n[1], rot); m.box(0, .15, 0, .7, 1.3, .95, 0x8c8779); m.at(); metal(); out.collide(n[0], n[1], .7, .95, rot, g - 1, g + .8); }
    // steel lattice sides, chest high
    const R = rowsOf(e.len, hi ? 1.5 : 6, Math.max(c0 + .8, a - 7), c1 - .7), r = q * (h + .06); for (const y of [.14, 1.12]) for (let i = 0; i + 1 < R.length; i++) bar(m, B.p(R[i], r, y), B.p(R[i + 1], r, y), .07, .07, STEEL);
    if (hi) for (let i = 0; i < R.length; i++) { post(m, B.p(R[i], r), .07, 1.14, STEEL, .2); if (i + 1 < R.length) { bar(m, B.p(R[i], r, .16), B.p(R[i + 1], r, 1.1), .035, .035, STEEL); bar(m, B.p(R[i], r, 1.1), B.p(R[i + 1], r, .16), .035, .035, STEEL); } } for (const l of runs(W, e, B, rowsOf(0, 1.5, R[0], R.at(-1)), r)) rails(out, B, l, r);
  }
  // towers: two lattice legs on stone feet, tied by a braced head beam
  for (const s of [a, b]) {
    const legs = [-1, 1].map(q => q * X); for (const o of legs) {
      const p = B.p(s, o), g = W.heightAt(p[0], p[2]), r = dirAt(B, s), dn = Math.max(.6, p[1] - g + .6); m.at(p[0], p[1], p[2], r); m.setAux(220, 0, 0, 60); m.box(0, .12 - (dn + .12) / 2, 0, .95, dn + .12, 1.05, 0x8c8779); metal(30);
      for (const i of [-1, 1]) for (const j of [-1, 1]) m.box(i * .17, TH / 2 + .1, j * .2, .075, TH + .1, .075, STEEL); if (hi) for (let y = .3, k = 0; y < TH - .3; y += .55, k++) for (const j of [-1, 1]) { const w = k & 1 ? 1 : -1; for (const [A, C] of [[[-.17 * w, y, j * .2], [.17 * w, y + .5, j * .2]], [[j * .17, y, -.2 * w], [j * .17, y + .5, .2 * w]]]) bar(m, A, C, .035, .035, STEEL); } else m.box(0, TH / 2, 0, .3, TH, .34, STEEL);
      m.box(0, TH + .2, 0, .5, .14, .56, RUST); m.cyl(0, TH + .27, 0, .16, TH + .42, .12, RUST, 8); m.at();
    }
    metal(); const p = B.p(s, 0), r = dirAt(B, s); at(m, p, r); for (const y of [TH - .05, TH - .75]) m.box(0, y, 0, X * 2, .12, .14, STEEL, ''); for (let i = 0; i < 4; i++) { const x0 = (i / 4 - .5) * 2 * (X - .15), x1 = ((i + 1) / 4 - .5) * 2 * (X - .15); bar(m, [x0, i & 1 ? TH - .1 : TH - .7, 0], [x1, i & 1 ? TH - .7 : TH - .1, 0], .06, .06, STEEL); } m.at();
    for (const o of legs) { const q = B.p(s, o); out.collide(q[0], q[2], 1, 1.1, r, q[1] - 4, q[1] + TH); }
  }
  footing(W, m, B, a - .2, h * 2 + 1.8, 1.4, .3, 0x8c8779); footing(W, m, B, b + .2, h * 2 + 1.8, 1.4, .3, 0x8c8779); m.at(); m.setAux();
}
function far(W, out, e, B) { const m = out.mesh('concrete').at(), sus = e.w < 2.6, S = rowsOf(0, 16, ...(sus ? shores(W, e) : [0, e.len])), h = e.w / 2 + 1; m.setAux(60, 0, 0, 60); band(m, S, B, -h + (sus ? .9 : 0), h - (sus ? .9 : 0), .1, sus ? PLANK : 0x6f6c66); for (const q of [-1, 1]) { const o = q * (h - (sus ? .9 : 0)); side(m, S, B, o, -1, .8, sus ? STEEL : 0xb4aea1, q); side(m, S, B, o, -1, .8, sus ? STEEL : 0xb4aea1, -q); } m.setAux(); }
