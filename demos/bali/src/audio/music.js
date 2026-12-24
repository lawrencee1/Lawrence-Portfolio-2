// Original generative music for a small Balinese gamelan. Nothing is transcribed: tunes are drawn by rules, then played the way the instruments divide the work:
//   gong, kemong, kempur mark the cycle  ·  jegogan and jublag play the core tune (pokok)  ·  ugal sings it  ·  polos and sangsih interlock around it (kotekan)
//   kantilan double them an octave up  ·  reyong or trompong  ·  kajar keeps the beat, kendang leads  ·  suling floats over the quiet parts.
// One beat = 4 slots. A gong cycle is 8 or 16 beats and carries 8 core tones; everything leans towards the NEXT tone, and the gong is both the end and the start.
import { rng, mod, clamp, lerp, calm } from './dsp.js';
import { pitch, KEYS } from './voices.js';
// name: [level, place left -1 .. right 1, share sent to the reverb]
const LINES = { jegogan: [.23, 0, .3], jublag: [.21, .12, .3], ugal: [.24, -.18, .28], polos: [.19, -.5, .26], sangsih: [.19, .5, .26], kpolos: [.105, -.7, .3], ksangsih: [.105, .7, .3], reyongL: [.14, -.35, .3], reyongR: [.14, .35, .3], trompong: [.25, .05, .4], gong: [.42, 0, .35], kempur: [.26, .25, .35], kemong: [.15, -.3, .45], kajar: [.065, .1, .2], kendang: [.2, -.05, .22], ricik: [.03, .3, .3], cengL: [.2, -.4, .25], cengR: [.2, .4, .25], gentorag: [.035, -.2, .5] };
const SOUND = { polos: 'pemade', sangsih: 'pemade', kpolos: 'kantil', ksangsih: 'kantil', reyongL: 'reyong', reyongR: 'reyong' }, SOFTENED = ['polos', 'sangsih', 'kpolos', 'ksangsih', 'reyongL', 'reyongR'];
export const MOODS = {
  morning: { gain: 1.35, bpm: [56, 64], beats: 16, rest: [14, 30], lead: 'trompong', plan: r => [['i', 'solo', 1, .4], ['A', 'lead', 2, .45, 'g'], ['A', 'norot', 2, .42, 'g'], ['B', 'lead', 2, .5, 's'], ['B', 'telu', 2, .46, 'a'], ['A', 'lead', 2, .42, 'sg'], ...(r() < .5 ? [['B', 'norot', 2, .4, 's']] : []), ['A', 'lead', 1, .36, 'e']] },
  ride: { gain: 0.95, bpm: [74, 84], beats: 16, rest: [10, 24], lead: 'ugal', plan: r => { const t = r() < .5 ? ['telu', 'empat'] : ['empat', 'telu'], q = r() < .5; return [['i', 'solo', 1, .45], ['A', 'norot', 2, .48], ['A', t[0], 2, .6, 'a'], ['B', 'reyong', 2, .44, q ? 's' : ''], ['B', t[1], 3, .64, 'a'], ['A', 'lead', 2, .38, 'sq'], ['A', r() < .5 ? 'nyog' : t[0], 2, .62], ['B', t[1], 2, .72, 'a'], ['A', 'norot', 1, .42, 'e']]; } },
  golden: { gain: 1.25, bpm: [44, 50], beats: 16, rest: [12, 26], lead: 'suling', plan: r => [['A', 'core', 1, .36, 's'], ['A', 'core', 2, .4, 's'], ['B', 'lead', 2, .42, 's'], ...(r() < .6 ? [['B', 'norot', 1, .3, 's']] : []), ['A', 'core', 2, .4, 's'], ['B', 'core', 1, .34, 'se']] },
  night: { gain: 1.3, bpm: [38, 43], beats: 8, rest: [16, 40], lead: 'ugal', plan: r => [['A', 'bare', 2, .3], ['A', 'solo', 2, .34], ['B', 'bare', 1, .3, r() < .6 ? 's' : ''], ['B', 'solo', 2, .34, r() < .4 ? 's' : ''], ['A', 'bare', 2, .28], ['A', 'solo', 1, .3, 'e']] },
  rehearsal: { gain: 1, bpm: [96, 116], beats: 16, rest: [9, 20], lead: 'ugal', plan: r => { const t = r() < .5 ? 'telu' : 'empat', k = r(); return k < .35 ? [['A', 'solo', 1, .5], ['A', t, 1, .7, 'x']] : k < .7 ? [['B', 'norot', 1, .6], ['B', t, 2, .75, 'a'], ['A', 'reyong', 1, .6, 'x']] : [['A', t, 2, .7, 'a'], ['B', 'nyog', 2, .75, 'a'], ['B', t, 1, .7, 'e']]; } },
  march: { gain: 1, bpm: [92, 100], beats: 8, rest: [1, 2], plan: r => [['A', 'march', 3, .6], ['A', 'march', 1, .42], ['A', 'march', 2, .55], ['B', 'march', 3, .62], ['B', 'march', 1, .4], ['A', 'march', 4, .6]] }, // beleganjur, the walking gamelan of a procession: gongs carried on poles, hand cymbals, drums, a few reyong pots
};
const pick = (r, a) => a[Math.floor(r() * a.length)], wrap = (a, [lo, hi]) => { while (a > hi) a -= 5; while (a < lo) a += 5; return a; };
/** Key with this scale degree that lies closest to `near`, inside the instrument's range. */
const close = (deg, near, k) => { let a = deg + 5 * Math.round((near - deg) / 5); return wrap(a, k); };
/** A core tune: 8 tones 0..4. Tone 0 falls together with the gong, the last one leads back to it. Many are drawn, the best shaped is kept. */
function tune(r, home, other) {
  let best, bs = -1e9; for (let n = 0; n < 60; n++) {
    const t = [home]; for (let i = 1; i < 8; i++) { const x = r(), s = x < .1 ? 0 : x < .62 ? 1 : x < .86 ? 2 : 3; t.push(mod(t[i - 1] + (r() < .5 ? -s : s), 5)); }
    const d = (a, b) => { const x = mod(a - b, 5); return Math.min(x, 5 - x); }; let s = new Set(t).size * 1.2 + r() * 1.5; if (d(t[7], home) === 1) s += 3; if (t[4] !== home) s += 2; if (t[4] === other) s += 1.5; if (mod(t[4] - home, 5) === 3 || mod(t[4] - home, 5) === 2) s += 1;
    for (let i = 1; i < 8; i++) { if (t[i] === t[i - 1]) s -= i % 2 ? .4 : 2; if (i > 1 && t[i] === t[i - 2]) s -= 1.6; if (i > 2 && t[i] === t[i - 1] && t[i] === t[i - 2]) s -= 5; } for (let k = 0; k < 5; k++) s -= Math.max(0, t.filter(x => x === k).length - 2) * 2.2; if (s > bs) { bs = s; best = t; }
  } return best;
}
/** The braid of a kotekan: 16 slots over three voices 0 1 2, never the same twice running, in groups of three against the beat. */
function braid(r) {
  for (; ;) {
    const g = pick(r, [[3, 3, 2, 3, 3, 2], [3, 3, 3, 3, 2, 2], [2, 3, 3, 2, 3, 3], [3, 3, 3, 3, 4], [4, 3, 3, 3, 3]]), c = []; let dir = r() < .5 ? 1 : 2;
    for (const n of g) { let v = mod((c.at(-1) ?? 2) + (r() < .5 ? 1 : 2), 3); for (let i = 0; i < n; i++) { c.push(v); v = mod(v + dir, 3); } if (r() < .3) dir = 3 - dir; }
    if (c[0] !== 1 && c[8] !== 1 && c[15] !== c[0] && c.every((v, i) => v !== c[(i + 1) % 16])) return c;
  }
}
export class Gamelan {
  /** out, wet: where the dry sound and the reverb share go. bank(name) returns an AudioBuffer or undefined. */
  constructor(ac, bank, out, wet, { seed = 1, mood = 'ride' } = {}) {
    Object.assign(this, { ac, bank, r: rng(seed), mood, voices: 0, last: {}, lines: {}, t: 0, evs: null, density: 1 });
    this.soft = ac.createBiquadFilter(); this.soft.type = 'lowpass'; this.soft.frequency.value = 6000; this.soft.Q.value = .3; calm(this.soft.frequency); this.soft.connect(out); this.softWet = ac.createGain(); this.softWet.gain.value = .28; this.soft.connect(this.softWet); this.softWet.connect(wet);
    for (const [n, [g, p, w]] of Object.entries(LINES)) { const G = ac.createGain(), P = ac.createStereoPanner(); G.gain.value = g; P.pan.value = p; G.connect(P); if (SOFTENED.includes(n)) P.connect(this.soft); else { P.connect(out); const s = ac.createGain(); s.gain.value = w; P.connect(s); s.connect(wet); } this.lines[n] = G; }
    this.suling = new Suling(ac, bank, out, wet, this.r);
  }
  setMood(m) { if (m !== this.want) { this.want = m; } }
  /** Stop at the next chance; the tail rings out. */
  hush(t) { this.evs = null; this.sec = null; this.t = 0; for (const n in this.last) this.damp(n, t, .25); this.suling.end(t); }
  damp(line, t, tc = .022) { const v = this.last[line]; if (v && v.end > t) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tc); try { v.s.stop(t + tc * 9); } catch { } v.end = t; } }
  hit(line, a, t, vel, ring) {
    const b = this.bank(typeof a === 'string' ? a : (SOUND[line] || line) + a); if (!b || this.voices > 72) return; const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; g.gain.value = vel; s.connect(g); g.connect(this.lines[line]);
    if (!ring) this.damp(line, t); s.start(t); this.voices++; s.onended = () => { this.voices--; g.disconnect(); }; if (!ring) this.last[line] = { s, g, end: t + b.duration };
  }
  // ---------------------------------------------------------------- form
  piece() {
    const r = this.r, m = this.mood = this.want || this.mood, M = MOODS[m]; this.M = M; const home = this.home === undefined ? pick(r, [0, 1, 4]) : pick(r, [0, 1, 2, 3, 4].filter(x => x !== this.home)); this.home = home;
    this.tunes = { A: tune(r, home, mod(home + 3, 5)), B: tune(r, r() < .5 ? home : mod(home + pick(r, [2, 3]), 5), home) }; this.tunes.i = this.tunes.A; this.bpm = lerp(...M.bpm, r()); this.beats = M.beats; this.braids = [braid(r), braid(r)]; this.plan = []; for (const [k, tex, n, dyn, o = ''] of M.plan(r)) for (let i = 0; i < n; i++) this.plan.push({ k, tex, dyn, o, first: i === 0, last: i === n - 1, rep: i }); this.tempo = 1;
  }
  /** Write everything that is due before `until`. Works by the audio clock, so the frame rate does not matter. */
  schedule(now, until) {
    if (!this.bank('jublag0') || !this.bank('gong')) return; if (this.t < now - .3) this.t = now + .15; /* first start, or the page was asleep */ if (this.suling.n && now > this.suling.off) this.suling.end(now);
    while (this.t < until) {
      if (!this.evs) { if (!this.plan?.length) this.piece(); this.sec = this.plan.shift(); if (this.want && this.want !== this.mood && !this.sec.o.includes('e')) { this.sec.o += 'e'; this.plan = []; } this.evs = this.cycle(this.sec); this.i = 0; }
      const n = this.evs.length, s = this.sec, u = this.i / n; if (this.i < n) { // tempo breathes: a push into a break, a long slowing at the end
        const goal = s.o.includes('e') && u > .45 ? lerp(1, .6, (u - .45) / .55) : s.o.includes('a') && s.last && u > .5 ? 1.05 : s.tex === 'solo' || s.o.includes('q') ? .93 : 1; this.tempo += (goal - this.tempo) * .09; this.step = 15 / (this.bpm * this.tempo);
        const l = this.level(s, u); if (this.i % 4 === 0) this.soft.frequency.setTargetAtTime(4200 + 8500 * l, this.t, .3); for (const e of this.evs[this.i]) this.play(e, this.t, l); this.t += this.step; this.i++;
      } else { this.evs = null; if (s.o.includes('e') || s.o.includes('x')) this.close(s); }
    }
  }
  level(s, u) { return s.dyn * (.9 + .2 * Math.sin(Math.PI * u)) * (s.o.includes('a') && s.last ? 1 + .22 * u : 1); }
  close(s) { const t = this.t; if (!s.o.includes('x')) { this.hit('gong', 'gong', t, .75, true); const h = this.tunes[s.k][0]; this.hit('jegogan', h - 5, t, .6); this.hit('jublag', h, t + .01, .5); if (this.mood !== 'night') this.hit('gentorag', 'gentorag', t + .1, .5, true); } this.suling.end(t + 1.2); this.plan = null; const [a, b] = this.M.rest; this.t = t + a + (b - a) * this.r(); }
  play([line, a, vel, o], t, l) {
    const r = this.r; if (line === 'suling') return this.suling.note(t + o.late, a, o.dur * this.step, vel * (.75 + l * .5), o.orn); const j = o?.exact ? 0 : (r() - .45) * .009; if (this.density < 1 && (line[0] === 'k' && line[1] !== 'e' || line === 'ricik') && r() > this.density) return;
    this.hit(line, a, Math.max(this.ac.currentTime, t + (o?.dt || 0) * this.step + j), clamp(vel * (.25 + 1.2 * l) * (.93 + r() * .14), .02, 1.2), o?.ring);
  }
  // ---------------------------------------------------------------- one gong cycle
  cycle(sec) {
    const r = this.r, len = this.beats * 4, T = this.tunes[sec.k], next = this.tunes[this.plan[0]?.k || sec.k][0], sp = len / 8, ev = Array.from({ length: len }, () => []), put = (s, ...e) => { ev[s]?.push(e); }, tone = j => j < 8 ? T[j] : next, has = c => sec.o.includes(c), { tex } = sec, bare = tex === 'bare', solo = tex === 'solo', core = tex === 'core', night = this.mood === 'night', intro = sec.k === 'i';
    if (tex === 'march') { // gong - - - gong kempur - kempur, over interlocking hand cymbals; the quiet round leaves the cymbals out
      const loud = sec.dyn > .5, B = this.braids[sec.k === 'A' ? 0 : 1], pots = sec.k === 'A' ? [1, 2, 3] : [2, 3, 4]; for (const [b, n, v] of [[0, 'gong', .72], [4, 'gong', .42], [5, 'kempur', .62], [7, 'kempur', .68]]) put(b * 4, n, n, v, { ring: 1 }); for (let b = 0; b < 8; b++) put(b * 4, 'kajar', 'kajar', .8);
      for (let s = 0; s < len; s++) { const i = s % 8; if (loud) { if ('10110110'[i] === '1') put(s, 'cengL', 'ricik', i ? .5 : .8, { ring: 1 }); if ('01101101'[i] === '1') put(s, 'cengR', 'ricik', i === 3 ? .7 : .48, { ring: 1 }); } const c = B[s % 16]; if (c < 2) put(s, 'reyongL', pots[c], s % 4 ? .95 : 1.2); if (c > 0) put(s, 'reyongR', pots[c], .95); }
      for (const [s, k, v] of pick(r, [[[0, 'dag', .8], [3, 'tut', .5], [6, 'dug', .6], [8, 'dag', .6], [11, 'tut', .5], [14, 'pak', .4], [16, 'dag', .7], [20, 'dug', .6], [23, 'tut', .5], [26, 'dug', .6], [28, 'dag', .7], [30, 'dag', .75]], [[0, 'dag', .8], [2, 'tut', .4], [4, 'dug', .6], [7, 'tut', .5], [10, 'dag', .6], [13, 'pak', .4], [16, 'dag', .75], [19, 'tut', .5], [22, 'dug', .6], [24, 'dag', .6], [27, 'tut', .5], [30, 'dag', .75]]])) put(s, 'kendang', k, v, { ring: 1 }); return ev;
    }
    // the cycle: gong, kempur, kemong
    if (!intro) { put(0, 'gong', 'gong', sec.first ? .95 : .8, { ring: 1 }); put(len / 4, 'kempur', 'kempur', .7, { ring: 1 }); put(len * 3 / 4, 'kempur', 'kempur', .75, { ring: 1 }); put(len / 2, 'kemong', 'kemong', .8, { ring: 1 }); }
    // the core tune
    for (let j = 0; j < 8; j++) { const s = j * sp, d = T[j]; if (intro && j) continue; if (j % 2 === 0) put(s, 'jegogan', d - 5, .95 - (j % 4 ? .12 : 0)); if (!(bare || solo && night) || j % 2 === 0) put(s, 'jublag', d, .8 - (j % 2 ? .16 : 0)); }
    // the beat: kajar, kendang, small cymbals
    if (!night && !core && !intro) for (let b = 0; b < this.beats; b++) put(b * 4, 'kajar', 'kajar', b % 4 ? .62 : .8);
    if (!night && !core && (!intro || this.mood === 'ride')) { const p = pick(r, [[[-12, 'tut', .45], [-10, 'dag', .6], [-6, 'tut', .5], [-4, 'dug', .6], [-2, 'dag', .75]], [[-14, 'dag', .5], [-8, 'tut', .45], [-7, 'pak', .3], [-5, 'dug', .6], [-3, 'tut', .5], [-2, 'dag', .75]], [[-8, 'dag', .55], [-6, 'pak', .3], [-4, 'tut', .5], [-3, 'dug', .55], [-1, 'dag', .65]]]); const q = this.mood === 'morning' ? .55 : 1; for (const [s, k, v] of p) put(len + s, 'kendang', k, v * q, { ring: 1 }); if (this.mood !== 'morning') { put(0, 'kendang', 'dag', .6, { ring: 1 }); if (sec.dyn > .5) for (const [s, k] of [[len / 2 - 4, 'tut'], [len / 2 - 2, 'dug'], [len / 2 + 6, 'tut']]) if (r() < .75) put(s, 'kendang', k, .42, { ring: 1 }); } }
    if (sec.dyn > .55 && !night) for (let s = 2; s < len; s += 4) put(s, 'ricik', 'ricik', .3 + (s % 8 === 6 ? .15 : 0), { ring: 1 });
    if (has('g') && (sec.first || r() < .4)) put(0, 'gentorag', 'gentorag', .8, { ring: 1, dt: .5 });
    // the singing line over it
    const lead = this.M.lead; if (!bare && !core && lead !== 'suling') this.sing(put, tone, sp, lead === 'trompong' && tex !== 'telu' && tex !== 'norot' ? 'trompong' : 'ugal', solo, sec, night);
    if (['norot', 'telu', 'empat', 'nyog'].includes(tex)) this.weave(put, tone, len, sp, tex, 'polos', 'sangsih', 1); if (tex === 'reyong') { this.weave(put, tone, len, sp, r() < .5 ? 'norot' : 'telu', 'reyongL', 'reyongR', 0); this.weave(put, tone, len, sp, 'norot', 'polos', 'sangsih', -1); }
    if (tex === 'lead' && this.mood === 'golden') for (let j = 1; j < 8; j += 2) { const a = wrap(T[j], [0, 5]); put(j * sp + 4, j % 4 === 1 ? 'reyongL' : 'reyongR', a, .5); put(j * sp + 7, j % 4 === 1 ? 'reyongR' : 'reyongL', a + 2 <= 8 ? a + 2 : a, .34); }
    if (has('s')) this.flute(put, tone, len, sp, sec);
    if (has('a') && sec.last) this.angsel(ev, len, next); return ev;
  }
  /** Ugal or trompong: the core tune with passing tones, turning towards the next one. */
  sing(put, tone, sp, who, solo, sec, night) {
    const r = this.r, K = KEYS[who], tr = who === 'trompong'; let at = this.voiceAt ?? (tr ? 3 : 1); const two = (s, a, v, dt = 0) => { put(s, who, a, v, { dt, ring: tr }); if (tr && r() < .5 && a + 5 <= K[1]) put(s, who, a + 5, v * .5, { dt: dt + .06, ring: 1 }); };
    for (let j = 0; j < 8; j++) {
      const s = j * sp, a = close(tone(j), at, K), n = close(tone(j + 1), a, K), dir = Math.sign(n - a) || (r() < .5 ? 1 : -1), mid = clamp(Math.abs(n - a) > 1 ? a + dir : a - dir, ...K), v = (j % 2 ? .62 : .78) * (solo ? 1.05 : .9);
      if (!(solo && !night && j % 4 === 3 && r() < .4)) two(s, a, v); if (solo && night) { if (r() < .55) two(s + sp / 2, mid, v * .55, r() * .4); at = n; continue; }
      const x = r(); if (x < .4) { two(s + sp / 2, mid, v * .66); two(s + sp * 3 / 4, close(tone(j + 1), mid, K), v * .5); } else if (x < .7) { two(s + sp * 3 / 8, mid, v * .55); two(s + sp * 3 / 4, clamp(n - dir, ...K), v * .6); } else if (x < .85) { two(s + sp / 2, a, v * .55); two(s + sp * 5 / 8, mid, v * .5); two(s + sp * 7 / 8, clamp(n + dir, ...K), v * .5); } else two(s + sp / 2, mid, v * .6);
      if (tr && r() < .25) { put(s + sp - 1, who, clamp(n - 2 * dir, ...K), v * .34, { ring: 1 }); put(s + sp - 1, who, clamp(n - dir, ...K), v * .42, { dt: .5, ring: 1 }); } at = n;
    } this.voiceAt = clamp(at, K[0] + 1, K[1] - 1);
  }
  /** Kotekan: two parts that each leave gaps, and together make one unbroken stream around the core tone. up = 1 adds the kantilan an octave higher. */
  weave(put, tone, len, sp, tex, P, S, up) {
    const r = this.r, K = P === 'polos' ? KEYS.pemade : KEYS.reyong, W = 8, B = this.braids[tex === 'empat' ? 1 : 0]; let at = P === 'polos' ? 5 : 3; const quiet = up < 0 ? .5 : 1;
    const play = (s, line, a, v) => { a = wrap(a, K); put(s, line, a, v * quiet); if (up > 0) put(s, 'k' + line, a + 5, v * .9); };
    for (let s0 = 0; s0 < len; s0 += W) {
      const j = Math.floor(s0 / sp), p = close(tone(j), at, [K[0] + 1, K[1] - 3]), n = close(tone(Math.min(8, j + W / sp)), p, [K[0] + 1, K[1] - 3]); at = lerp(p, P === 'polos' ? 4.5 : 3, .25);
      for (let i = 0; i < W; i++) {
        const s = s0 + i, acc = i === 0 ? .92 : i === 4 ? .8 : .66 + (i % 2 ? 0 : .04);
        if (up < 0) { if (i % 4 === 0) play(s, P, i ? p + 1 : p, .6); else if (i % 4 === 2) play(s, S, p, .5); continue; } // a plain, half-speed accompaniment
        if (tex === 'norot') { if (i === 7) play(s, P, n, .6); else if (i === 5) { play(s, P, n, .62); play(s, S, n, .6); } else if (i === 6) play(s, S, n + 1, .66); else i % 2 ? play(s, S, p + 1, .64) : play(s, P, p, acc); }
        else if (tex === 'nyog') { const w = p + Math.round((n - p) * i / 8); i % 2 ? play(s, S, w + (i === 3 || i === 7 ? 2 : 1), .68) : play(s, P, w + (i === 4 ? 1 : 0), acc); }
        else { const c = B[(s0 + i) % 16], c0 = B[s0 % 16]; if (tex === 'telu') { const lo = p - c0; if (c < 2) play(s, P, lo + c, acc); if (c > 0) play(s, S, lo + c, c === 1 ? .6 : acc * .95); } else { const lo = c0 === 2 ? p : p - 1; if (c === 2) { play(s, P, lo, acc); play(s, S, lo + 3, acc * .9); } else c ? play(s, S, lo + 2, .66) : play(s, P, lo + 1, .68); } } // telu: the parts share the middle tone. empat: the outer two are struck together
      }
    }
  }
  /** Angsel: the drum calls, everyone lands together three times, silence, then the gong. */
  angsel(ev, len, next) {
    const from = len - 16, cut = new Set(['polos', 'sangsih', 'kpolos', 'ksangsih', 'reyongL', 'reyongR', 'ugal', 'trompong', 'kajar', 'ricik', 'kendang', 'kemong', 'suling']); for (let s = from; s < len; s++) ev[s] = ev[s].filter(e => !cut.has(e[0]));
    const a = close(next, 5, [3, 7]); [[0, .85], [3, .75], [6, .95]].forEach(([d, v], i) => { const e = ev[from + d], x = i === 1 ? a + 1 : a; e.push(['polos', x, v], ['sangsih', wrap(x + 3, KEYS.pemade), v * .85], ['kpolos', x + 5, v], ['ksangsih', wrap(x + 3, KEYS.pemade) + 5, v * .8], ['kendang', i === 1 ? 'dug' : 'dag', .75, { ring: 1 }], ['ricik', 'ricik', .9, { ring: 1 }]); for (const [k, q] of [[-1, .7], [2, .6]]) e.push(['reyongL', k, v * q, { ring: 1 }]); for (const [k, q] of [[5, .6], [7, .45]]) e.push(['reyongR', k, v * q, { ring: 1 }]); });
    for (const n of ['polos', 'sangsih', 'kpolos', 'ksangsih']) ev[from + 8].push([n, n[0] === 'k' ? a + 5 : a, .16]); for (const [d, k, v] of [[10, 'tut', .5], [12, 'dug', .55], [13, 'tut', .5], [14, 'dag', .7]]) ev[from + d].push(['kendang', k, v, { ring: 1 }]);
  }
  /** Suling: long tones that arrive late on the core tune, with turns, slides and breaths. */
  flute(put, tone, len, sp, sec) {
    const r = this.r, K = [5, 12]; let at = this.fluteAt ?? 8; if (sec.rep === 0 && r() < .3 && sec.k === 'A' && this.mood === 'golden') return; let j = 0;
    while (j < 8) { const hold = pick(r, sp * this.step > 1.8 ? [1, 1, 2] : [1, 2, 2, 3]), a = close(tone(j), at, K), s = j * sp; if (r() < .13 && j) { j += 1; continue; } const n = close(tone(Math.min(8, j + hold)), a, K), dur = Math.min(hold, 8 - j) * sp;
      const orn = pick(r, ['slide', 'grace', 'turn', '']), late = .05 + r() * .16, run = r() < .55 && Math.abs(n - a) > 0 ? 3 : 0; put(s, 'suling', a, .62 + r() * .3, { dur: dur - run, orn, late }); if (run) { const d = Math.sign(n - a); [[3, a + d], [2, a + 2 * d], [1, n - d]].forEach(([k, x], i) => { if (r() < .85) put(s + dur - k, 'suling', clamp(x, ...K), .5, { dur: 1, orn: i ? '' : 'slide', late: .03 }); }); }
      at = lerp(n, 8, .2); j += hold; } this.fluteAt = at;
  }
}
/** One bamboo ring flute: a nearly pure tone, breath noise around it, a wide slow vibrato that grows on long tones. */
class Suling {
  constructor(ac, bank, out, wet, r) { Object.assign(this, { ac, bank, r }); this.g = ac.createGain(); this.g.gain.value = .085; const p = ac.createStereoPanner(); p.pan.value = .22; this.g.connect(p); p.connect(out); const w = ac.createGain(); w.gain.value = .6; p.connect(w); w.connect(wet); this.wave = ac.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, .16, .09, .025, .012])); }
  start(t) {
    const { ac } = this, o = ac.createOscillator(), v = ac.createOscillator(), vd = ac.createGain(), env = ac.createGain(), n = ac.createBufferSource(), b1 = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(), ng = ac.createGain(), hg = ac.createGain(); o.setPeriodicWave(this.wave); v.frequency.value = 4.9 + this.r() * .5; vd.gain.value = 0; v.connect(vd); vd.connect(o.detune); env.gain.value = 0;
    n.buffer = this.bank('wind'); n.loop = true; b1.type = b2.type = 'bandpass'; b1.Q.value = 7; b2.Q.value = .6; b2.frequency.value = 3400; ng.gain.value = 1.1; hg.gain.value = .22; calm(b1.frequency); n.connect(b1); b1.connect(ng); ng.connect(env); n.connect(b2); b2.connect(hg); hg.connect(env); o.connect(env); env.connect(this.g); o.start(t); v.start(t); if (n.buffer) n.start(t, this.r() * 5); this.n = { o, v, vd, env, n, b1 }; this.f0 = 0;
  }
  note(t, a, dur, vel, orn) {
    t = Math.max(t, this.ac.currentTime + .005, this.until || 0); if (this.n && t > this.off) this.end(this.off); if (!this.n) this.start(t); const { o, vd, env, b1 } = this.n, f = pitch(a) * 1.004; for (const p of [env.gain, vd.gain, o.frequency, b1.frequency]) p.cancelScheduledValues(t); const F = (x, w, tc) => { o.frequency.setTargetAtTime(x, w, tc); b1.frequency.setTargetAtTime(x, w, tc); };
    if (!this.f0) { for (const p of [o.frequency, b1.frequency]) p.setValueAtTime(orn === 'slide' ? pitch(a - 1) : f, t); } const long = dur > .5; env.gain.setTargetAtTime(vel * .55, t, .02); // the finger moves: a small dip, then the breath fills the tone
    if (orn === 'grace' && long) { F(pitch(a + 1), t, .008); F(f, t + .085, .014); } else if (orn === 'slide') F(f, t + .02, long ? .07 : .03); else F(f, t, .013);
    if (dur > 1.1) for (let m = t + (orn === 'turn' ? .5 : .9) + this.r() * .5; m < t + dur - .7; m += .9 + this.r() * 1.3) { // long tones are never still: turns, dips and mordents
      const k = this.r(); if (k < .4) { F(pitch(a + 1), m, .011); F(f, m + .09, .014); } else if (k < .65) { F(pitch(a + 1), m, .011); F(f, m + .09, .014); F(pitch(a - 1), m + .2, .014); F(f, m + .3, .02); } else if (k < .85) { F(pitch(a - 1), m, .03); F(f, m + .16, .04); } }
    env.gain.setTargetAtTime(vel, t + .05, .09); vd.gain.setTargetAtTime(3, t, .03); if (long) { vd.gain.setTargetAtTime(20 + this.r() * 10, t + .35, .35); env.gain.setTargetAtTime(vel * .8, t + dur * .6, dur * .25); } env.gain.setTargetAtTime(0, t + dur * .97, .06); this.until = t + dur * .9; this.off = t + dur + 1.5; this.f0 = f;
  }
  end(t) { const n = this.n; if (!n) return; n.env.gain.setTargetAtTime(0, t, .08); for (const k of ['o', 'v', 'n']) try { n[k].stop(t + 1); } catch { } n.o.onended = () => n.env.disconnect(); this.n = null; this.until = 0; }
}
