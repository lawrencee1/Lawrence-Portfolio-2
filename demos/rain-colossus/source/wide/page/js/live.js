// Everything that moves behind the footage. Every path repeats exactly after T seconds.
const T = 20, TAU = Math.PI * 2, F = 1758, X_ = 700, T0 = Math.atan((X_ - 315) / F), F0 = F / Math.cos(T0), K0 = F0 / Math.cos(T0);
const proj = (x, y, z) => { const t = Math.atan2(x, y), r = Math.hypot(x, y); return [t <= T0 ? 315 + F * Math.tan(t) : X_ + K0 * (t - T0), 640 - F / Math.cos(Math.min(t, T0)) * z / r, r]; };
const h = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, cyc = (t, k, p = 0) => Math.sin(TAU * k * t / T + p), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hue = q => [.55 + .45 * Math.cos(TAU * (q + .02)), .55 + .45 * Math.cos(TAU * (q + .36)), .55 + .45 * Math.cos(TAU * (q + .68))];
export function make(D) {
  const G = D.G, [ca, sa] = D.rot, rot = (x, y) => [x * ca - y * sa, x * sa + y * ca], city = new Float32Array(600000), air = new Float32Array(120000); let nc = 0, na = 0;
  const put = (buf, n, x, y, rx, ry, r, g, b, d, tol = 14, puff = 0) => { if (n * 10 + 10 > buf.length) return n; buf.set([x, y, rx, ry, r, g, b, d, tol, puff], n * 10); return n + 1; };
  const C = (...a) => { nc = put(city, nc, ...a); }, A = (...a) => { na = put(air, na, ...a); };
  // a light of a given size in metres, kept at least a pixel wide without getting brighter
  const pt = (add, x, y, z, m, col, k, o = {}) => { const [u, v, r] = proj(x, y, z); if (u < -30 || u > 2100) return; const px = F0 / r, a = m * px, min = .42, w = Math.max(a, min), e = k * Math.min(1, (a / min) ** 2 * 1.6 + .12); add(u, v, w * (o.sx || 1), w * (o.sy || 1), col[0] * e, col[1] * e, col[2] * e, o.d ?? r, o.tol ?? 14); };
  // the same light seen in the water
  const wet = (x, y, z, m, col, k, t) => { const dz = z - G, r = Math.hypot(x, y), rw = r * -G / (-G + dz), z2 = 2 * G - z, [u, v] = proj(x, y, z2), w = Math.max(m * F0 / r, .5) * 1.3; C(u + .8 * Math.sin(v * 1.7 + TAU * t / T * 9), v, w, w * (3 + dz * .05), col[0] * k, col[1] * k, col[2] * k, rw, 30); };
  // ---- side streets: rows and columns of the grid, only where a street exists
  const set = new Set(D.cells.map(c => c[0] + ',' + c[1])), side = [];
  for (const [i, j] of D.cells) for (const [ax, n, len, off] of [[0, j, 94, 74 / 2 + 0], [1, i, 74, 94 / 2]]) side.push([ax, i, j]);
  const cars = []; const gap = 37, kS = 6;
  for (const [ax, i, j] of side) for (const dir of [1, -1]) { const len = ax ? 74 : 94, c0 = (ax ? j : i) * len - len / 2; for (let q = Math.ceil(c0 / gap) - 0; q * gap < c0 + len; q++) cars.push([ax, i, j, dir, q, c0, len]); }
  const HEAD = [1, .84, .60], TAIL = [1, .10, .045];
  const wh = D.wheel, wr = Math.hypot(wh.c[0], wh.c[1]), wd = [-wh.c[0] / wr, -wh.c[1] / wr], wa = .5, wn = [wd[0] * Math.cos(wa) - wd[1] * Math.sin(wa), wd[0] * Math.sin(wa) + wd[1] * Math.cos(wa)], wu = [-wn[1], wn[0]];
  return function live(t) {
    nc = na = 0;
    // avenues and the bridge
    D.lines.forEach((l, li) => { const sh = l.k * t / T, n = Math.floor(l.L / l.gap), dx = (l.b[0] - l.a[0]) / l.L, dy = (l.b[1] - l.a[1]) / l.L; const toUs = -(dx * (l.a[0] + l.b[0]) + dy * (l.a[1] + l.b[1])) * l.dir > 0, col = toUs ? HEAD : TAIL;
      for (let i = -l.k - 1; i <= n + l.k + 1; i++) { const m = ((i % l.k) + l.k) % l.k, j = h(m * 3.1 + li * 17.3); if (h(m * 7.7 + li * 5.1) < .34) continue; const u = (i + l.dir * sh + j * .72) * l.gap; if (u < 0 || u > l.L) continue; const x = l.a[0] + dx * u, y = l.a[1] + dy * u, k = (toUs ? 7.5 : 6) * (.4 + .6 * h(m + li)); pt(C, x, y, l.z, 1.15 * l.s, col, k); pt(C, x, y, l.z, 1.3 * l.s, col, k * .07, { sy: 4 }); } });
    // every side street
    for (const [ax, i, j, dir, q, c0, len] of cars) { const line = (ax ? i : j) * 7.31 + ax * 101 + dir * 13, sh = kS * t / T; // slots slide along the whole line; each street shows the ones inside it
      for (let s = -kS; s <= kS; s += kS) { const id = q + s - 0; } const base = dir > 0 ? sh : -sh, fl = Math.floor(base), slot = q - fl, m = ((slot % kS) + kS) % kS; if (h(m * 9.1 + line) < .30) continue; const g = (q + (base - fl) + h(m * 2.3 + line) * .6) * gap; let a = g; if (a >= c0 + len) continue; if (a < c0) continue;
      const lane = dir > 0 ? .3 : .7, p = ax ? rot(i * 94 + 74 / 2 + 20 * lane, a) : rot(a, j * 74 + 58 / 2 + 16 * lane), d = ax ? rot(0, dir) : rot(dir, 0), us = -(d[0] * p[0] + d[1] * p[1]) > 0; pt(C, p[0], p[1], G + 1.4, 1.05, us ? HEAD : TAIL, us ? 12 : 8); }
    // red beacons on the roofs
    D.beac.forEach((b, i) => { const k = 9 + Math.floor(h(i) * 6), e = Math.max(0, cyc(t, k, h(i * 3.3) * TAU)) ** 5; if (e > .02) pt(C, b[0], b[1], b[2], .62, [1, .07, .035], 22 * e, { tol: 30 }); });
    // ferries in three lanes, each lane a string of the same boats
    for (const [y0, sp, v, dir, len, dk] of [[3050, 330, 1, 1, 46, 2], [3480, 470, 1, -1, 70, 3], [4080, 390, 1, 1, 52, 2]]) for (let i = -9; i < 24; i++) { const x = (i + dir * v * t / T) * sp, y = y0 + .16 * x; if (y > 4640 || x / y < -.35 || x / y > 1.6) continue;
      for (let a = 0; a < 13; a++) for (let b = 0; b < dk; b++) { const px = x + (a / 12 - .5) * len * (b ? .8 : 1), pz = G + 4 + b * 4.2; pt(C, px, y, pz, 1.25, [1, .74, .42], 7); if (!b && a % 2 == 0) wet(px, y, pz, 1.4, [1, .70, .38], .55, t); } pt(C, x + dir * len * .55, y, G + 7, 1.7, dir > 0 ? [.1, 1, .45] : [1, .1, .08], 9); pt(C, x, y, G + 22, 1.6, [1, 1, 1], 10); }
    // trains along the far shore
    for (let i = -4; i < 14; i++) { const x0 = (i + t / T) * 640; for (let a = 0; a < 20; a++) pt(C, x0 + a * 11, 4745, G + 21, 1.9, [.85, .95, 1], 7.5, { tol: 60 }); }
    // the wheel
    const N = 28, turn = TAU * 3 / N * t / T, W = (a, r, z = 0) => [wh.c[0] + wu[0] * Math.cos(a) * r + wn[0] * z, wh.c[1] + wu[1] * Math.cos(a) * r + wn[1] * z, wh.z + Math.sin(a) * r], R = wh.R;
    for (let i = 0; i < 168; i++) { const a = i / 168 * TAU + turn, c = hue(i / 168 * 2 - t / T * 3), w = .35 + .9 * Math.max(0, Math.cos(TAU * (i / 168 * 4 - t / T * 14))) ** 3, p = W(a, R); pt(C, ...p, 2.2, c, 10 * w, { tol: 40 }); if (i % 2 == 0) wet(...p, 2.4, c, .5 * w, t); }
    for (let i = 0; i < N; i++) { const a = i / N * TAU + turn, c = hue(t / T * 2 + .1); for (let k = 1; k < 13; k++) { const w = .25 + .9 * Math.max(0, Math.cos(TAU * (k / 13 - t / T * 11))) ** 4; pt(C, ...W(a, R * k / 13), 1.5, c, 5 * w, { tol: 40 }); } pt(C, ...W(a, R * 1.045), 3, [1, .82, .52], 11, { tol: 40 }); }
    pt(C, wh.c[0], wh.c[1], wh.z, 5, [1, .9, .7], 9, { tol: 40 });
    // steam from the rooftops
    D.plumes.forEach(([x, y, r, s, k], i) => { const px = F0 / r; for (let q = 0; q < 15; q++) { const life = ((q + (t / T * 15 + s * 7)) % 15) / 15, up = life ** .85 * 46 * k * px, w = (2.5 + 15 * life) * px * k, a = ss(0, .1, life) * (1 - ss(.35, 1, life)) * .080; A(x + (life ** 1.3) * 22 * px * k * (1 + .3 * cyc(t, 2, i)) + 2 * px * Math.sin(q * 2.1 + i), y - up, w, w * .85, a * 1.0, a * .74, a * .92, r - 5, 0, 1 + ((q * 7 + i * 3) % 23) + .001); } });
    // two helicopters working over the harbour, one with a lamp
    for (const [cx, cy, z, rx, ry, k, ph, lamp] of [[1500, 2050, -205, 420, 260, 1, .6, 1], [2700, 2300, -160, 560, 300, -1, 2.4, 0]]) { const a = TAU * k * t / T + ph, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry, [u, v, r] = proj(x, y, z), px = F0 / r; pt(A, x, y, z, 1.6, [1, .12, .08], 5 * (cyc(t, 22) > .2 ? 1 : .08), { tol: 0 }); pt(A, x - Math.sin(a) * 9 * k, y, z + 1, 1.7, [.95, .98, 1], 9 * (Math.max(0, cyc(t, 17, ph)) ** 24), { tol: 0 }); pt(A, x + 5, y, z, 1.3, [.1, 1, .4], 2.6, { tol: 0 });
      if (lamp) for (let q = 1; q < 26; q++) { const f = q / 26, L = 165 * px, bx = u + Math.sin(.35 * cyc(t, 3, 1)) * L * f, by = v + L * f; A(bx, by, (1.2 + 13 * f) * px, L / 26 * .9, .030 * (1 - f) ** .8, .034 * (1 - f) ** .8, .042 * (1 - f) ** .8, r, 0); } }
    // airliners on approach: one a loop, in line
    for (let i = -1; i < 5; i++) { const s = i + t / T, x = 15500 - s * 1900, y = 9200, z = 1500 - s * 255, tw = cyc(t, 20, i) > .93 ? 1 : 0, [u, v, r] = proj(x, y, z); pt(A, x, y, z, 11, [1, .96, .86], 2.2); pt(A, x + 40, y, z + 5, 9, [1, .1, .08], .9 + 1.2 * cyc(t, 16)); if (tw) pt(A, x + 15, y, z, 16, [1, 1, 1], 6); }
    // neon: four circuits, each with its own temperament
    const buzz = (k, s) => { const q = Math.floor(t * 30); return h(q * 1.37 + s) < k ? .25 : 1; }, on = (a, b) => ss(a, a + .05, t) * (1 - ss(b, b + .05, t));
    const g = [.72 + .14 * cyc(t, 7), .25 + .60 * ss(-.15, .15, cyc(t, 12)), (1 - on(4.1, 4.5) * .85 - on(4.7, 4.85) * .85 - on(13.2, 14.4) * .8) * (t > 13 && t < 15 ? buzz(.4, 3) : 1) * .75, .40 + .45 * ss(-.2, .2, cyc(t, 5, 1.2))], c3 = hue(t / T * 2);
    const neon = new Float32Array([g[0], g[0], g[0], g[1], g[1], g[1], g[2], g[2], g[2], g[3] * (.55 + .7 * c3[0]), g[3] * (.55 + .7 * c3[1]), g[3] * (.55 + .7 * c3[2])]);
    const beam = new Float32Array(D.beams.flatMap(([x, y], i) => [x, y, [.34, -.18, -.42][i] + [.40, .46, .34][i] * cyc(t, [1, 1, 2][i], i * 2.1), [.26, .22, .20][i]]));
    const fl = (t0, k = 1) => { let e = 0; for (const [d, a, w] of [[0, 1, .07], [.12, .5, .06], [.24, .85, .20]]) if (t >= t0 + d) e += a * Math.exp(-(t - t0 - d) / w); return e * k; };
    const sheet = new Float32Array([1660, 330, fl(2.3, .9) + fl(12.6, .7), 330, 1180, 250, fl(9.0, .8) + fl(17.1, .9), 280, 1930, 200, fl(5.72, .6) + fl(14.9, 1), 300]);
    return { city, nc, air, na, neon, beam, sheet };
  };
}
