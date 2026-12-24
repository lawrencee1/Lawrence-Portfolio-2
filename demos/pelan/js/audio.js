// All sounds are made here, note by note. Nothing is downloaded.
let ctx, out, wind, idle;
const rest = () => { clearTimeout(idle); idle = setTimeout(() => { if (!wind) ctx?.suspend(); }, 6000); }; // the sound engine sleeps when nothing plays
const state = { on: true };
function ready() {
  if (!state.on) return null;
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0.5; const c = ctx.createDynamicsCompressor(); out.connect(c); c.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    rest();
    return ctx;
  } catch { return null; }
}
const note = n => 440 * Math.pow(2, (n - 69) / 12);
function mallet(n, at = 0, vol = 0.3, long = 0.7) { // a soft wooden bar
  const c = ready(); if (!c) return; const t = c.currentTime + at;
  for (const [k, v, l] of [[1, 1, 1], [3.9, 0.22, 0.25], [9.2, 0.06, 0.1]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = note(n) * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long * l); o.connect(g).connect(out); o.start(t); o.stop(t + long * l + 0.05); }
}
function drop(at = 0, vol = 0.16, base = 900) {
  const c = ready(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(base * 0.6, t); o.frequency.exponentialRampToValueAtTime(base * 1.7, t + 0.09); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g).connect(out); o.start(t); o.stop(t + 0.2);
}
export const sound = {
  set(on) { state.on = on; if (!on) this.wind(false); },
  tap() { drop(0, 0.06, 620); },
  tick(n = 0) { const root = 67 + [0, 2, 4, 7, 9][n % 5]; mallet(root, 0); mallet(root + 5, 0.1); mallet(root + 9, 0.2, 0.34, 1); drop(0.3); drop(0.42, 0.1, 1200); },
  tiny() { mallet(72, 0, 0.24); mallet(76, 0.11, 0.26); },
  undo() { mallet(67, 0, 0.18, 0.4); mallet(62, 0.1, 0.18, 0.5); },
  find() { [76, 81, 83, 88].forEach((n, i) => mallet(n, i * 0.07, 0.2, 0.9)); },
  stop() { [60, 64, 67, 72, 76].forEach((n, i) => mallet(n, i * 0.09, 0.26, 1.4)); },
  full() { [67, 71, 74, 79, 83, 86].forEach((n, i) => mallet(n, i * 0.08, 0.24, 1.3)); mallet(91, 0.6, 0.2, 2); },
  bell() { mallet(60, 0, 0.32, 3); mallet(67, 0.05, 0.2, 3); mallet(76, 0.4, 0.2, 2.6); },
  wake() { [55, 60, 64].forEach((n, i) => mallet(n, i * 0.16, 0.22, 1)); },
  wind(on) {
    if (!on) { if (wind) { const w = wind; wind = null; w.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1); setTimeout(() => w.stop(), 1200); rest(); } return; }
    const c = ready(); if (!c || wind) return;
    const b = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.4; } for (let i = 0; i < 9000; i++) { const k = i / 9000; d[i] = d[i] * k + d[d.length - 9000 + i] * (1 - k); }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = 6 - 9000 / c.sampleRate; f.type = 'lowpass'; f.frequency.value = 520; l.frequency.value = 0.07; lg.gain.value = 240; l.connect(lg).connect(f.frequency); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.35, c.currentTime + 2); s.connect(f).connect(g).connect(out); s.start(); l.start();
    wind = { g, stop() { s.stop(); l.stop(); } };
  },
  get windOn() { return !!wind; },
};
