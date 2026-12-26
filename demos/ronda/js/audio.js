// Ronda: every sound, made on the spot with WebAudio. No files.
// createAudio() is safe anywhere: with no AudioContext, or a blocked one, every call quietly does nothing.
// createAudio({ context }) uses a context you already have (an OfflineAudioContext renders cues for testing).

const TRIM = { // final balance, set by measuring (see dev-room.html)
  knock: 0.479, pick: 1.349, send: 0.861, door: 0.525, sleep: 0.285, giggle: 0.676, wail: 0.624, relight: 0.684, twist: 0.525, moon: 0.474, over: 0.376,
  gorden: 1.273, remah: 3.846, kipas: 0.661, potret: 0.408, payung: 0.75, bantal: 0.862, laci: 0.794, akar: 1.349, bed: 0.209,
};

function dice(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createAudio({ context = null } = {}) {
  let ctx = null, out = null, bed = null, bedTarget = null, sfx = null, air = null, hiss = null;
  let muted = false, wantNight = false, clock = 0.15, timer = 0, unlockedAt = 0, seedN = 7;
  const offline = !!context && typeof context.startRendering === 'function';
  const last = {};
  let rnd = dice(20261);

  function build(c) {
    ctx = c;
    const lim = ctx.createDynamicsCompressor(); // the ceiling: nothing gets past it loud
    lim.threshold.value = -9; lim.knee.value = 4; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.14;
    out = ctx.createGain(); out.gain.value = muted ? 0 : 1;
    sfx = ctx.createGain(); sfx.gain.value = 0.9;
    air = ctx.createConvolver(); air.normalize = false; air.buffer = roomEcho();
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    sfx.connect(lim); sfx.connect(air); air.connect(wet); wet.connect(lim);
    // The browser's compressor adds about 5 dB of its own make-up gain; take it off again.
    const level = ctx.createGain(); level.gain.value = 0.555;
    lim.connect(level); level.connect(out); out.connect(ctx.destination);
    bedTarget = lim;
    hiss = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const d = hiss.getChannelData(0), r = dice(99);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  }
  // A small wooden room: a few early taps, then half a second of dull tail.
  function roomEcho() {
    const n = Math.floor(ctx.sampleRate * 0.55), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), r = dice(5 + ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / ctx.sampleRate, k = 0.32 * Math.exp(-t * 3) + 0.03;
        lp += ((r() * 2 - 1) - lp) * k;
        d[i] = lp * Math.exp(-t * 11) * 0.12 * Math.min(1, t / 0.004) * Math.min(1, (n - i) / 400);
      }
      for (const [ms, a] of [[11 + ch * 4, 0.12], [19 + ch * 3, 0.08], [31 - ch * 5, 0.05]]) d[Math.floor(ctx.sampleRate * ms / 1000)] += a;
    }
    return b;
  }

  // ---------- small tools ----------
  const live = new Set();
  let nightly = null; // set while the night is writing its own notes
  function keep(src, nodes, stopAt) {
    const v = { src, nodes, bed: nightly };
    live.add(v);
    src.onended = () => { live.delete(v); for (const n of nodes) { try { n.disconnect(); } catch { /* already gone */ } } };
    src.stop(stopAt);
  }
  function env(param, t, a, peak, d, hold = 0) { // starts and ends on true zero, so nothing clicks
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + a);
    if (hold) param.setValueAtTime(peak, t + a + hold);
    param.setTargetAtTime(0, t + a + hold, d / 4.5);
    param.setValueAtTime(peak * Math.exp(-4.5 * 1.25), t + a + hold + d * 1.25);
    param.linearRampToValueAtTime(0, t + a + hold + d * 1.25 + 0.008);
    return t + a + hold + d * 1.25 + 0.02;
  }
  function pan(x, to) {
    if (!x || !ctx.createStereoPanner) return to;
    const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(to);
    return p;
  }
  function tone(t, f, { to = f, glide = 0.05, type = 'sine', a = 0.002, d = 0.2, hold = 0, v = 0.2, p = 0, dest = sfx, lp = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(), end = pan(p, dest), nodes = [o, g];
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + glide);
    if (lp) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; o.connect(q); q.connect(g); nodes.push(q); } else o.connect(g);
    g.connect(end); if (end !== dest) nodes.push(end);
    const stop = env(g.gain, t, a, v, d, hold);
    o.start(t); keep(o, nodes, stop);
    return o;
  }
  // sweep: [[seconds, hertz], ...]
  function noise(t, { type = 'bandpass', f = 1000, sweep = null, q = 1, a = 0.003, d = 0.1, hold = 0, v = 0.2, p = 0, dest = sfx } = {}) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), end = pan(p, dest), nodes = [s, b, g];
    s.buffer = hiss; s.loop = true;
    b.type = type; b.Q.value = q; b.frequency.setValueAtTime(sweep ? sweep[0][1] : f, t);
    if (sweep) for (const [dt, hz] of sweep.slice(1)) b.frequency.exponentialRampToValueAtTime(hz, t + dt);
    s.connect(b); b.connect(g); g.connect(end); if (end !== dest) nodes.push(end);
    const stop = env(g.gain, t, a, v, d, hold);
    s.start(t, rnd() * 1.5); keep(s, nodes, stop);
    return g;
  }
  // A struck piece of wood: a few modes that die at their own speeds, and the touch of the stick.
  function wood(t, f, { v = 0.3, ring = 1, p = 0, touch = 0.5, dest = sfx, modes = [[1, 1, 0.16], [2.42, 0.34, 0.07], [4.1, 0.13, 0.035]] } = {}) {
    for (const [m, amp, d] of modes) tone(t, f * m * 1.05, { to: f * m, glide: 0.018, a: 0.0015, d: d * ring, v: v * amp, p, dest });
    if (touch) noise(t, { f: Math.min(2600, f * 5), q: 0.9, a: 0.001, d: 0.012, v: v * touch, p, dest });
  }
  // Plucked bamboo tube. Two tubes a hair apart, so the note breathes.
  function bamboo(t, f, { v = 0.12, p = 0, dest = sfx, long = 1 } = {}) {
    tone(t, f, { a: 0.003, d: 0.85 * long, v: v * 0.62, p, dest });
    tone(t, f + 2.2, { a: 0.003, d: 0.7 * long, v: v * 0.42, p: -p, dest });
    tone(t, f * 2.98, { a: 0.0015, d: 0.09, v: v * 0.2, p, dest });
    noise(t, { f: f * 2.4, q: 1.6, a: 0.001, d: 0.016, v: v * 0.55, p, dest });
  }
  // A throat: a buzzy source through moving formants. path/formants: [[seconds, value], ...]
  function voice(t, { pitch, forms, dur, v = 0.2, type = 'sawtooth', vib = 0, vibHz = 6, a = 0.02, rel = 0.06, breath = 0, top = 3200, p = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), end = pan(p, sfx), nodes = [o, g, lp];
    if (end !== sfx) nodes.push(end);
    o.type = type; o.frequency.setValueAtTime(pitch[0][1], t);
    for (const [dt, hz] of pitch.slice(1)) o.frequency.exponentialRampToValueAtTime(hz, t + dt);
    lp.type = 'lowpass'; lp.frequency.value = top; lp.Q.value = 0.3;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, dur - rel)); g.gain.linearRampToValueAtTime(0, t + dur);
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vibHz; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(vib, t + dur * 0.5); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.02); nodes.push(l, lg); }
    let br = null;
    if (breath) { br = ctx.createBufferSource(); const bg = ctx.createGain(); br.buffer = hiss; br.loop = true; bg.gain.value = breath; br.connect(bg); br.start(t, rnd()); br.stop(t + dur + 0.02); nodes.push(br, bg); br = bg; }
    for (const [amp, q, track] of forms) {
      const f = ctx.createBiquadFilter(), fg = ctx.createGain();
      f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(track[0][1], t); fg.gain.value = amp;
      for (const [dt, hz] of track.slice(1)) f.frequency.linearRampToValueAtTime(hz, t + dt);
      o.connect(f); if (br) br.connect(f); f.connect(fg); fg.connect(lp); nodes.push(f, fg);
    }
    lp.connect(g); g.connect(end);
    o.start(t); keep(o, nodes, t + dur + 0.02);
  }

  // ---------- cues ----------
  const HI = 372, LO = 296; // the two lips of the slit drum
  function drum(t, f, v = 0.4) {
    wood(t, f, { v, ring: 1.15, touch: 0.3, modes: [[1, 1, 0.17], [1.52, 0.3, 0.09], [2.71, 0.24, 0.05], [4.4, 0.07, 0.025]] });
    tone(t, 156, { to: 138, glide: 0.06, a: 0.003, d: 0.12, v: v * 0.5 }); // the hollow inside
  }
  const cues = {
    knock(t) { drum(t, HI, 0.36); drum(t + 0.17, LO, 0.4); drum(t + 0.5, HI, 0.34); drum(t + 0.645, HI, 0.36); drum(t + 0.79, LO, 0.42); return 1.1; },
    pick(t) { wood(t, 640, { v: 0.16, ring: 0.6, touch: 0.25 }); return 0.12; },
    send(t) { // off down the stairs
      [[0, 420], [0.09, 500], [0.18, 440], [0.27, 560]].forEach(([d, f], i) => wood(t + d, f, { v: 0.2 - i * 0.03, ring: 0.7, p: i * 0.12, touch: 0.3 }));
      noise(t, { sweep: [[0, 420], [0.2, 1300], [0.36, 700]], q: 0.8, a: 0.12, d: 0.2, v: 0.05 });
      return 0.5;
    },
    door(t) {
      voice(t, { pitch: [[0, 58], [0.12, 84], [0.24, 70], [0.36, 96]], forms: [[1, 9, [[0, 720], [0.36, 1080]]], [0.5, 9, [[0, 1500], [0.36, 1900]]]], dur: 0.38, v: 0.32, a: 0.05, rel: 0.1, top: 2400 });
      wood(t + 0.42, 268, { v: 0.24, ring: 0.7, touch: 0.6 });
      return 0.6;
    },
    sleep(t) { // three notes down, and a long breath out
      bamboo(t, 587.3, { v: 0.2 }); bamboo(t + 0.2, 493.9, { v: 0.18 }); bamboo(t + 0.44, 392, { v: 0.22, long: 1.4 });
      noise(t + 0.5, { type: 'lowpass', sweep: [[0, 700], [0.7, 320]], q: 0.4, a: 0.22, d: 0.5, v: 0.07 });
      return 1.5;
    },
    giggle(t) {
      [[0, 470], [0.12, 520], [0.24, 590], [0.35, 540], [0.45, 640], [0.56, 500]].forEach(([d, f], i) => voice(t + d, {
        pitch: [[0, f * 0.9], [0.03, f * 1.12], [0.085, f * 0.84]], forms: [[1, 5, [[0, 420], [0.04, 520]]], [0.55, 8, [[0, 2200], [0.04, 2450]]]], dur: 0.09, v: i === 4 ? 0.42 : 0.34, a: 0.014, rel: 0.035, breath: 0.16, top: 3400,
      }));
      return 0.75;
    },
    wail(t) { // waaaAAAH, with a wobble and a silly slide at the end
      voice(t, { pitch: [[0, 300], [0.16, 560], [0.5, 640], [0.95, 600], [1.25, 250]], forms: [[0.95, 4.5, [[0, 330], [0.18, 880], [1, 860], [1.25, 420]]], [0.6, 6, [[0, 720], [0.18, 1380], [1, 1320], [1.25, 760]]], [0.16, 8, [[0, 2300], [1.25, 2500]]]], dur: 1.27, v: 0.5, vib: 34, vibHz: 7, a: 0.05, rel: 0.16, breath: 0.05, top: 2700 });
      return 1.4;
    },
    relight(t) { // a match, then a small warm rise
      noise(t, { type: 'highpass', f: 2600, q: 0.5, a: 0.012, d: 0.16, v: 0.05 });
      bamboo(t + 0.1, 440, { v: 0.12, long: 0.7 }); bamboo(t + 0.2, 587.3, { v: 0.13, long: 0.8 });
      return 0.8;
    },
    twist(t) { // hm? two knocks that end on a question
      wood(t, 330, { v: 0.24, ring: 0.9 }); bamboo(t + 0.15, 392, { v: 0.15, long: 0.5 }); bamboo(t + 0.3, 554.4, { v: 0.18, long: 0.9 });
      return 0.9;
    },
    moon(t) { [[0, 587.3], [0.11, 784], [0.22, 1174.7]].forEach(([d, f], i) => bamboo(t + d, f, { v: 0.15 + i * 0.02, long: 1 + i * 0.3, p: (i - 1) * 0.2 })); return 1.4; },
    over(t) { // first light: two slow knocks and a chord that opens
      drum(t, LO, 0.26); drum(t + 0.42, LO, 0.24);
      [[0.8, 196], [0.92, 293.7], [1.04, 392], [1.2, 493.9], [1.42, 587.3]].forEach(([d, f], i) => bamboo(t + d, f, { v: 0.15, long: 1.9, p: (i - 2) * 0.12 }));
      return 3.2;
    },
  };

  const boos = {
    gorden(t) { // rings along the rail, then the whole cloth
      for (let i = 0, d = 0; i < 9; i++) { const f = 1500 + rnd() * 900; tone(t + d, f, { d: 0.034, v: 0.085, p: -0.4 + i * 0.1 }); noise(t + d, { f: f * 1.3, q: 3, d: 0.016, v: 0.24, p: -0.4 + i * 0.1 }); d += 0.062 - i * 0.004; }
      noise(t + 0.16, { sweep: [[0, 260], [0.26, 1500], [0.62, 340]], q: 0.8, a: 0.2, d: 0.4, v: 0.27 });
      return 0.9;
    },
    remah(t) { // a lot of very small feet, and one crunch
      for (let i = 0; i < 44; i++) { const u = i / 44, d = 0.72 * u ** 0.75 + rnd() * 0.02; noise(t + d, { f: 1900 + rnd() * 2600, q: 2.4, a: 0.001, d: 0.007 + rnd() * 0.008, v: 0.1 + u * 0.16 * rnd() + 0.03, p: -0.7 + u * 1.2 + rnd() * 0.2 }); }
      for (let i = 0; i < 6; i++) noise(t + 0.78 + i * 0.013, { f: 900 + rnd() * 900, q: 1.4, d: 0.022, v: 0.2 });
      return 0.95;
    },
    kipas(t) { // the clatter winds up, and the blades catch the cage
      for (let i = 0, d = 0, s = 0.15; d < 0.95; i++) { noise(t + d, { f: 620 + (i % 3) * 170, q: 2.2, d: 0.034, v: 0.46 }); if (i % 3 === 0) wood(t + d, 540, { v: 0.2, ring: 0.35, touch: 0.2 }); d += s; s = Math.max(0.03, s * 0.87); }
      tone(t, 44, { to: 118, glide: 0.95, type: 'triangle', a: 0.2, hold: 0.6, d: 0.2, v: 0.06, lp: 700 });
      tone(t, 132, { to: 354, glide: 0.95, type: 'triangle', a: 0.3, hold: 0.5, d: 0.2, v: 0.035, lp: 900 });
      noise(t + 0.1, { sweep: [[0, 220], [0.8, 900], [1.05, 500]], q: 0.7, a: 0.7, d: 0.24, v: 0.2 });
      wood(t + 1.0, 330, { v: 0.2, ring: 0.6 });
      return 1.2;
    },
    potret(t) { // ahem. Hmm.
      const ah = [[1, 5, [[0, 480], [0.2, 620]]], [0.5, 6, [[0, 1050], [0.2, 1150]]]];
      voice(t, { pitch: [[0, 74], [0.05, 58], [0.1, 80], [0.17, 62]], forms: ah, dur: 0.18, v: 0.6, a: 0.02, rel: 0.05, breath: 0.6, top: 1900 });
      voice(t + 0.23, { pitch: [[0, 92], [0.06, 70], [0.13, 104], [0.24, 84]], forms: ah, dur: 0.26, v: 0.72, a: 0.015, rel: 0.08, breath: 0.5, top: 1900 });
      voice(t + 0.62, { pitch: [[0, 138], [0.12, 146], [0.42, 98]], forms: [[1.1, 3, [[0, 260], [0.42, 230]]], [0.22, 6, [[0, 1000], [0.42, 900]]]], dur: 0.44, v: 0.5, a: 0.05, rel: 0.14, top: 1300 });
      return 1.15;
    },
    payung(t) { // FWOP
      noise(t, { sweep: [[0, 240], [0.05, 2300], [0.2, 420]], type: 'lowpass', q: 0.7, a: 0.028, d: 0.17, v: 0.62 });
      noise(t + 0.01, { f: 760, q: 1.1, a: 0.02, d: 0.09, v: 0.5 });
      tone(t + 0.012, 210, { to: 82, glide: 0.09, a: 0.006, d: 0.15, v: 0.3 });
      for (let i = 0; i < 5; i++) wood(t + 0.05 + i * 0.024, 900 + i * 60, { v: 0.09, ring: 0.3, p: -0.4 + i * 0.2 });
      [[0.24, 0.26], [0.36, 0.18], [0.49, 0.11]].forEach(([d, v]) => noise(t + d, { type: 'lowpass', f: 800, q: 0.5, a: 0.02, d: 0.06, v }));
      return 0.7;
    },
    bantal(t) { // pfff, and it is a little embarrassed about the squeak
      tone(t, 150, { to: 88, glide: 0.1, a: 0.006, d: 0.14, v: 0.24 });
      noise(t, { type: 'lowpass', sweep: [[0, 1200], [0.3, 380]], q: 0.4, a: 0.014, d: 0.3, v: 0.46 });
      tone(t + 0.36, 1180, { to: 1760, glide: 0.06, a: 0.012, d: 0.07, v: 0.055 }); tone(t + 0.45, 1500, { to: 1240, glide: 0.05, a: 0.01, d: 0.05, v: 0.035 });
      return 0.65;
    },
    laci(t) { // open, shut, open-shut, SHUT
      [[0, 262, 0.26], [0.22, 318, 0.22], [0.34, 236, 0.28], [0.6, 186, 0.4]].forEach(([d, f, v], i) => {
        noise(t + d, { sweep: [[0, 260], [0.07, 620]], q: 1.2, a: 0.05, d: 0.03, v: v * 0.4, p: i % 2 ? 0.25 : -0.25 });
        wood(t + d + 0.08, f, { v, ring: 0.8, touch: 0.7, p: i % 2 ? 0.25 : -0.25, modes: [[1, 1, 0.13], [2.3, 0.62, 0.07], [3.9, 0.26, 0.035]] });
      });
      for (let i = 0; i < 6; i++) tone(t + 0.71 + i * 0.028 + rnd() * 0.01, 1500 + rnd() * 900, { d: 0.02, v: 0.03 - i * 0.003 });
      return 0.95;
    },
    akar(t) { // leaves first, then the pot follows
      for (let i = 0; i < 26; i++) { const u = i / 26, sw = Math.sin(u * Math.PI * 2.6) ** 2; noise(t + u * 0.8 + rnd() * 0.02, { type: 'bandpass', f: 2300 + rnd() * 1900, q: 0.8, a: 0.008, d: 0.03, v: 0.03 + sw * 0.13, p: rnd() * 0.8 - 0.4 }); }
      for (let i = 0; i < 17; i++) noise(t + 0.3 + i * 0.026 + rnd() * 0.006, { f: 620 + i * 14, q: 7, a: 0.003, d: 0.018, v: 0.5 });
      wood(t + 0.8, 430, { v: 0.15, ring: 0.9, touch: 0.3, modes: [[1, 1, 0.12], [2.65, 0.45, 0.08], [5.1, 0.12, 0.03]] });
      return 1;
    },
  };

  function fire(name, table) {
    if (!ctx || !table[name]) return 0;
    try {
      if (!offline) {
        if (ctx.state === 'closed') return 0;
        if (ctx.state !== 'running' && Date.now() - unlockedAt > 800) return 0; // blocked: do not pile sounds up
        if (muted || live.size > 260) return 0;
        if (last[name] && ctx.currentTime - last[name] < 0.05) return 0;
        last[name] = ctx.currentTime;
      }
      const trim = ctx.createGain(), t = ctx.currentTime + 0.012, was = sfx;
      trim.gain.value = TRIM[name]; trim.connect(was); sfx = trim;
      let len = 0;
      try { len = table[name](t); } finally { sfx = was; }
      if (!offline) setTimeout(() => { try { trim.disconnect(); } catch { /* gone */ } }, (len + 1) * 1000);
      return len;
    } catch { return 0; }
  }

  // ---------- the night ----------
  // An original piece for eight bamboo tubes. Each line is eight slow beats; 0 is a rest, numbers are tubes, low to high.
  const TUBES = [0, 146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392];
  const LINES = [ // evening, settling, deep, deeper, towards morning
    [[5, 0, 7, 6, 0, 4, 0, 0], [3, 0, 5, 0, 6, 0, 4, 0], [5, 0, 8, 7, 0, 6, 0, 4]],
    [[4, 0, 6, 0, 5, 0, 0, 3], [2, 0, 4, 5, 0, 3, 0, 0], [6, 0, 0, 5, 0, 4, 0, 0]],
    [[3, 0, 0, 5, 0, 0, 2, 0], [1, 0, 0, 0, 4, 0, 3, 0], [2, 0, 0, 5, 0, 4, 0, 0]],
    [[1, 0, 0, 4, 0, 0, 0, 0], [3, 0, 0, 0, 2, 0, 0, 0], [1, 0, 0, 5, 0, 0, 3, 0]],
    [[4, 0, 5, 0, 7, 0, 8, 0], [3, 0, 6, 7, 0, 8, 0, 6], [5, 0, 7, 0, 8, 0, 0, 7]],
  ];
  const BASS = [[3, 1], [1, 2], [1, 3], [1, 1], [3, 4]];
  const song = { next: 0, beat: 0, line: 0, cricket: [0, 0], gecko: 0 };

  function ahead(until) {
    nightly = bed;
    try { write(until); } finally { nightly = null; }
  }
  function write(until) {
    while (song.next < until) {
      const part = Math.min(4, Math.floor(clock * 5)), lines = LINES[part], line = lines[song.line % lines.length], n = line[song.beat], t = Math.max(song.next, ctx.currentTime + 0.01) + rnd() * 0.02;
      if (n && rnd() > 0.1) bamboo(t, TUBES[n] * 2, { v: 0.09 + rnd() * 0.03, p: (n - 4) * 0.09, dest: bed, long: 1.25 });
      if (song.beat === 0) bamboo(t, TUBES[BASS[part][song.line % 2]], { v: 0.13, dest: bed, long: 2 });
      song.next += [0.62, 0.68, 0.78, 0.86, 0.66][part];
      if (++song.beat === 8) { song.beat = 0; song.line++; song.next += rnd() < 0.4 ? 2.6 : 0.5; }
    }
    song.cricket.forEach((at, i) => {
      while (at < until) {
        const f = i ? 4180 : 3620, k = i ? 3 : 4, t = Math.max(at, ctx.currentTime + 0.01);
        for (let j = 0; j < k; j++) tone(t + j * 0.046, f + rnd() * 30, { a: 0.012, d: 0.022, v: (i ? 0.014 : 0.02) * (clock > 0.85 ? 0.5 : 1), p: i ? 0.55 : -0.5, dest: bed });
        at += (i ? 1.35 : 0.92) + rnd() * 0.35 + (rnd() < 0.12 ? 2.4 : 0);
      }
      song.cricket[i] = at;
    });
    while (song.gecko < until) { // to-kek, to-kek, further off each time
      const t = Math.max(song.gecko, ctx.currentTime + 0.01), k = 3 + Math.floor(rnd() * 3);
      for (let j = 0; j < k; j++) {
        const u = t + j * 0.62, v = 0.05 * (1 - j * 0.13);
        tone(u, 330, { to: 420, glide: 0.06, type: 'triangle', a: 0.01, d: 0.07, v, p: 0.6, dest: bed, lp: 1100 });
        tone(u + 0.16, 760, { to: 520, glide: 0.12, type: 'triangle', a: 0.008, d: 0.13, v: v * 0.9, p: 0.6, dest: bed, lp: 1300 });
      }
      song.gecko += 26 + rnd() * 34;
    }
  }
  function startNight() {
    if (!ctx || bed) return;
    try {
      bed = ctx.createGain();
      const t = ctx.currentTime;
      bed.gain.setValueAtTime(0, t); bed.gain.linearRampToValueAtTime(TRIM.bed, t + (offline ? 0.4 : 2.5));
      bed.connect(bedTarget);
      Object.assign(song, { next: t + 0.8, beat: 0, line: 0, cricket: [t + 0.4, t + 1.1], gecko: t + 9 + rnd() * 10 });
      if (offline) return ahead(ctx.length / ctx.sampleRate - 1);
      const tick = () => { try { if (ctx.state === 'running') ahead(ctx.currentTime + 1.6); } catch { /* skip a beat */ } };
      tick();
      timer = setInterval(tick, 500);
    } catch { bed = null; }
  }
  function stopNight() {
    clearInterval(timer); timer = 0;
    const b = bed; bed = null;
    if (!b) return;
    try {
      const t = ctx.currentTime;
      b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, 0.14);
      const mine = [...live].filter((v) => v.bed === b);
      setTimeout(() => { for (const v of mine) { try { v.src.stop(); } catch { /* done */ } } try { b.disconnect(); } catch { /* done */ } }, 900);
    } catch { /* nothing to stop */ }
  }

  if (context) { try { build(context); } catch { ctx = null; } }

  const onHide = () => {
    if (!ctx || offline) return;
    try { const p = document.hidden ? ctx.suspend() : ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* fine */ }
  };
  if (!offline && typeof document !== 'undefined') document.addEventListener('visibilitychange', onHide);

  return {
    unlock() { // call from a tap or a key press
      try {
        unlockedAt = Date.now();
        if (!ctx) {
          const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (!AC) return;
          build(new AC({ latencyHint: 'interactive' }));
        }
        if (ctx.state === 'suspended' && ctx.resume) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
        if (wantNight) startNight();
      } catch { if (!out) ctx = null; }
    },
    mute(on = true) {
      muted = !!on;
      if (!ctx) return;
      try { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(muted ? 0 : 1, t, 0.02); } catch { /* fine */ }
    },
    get muted() { return muted; },
    night(on = true) { wantNight = !!on; if (wantNight) startNight(); else stopNight(); },
    t(t01) { clock = Math.min(0.999, Math.max(0, Number(t01) || 0)); },
    play(name) { return fire(name, cues); },
    boo(id) { return fire(id, boos); },
  };
}
