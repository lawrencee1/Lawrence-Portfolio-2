// All sound is made here, note by note. No audio files.
let ac, master, sfx, tunes, noise, on = true, held = false, mood = 'sneak', next = 0, beat = 0;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export const sound = {
  wake() {
    if (!ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createDynamicsCompressor(); master.threshold.value = -14;
      const out = this.out = ac.createGain(); out.gain.value = on ? 0.8 : 0; master.connect(out).connect(ac.destination);
      sfx = ac.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
      tunes = ac.createGain(); tunes.gain.value = 0.34; tunes.connect(master);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (on && !held && ac.state !== 'running') ac.resume().catch(() => {});
  },
  /** YouTube's own sound switch. */
  enable(v) { on = v; if (!ac) return; this.out.gain.value = on ? 0.8 : 0; if (on && !held) ac.resume().catch(() => {}); else ac.suspend().catch(() => {}); },
  hold(v) { held = v; if (!ac) return; if (held || !on) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); },
  mood(m) { if (m !== mood) { mood = m; beat = 0; } },
  get state() { return ac ? ac.state : 'none'; },
  /** Call every frame: writes the tune a little ahead. */
  tick() {
    if (!ac || !on || held || ac.state !== 'running') return;
    const now = ac.currentTime;
    if (next < now) next = now + 0.05;
    while (next < now + 0.18) { bar(next, beat); const s = 60 / { sneak: 104, home: 96, run: 172, smash: 126 }[mood] / 2; next += beat % 2 ? s * 0.84 : s * 1.16; beat++; }
  },
};

function tone(t, f, { type = 'triangle', len = 0.2, vol = 0.3, to, cut, bus = sfx, hit = 0.004 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + hit); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  let n = o; if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(cut * 0.3, t + len); o.connect(l); n = l; }
  n.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.03);
}
function hiss(t, { len = 0.1, vol = 0.3, f = 2000, q = 1, to, type = 'bandpass', bus = sfx } = {}) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(b).connect(g).connect(bus); s.start(t, Math.random() * 0.8); s.stop(t + len + 0.02);
}

// A creeping bass, a plucked answer, finger snaps. Eight eighths to the bar, four bars round.
const BASS = [[45, 0, 0, 48, 0, 50, 51, 0], [45, 0, 0, 43, 0, 40, 0, 43], [41, 0, 0, 45, 0, 48, 50, 0], [40, 0, 0, 44, 0, 47, 44, 40]];
const PLUCK = [[0, 0, 69, 0, 72, 0, 0, 0], [0, 0, 0, 0, 0, 76, 75, 72], [0, 0, 69, 0, 65, 0, 0, 0], [0, 71, 0, 68, 0, 0, 64, 0]];
const SMASH = [[45, 45, 0, 57, 0, 45, 48, 50], [41, 41, 0, 53, 0, 41, 45, 48], [43, 43, 0, 55, 0, 43, 47, 50], [40, 40, 0, 52, 0, 44, 47, 52]];
function bar(t, i) {
  const b = Math.floor(i / 8) % 4, s = i % 8, B = tunes, run = mood === 'run', big = mood === 'smash';
  const n = (big ? SMASH : BASS)[b][s];
  if (n) tone(t, hz(n), { len: big ? 0.2 : 0.32, vol: 0.75, cut: big ? 900 : 620, type: big ? 'sawtooth' : 'triangle', bus: B });
  if (run && s % 2) tone(t, hz(BASS[b][0]), { len: 0.12, vol: 0.45, cut: 700, bus: B });
  const p = PLUCK[(b + (Math.floor(i / 32) % 2) * 2) % 4][s];
  if (p && mood !== 'home') { tone(t, hz(p), { len: 0.26, vol: 0.3, type: 'square', cut: 1700, bus: B }); if (big) tone(t, hz(p + 12), { len: 0.16, vol: 0.12, bus: B }); }
  if (s === 2 || s === 6) { hiss(t, { len: 0.07, vol: 0.5, f: 2300, q: 3, bus: B }); hiss(t + 0.012, { len: 0.05, vol: 0.3, f: 1500, q: 4, bus: B }); }
  if (mood !== 'home') hiss(t, { len: 0.03, vol: s % 2 ? 0.12 : 0.06, f: 7500, q: 0.8, type: 'highpass', bus: B });
  if ((run || big) && (s === 0 || s === 4)) tone(t, 120, { to: 42, len: 0.13, vol: 0.9, type: 'sine', bus: B });
}

let chain = 0, chainT = 0;
const FX = {
  step: (t) => hiss(t, { len: 0.035, vol: 0.09, f: 900 + Math.random() * 300, q: 2 }),
  hide: (t) => { tone(t, 620, { len: 0.16, vol: 0.2, type: 'square', cut: 2600 }); tone(t, 933, { len: 0.22, vol: 0.13 }); hiss(t, { len: 0.06, vol: 0.35, f: 3000 }); },
  unhide: (t) => { tone(t, 700, { to: 1100, len: 0.08, vol: 0.12 }); },
  spotted: (t) => { tone(t, hz(76), { len: 0.09, vol: 0.22, type: 'square', cut: 3000 }); tone(t + 0.08, hz(82), { len: 0.16, vol: 0.24, type: 'square', cut: 3000 }); },
  burnt: (t) => { tone(t, 500, { to: 130, len: 0.3, vol: 0.3, type: 'sawtooth', cut: 1600 }); hiss(t, { len: 0.2, vol: 0.3, f: 1800 }); },
  bonk: (t) => { tone(t, 330, { to: 90, len: 0.16, vol: 0.5, type: 'sine' }); hiss(t, { len: 0.05, vol: 0.5, f: 1300 }); tone(t + 0.05, 240, { to: 900, len: 0.42, vol: 0.18, type: 'triangle' }); hiss(t + 0.05, { len: 0.3, vol: 0.16, f: 500, to: 2600, q: 5 }); },
  pip: (t) => { chain = t - chainT < 0.7 ? Math.min(chain + 1, 11) : 0; chainT = t; tone(t, hz(76 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][chain]), { len: 0.12, vol: 0.17 }); },
  pick: (t) => { tone(t, 260, { to: 1100, len: 0.1, vol: 0.4, type: 'sine' }); [72, 76, 79, 84].forEach((n, i) => tone(t + 0.08 + i * 0.06, hz(n), { len: 0.22, vol: 0.2 })); hiss(t + 0.05, { len: 0.35, vol: 0.4, f: 240, q: 0.7, type: 'lowpass' }); },
  escape: (t) => { hiss(t, { len: 1.3, vol: 0.9, f: 260, q: 0.6, type: 'lowpass' }); for (let i = 0; i < 4; i++) { tone(t + i * 0.2, hz(81), { len: 0.1, vol: 0.18, type: 'square', cut: 2600 }); tone(t + 0.1 + i * 0.2, hz(76), { len: 0.1, vol: 0.18, type: 'square', cut: 2600 }); } },
  ouch: (t) => tone(t, 900, { to: 400, len: 0.1, vol: 0.3, type: 'square', cut: 2800 }),
  caught: (t) => { hiss(t, { len: 0.4, vol: 0.9, f: 900, to: 180, q: 0.8 }); tone(t, 190, { to: 55, len: 0.4, vol: 0.5, type: 'sawtooth', cut: 800 }); tone(t + 0.12, hz(58), { len: 0.18, vol: 0.2, type: 'square', cut: 900 }); tone(t + 0.32, hz(52), { len: 0.4, vol: 0.2, type: 'square', cut: 800 }); },
  lift: (t) => { tone(t, 180, { to: 1300, len: 0.7, vol: 0.24, type: 'sine' }); hiss(t, { len: 0.7, vol: 0.25, f: 400, to: 4000 }); },
  slice: (t) => { hiss(t, { len: 0.1, vol: 0.5, f: 1100 + Math.random() * 900, to: 380, q: 1.2 }); tone(t, 210 + Math.random() * 60, { to: 80, len: 0.09, vol: 0.3, type: 'sine' }); },
  pop: (t) => { tone(t, 300 + Math.random() * 260, { to: 1000, len: 0.07, vol: 0.2, type: 'sine' }); hiss(t, { len: 0.06, vol: 0.32, f: 2000, to: 700 }); },
  knock: (t) => { tone(t, 150, { to: 70, len: 0.2, vol: 0.6, type: 'sine' }); tone(t, 640, { len: 0.12, vol: 0.2, type: 'square', cut: 2200 }); },
  core: (t) => { hiss(t, { len: 1.1, vol: 1, f: 1600, to: 110, q: 0.5, type: 'lowpass' }); [60, 67, 72, 76, 79, 84].forEach((n, i) => tone(t + i * 0.045, hz(n), { len: 0.7, vol: 0.18 })); },
  boom: (t) => { hiss(t, { len: 0.5, vol: 0.9, f: 1300, to: 90, q: 0.5, type: 'lowpass' }); tone(t, 130, { to: 34, len: 0.35, vol: 0.7, type: 'sine' }); },
  throw: (t) => tone(t, 900, { to: 260, len: 0.42, vol: 0.12, type: 'sine' }),
  plant: (t) => tone(t, 520, { to: 700, len: 0.07, vol: 0.2 }),
  star: (t) => { tone(t, hz(79), { len: 0.3, vol: 0.2 }); tone(t + 0.05, hz(86), { len: 0.4, vol: 0.16 }); },
  slap: (t) => { hiss(t, { len: 0.07, vol: 0.7, f: 900, q: 0.8 }); tone(t, 160, { to: 80, len: 0.1, vol: 0.5, type: 'sine' }); },
  buy: (t) => [72, 79, 84, 91].forEach((n, i) => tone(t + i * 0.05, hz(n), { len: 0.18, vol: 0.18 })),
  tap: (t) => tone(t, 500, { to: 640, len: 0.05, vol: 0.14 }),
  no: (t) => { tone(t, 220, { len: 0.1, vol: 0.2, type: 'square', cut: 900 }); tone(t + 0.1, 180, { len: 0.14, vol: 0.2, type: 'square', cut: 800 }); },
  grow: (t) => tone(t, 200, { to: 900, len: 0.6, vol: 0.2, type: 'sine' }),
};
const lastAt = {};
export function play(name) {
  if (!ac || !on || held || ac.state !== 'running') return;
  const t = ac.currentTime;
  if (t - (lastAt[name] || 0) < 0.028) return;               // many pieces at once make one sound
  lastAt[name] = t;
  FX[name]?.(t);
}
