// Rice terraces, irrigation channels, field shrines and huts, plus tall grass on the Campuhan ridge, lawns, pitches and cemetery ground.
import { LAND, hash2, noise2, rng } from '../world.js';
import { raster, nbs, sides, bankOut, shade, channelSide, CROP } from '../lib/fields.js';
import { card, meadow, turf } from '../lib/fields_grass.js';
import { shrine } from '../lib/kit.js';
const GRASS = [0x64823a, 0x708c40, 0x587634, 0x7b8f48], SOIL = 0x5a4730, HANG = 0x4a642c;
// rice cards per crop: height, row spacing, atlas band, tint (see the atlas in mats/fields.js)
const CARDS = { 0: [.3, .62, 0, 0x7a9c42], 1: [.52, .5, 1, 0x7b9f42], 2: [.78, .55, 2, 0x4f7f36], 3: [.82, .55, 3, 0xa79a48], 4: [.24, .6, 4, 0xb09862], 6: [.62, .6, 6, 0x5a8438] };
export function build(t, W, out, opts) {
  if (t.lod === 2) return far(t, W, out);
  const near = t.lod === 0, c = near ? 2 : 4, m = near ? 9 : 5, r = raster(W, t.x0, t.z0, 64, c, m), low = opts?.q === 'low';
  if (r.any && r.plots.size) { tops(r, out, near ? 0 : .1); edges(r, out, near, W); if (near) { const keepOut = things(t, W, out, r, low); rows(r, W, out, keepOut, low); channels(t, W, out, r); verge(t, W, out, r, low); } else huts(t, W, out, r); }
  turf(t, W, out); meadow(t, W, out, low);
}
// ---------------------------------------------------------------- the flat plots
function tops(r, out, lift) {
  const { n, m, w, lab, P, deg } = r, v = w + 1, M = out.mesh('paddy').at();
  for (let j = m; j < m + n; j++) for (let i = m; i < m + n;) {
    const l = lab[j * w + i]; if (!l) { i++; continue; } let e = i + 1; while (e < m + n && lab[j * w + e] === l) e++;
    const p = r.plots.get(l), y = r.top[j * w + i] + lift, line = (jj) => { const o = []; for (let k = i; k <= e; k++) { const q = jj * v + k; if (k === i || k === e || deg[q]) o.push(M.v(P[q * 2], y, P[q * 2 + 1], 0, 1, 0, P[q * 2], P[q * 2 + 1], p.color)); } return o; };
    M.setAux(p.crop * 16, p.th / Math.PI * 255, p.rnd * 255, 0); const A = line(j), B = line(j + 1); let a = 0, b = 0;
    const px = q => M.pos[q * 3], pz = q => M.pos[q * 3 + 2], tri = (f, g, h) => { const s = (px(g) - px(f)) * (pz(h) - pz(f)) - (pz(g) - pz(f)) * (px(h) - px(f)); if (s < 0) M.face(f, g, h); else if (s > 0) M.face(f, h, g); };
    while (a < A.length - 1 || b < B.length - 1) if (b === B.length - 1 || (a < A.length - 1 && px(A[a + 1]) <= px(B[b + 1]))) { tri(A[a], A[a + 1], B[b]); a++; } else { tri(A[a], B[b + 1], B[b]); b++; }
    i = e;
  } M.setAux();
}
// ---------------------------------------------------------------- bunds (pematang), earth and grass banks between steps
/** Grass colour of a bank at a corner: it changes slowly over the field, so neighbouring pieces match. */
const grassAt = (x, z) => { const t = Math.max(0, Math.min(2.99, (noise2(x / 13, z / 13) * 1.5 - .25) * 3)), i = t | 0, f = t - i, a = GRASS[i], b = GRASS[i + 1]; let o = 0; for (const q of [16, 8, 0]) o |= Math.round((a >> q & 255) * (1 - f) + (b >> q & 255) * f) << q; return o; };
function edges(r, out, near, W) {
  const { n, m, w, P, lab, top, deg, keep, plots } = r, v = w + 1, M = out.mesh('bund').at(), K = near ? out.mesh('fieldGrass').at() : null, lift = near ? 0 : .1;
  // direction of the edge at a corner: along both neighbours when it is a plain corner, so pieces join without a gap
  const dir = (k, a, b) => { if (deg[k] === 2) { const [p, q] = nbs(r, k), dx = P[q * 2] - P[p * 2], dz = P[q * 2 + 1] - P[p * 2 + 1], s = dx * (P[b * 2] - P[a * 2]) + dz * (P[b * 2 + 1] - P[a * 2 + 1]) < 0 ? -1 : 1, l = Math.hypot(dx, dz) || 1; return [dx / l * s, dz / l * s]; } const dx = P[b * 2] - P[a * 2], dz = P[b * 2 + 1] - P[a * 2 + 1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  const piece = (a, b, sa, sb) => { // corners a to b; sa,sb = a real lattice edge that tells which plots lie left and right
    let [L, Rt] = sides(r, sa, sb), hl = lab[L] ? top[L] : -1e9, hr = lab[Rt] ? top[Rt] : -1e9; if (hl > hr || (hl === hr && lab[L] > lab[Rt])) { [a, b] = [b, a];[L, Rt] = [Rt, L];[hl, hr] = [hr, hl]; } // now the higher plot is on the right
    const up = hr + lift, da = dir(a, a, b), db = dir(b, a, b), ax = P[a * 2] - (deg[a] > 2 ? da[0] * .15 : 0), az = P[a * 2 + 1] - (deg[a] > 2 ? da[1] * .15 : 0), bx = P[b * 2] + (deg[b] > 2 ? db[0] * .15 : 0), bz = P[b * 2 + 1] + (deg[b] > 2 ? db[1] * .15 : 0), len = Math.hypot(bx - ax, bz - az); if (len < .05) return;
    const flat = hl > -1e8 && hr - hl < .06, h = hash2(P[a * 2], P[a * 2 + 1]), g0 = grassAt(P[a * 2], P[a * 2 + 1]), prof = (x, z, [dx, dz]) => { // offsets to the right (over the higher plot) are positive; right = (-dz, dx)
      const at = (o, y, nx, ny) => [x - dz * o, y, z + dx * o, -dz * nx, ny, dx * nx]; let lo = hl + lift, o = -.4; if (!flat) { if (hl < -1e8) { const e = bankOut(up - W.heightAt(x + dz * .5, z - dx * .5)); o = -Math.max(.35, e); lo = Math.min(W.heightAt(x - dz * o, z + dx * o), up) - .08; } else { o = -bankOut(up - lo); lo -= .03; } } else lo -= .02;
      return near ? [at(.42, up - .02, .5, .86), at(.18, up + .18, .25, .97), at(-.1, up + .17, -.45, .9), at(o, lo, flat ? -.5 : -.9, flat ? .86 : .42)] : [at(.45, up + .02, .1, 1), at(-.12, up + .14, -.3, .95), at(o, lo, -.9, .42)]; };
    const A = prof(ax, az, da), B = prof(bx, bz, db), rows = A.length, drop = Math.max(0, A[rows - 2][1] - A[rows - 1][1]); let pa = 0, pb = 0; const u0 = ax * da[0] + az * da[1];
    const pd = [0]; for (let i = 1; i < rows; i++) pd.push(pd[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1], A[i][2] - A[i - 1][2])); const tone = g => near ? [shade(g, .66), g, g, flat ? shade(g, .66) : drop > .5 ? SOIL : shade(HANG, .9)] : [shade(g, .82), g, shade(HANG, .85)], ca = tone(g0), cb = tone(grassAt(P[b * 2], P[b * 2 + 1]));
    for (let i = 0; i + 1 < rows; i++) { if (!near && flat && i === 1) break; const q = [[A[i], ca[i], u0], [B[i], cb[i], u0 + len], [B[i + 1], cb[i + 1], u0 + len], [A[i + 1], ca[i + 1], u0]].map(([p, col, u], k) => { M.setAux(k > 1 && i === rows - 2 ? 255 : 0, 0, h * 255, flat ? 0 : Math.min(255, drop * 200)); return M.v(...p, u, pd[k > 1 ? i + 1 : i], col); }); M.face(q[0], q[1], q[3]); M.face(q[1], q[2], q[3]); }
    if (!K) return; // short grass along the crest and at the foot of the bank, only where it can be seen from a path before it fades
    const rd = W.roadDist((ax + bx) / 2, (az + bz) / 2, 74), tuft = (...q) => { if (rd < q[9] - 4) card(K, ...q); };
    const mid = A[2], mb = B[2], fh = .26 + h * .2; tuft(mid[0], up + .1, mid[2], mb[0], up + .1, mb[2], fh, 7, shade(g0, 1.05), 78, h); if (h > .35) tuft(A[1][0], up + .1, A[1][2], B[1][0], up + .1, B[1][2], fh * .8, 7, g0, 46, h + .45);
    if (!flat) { const lo = A[3], lb = B[3], e = .45; tuft(lo[0] * e + mid[0] * (1 - e), lo[1] * e + mid[1] * (1 - e) - .06, lo[2] * e + mid[2] * (1 - e), lb[0] * e + mb[0] * (1 - e), lb[1] * e + mb[1] * (1 - e) - .06, lb[2] * e + mb[2] * (1 - e), .3, 7, shade(g0, .85), 56, h + .3); tuft(lo[0], lo[1], lo[2], lb[0], lb[1], lb[2], .24 + h * .16, 7, shade(g0, .8), 44, h + .6); if (drop > .35) { const f = .72; tuft(lo[0] * f + mid[0] * (1 - f), lo[1] * f + mid[1] * (1 - f) - .05, lo[2] * f + mid[2] * (1 - f), lb[0] * f + mb[0] * (1 - f), lb[1] * f + mb[1] * (1 - f) - .05, lb[2] * f + mb[2] * (1 - f), .34, 7, shade(g0, .78), 40, h + .83); } }
    // water spilling from a wet plot to the next one down
    const cu = lab[Rt] ? plots.get(lab[Rt]).crop : 9; if (hl > -1e8 && !flat && len > .8 && (cu === 0 || cu === 1 || cu === 7) && hash2(P[b * 2] + 3, P[b * 2 + 1]) < .085) spill(out, (A[2][0] + B[2][0]) / 2, (A[2][2] + B[2][2]) / 2, up, hl, da);
  };
  for (let j = m; j < m + n; j++) for (let i = m; i < m + n; i++) { const k = j * v + i;
    if (!((i + j + r.par) & 1)) continue; // each edge has one odd corner: use that one so nothing is drawn twice
    if (!deg[k]) continue; if (!keep[k]) { const [a, b] = nbs(r, k); piece(a, b, a, k); } else for (const b of nbs(r, k)) piece(k, b, k, b); }
  M.setAux();
}
function spill(out, x, z, y0, y1, d) {
  const M = out.mesh('flow').at(x, 0, z, Math.atan2(d[1], -d[0])), w = .1, reach = bankOut(y0 - y1) + .02; // local +z points downhill
  M.setAux(0, 0, 60, 0); M.strip([[w, y0 + .19, -.6], [w, y0 + .19, .02]], [[-w, y0 + .19, -.6], [-w, y0 + .19, .02]], 0xffffff);
  M.setAux(255, 0, 60, 0); M.strip([[w, y0 + .19, .02], [w * 1.1, y0 + .08, .16], [w * 1.3, y1 + .03, reach]], [[-w, y0 + .19, .02], [-w * 1.1, y0 + .08, .16], [-w * 1.3, y1 + .03, reach]], 0xffffff);
  M.setAux(140, 0, 60, 0); M.strip([[w * 2, y1 + .025, reach - .1], [w * 3, y1 + .025, reach + .7]], [[-w * 2, y1 + .025, reach - .1], [-w * 3, y1 + .025, reach + .7]], 0xffffff); M.setAux();
  const s = out.mesh('stone').at(x, y0, z, M.rot); for (const q of [-1, 1]) s.box(q * .18, .1, -.12, .15, .3, .42, 0x7f7a6c);
}
// ---------------------------------------------------------------- rice: long see-through cards in two crossing sets of rows
function rows(r, W, out, holes, low) {
  const { n, m, w, lab, P } = r, v = w + 1, by = new Map(), M = out.mesh('fieldGrass').at();
  for (let j = m; j < m + n; j++) for (let i = m; i < m + n; i++) { const q = j * w + i, l = lab[q]; if (!l) continue; let s = by.get(l); if (!s) by.set(l, s = []); const k = j * v + i; for (const [a, b, o, cut] of [[k, k + 1, q - w, j === m], [k + v, k + v + 1, q + w, j === m + n - 1], [k, k + v, q - 1, i === m], [k + 1, k + v + 1, q + 1, i === m + n - 1]]) if (lab[o] !== l || cut) s.push(P[a * 2], P[a * 2 + 1], P[b * 2], P[b * 2 + 1], lab[o] === l ? 0 : 1); }
  for (const [l, s] of by) {
    const p = r.plots.get(l), k = CARDS[p.crop]; if (!k) continue; const h = k[0] * (.88 + p.rnd * .24), sp = k[1] * (low ? 1.7 : 1), y = p.top, tint = shade(k[3], .9 + p.rnd * .2);
    const near = holes.filter(o => Math.abs(o.y - y) < .1 || o.any);
    for (let d = 0; d < 2; d++) { const th = p.th + d * Math.PI / 2, c = Math.cos(th), q = Math.sin(th), S = []; let lo = 1e9, hi = -1e9;
      for (let i = 0; i < s.length; i += 5) { const b0 = s[i + 1] * c - s[i] * q, b1 = s[i + 3] * c - s[i + 2] * q; S.push(s[i] * c + s[i + 1] * q, b0, s[i + 2] * c + s[i + 3] * q, b1, s[i + 4]); lo = Math.min(lo, b0, b1); hi = Math.max(hi, b0, b1); }
      for (let g = Math.ceil((lo + .3) / sp); g * sp < hi - .3; g++) { const b = g * sp, X = []; for (let i = 0; i < S.length; i += 5) if ((S[i + 1] > b) !== (S[i + 3] > b)) { const da = S[i + 2] - S[i], db = S[i + 3] - S[i + 1], a = S[i] + da * (b - S[i + 1]) / db; X.push([a, S[i + 4] ? Math.min(1.6, .36 * Math.hypot(da, db) / Math.abs(db)) : 0]); } X.sort((a, b) => a[0] - b[0]);
        // rows that fade out before anyone on a path could see them are left out below
        const fade = (g & 3) === 0 ? 120 : (g & 3) === 2 ? 78 : 46, ph = (hash2(g + .5, d + p.rnd * 90) * 8) | 0;
        for (let i = 0; i + 1 < X.length; i += 2) { let list = [[X[i][0] + X[i][1], X[i + 1][0] - X[i + 1][1]]]; for (const o of near) { const oa = o.x * c + o.z * q, ob = o.z * c - o.x * q, e = o.r * o.r - (ob - b) ** 2; if (e > 0) { const f = Math.sqrt(e); list = list.flatMap(([a0, a1]) => a1 < oa - f || a0 > oa + f ? [[a0, a1]] : [[a0, oa - f], [oa + f, a1]]); } }
          for (const [a0, a1] of list) if (a1 - a0 > .35 && (fade > 100 || W.nearestRoad((a0 + a1) / 2 * c - b * q, (a0 + a1) / 2 * q + b * c, Math.min(fade, 60) + (a1 - a0) / 2 - 4))) card(M, a0 * c - b * q, y - .03, a0 * q + b * c, a1 * c - b * q, y - .03, a1 * q + b * c, h, k[2], tint, fade * (low ? .6 : 1), 0, a0 / 2 + ph / 8, a1 / 2 + ph / 8); } } }
  }
}
// ---------------------------------------------------------------- shrines, huts, scarecrows, ducks and other things in the fields
const cellAt = (r, x, z) => { const i = Math.floor((x - r.ox) / r.c), j = Math.floor((z - r.oz) / r.c); return i < 0 || j < 0 || i >= r.w || j >= r.w ? 0 : r.lab[j * r.w + i]; };
/** One spot per g x g metre square of the whole map, for those that fall in this tile and on a plot. */
function* spots(t, r, g, seed, chance) { for (let j = Math.floor(t.z0 / g); j * g < t.z1; j++) for (let i = Math.floor(t.x0 / g); i * g < t.x1; i++) { const R = rng(((i + 600) * 7919 + (j + 600) * 104729 + seed * 31) >>> 0); if (R() > chance) continue; const x = (i + R()) * g, z = (j + R()) * g; if (x < t.x0 || x >= t.x1 || z < t.z0 || z >= t.z1) continue; const p = r.plots.get(cellAt(r, x, z)); if (p) yield { x, z, p, R }; } }
/** Is a whole circle inside one plot? */
const inside = (r, x, z, d, l) => { for (let a = 0; a < 6.2; a += .785) if (cellAt(r, x + Math.cos(a) * d, z + Math.sin(a) * d) !== l) return false; return true; };
const hutSpots = (t, r) => [...spots(t, r, 118, 3, .62)].filter(s => inside(r, s.x, s.z, 3.4, s.p.lab));
function huts(t, W, out, r) { for (const { x, z, p, R } of hutSpots(t, r)) out.inst('fieldHutFar', x, p.top + .1, z, Math.round(R() * 4) * Math.PI / 2, 1, 1, 0xffffff); }
function mound(out, x, y, z, w, d, rot) { const m = out.mesh('bund').at(x, y, z, rot); m.setAux(60, 0, 120, 0); m.taper(0, -.1, 0, w + .9, d + .9, .22, w, d, 0x6f8f38); m.setAux(); }
function things(t, W, out, r, low) {
  const holes = [], put = (x, z, y, d, any) => holes.push({ x, z, y, r: d, any });
  for (const { x, z, p, R } of hutSpots(t, r)) { const rot = Math.round(R() * 4) * Math.PI / 2, y = p.top; mound(out, x, y, z, 3.6, 3.2, rot); out.inst('fieldHut', x, y + .16, z, rot, 1, 1, shade(0xffffff, .9 + R() * .1)); out.collide(x, z, 2.6, 2.2, rot, y - 1, y + 3); put(x, z, y, 2.7); if (R() < .6) out.inst('riceSacks', x + Math.cos(rot) * 1.9, y + .2, z - Math.sin(rot) * 1.9, R() * 6); }
  for (const { x, z, p, R } of spots(t, r, 300, 5, .8)) { if (!inside(r, x, z, 5, p.lab)) continue; const rot = p.th + Math.PI / 2, y = p.top; mound(out, x, y, z, 7.4, 5.6, rot); out.inst('cowShed', x, y + .16, z, rot); out.collide(x, z, 6, 4, rot, y - 1, y + 3); put(x, z, y, 4.6); for (let i = -1; i < 2; i++) if (R() < .85) { const o = i * 1.7, c = Math.cos(rot), s = Math.sin(rot); out.inst('cow', x + o * c + s * .3, y + .22, z - o * s + c * .3, rot + (R() - .5) * .5, .92 + R() * .12, 1, shade(0xffffff, .85 + R() * .15)); } }
  for (const { x, z, p, R } of spots(t, r, 46, 11, .55)) if ((p.crop === 3 || p.crop === 2) && inside(r, x, z, 2, p.lab)) out.inst(R() < .5 ? 'scarecrowA' : 'scarecrowB', x, p.top - .05, z, R() * 6.28, .95 + R() * .15, 1, [0xffffff, 0xd8c8b0, 0xb8c8e0, 0xe8b8a0][R() * 4 | 0], (R() - .5) * .16, (R() - .5) * .16);
  for (const { x, z, p, R } of spots(t, r, 95, 21, .75)) { if (![0, 4, 7].includes(p.crop) || !inside(r, x, z, 4, p.lab)) continue; const n = 14 + R() * 16 | 0, a = R() * 6.28; for (let i = 0; i < n; i++) { const u = (R() + R() - 1) * 4.2, v = (R() + R() - 1) * 2, px = x + Math.cos(a) * u - Math.sin(a) * v, pz = z + Math.sin(a) * u + Math.cos(a) * v; if (cellAt(r, px, pz) === p.lab) out.inst('duck', px, p.top + .02, pz, Math.PI / 2 - a + (R() - .5) * 1.4, .9 + R() * .25, 1, [0xffffff, 0xd8b890, 0xb08a60, 0xc8a880][R() * 4 | 0]); } }
  for (const { x, z, p, R } of spots(t, r, 64, 31, .5)) { if (![0, 1, 7].includes(p.crop)) continue; const n = 1 + R() * 5 | 0; for (let i = 0; i < n; i++) { const px = x + (R() - .5) * 9, pz = z + (R() - .5) * 9; if (cellAt(r, px, pz) === p.lab) out.inst('egret', px, p.top - .04, pz, R() * 6.28, .85 + R() * .3); } }
  for (const { x, z, p, R } of spots(t, r, 8, 41, .5)) if (p.crop === 4 && inside(r, x, z, 1.4, p.lab)) { const k = R() < .3 ? 'strawStack' : 'sheaves'; out.inst(k, x, p.top - .03, z, R() * 6.28, .8 + R() * .5, .85 + R() * .3, shade(0xffffff, .85 + R() * .15)); put(x, z, p.top, k === 'strawStack' ? 1.3 : .7); }
  for (const { x, z, p, R } of spots(t, r, 70, 51, .7)) if (p.crop !== 5) { const e = corner(r, x, z, 7, true); if (e) { out.inst('pindekan', e[0], e[2] + .1, e[1], Math.atan2(.8, .5) + (R() - .5) * .5, .85 + R() * .35, 1); if (R() < .5) out.inst('bambooFlag', e[0] + 1.2, e[2] - .3, e[1] + .5, R() * 6, .9 + R() * .4, 1, [0xffffff, 0xf0d060, 0xd85040][R() * 3 | 0]); } }
  for (const { x, z, p, R } of spots(t, r, 84, 61, .75)) { const e = corner(r, x, z, 7, false); if (!e) continue; const [X, Z, y] = e; mound(out, X, y, Z, 1.2, 1.2, 0); out.mesh('stone').at(X, y + .2, Z).box(0, .06, 0, 1, .16, 1, 0x7e7a6e); shrine(out, X, y + .32, Z, Math.PI + (R() < .5 ? Math.PI / 2 : 0), { h: 1.9 + R() * .5, roof: R() < .6 ? 'ijuk' : 'thatch', cloth: R() < .6 ? 'yellow' : 'poleng' }); out.collide(X, Z, .55, 0, 0, y - 1, y + 3); holes.push({ x: X, z: Z, y, r: 1.1, any: true }); }
  if (!low) for (const { x, z, p, R } of spots(t, r, 44, 71, .6)) if (p.crop === 3) line(out, r, x, z, p, R);
  return holes;
}
/** Closest plot corner (where three plots meet) or edge point to x,z: [x, z, height of the higher plot]. */
function corner(r, x, z, max, any) { const v = r.w + 1, ic = Math.round((x - r.ox) / r.c), jc = Math.round((z - r.oz) / r.c), s = Math.ceil(max / r.c); let bd = max * max, o = null; for (let j = jc - s; j <= jc + s; j++) for (let i = ic - s; i <= ic + s; i++) { if (i < 1 || j < 1 || i >= r.w || j >= r.w) continue; const k = j * v + i; if (r.deg[k] < (any ? 2 : 3)) continue; const q = j * r.w + i, L = [q, q - 1, q - r.w, q - r.w - 1]; if (L.some(a => !r.lab[a])) continue; const d = (r.P[k * 2] - x) ** 2 + (r.P[k * 2 + 1] - z) ** 2; if (d < bd) { bd = d; o = [r.P[k * 2], r.P[k * 2 + 1], Math.max(...L.map(a => r.top[a]))]; } } return o; }
/** A string with fluttering strips across ripe rice, to scare birds. */
function line(out, r, x, z, p, R) {
  const th = p.th + (R() < .6 ? 0 : Math.PI / 2), c = Math.cos(th), s = Math.sin(th); let a = 0, b = 0; while (a < 16 && cellAt(r, x + c * (a + 1.5), z + s * (a + 1.5)) === p.lab) a++; while (b < 16 && cellAt(r, x - c * (b + 1.5), z - s * (b + 1.5)) === p.lab) b++; if (a + b < 7) return;
  const m = out.mesh('fieldCloth').at(), n = Math.max(1, Math.round((a + b) / 7)), pal = R() < .4 ? [0xd8dce0, 0xf2f4f6] : [0xd23a30, 0xf0f0ea, 0xe8c840, 0x3a66b0, 0xf0f0ea]; let pr;
  for (let i = 0; i <= n; i++) { const d = -b + (a + b) * i / n, X = x + c * d, Z = z + s * d, y = p.top + 1.45 + (R() - .5) * .2; m.setAux(); out.mesh('stone').at(X, p.top - .1, Z, R() * 3).box(0, .8, 0, .05, 1.65, .05, 0x9a8450); m.at();
    if (pr) { const L = Math.hypot(X - pr[0], Z - pr[2]), k = Math.round(L / .42); for (let q = 0; q < k; q++) { const f = (q + .5) / k, sag = y0 => y0 - Math.sin(f * Math.PI) * .16, qx = pr[0] + (X - pr[0]) * f, qz = pr[2] + (Z - pr[2]) * f, qy = sag(pr[1] + (y - pr[1]) * f), col = pal[q % pal.length], hh = .2 + R() * .16; if (R() < .12) continue; const i0 = m.setAux(0, 0, R() * 255).v(qx - c * .05, qy, qz - s * .05, -s, 0, c, 0, 0, col), i1 = m.v(qx + c * .05, qy, qz + s * .05, -s, 0, c, 1, 0, col), i2 = m.setAux(0, 200, R() * 255).v(qx, qy - hh, qz, -s, 0, c, .5, 1, col); m.face(i0, i2, i1); }
      m.setAux(); for (let q = 0; q < 4; q++) { const g = f => [pr[0] + (X - pr[0]) * f, pr[1] + (y - pr[1]) * f - Math.sin(f * Math.PI) * .16, pr[2] + (Z - pr[2]) * f], A = g(q / 4), B = g((q + 1) / 4), i0 = m.v(...A, 0, 1, 0, 0, 0, 0xc8c4b4), i1 = m.v(...B, 0, 1, 0, 0, 0, 0xc8c4b4), i2 = m.v(B[0], B[1] + .012, B[2], 0, 1, 0, 0, 0, 0xc8c4b4), i3 = m.v(A[0], A[1] + .012, A[2], 0, 1, 0, 0, 0, 0xc8c4b4); m.face(i0, i1, i2); m.face(i0, i2, i3); } }
    pr = [X, y, Z]; }
}
// ---------------------------------------------------------------- subak channels beside the lanes, with a small weir now and then
function channels(t, W, out, r) {
  const S = out.mesh('stone').at(), F = out.mesh('flow').at(), g = .3;
  const cap = p => { if (p.x < t.x0 || p.x >= t.x1 || p.z < t.z0 || p.z >= t.z1) return; S.at(p.x, p.y, p.z, p.rot).box(0, -.02, 0, 1.04, .72, .26, 0x8a867b); S.at(); }; // a small headwall closes each end
  for (const e of W.edgesIn(t.x0, t.z0, t.x1, t.z1)) {
    if (e.flags & 3 || e.len < 12) continue; const sd = channelSide(e), n = Math.max(1, Math.round(e.len / 2.6)), o = e.w / 2 + .95; let pr = null, d = 0;
    for (let i = 0; i <= n; i++) { const s = e.len * i / n, a = W.along(e, s), a0 = W.along(e, Math.max(0, s - 1.5)), a1 = W.along(e, Math.min(e.len, s + 1.5)); let dx = a1.x - a0.x, dz = a1.z - a0.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const nx = -dz * sd, nz = dx * sd, x = a.x + nx * o, z = a.z + nz * o; // right of travel = (-dz, dx)
      let ok = s > 2.5 && s < e.len - 2.5 && (cellAt(r, x + nx * 2.4, z + nz * 2.4) || cellAt(r, x + nx * 4, z + nz * 4)); if (ok && W.roadDist(x, z, 1) < .38) ok = false; if (ok && W.buildingAt(x, z, .6) >= 0) ok = false; if (!ok) { if (pr && d) cap(pr); pr = null; d = 0; continue; }
      const y = W.heightAt(x, z), q = { x, z, y: Math.max(y, W.heightAt(x + nx * g, z + nz * g), W.heightAt(x - nx * g, z - nz * g)), nx, nz, rot: Math.atan2(dx, dz) };
      if (pr) { const mx = (pr.x + x) / 2, mz = (pr.z + z) / 2, L = Math.hypot(x - pr.x, z - pr.z), P = (p, a, b) => [p.x + p.nx * a, p.y + b, p.z + p.nz * a], T = .26, col = shade(0x8b877c, .85 + .25 * hash2(mx, mz)), quad = (M, a, b, c, f, col) => sd > 0 ? M.quad(b, a, f, c, col) : M.quad(a, b, c, f, col);
        if (!d) cap(pr);
        if (mx >= t.x0 && mx < t.x1 && mz >= t.z0 && mz < t.z1) { // lane-side wall, its top, inner faces, field-side wall
          quad(S, P(pr, -g - .1, -.25), P(q, -g - .1, -.25), P(q, -g - .1, T), P(pr, -g - .1, T), col); quad(S, P(pr, -g - .1, T), P(q, -g - .1, T), P(q, -g, T), P(pr, -g, T), shade(col, 1.1)); quad(S, P(pr, -g, T), P(q, -g, T), P(q, -g, .02), P(pr, -g, .02), shade(col, .6));
          quad(S, P(pr, g, .02), P(q, g, .02), P(q, g, T), P(pr, g, T), shade(col, .6)); quad(S, P(pr, g, T), P(q, g, T), P(q, g + .1, T), P(pr, g + .1, T), shade(col, 1.1)); quad(S, P(pr, g + .1, T), P(q, g + .1, T), P(q, g + .1, -.25), P(pr, g + .1, -.25), col);
          const down = pr.y >= q.y, v0 = down ? d : -d, v1 = down ? d + L : -d - L; F.setAux(Math.min(90, Math.abs(pr.y - q.y) / L * 500), 0, 128, 0); const A = P(pr, -g, .15), B = P(q, -g, .15), C = P(q, g, .15), D = P(pr, g, .15), ids = [F.v(...A, 0, 1, 0, 0, v0, 0xffffff), F.v(...B, 0, 1, 0, 0, v1, 0xffffff), F.v(...C, 0, 1, 0, 1, v1, 0xffffff), F.v(...D, 0, 1, 0, 1, v0, 0xffffff)]; if (sd > 0) { F.face(ids[0], ids[2], ids[1]); F.face(ids[0], ids[3], ids[2]); } else { F.face(ids[0], ids[1], ids[2]); F.face(ids[0], ids[2], ids[3]); }
          if (i % 15 === 7) out.inst('weir', x, q.y, z, Math.atan2(dx, dz)); } d += L; }
      pr = q; }
    if (pr && d) cap(pr);
  } F.setAux();
}
// ---------------------------------------------------------------- rough grass between lanes and fields
function verge(t, W, out, r, low) {
  const K = out.mesh('fieldGrass').at(), { n, m, w, c, lab } = r;
  for (let j = m; j < m + n; j++) for (let i = m; i < m + n; i++) { if (lab[j * w + i]) continue; const x = r.ox + (i + .5) * c, z = r.oz + (j + .5) * c; if (W.landAt(x, z) !== LAND.paddy) continue; const h = hash2(x, z); if (h < (low ? .6 : .15)) continue; const X = x + (h - .5) * 1.6, Z = z + (hash2(z, x) - .5) * 1.6, nr = W.nearestRoad(X, Z, 6), d = nr ? nr.edge : 6; if (d < .7 || (d < 1.6 && nr.side === channelSide(nr.e)) || W.buildingAt(X, Z, .8) >= 0 || W.siteAt(X, Z, .5)) continue;
    const s = d < 2 ? .22 : .36; for (let k = 0; k < 4; k++) { const u = k >> 1, e = hash2(x + u * 3.7, z - u), a = e * 9 + (k & 1) * 1.35, px = X + (e - .5) * 1.7, pz = Z + (hash2(z + u, x) - .5) * 1.7, L = .2 + e * .22, /* two clumps of two crossed cards */ ax = Math.cos(a) * L, az = Math.sin(a) * L; card(K, px - ax, W.heightAt(px - ax, pz - az) - .03, pz - az, px + ax, W.heightAt(px + ax, pz + az) - .03, pz + az, s * (.7 + e * .7), 7, GRASS[(h * 97 | 0) % 4], d < 5 ? 70 : 42, e, undefined, undefined, true); } }
}
// ---------------------------------------------------------------- far away: one small picture of the plots laid over the ground mesh
function far(t, W, out) {
  const N = 128, r = raster(W, t.x0, t.z0, N, 4, 0, false); if (!r.any || !r.plots.size) return; const D = new Uint8Array(N * N * 4), seg = 32, q = N / seg, st = t.size / seg, M = out.mesh('fieldFar').at(), id = new Map();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, l = r.lab[k], o = k * 4; if (!l) { D[o] = 110; D[o + 1] = 150; D[o + 2] = 55; continue; } const p = r.plots.get(l), e = (i && r.lab[k - 1] !== l) || (j && r.lab[k - N] !== l) ? .86 : 1; let c = p.color; if (p.crop === 0) c = 0x93a58a; D[o] = (c >> 16 & 255) * e; D[o + 1] = (c >> 8 & 255) * e; D[o + 2] = (c & 255) * e; D[o + 3] = 255; }
  const V = (a, b) => { const k = b * 40 + a; let v = id.get(k); if (v === undefined) { const x = t.x0 + a * st, z = t.z0 + b * st; id.set(k, v = M.v(x, W.heightAt(x, z), z, ...W.normalAt(x, z, st / 2), a / seg, b / seg)); } return v; };
  for (let b = 0; b < seg; b++) for (let a = 0; a < seg; a++) { let any = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) if (r.lab[(b * q + j) * N + a * q + i]) any = 1; if (!any) continue; const p = V(a, b), s = V(a + 1, b), u = V(a, b + 1), d = V(a + 1, b + 1); M.face(p, u, d); M.face(p, d, s); }
  out.tex.fieldC = { data: D, w: N, h: N };
}
