// Sound made in code. The music starts with almost nothing and gains a player for every two things on the scooter.
let ac, out, sfx, band, noise, on = true, held = false, next = 0, beat = 0, layers = 0, motor, veil, tight = 0;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export const sound = {
  wake() {
    if (!ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return; ac = new AC();
      const press = ac.createDynamicsCompressor(); press.threshold.value = -16; out = ac.createGain(); out.gain.value = on ? 0.8 : 0; press.connect(out).connect(ac.destination);
      sfx = ac.createGain(); sfx.gain.value = 0.95; sfx.connect(press); band = ac.createGain(); band.gain.value = 0.42; veil = ac.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 18000; band.connect(veil).connect(press);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 46; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; l.frequency.value = 23; l.type = 'square'; lg.gain.value = 0.4; const am = ac.createGain(); am.gain.value = 0.6; l.connect(lg).connect(am.gain); o.connect(f).connect(am).connect(g).connect(sfx); o.start(); l.start(); motor = { o, l, g };
    }
    if (on && !held && ac.state !== 'running') ac.resume().catch(() => {});
  },
  enable(v) { on = v; if (!ac) return; out.gain.value = on ? 0.8 : 0; if (on && !held) ac.resume().catch(() => {}); else ac.suspend().catch(() => {}); },
  hold(v) { held = v; if (!ac) return; if (held || !on) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); },
  size(n) { layers = n ? Math.min(8, 1 + Math.floor(n / 2)) : 0; },
  /** While the tower tips, the music goes under water. */
  tense(v) { if (!veil || v === tight || ac.state !== 'running') return; tight = v; veil.frequency.setTargetAtTime(v ? 380 : 18000, ac.currentTime, v ? 0.05 : 0.12); },
  engine(speed, load) { if (!motor || ac.state !== 'running') return; const t = ac.currentTime; motor.g.gain.setTargetAtTime(speed > 0.5 ? 0.085 : 0.03, t, 0.1); motor.o.frequency.setTargetAtTime(38 + speed * 2.4 - load * 0.7, t, 0.08); motor.l.frequency.setTargetAtTime(12 + speed * 1.3, t, 0.08); },
  tick() { if (!ac || !on || held || ac.state !== 'running') return; const now = ac.currentTime; if (next < now) next = now + 0.05; while (next < now + 0.2) { step(next, beat++); next += 60 / 118 / 4; } },
};
function tone(t, f, { type = 'sine', len = 0.2, vol = 0.3, to, cut, bus = sfx, hit = 0.003 } = {}) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + hit); g.gain.exponentialRampToValueAtTime(0.0001, t + len); let n = o; if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); n = l; } n.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.03); }
function hiss(t, { len = 0.1, vol = 0.3, f = 2000, q = 1, to, type = 'bandpass', bus = sfx } = {}) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(bus); s.start(t, Math.random() * 0.8); s.stop(t + len + 0.02); }
// Bamboo sticks: a bright knock with a short ring. Five notes only, two hands that lock into each other.
const bamboo = (t, n, vol) => { tone(t, hz(n), { type: 'triangle', len: 0.22, vol, bus: band }); tone(t, hz(n) * 2.76, { len: 0.05, vol: vol * 0.5, bus: band }); };
const S = [62, 64, 65, 69, 70, 74, 76, 77, 81];
const HIGH = [[5, -1, 4, 5, -1, 6, 5, -1, 4, -1, 3, 4, -1, 5, 4, 3], [2, -1, 3, 4, -1, 3, 2, -1, 3, -1, 4, 5, -1, 6, 5, 4]], LOW = [38, 0, 0, 38, 0, 0, 41, 0, 38, 0, 0, 45, 0, 43, 41, 0], LOW2 = [34, 0, 0, 34, 0, 0, 38, 0, 33, 0, 0, 33, 0, 36, 33, 0];
function step(t, i) {
  const s = i % 16, bar = Math.floor(i / 16) % 4, b = band, a = HIGH[bar >> 1], n = a[s];
  if (layers > 0 && s % 4 === 2) hiss(t, { len: 0.04, vol: 0.22, f: 7000, type: 'highpass', bus: b });
  if (layers > 1 && n >= 0) bamboo(t, S[n], 0.34);
  if (layers > 2 && n < 0) bamboo(t, S[a[(s + 15) % 16] >= 0 ? a[(s + 15) % 16] + 1 : 3] || 69, 0.26);
  if (layers > 3) { const l = (bar < 2 ? LOW : LOW2)[s]; if (l) tone(t, hz(l), { type: 'triangle', len: 0.3, vol: 0.75, cut: 520, bus: b }); }
  if (layers > 4) { if ([0, 6, 10].includes(s)) tone(t, 150, { to: 62, len: 0.16, vol: 0.7, bus: b }); if ([3, 7, 11, 14, 15].includes(s)) { tone(t, 420, { to: 300, len: 0.07, vol: 0.32, bus: b }); hiss(t, { len: 0.03, vol: 0.18, f: 1800, bus: b }); } }
  if (layers > 5 && s % 2 === 0 && n >= 0) tone(t, hz(S[n] + 12), { type: 'square', len: 0.14, vol: 0.09, cut: 3200, bus: b });
  if (layers > 6 && s === 0) tone(t, hz(bar % 2 ? 45 : 38), { len: 1.6, vol: 0.4, bus: b });
  if (layers > 7 && (s === 4 || s === 12)) hiss(t, { len: 0.1, vol: 0.4, f: 1900, q: 0.7, bus: b });
}
const FX = {
  toss: (t) => tone(t, 300, { to: 900, len: 0.24, vol: 0.13 }),
  land: (t) => { tone(t, 170, { to: 60, len: 0.18, vol: 0.7 }); hiss(t, { len: 0.08, vol: 0.4, f: 700 }); [74, 77, 81].forEach((n, i) => tone(t + 0.04 + i * 0.05, hz(n), { type: 'triangle', len: 0.16, vol: 0.17 })); },
  hole: (t) => { tone(t, 110, { to: 45, len: 0.16, vol: 0.8 }); hiss(t, { len: 0.1, vol: 0.5, f: 500 }); },
  bump: (t) => { hiss(t, { len: 0.25, vol: 0.5, f: 2600, to: 900 }); tone(t + 0.05, 392, { type: 'square', len: 0.12, vol: 0.16, cut: 1800 }); tone(t + 0.05, 494, { type: 'square', len: 0.12, vol: 0.14, cut: 1800 }); },
  creak: (t, k = 0.7) => { tone(t, 120 + k * 230, { type: 'sawtooth', to: 170 + k * 300, len: 0.13, vol: 0.05 + k * 0.08, cut: 1000 }); },
  teeter: (t) => { tone(t, 330, { type: 'triangle', to: 165, len: 0.5, vol: 0.3 }); hiss(t, { len: 0.4, vol: 0.2, f: 900, to: 300 }); },
  great: (t, g = 2) => { [69, 74, 77, 81, 86, 89, 93].slice(0, g > 2 ? 7 : 4).forEach((n, i) => tone(t + i * 0.055, hz(n), { type: 'triangle', len: 0.3, vol: 0.26 })); hiss(t, { len: g > 2 ? 0.9 : 0.4, vol: 0.28, f: 3000, to: 1400, q: 0.6 }); tone(t, 140, { to: 60, len: 0.2, vol: 0.7 }); },
  slide: (t) => tone(t, 760, { to: 210, len: 0.4, vol: 0.16 }),
  phew: (t) => { hiss(t, { len: 0.35, vol: 0.2, f: 2600, to: 800 }); [76, 81].forEach((n, i) => tone(t + i * 0.08, hz(n), { type: 'triangle', len: 0.2, vol: 0.2 })); },
  fall: (t) => { tone(t, 700, { to: 160, len: 0.5, vol: 0.2, type: 'triangle' }); [0.28, 0.42, 0.5, 0.64].forEach((d, i) => { hiss(t + d, { len: 0.12, vol: 0.5, f: 1400 - i * 200 }); tone(t + d, 240 - i * 30, { to: 80, len: 0.1, vol: 0.35 }); }); },
  flap: (t) => { for (let i = 0; i < 7; i++) hiss(t + i * 0.05, { len: 0.04, vol: 0.35, f: 1000 + i * 90 }); [0, 0.1, 0.22].forEach((d) => tone(t + d, 700, { type: 'sawtooth', to: 1000, len: 0.08, vol: 0.12, cut: 2600 })); },
  honk: (t) => { for (const d of [0, 0.17]) { tone(t + d, 440, { type: 'square', len: 0.13, vol: 0.22, cut: 2400 }); tone(t + d, 554, { type: 'square', len: 0.13, vol: 0.2, cut: 2400 }); } },
  caught: (t) => [0, 0.09, 0.18].forEach((d, i) => tone(t + d, 760 + i * 130, { type: 'triangle', to: 1200 + i * 130, len: 0.08, vol: 0.24 })),
  jump: (t) => tone(t, 180, { to: 620, len: 0.4, vol: 0.22, type: 'triangle' }), down: (t) => { tone(t, 130, { to: 48, len: 0.2, vol: 0.8 }); hiss(t, { len: 0.14, vol: 0.5, f: 800 }); },
  splash: (t) => hiss(t, { len: 0.7, vol: 0.5, f: 900, to: 3000, q: 0.6 }), wind: (t) => hiss(t, { len: 2.4, vol: 0.35, f: 400, to: 1100, q: 1.4 }), snag: (t) => { tone(t, 900, { to: 300, len: 0.25, vol: 0.25, type: 'triangle' }); },
  boom: (t) => { tone(t, 700, { to: 1500, len: 0.12, vol: 0.05 }); hiss(t + 0.08, { len: 0.5, vol: 0.28, f: 900, to: 200, q: 0.5 }); for (let i = 0; i < 5; i++) hiss(t + 0.2 + i * 0.05, { len: 0.03, vol: 0.12, f: 5000 }); },
  crash: (t) => { tone(t, 900, { to: 120, len: 0.7, vol: 0.22, type: 'triangle' }); for (let i = 0; i < 12; i++) { const d = 0.35 + i * 0.075 + Math.random() * 0.05; hiss(t + d, { len: 0.12, vol: 0.45, f: 500 + Math.random() * 1800 }); tone(t + d, 90 + Math.random() * 220, { to: 60, len: 0.12, vol: 0.35 }); } [62, 57, 53, 50].forEach((n, i) => tone(t + 1.25 + i * 0.16, hz(n), { type: 'triangle', len: 0.3, vol: 0.24 })); },
  pile: (t) => { for (let i = 0; i < 14; i++) tone(t + i * 0.085, hz(62 + [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24, 26, 27, 31][i]), { type: 'triangle', len: 0.2, vol: 0.2 }); },
  place: (t) => [62, 69, 74, 77, 81, 86].forEach((n, i) => { tone(t + i * 0.08, hz(n), { type: 'triangle', len: 0.45, vol: 0.2 }); tone(t + i * 0.08, hz(n - 12), { type: 'triangle', len: 0.4, vol: 0.12 }); }),
  open: (t) => { [74, 77, 81, 86, 89, 93].forEach((n, i) => tone(t + i * 0.06, hz(n), { type: 'square', len: 0.22, vol: 0.09, cut: 3600 })); hiss(t + 0.3, { len: 0.5, vol: 0.18, f: 6000, type: 'highpass' }); },
  count: (t) => tone(t, hz(81), { type: 'triangle', len: 0.05, vol: 0.14 }), steal: (t) => [0, 0.09, 0.18, 0.27].forEach((d, i) => tone(t + d, 900 + (i % 2) * 300, { type: 'triangle', to: 1300, len: 0.07, vol: 0.2 })), blast: (t) => { hiss(t, { len: 0.6, vol: 0.8, f: 1500, to: 120, q: 0.5, type: 'lowpass' }); for (let i = 0; i < 7; i++) hiss(t + 0.15 + i * 0.06, { len: 0.04, vol: 0.2, f: 5200 }); },
  beam: (t) => { for (let i = 0; i < 9; i++) tone(t + i * 0.07, 500 + (i % 2) * 260, { type: 'sine', to: 700, len: 0.09, vol: 0.18 }); }, stomp: (t) => { tone(t, 120, { to: 34, len: 0.35, vol: 1 }); hiss(t, { len: 0.2, vol: 0.6, f: 300, type: 'lowpass' }); },
  spring: (t) => { for (let i = 0; i < 5; i++) tone(t + i * 0.07, 260 + i * 60, { type: 'triangle', to: 560 + i * 70, len: 0.09, vol: 0.22 }); }, jet: (t) => { hiss(t, { len: 5, vol: 0.4, f: 700, q: 0.5 }); tone(t, 90, { type: 'sawtooth', to: 260, len: 0.9, vol: 0.22, cut: 700 }); },
  taller: (t) => [69, 74, 77, 81, 86].forEach((n, i) => tone(t + i * 0.07, hz(n), { type: 'triangle', len: 0.3, vol: 0.24 })),
  guest: (t) => { tone(t, hz(77), { len: 0.1, vol: 0.18, type: 'triangle' }); tone(t + 0.08, hz(81), { len: 0.14, vol: 0.18, type: 'triangle' }); },
  settle: (t, k = 0) => { tone(t, 150, { to: 62, len: 0.14, vol: 0.6 }); tone(t, hz(S[k % 9] + 12), { type: 'triangle', len: 0.3, vol: 0.26 }); }, tap: (t) => tone(t, 500, { to: 700, len: 0.06, vol: 0.18 }),
};
const last = {};
export function play(name, k) { if (!ac || !on || held || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[name] || 0) < 0.05) return; last[name] = t; FX[name]?.(t, k); }
