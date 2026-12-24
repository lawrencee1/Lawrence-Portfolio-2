// The raised terrace between the palace wall and Jl Raya Ubud. The court lies over a metre above the street, so a low stone wall with a planting bed
// runs along the back of the pavement, a brick wall behind it carries the paving, and two wide flights of steps lead up to the gate and the sign.
// Axes of the terrace: x along the back of the pavement to the east, z = 0 at the pavement, the palace at z = -4 to -7, y from the level of the court.
import { S, PARAS, NEW, BRICK, mul, sq, block, stairs, lantern, floor, Frame, rng } from './center.js';
const TOP = .06, STREET = -1.2, BED = -.68, GREY = 0x827d73, WALL = -1.25, T = .32;
const STEPS = [[-13.6, 4.6], [11.8, 3.8]], RUN = .3, N = 8, CHEEK = .42;
/** Bays at street level: x0, x1, depth. One for the bus shelter, one for the cash machine. */
const BAYS = [[-3.95, -.25, .72], [14.15, 16.1, 2.65]];
const GARDEN = [23.9, 29.3]; // here a garden wall already stands along the pavement
const WEST = -27, EAST = 30.8;
/** The frame of the terrace: its x axis is laid along the back edge of the pavement (1.95 m from the road). */
function frame(f) {
  const back = x => { let z = 36; while (z < 46 && f.W.roadDist(...f.w(x, z), 8) > 1.95) z += .05; return z; }, a = back(-22), b = back(24), k = (b - a) / 46; return f.sub(0, a + 22 * k, -Math.atan(k));
}
/** Front edge of the paving, west to east, as [x, z] pairs. */
function front() {
  const cuts = [...STEPS.map(([x, w]) => [x - w / 2 - .1, x + w / 2 + .1, RUN * N]), ...BAYS].sort((a, b) => a[0] - b[0]), P = [[-25.7, WALL - .1]], e = WALL - .1; let last = 1e9;
  for (const [a, b, d] of cuts) { if (Math.abs(a - last) > .6) P.push([a, e]); P.push([a, -d - .05], [b, -d - .05]); last = b; const nx = cuts.find(c => c[0] > b - .6 && c[0] !== a); if (!nx || nx[0] - b > .6) P.push([b, e]); }
  return [...P, [GARDEN[0], e], [GARDEN[0], -.25], [EAST, -.25]];
}
export function terrace(f) {
  const { lod } = f; if (lod > 1) return; const t = frame(f), at = (x, z) => { const [a, b] = f.w(x, z), dx = a - t.x, dz = b - t.z; return [dx * t.c - dz * t.s, dx * t.s + dz * t.c]; }; // palace to terrace axes
  const back = [at(30.9, 35.45), at(-19.6, 35.45), at(-21.7, 33.5)];
  if (lod) { const m = t.m(), y = TOP + .1; m.cap([WEST + 1, -.6, EAST, -.6, ...back[0], ...back[1]], y, NEW); m.quad([WEST + 1, -1.8, -.6], [EAST, -1.8, -.6], [EAST, y, -.6], [WEST + 1, y, -.6], BRICK); return; }
  { const m = t.m(); m.a[3] = S.slab; m.cap([...front(), ...back].flat(), TOP, mul(NEW, .97)); m.a[3] = 0; }

  // ---- the two walls, broken by steps and bays. low: grey stone with a coping you could sit on. high: brick between two bands of pale stone
  const low = (x0, x1) => { if (x1 - x0 > .3) sq(t.m(), (x0 + x1) / 2, .06 - T / 2, x1 - x0, T, -1.85, .05, [[.78, 0, S.paras], [.04, -.05], [.32, 0, S.paras], [.03, .05], [.1, 0]], { color: GREY }); };
  const high = (x0, x1, z = WALL, y0 = BED - .3, t1 = T) => sq(t.m(), (x0 + x1) / 2, z - t1 / 2, x1 - x0, t1, y0, .04, [[.42, 0, S.paras], [.03, -.04], [TOP - y0 - .66, 0, S.brick, BRICK], [.03, .04], [.12, 0, S.paras], [.04, .05], [.07, 0]], { color: PARAS, sides: 'frl' });
  const stops = [...STEPS.map(([x, w]) => [x - w / 2 - CHEEK, x + w / 2 + CHEEK]), ...BAYS].sort((a, b) => a[0] - b[0]), beds = []; let x = WEST; for (const [a, b] of stops) { if (a - x > .5) beds.push([x, a]); x = b; } beds.push([x, GARDEN[0]]);
  const KIND = ['croton', 'cordyline', 'croton', 'fern', 'cordylineGreen', 'croton'], r = rng(4417); let n = 0;
  for (const [a, b] of beds) {
    const w = a === WEST ? a + 1.2 : a; low(a, b); high(w, b); const m = t.m(); m.a[3] = S.grain; m.quad([a, BED, -.2], [b, BED, -.2], [b, BED, WALL], [w, BED, WALL], 0x54402f); m.a[3] = 0; t.col((a + b) / 2, -.75, b - a, 1.65);
    for (let q = a + .5; q < b - .3; q += .63 + r() * .18) t.inst(KIND[n++ % 6], q, BED, -.62 - r() * .22 - (q < a + 1.4 && a === WEST ? -.2 : 0), r() * 6.3, .56 + r() * .24, .8 + r() * .25);
  }
  for (const [a, b, d] of BAYS) { floor(t, a - .1, -d, b + .1, .12, .07, { drape: .5, c: NEW }); high((a < 0 ? a - .02 : a), b + .02, -d, -1.55); t.col((a + b) / 2, -d - T / 2, b - a, T); for (const e of a < 0 ? [a, b] : [b]) { const s = e === a ? -1 : 1, m = t.m(); block(m, e + s * .14, -1.75, -Math.min(d, 1.25) / 2 - .1, .3, 1.75 + BED + .08, Math.min(d, 1.25) + .1, S.paras, GREY); if (d > 1.3) block(m, e + s * .14, -1.2, -(d + 1.2) / 2, .3, 1.2 + TOP + .04, d - 1.1, S.brick, BRICK); } }
  // the garden wall is the parapet further east; a pier closes the gap to the house next door
  block(t.m(), GARDEN[0] + .02, -1.6, -.72, .3, 1.6 + TOP + .04, 1.36, S.brick, BRICK); sq(t.m(), (GARDEN[1] + EAST) / 2, -.12, EAST - GARDEN[1], T, -1.85, .05, [[.95, 0, S.paras], [.04, -.05], [1.2, 0, S.brick, BRICK], [.04, .05], [.12, 0, S.paras], [.05, .05], [.07, 0]], { color: PARAS }); t.col((GARDEN[0] + EAST) / 2, -.2, EAST - GARDEN[0], T);

  floor(t, WEST + .2, -.12, EAST, .34, .1, { drape: 1.5, c: mul(NEW, .8) }); // a stone kerb between wall and pavement, so nothing grows in the joint

  // ---- steps
  for (const [X, w] of STEPS) { const m = t.m(); block(m, X, -1.8, -.35, w + CHEEK * 2, 1.8 + STREET, .95, S.paras, GREY, 'bt'); stairs(m, X, .1, w, TOP - STREET, { n: N, run: RUN, cheek: CHEEK, c: NEW, y: STREET }); t.col(X, -1.15, w + CHEEK * 2, 2.6); for (const s of [-1, 1]) { const px = X + s * (w / 2 + CHEEK / 2), pz = -RUN * N - .1; sq(t.m(), px, pz, .5, .5, -.3, .05, [[.62, 0, S.paras], [.04, -.05], [.34, 0, S.relief], [.04, .05], [.1, 0]], { color: PARAS }); lantern(t, px, pz, .82, { h: .62, power: .6 }); } }

  // ---- west end: a wall down the side of the way in to the corner gate, and a stone ring with a frangipani
  { const [ax, az] = at(-21.5, 33.75), bx = -25.85, bz = WALL - .1, L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(bx - ax, bz - az) - Math.PI / 2, cx = (ax + bx) / 2, cz = (az + bz) / 2; sq(t.m('stone', cx, cz, rot), 0, 0, L + .3, T, -1.7, .04, [[1.06, 0, S.paras], [.03, -.04], [.5, 0, S.brick, BRICK], [.03, .04], [.12, 0, S.paras], [.04, .05], [.07, 0]], { color: PARAS }); t.col(cx, cz, L + .3, T, rot);
    const ex = WEST + .1, ez = -.1, l2 = Math.hypot(ex - bx, ez - bz); sq(t.m('stone', (ex + bx) / 2, (ez + bz) / 2, Math.atan2(ex - bx, ez - bz) - Math.PI / 2), 0, 0, l2 + .2, T, -1.85, .05, [[.78, 0, S.paras], [.04, -.05], [.32, 0, S.paras], [.03, .05], [.1, 0]], { color: GREY }); t.col((ex + bx) / 2, (ez + bz) / 2, l2 + .2, T, Math.atan2(ex - bx, ez - bz) - Math.PI / 2); }
  { const X = -22.6, Z = -2.9; sq(t.m(), X, Z, 1.9, 1.9, 0, .06, [[.14, 0, S.paras], [.04, -.05], [.2, 0, S.paras], [.04, .05], [.08, 0]], { color: PARAS }); const m = t.m(); block(m, X, .3, Z, 1.6, .22, 1.6, S.grain, 0x54402f); t.tree('frangipani', X, Z, .82, { y: .5 }); for (const [a, b, k] of [[-.55, .5, 'croton'], [.5, .55, 'fern'], [.55, -.4, 'croton']]) t.inst(k, X + a, .5, Z + b, a * 9, .5); }
  for (const [k, X, s] of [['potFrangipani', -8.4, .95], ['potCordyline', 3.2, .95], ['potFrangipani', 7.4, .95], ['potFrangipani', 18.6, .95], ['potCordyline', 21.8, .95]]) t.inst(k, X, TOP, WALL - .85, X, s);
}
/** Small plants that the flora layer would grow on the old slope have no place under the paving: from here on this tile takes none inside the terrace. */
export function bare(tile, W, out) {
  const s = W.site('palace'); if (!s || tile.lod || Math.abs(s.x - tile.x0 - tile.size / 2) > tile.size / 2 + 60 || Math.abs(s.z - tile.z0 - tile.size / 2) > tile.size / 2 + 60) return;
  const f = new Frame(out, s.x, s.y ?? W.heightAt(s.x, s.z), s.z, s.rot, 0, W), t = frame(f), put = out.inst; out.inst = function (k, x, y, z, ...o) { const dx = x - t.x, dz = z - t.z, u = dx * t.c - dz * t.s, v = dx * t.s + dz * t.c; if (u > WEST && u < EAST && v < .3 && v > -8) return; return put.call(this, k, x, y, z, ...o); };
}
