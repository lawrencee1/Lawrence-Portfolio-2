// The knife: small helpers that turn points into slightly uneven cut-paper shapes (SVG path strings).
export const C = {
  ink: '#141a4f', night2: '#1b2880', night: '#2436a8', far: '#4c63cf', haze: '#9fb2f0', moon: '#fbf1cf',
  slip: '#ffd3cf', rose: '#ff9fa6', lamp: '#ffc21a', roof: '#e8472b', roof2: '#b32f2a', leaf: '#127a55', leaf2: '#0c5a4a',
};

// everything that sways does so on the same 0.8 s beat, like a paper film: cheap to repaint, and it looks right
export const beat = (c, n) => (Math.floor(c.r() * n) * 0.8).toFixed(1);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => String(Math.round(n * 10) / 10);
const fill = (name) => (C[name] || name);

export class Cut {
  constructor(seed) { this.r = rng(seed); this.s = []; }
  j(a) { return (this.r() - 0.5) * 2 * a; }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  raw(x) { this.s.push(x); return this; }
  open(attrs = '') { return this.raw(`<g ${attrs}>`); }
  close() { return this.raw('</g>'); }
  toString() { return this.s.join(''); }

  // ---- path data
  // polygon with knife wobble: corners drift by j, long edges bow by b
  dp(pts, j = 1, b = 1) {
    const p = pts.map(([x, y]) => [x + this.j(j), y + this.j(j)]);
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 1; i <= p.length; i++) {
      const [x0, y0] = p[i - 1]; const [x1, y1] = p[i % p.length];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len > 16 && b) {
        const k = Math.min(b * (0.6 + len / 90), b * 4);
        const t = 0.35 + this.r() * 0.3;
        const o = this.j(k);
        d += `Q${f(x0 + (x1 - x0) * t - ((y1 - y0) / len) * o)} ${f(y0 + (y1 - y0) * t + ((x1 - x0) / len) * o)} ${f(x1)} ${f(y1)}`;
      } else if (i < p.length) d += `L${f(x1)} ${f(y1)}`;
    }
    return `${d}Z`;
  }
  dr(x, y, w, h, j = 0.8, b = 0.8) { return this.dp([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], j, b); }
  // closed smooth curve through points
  dc(p) {
    const n = p.length; let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 0; i < n; i++) {
      const a = p[(i - 1 + n) % n]; const b = p[i]; const c = p[(i + 1) % n]; const e = p[(i + 2) % n];
      d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }
    return `${d}Z`;
  }
  db(cx, cy, rx, ry = rx, j = 0.05, n = 9) {
    const p = []; const o = this.r() * 6;
    for (let i = 0; i < n; i++) {
      const a = o + (i / n) * Math.PI * 2; const k = 1 + this.j(j);
      p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    return this.dc(p);
  }
  // open smooth curve through points then closed down to a floor: ridge lines, bands
  dband(pts, floor) {
    const n = pts.length; let d = `M${f(pts[0][0])} ${f(floor)}L${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[Math.max(0, i - 1)]; const b = pts[i]; const c = pts[i + 1]; const e = pts[Math.min(n - 1, i + 2)];
      d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }
    return `${d}L${f(pts[n - 1][0])} ${f(floor)}Z`;
  }
  // a leaf or sliver from a to b, w wide, bent by k
  dleaf(x0, y0, x1, y1, w, k = 0) {
    const dx = x1 - x0; const dy = y1 - y0; const l = Math.hypot(dx, dy) || 1; const nx = -dy / l; const ny = dx / l;
    const mx = x0 + dx * 0.45; const my = y0 + dy * 0.45;
    return `M${f(x0)} ${f(y0)}Q${f(mx + nx * (k + w))} ${f(my + ny * (k + w))} ${f(x1)} ${f(y1)}Q${f(mx + nx * (k - w))} ${f(my + ny * (k - w))} ${f(x0)} ${f(y0)}Z`;
  }
  // thin tapering strip along points
  dstrip(pts, w0, w1 = w0) {
    const L = []; const R = []; const n = pts.length;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const nx = -(b[1] - a[1]) / l; const ny = (b[0] - a[0]) / l;
      const w = (w0 + (w1 - w0) * (i / (n - 1))) / 2 * (1 + this.j(0.08));
      L.push([p[0] + nx * w, p[1] + ny * w]); R.unshift([p[0] - nx * w, p[1] - ny * w]);
    });
    return `M${[...L, ...R].map((q) => `${f(q[0])} ${f(q[1])}`).join('L')}Z`;
  }

  // ---- elements
  d(color, data, attrs = '') { return this.raw(`<path fill="${fill(color)}" d="${Array.isArray(data) ? data.join('') : data}" ${attrs}/>`); }
  p(color, pts, j = 1, b = 1, attrs = '') { return this.d(color, this.dp(pts, j, b), attrs); }
  rect(color, x, y, w, h, j = 0.8, b = 0.8, attrs = '') { return this.d(color, this.dr(x, y, w, h, j, b), attrs); }
  blob(color, cx, cy, rx, ry = rx, j = 0.05, attrs = '') { return this.d(color, this.db(cx, cy, rx, ry, j), attrs); }
}

// ---- things that grow and things that hang; all return via the Cut they are given
export function palm(c, x, y, h, lean = 0, s = 1, cols = ['leaf2', 'leaf'], trunk = 'ink') {
  const tx = x + lean; const ty = y - h;
  const mid = [x + lean * 0.25, y - h * 0.5];
  c.d(trunk, c.dstrip([[x, y], [x + lean * 0.08, y - h * 0.25], mid, [x + lean * 0.58, y - h * 0.78], [tx, ty]], 11 * s, 6 * s));
  const n = 9; const back = []; const front = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 1.13 + (i / (n - 1)) * Math.PI * 1.26 + c.j(0.1);
    const len = (52 + c.j(9)) * s * (Math.abs(Math.cos(a)) * 0.25 + 0.85);
    (i % 2 ? front : back).push(frond(c, tx, ty, a, len, s));
  }
  c.open(`class="sway" style="transform-origin:${f(tx)}px ${f(ty)}px;animation-delay:-${beat(c, 7)}s"`);
  c.d(cols[0], back); c.d(cols[1], front);
  c.close();
}
function frond(c, x, y, a, len, s) {
  // spine droops; the lower edge is cut into teeth
  const ex = x + Math.cos(a) * len; const ey = y + Math.sin(a) * len * 0.8 + len * 0.42;
  const cx = x + Math.cos(a) * len * 0.55; const cy = y + Math.sin(a) * len * 0.95 - len * 0.1;
  const at = (t) => [(1 - t) ** 2 * x + 2 * t * (1 - t) * cx + t * t * ex, (1 - t) ** 2 * y + 2 * t * (1 - t) * cy + t * t * ey];
  let d = `M${f(x)} ${f(y)}Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`;
  const k = 6;
  for (let i = k; i > 0; i--) {
    const [px, py] = at(i / k - 0.06); const [qx, qy] = at((i - 0.75) / k);
    const drop = (9 + 9 * Math.sin((i / k) * Math.PI)) * s;
    d += `L${f(px + Math.cos(a) * 3)} ${f(py + drop)}L${f(qx)} ${f(qy + 2.5 * s)}`;
  }
  return `${d}Z`;
}

export function banana(c, x, y, s = 1, n = 6, cols = ['leaf2', 'leaf']) {
  c.d('leaf2', c.dstrip([[x - 3 * s, y], [x - 1 * s, y - 24 * s], [x, y - 40 * s]], 10 * s, 6 * s));
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 0.97 + (i / (n - 1)) * Math.PI * 0.94 + c.j(0.12);
    const len = (44 + c.j(8)) * s * (1.15 - 0.3 * Math.abs(Math.cos(a)));
    const bx = x; const by = y - 34 * s;
    const ex = bx + Math.cos(a) * len; const ey = by + Math.sin(a) * len + Math.abs(Math.cos(a)) * 14 * s;
    const col = cols[i % 2];
    const w = 12 * s; const dx = ex - bx; const dy = ey - by; const l = Math.hypot(dx, dy); const nx = -dy / l; const ny = dx / l;
    const q = (t, o) => `${f(bx + dx * t + nx * o)} ${f(by + dy * t + ny * o)}`;
    // a paddle leaf with two torn notches
    c.d(col, `M${f(bx)} ${f(by)}Q${q(0.3, w * 1.3)} ${q(0.55, w)}L${q(0.52, w * 0.25)}L${q(0.66, w * 0.9)}Q${q(0.9, w * 0.6)} ${q(1, 0)}Q${q(0.85, -w * 0.9)} ${q(0.72, -w * 0.85)}L${q(0.62, -w * 0.2)}L${q(0.58, -w)}Q${q(0.3, -w * 1.2)} ${f(bx)} ${f(by)}Z`);
  }
}

export function bush(c, x, y, w, h, color = 'leaf', n = 5) {
  const p = [[x - w / 2, y]];
  const m = n * 2;
  for (let i = 0; i <= m; i++) {
    const t = i / m; const e = Math.sin(t * Math.PI) ** 0.55;
    p.push([x - w / 2 + w * t, y - h * e * (i % 2 ? 1.05 : 0.78) + c.j(h * 0.06)]);
  }
  p.push([x + w / 2, y]);
  c.d(color, c.dband(p, y + 2));
}

export function frangipani(c, x, y, s = 1, flip = 1, bark = 'far') {
  const b = (pts, w0, w1) => c.dstrip(pts.map(([a, d]) => [x + a * s * flip, y + d * s]), w0 * s, w1 * s);
  c.d(bark, [
    b([[0, 0], [-3, -18], [2, -34]], 9, 7),
    b([[2, -32], [-14, -46], [-20, -62]], 6.5, 4), b([[2, -32], [16, -44], [18, -60]], 6.5, 4),
    b([[-14, -46], [-30, -54], [-34, -66]], 4.5, 3), b([[16, -44], [32, -50], [38, -62]], 4.5, 3), b([[2, -33], [2, -52], [-2, -68]], 5, 3),
  ]);
  const tips = [[-20, -62], [18, -60], [-34, -66], [38, -62], [-2, -70]];
  const lv = [];
  tips.forEach(([a, d]) => { for (let i = 0; i < 5; i++) { const t = -2.9 + i * 0.66 + c.j(0.1); lv.push(c.dleaf(x + a * s * flip, y + d * s, x + a * s * flip + Math.cos(t) * 17 * s, y + d * s + Math.sin(t) * 13 * s, 3.6 * s)); } });
  c.d('leaf', lv);
  const fl = []; const eye = [];
  tips.forEach(([a, d], i) => { const k = i % 2 ? 1 : 2; for (let m = 0; m < k; m++) { const fx = x + (a + (m ? 9 : -2)) * s * flip; const fy = y + (d - 7 + m * 4) * s; for (let q = 0; q < 5; q++) { const t = q * 1.257 + i; fl.push(c.dleaf(fx, fy, fx + Math.cos(t) * 6.4 * s, fy + Math.sin(t) * 6.4 * s, 2.7 * s)); } eye.push(c.db(fx, fy, 1.6 * s)); } });
  c.d('moon', fl); c.d('lamp', eye);
}

export function laundry(c, x0, y0, x1, y1, sag = 10, items = 5, cols = ['haze', 'far', 'slip', 'haze', 'roof2']) {
  const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag];
  const line = []; for (let i = 0; i <= 8; i++) line.push(at(i / 8));
  c.d('ink', c.dstrip(line, 1.4));
  for (let i = 0; i < items; i++) {
    const t = (i + 0.6 + c.j(0.18)) / (items + 0.2); const [x, y] = at(t); const col = cols[(i + Math.floor(c.r() * 2)) % cols.length];
    const k = Math.floor(c.r() * 4);
    c.open(`class="flap" style="transform-origin:${f(x)}px ${f(y)}px;animation-delay:-${beat(c, 4)}s"`);
    if (k === 0) c.p(col, [[x - 9, y - 1], [x - 4, y], [x + 4, y], [x + 9, y - 1], [x + 12, y + 6], [x + 7, y + 8], [x + 7, y + 20], [x - 7, y + 20], [x - 7, y + 8], [x - 12, y + 6]], 0.6, 0);
    else if (k === 1) c.p(col, [[x - 7, y], [x + 7, y], [x + 8, y + 15], [x + 2, y + 15], [x, y + 7], [x - 2, y + 15], [x - 8, y + 15]], 0.6, 0);
    else if (k === 2) { c.p(col, [[x - 10, y], [x + 10, y], [x + 9, y + 24], [x - 10, y + 23]], 0.8, 0.8); c.d('night2', [c.dr(x - 9.5, y + 6, 19, 2.6, 0.4, 0), c.dr(x - 9.5, y + 14, 19, 2.6, 0.4, 0)]); } else c.p(col, [[x - 4, y], [x + 3, y], [x + 3, y + 10], [x + 7, y + 13], [x + 5, y + 16], [x - 3, y + 14]], 0.5, 0);
    c.close();
  }
}

export function dish(c, x, y, r, flip = 1, a = 'haze', b = 'far', leg = 'ink') {
  c.d(leg, [c.dp([[x - 2, y], [x + 2, y], [x + 5, y + r * 0.95], [x - 5, y + r * 0.95]], 0.4, 0)]);
  c.open(`transform="translate(${f(x)} ${f(y)}) scale(${flip} 1) rotate(-34)"`);
  c.d(b, `M${f(-r)} 0A${f(r)} ${f(r * 0.72)} 0 0 0 ${f(r)} 0Z`);
  c.blob(a, 0, 0, r, r * 0.34, 0.02);
  c.d(leg, [c.dstrip([[-r * 0.5, 0], [0, -r * 0.72]], 1.6), c.dstrip([[r * 0.5, 0], [0, -r * 0.72]], 1.6), c.db(0, -r * 0.74, 3)]);
  c.close();
}

export function tank(c, x, y, w, h, a = 'roof2', b = 'roof') {
  c.p(a, [[x - w / 2, y], [x - w / 2, y - h + 5], [x - w * 0.36, y - h], [x + w * 0.36, y - h], [x + w / 2, y - h + 5], [x + w / 2, y]], 0.6, 0.6);
  c.d(b, [c.dr(x - w * 0.17, y - h - 4, w * 0.34, 5, 0.4, 0), c.dr(x - w / 2 + 2, y - h * 0.68, w - 4, 2.6, 0.4, 0.4), c.dr(x - w / 2 + 2, y - h * 0.36, w - 4, 2.6, 0.4, 0.4)]);
}
