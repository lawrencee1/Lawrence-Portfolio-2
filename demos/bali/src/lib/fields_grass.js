// Grass cards and lawns: the alang-alang of the Campuhan ridge, rough meadow, sports pitches and cemetery ground. Used by layers/fields.js in the tile workers.
import { LAND, hash2, noise2, rng } from '../world.js';
import { shade } from './fields.js';
/** One upright see-through card from a to b, h high. band = row of the plant atlas (mats/fields.js), fade = distance in metres where it has sunk into the ground.
 *  uv.x = metres / 2 along the card, uv.y = 0 at the foot, 1 at the tip. tuft = lower towards both ends, like a tussock. aux: x = band * 16 + place along a tuft (0..15), y = height, z = random, w = fade. */
export function card(M, ax, ay, az, bx, by, bz, h, band, color, fade, rnd = 0, u0, u1, tuft = false) {
  if (u0 === undefined) { u0 = rnd * 7; u1 = u0 + Math.hypot(bx - ax, bz - az) / 2; } const f = Math.min(255, fade / 2), z = (rnd * 255) & 255, H = Math.min(255, h / 4 * 255), x = band * 16 + (tuft ? 0 : 7.5), X = band * 16 + (tuft ? 15 : 7.5);
  M.setAux(x, 0, z, f); const a = M.v(ax, ay, az, 0, 1, 0, u0, 0, color); M.setAux(X, 0, z, f); const b = M.v(bx, by, bz, 0, 1, 0, u1, 0, color); M.setAux(X, H, z, f); const c = M.v(bx, by + h, bz, 0, 1, 0, u1, 1, color); M.setAux(x, H, z, f); const d = M.v(ax, ay + h, az, 0, 1, 0, u0, 1, color); M.face(a, b, c); M.face(a, c, d);
}
const ALANG = [0x86924a, 0x92964c, 0x7c8e44, 0x9c9a52, 0x8a964a], LAWN = [0x64823a, 0x708c40, 0x5a7834, 0x7d9048];
/** Tall and short grass on ridge, grass, garden and cemetery land. */
export function meadow(t, W, out, low) {
  const near = t.lod === 0, C = near ? 4 : 8; let M;
  for (let z = t.z0 + C / 2; z < t.z1; z += C) for (let x = t.x0 + C / 2; x < t.x1; x += C) {
    const L = W.landAt(x, z), ridge = L === LAND.ridge || (L === LAND.grass && x > -1000 && x < -620 && z < -330 && z > -1400); if (!ridge && (!near || (L !== LAND.grass && L !== LAND.garden && L !== LAND.cemetery))) continue; M ||= out.mesh('fieldGrass').at();
    const pd = W.roadDist(x, z, 40, { maxCls: 20 }), R = rng((hash2(x, z) * 4e9) >>> 0), patch = noise2(x / 9, z / 9);
    let n = ridge ? near ? pd < 9 ? 26 : pd < 20 ? 15 : 8 : pd < 20 ? 8 : 5 : L === LAND.cemetery ? 3 : 5; if (low) n = Math.ceil(n * .5); if (near && !ridge && patch < .3) n >>= 1;
    for (let k = 0; k < n; k++) {
      const X = x + (R() - .5) * C, Z = z + (R() - .5) * C, w = (near ? .8 : 1.5) * (.8 + R() * .5), a = R() * Math.PI, dx = Math.cos(a) * w, dz = Math.sin(a) * w, e = pd < 7 ? Math.min(W.roadDist(X - dx, Z - dz, 5), W.roadDist(X + dx, Z + dz, 5), W.roadDist(X, Z, 5)) : 9, q = R(); if (e < (ridge ? .25 : .5)) continue;
      if (!ridge && !W.isFree(X, Z, .9)) continue; if (ridge && (W.siteAt(X, Z, 1.5) || (pd > 4 && W.buildingAt(X, Z, 1) >= 0))) continue; const y0 = W.heightAt(X - dx, Z - dz) - .05, y1 = W.heightAt(X + dx, Z + dz) - .05;
      if (ridge) { const h = (.62 + .5 * patch + q * .4) * Math.min(1, .55 + e * .22) * (near ? 1 : .95), heads = patch * .8 + R() * .7 > .72; card(M, X - dx, y0, Z - dz, X + dx, y1, Z + dz, h * (heads ? 1.18 : 1), heads ? 5 : 8, shade(ALANG[(patch * 3.2 + R() * 1.8) | 0], .88 + q * .2), near ? (k % 3 ? 95 : 420) : 420, R(), undefined, undefined, true); }
      else card(M, X - dx, y0, Z - dz, X + dx, y1, Z + dz, (L === LAND.cemetery ? .18 : .26) + q * .2, 7, LAWN[R() * 4 | 0], k % 2 ? 60 : 95, R(), undefined, undefined, true);
    } }
  if (near && M) M.setAux();
}
/** Mown pitches: a thin sheet just above the ground with mowing stripes and bare goal mouths. */
export function turf(t, W, out) {
  const c = 4, X0 = t.x0 / c, Z0 = t.z0 / c, n = t.size / c, is = (i, j) => W.landAt(i * c, j * c) === LAND.pitch; let M, id;
  const V = (i, j) => { const k = j * 1000 + i; let v = id.get(k); if (v === undefined) { const x = (X0 + i) * c, z = (Z0 + j) * c; let s = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) s += is(X0 + i + a, Z0 + j + b) ? 1 : 0; const r = W.nearestRoad(x, z, 8), edge = r ? r.edge - (r.e.flags & 8 ? 2.4 : 1.2) : 9; /* the sheet fades out before the pavement: the shader cuts it at .34 */ M.setAux(Math.max(0, Math.min(s / 9, .34 + edge * .2)) * 255); id.set(k, v = M.v(x, W.heightAt(x, z) + (t.lod === 0 ? .025 : t.lod === 1 ? .12 : .4), z, ...W.normalAt(x, z, 3), x, z, 0x66863c)); } return v; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) if (is(X0 + i + a, Z0 + j + b)) s++; if (!s) continue; if (!M) { M = out.mesh('turf').at(); id = new Map(); } const a = V(i, j), b = V(i + 1, j), d = V(i, j + 1), e = V(i + 1, j + 1); M.face(a, d, e); M.face(a, e, b); }
  if (M) M.setAux();
}
