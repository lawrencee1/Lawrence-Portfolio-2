// The stage: two hand-placed layouts of the same town, painted back to front.
import { beat, palm, banana, bush, frangipani, laundry, tank, dish } from './town-cut.js';

// ---- terrain pieces
function terrace(c, x0, x1, y, h, face = 'night2', stone = 'ink', { l = 26, r = 26, y1 = y } = {}) {
  const n = Math.max(3, Math.round((x1 - x0) / 90)); const top = []; const bot = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n; const x = x0 + (x1 - x0) * t;
    top.push([x, y + (y1 - y) * t + 2 + c.j(1.5)]);
    bot.unshift([x0 + l + (x1 - x0 - l - r) * t, y + (y1 - y) * t + h * (0.86 + c.r() * 0.22)]);
  }
  c.p(face, [...top, ...bot], 1, 1.6);
  const st = []; const m = Math.round(((x1 - x0) * h) / 2600);
  for (let i = 0; i < m; i++) {
    const t = 0.05 + c.r() * 0.9; const x = x0 + l + (x1 - x0 - l - r) * t; const yy = y + (y1 - y) * t + 18 + c.r() * (h * 0.72 - 18);
    const w = 7 + c.r() * 11; const k = 4 + c.r() * 4;
    st.push(c.dp([[x - w, yy], [x - w * 0.6, yy - k], [x + w * 0.5, yy - k * 0.9], [x + w, yy], [x + w * 0.4, yy + k * 0.8], [x - w * 0.6, yy + k * 0.7]], 1.2, 0));
  }
  c.d(stone, st);
}
function lane(c, x0, y0, x1, y1, color = 'var(--lane)', w = 11) {
  const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 70)); const a = []; const b = [];
  for (let i = 0; i <= n; i++) { const t = i / n; a.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 1 + c.j(1.2)]); b.unshift([x0 + (x1 - x0) * t + c.j(4), y0 + (y1 - y0) * t + w + c.j(1.8)]); }
  c.p(color, [...a, ...b], 0.6, 0.8);
}
// crooked stairs seen from the front: slabs of paper up a dark strip
export function stairs(c, pts, w = 34, slab = 'var(--lane)', back = 'ink') {
  const L = []; const S = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]; const [x1, y1] = pts[i + 1]; const n = Math.max(2, Math.round(Math.abs(y1 - y0) / 9.5));
    L.push(c.dp([[x0 - w / 2 - 3, y0 + 8], [x0 + w / 2 + 3, y0 + 8], [x1 + w / 2 + 3, y1 + 2], [x1 - w / 2 - 3, y1 + 2]], 1.5, 3));
    for (let k = 0; k < n; k++) {
      const t = k / n; const x = x0 + (x1 - x0) * t + c.j(2.4); const y = y0 + (y1 - y0) * t; const ww = w * (1 - 0.06 * t) + c.j(2);
      S.push(c.dp([[x - ww / 2, y - 1], [x + ww / 2, y - 1.5], [x + ww / 2 + 1, y + 4.6], [x - ww / 2 - 1, y + 4.8]], 0.7, 0));
    }
    if (i) S.push(c.dp([[x0 - w * 0.8, y0 - 1], [x0 + w * 0.8, y0 - 2], [x0 + w * 0.78, y0 + 8], [x0 - w * 0.82, y0 + 8]], 1, 0.5));
  }
  c.d(back, L); c.d(slab, S);
}
function boat(c, x, y, s, hull, inside, flip = 1, sail = null) {
  c.open(`transform="translate(${x} ${y}) scale(${s * flip} ${s})"`);
  c.open(`class="bob" style="animation-delay:-${beat(c, 6)}s"`);
  if (sail) { c.d('ink', c.dstrip([[4, -6], [8, -74]], 3)); c.p(sail, [[7, -72], [12, -12], [-26, -16]], 1, 4); }
  c.d('ink', [c.dstrip([[-20, -9], [-26, 7]], 2.4), c.dstrip([[22, -9], [20, 7]], 2.4), c.dstrip([[-46, 7], [42, 9]], 4, 2.6)]);
  c.d(hull, 'M-58 -22Q-44 -10 -20 -9Q16 -8 34 -12Q50 -15 60 -26Q56 -2 34 4Q0 8 -32 3Q-52 -2 -58 -22Z');
  c.d(inside, 'M-50 -14Q-30 -5 4 -5Q34 -6 54 -17L52 -11Q34 0 4 0Q-30 0 -48 -8Z');
  c.close(); c.close();
}
function slivers(c, x0, x1, y0, y1, n, color) {
  const d = []; for (let i = 0; i < n; i++) { const x = x0 + c.r() * (x1 - x0); const y = y0 + c.r() * (y1 - y0); const w = 24 + c.r() * 70; d.push(c.dleaf(x, y, x + w, y + c.j(1.5), 2.2 + c.r() * 1.8)); }
  c.d(color, d);
}
function pole(c, x, y, h) { c.d('ink', [c.dstrip([[x, y], [x + 1, y - h]], 4, 3), c.dr(x - 13, y - h + 5, 27, 3, 0.6, 0), c.dr(x - 9, y - h + 13, 20, 2.6, 0.6, 0)]); }
function wire(c, x0, y0, x1, y1, sag) { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; p.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag]); } c.d('ink', c.dstrip(p, 1.3)); }
function hedge(c, x0, x1, y, h, color, step = 40) {
  const p = []; const n = Math.max(3, Math.round((x1 - x0) / (step * 0.5)));
  for (let i = 0; i <= n; i++) { const e = Math.sin((i / n) * Math.PI) ** 0.4; p.push([x0 + ((x1 - x0) * i) / n, y - h * e * (i % 2 ? 1 : 0.55) + c.j(h * 0.14)]); }
  for (let i = n; i >= 0; i -= 2) p.push([x0 + ((x1 - x0) * i) / n + c.j(6), y + h * 0.3 * Math.sin((i / n) * Math.PI) + c.j(3)]);
  c.d(color, c.dc(p));
}
function steles(c, x0, x1, y, n, color) { const d = []; for (let i = 0; i < n; i++) { const x = x0 + c.r() * (x1 - x0); const yy = y + c.j(10); for (let k = -1; k < 2; k++) d.push(c.dleaf(x, yy, x + k * 5 + c.j(2), yy - 13 - c.r() * 9, 2)); } c.d(color, d); }

// a round tree in three cuts
function tree(c, x, y, s, a = 'leaf2', b = 'leaf', fruit = null) {
  c.d('ink', [c.dstrip([[x, y], [x - 2 * s, y - 26 * s], [x + 1 * s, y - 50 * s]], 9 * s, 5 * s), c.dstrip([[x - 1 * s, y - 28 * s], [x + 14 * s, y - 46 * s]], 5 * s, 3 * s)]);
  c.open(`class="sway" style="transform-origin:${x}px ${y}px;animation-delay:-${beat(c, 7)}s"`);
  c.d(a, [c.db(x, y - 62 * s, 36 * s, 27 * s, 0.09, 11), c.db(x + 26 * s, y - 50 * s, 20 * s, 15 * s, 0.09)]); c.d(b, [c.db(x - 10 * s, y - 72 * s, 21 * s, 14 * s, 0.1), c.db(x + 18 * s, y - 58 * s, 13 * s, 8 * s, 0.1), c.db(x - 18 * s, y - 52 * s, 9 * s, 6 * s, 0.1)]);
  if (fruit) c.d(fruit, [[-20, -58], [4, -52], [20, -44], [-4, -80], [14, -70]].map(([a1, b1]) => c.db(x + a1 * s, y + b1 * s, 3.2 * s, 4 * s)));
  c.close();
}
// a swelling in the slope: no straight sides
function mound(c, x0, x1, yT, yB, color = 'var(--hill2)', skew = 0.5) {
  const w = x1 - x0; const p = []; const n = 7;
  for (let i = 0; i <= n; i++) { const t = i / n; const e = Math.sin(Math.PI * Math.pow(t, skew < 0.5 ? 0.75 : skew > 0.5 ? 1.35 : 1)); p.push([x0 + w * t, yB - (yB - yT) * Math.pow(e, 0.85) + c.j(4)]); }
  c.d(color, c.dband(p, yB + 6));
}
// creepers over the lip of a wall: a mat of leaves and a few strands of uneven length
function creeper(c, x, y, w, h, color = 'leaf') {
  const d = []; const n = Math.max(3, Math.round(w / 15)); const lip = [];
  for (let i = 0; i <= n * 2; i++) lip.push([x + w / 2 - (w * i) / (n * 2), y + (i % 2 ? 8 : 4) * Math.sin(Math.PI * (0.15 + 0.7 * (i / (n * 2)))) + c.j(1)]);
  d.push(c.dc([[x - w / 2, y - 3], [x, y - 4], [x + w / 2, y - 3], ...lip]));
  for (let i = 0; i < n; i++) {
    const sx = x - w / 2 + (w * (i + 0.5)) / n + c.j(3); const len = h * (0.25 + 0.95 * c.r() * Math.sin(Math.PI * ((i + 0.6) / (n + 0.2)))); let px = sx; let py = y + 2; const k = Math.max(1, Math.round(len / 7));
    for (let q = 0; q < k; q++) { const nx = px + c.j(1.4); const ny = py + 6.6; d.push(c.dleaf(px, py - 1, nx + (q % 2 ? 6 : -6), ny + 3, 2.7, q % 2 ? -1 : 1)); d.push(c.dstrip([[px, py - 1], [nx, ny]], 1.6)); px = nx; py = ny; }
    d.push(c.dleaf(px, py - 1, px + c.j(2), py + 8, 2.6));
  }
  c.d(color, d);
}
function pots(c, x, y, n = 3) {
  const a = []; const b = []; for (let i = 0; i < n; i++) { const xx = x + i * 13; const h = 7 + c.r() * 4; a.push(c.dp([[xx - 5, y - h], [xx + 5, y - h], [xx + 3.4, y + 1], [xx - 3.4, y + 1]], 0.5, 0)); for (let k = -1; k < 2; k++) b.push(c.dleaf(xx, y - h, xx + k * 7 + c.j(2), y - h - 11 - c.r() * 8, 2.6)); } c.d('leaf', b); c.d('roof2', a);
}
// the old volcano behind the town
function volcano(c, x, yT, yB, w) {
  c.raw('<g class="peak">');
  c.p('var(--peak)', [[x - w, yB], [x - w * 0.52, yB - (yB - yT) * 0.36], [x - w * 0.24, yB - (yB - yT) * 0.72], [x - w * 0.085, yT + 3], [x - w * 0.03, yT + 9], [x + w * 0.03, yT], [x + w * 0.1, yT + 5], [x + w * 0.27, yB - (yB - yT) * 0.68], [x + w * 0.6, yB - (yB - yT) * 0.3], [x + w * 1.1, yB]], 1.5, 3);
  const h = yB - yT;
  c.d('var(--peak2)', [c.dp([[x + w * 0.03, yT], [x + w * 0.1, yT + 5], [x + w * 0.27, yT + h * 0.32], [x + w * 0.6, yT + h * 0.7], [x + w * 1.1, yB], [x + w * 0.5, yB], [x + w * 0.3, yT + h * 0.72], [x + w * 0.2, yT + h * 0.62], [x + w * 0.16, yT + h * 0.4], [x + w * 0.06, yT + h * 0.26]], 1, 1.6), c.dleaf(x - w * 0.12, yT + h * 0.3, x - w * 0.4, yB - 8, 5, -5), c.dleaf(x - w * 0.03, yT + h * 0.24, x - w * 0.1, yB - 20, 5, 6)]);
  c.raw('</g>');
}

// rice paddies cut into the slope: one green mound, contour lines knocked out, water lying in a few steps
function paddies(c, cx, y, w, rows, dy = 19) {
  const edge = (i) => [cx + Math.sin(i * 1.3) * 9, w * (0.3 + 0.7 * Math.pow((i + 0.6) / rows, 0.7)), y + i * dy];
  const L = []; const Rr = [];
  for (let i = 0; i <= rows; i++) { const [x, h, yy] = edge(i); const o = i % 2 ? 7 : -3; L.unshift([x - h - o, yy + 5], [x - h - o + 3, yy - 6]); Rr.push([x + h + o - 3, yy - 6], [x + h + o, yy + 5]); }
  const [ex, eh, ey] = edge(rows); const foot = [0.7, 0.3, -0.1, -0.45, -0.8].map((k, i) => [ex + eh * k, ey + 8 + Math.cos(k * 1.4) * 17 + c.j(3) + (i % 2) * 3]);
  c.p('leaf', [...L, ...Rr, ...foot], 1.6, 1.4);
  for (let i = 0; i < rows; i++) {
    const [x, h, yy] = edge(i + 0.45); const p = []; const n = 6; const bow = 9 + i * 1.6; for (let k = 0; k <= n; k++) p.push([x - h * 0.95 + (h * 1.9 * k) / n, yy + Math.sin((k / n) * Math.PI) * bow + c.j(1.6)]);
    c.d('leaf2', c.dstrip(p, 4.6)); if (i % 2 === 0) { const q = i % 4 ? p.slice(3, 6) : p.slice(1, 5); c.d(i % 4 ? 'haze' : 'far', c.dstrip(q.map(([u, v]) => [u, v + 5.4]), 3.4, 2.2)); }
  }
}
function footbridge(c, x0, y0, x1, y1, sag = 7) {
  const n = 13; const at = (t, o = 0) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag + o]; const deck = []; const up = []; const line = [];
  for (let i = 0; i <= n; i++) { const [x, y] = at(i / n); deck.push(c.dr(x - 4.4, y, 8.4, 8, 0.5, 0)); if (i % 3 === 0 || i === n) up.push(c.dstrip([[x, y + 2], [x + c.j(1), y - 24]], 2.4)); line.push(at(i / n, -22)); }
  c.d('ink', [c.dstrip(line, 2), ...up]); c.d('var(--lane)', deck);
}
// a far kampung: only roofs, no lights
function hamlet(c, x, y, n, wall = 'night', roofs = 'far', s = 1) {
  const a = []; const b = []; for (let i = 0; i < n; i++) { const xx = x + i * 21 * s + c.j(5); const yy = y + c.j(6); const w = (9 + c.r() * 5) * s; const h = (7 + c.r() * 8) * s; a.push(c.dr(xx - w * 0.8, yy - h, w * 1.6, h + 6, 0.5, 0)); b.push(c.dp([[xx - w * 1.2, yy - h + 1], [xx - w * 0.4, yy - h - 8 * s], [xx + w * 0.5, yy - h - 8 * s], [xx + w * 1.2, yy - h + 1]], 0.7, 0)); } c.d(wall, a); c.d(roofs, b);
}
function kite(c, x0, y0, x, y) {
  wire(c, x0, y0, x, y, 34);
  c.open(`class="sway" style="transform-origin:${x}px ${y}px"`);
  c.p('roof', [[x, y - 26], [x + 19, y - 4], [x + 2, y + 24], [x - 17, y - 2]], 0.8, 0.8); c.p('slip', [[x, y - 26], [x + 19, y - 4], [x + 1, y - 2]], 0.4, 0); c.p('ink', [[x + 1, y - 2], [x + 2, y + 24], [x - 17, y - 2]], 0.4, 0);
  c.d('roof', c.dstrip([[x + 2, y + 24], [x + 10, y + 38], [x + 2, y + 52], [x + 12, y + 68]], 2.2)); c.d('slip', [c.dp([[x + 1, y + 36], [x + 19, y + 32], [x + 18, y + 44], [x + 3, y + 40]], 0.6, 0), c.dp([[x - 6, y + 50], [x + 10, y + 53], [x + 9, y + 60], [x - 5, y + 57]], 0.6, 0)]);
  c.close();
}
// nets hung out to dry
function nets(c, x, y, w, h) {
  c.d('ink', [c.dstrip([[x, y], [x + 1, y - h - 8]], 4), c.dstrip([[x + w, y], [x + w - 1, y - h - 6]], 4)]);
  const d = []; const at = (u, v) => [x + w * u, y - h + Math.sin(u * Math.PI) * h * 0.2 + v * h * (0.62 + 0.1 * Math.sin(u * 9))];
  for (let i = -3; i < 7; i++) for (const s of [1, -1]) { const p = []; for (let k = 0; k <= 6; k++) { const v = k / 6; const u = i / 7 + 0.05 + (s > 0 ? v * 0.42 : 0.42 - v * 0.42); if (u >= 0 && u <= 1) p.push(at(u, v)); } if (p.length > 2) d.push(c.dstrip(p, 1.5)); }
  const e = []; for (let k = 0; k <= 8; k++) e.push(at(k / 8, 0)); c.d('far', [...d, c.dstrip(e, 2.4)]); c.d('roof2', [0.12, 0.32, 0.52, 0.7, 0.9].map((u) => { const [a, b] = at(u, 0); return c.db(a, b, 3.4); }));
}
function pier(c, x0, x1, y, depth) {
  const d = []; const p = []; for (let x = x0; x < x1; x += 14) d.push(c.dr(x, y + c.j(0.6), 12.4, 9, 0.5, 0)); for (let x = x0 + 24; x < x1; x += 46) p.push(c.dstrip([[x + c.j(3), y + 4], [x + c.j(4), y + depth]], 6));
  p.push(c.dstrip([[x1 - 6, y + 6], [x1 - 7, y - 26]], 6)); c.d('ink', p); c.d('var(--lane)', d);
}

// ---- the watch post: bamboo hut on stilts, a lamp, and the slit drum at its side
export function post(c, x, y, s) {
  c.open(`transform="translate(${x} ${y}) scale(${s})"`);
  c.d('ink', [c.dstrip([[-50, 6], [-46, -46]], 6), c.dstrip([[48, 6], [46, -46]], 6), c.dstrip([[-14, 4], [-14, -46]], 5), c.dstrip([[20, 4], [18, -46]], 5), c.dstrip([[-48, -4], [-12, -42]], 3), c.dstrip([[46, -4], [20, -42]], 3)]);
  c.rect('roof2', -45, -112, 90, 64);
  c.d('roof', [-34, -22, -10, 2, 14, 26, 38].map((k) => c.dstrip([[k, -111], [k + 1, -50]], 1.8)));
  c.d('haze', [c.dstrip([[-49, -46], [-47, -114]], 6), c.dstrip([[49, -46], [47, -114]], 6)]);
  c.d('far', [-64, -84, -100].map((k) => c.dr(-52, k, 7, 2, 0.3, 0)).concat([-60, -78, -96].map((k) => c.dr(45, k, 7, 2, 0.3, 0))));
  // lamp, thermos, glasses, a game left half played
  c.d('ink', c.dstrip([[4, -116], [4, -98]], 1.6));
  c.open('class="lampsway"'); c.p('ink', [[-4, -100], [12, -100], [9, -95], [-1, -95]], 0.4, 0); c.blob('lamp', 4, -88, 9, 8.5, 0.04); c.rect('ink', 0, -80, 8, 3, 0.4, 0); c.close();
  c.p('slip', [[-34, -50], [-34, -64], [-31, -68], [-26, -68], [-23, -64], [-23, -50]], 0.5, 0); c.rect('roof', -34, -60, 11, 4, 0.3, 0);
  c.d('moon', [c.dr(-16, -56, 6, 7, 0.4, 0), c.dr(-7, -55, 6, 6, 0.4, 0)]); c.p('haze', [[22, -50], [26, -55], [42, -55], [40, -50]], 0.4, 0);
  c.rect('moon', -60, -50, 120, 7); c.d('haze', [-46, -24, -2, 20, 44].map((k) => c.dr(k, -50, 2, 7, 0.3, 0)));
  c.d('haze', [c.dstrip([[-24, 6], [-20, -44]], 3.4), c.dstrip([[-4, 6], [-6, -44]], 3.4), ...[0, 1, 2, 3].map((i) => c.dstrip([[-24, -4 - i * 10], [-4, -5 - i * 10]], 3.4))]);
  c.p('roof', [[-76, -102], [-38, -140], [-30, -146], [32, -147], [40, -140], [77, -103], [60, -106], [-58, -106]], 1.4, 1.6);
  const t = []; for (let r = 0; r < 4; r++) for (let k = 0; k < 7 + r; k++) { const h = 32 + r * 9; const xx = -h + ((k + (r % 2 ? 0.7 : 0.3)) / (7 + r)) * h * 2; t.push(c.dp([[xx - 4, -138 + r * 9], [xx + 4, -138 + r * 9], [xx + 2, -133 + r * 9], [xx - 2, -133 + r * 9]], 0.5, 0)); }
  c.d('roof2', t); c.p('moon', [[-36, -144], [-33, -151], [35, -152], [38, -145]], 0.8, 1);
  // the drum hangs off the eave
  c.open('transform="translate(66 -100)"'); c.raw('<g class="drum">');
  c.d('ink', c.dstrip([[0, -4], [0, 12]], 2));
  c.d('lamp', 'M-9 12Q0 6 9 12L11 58Q0 65 -11 58Z'); c.d('roof2', 'M-2.6 20Q0 17 2.6 20L3 51Q0 54 -3 51Z'); c.d('roof', [c.dr(-10, 14, 20, 3, 0.3, 0), c.dr(-11.5, 54, 23, 3, 0.3, 0)]);
  c.raw('</g><g class="tok">');
  c.d('lamp', [c.dp([[16, 18], [30, 8], [27, 16]], 0.6, 0), c.dp([[18, 32], [36, 31], [19, 38]], 0.6, 0), c.dp([[16, 48], [29, 58], [18, 54]], 0.6, 0)]);
  c.close(); c.close(); c.close();
}

// ==== WIDE ====================================================================================
export const WIDE = {
  vb: [105, 185, 1390, 715], walker: 74, mark: 41, horizon: 400,
  clouds: [[640, 280, 84], [1430, 266, 96], [250, 196, 120], [1120, 150, 120], [560, 110, 140], [1400, 40, 130], [180, -10, 140]],
  nodes: {
    P: [215, 790], z0: [90, 790], a: [476, 789], a2: [622, 788], br: [752, 778], c: [962, 774], z1: [1236, 772],
    s1: [440, 722], d: [440, 652], d0: [222, 656], e: [680, 648],
    m0: [800, 642], m: [994, 640], n0: [1086, 638], m1: [1420, 634],
    g0: [268, 526], g1: [552, 520], g2: [806, 515],
    s2: [474, 462], k: [440, 398], k0: [240, 402], k1: [700, 390],
    t0: [860, 322], t1: [1080, 319],
    o0: [1130, 506], o1: [1450, 498],
  },
  lanes: [['z0', 'P', 'a', 'a2', 'br', 'c', 'z1'], ['d0', 'd', 'e'], ['m0', 'm', 'n0', 'm1'], ['g0', 'g1', 'g2'], ['k0', 'k', 'k1'], ['t0', 't1'], ['o0', 'o1']],
  stairs: [['a', 's1', 'd'], ['e', 'm0'], ['c', 'm'], ['d0', 'g0'], ['g1', 's2', 'k'], ['k1', 't0'], ['n0', 'o0']],
  slots: {
    h1: { lane: 0, x: 392, s: 0.84, m: [92, 14] }, h2: { lane: 0, x: 566, s: 0.84, m: [84, 0] }, h3: { lane: 0, x: 858, s: 0.88, m: [-80, -26] }, h4: { lane: 0, x: 1094, s: 0.86, m: [96, -44] },
    h5: { lane: 1, x: 322, s: 0.9, m: [84, -24] }, h6: { lane: 1, x: 578, s: 0.9, m: [84, -24] },
    h7: { lane: 2, x: 888, s: 0.86, m: [84, -30] }, h8: { lane: 2, x: 1244, s: 0.88, m: [-86, -22] },
    h9: { lane: 3, x: 400, s: 0.88, m: [-84, -20] }, h10: { lane: 3, x: 700, s: 0.88, m: [84, -24] },
    h12: { lane: 4, x: 324, s: 0.88, m: [-84, -14] }, h13: { lane: 4, x: 588, s: 0.88, m: [84, -28] },
    h14: { lane: 5, x: 968, s: 0.8, m: [82, 0] }, h11: { lane: 6, x: 1330, s: 0.9, m: [-86, -20] },
  },
  hills(c) {
    volcano(c, 1206, 226, 410, 330);
    c.d('var(--ridge)', c.dband([[-900, 330], [-500, 380], [-260, 300], [-80, 352], [90, 300], [230, 348], [420, 300], [560, 350], [760, 318], [900, 340], [1130, 346], [1260, 356], [1410, 292], [1560, 318], [1760, 280], [2000, 360], [2500, 320]], 960));
    hamlet(c, 1376, 306, 6, 'ink', 'roof2', 0.8);
    c.d('var(--ridge2)', c.dband([[-900, 440], [-420, 392], [-200, 420], [20, 372], [150, 410], [330, 396], [640, 420], [820, 392], [1120, 400], [1290, 366], [1420, 388], [1640, 372], [1860, 400], [2100, 380], [2500, 420]], 960));
    hamlet(c, 60, 424, 7, 'night', 'far', 0.9);
  },
  paint(c, H) {
    // the hill itself, in three slabs of green
    c.d('var(--hill)', c.dband([[-900, 620], [-300, 560], [0, 508], [150, 440], [260, 392], [420, 384], [690, 386], [800, 342], [880, 312], [1080, 312], [1160, 386], [1260, 452], [1450, 480], [1600, 560], [1800, 640], [2500, 700]], 960));
    mound(c, -160, 420, 500, 800); mound(c, 1050, 1290, 372, 620); mound(c, 1330, 1900, 556, 830); mound(c, 560, 830, 560, 800);
    palm(c, 1116, 330, 104, 26, 0.85, ['leaf2', 'leaf']); palm(c, 1420, 500, 128, 30, 0.95); tree(c, 176, 470, 1, 'leaf2', 'leaf2');
    paddies(c, 968, 408, 150, 6, 21);
    // summit
    terrace(c, 842, 1116, 322, 64, 'night2', 'night', { l: 40, r: 60, y1: 319 }); lane(c, 846, 322, 1112, 319);
    creeper(c, 1010, 332, 84, 34); banana(c, 1062, 324, 0.9, 6); H('h14'); bush(c, 880, 328, 40, 22);
    // kite stairs
    stairs(c, [[700, 390], [860, 322]], 32);
    terrace(c, 224, 728, 402, 76, 'night2', 'ink', { l: 30, r: 44, y1: 390 }); lane(c, 226, 402, 724, 390);
    creeper(c, 330, 412, 70, 30); creeper(c, 640, 404, 96, 38); H('h12'); H('h13'); laundry(c, 384, 352, 494, 330, 14, 5); palm(c, 498, 398, 126, -22, 0.95); pots(c, 652, 394, 3); bush(c, 250, 410, 44, 22); bush(c, 712, 398, 44, 26);
    // frangipani turn
    terrace(c, 1112, 1490, 506, 70, 'night2', 'ink', { r: 60, y1: 498 }); lane(c, 1114, 506, 1486, 498);
    creeper(c, 1382, 510, 88, 34); frangipani(c, 1206, 506, 1.1); H('h11'); frangipani(c, 1436, 502, 0.86, -1); hedge(c, 1160, 1400, 580, 30, 'leaf');
    // water tank lane
    stairs(c, [[552, 520], [474, 462], [440, 398]], 32);
    terrace(c, 246, 836, 526, 72, 'night2', 'night', { l: 36, r: 70, y1: 515 }); lane(c, 248, 526, 832, 515);
    creeper(c, 330, 536, 60, 28); creeper(c, 640, 528, 74, 40); H('h9'); pots(c, 446, 524, 2); pole(c, 614, 520, 118); wire(c, 614, 408, 505, 398, 8); H('h10'); tank(c, 600, 520, 26, 26, 'far', 'night'); tank(c, 790, 516, 30, 30); bush(c, 480, 530, 50, 24);
    // the gully and its stream
    c.d('var(--water)', 'M742 566Q770 590 748 624Q726 662 756 700Q782 736 744 800L668 806Q706 742 690 706Q672 664 706 624Q726 596 716 572Z');
    c.d('haze', [c.dleaf(738, 590, 722, 640, 2), c.dleaf(724, 650, 728, 700, 2.4), c.dleaf(738, 690, 736, 752, 2), c.dleaf(708, 720, 700, 770, 2.2)]);
    // clove corner
    stairs(c, [[1086, 638], [1130, 506]], 32);
    terrace(c, 782, 1462, 642, 74, 'night2', 'night', { l: 34, r: 70, y1: 634 }); lane(c, 786, 642, 1458, 634);
    creeper(c, 860, 650, 70, 30); creeper(c, 1330, 646, 110, 40); H('h7'); tree(c, 1036, 640, 0.92, 'leaf', 'leaf2'); H('h8'); pots(c, 1332, 636, 3); laundry(c, 942, 596, 1022, 600, 9, 4); pole(c, 1376, 636, 116); wire(c, 1376, 524, 1700, 480, 30); banana(c, 1412, 636, 1, 6); bush(c, 806, 650, 44, 24); hedge(c, 1000, 1200, 716, 34, 'leaf');
    // mango steps
    stairs(c, [[222, 656], [268, 526]], 32);
    terrace(c, 196, 712, 656, 78, 'night2', 'ink', { l: 30, r: 48, y1: 648 }); lane(c, 198, 656, 708, 648);
    creeper(c, 320, 664, 80, 34); creeper(c, 610, 658, 66, 28); tree(c, 486, 654, 1.12, 'leaf', 'leaf2', 'rose'); H('h5'); H('h6'); footbridge(c, 690, 648, 800, 642); bush(c, 400, 662, 46, 24); hedge(c, 250, 400, 744, 34, 'leaf'); hedge(c, 540, 680, 742, 30, 'leaf');
    // shore
    stairs(c, [[476, 789], [440, 722], [440, 652]], 34); stairs(c, [[962, 774], [994, 640]], 34);
    palm(c, 112, 800, 200, -20, 1.25);
    c.rect('var(--water)', -900, 798, 3400, 160);
    c.p('night2', [[-900, 790], [90, 790], [622, 788], [646, 806], [636, 832], [652, 862], [-900, 866]], 1, 2);
    c.p('night2', [[738, 778], [1236, 772], [1262, 792], [1252, 822], [1276, 850], [752, 852], [764, 812]], 1, 2);
    c.d('ink', [[120, 830], [330, 826], [520, 836], [820, 820], [930, 836], [1090, 818], [1190, 834]].map(([x, y]) => c.dp([[x - 15, y], [x - 8, y - 7], [x + 9, y - 6], [x + 16, y], [x + 7, y + 6], [x - 9, y + 6]], 2, 0)));
    lane(c, -900, 790, 628, 788, 'var(--lane)', 12); lane(c, 744, 778, 1244, 772, 'var(--lane)', 12);
    pier(c, 616, 760, 783, 58); pier(c, 1240, 1412, 776, 56);
    slivers(c, 100, 1500, 868, 890, 9, 'night2'); slivers(c, 1290, 1560, 812, 856, 6, 'night2'); slivers(c, 650, 740, 812, 852, 3, 'night2');
    boat(c, 700, 836, 0.76, 'roof2', 'ink'); boat(c, 1360, 838, 0.96, 'far', 'night2', -1, 'roof2'); boat(c, 1492, 850, 0.7, 'roof2', 'ink');
    post(c, 210, 790, 0.92);
    H('h1'); H('h2'); H('h3'); nets(c, 1192, 774, 66, 60); H('h4'); bush(c, 640, 796, 40, 24); bush(c, 928, 782, 44, 22); palm(c, 1024, 778, 150, 22, 1);
    kite(c, 330, 262, 520, 262);
  },
};

// ==== TALL ====================================================================================
export const TALL = {
  vb: [0, 115, 900, 885], walker: 104, mark: 55, horizon: 320,
  clouds: [[790, 168, 110], [120, 96, 130], [640, -40, 150], [180, -210, 120], [760, -360, 150], [330, -520, 130]],
  nodes: {
    P: [118, 902], z0: [14, 902], a: [398, 901], z1: [886, 897],
    b0: [10, 768], s: [246, 766], b: [424, 764], e: [476, 763],
    r0: [566, 746], r: [582, 746], r1: [886, 742],
    v: [472, 602], v1: [884, 596],
    l0: [22, 632], l: [318, 630], l1: [346, 630],
    n0: [62, 502], n: [296, 500], n1: [356, 500],
    w0: [596, 456], w1: [878, 450],
    q0: [44, 376], q: [232, 374], q1: [508, 370],
    t0: [566, 272], t1: [752, 270],
  },
  lanes: [['z0', 'P', 'a', 'z1'], ['b0', 's', 'b', 'e'], ['r0', 'r', 'r1'], ['v', 'v1'], ['l0', 'l', 'l1'], ['n0', 'n', 'n1'], ['w0', 'w1'], ['q0', 'q', 'q1'], ['t0', 't1']],
  stairs: [['a', 'b'], ['e', 'r0'], ['r', 'v'], ['s', 'l'], ['l1', 'n1'], ['v1', 'w1'], ['n', 'q'], ['q1', 't0']],
  slots: {
    h1: { lane: 0, x: 276, s: 0.86, m: [122, -26] }, h2: { lane: 0, x: 494, s: 0.86, m: [96, 24] }, h3: { lane: 0, x: 706, s: 0.88, m: [112, -6] },
    h6: { lane: 1, x: 112, s: 0.86, m: [104, -34] }, h5: { lane: 1, x: 336, s: 0.86, m: [114, -22] },
    h4: { lane: 2, x: 764, s: 0.82, m: [-148, -26] },
    h7: { lane: 3, x: 548, s: 0.86, m: [-116, 6] }, h8: { lane: 3, x: 800, s: 0.84, m: [-116, -16] },
    h9: { lane: 4, x: 98, s: 0.86, m: [124, -18] }, h10: { lane: 5, x: 146, s: 0.86, m: [116, -10] },
    h11: { lane: 6, x: 776, s: 0.88, m: [-116, -14] },
    h12: { lane: 7, x: 124, s: 0.88, m: [106, -12] }, h13: { lane: 7, x: 392, s: 0.88, m: [108, 4] },
    h14: { lane: 8, x: 644, s: 0.8, m: [108, -14] },
  },
  hills(c) {
    volcano(c, 330, 150, 330, 330);
    c.d('var(--ridge)', c.dband([[-300, 300], [-60, 286], [120, 306], [260, 288], [420, 312], [560, 290], [720, 250], [840, 280], [1000, 240], [1300, 300]], 1100)); hamlet(c, 800, 290, 5, 'ink', 'roof2', 1);
    c.d('var(--ridge2)', c.dband([[-300, 350], [0, 318], [160, 344], [330, 310], [520, 322], [700, 300], [860, 320], [1000, 300], [1300, 350]], 1100));
  },
  paint(c, H) {
    c.d('var(--hill)', c.dband([[-300, 460], [-60, 420], [60, 368], [240, 356], [470, 358], [560, 268], [660, 260], [760, 264], [830, 380], [960, 430], [1300, 480]], 1100));
    mound(c, -120, 420, 540, 790); mound(c, 700, 980, 316, 600); mound(c, 330, 640, 640, 860);
    palm(c, 744, 278, 120, 30, 1, ['leaf2', 'leaf']); paddies(c, 520, 420, 88, 6, 24);
    // top of the hill
    terrace(c, 548, 786, 272, 62, 'night2', 'ink', { l: 30, r: 44, y1: 270 }); lane(c, 552, 272, 782, 270, undefined, 13); H('h14'); bush(c, 580, 280, 46, 24);
    // kite stairs
    stairs(c, [[508, 370], [566, 272]], 40);
    terrace(c, -40, 536, 376, 68, 'night2', 'ink', { r: 50, y1: 370 }); lane(c, -40, 376, 532, 370, undefined, 13); creeper(c, 90, 386, 90, 36); creeper(c, 420, 384, 90, 34); H('h12'); H('h13'); palm(c, 276, 378, 150, -18, 1.05); laundry(c, 186, 336, 270, 326, 12, 4); bush(c, 30, 384, 60, 30);
    // frangipani turn
    terrace(c, 574, 940, 456, 66, 'night2', 'night', { l: 40, y1: 450 }); lane(c, 578, 456, 940, 450, undefined, 13); creeper(c, 730, 464, 100, 38); frangipani(c, 640, 456, 1.15); H('h11');
    // water tank lane, upper
    stairs(c, [[296, 500], [232, 374]], 40);
    terrace(c, 20, 398, 502, 62, 'night2', 'night', { l: 30, r: 40, y1: 500 }); lane(c, 24, 502, 394, 500, undefined, 13); creeper(c, 130, 512, 80, 32); H('h10'); tank(c, 236, 502, 30, 30); pots(c, 66, 502, 2); bush(c, 60, 510, 50, 26);
    // clove corner
    stairs(c, [[884, 596], [878, 450]], 40);
    terrace(c, 446, 940, 602, 70, 'night2', 'ink', { l: 36, y1: 596 }); lane(c, 450, 602, 940, 596, undefined, 13); creeper(c, 640, 610, 80, 34); creeper(c, 830, 608, 70, 32); tree(c, 660, 602, 1.1, 'leaf', 'leaf2'); H('h7'); H('h8');
    // water tank lane, lower
    stairs(c, [[346, 630], [356, 500]], 40);
    terrace(c, -40, 384, 632, 64, 'night2', 'ink', { r: 40, y1: 630 }); lane(c, -40, 632, 380, 630, undefined, 13); creeper(c, 210, 640, 80, 34); H('h9'); banana(c, 226, 632, 1.1, 6);
    // net shed row
    stairs(c, [[582, 746], [472, 602]], 40);
    terrace(c, 540, 940, 746, 70, 'night2', 'ink', { l: 36, y1: 742 }); lane(c, 544, 746, 940, 742, undefined, 13); creeper(c, 660, 756, 90, 34); H('h4'); nets(c, 844, 746, 60, 62);
    // mango steps
    stairs(c, [[246, 766], [318, 630]], 40);
    terrace(c, -40, 506, 768, 66, 'night2', 'night', { r: 40, y1: 763 }); lane(c, -40, 768, 502, 763, undefined, 13); H('h6'); creeper(c, 120, 778, 80, 34); creeper(c, 340, 776, 70, 30); tree(c, 222, 768, 1, 'leaf', 'leaf2', 'rose'); H('h5'); footbridge(c, 484, 763, 560, 747, 4); bush(c, 444, 772, 54, 28);
    // shore
    stairs(c, [[398, 901], [424, 764]], 42); hedge(c, 540, 690, 850, 40, 'leaf');
    c.p('night2', [[-300, 902], [1200, 895], [1200, 952], [-300, 948]]); lane(c, -300, 902, 1200, 895, undefined, 13);
    c.rect('var(--water)', -300, 944, 1500, 200); slivers(c, 20, 880, 962, 990, 7, 'night2'); post(c, 92, 902, 0.86); H('h1'); H('h2'); H('h3'); palm(c, 878, 906, 170, 20, 1.2); bush(c, 580, 906, 54, 28);
  },
};
