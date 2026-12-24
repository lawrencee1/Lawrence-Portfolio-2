// All sound in the game. Nothing is loaded: a small physical-ish synth writes every impact, bell, crowd
// and storm into buffers once (in a worker, so the page never stutters), and the music is played live
// from those instruments by a look-ahead scheduler. All compositions are original.
const SR = 44100, TAU = Math.PI * 2;
const BELL = 698.46;                      // the ship's bell is an F, so it can ring over any of the music
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// ================================================================== 1. The workshop: writing samples
let seed = 7;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + rnd() * (b - a);
const make = (s, sr = SR) => new Float32Array(Math.ceil(s * sr));

/** Struck solid: decaying partials [hz, level, time constant]. One rotation per sample instead of sin(). */
function ring(out, at, partials, gain = 1, sr = SR) {
  const start = Math.floor(at * sr);
  for (const [f, level, tau] of partials) {
    if (f > sr * 0.45 || level <= 0) continue;
    const w = TAU * f / sr, d = Math.exp(-1 / (tau * sr)), c = Math.cos(w) * d, s = Math.sin(w) * d, ph = rr(-0.5, 0.5);
    let x = Math.cos(ph) * level * gain, y = Math.sin(ph) * level * gain;
    const end = Math.min(out.length, start + Math.ceil(tau * 7 * sr)), ramp = Math.min(40, Math.ceil(sr / f / 6));
    for (let i = start, k = 0; i < end; i++, k++) { const nx = x * c - y * s; y = x * s + y * c; x = nx; out[i] += k < ramp ? y * k / ramp : y; }
  }
}
/** Partials of a bolted steel plate: modes go as m2 + a n2, so nothing lines up with anything. */
function plate(base, count, tau, { bright = 0.6, damp = 0.5, spread = rr(0.55, 0.95), twins = 0.35 } = {}) {
  const f = [];
  for (let m = 0; m < 6; m++) for (let n = m ? 0 : 1; n < 6; n++) f.push(m * m + spread * n * n + 0.35 * m * n);
  f.sort((a, b) => a - b); const low = f[0], list = [];
  for (let i = 0; i < count && i < f.length; i++) {
    const r = f[i] / low * rr(0.98, 1.02), hz = base * r, level = rr(0.45, 1) / Math.pow(r, 1 - bright), t = tau * rr(0.7, 1.2) / Math.pow(r, damp);
    list.push([hz, level, t]);
    if (rnd() < twins) list.push([hz * rr(1.004, 1.016), level * 0.7, t * 0.9]);   // near-twins beat against each other
  }
  return list;
}
/** Filtered noise with a sweeping centre. env(u) runs over 0..1. mode: 'lp' | 'bp' | 'hp'. */
function hiss(out, at, dur, gain, mode, f0, f1 = f0, q = 0.7, env = (u) => Math.exp(-5 * u), sr = SR) {
  let s1 = 0, s2 = 0, g = 0, a1 = 0, e = 0; const k = 1 / q, start = Math.floor(at * sr), n = Math.min(out.length - start, Math.floor(dur * sr));
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) { const u = i / n; g = Math.tan(Math.PI * Math.min(0.45, f0 * Math.pow(f1 / f0, u) / sr)); a1 = 1 / (1 + g * (g + k)); e = env(u); }
    const x = rnd() * 2 - 1, v3 = x - s2, v1 = a1 * (s1 + g * v3), v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
    out[start + i] += gain * e * (mode === 'lp' ? v2 : mode === 'bp' ? v1 * k : x - k * v1 - v2);
  }
}
/** Falling sine: the weight behind a hit. */
function thump(out, at, f0, f1, sweep, tau, gain, sr = SR) {
  let ph = 0; const start = Math.floor(at * sr), n = Math.min(out.length - start, Math.floor(tau * 7 * sr));
  for (let i = 0; i < n; i++) { const t = i / sr; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / sweep)) / sr; out[start + i] += gain * Math.sin(ph) * Math.exp(-t / tau) * Math.min(1, i / 30); }
}
/** Saturate, remove rumble below hearing, set the peak, fade the tail. */
function finish(out, peak = 0.9, drive = 1, sr = SR, fade = 0.03, floor = 24) {
  let max = 1e-9; for (const x of out) max = Math.max(max, Math.abs(x));
  let lx = 0, ly = 0; const r = Math.exp(-TAU * floor / sr), k = drive / max; let top = 1e-9;
  for (let i = 0; i < out.length; i++) { const x = drive > 1 ? Math.tanh(out[i] * k) : out[i] / max; ly = r * (ly + x - lx); lx = x; out[i] = ly; top = Math.max(top, Math.abs(ly)); }
  const f = Math.min(out.length, Math.ceil(fade * sr)), g = peak / top;
  for (let i = 0; i < out.length; i++) out[i] *= g * Math.min(1, (out.length - 1 - i) / f);
  return out;
}
/** Make a buffer loop: its extra tail is folded over the start with equal power. */
function loopable(src, extra, sr) {
  const x = Math.floor(extra * sr), n = src.length - x, out = src.slice(0, n);
  for (let i = 0; i < x; i++) { const u = i / x * Math.PI / 2; out[i] = src[i] * Math.sin(u) + src[n + i] * Math.cos(u); }
  return out;
}
const VOWELS = [[730, 1090, 2440], [570, 840, 2410], [500, 1000, 2300], [640, 1200, 2400], [440, 1020, 2240]];
/** One voice in the stands: a buzzing throat through three formants. Pitch and vowel glide. */
function voice(L, R, at, dur, f0, f1, vowel, gain, pan, sr, { rough = 0.3, attack = 0.12, syllables = 0 } = {}) {
  const start = Math.floor(at * sr), n = Math.min(L.length - start, Math.floor(dur * sr)), F = VOWELS[vowel % VOWELS.length], F2 = VOWELS[(vowel + 1) % VOWELS.length];
  const st = [0, 0, 0, 0, 0, 0], g = [0, 0, 0], a1 = [0, 0, 0], lv = [1, 0.6, 0.28], k = [0.11, 0.1, 0.09], gl = gain * Math.cos(pan * Math.PI / 2), gr = gain * Math.sin(pan * Math.PI / 2);
  const size = rr(0.88, 1.18), vib = rr(4, 6.5), ph0 = rr(0, 6), srate = syllables * rr(0.8, 1.25); let ph = rnd(), jit = 0, e = 0, inc = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) {
      const u = i / n, t = i / sr; jit = jit * 0.9 + rr(-1, 1) * 0.012;
      inc = (f0 + (f1 - f0) * u) * (1 + 0.018 * Math.sin(TAU * vib * t + ph0) + jit) / sr;
      e = Math.min(1, t / attack) * Math.pow(Math.min(1, (1 - u) * 2.2), 1.4); if (syllables) e *= Math.pow(Math.max(0, 0.5 + 0.5 * Math.sin(TAU * srate * t + ph0)), 1.3);
      for (let j = 0; j < 3; j++) { g[j] = Math.tan(Math.PI * (F[j] + (F2[j] - F[j]) * u) * size / sr); a1[j] = 1 / (1 + g[j] * (g[j] + k[j])); }
    }
    ph += inc; if (ph >= 1) ph -= 1; if (start + i < 0) continue;              // loops start mid shout
    const x = (ph * 2 - 1) * (1 - rough) + (rnd() * 2 - 1) * rough; let y = 0;
    for (let j = 0; j < 3; j++) { const a = j * 2, v3 = x - st[a + 1], v1 = a1[j] * (st[a] + g[j] * v3), v2 = st[a + 1] + g[j] * v1; st[a] = 2 * v1 - st[a]; st[a + 1] = 2 * v2 - st[a + 1]; y += v1 * k[j] * lv[j]; }
    y *= e; L[start + i] += y * gl; R[start + i] += y * gr;
  }
}

// ------------------------------------------------------------------ recipes: name -> [how many, writer(i)]
const mono = (seconds, write, peak, drive, sr) => { const o = make(seconds, sr); write(o); return { sr: sr || SR, ch: [finish(o, peak, drive, sr || SR)] }; };
const stereo = (seconds, sr, write, peak, extra = 0, drive = 1) => {
  let L = make(seconds + extra, sr), R = make(seconds + extra, sr); write(L, R);
  if (extra) { L = loopable(L, extra, sr); R = loopable(R, extra, sr); }
  let m = 1e-9; for (let i = 0; i < L.length; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]));
  for (const c of [L, R]) for (let i = 0; i < c.length; i++) { c[i] = drive > 1 ? Math.tanh(c[i] / m * drive) / Math.tanh(drive) * peak : c[i] / m * peak; if (!extra) c[i] *= Math.min(1, (c.length - 1 - i) / (sr * 0.08)); }
  return { sr, ch: [L, R] };
};
/** Loose plates and bolts still chattering after the hit. */
const rattle = (o, from, to, count, hz, gain) => { for (let i = 0; i < count; i++) { const u = rnd(); ring(o, from + (to - from) * u * u, plate(hz * rr(0.7, 1.5), 5, 0.03, { bright: 0.9 }), gain * (1 - u) * rr(0.3, 1)); } };

const RECIPES = {
  click: [3, () => mono(0.09, (o) => { ring(o, 0, [[1900 * rr(0.95, 1.05), 0.5, 0.006], [3300, 0.4, 0.004], [620, 0.5, 0.012]]); ring(o, 0.021, [[2500, 0.35, 0.005], [880, 0.3, 0.01]]); hiss(o, 0, 0.012, 0.5, 'hp', 3000); }, 0.6)],
  confirm: [1, () => mono(1.1, (o) => { [[0, 392], [0.085, 587.3]].forEach(([t, f]) => ring(o, t, [[f, 1, 0.26], [f * 2.01, 0.4, 0.16], [f * 2.76, 0.32, 0.12], [f * 5.4, 0.12, 0.05]])); thump(o, 0, 150, 90, 0.02, 0.05, 0.5); }, 0.7)],
  jab: [7, (i) => mono(0.55, (o) => {
    const base = 236 + 31 * i + rr(-10, 10);
    hiss(o, 0, 0.022, 5, 'bp', 4200 * rr(0.8, 1.3), 1800, 0.5); hiss(o, 0, 0.06, 3, 'bp', 1100, 520, 0.7);
    ring(o, 0, plate(base, 18, 0.1, { bright: 0.78, damp: 0.42 }), 0.5); ring(o, 0, plate(base * 0.55, 6, 0.045, { bright: 0.4 }), 0.7);
    thump(o, 0, 260, 84, 0.016, 0.034, 1.5); rattle(o, 0.014, 0.15, 6, 1500, 0.16);
  }, 0.9, 1.9)],
  heavy: [5, (i) => mono(2.1, (o) => {
    const base = 88 + 11 * i + rr(-3, 3);
    hiss(o, 0, 0.035, 7, 'bp', 3200 * rr(0.8, 1.2), 1100, 0.45); hiss(o, 0, 0.2, 4, 'bp', 700, 190, 0.6);
    ring(o, 0, plate(base * 2.3, 20, 0.2, { bright: 0.78, damp: 0.4 }), 0.52);
    ring(o, 0.002, plate(base, 14, 0.6, { bright: 0.55, damp: 0.28, twins: 0.9 }), 0.4);         // the hull answers
    thump(o, 0, 210, 47, 0.03, 0.1, 2.2); thump(o, 0.01, 74, 44, 0.08, 0.2, 0.6); rattle(o, 0.04, 0.5, 16, 1100, 0.24);
  }, 0.95, 2.4)],
  block: [6, (i) => mono(0.36, (o) => {
    hiss(o, 0, 0.07, 4, 'bp', 520, 240, 0.8); hiss(o, 0, 0.03, 2, 'bp', 1500, 900, 0.9);
    ring(o, 0, plate(168 + 17 * i, 9, 0.032, { bright: 0.5 }), 0.8); thump(o, 0, 220, 96, 0.022, 0.04, 1.5); ring(o, 0.004, [[430 * rr(0.85, 1.2), 0.7, 0.026]]);
  }, 0.9, 1.6)],
  whoosh: [5, () => mono(0.42, (o) => {
    const bell = (c, w) => (u) => Math.exp(-((u - c) ** 2) / w), c = rr(0.42, 0.56);
    hiss(o, 0, 0.42, 1, 'bp', 340, 1300 * rr(0.8, 1.3), 1.1, bell(c, 0.022)); hiss(o, 0, 0.42, 0.5, 'bp', 1800, 3600, 0.8, bell(c + 0.05, 0.014)); hiss(o, 0, 0.42, 0.8, 'lp', 260, 200, 0.8, bell(c, 0.03));
  }, 0.8)],
  servo: [6, () => mono(0.26, (o) => {                                          // a small geared motor taking up slack
    const f0 = rr(150, 240), f1 = f0 * rr(1.7, 2.7), len = rr(0.13, 0.22), n = Math.floor(len * SR); let p = 0, p2 = 0, lp = 0;
    for (let i = 0; i < n; i++) { const u = i / n, f = f0 + (f1 - f0) * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 0.7; p += f / SR; p2 += f * 7.03 / SR; const x = ((p % 1) * 2 - 1) * 0.6 + Math.sin(TAU * p2) * 0.3 * (0.6 + 0.4 * Math.sin(TAU * p)); lp += (x - lp) * 0.32; o[i] += lp * Math.min(1, u * 14) * Math.min(1, (1 - u) * 7); }
    ring(o, len, [[1700, 0.12, 0.006], [740, 0.16, 0.012]]);
  }, 0.6)],
  motor: [1, () => { const sr = 22050, o = make(1.0, sr); for (let i = 0; i < o.length; i++) { const t = i / sr; o[i] = 0.5 * Math.sin(TAU * 90 * t) + 0.3 * Math.sin(TAU * 180 * t + 0.8 * Math.sin(TAU * 15 * t)) + 0.32 * Math.sin(TAU * 630 * t + 1.1 * Math.sin(TAU * 90 * t)) * (0.7 + 0.3 * Math.sin(TAU * 30 * t)) + 0.12 * Math.sin(TAU * 1260 * t + Math.sin(TAU * 45 * t)); } return { sr, ch: [o] }; }],
  step: [6, (i) => mono(0.6, (o) => {
    ring(o, 0, plate(118 + 9 * i, 12, 0.09, { bright: 0.5, damp: 0.45 }), 0.5); thump(o, 0, 165, 62, 0.022, 0.05, 1.3); hiss(o, 0, 0.04, 2, 'bp', 900, 420, 0.7);
    hiss(o, 0.012, 0.3, 0.5, 'bp', 3800, 5200, 0.8, (u) => Math.min(1, u * 8) * Math.exp(-6 * u)); rattle(o, 0.05, 0.12, 2, 900, 0.16);
  }, 0.9, 1.4)],
  bell: [1, () => mono(4.6, (o) => {                                            // a ship's bell: cast bronze, a hum under a bright strike
    const f = BELL; ring(o, 0, [[f * 0.502, 0.4, 1.5], [f, 1, 1.25], [f * 1.0035, 0.55, 1.1], [f * 1.193, 0.62, 0.95], [f * 1.51, 0.3, 0.6], [f * 2.003, 0.75, 0.8], [f * 2.012, 0.4, 0.7], [f * 2.63, 0.36, 0.42], [f * 3.02, 0.34, 0.36], [f * 4.17, 0.3, 0.22], [f * 5.43, 0.24, 0.14], [f * 6.8, 0.16, 0.09], [f * 8.3, 0.1, 0.05]]);
    hiss(o, 0, 0.012, 1.1, 'bp', 4200, 3000, 0.7); thump(o, 0, 300, 180, 0.01, 0.03, 0.5);
  }, 0.85, 1.15)],
  count: [2, (i) => mono(0.5, (o) => {                                          // the shutter of a signal lamp
    ring(o, 0, plate(520, 9, 0.045, { bright: 0.75 }), 0.8); hiss(o, 0, 0.02, 3, 'bp', 2400); ring(o, 0.055, plate(400 + 40 * i, 8, 0.04, { bright: 0.6 }), 0.7); hiss(o, 0.055, 0.02, 2, 'bp', 1700);
    thump(o, 0, 240, 131, 0.02, 0.05, 1); ring(o, 0, [[196, 0.55, 0.12], [294, 0.3, 0.1]]);
  }, 0.85, 1.3)],
  fall: [2, () => mono(3.4, (o) => {
    [[0, 0.7], [0.17, 1], [0.27, 0.55], [0.46, 0.34]].forEach(([t, g]) => {
      ring(o, t, plate(rr(70, 96), 16, 0.45, { bright: 0.58, damp: 0.33, twins: 0.8 }), 0.42 * g); ring(o, t + 0.002, plate(rr(230, 330), 18, 0.18, { bright: 0.8 }), 0.5 * g);
      thump(o, t, 190, 38, 0.04, 0.16, 2.2 * g); hiss(o, t, 0.4, 4 * g, 'bp', 1300, 190, 0.5); hiss(o, t, 0.04, 6 * g, 'bp', 3200, 1200, 0.5);
    });
    ring(o, 0.18, [[43, 0.5, 0.6], [57.5, 0.35, 0.55], [86.4, 0.35, 0.6], [87.5, 0.3, 0.6], [131, 0.3, 0.5]]);          // the barge itself
    rattle(o, 0.3, 1.7, 40, 1300, 0.3); hiss(o, 0.2, 1.5, 0.9, 'bp', 2600, 1300, 0.6, (u) => Math.min(1, u * 9) * Math.exp(-4 * u));
  }, 0.97, 2.2)],
  steam: [3, () => mono(1.25, (o) => { const e = (u) => Math.min(1, u * 40) * Math.exp(-4.2 * u); hiss(o, 0, 1.25, 1, 'hp', 2300, 3600, 0.7, e); hiss(o, 0, 1.25, 0.9, 'bp', rr(4200, 5600), rr(2600, 3400), 3, e); hiss(o, 0, 0.16, 0.8, 'lp', 700, 200); }, 0.7)],
  thunder: [2, (i) => stereo(6, 32000, (L, R) => {
    for (const o of [L, R]) {
      if (!i) { for (let j = 0; j < 9; j++) hiss(o, 0.05 + rr(0, 0.28), rr(0.05, 0.14), rr(5, 11), 'bp', rr(900, 3200), 400, 0.5, undefined, 32000); }
      for (let j = 0; j < 17; j++) { const t = rr(0, 3.4) * rr(0.3, 1), d = rr(0.7, 2.2); hiss(o, t, d, rr(8, 22) * Math.exp(-t * 0.4), 'lp', rr(220, 800) * (i ? 0.6 : 1), rr(60, 120), 0.7, (u) => Math.min(1, u * 5) * (0.55 + 0.45 * Math.sin(u * 40 + j)) * Math.exp(-3.4 * u), 32000); }
      thump(o, 0.1, 58, 31, 0.2, 0.5, 0.9, 32000);
    }
  }, 0.95, 0, 1.5)],
  horn: [1, () => mono(3.4, (o) => {                                            // two reeds, never quite in tune, off the far quay
    for (const [f, g] of [[92.5, 1], [138.2, 0.7], [92.9, 0.6]]) { let p = rnd(); for (let i = 0; i < o.length; i++) { const t = i / SR, rise = Math.min(1, t / 0.18), e = rise * rise * Math.min(1, Math.max(0, (2.5 - t) / 0.35)); if (e <= 0) continue; p += f * (0.965 + 0.035 * rise) * (1 + 0.002 * Math.sin(TAU * 5.3 * t)) / SR; const q = p % 1; o[i] += g * e * (q < 0.36 ? Math.sin(q / 0.36 * Math.PI) * 1.6 - 0.5 : -0.5); } }
    let a = 0, b = 0; for (let i = 0; i < o.length; i++) { a += (o[i] - a) * 0.16; b += (a - b) * 0.2; o[i] = b; }
  }, 0.85, 1.8)],
  calibrated: [1, () => mono(1.9, (o) => {                                      // the suit locks on: clunk, whirr, three rising plates
    ring(o, 0, plate(160, 10, 0.07), 0.4); thump(o, 0, 140, 60, 0.03, 0.08, 1);
    [[0.12, 293.7], [0.23, 440], [0.34, 659.3]].forEach(([t, f], j) => ring(o, t, [[f, 0.8, 0.3 + 0.1 * j], [f * 1.004, 0.4, 0.3], [f * 2.76, 0.24, 0.14], [f * 5.4, 0.12, 0.06]]));
  }, 0.75)],
  cheer: [3, (i) => stereo(3.2, 22050, (L, R) => {
    for (let j = 0; j < 46; j++) { const high = rnd() < 0.35, f = high ? rr(290, 520) : rr(130, 260), t = rr(0, 0.55) * rnd() + (rnd() < 0.2 ? rr(0, 1) : 0); voice(L, R, t, rr(1.1, 2.5), f * rr(0.8, 1), f * rr(0.95, 1.35), (j + i) % 4, rr(0.3, 1), rnd(), 22050, { rough: rr(0.15, 0.6), attack: rr(0.05, 0.22) }); }
    for (const o of [L, R]) { hiss(o, 0, 3.2, 0.22, 'bp', 900, 1300, 0.7, (u) => Math.min(1, u * 7) * (1 - u) ** 1.6, 22050); for (let j = 0; j < 26; j++) ring(o, rr(0.1, 2.3), plate(rr(170, 420), 5, 0.05, { bright: 0.4 }), rr(0.02, 0.07), 22050); }   // fists on container walls
  }, 0.9)],
  // Loops ---------------------------------------------------------------------------------------
  murmur: [1, () => stereo(7, 22050, (L, R) => { for (let j = 0; j < 58; j++) { const f = rnd() < 0.3 ? rr(200, 300) : rr(95, 170); voice(L, R, rr(-2, 7.4), rr(1.2, 3.4), f, f * rr(0.85, 1.12), j % 5, rr(0.2, 1), rnd(), 22050, { rough: 0.35, syllables: rr(2.6, 4.6) }); } for (const o of [L, R]) hiss(o, 0, 8, 0.1, 'bp', 420, 420, 0.6, () => 1, 22050); }, 0.7, 1)],
  roar: [1, () => stereo(6, 22050, (L, R) => { for (let j = 0; j < 72; j++) { const f = rnd() < 0.35 ? rr(290, 480) : rr(140, 270); voice(L, R, rr(-1.6, 6.6), rr(1, 2.6), f, f * rr(0.8, 1.25), j % 4, rr(0.25, 1), rnd(), 22050, { rough: rr(0.2, 0.6), attack: rr(0.1, 0.4) }); } for (const o of [L, R]) hiss(o, 0, 7, 0.24, 'bp', 1000, 1000, 0.6, () => 1, 22050); }, 0.8, 1)],
  storm: [1, () => stereo(9, 32000, (L, R) => {                                 // rain on steel, wind, swell against the hull
    const p = [rr(0, 6), rr(0, 6)]; [L, R].forEach((o, c) => {
      hiss(o, 0, 10.5, 0.2, 'hp', 3400, 3400, 0.6, () => 1, 32000); hiss(o, 0, 10.5, 0.24, 'bp', 1300, 1300, 0.5, () => 1, 32000);
      hiss(o, 0, 10.5, 1.5, 'lp', 210, 210, 0.7, (u) => 0.45 + 0.4 * Math.sin(u * TAU * 2 + p[c]) + 0.15 * Math.sin(u * TAU * 5), 32000); hiss(o, 0, 10.5, 0.2, 'bp', 520, 640, 5, (u) => 0.5 + 0.5 * Math.sin(u * TAU * 3 + p[c]), 32000);
      for (let j = 0; j < 420; j++) ring(o, rr(0, 10.4), [[rr(1100, 5200), rr(0.02, 0.13), rr(0.002, 0.008)]], 1, 32000);
    });
  }, 0.6, 1.5)],
  // Instruments ---------------------------------------------------------------------------------
  anvil: [4, (i) => mono(0.9, (o) => { const f = 1040; ring(o, 0, [[f, 0.7, 0.16], [f * 1.006, 0.4, 0.14], [f * 1.53, 0.5, 0.12], [f * 2.31, 0.7, 0.1], [f * 2.33, 0.3, 0.1], [f * 3.62, 0.5, 0.06], [f * 5.1, 0.3, 0.035], [f * 0.42, 0.3, 0.05]].map(([a, b, c]) => [a * rr(0.996, 1.004), b * rr(0.6, 1.2), c])); hiss(o, 0, 0.008, 0.9, 'bp', 5000); thump(o, 0, 240, 150, 0.01, 0.02, 0.4 + 0.05 * i); }, 0.8)],
  chain: [4, () => mono(0.3, (o) => { for (let j = 0; j < 9; j++) { const u = rnd(); ring(o, u * u * 0.09, [[rr(2400, 6800), rr(0.2, 0.6), rr(0.006, 0.02)], [rr(1300, 2600), 0.25, 0.01]]); } hiss(o, 0, 0.1, 0.35, 'hp', 5200); }, 0.6)],
  stomp: [3, () => mono(0.7, (o) => { thump(o, 0, 190, 46, 0.03, 0.12, 1.7); hiss(o, 0, 0.045, 3.2, 'bp', 900, 260, 0.6); ring(o, 0, plate(142, 9, 0.07, { bright: 0.45 }), 0.5); }, 0.95, 1.7)],
  clang: [4, (i) => mono(0.7, (o) => { ring(o, 0, plate(186 + 9 * i, 18, 0.09, { bright: 0.74, damp: 0.3 }), 0.3); hiss(o, 0, 0.17, 1.4, 'bp', 1900, 1100, 0.5); hiss(o, 0, 0.012, 1, 'hp', 4000); thump(o, 0, 220, 120, 0.02, 0.04, 0.9); }, 0.85, 2)],
  bass: [2, (i) => mono(0.9, (o) => {                                           // a plucked steel cable, A1 = 55 Hz. 0 round, 1 dirty
    let a = 0, b = 0, p = 0, p2 = 0; for (let k = 0; k < o.length; k++) { const t = k / SR; p += 55 / SR; p2 += 55.35 / SR; const cut = (i ? 0.09 : 0.05) + (i ? 0.42 : 0.24) * Math.exp(-t * 11), x = ((p % 1) + (p2 % 1) - 1) + 0.4 * Math.sin(TAU * p); a += (x - a) * cut; b += (a - b) * cut; o[k] = b * Math.exp(-t * (i ? 6.4 : 5.2)) * Math.min(1, k / 60); }
  }, 0.85, 1.6 + 2.4 * i)],
  deep: [1, () => mono(3.2, (o) => { thump(o, 0, 66, 34, 0.1, 0.6, 2); ring(o, 0, plate(52, 9, 0.8, { bright: 0.2, damp: 0.4, twins: 1 }), 0.3); hiss(o, 0, 0.4, 0.3, 'lp', 300, 90); }, 0.9, 1.3)],
  creak: [3, () => mono(1.7, (o) => { let ph = 0, d = rr(0.5, 0.9); for (let i = 0; i < o.length; i++) { const u = i / o.length; ph += (26 + 34 * Math.sin(u * 3.1) * d + rr(-8, 8)) / SR; if (ph > 1) { ph -= 1; ring(o, i / SR, [[rr(300, 340) * (1 + 0.3 * u), 0.5, 0.006], [rr(780, 860), 0.3, 0.005], [rr(1500, 1700), 0.12, 0.003]], Math.sin(u * Math.PI)); } } }, 0.5)],
  hull: [1, () => stereo(2.7, SR, (L, R) => {                                   // reverb: open water between walls of steel boxes
    [L, R].forEach((o, c) => {
      for (const [t, g] of [[0.019, 0.7], [0.031, 0.5], [0.047, 0.55], [0.068, 0.42], [0.094, 0.36], [0.131, 0.3], [0.187, 0.22]]) hiss(o, t * (c ? 1.07 : 1), 0.012, g * 2.2, 'bp', 1700, 1400, 0.5);
      hiss(o, 0.012, 2.68, 0.62, 'lp', 5200, 420, 0.6, (u) => Math.min(1, u * 60) * Math.exp(-7.2 * u)); hiss(o, 0.05, 2.6, 0.5, 'bp', 340, 210, 1.4, (u) => Math.min(1, u * 20) * Math.exp(-5.5 * u));
    });
  }, 1)],
};
// What is needed first comes first.
const ORDER = ['click', 'confirm', 'hull', 'jab', 'heavy', 'block', 'whoosh', 'step', 'servo', 'motor', 'bell', 'storm', 'deep', 'calibrated', 'count', 'anvil', 'chain', 'stomp', 'clang', 'bass', 'murmur', 'roar', 'cheer', 'fall', 'steam', 'thunder', 'horn', 'creak'];
function* cook() { for (const name of ORDER) { const [n, write] = RECIPES[name]; for (let i = 0; i < n; i++) { seed = hashName(name) + i * 977; yield { name, i, ...write(i) }; } } }
const hashName = (s) => { let h = 5381; for (const c of s) h = (h * 33 + c.charCodeAt(0)) | 0; return h; };

const WORKER_NAME = 'iron-echo-sound';
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope && self.name === WORKER_NAME) {
  for (const s of cook()) self.postMessage(s, s.ch.map((c) => c.buffer));
  self.postMessage(null); self.close();
}

// ================================================================== 2. The desk: how each sound is played
// gain, reverb send, pitch scatter, shortest gap between two of the same (s)
const PLAY = {
  jab: { gain: 2.4, send: 0.16, scatter: 0.07, gap: 0.03 }, heavy: { gain: 1.5, send: 0.34, scatter: 0.06, gap: 0.05 }, block: { gain: 1.9, send: 0.1, scatter: 0.08, gap: 0.04 },
  whoosh: { gain: 0.36, send: 0.05, scatter: 0.1, gap: 0.06 }, servo: { gain: 0.12, send: 0.03, scatter: 0.12, gap: 0.09 }, step: { gain: 0.6, send: 0.14, scatter: 0.08, gap: 0.08 },
  bell: { gain: 0.55, send: 0.4, scatter: 0, gap: 0.1 }, count: { gain: 0.95, send: 0.3, scatter: 0, gap: 0.1 }, fall: { gain: 1, send: 0.42, scatter: 0.03, gap: 0.3 },
  steam: { gain: 0.24, send: 0.12, scatter: 0.12, gap: 0.08 }, thunder: { gain: 2.6, send: 0.2, scatter: 0.12, gap: 0.5 }, horn: { gain: 0.24, send: 0.6, scatter: 0, gap: 1 },
  click: { gain: 0.6, send: 0, scatter: 0.04, gap: 0.02 }, confirm: { gain: 0.3, send: 0.12, scatter: 0, gap: 0.05 }, calibrated: { gain: 0.4, send: 0.22, scatter: 0, gap: 0.2 },
  cheer: { gain: 0.42, send: 0.22, scatter: 0.05, gap: 0.4 },
};

// ================================================================== 3. The music
// Semitones from D. The four notes of the "echo" motif (D, E flat, A, C) run through every piece:
// a call, then the same call again further away. Bars of the fight are 7/8, counted 2 + 2 + 3.
const MUSIC = 0.28;                    // sits about 10 dB under a punch
const D2 = 73.416, hz = (semi) => D2 * Math.pow(2, semi / 12);
const at = (pattern, step) => { const c = pattern[step]; return c === 'X' ? 1 : c === 'x' ? 0.68 : c === 'o' ? 0.36 : 0; };
const MOTIF = [[0, 0, 6], [1, 6, 4], [-5, 10, 4], [-2, 14, 14], [0, 28, 6], [1, 34, 4], [-4, 38, 4], [-5, 42, 14]];   // [note, sixteenth in a 4 bar phrase, length]
const LINE = [0, , , , 0, , 3, , 0, , , 1, 0, ], LOW = [0, , , , , , , , 0, , , , -2, ], GRIND = [0, , 0, 0, , , 1, , 0, , 0, , 6, 5];   // bass, one note per sixteenth
const CALL = [[2, 0, 24], [2, 4, 25], [2, 7, 19], [3, 0, 22], [6, 0, 24], [6, 4, 25], [6, 7, 20], [7, 0, 19], [10, 0, 24], [10, 4, 25], [10, 7, 19], [11, 0, 22], [14, 0, 27], [14, 4, 25], [14, 7, 24], [15, 0, 19]];   // bell: bar, step, note
const CHORDS = [[-12, 0, 7, 14], [-16, -4, 8, 12], [-19, -7, 5, 10], [-17, -5, 1, 7], [-12, 0, 7, 15], [-14, -2, 5, 13], [-16, -4, 3, 12], [-17, -5, 4, 7]];
const FIGHT_ROOTS = [0, 0, 0, 0, -4, -4, -2, -2, 0, 0, 0, 0, 3, 3, 1, 1, -7, -7, -7, -7, -4, -4, -2, 1, 0, 0, 0, 0, 0, 0, 1, 1];
const FINAL_ROOTS = [0, 0, 1, 1, 0, 0, -1, -1, 3, 3, 1, 1, 6, 6, 1, 1, 0, 0, 1, 1, -4, -4, -2, -2, -5, -5, -4, -4, 1, 1, 0, 0];

const TRACKS = {
  // Slow, brooding: four chords of low brass over the storm, a bell calling from the harbour mouth.
  title: { step: 0.3, steps: 14, bars: 16, level: 1.5, grid: 2, play(m, bar, s, t) {
    const sec = this.step * 14, chord = CHORDS[bar >> 1];
    if (s === 0 && bar % 2 === 0) { chord.forEach((n, i) => m.brass(t + i * 0.12, i ? n + 12 : n, sec * 2.05, i ? 0.075 : 0.12, i ? 0.3 : 0.45, i * 0.5 - 0.7, 2.4)); m.hit('deep', t, 0.24, { send: 0.4 }); }
    if (s === 7 && bar % 4 === 3) m.hit('deep', t, 0.2, { rate: 1.2, send: 0.5 });
    // Call, and its echo a fifth lower and a long way off.
    for (const [b, st, n] of CALL) if (b === bar && st === s) { m.bell(t, n, 0.26, 0.6, -0.25); m.bell(t + this.step * 5, n - 12, 0.12, 1, 0.55); }
    if (bar >= 8 && (s === 0 || s === 8)) m.hit('stomp', t, 0.16, { send: 0.5, rate: 0.8, cut: 500 });
    if (bar >= 8 && s === 11) m.hit('chain', t, 0.06, { send: 0.6, rate: 0.7, pan: 0.5 });
  } },

  // Work song for machines. Excitement adds smiths, plates and brass; danger adds a pulse and a siren.
  fight: { step: 0.0965, steps: 14, bars: 32, level: 0.9, play(m, bar, s, t) {
    // 8 bars each: work, work and sing, turn away, then half a section holding its breath and half winding up.
    const E = m.E, part = bar >> 3, four = bar & 3, root = FIGHT_ROOTS[bar], hush = part === 3 && !(bar & 4), wind = part === 3 && !hush, fill = (bar & 7) === 7;
    m.hit('stomp', t, 0.5 * at(hush ? 'X..o..........' : wind ? 'X...X...X.X.X.' : four === 3 ? 'X...o...X..x..' : 'X.......X..o..', s));
    if (!hush) m.hit('clang', t, 0.72 * (0.55 + 0.45 * E) * at(fill ? 'o.x.X.x.X.xXXX' : wind && four > 0 ? '....X.o.X.o.X.' : '....X.......X.', s), { pan: 0.12 });
    m.hit('chain', t, 0.5 * (0.5 + 0.5 * E) * at(E > 0.6 && !hush ? 'xoxoxoxoxoxoxo' : 'x.o.x.o.x.o.o.', s), { pan: -0.35, rate: 1 + 0.12 * (s % 3) });
    // Two smiths, one anvil each, answering across the stereo field.
    if (E > 0.22 || part === 1) m.hit('anvil', t, 0.42 * (0.6 + 0.4 * E) * at(['X.....X...x...', 'X.x...X...x.o.', 'X..x..X..x..x.', hush ? 'x.......x.....' : 'X.X.X.X.X.X.X.'][part], s), { pan: 0.45, rate: 0.846, send: hush ? 0.5 : 0.2 });
    if (E > 0.45 && !hush) m.hit('anvil', t, 0.3 * at('..x.o...x...x.', s), { pan: -0.5, rate: 0.565, send: 0.2 });
    const n = (E > 0.35 || part === 2 ? LINE : LOW)[s];
    if (n !== undefined && !(hush && s)) m.bass(t, root + n, 0.27 + 0.07 * (s === 0), E > 0.6 ? 1 : 0);
    if (s === 0 && !(bar & 1)) m.brass(t, root - 12, this.step * 28, 0.09 + 0.03 * E, 0.4 + 0.3 * E, 0, 0.3);
    if (E > 0.5 && !hush && (s === 0 || s === 11) && (bar & 1) === 0) for (const x of [0, 7, 12]) m.brass(t, root + x, 0.2, 0.2 * E, 0.9, (x - 6) / 14, 0.012);
    if ((E > 0.66 && !wind) || part === 1) this.sing(m, bar, s, t, 12, 0.24 * (0.5 + 0.5 * E));
    m.fear(t, s, root);
  }, sing(m, bar, s, t, up, vel) { const pos = (bar & 3) * 14 + s; for (const [n, p, len] of MOTIF) if (p === pos) { m.brass(t, n + up, len * this.step * 0.92, vel, 0.62, -0.15, 0.04); m.brass(t + this.step * 7, n + up, len * this.step * 0.5, vel * 0.24, 0.25, 0.6, 0.06); } } },

  // The last bout: faster, dirtier, the roots grind by semitones and the hammers never stop.
  final: { step: 0.0865, steps: 14, bars: 32, level: 0.92, play(m, bar, s, t) {
    const E = Math.max(0.3, m.E), part = bar >> 3, root = FINAL_ROOTS[bar], fill = (bar & 3) === 3;
    m.hit('stomp', t, 0.52 * at(fill ? 'X..xX...X.xxX.' : 'X..x....X..x..', s)); m.hit('clang', t, 0.75 * at(fill ? '....X..oX.X.Xx' : '....X.....x.X.', s), { pan: 0.1 });
    m.hit('chain', t, 0.5 * at('xoxoxoxoxoxoxo', s), { pan: -0.35, rate: 1.1 }); m.hit('anvil', t, 0.42 * at(part & 1 ? 'X.xx..X.x.X.x.' : 'X..x..X...x.x.', s), { pan: 0.45, rate: 1.13, send: 0.18 });
    if (E > 0.4) m.hit('anvil', t, 0.28 * at('.x..x..x.x..x.', s), { pan: -0.5, rate: 0.8, send: 0.2 });
    const n = GRIND[s]; if (n !== undefined) m.bass(t, root + (n > 4 && !(bar & 1) ? n - 5 : n), 0.3, 1);
    if (s === 0) for (const x of [-12, -5]) m.brass(t, root + x, this.step * 14, 0.1, 0.6, x < -6 ? -0.2 : 0.2, 0.05);
    if ((s === 0 || s === 6 || s === 11) && bar & 1 && E > 0.5) for (const x of [0, 6, 12]) m.brass(t, root + x, 0.16, 0.18 * E, 0.95, (x - 6) / 12, 0.01);
    if (part === 1 || part === 3 || E > 0.72) TRACKS.fight.sing.call(this, m, bar, s, t, 12, 0.24);
    if ((bar & 7) === 0 && s === 0) m.hit('deep', t, 0.4, { send: 0.3 });
    m.fear(t, s, root);
  } },

  // Between rounds: the same pulse with the men sitting down. Shares the fight's grid.
  rest: { step: 0.0965, steps: 14, bars: 16, level: 1.5, play(m, bar, s, t) {
    const root = [0, 0, -4, -2][(bar >> 2) & 3];
    if (s === 0 && !(bar & 1)) m.hit('stomp', t, 0.24, { rate: 0.85, send: 0.35, cut: 1400 }); m.hit('chain', t, 0.3 * at('x.......o.....', s), { pan: -0.4, rate: 0.85, send: 0.3 });
    if (s === 0 && (bar & 3) === 0) { m.brass(t, root - 12, this.step * 58, 0.1, 0.22, 0, 1.1); m.brass(t, root + 7, this.step * 58, 0.05, 0.25, 0.3, 1.6); m.bass(t, root, 0.2, 0); }
    if (s === 8 && (bar & 3) === 1) m.bass(t, root - 5, 0.16, 0);
    const p = (bar & 7) * 14 + s, k = [0, 12, 22, 30].indexOf(p); if (k >= 0) { m.bell(t, [24, 25, 19, 22][k], 0.18, 0.6, -0.2); m.bell(t + this.step * 14, [12, 13, 7, 10][k], 0.08, 1, 0.5); }
    if (m.D > 0.5) m.fear(t, s, root);
  } },
};

// ================================================================== 4. The engine
/** A convolver only takes buffers at its context's own rate. */
function atRate(b, rate) {
  if (b.sampleRate === rate) return b;
  const n = Math.floor(b.length * rate / b.sampleRate), out = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: rate });
  for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c), y = out.getChannelData(c); for (let i = 0; i < n; i++) { const p = i * b.sampleRate / rate, j = p | 0; y[i] = x[j] + ((x[j + 1] || 0) - x[j]) * (p - j); } }
  return out;
}

export class AudioEngine {
  /** context: an existing (Offline)AudioContext, for tests. Samples start being written at once. */
  constructor(context = null) {
    this.ctx = null; this.bank = {}; this.last = {}; this.lastPick = {}; this._volume = 0.8; this._muted = false; this._musicLevel = 1; this._wanted = null; this.voices = 0;
    this.excitement = 0; this.danger = 0; this.swell = 0; this.E = 0; this.D = 0; this._slow = 0; this._creak = 6; this._motor = 0; this._muffle = 0; this.track = null; this.offline = false;
    this.ready = this._cook();
    if (context) { this.offline = !!context.startRendering; this._build(context); }
  }

  _cook() {
    const add = (s) => { const b = new AudioBuffer({ length: s.ch[0].length, numberOfChannels: s.ch.length, sampleRate: s.sr }); s.ch.forEach((c, i) => b.copyToChannel(c, i)); (this.bank[s.name] ??= [])[s.i] = b; this._arrived(s.name); };
    if (typeof AudioBuffer === 'undefined') return Promise.resolve();          // Node, or a very old browser: silent, never broken
    const here = async () => { let t = performance.now(); for (const s of cook()) { if (this.bank[s.name]?.[s.i]) continue; add(s); if (performance.now() - t > 12) { await new Promise((r) => setTimeout(r)); t = performance.now(); } } };
    return new Promise((done) => {
      let w; try { w = new Worker(new URL(import.meta.url), { type: 'module', name: WORKER_NAME }); } catch { return void here().then(done); }
      w.onmessage = ({ data }) => { if (data) add(data); else { w.terminate(); done(); } };
      w.onerror = (e) => { e.preventDefault?.(); w.terminate(); here().then(done); };
    });
  }

  /** Call from a click or key press. Safe to call again (after a phone call, a hidden tab...). */
  async unlock() {
    if (!this.ctx) {
      const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return false;
      this._build(new C({ latencyHint: 'interactive' }));
      document.addEventListener('visibilitychange', this._vis = () => { if (document.hidden) this.ctx.suspend(); else this.ctx.resume(); });
    }
    if (this.ctx.state !== 'running') { try { await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 400))]); } catch { return false; } }
    return this.ctx.state === 'running';
  }

  _build(ctx) {
    this.ctx = ctx;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // Read upward: out < volume < shaper (a hard promise: never over -0.3 dBFS) < limiter < muffle < buses.
    this.master = gain(this._muted ? 0 : this._volume ** 1.6, ctx.destination);
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26)); } clip.curve = curve; clip.connect(this.master);
    const comp = (threshold, ratio, attack, release, knee) => { const c = ctx.createDynamicsCompressor(); c.threshold.value = threshold; c.ratio.value = ratio; c.attack.value = attack; c.release.value = release; c.knee.value = knee; return c; };
    // Punches go straight to the limiter (each browser compressor adds 6 ms of delay); the beds are glued first.
    const trim = gain(0.92, clip), limit = comp(-6, 14, 0.001, 0.08, 4), glue = comp(-17, 2.4, 0.012, 0.22, 10); limit.connect(trim); glue.connect(limit);
    this.lids = [limit, glue].map((to) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = 0.4; f.connect(to); return f; });
    this.dry = gain(1, limit);                                                   // interface sounds skip the muffle
    this.sfx = gain(1, this.lids[0]); this.crowd = gain(0.9, this.lids[1]); this.air = gain(0.8, this.lids[1]);
    this.musicBus = gain(this._musicLevel ** 1.4 * MUSIC, this.lids[1]); this.duck = gain(1, this.musicBus);
    this.room = ctx.createConvolver(); const thin = ctx.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = 210; thin.Q.value = 0.5; thin.connect(this.room); this.roomIn = gain(1, thin); this.room.connect(gain(0.85, this.lids[1]));
    for (const n of Object.keys(this.bank)) this._arrived(n);
    if (!this.offline) this._timer = setInterval(() => this._pump(ctx.currentTime + 0.42), 70);
  }
  /** A sample landed: loops and the reverb plug themselves in as soon as they exist. */
  _arrived(name) {
    if (!this.ctx) return;
    if (name === 'hull' && !this.room.buffer) this.room.buffer = atRate(this.bank.hull[0], this.ctx.sampleRate);
    const loop = (n, to, level) => { if (name !== n || this[`$${n}`]) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.bank[n][0]; s.loop = true; g.gain.value = level; s.connect(g); s.start(0, this.offline ? 0 : Math.random() * 3); this[`$${n}`] = { s, g }; if (n === 'motor') { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; g.connect(f).connect(to); } else g.connect(to); };
    loop('storm', this.air, 0.15); loop('murmur', this.crowd, 0); loop('roar', this.crowd, 0); loop('motor', this.sfx, 0);
  }

  // One-shots ---------------------------------------------------------------------------------
  _pick(name) { const b = this.bank[name]; if (!b) return null; let i = Math.floor(Math.random() * b.length); if (b.length > 1 && i === this.lastPick[name]) i = (i + 1) % b.length; this.lastPick[name] = i; return b[i] || b[0]; }
  /** The one place a sample is started. */
  _shot(buffer, when, gain, rate, pan, send, cut, bus) {
    if (!buffer || gain <= 0.0005) return;
    const ctx = this.ctx, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = gain;
    let node = s; if (cut < 16000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.5; node = s.connect(f); }
    node.connect(g); let out = g; if (pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); out = g.connect(p); }
    out.connect(bus); if (send > 0) { const r = ctx.createGain(); r.gain.value = send; out.connect(r).connect(this.roomIn); }
    this.voices++; s.onended = () => { this.voices--; out.disconnect(); }; s.start(when);
  }

  /** strength 0..1 changes weight, pitch and brightness, not just level. pan -1..1. Extra: when (s from now), n (count number). */
  play(name, { strength = 1, pan = 0, when = 0, n = 0 } = {}) {
    const d = PLAY[name], ctx = this.ctx; if (!d || !ctx || (!this.offline && ctx.state !== 'running')) return;
    const now = ctx.currentTime + when, k = clamp01(strength);
    if (now - (this.last[name] ?? -9) < d.gap || (this.voices > 46 && d.gain < 0.5)) return; this.last[name] = now;
    const wild = 1 + (Math.random() * 2 - 1) * d.scatter, shot = (nm, g, rate, cut = 20000, t = now, send = d.send, bus = this.sfx) => this._shot(this._pick(nm), t, d.gain * g, rate * wild, pan, send, cut, bus);
    switch (name) {
      case 'jab': shot('jab', 0.4 + 0.6 * k, 1.14 - 0.2 * k, 2600 + 14000 * k * k); this._dip(0.12 + 0.18 * k, 0.04); break;
      case 'heavy':                                                             // a fresh transient over one of five hulls: 35 pairings before pitch
        shot('heavy', 0.6 + 0.4 * k, 1.1 - 0.18 * k, 5000 + 13000 * k); this._shot(this._pick('jab'), now, 0.55, 0.82 * wild, pan, d.send, 9000, this.sfx); this._dip(0.35 + 0.3 * k); this.swell = Math.min(1, this.swell + 0.3 * k); break;
      case 'block': shot('block', 0.45 + 0.55 * k, 1.12 - 0.2 * k, 1500 + 6000 * k); if (k > 0.7) shot('jab', 0.14, 0.7, 1800); break;
      case 'whoosh': shot('whoosh', 0.15 + 0.85 * k * k, 0.72 + 0.75 * k, 1400 + 9000 * k); break;
      case 'servo': shot('servo', 0.35 + 0.65 * k, 0.8 + 0.5 * k); break;
      case 'step': shot('step', 0.3 + 0.7 * k, 1.2 - 0.35 * k, 1200 + 7000 * k); break;
      case 'bell': shot('bell', 0.85, 1); shot('bell', 1, 1, 20000, now + 0.36); if (k < 0.5) shot('bell', 0.9, 1, 20000, now + 0.9); this.swell = Math.min(1, this.swell + 0.25); break;   // rung in pairs, as at sea
      case 'count': shot('count', 0.7 + 0.3 * k, (n ? 0.9 + 0.028 * n : 0.92 + 0.22 * k)); break;
      case 'fall': shot('fall', 0.7 + 0.3 * k, 1.08 - 0.12 * k); this._dip(0.75, 0.9); this.swell = 1; break;
      case 'thunder': this._shot(this.bank.thunder?.[k > 0.55 ? 0 : 1], now, d.gain * (0.3 + 0.7 * k), wild, pan, d.send, 700 + 12000 * k * k, this.air); break;
      case 'cheer': shot('cheer', 0.4 + 0.6 * k, 0.92 + 0.12 * k, 2500 + 6000 * k, now, d.send, this.crowd); this.swell = Math.min(1, this.swell + 0.7 * k); break;
      case 'click': case 'confirm': case 'calibrated': shot(name, 0.6 + 0.4 * k, 1, 20000, now, d.send, this.dry); break;
      default: shot(name, 0.4 + 0.6 * k, 1.06 - 0.12 * k);
    }
  }
  /** Music steps back for a moment so a big hit lands in clear space. */
  _dip(depth, hold = 0.12) { const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - depth, t, 0.012); g.setTargetAtTime(1, t + hold, 0.22); }

  // Per frame ---------------------------------------------------------------------------------
  update(dt, { excitement = 0, danger = 0 } = {}) {
    this.excitement = clamp01(excitement); this.danger = clamp01(danger);
    this.E += (Math.max(this.excitement, this.swell * 0.6) - this.E) * Math.min(1, dt * 1.4); this.D += (this.danger - this.D) * Math.min(1, dt * 1.6);
    this.swell = Math.max(0, this.swell - dt * 0.42); this._motorNow = (this._motorNow || 0) + (this._motor - (this._motorNow || 0)) * Math.min(1, dt * 14); this._motor *= Math.exp(-6 * dt);
    if (!this.ctx || (this._slow -= dt) > 0) return; this._slow = 0.08;          // twelve times a second is plenty for a crowd
    const t = this.ctx.currentTime, to = (p, v, k) => p.setTargetAtTime(v, t, k), loud = clamp01(this.excitement * 0.65 + this.swell * 0.75);
    if (this.$murmur) to(this.$murmur.g.gain, 0.05 + 0.13 * loud, 0.35);
    if (this.$roar) { to(this.$roar.g.gain, 0.34 * loud ** 1.8, loud > this._loud ? 0.12 : 0.6); to(this.$roar.s.playbackRate, 0.96 + 0.1 * loud, 0.4); } this._loud = loud;
    if (this.$motor) { const m = clamp01(this._motorNow); to(this.$motor.g.gain, 0.075 * m, 0.05); to(this.$motor.s.playbackRate, 0.7 + 1.1 * m, 0.06); }
    for (const f of this.lids) to(f.frequency, 20000 * Math.pow(0.028, this._muffle), 0.15);
    if ((this._creak -= 0.08) < 0) { this._creak = 5 + Math.random() * 11; this._shot(this._pick('creak'), t + 0.05, 0.05 + 0.05 * Math.random(), 0.7 + 0.5 * Math.random(), Math.random() * 1.6 - 0.8, 0.8, 2600, this.air); }
  }
  /** Extra: motor hum that follows the player's own movement. Call every frame with 0..1 (e.g. fist speed / 6). */
  motor(level) { this._motor = Math.max(this._motor, clamp01(level)); }
  /** Extra: 0 = clear, 1 = under water. For the player's knockdown and the pause menu. */
  muffle(amount) { this._muffle = clamp01(amount); }
  /** Extra: suggested recipe for a Fight event. */
  impact(e, pan = 0) {
    const s = e.strength ?? 0.5;
    if (e.type === 'hit') { this.play(e.heavy ? 'heavy' : 'jab', { strength: s, pan }); if (e.heavy && s > 0.55) { this.play('steam', { strength: s * 0.7, pan }); this.play('cheer', { strength: s * 0.7 }); } }
    else if (e.type === 'block') this.play('block', { strength: s, pan }); else if (e.type === 'swing') this.play('whoosh', { strength: clamp01((e.speed ?? 5) / 9), pan });
    else if (e.type === 'down') { this.play('fall'); this.play('cheer', { when: 0.35 }); } else if (e.type === 'count') this.play('count', { strength: e.n / 10, n: e.n }); else if (e.type === 'bell') this.play('bell', { strength: e.start ? 1 : 0.4 });
  }
  set volume(v) { this._volume = clamp01(v); this._level(); } get volume() { return this._volume; }
  set muted(b) { this._muted = !!b; this._level(); } get muted() { return this._muted; }
  /** Extra: music level on its own, 0..1. */
  set musicVolume(v) { this._musicLevel = clamp01(v); if (this.ctx) this.musicBus.gain.setTargetAtTime(this._musicLevel ** 1.4 * MUSIC, this.ctx.currentTime, 0.05); } get musicVolume() { return this._musicLevel; }
  _level() { if (this.ctx) this.master.gain.setTargetAtTime(this._muted ? 0 : this._volume ** 1.6, this.ctx.currentTime, 0.03); }

  // Music --------------------------------------------------------------------------------------
  /** 'title' | 'fight' | 'final' | 'rest' | null. Changes on the next bar line of what is playing. */
  music(name) { this._wanted = TRACKS[name] ? name : null; if (this.offline) return; this._pump(this.ctx ? this.ctx.currentTime + 0.42 : 0); }
  /** Schedule every step that falls before `until`. */
  _pump(until) {
    const ctx = this.ctx; if (!ctx || (!this.offline && ctx.state !== 'running') || !this.bank.bass?.[1]) return;
    const p = this.track; if (!p && !this._wanted) return;
    if (!p) this.track = { name: this._wanted, bar: 0, step: 0, t: ctx.currentTime + 0.08, out: this._stem(this._wanted) };
    const c = this.track;
    while (this.track && c.t < until) {
      if (c.name !== this._wanted && c.step % (TRACKS[c.name].grid || TRACKS[c.name].steps) === 0) {   // bar line: hand over (the slow title piece may be left mid bar)
        this._fadeStem(c.out, c.t, this._wanted ? 0.5 : 1.1); if (!this._wanted) { this.track = null; return; }
        c.name = this._wanted; c.bar = c.step = 0; c.out = this._stem(c.name);
      }
      const T = TRACKS[c.name]; this._out = c.out;
      if (c.t > ctx.currentTime - 0.03) T.play(this, c.bar, c.step, Math.max(c.t, ctx.currentTime));   // after a stall: skip, stay on the grid
      c.t += T.step; if (++c.step >= T.steps) { c.step = 0; c.bar = (c.bar + 1) % T.bars; }
    }
  }
  _stem(name) { const g = this.ctx.createGain(); g.gain.value = TRACKS[name].level; g.connect(this.duck); return g; }
  _fadeStem(g, t, tau) { g.gain.setTargetAtTime(0, t + 0.05, tau); if (!this.offline) setTimeout(() => g.disconnect(), (tau * 7 + 1) * 1000); }

  // Players used by the tracks
  hit(name, t, vel, { rate = 1, pan = 0, send = 0.08, cut = 20000 } = {}) { if (vel > 0) this._shot(this._pick(name), t, vel * (0.92 + Math.random() * 0.16), rate * (0.99 + Math.random() * 0.02), pan, send, cut, this._out); }
  bass(t, semi, vel, dirty) { this._shot(this.bank.bass[dirty], t, vel, hz(semi) / 55, 0, 0.02, 20000, this._out); }
  bell(t, semi, vel, send, pan) { this._shot(this.bank.bell?.[0], t, vel, hz(semi) / BELL, pan, send, 2600, this._out); }
  /** Low brass: three saws leaning on each other, lip pressure as a filter. */
  brass(t, semi, dur, vel, bright, pan = 0, attack = 0.05) {
    const ctx = this.ctx, f = hz(semi), g = ctx.createGain(), lp = ctx.createBiquadFilter(), p = ctx.createStereoPanner(), end = t + Math.max(dur, attack + 0.03), rel = Math.min(1.2, 0.06 + attack * 0.6);
    lp.type = 'lowpass'; lp.Q.value = 0.8; const top = Math.min(9000, f * 2 + 300 + 3400 * bright * bright); lp.frequency.setValueAtTime(f * 1.2 + 60, t); lp.frequency.linearRampToValueAtTime(top, t + attack * 1.2); lp.frequency.setTargetAtTime(f * 1.4 + (top - f) * 0.45, t + attack * 1.2, 0.25 + attack);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + attack); g.gain.setValueAtTime(vel, end); g.gain.setTargetAtTime(0, end, rel / 3); p.pan.value = pan;
    for (const [cents, lvl] of [[-7, 0.5], [6, 0.5], [0.5, 0.6]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.setValueAtTime(cents - 26, t); o.detune.linearRampToValueAtTime(cents, t + Math.min(0.12, attack * 2)); og.gain.value = lvl; o.connect(og).connect(lp); o.start(t); o.stop(end + rel * 2); if (!lvl || cents === 0.5) o.onended = () => p.disconnect(); }
    lp.connect(g).connect(p); p.connect(this._out); const r = ctx.createGain(); r.gain.value = 0.22; p.connect(r).connect(this.roomIn);
  }
  /** Danger: a heartbeat in the hull and two high notes a semitone apart that cannot agree. */
  fear(t, s, root) {
    const D = this.D; if (D < 0.35) return; const k = (D - 0.35) / 0.65;
    if (s === 0 || s === 3) this.hit('stomp', t, (s ? 0.34 : 0.5) * k, { rate: 0.62, cut: 300 });
    if (!(s & 1)) this.brass(t, root + 24 + ((s >> 1) & 1), 0.07, 0.034 * k, 0.7, s & 2 ? 0.4 : -0.4, 0.008);
  }
  dispose() { clearInterval(this._timer); if (this._vis) document.removeEventListener('visibilitychange', this._vis); if (this.ctx?.close && !this.offline) this.ctx.close(); this.ctx = null; }
}
