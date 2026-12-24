// Rain, drips and thunder, all synthesised. Nothing plays until the listener asks for it.
export class Weather {
  constructor() { this.on = false; this.level = .6; }
  async toggle(level) {
    if (!this.ac) { try { this.build(); } catch { return false; } }
    this.on = !this.on; this.level = level; if (this.on) await this.ac.resume(); this.rain(level); this.master.gain.setTargetAtTime(this.on ? .8 : 0, this.ac.currentTime, .4); return this.on;
  }
  noise(sec, brown) { const n = this.ac.sampleRate * sec, b = this.ac.createBuffer(2, n, this.ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = brown ? (l + .02 * w) / 1.02 : w; d[i] = brown ? l * 3.5 : w; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } } return b; }
  loop(buf, type, f, q, g) { const s = this.ac.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration - .1; const b = this.ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const a = this.ac.createGain(); a.gain.value = g; s.connect(b).connect(a).connect(this.master); s.start(); return { b, a }; }
  build() {
    const A = this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.master = A.createGain(); this.master.gain.value = 0; const c = A.createDynamicsCompressor(); this.master.connect(c).connect(A.destination);
    this.white = this.noise(4); this.brown = this.noise(6, true);
    this.hiss = this.loop(this.white, 'highpass', 5200, .3, .02); this.body = this.loop(this.white, 'bandpass', 1300, .35, .05); this.rumble = this.loop(this.brown, 'lowpass', 260, .4, .25);
    const tick = () => { if (this.on) { const n = 1 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) this.drip(Math.random() * .3); } setTimeout(tick, 90 + Math.random() * 260); }; tick();
  }
  rain(v) { this.level = v; if (!this.ac) return; const t = this.ac.currentTime; this.hiss.a.gain.setTargetAtTime(.010 + .040 * v, t, .3); this.body.a.gain.setTargetAtTime(.025 + .085 * v, t, .3); this.rumble.a.gain.setTargetAtTime(.10 + .35 * v, t, .3); }
  drip(at) { const A = this.ac, t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner(), f = 700 + Math.random() * 1900; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + .05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.012 + .022 * Math.random(), t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .09); p.pan.value = Math.random() * 1.6 - .8; o.connect(g).connect(p).connect(this.master); o.start(t); o.stop(t + .1); }
  thunder(delay) { if (!this.ac || !this.on) return; const A = this.ac, t = A.currentTime + delay, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.brown; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(70, t + 4.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(2.2, t + .06); g.gain.exponentialRampToValueAtTime(.7, t + .7); g.gain.linearRampToValueAtTime(1.3, t + 1.1); g.gain.exponentialRampToValueAtTime(.001, t + 6); s.connect(f).connect(g).connect(this.master); s.start(t, Math.random() * 3); s.stop(t + 6.1); }
}
