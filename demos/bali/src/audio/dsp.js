// Small tools for writing sound into plain arrays. No WebAudio and no DOM here, so it runs in a worker.
import { rng } from '../world.js';
export { rng };
export const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, mod = (a, n) => ((a % n) + n) % n, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** An empty sound: { sr, ch: [Float32Array, ...] } */
export const blank = (sr, secs, ch = 1) => ({ sr, ch: Array.from({ length: ch }, () => new Float32Array(Math.ceil(sr * secs))) });
/** Add one ringing partial that starts at t0 and dies away with time constant tau (seconds). */
export function ring(d, sr, t0, f, amp, tau, att = .001) {
  if (f > sr * .45) return; const w = TAU * f / sr, r = Math.exp(-1 / (tau * sr)), c = r * Math.cos(w), s = r * Math.sin(w), i0 = Math.round(t0 * sr), na = Math.max(1, att * sr), n = Math.min(d.length, i0 + Math.ceil(tau * sr * 9)); let x = amp, y = 0;
  for (let i = i0, k = 0; i < n; i++, k++) { d[i] += k < na ? y * (.5 - .5 * Math.cos(Math.PI * k / na)) : y; const u = c * x - s * y; y = s * x + c * y; x = u; }
}
export const arch = (p = .6) => u => Math.sin(Math.PI * u) ** p, pluck = (at, k) => u => Math.min(1, u / at) * Math.exp(-k * u) * Math.min(1, (1 - u) * 8);
/** Add a tone whose pitch f(u) and loudness a(u) follow its own progress u = 0..1. h = strengths of the harmonics. o: { noise, am: [rate, depth], r } */
export function tone(d, sr, t0, dur, f, a, h = [1], o = {}) {
  const n = Math.floor(dur * sr), i0 = Math.round(t0 * sr), F = typeof f === 'function' ? f : () => f, r = o.r, am = o.am; let ph = 0, hz = 0, lp = 0;
  for (let k = 0; k < n && i0 + k < d.length; k++) {
    const u = k / n; if ((k & 7) === 0) hz = F(u); ph += TAU * hz / sr; let v = 0; for (let j = 0; j < h.length; j++) if (h[j] && hz * (j + 1) < sr * .45) v += h[j] * Math.sin(ph * (j + 1));
    if (o.noise) { lp += ((r() - .5) - lp) * .5; v += lp * 2 * o.noise; } if (am) v *= 1 - am[1] * (.5 - .5 * Math.cos(TAU * am[0] * k / sr)); d[i0 + k] += v * a(u);
  }
}
/** Short burst of noise with an exponential tail. */
export function burst(d, sr, t0, amp, tau, r, att = .0005) { const i0 = Math.round(t0 * sr), n = Math.min(d.length, i0 + Math.ceil(tau * sr * 8)), k0 = 1 / (tau * sr), na = Math.max(1, att * sr); for (let i = i0, k = 0; i < n; i++, k++) d[i] += (r() * 2 - 1) * amp * Math.exp(-k * k0) * Math.min(1, k / na); }
/** Filter in place. type: lp, hp, bp, or pk (g in dB). */
export function filt(d, sr, type, f, q = .707, g = 0) {
  const w = TAU * Math.min(f, sr * .49) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (g / 40); let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -1 - c; b0 = b2 = -b1 / 2; } else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; } else { b0 = 1 + al * A; b1 = a1; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; } return d;
}
export const noise = (d, r, amp = 1) => { for (let i = 0; i < d.length; i++) d[i] += (r() * 2 - 1) * amp; return d; };
/** Pink noise: equal energy per octave, like wind and water. */
export const pink = (d, r, amp = 1) => { let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = r() * 2 - 1; a = .99765 * a + w * .099046; b = .963 * b + w * .2965164; c = .57 * c + w * 1.0526913; d[i] += (a + b + c + w * .1848) * amp * .2; } return d; };
/** Mix a mono sound into a stereo one at a time and place (-1 left .. 1 right). */
export function place(out, mono, t0, pan, g = 1) { const i0 = Math.round(t0 * out.sr), a = (pan + 1) * Math.PI / 4, gl = g * Math.cos(a), gr = g * Math.sin(a), [L, R] = out.ch; for (let i = 0; i < mono.length; i++) { const j = i0 + i; if (j < 0 || j >= L.length) continue; L[j] += mono[i] * gl; R[j] += mono[i] * gr; } }
/** Make a loop without a seam: the last `x` seconds are blended into the start (equal power) and cut off. */
export function loop(b, x = 1) { const k = Math.floor(x * b.sr); b.ch = b.ch.map(d => { const n = d.length - k, o = d.slice(0, n); for (let i = 0; i < k; i++) { const t = i / k * Math.PI / 2; o[i] = d[i] * Math.sin(t) + d[n + i] * Math.cos(t); } return o; }); b.loop = true; return b; }
/** Fade the last `x` seconds to zero. */
export function tail(b, x = .05) { for (const d of b.ch) { const k = Math.min(d.length, Math.floor(x * b.sr)); for (let i = 0; i < k; i++) d[d.length - 1 - i] *= .5 - .5 * Math.cos(Math.PI * i / k); } return b; }
/** Bring to a known level: by peak (one-shot sounds) or by average power (beds). Removes any constant offset from beds first. */
export function level(b, v = .8, how = 'peak') { let m = 0, n = 0; for (const d of b.ch) { if (how === 'rms') { let s = 0; for (const x of d) s += x; s /= d.length; for (let i = 0; i < d.length; i++) d[i] -= s; } for (const x of d) { if (how === 'rms') m += x * x; else m = Math.max(m, Math.abs(x)); } n += d.length; } if (how === 'rms') m = Math.sqrt(m / n); const g = v / (m || 1); for (const d of b.ch) for (let i = 0; i < d.length; i++) d[i] *= g; return b; }
/** Let a WebAudio parameter move in small steps (every 128 samples) instead of every sample: several times cheaper for filters and panners. */
export const calm = (...ps) => { for (const p of ps) try { p.automationRate = 'k-rate'; } catch { } };
