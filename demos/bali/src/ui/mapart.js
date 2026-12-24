// Draws the illustrated map. Everything comes from the same data as the 3D world: land classes, real contour lines in the rice terraces, roofs, lanes, rivers.
// Painted once per 256 px piece and kept, so both the round minimap and the big map only copy pictures.
import { LAND, ROAD, noise2, hash2 } from '../world.js';
export const INK = '#1b2140', LEAF = '#f1e4ba', LEAF2 = '#fbf3d6', MARI = '#f0a011', RIVER = '#5d8ea6';
const T = 256, rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LC = []; for (const [k, c] of Object.entries({ yard: '#efe0b2', paddy: '#d3d78b', jungle: '#7ba374', grass: '#c3cf88', garden: '#bccd8b', water: '#5d8ea6', pitch: '#9fc878', cemetery: '#cfcd9c', sanctuary: '#5f8f62', ridge: '#dccf84', plaza: '#f8efd2' })) LC[LAND[k]] = rgb(c);
const DEEP = rgb('#4d7857'), LINE = rgb('#86a04c'), INKC = rgb(INK);
const ROOF = ['#cf8a5c', '#dba35a', '#c07a5a', '#b5695a', '#d8b06a', '#a8604e', '#c9b48a'];
const MINW = [6, 6, 5, 4.4, 3, 2.6, 2, 2.6, 1.6, 1.3, 1.1, 1.3, 3]; // smallest width of each road class on paper, in px
export class MapArt {
  constructor(W, limit = 140) { this.W = W; this.limit = limit; this.tiles = new Map(); this.queue = []; this.tick = 0; }
  /** Scale steps, px per metre: 0.25, 0.5, 1, 2, 4. */
  static level(s) { return s <= .3 ? .25 : s <= .62 ? .5 : s <= 1.3 ? 1 : s <= 2.7 ? 2 : 4; }
  get(s, i, j, want = true) { const id = `${s}:${i}:${j}`; let t = this.tiles.get(id); if (!t) { if (!want) return null; t = { id, s, i, j, img: null, used: 0 }; this.tiles.set(id, t); this.queue.push(t); } t.used = this.tick; return t.img ? t : null; }
  /** Copy the map into g. (cx,cz) = world point in the middle, s = px per metre, w x h px, turn = radians. Returns true when every piece was ready. */
  draw(g, cx, cz, s, w, h, turn = 0) {
    this.tick++; const W = this.W, L = MapArt.level(s), m = T / L, R = turn ? Math.hypot(w, h) / 2 : 0, rx = (R || w / 2) / s, rz = (R || h / 2) / s; let ok = true;
    g.save(); g.translate(w / 2, h / 2); if (turn) g.rotate(turn); g.scale(s, s); g.translate(-cx, -cz); g.imageSmoothingQuality = 'high';
    const a = Math.max(0, Math.floor((cx - rx - W.x0) / m)), b = Math.min(Math.ceil((W.x1 - W.x0) / m) - 1, Math.floor((cx + rx - W.x0) / m)), c = Math.max(0, Math.floor((cz - rz - W.z0) / m)), d = Math.min(Math.ceil((W.z1 - W.z0) / m) - 1, Math.floor((cz + rz - W.z0) / m)), e = .6 / s;
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const x = W.x0 + i * m, z = W.z0 + j * m, t = this.get(L, i, j); if (t) { g.drawImage(t.img, x, z, m + e, m + e); continue; } ok = false;
      for (let q = L / 2; q >= .25; q /= 2) { const M = T / q, I = Math.floor((x - W.x0) / M), J = Math.floor((z - W.z0) / M), u = this.get(q, I, J, q === .25); if (!u) continue; const k = q; g.drawImage(u.img, (x - W.x0 - I * M) * k, (z - W.z0 - J * M) * k, m * k, m * k, x, z, m + e, m + e); break; }
    }
    this.focus = [cx, cz, L]; g.restore(); return ok;
  }
  /** Paint waiting pieces for up to ms milliseconds. Call once per frame. */
  work(ms = 8) {
    if (!this.queue.length) return false; const [x, z, L] = this.focus || [0, 0, 1], t0 = performance.now(), D = t => (t.s === L ? 0 : 1e5) + Math.hypot(this.W.x0 + (t.i + .5) * T / t.s - x, this.W.z0 + (t.j + .5) * T / t.s - z);
    this.queue = this.queue.filter(t => { if (t.used >= this.tick - 3) return true; this.tiles.delete(t.id); return false; }); this.queue.sort((a, b) => D(a) - D(b));
    while (this.queue.length) { const t = this.queue.shift(); t.img = this.paint(t.s, this.W.x0 + t.i * T / t.s, this.W.z0 + t.j * T / t.s); if (performance.now() - t0 > ms) break; }
    if (this.tiles.size > this.limit) for (const t of [...this.tiles.values()].filter(t => t.img && t.s > .25).sort((a, b) => a.used - b.used).slice(0, this.tiles.size - this.limit)) if (t.used < this.tick - 2) this.tiles.delete(t.id);
    return true;
  }
  paint(s, x0, z0) {
    const W = this.W, cv = document.createElement('canvas'); cv.width = cv.height = T; const g = cv.getContext('2d'), im = g.createImageData(T, T), D = im.data, { nx, nz, cell, land, H } = W, cls = new Uint8Array((T + 1) * (T + 1)), hh = new Float32Array((T + 1) * (T + 1)), m = 1 / s, x1 = x0 + T * m, z1 = z0 + T * m;
    // land: class by the heaviest of the four nearest grid points, with a small hand wobble
    for (let j = 0, k = 0; j <= T; j++) for (let i = 0; i <= T; i++, k++) {
      const wx = x0 + i * m, wz = z0 + j * m, wob = s > .3 ? (noise2(wx * .13, wz * .13) - .5) * 3.4 : 0; let fx = (wx + wob - W.x0) / cell, fz = (wz - wob - W.z0) / cell; fx = fx < 0 ? 0 : fx > nx - 1.01 ? nx - 1.01 : fx; fz = fz < 0 ? 0 : fz > nz - 1.01 ? nz - 1.01 : fz;
      const a = fx | 0, b = fz | 0, u = fx - a, v = fz - b, n = b * nx + a, A = land[n], B = land[n + 1], C = land[n + nx], E = land[n + nx + 1]; let c = A; if (A !== B || A !== C || A !== E) { const wa = (1 - u) * (1 - v), wb = u * (1 - v), wc = (1 - u) * v, we = u * v, a4 = wa + (B === A ? wb : 0) + (C === A ? wc : 0) + (E === A ? we : 0), b4 = wb + (E === B ? we : 0) + (C === B ? wc : 0), c4 = wc + (E === C ? we : 0); c = a4 >= b4 && a4 >= c4 && a4 >= we ? A : b4 >= c4 && b4 >= we ? B : c4 >= we ? C : E; }
      cls[k] = c; hh[k] = (H[n] * (1 - u) + H[n + 1] * u) * (1 - v) + (H[n + nx] * (1 - u) + H[n + nx + 1] * u) * v;
    }
    const step = s >= 2 ? .5 : s >= 1 ? .8 : s >= .5 ? 1.6 : 4;
    for (let j = 0, o = 0; j < T; j++) for (let i = 0; i < T; i++, o += 4) {
      const k = j * (T + 1) + i, c = cls[k], q = LC[c]; let r = q[0], gg = q[1], b = q[2]; const h = hh[k], dx = (hh[k + 1] - h) * s, dz = (hh[k + T + 1] - h) * s, sh = Math.max(-1, Math.min(1, (dx * .8 + dz * 1.1) * 1.1)); // light from the north-west
      if (c === LAND.jungle || c === LAND.sanctuary || c === LAND.ridge) { const t = Math.max(0, -sh) * .85, l = Math.max(0, sh) * .28; r += (DEEP[0] - r) * t + (255 - r) * l; gg += (DEEP[1] - gg) * t + (255 - gg) * l; b += (DEEP[2] - b) * t + (220 - b) * l; }
      else if (c === LAND.paddy) { const f = Math.floor(h / step), e = f !== Math.floor(hh[k + 1] / step) || f !== Math.floor(hh[k + T + 1] / step); if (e) { r = LINE[0]; gg = LINE[1]; b = LINE[2]; } else { const v = (f * 37 % 5) * 3; r += v; gg += v; } }
      else { r -= Math.max(0, -sh) * 26; gg -= Math.max(0, -sh) * 24; b -= Math.max(0, -sh) * 12; }
      if (c !== cls[k + 1] || c !== cls[k + T + 1]) { const w = c === LAND.paddy || cls[k + 1] === LAND.paddy || cls[k + T + 1] === LAND.paddy ? .42 : .2; r += (INKC[0] - r) * w; gg += (INKC[1] - gg) * w; b += (INKC[2] - b) * w; }
      D[o] = r; D[o + 1] = gg; D[o + 2] = b; D[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.lineCap = g.lineJoin = 'round'; const px = m, pad = 24 * m + 10;
    // trees, rice tufts, grass: small pen marks on a loose grid
    if (s >= .5) { const cs = s >= 2 ? 7 : s >= 1 ? 9 : 15, pen = { tree: new Path2D(), palm: new Path2D(), rice: new Path2D() }; for (let j = Math.floor((z0 - cs) / cs); j <= z1 / cs + 1; j++) for (let i = Math.floor((x0 - cs) / cs); i <= x1 / cs + 1; i++) { const h = hash2(i * 1.7, j * 2.3), x = (i + .2 + h * .6) * cs, z = (j + .2 + (h * 7 % 1) * .6) * cs, c = W.landAt(x, z), R = cs * (.3 + h * .22);
        if (c === LAND.jungle || c === LAND.sanctuary) { pen.tree.moveTo(x - R, z + R * .3); pen.tree.arc(x, z, R, 2.9, 6.5); } else if (c === LAND.paddy || c === LAND.ridge) { if (h < (s >= 2 ? .3 : .2)) { pen.rice.moveTo(x - 1.3, z - 1.8); pen.rice.lineTo(x - .5, z); pen.rice.moveTo(x, z - 2.6); pen.rice.lineTo(x, z); pen.rice.moveTo(x + 1.3, z - 1.8); pen.rice.lineTo(x + .5, z); } } else if ((c === LAND.garden || c === LAND.yard) && h < (c === LAND.garden ? .3 : .07) && s >= 1) for (let q = 0; q < 6; q++) { const a = q * 1.047 + h * 6; pen.palm.moveTo(x, z); pen.palm.quadraticCurveTo(x + Math.cos(a + .3) * 1.8, z + Math.sin(a + .3) * 1.8, x + Math.cos(a) * 3, z + Math.sin(a) * 3); } }
      g.lineWidth = Math.max(.9 * px, .4); g.strokeStyle = 'rgba(38,72,60,.55)'; g.stroke(pen.tree); g.strokeStyle = 'rgba(74,104,40,.7)'; g.stroke(pen.rice); g.strokeStyle = 'rgba(60,100,58,.75)'; g.stroke(pen.palm); }
    // rivers
    const line = (P, n) => { g.beginPath(); g.moveTo(P[0], P[2]); for (let k = 1; k < n; k++) g.lineTo(P[k * 3], P[k * 3 + 2]); }, near = P => { for (let k = 0; k < P.length; k += 3) if (P[k] > x0 - 80 && P[k] < x1 + 80 && P[k + 2] > z0 - 80 && P[k + 2] < z1 + 80) return true; return false; };
    for (const w of W.waters) { if (!near(w.P)) continue; const big = w.w > 2.4; if (!big && s < .5) continue; line(w.P, w.n); const wd = Math.max(w.w * (big ? 1.5 : 1), (big ? 2.4 : 1.1) * px); g.strokeStyle = INK; g.globalAlpha = big ? .8 : .35; g.lineWidth = wd + 1.6 * px; g.stroke(); g.globalAlpha = 1; g.strokeStyle = RIVER; g.lineWidth = wd; g.stroke(); }
    // roofs with a small printed shadow
    const ids = W.buildingsIn(x0 - 40, z0 - 40, x1 + 40, z1 + 40), P = ROOF.map(() => new Path2D()), all = new Path2D(); for (const i of ids) { const k = W.bMeta[i * 4], a = W.bOff[i], b = W.bOff[i + 1]; if (s <= .25 && W.bRect[i * 5 + 2] * W.bRect[i * 5 + 3] < 3500) continue; for (const p of [P[k], all]) { for (let q = a; q < b; q++) { const x = W.bXZ[q * 2] / 10, z = W.bXZ[q * 2 + 1] / 10; q === a ? p.moveTo(x, z) : p.lineTo(x, z); } p.closePath(); } }
    if (s >= .5) { g.save(); const o = Math.max(1.3 * px, .5); g.translate(o, o); g.fillStyle = 'rgba(27,33,64,.4)'; g.fill(all); g.restore(); } P.forEach((p, k) => { g.fillStyle = ROOF[k]; g.fill(p); }); if (s >= 1) { g.strokeStyle = 'rgba(27,33,64,.7)'; g.lineWidth = .8 * px; g.stroke(all); }
    if (s >= 2) { g.strokeStyle = 'rgba(27,33,64,.35)'; g.lineWidth = .7 * px; g.beginPath(); for (const i of ids) { const r = W.bRect, x = r[i * 5] / 10, z = r[i * 5 + 1] / 10, w = r[i * 5 + 2] / 10, d = r[i * 5 + 3] / 10, t = r[i * 5 + 4] / 1e4, l = (w > d ? w : d) * .36, dx = (w > d ? Math.cos(t) : Math.sin(t)) * l, dz = (w > d ? -Math.sin(t) : Math.cos(t)) * l; g.moveTo(x - dx, z - dz); g.lineTo(x + dx, z + dz); } g.stroke(); } // roof ridges
    for (const p of W.pools) { const q = Array.isArray(p) ? p : p.poly || p.p; if (!q || typeof q[0] !== 'number' || q[0] < x0 - 30 || q[0] > x1 + 30 || q[1] < z0 - 30 || q[1] > z1 + 30 || s < 1 || q.length < 6) continue; g.beginPath(); for (let k = 0; k < q.length; k += 2) g.lineTo(q[k], q[k + 1]); g.closePath(); g.fillStyle = '#8fc3cf'; g.fill(); g.strokeStyle = INK; g.lineWidth = .7 * px; g.stroke(); }
    // roads: ink edge first, then paper, small ones below big ones
    const E = W.edgesIn(x0 - pad, z0 - pad, x1 + pad, z1 + pad).filter(e => s > .3 || e.cls <= 5 || e.cls === 12).sort((a, b) => b.cls - a.cls), wd = e => Math.max(e.w * (s < 1 ? 1.15 : 1), MINW[e.cls] * px * (s < .4 ? .55 : s < 1 ? .8 : 1));
    const foot = e => e.cls >= 8 && e.cls !== 12;
    for (const e of E) { if (foot(e)) continue; line(e.P, e.n); g.strokeStyle = INK; g.globalAlpha = e.cls <= 3 ? .95 : .7; g.lineWidth = wd(e) + (s < .4 ? 1.2 : 2) * px; g.stroke(); } g.globalAlpha = 1;
    for (const e of E) if (foot(e)) { line(e.P, e.n); g.setLineDash([]); g.strokeStyle = 'rgba(251,243,214,.85)'; g.lineWidth = (s < 1 ? 2 : 3) * px; g.stroke(); g.setLineDash(e.cls === ROAD.steps ? [1.2 * px, 2.4 * px] : [4 * px, 3 * px]); g.strokeStyle = INK; g.lineWidth = 1.1 * px; g.lineCap = 'butt'; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
    for (const e of E) { if (foot(e)) continue; line(e.P, e.n); g.strokeStyle = e.cls <= 1 ? '#ffe9ae' : LEAF2; g.lineWidth = wd(e); g.stroke(); }
    for (const e of E) if (e.flags & 1 && s >= .5) { line(e.P, e.n); g.strokeStyle = INK; g.lineCap = 'butt'; g.lineWidth = wd(e) + 4 * px; g.setLineDash([1 * px, 3 * px]); g.stroke(); g.setLineDash([]); g.lineCap = 'round'; g.strokeStyle = LEAF2; g.lineWidth = wd(e); g.stroke(); }
    // temple and landmark courtyards
    for (const q of W.sites) { if (q.level === false || q.x < x0 - 60 || q.x > x1 + 60 || q.z < z0 - 60 || q.z > z1 + 60) continue; g.save(); g.translate(q.x, q.z); g.rotate(-q.rot); g.fillStyle = q.kind === 'temple' ? '#e9c98a' : '#f4d79a'; g.strokeStyle = INK; g.lineWidth = Math.max(1.4 * px, .5); g.beginPath(); g.rect(-q.w / 2, -q.d / 2, q.w, q.d); g.fill(); g.stroke(); if (s >= 1) { g.lineWidth = .8 * px; g.strokeRect(-q.w / 2 + 2.4, -q.d / 2 + 2.4, q.w - 4.8, q.d - 4.8); g.fillStyle = '#a8604e'; for (const [a, b, r] of [[0, -.28, .13], [-.27, -.2, .09], [.27, -.2, .09], [-.25, .14, .1], [.25, .14, .1]]) { const u = q.w * a, v = q.d * b, l = Math.min(q.w, q.d) * r; g.fillRect(u - l, v - l, l * 2, l * 2); g.strokeRect(u - l, v - l, l * 2, l * 2); g.beginPath(); g.moveTo(u - l, v - l); g.lineTo(u + l, v + l); g.moveTo(u + l, v - l); g.lineTo(u - l, v + l); g.stroke(); } } g.restore(); }
    if (x1 > W.x1 || z1 > W.z1) { g.clearRect(W.x1, z0, x1 - W.x1 + 1, z1 - z0); g.clearRect(x0, W.z1, x1 - x0, z1 - W.z1 + 1); }
    return cv;
  }
}
/** Long runs of every named street, for writing names along them: [{name, cls, P: [x,z,...], len}] */
export function streetRuns(W) {
  const by = new Map(), out = []; for (const e of W.edges) if (e.name >= 0) { if (!by.has(e.name)) by.set(e.name, new Set()); by.get(e.name).add(e); }
  const pts = (e, rev) => { const q = []; for (let k = 0; k < e.n; k++) { const i = (rev ? e.n - 1 - k : k) * 3; q.push(e.P[i], e.P[i + 2]); } return q; };
  for (const [n, set] of by) while (set.size) {
    const e = set.values().next().value; set.delete(e); let P = pts(e), a = e.a, b = e.b, cls = e.cls, len = e.len;
    for (const end of [1, 0]) for (;;) { const at = end ? b : a, L = P.length, dx = end ? P[L - 2] - P[L - 4] : P[0] - P[2], dz = end ? P[L - 1] - P[L - 3] : P[1] - P[3]; let best = null, bs = -.2; for (const f of W.nodeEdges[at]) { if (!set.has(f)) continue; const q = pts(f, f.a !== at), s = ((q[2] - q[0]) * dx + (q[3] - q[1]) * dz) / (Math.hypot(q[2] - q[0], q[3] - q[1]) * Math.hypot(dx, dz) || 1); if (s > bs) { bs = s; best = { f, q }; } } if (!best) break; set.delete(best.f); const q = best.q; len += best.f.len; if (end) { P = P.concat(q.slice(2)); b = best.f.a === at ? best.f.b : best.f.a; } else { const r = []; for (let k = q.length - 2; k >= 2; k -= 2) r.push(q[k], q[k + 1]); P = r.concat(P); a = best.f.a === at ? best.f.b : best.f.a; } }
    out.push({ name: W.names[n], cls, P, len });
  }
  return out.sort((a, b) => a.cls - b.cls || b.len - a.len);
}
/** Where a find sits on the map, or null when it can be anywhere. */
export function pinOf(W, f) { const w = f.where; if (w.at) return w.at; if (w.site && !w.land) { const s = W.site(w.site); return s ? [s.x, s.z] : null; } if (f.id === 'monkeys') return [-196, 1318]; if (f.id === 'kajeng') return [-58, -250]; if (f.id === 'wholeridge') return [-742, -1240]; if (f.id === 'oldbridge') return [-882, -213]; if (f.id === 'monkeyroad') return [-170, 640]; return null; }
