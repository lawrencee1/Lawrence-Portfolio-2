// The instruments of a small Balinese gamelan, one recording-like sound per key, computed from bar and gong partials.
// Every metallophone exists as a PAIR: pengumbang (lower) and pengisep (higher), a few hertz apart. Struck together they beat: the ombak, the shimmer of Balinese bronze.
import { TAU, blank, ring, tone, burst, filt, tail, level, rng, mod, pluck } from './dsp.js';
// Pelog selisir, ding dong deng dung dang, in cents. The middle ("sedeng") of the published averages for gong kebyar: steps of 136, 155, 379, 134 and 396 cents.
export const CENTS = [0, 136, 291, 670, 804], DING = 275, STRETCH = 1206; // octaves are tuned a little wide
/** Pitch of key a. 0 = ding (about C#4), 1 = dong, 2 = deng, 3 = dung, 4 = dang, 5 = ding an octave up, -1 = dang below ... */
export const pitch = a => DING * 2 ** ((CENTS[mod(a, 5)] + Math.floor(a / 5) * STRETCH) / 1200);
/** Beating between the two instruments of a pair, in hertz: close to constant over the whole range, a little faster at the top. */
export const ombak = a => 6.6 + .07 * a;
// [ratio, strength, decay relative to the ground tone]: a free bar rings at 1, 2.76, 5.40, 8.93; the bamboo tube below favours the ground tone
const BARS = {
  jegogan: { keys: [-5, -1], sr: 11025, len: 7.5, tau: 1.9, att: .009, click: .02, p: [[1, 1, 1], [2.76, .09, .12], [5.4, .02, .04]] },
  jublag: { keys: [0, 4], sr: 16000, len: 5, tau: 1.35, att: .005, click: .03, p: [[1, 1, 1], [1, .25, .2], [2.76, .2, .2], [5.4, .07, .08]] },
  ugal: { keys: [-4, 5], sr: 22050, len: 4, tau: 1.05, att: .0016, click: .1, p: [[1, 1, 1], [1, .4, .2], [2.76, .46, .4], [5.4, .26, .18], [8.93, .1, .08]] },
  pemade: { keys: [1, 10], sr: 32000, len: 2.7, tau: .75, att: .0012, click: .11, p: [[1, 1, 1], [1, .4, .2], [2.76, .42, .42], [5.4, .2, .18], [8.93, .06, .08]] },
  kantil: { keys: [6, 15], sr: 44100, len: 1.7, tau: .46, att: .001, click: .07, p: [[1, 1, 1], [1, .35, .2], [2.76, .27, .36], [5.4, .09, .15]] },
};
function bar(name, a) {
  const B = BARS[name], r = rng(a * 31 + name.length * 977), f = pitch(a), beat = ombak(a), b = blank(B.sr, B.len, 2), two = [-1, 1].map(s => {
    const d = new Float32Array(b.ch[0].length), f0 = f + s * beat / 2, late = s > 0 ? r() * .002 : 0;
    for (const [q, amp, k] of B.p) { const own = q === 1 ? 0 : s * (2 + r() * 3.5) + q * f * (mod(a * 7 + q * 10, 5) - 2) * .003; ring(d, B.sr, late, q === 1 ? f0 : q * f + own, amp * (.9 + r() * .2), B.tau * k * (s > 0 ? 1 : 1.06), B.att); }
    const c = new Float32Array(Math.ceil(B.sr * .03)); burst(c, B.sr, late, B.click * 3, .0035, r, .0008); filt(c, B.sr, 'lp', 4200); for (let i = 0; i < c.length; i++) d[i] += c[i]; return d;
  });
  for (let i = 0; i < b.ch[0].length; i++) { b.ch[0][i] = two[0][i] * .72 + two[1][i] * .5; b.ch[1][i] = two[0][i] * .5 + two[1][i] * .72; } // each ear hears both, so the beating is in the air and not only in the head
  return level(tail(b, B.len * .25), .8);
}
/** One bossed pot of the reyong (long = played as a trompong, softer and longer). */
function pot(a, long) {
  const sr = 24000, b = blank(sr, long ? 2.4 : 1.6), d = b.ch[0], f = pitch(a) + ombak(a) / 2 * (a & 1 ? 1 : -1) * .5, t = long ? .62 : .4, r = rng(a + 400);
  for (const [q, amp, k] of [[1, 1, 1], [1.006, .22, .7], [1.52, .13, .3], [2.03, .28, .5], [2.74, .1, .3], [3.46, .16, .24], [3.92, .1, .18], [5.6, .05, .1]]) ring(d, sr, 0, f * q * (1 + (r() - .5) * .006), amp * (long && q > 1.4 ? .8 : 1), t * k * (1.15 - .02 * a), long ? .004 : .002);
  const c = new Float32Array(900); burst(c, sr, 0, .25, .003, r); filt(c, sr, 'lp', 2400); for (let i = 0; i < c.length; i++) d[i] += c[i]; return level(tail(b, .4), .8);
}
function gong() { // the great gong: its second mode sits just off twice the ground tone, and that slow quarrel is the wave you feel
  const sr = 11025, b = blank(sr, 11, 2), r = rng(7), f = 61.5; b.ch.forEach((d, c) => {
    const k = c ? 1.07 : .93; for (const [q, amp, tau, att] of [[1, 1, 3.6, .05], [1.004, .16, 3, .05], [2, .5, 2.4, .03], [2.045, .46, 2.7, .04], [1.48, .1, 1.1, .02], [2.58, .16, 1.3, .02], [2.63, .13, 1.2, .02], [3.02, .13, 1.1, .02], [4.05, .1, .8, .015], [4.11, .08, .8, .015], [5.2, .05, .45, .01], [6.7, .035, .3, .01]]) ring(d, sr, 0, f * q, amp * (q > 1.2 ? k * (.92 + r() * .16) : 1), tau, att);
    const n = new Float32Array(sr); burst(n, sr, 0, .5, .09, r, .004); filt(n, sr, 'bp', 340, .8); for (let i = 0; i < n.length; i++) d[i] += n[i]; }); return level(tail(b, 3.5), .85);
}
function kempur() { const sr = 11025, b = blank(sr, 5), d = b.ch[0], f = 98; for (const [q, amp, tau, att] of [[1, 1, 1.15, .02], [1.99, .34, .8, .012], [2.03, .3, .85, .012], [1.5, .1, .5, .01], [2.7, .14, .45, .01], [3.1, .08, .35, .008], [4.2, .07, .25, .006]]) ring(d, sr, 0, f * q, amp, tau, att); const n = new Float32Array(3000), r = rng(8); burst(n, sr, 0, .5, .04, r, .003); filt(n, sr, 'bp', 420, .8); for (let i = 0; i < n.length; i++) d[i] += n[i]; return level(tail(b, 1.4), .8); }
function kemong() { const sr = 24000, b = blank(sr, 3.6), d = b.ch[0], f = pitch(4) * 1.004; for (const [q, amp, tau] of [[1, 1, .85], [1.0045, .35, .8], [1.49, .12, .4], [2.02, .24, .5], [2.71, .12, .28], [3.5, .06, .16], [4.1, .04, .1]]) ring(d, sr, 0, f * q, amp, tau, .004); return level(tail(b, .8), .8); }
function kajar() { const sr = 24000, b = blank(sr, .5), d = b.ch[0], r = rng(9); for (const [q, amp, tau] of [[1, 1, .06], [1.53, .3, .03], [2.4, .22, .02], [3.8, .1, .01]]) ring(d, sr, 0, 585 * q, amp, tau, .0015); burst(d, sr, 0, .12, .003, r); return level(tail(filtB(b, 'lp', 4200), .1), .8); }
const filtB = (b, ...a) => { for (const d of b.ch) filt(d, b.sr, ...a); return b; };
function drum(kind) { // kendang, the pair of hand drums: dag and dug are open, tut rings, pak is a slap
  const sr = 24000, b = blank(sr, kind === 'dag' ? 1 : .6), d = b.ch[0], r = rng(kind.length + kind.charCodeAt(1)), [f0, f1, dur, k, slap] = { dag: [118, 84, .9, 6.5, .1], dug: [138, 104, .6, 6, .1], tut: [246, 218, .45, 7, .12], pak: [330, 300, .16, 9, .55] }[kind];
  tone(d, sr, 0, dur, u => f1 + (f0 - f1) * Math.exp(-u * 14), pluck(.006, k), [1, .22, .08]); if (kind !== 'pak') tone(d, sr, 0, dur * .4, u => (f1 + (f0 - f1) * Math.exp(-u * 14)) * 1.59, pluck(.01, 7), [.22]);
  const n = new Float32Array(Math.ceil(sr * .2)); burst(n, sr, 0, slap * 2.4, kind === 'pak' ? .016 : .007, r); filt(n, sr, 'bp', kind === 'pak' ? 1150 : 700, .8); for (let i = 0; i < n.length; i++) d[i] += n[i]; return level(tail(b, .08), .8);
}
function ricik() { const sr = 32000, b = blank(sr, .35), d = b.ch[0], r = rng(12); for (let i = 0; i < 26; i++) ring(d, sr, r() * .002, 2300 + r() * 5200, .3 + r() * .5, .02 + r() * .05); burst(d, sr, 0, .8, .02, r); filt(d, sr, 'bp', 4300, .7); return level(tail(b, .1), .7); }
function gentorag() { const sr = 32000, b = blank(sr, 3.2, 2), r = rng(13); for (let i = 0; i < 46; i++) { const t = .02 + r() ** 1.4 * 1.5, f = pitch(15 + Math.floor(r() * 9)) * (1 + (r() - .5) * .02), a = (.25 + r()) * (1 - t * .5), p = r(); b.ch.forEach((d, c) => { ring(d, sr, t, f, a * (c ? p : 1 - p), .28 + r() * .2); ring(d, sr, t, f * 1.013, a * .5 * (c ? p : 1 - p), .25); }); } return level(tail(b, .8), .6); }
/** A bicycle bell: press and release give two tones, tuned to deng and dung so that it sits in the music. */
function bell() {
  const sr = 44100, b = blank(sr, 2.6, 2), r = rng(21), hit = (t, f, g) => b.ch.forEach((d, c) => { const e = c ? 1 : -1; for (const [q, a, tau] of [[1, 1, .42], [2.71, .34, .2], [5.1, .09, .09]]) { ring(d, sr, t, f * q + 2.2 * e, g * a, tau, .0008); ring(d, sr, t, f * q + 5.5 + 1.2 * e, g * a * .55, tau * .95, .0008); } burst(d, sr, t, g * .05, .002, r); });
  hit(0, pitch(13), 1); hit(.17, pitch(12), .85); hit(.62, pitch(13), .6); hit(.79, pitch(12), .55); return level(tail(b, .6), .7);
}
function bump() { const sr = 24000, b = blank(sr, .7), d = b.ch[0], r = rng(22); tone(d, sr, 0, .28, u => 62 + 70 * Math.exp(-u * 9), pluck(.02, 5), [1, .3]); for (let i = 0; i < 9; i++) { const t = .012 + i * .024 + r() * .012, a = .3 * Math.exp(-i * .35); ring(d, sr, t, 900 + r() * 500, a, .012); ring(d, sr, t, 2300 + r() * 900, a * .7, .008); burst(d, sr, t, a * .4, .004, r); } return level(tail(filtB(b, 'lp', 5200), .1), .8); }
function tick(f) { const sr = 24000, b = blank(sr, .16), d = b.ch[0]; ring(d, sr, 0, f, 1, .016, .0015); ring(d, sr, 0, f * 2.9, .22, .007, .001); return level(tail(b, .04), .6); }
function brake() { const sr = 32000, b = blank(sr, .8), d = b.ch[0], r = rng(24), w = [0, 1, 2].map(() => r() * 6); tone(d, sr, 0, .8, u => 1720 + 60 * Math.sin(u * 21 + w[0]) + 110 * u, u => Math.min(1, u * 9) * (1 - u) ** .8 * (.55 + .45 * Math.sin(u * 47 + w[1]) * Math.sin(u * 19)), [1, .12, .1], { noise: .5, r }); const n = noiseIn(sr, .8, r); filt(n, sr, 'bp', 2600, .7); for (let i = 0; i < n.length; i++) d[i] += n[i] * .35 * Math.sin(Math.PI * i / n.length); return level(tail(b, .15), .6); }
const noiseIn = (sr, s, r) => { const d = new Float32Array(Math.ceil(sr * s)); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; return d; };
const range = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** Everything in this file by name, in the order it should be made: { name: () => sound }. */
export const VOICES = {
  bell, bump, tick: () => tick(1150), tock: () => tick(760), brake,
  ...Object.fromEntries(['jublag', 'jegogan', 'pemade', 'ugal', 'kantil'].flatMap(n => range(BARS[n].keys).map(a => [`${n}${a}`, () => bar(n, a)]))),
  gong, kempur, kemong, kajar, dag: () => drum('dag'), dug: () => drum('dug'), tut: () => drum('tut'), pak: () => drum('pak'), ricik, gentorag,
  ...Object.fromEntries(range([-3, 8]).flatMap(a => [[`reyong${a}`, () => pot(a)], [`trompong${a}`, () => pot(a, true)]])),
};
export const KEYS = { ...Object.fromEntries(Object.entries(BARS).map(([k, v]) => [k, v.keys])), reyong: [-3, 8], trompong: [-3, 8] };
