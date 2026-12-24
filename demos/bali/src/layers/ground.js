// The ground: terrain mesh plus two small "what is here" textures that the ground shader turns into asphalt, paving, soil and grass.
import { LAND, FLAG, noise2 } from '../world.js';
const N = 256;
export function build(t, W, out) {
  const seg = 32, st = t.size / seg, m = out.mesh('ground'), id = [];
  for (let j = -1; j <= seg + 1; j++) for (let i = -1; i <= seg + 1; i++) {   // the outer ring is a skirt that hides seams between detail levels
    const a = Math.min(seg, Math.max(0, i)), b = Math.min(seg, Math.max(0, j)), x = t.x0 + a * st, z = t.z0 + b * st, sk = a !== i || b !== j, n = W.normalAt(x, z, Math.max(2, st / 2));
    id.push(m.v(x, W.heightAt(x, z) - (sk ? 1 + st * .6 : 0), z, ...n, x, z));
  }
  const w = seg + 3; for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = id[j * w + i], b = id[j * w + i + 1], c = id[(j + 1) * w + i], d = id[(j + 1) * w + i + 1]; m.face(a, c, d); m.face(a, d, b); }
  // --- textures. One texel of border on each side so neighbouring tiles blend without a seam.
  const px = t.size / (N - 2), A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), R = 6; // distances stored over -R..R metres
  const road = new Float32Array(N * N).fill(R), pave = new Float32Array(N * N).fill(R), dirt = new Float32Array(N * N).fill(R), mid = new Float32Array(N * N).fill(R);
  for (const e of W.edgesIn(t.x0 - R, t.z0 - R, t.x1 + R, t.z1 + R)) {
    if (e.flags & FLAG.bridge) continue; const T = e.cls >= 9 || e.surf >= 2 ? (e.surf === 1 || e.surf === 0 ? pave : dirt) : e.surf === 1 || e.cls === 5 ? pave : road, h = e.w / 2, P = e.P;
    for (let k = 0; k + 1 < e.n; k++) { const i = k * 3, ax = P[i], az = P[i + 2], dx = P[i + 3] - ax, dz = P[i + 5] - az, l2 = dx * dx + dz * dz || 1e-9, r = h + R;
      const u0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - r - t.x0) / px)), u1 = Math.min(N - 1, Math.ceil((Math.max(ax, ax + dx) + r - t.x0) / px) + 1), v0 = Math.max(0, Math.floor((Math.min(az, az + dz) - r - t.z0) / px)), v1 = Math.min(N - 1, Math.ceil((Math.max(az, az + dz) + r - t.z0) / px) + 1);
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const x = t.x0 + (u - .5) * px, z = t.z0 + (v - .5) * px; let s = ((x - ax) * dx + (z - az) * dz) / l2; s = s < 0 ? 0 : s > 1 ? 1 : s; const d = Math.hypot(x - ax - dx * s, z - az - dz * s), q = v * N + u; if (d - h < T[q]) T[q] = d - h; if (e.flags & FLAG.marked && d < mid[q]) mid[q] = d; } }
  }
  const enc = d => Math.max(0, Math.min(255, Math.round((d / R * .5 + .5) * 255)));
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
    const q = v * N + u, i = q * 4, x = t.x0 + (u - .5) * px, z = t.z0 + (v - .5) * px, wob = (noise2(x * .23, z * .23) - .5) * 5, L = W.landAt(x + wob, z - wob);
    A[i] = enc(road[q]); A[i + 1] = enc(pave[q]); A[i + 2] = enc(dirt[q]); A[i + 3] = enc(mid[q]);
    B[i] = L === LAND.paddy ? 255 : 0; B[i + 1] = L === LAND.jungle || L === LAND.sanctuary || L === LAND.water ? 255 : 0; B[i + 2] = L === LAND.grass || L === LAND.ridge || L === LAND.pitch || L === LAND.garden || L === LAND.cemetery ? 255 : 0; B[i + 3] = L === LAND.plaza ? 255 : 0;
  }
  out.tex.groundA = { data: A, w: N, h: N }; out.tex.groundB = { data: B, w: N, h: N };
}
