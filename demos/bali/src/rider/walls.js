// What the bike and the camera bump into: the colliders of the loaded tiles, sorted into small cells the first time they are needed.
const CELL = 8, key = (i, j) => i * 73856 + j;
export class Walls {
  constructor(ctx) { this.ctx = ctx; this.W = ctx.world; this.maps = new WeakMap(); }
  _map(c) {
    let m = this.maps.get(c); if (m) return m; m = { g: new Map(), skip: new Uint8Array(c.length / 7) }; this.maps.set(c, m);
    for (let i = 0, k = 0; i < c.length; i += 7, k++) { const d = c[i + 3], co = Math.abs(Math.cos(c[i + 4])), si = Math.abs(Math.sin(c[i + 4])), w = c[i + 2], ex = d ? w / 2 * co + d / 2 * si : w, ez = d ? w / 2 * si + d / 2 * co : w; for (let a = Math.floor((c[i] - ex - 1) / CELL); a <= Math.floor((c[i] + ex + 1) / CELL); a++) for (let b = Math.floor((c[i + 1] - ez - 1) / CELL); b <= Math.floor((c[i + 1] + ez + 1) / CELL); b++) { const q = key(a, b); let l = m.g.get(q); if (!l) m.g.set(q, l = []); l.push(k); } } return m;
  }
  /** A box that covers the middle of a street would block it for good, so the bike ignores it. */
  _blocksRoad(c, i) { const r = this.W.nearestRoad(c[i], c[i + 1], 6); if (!r) return false; const e = r.e; if (e.shut) return false; const d = c[i + 3], co = Math.cos(c[i + 4]), si = Math.sin(c[i + 4]); for (let s = Math.max(0, r.s - 6); s <= Math.min(e.len, r.s + 6); s += .5) { const p = this.W.along(e, s), dx = p.x - c[i], dz = p.z - c[i + 1]; if (d ? Math.abs(dx * co - dz * si) < c[i + 2] / 2 + .2 && Math.abs(dx * si + dz * co) < d / 2 + .2 : Math.hypot(dx, dz) < c[i + 2] + .2) return true; } return false; }
  /** Calls fn(nx, nz, depth) for every wall closer than r to x,z at height y0..y1. */
  hit(x, z, r, y0, y1, fn, road = true) {
    const q = key(Math.floor(x / CELL), Math.floor(z / CELL)); this.ctx.tiles?.near(x, z, 45, p => { const c = p.cols; if (!c?.length) return; const m = this._map(c), l = m.g.get(q); if (!l) return;
      for (const k of l) { const i = k * 7; if (c[i + 5] > y1 || c[i + 6] < y0) continue; const w = c[i + 2], d = c[i + 3], dx = x - c[i], dz = z - c[i + 1]; let nx, nz, dep;
        if (!d) { const l = Math.hypot(dx, dz); dep = w + r - l; if (dep <= 0) continue; nx = l > 1e-4 ? dx / l : 1; nz = l > 1e-4 ? dz / l : 0; }
        else { const co = Math.cos(c[i + 4]), si = Math.sin(c[i + 4]), a = dx * co - dz * si, b = dx * si + dz * co, ha = w / 2, hb = d / 2, ca = Math.max(-ha, Math.min(ha, a)), cb = Math.max(-hb, Math.min(hb, b)); let la = a - ca, lb = b - cb; const L = Math.hypot(la, lb); if (L > r) continue;
          if (L > 1e-5) { dep = r - L; la /= L; lb /= L; } else if (ha - Math.abs(a) < hb - Math.abs(b)) { dep = ha - Math.abs(a) + r; la = Math.sign(a) || 1; lb = 0; } else { dep = hb - Math.abs(b) + r; la = 0; lb = Math.sign(b) || 1; } nx = la * co + lb * si; nz = -la * si + lb * co; }
        if (road) { let s = m.skip[k]; if (!s) m.skip[k] = s = this._blocksRoad(c, i) ? 2 : 1; if (s === 2) continue; } fn(nx, nz, dep); } });
  }
  blocked(x, z, r, y0, y1, road = true) { let b = false; this.hit(x, z, r, y0, y1, () => { b = true; }, road); return b; }
}
