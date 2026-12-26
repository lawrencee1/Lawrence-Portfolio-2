// All sounds are made here, note by note. Nothing is downloaded.
let ctx, out, idle;
const rest = () => { clearTimeout(idle); idle = setTimeout(() => { ctx?.suspend(); }, 6000); }; // the sound engine sleeps when nothing plays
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
  set(on) { state.on = on; },
  tap() { drop(0, 0.06, 620); },
  tick(n = 0) { const root = 67 + [0, 2, 4, 7, 9][n % 5]; mallet(root, 0); mallet(root + 5, 0.1); mallet(root + 9, 0.2, 0.34, 1); drop(0.3); drop(0.42, 0.1, 1200); },
  tiny() { mallet(72, 0, 0.24); mallet(76, 0.11, 0.26); },
  undo() { mallet(67, 0, 0.18, 0.4); mallet(62, 0.1, 0.18, 0.5); },
  find() { [76, 81, 83, 88].forEach((n, i) => mallet(n, i * 0.07, 0.2, 0.9)); },
};
