// Ronda: every sound, made on the spot with WebAudio. No files.
// createAudio() is safe anywhere: with no AudioContext, or a blocked one, every call quietly does nothing.
// createAudio({ context }) uses a context you already have (an OfflineAudioContext renders cues for testing).
//
//   unlock()  mute(bool)  unmute()  muted  night(bool)  t(0..1)  tension(0..1)
//   play(name, {urgent})  boo(id)  speak(id, text, {open})  speak(null)  still(id)
//
// Everything sits under the voices: while somebody speaks, the bed and the cues step back.
// All of it, the tune included, was written for this game.

const TRIM = { // final balance, set by measuring (see dev-room.html)
  urgent: 0.2, lost: 0.247, held: 0.811, hurt: 0.964, down: 0.245, bandage: 0.839, bell: 0.346, choice: 0.601, grade: 0.319,
  knock: 0.269, pick: 0.851, send: 0.543, door: 0.372, sleep: 0.17, giggle: 0.403, wail: 0.313, relight: 0.432, twist: 0.313, moon: 0.282, over: 0.251,
  gorden: 0.803, remah: 2.427, kipas: 0.417, potret: 0.257, payung: 0.432, bantal: 0.544, laci: 0.468, akar: 0.851, bed: 0.186, lean: 0.062,
};
const SAY = { gorden: 1.599, remah: 0.622, kipas: 1.795, potret: 1.186, payung: 0.512, payungOpen: 0.899, bantal: 1.021, laci: 1.069, akar: 1.021 };
const LAST = { gorden: 0.69, remah: 1.069, kipas: 0.622, potret: 0.601, payung: 0.69, bantal: 0.494, laci: 0.426, akar: 0.879 };

// ---------- how a line is said ----------
// Nobody says words. A line is read for its rhythm: how many syllables, which vowels, where it stops, whether it asks.
const VOWELS = { a: [730, 1190], e: [490, 1720], i: [310, 2150], o: [500, 900], u: [340, 820], y: [330, 1950] };
const hashOf = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export function readLine(text) {
  const out = [];
  for (const raw of String(text || '').split(/\s+/)) {
    const word = raw.replace(/[^\p{L}]/gu, ''), end = raw.match(/[?!.\u2026,;:]+(?=["'\u2019\u201d)]*$)/)?.[0] || '';
    if (word) {
      const low = word.toLowerCase(), groups = [...low.matchAll(/[aeiouy]+/g)], loud = word.length > 1 && word === word.toUpperCase();
      const said = groups.length > 1 && /[^aeiouyl]e$/.test(low) ? groups.slice(0, -1) : groups;
      (said.length ? said : [{ 0: 'e', index: 1 }]).forEach((g, i) => {
        const c = low[g.index - 1] || '';
        out.push({ v: g[0][0], on: 'sfzhxc'.includes(c) && c ? 'hiss' : 'ptkbdgq'.includes(c) && c ? 'stop' : 'mn'.includes(c) && c ? 'hum' : '', long: g[0].length > 1, first: i === 0, loud });
      });
    }
    if (end && out.length) out[out.length - 1].end = end.includes('?') ? 'ask' : /[.!\u2026]/.test(end) ? 'stop' : 'comma';
  }
  if (out.length && !out[out.length - 1].end) out[out.length - 1].end = 'stop';
  return out;
}
// Lay the syllables out in time. A long line is hurried a little, then thinned evenly; the ends of sentences always stay.
export function timeLine(syl, V, limit = 2.05) {
  let list = V.few ? syl.filter((x, i) => x.end === 'stop' || x.end === 'ask' || i === 0 || i % V.few === 0).slice(-4) : syl;
  const gap = { comma: V.comma, stop: V.stop, ask: V.stop }, len = (l, k) => l.reduce((a, x, i) => a + V.syl * (x.long ? 1.3 : 1) * (x.end ? 1.3 : 1) + V.gap + (i < l.length - 1 && x.end ? gap[x.end] * k : 0), 0);
  let k = 1;
  if (len(list, k) > limit) k = 0.55;
  for (let guard = 0; len(list, k) > limit * 1.2 && guard < 200 && list.length > 3; guard++) {
    const loose = list.map((x, i) => i).filter((i) => i && !list[i].end), at = loose.length ? loose[Math.floor((guard * 0.618 % 1) * loose.length)] : Math.floor(list.length / 2);
    list = list.filter((_, i) => i !== at);
  }
  const speed = Math.min(1, limit / len(list, k)), out = [];
  let t = 0, s0 = 0;
  list.forEach((x, i) => {
    const d = V.syl * (x.long ? 1.3 : 1) * (x.end ? 1.3 : 1) * speed;
    out.push({ ...x, t, d, from: s0 });
    t += d + V.gap * speed + (i < list.length - 1 && x.end ? gap[x.end] * k * speed : 0);
    if (x.end === 'stop' || x.end === 'ask') { for (let j = s0; j <= i; j++) out[j].of = [j - s0, i - s0 + 1]; s0 = i + 1; }
  });
  out.forEach((x) => { x.of ||= [0, 1]; });
  return out;
}

// pitch in hertz, range in semitones, size scales the mouth, breath is air in the voice, floor is how far it falls between syllables
const MOUTHS = {
  gorden: { pitch: 104, range: 3.2, fall: 4, syl: 0.135, gap: 0.03, comma: 0.13, stop: 0.24, size: 0.94, type: 'sawtooth', breath: 0.12, top: 2100, floor: 0.12, wet: 0.22, q: 6 },
  remah: { pitch: 470, range: 5, fall: 2, syl: 0.078, gap: 0.022, comma: 0.07, stop: 0.12, size: 1.5, type: 'triangle', breath: 0.25, top: 4200, floor: 0, wet: 0.3, q: 4, many: 6 },
  kipas: { pitch: 196, range: 4, fall: 1, syl: 0.088, gap: 0.004, comma: 0.03, stop: 0.03, size: 1.12, type: 'sawtooth', breath: 0.75, top: 3000, floor: 0.45, wet: 0.25, q: 4.5, blades: 21 },
  potret: { pitch: 138, range: 1.4, fall: 1.5, syl: 0.092, gap: 0.058, comma: 0.12, stop: 0.22, size: 1, type: 'square', breath: 0, top: 1900, floor: 0, wet: 0.2, q: 9, tick: 720 },
  payung: { pitch: 318, range: 3.6, fall: -1, syl: 0.086, gap: 0.03, comma: 0.09, stop: 0.16, size: 1.36, type: 'triangle', breath: 0.3, top: 3000, floor: 0.05, wet: 0.25, q: 4 },
  payungOpen: { pitch: 128, range: 6.5, fall: 5, syl: 0.165, gap: 0.02, comma: 0.12, stop: 0.2, size: 0.84, type: 'sawtooth', breath: 0.08, top: 1900, floor: 0.2, wet: 0.6, q: 4, vib: 4, skin: 1 },
  bantal: { pitch: 112, range: 1.8, fall: 2.5, syl: 0.155, gap: 0.03, comma: 0.12, stop: 0.22, size: 0.86, type: 'triangle', breath: 0.5, top: 720, floor: 0.25, wet: 0.04, q: 2.2 },
  laci: { pitch: 146, range: 3, fall: 2.5, syl: 0.125, gap: 0.035, comma: 0.14, stop: 0.2, size: 0.95, type: 'sawtooth', breath: 0.06, top: 1350, floor: 0.12, wet: 0.25, q: 4, knock: 250 },
  akar: { pitch: 78, range: 2.4, fall: 2, syl: 0.44, gap: 0.1, comma: 0.14, stop: 0.2, size: 0.8, type: 'sawtooth', breath: 0.1, top: 900, floor: 0.08, wet: 0.45, q: 4, few: 4 },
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
  let ctx = null, out = null, bed = null, bedTarget = null, sfx = null, main = null, air = null, hiss = null;
  let muted = false, wantNight = false, clock = 0.15, timer = 0, unlockedAt = 0;
  let under = null, dip = null, lim = null, quiet = false, wantStrain = 0, strain = 0, held = null, mouth = null, saying = null, farewell = null;
  const offline = !!context && typeof context.startRendering === 'function';
  const last = {};
  let rnd = dice(20261);

  function build(c) {
    ctx = c;
    lim = ctx.createDynamicsCompressor(); // the ceiling: nothing gets past it loud
    lim.threshold.value = -9; lim.knee.value = 4; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.14;
    out = ctx.createGain(); out.gain.value = muted ? 0 : 1;
    sfx = ctx.createGain(); sfx.gain.value = 0.9;
    air = ctx.createConvolver(); air.normalize = false; air.buffer = roomEcho();
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    under = ctx.createGain(); under.connect(lim); // steps back while somebody speaks
    dip = ctx.createGain(); dip.connect(under); // the bed alone, for a held breath
    main = sfx; sfx.connect(under); sfx.connect(air); air.connect(wet); wet.connect(under);
    // The browser's compressor adds about 5 dB of its own make-up gain; take it off again.
    const level = ctx.createGain(); level.gain.value = 0.555;
    lim.connect(level); level.connect(out); out.connect(ctx.destination);
    bedTarget = dip;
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
    const v = { src, nodes, bed: nightly, mouth: saying };
    live.add(v);
    src.onended = () => { live.delete(v); for (const n of nodes) { try { n.disconnect(); } catch { /* already gone */ } } };
    src.stop(stopAt);
  }
  function stay(src, nodes) { // runs until told to stop
    const v = { src, nodes, bed: nightly, mouth: saying };
    live.add(v);
    src.onended = () => { live.delete(v); for (const n of nodes) { try { n.disconnect(); } catch { /* already gone */ } } };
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
  function bamboo(t, f, { v = 0.12, p = 0, dest = sfx, long = 1, dark = 0 } = {}) {
    tone(t, f, { a: 0.003, d: 0.85 * long, v: v * 0.62, p, dest });
    tone(t, f + 2.2, { a: 0.003, d: 0.7 * long, v: v * 0.42, p: -p, dest });
    if (dark < 0.7) tone(t, f * 2.98, { a: 0.0015, d: 0.09, v: v * 0.2 * (1 - dark), p, dest });
    noise(t, { f: f * (2.4 - dark), q: 1.6, a: 0.001 + dark * 0.004, d: 0.016, v: v * 0.55 * (1 - dark * 0.7), p, dest });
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
    urgent(t) { // the same call from somebody who has started to lean on the stick
      [[0, HI, 0.36], [0.13, LO, 0.4], [0.36, HI, 0.36], [0.475, HI, 0.38], [0.59, LO, 0.42], [0.8, HI * 1.06, 0.4], [0.9, HI * 1.06, 0.44]].forEach(([d, f, v]) => drum(t + d, f, v));
      return 1.1;
    },
    lost(t) { // something heavy sits down in the house, and the house takes the weight
      voice(t, { pitch: [[0, 52], [0.2, 41], [0.5, 47], [0.62, 36]], forms: [[0.8, 6, [[0, 360], [0.6, 260]]], [0.9, 8, [[0, 760], [0.6, 540]]]], dur: 0.64, v: 0.6, a: 0.18, rel: 0.2, top: 1100 });
      tone(t + 0.42, 98, { to: 54, glide: 0.16, a: 0.012, d: 0.45, v: 0.24 });
      noise(t + 0.42, { type: 'lowpass', sweep: [[0, 900], [0.4, 220]], q: 0.5, a: 0.012, d: 0.42, v: 0.46 });
      wood(t + 0.43, 176, { v: 0.3, ring: 1.3, touch: 0.15, modes: [[1, 0.8, 0.2], [1.9, 0.8, 0.13], [2.9, 0.45, 0.07]] });
      wood(t + 0.86, 228, { v: 0.13, ring: 1.1, touch: 0.1 }); wood(t + 1.02, 304, { v: 0.08, ring: 0.8, touch: 0.1 });
      noise(t + 0.7, { type: 'lowpass', f: 900, q: 0.4, a: 0.2, d: 0.5, v: 0.035 });
      return 1.5;
    },
    held(t) { // folded in half, and in half again, and then the room lets its breath go
      [[0, 1500, 0.2], [0.13, 1050, 0.17], [0.24, 720, 0.14]].forEach(([d, f, v], i) => noise(t + d, { sweep: [[0, f * 0.6], [0.05, f], [0.11, f * 0.5]], q: 0.9, a: 0.035, d: 0.07, v, p: 0.2 - i * 0.2 }));
      wood(t + 0.36, 196, { v: 0.1, ring: 0.7, touch: 0.1 });
      noise(t + 0.44, { type: 'lowpass', sweep: [[0, 950], [0.7, 300]], q: 0.4, a: 0.2, d: 0.5, v: 0.17 });
      tone(t + 0.42, 220, { a: 0.12, d: 0.6, v: 0.05 }); tone(t + 0.42, 329.6, { a: 0.16, d: 0.5, v: 0.03 });
      return 1.2;
    },
    hurt(t) { // a thread, a joint, a seam: heard from the inside
      noise(t, { f: 1500, q: 1.6, a: 0.001, d: 0.014, v: 0.5 }); noise(t + 0.028, { f: 940, q: 2, a: 0.001, d: 0.022, v: 0.4 });
      wood(t + 0.03, 236, { v: 0.32, ring: 0.45, touch: 0 }); tone(t + 0.03, 120, { to: 78, glide: 0.05, a: 0.004, d: 0.08, v: 0.26 });
      return 0.22;
    },
    down(t) { // it goes over, and does not catch itself
      noise(t, { type: 'lowpass', sweep: [[0, 300], [0.18, 1100]], q: 0.5, a: 0.15, d: 0.05, v: 0.16 });
      [[0.2, 212, 0.4], [0.39, 288, 0.2], [0.5, 330, 0.12], [0.565, 352, 0.07]].forEach(([d, f, v]) => { wood(t + d, f, { v, ring: 0.8, touch: 0.25 }); });
      tone(t + 0.2, 116, { to: 64, glide: 0.09, a: 0.006, d: 0.2, v: 0.26 }); noise(t + 0.2, { type: 'lowpass', f: 480, q: 0.5, a: 0.006, d: 0.16, v: 0.34 });
      noise(t + 0.62, { type: 'lowpass', sweep: [[0, 700], [0.3, 260]], q: 0.4, a: 0.08, d: 0.24, v: 0.06 });
      return 1;
    },
    bandage(t) { // three times round, and a tug
      [0, 0.21, 0.42].forEach((d, i) => noise(t + d, { sweep: [[0, 900], [0.09, 1900 - i * 200], [0.17, 1000]], q: 0.9, a: 0.07, d: 0.08, v: 0.2, p: i % 2 ? 0.35 : -0.35 }));
      noise(t + 0.7, { f: 1250, q: 1.3, a: 0.012, d: 0.03, v: 0.24 }); tone(t + 0.71, 190, { to: 150, glide: 0.04, a: 0.004, d: 0.06, v: 0.12 });
      return 0.85;
    },
    bell(t) { // a small hand bell. The crack takes the ring out of it and leaves a buzz
      for (const [d, v] of [[0, 0.8], [0.27, 1], [0.47, 0.6]]) {
        for (const [m, a, len] of [[0.52, 0.2, 0.34], [1, 1, 0.42], [1.013, 0.6, 0.3], [2.07, 0.42, 0.17], [2.74, 0.22, 0.11], [4.18, 0.08, 0.05]]) tone(t + d, 1046 * m, { a: 0.0015, d: len, v: 0.16 * a * v });
        for (let i = 0; i < 7; i++) noise(t + d + 0.006 + i * 0.0135, { f: 2350, q: 3, a: 0.001, d: 0.005, v: 0.13 * v * (1 - i / 8) }); // the two sides of the crack, touching
        noise(t + d, { f: 3100, q: 1.2, a: 0.001, d: 0.006, v: 0.12 * v });
      }
      return 1.1;
    },
    choice(t) { // a breath in, and nobody lets it out
      noise(t, { sweep: [[0, 380], [0.42, 1150]], q: 0.8, a: 0.36, d: 0.05, v: 0.2 });
      tone(t + 0.44, 146.8, { a: 0.03, d: 0.34, v: 0.09 }); tone(t + 0.44, 155.6, { a: 0.05, d: 0.3, v: 0.04 });
      if (dip) { dip.gain.cancelScheduledValues(t); dip.gain.setTargetAtTime(0.12, t + 0.1, 0.09); dip.gain.setTargetAtTime(1, t + 2.6, 0.8); }
      return 0.9;
    },
    grade(t) { // a rubber stamp comes down on the night
      noise(t, { f: 1300, q: 1, a: 0.05, d: 0.05, v: 0.05, p: -0.2 });
      wood(t + 0.17, 172, { v: 0.3, ring: 0.7, touch: 0.2 }); noise(t + 0.17, { type: 'lowpass', f: 1500, q: 0.5, a: 0.002, d: 0.05, v: 0.34 }); tone(t + 0.17, 96, { to: 70, glide: 0.05, a: 0.004, d: 0.1, v: 0.24 });
      noise(t + 0.36, { sweep: [[0, 1500], [0.12, 2300]], q: 1.1, a: 0.06, d: 0.08, v: 0.055, p: 0.2 });
      return 0.6;
    },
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

  const DRY = { hurt: 1 }; // no room round it
  function fire(name, table, opts) {
    if (!ctx || !table[name] || quiet) return 0;
    try {
      if (!offline) {
        if (ctx.state === 'closed') return 0;
        if (ctx.state !== 'running' && Date.now() - unlockedAt > 800) return 0; // blocked: do not pile sounds up
        if (muted || live.size > 260) return 0;
        if (last[name] && ctx.currentTime - last[name] < 0.05) return 0;
        last[name] = ctx.currentTime;
      }
      const trim = ctx.createGain(), t = ctx.currentTime + 0.012, was = sfx;
      trim.gain.value = TRIM[name]; trim.connect(DRY[name] ? under : was); sfx = trim;
      let len = 0;
      try { len = table[name](t, opts); } finally { sfx = was; }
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
  const song = { next: 0, beat: 0, line: 0, cricket: [0, 0], gecko: 0, push: 0 };

  function ahead(until) {
    nightly = bed;
    try { write(until); } finally { nightly = null; }
  }
  function write(until) {
    while (song.next < until) {
      const part = Math.min(4, Math.floor(clock * 5)), lines = LINES[part], line = lines[song.line % lines.length], n = line[song.beat], t = Math.max(song.next, ctx.currentTime + 0.01) + rnd() * 0.02;
      // the more there is to do, the fewer notes, and the lower
      if (n && rnd() > 0.1 + strain * 0.62) bamboo(t, TUBES[n] * (rnd() < strain * 0.85 ? 1 : 2), { v: (0.09 + rnd() * 0.03) * (1 - strain * 0.25), p: (n - 4) * 0.09, dest: bed, long: 1.25, dark: strain });
      if (song.beat === 0) bamboo(t, TUBES[BASS[part][song.line % 2]], { v: 0.13, dest: bed, long: 2, dark: strain });
      song.next += [0.62, 0.68, 0.78, 0.86, 0.66][part];
      if (++song.beat === 8) { song.beat = 0; song.line++; song.next += rnd() < 0.4 ? 2.6 : 0.5; }
    }
    song.cricket.forEach((at, i) => {
      while (at < until) {
        const f = i ? 4180 : 3620, k = i ? 3 : 4, t = Math.max(at, ctx.currentTime + 0.01);
        if (rnd() > strain * 0.85) for (let j = 0; j < k; j++) tone(t + j * 0.046, f + rnd() * 30, { a: 0.012, d: 0.022, v: (i ? 0.014 : 0.02) * (clock > 0.85 ? 0.5 : 1), p: i ? 0.55 : -0.5, dest: bed });
        at += (i ? 1.35 : 0.92) + rnd() * 0.35 + (rnd() < 0.12 ? 2.4 : 0);
      }
      song.cricket[i] = at;
    });
    while (song.push < until) { // one slow lean on the walls at a time. A single swell, never a double beat
      const t = Math.max(song.push, ctx.currentTime + 0.01);
      if (strain > 0.06) {
        tone(t, 69, { to: 58, glide: 1.1, a: 0.34, d: 0.8, v: 1.3 * TRIM.lean * strain, dest: bed });
        tone(t, 138, { to: 117, glide: 1.1, type: 'triangle', a: 0.38, d: 0.6, v: 0.55 * TRIM.lean * strain, dest: bed, lp: 420 });
        noise(t, { type: 'lowpass', sweep: [[0, 130], [0.4, 330], [1.1, 140]], q: 0.5, a: 0.38, d: 0.6, v: 1.2 * TRIM.lean * strain, dest: bed });
      }
      song.push += 3.3 - strain * 1.1 + rnd() * 0.14;
    }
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
  // The held tone: a low fifth, and near the top a note that does not belong beside it.
  function lean(dt) {
    const step = offline ? 1 : 1 - Math.exp(-dt / (wantStrain > strain ? 2.2 : 3.4));
    strain += (wantStrain - strain) * step;
    if (strain < 0.012 && !wantStrain) strain = 0;
    const t = ctx.currentTime;
    if (!held && strain > 0.05) {
      nightly = bed;
      try {
        const g = ctx.createGain(), q = ctx.createBiquadFilter(), odd = ctx.createGain();
        g.gain.setValueAtTime(0, t); odd.gain.setValueAtTime(0, t); q.type = 'lowpass'; q.frequency.setValueAtTime(190, t); q.Q.value = 0.4;
        const voices = [[73.4, 0.5, g], [110, 0.42, g], [110.45, 0.36, g], [155.6, 0.4, odd]].map(([f, v, to]) => {
          const o = ctx.createOscillator(), a = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; a.gain.value = v; o.connect(a); a.connect(to); o.start(t); stay(o, [o, a]);
          return o;
        });
        odd.connect(g); g.connect(q); q.connect(bed); held = { g, q, odd, voices };
      } finally { nightly = null; }
    }
    if (!held) return;
    if (strain === 0) { const h = held; held = null; h.g.gain.setTargetAtTime(0, t, 0.3); h.voices.forEach((o) => o.stop(t + 2)); return; }
    held.g.gain.setTargetAtTime(TRIM.lean * strain, t, 0.5); held.q.frequency.setTargetAtTime(190 + 520 * strain, t, 0.6); held.odd.gain.setTargetAtTime(Math.max(0, strain - 0.5) * 1.2, t, 0.8);
  }
  function startNight() {
    if (!ctx || bed) return;
    try {
      bed = ctx.createGain();
      const t = ctx.currentTime;
      bed.gain.setValueAtTime(0, t); bed.gain.linearRampToValueAtTime(TRIM.bed, t + (offline ? 0.4 : 2.5));
      bed.connect(bedTarget);
      Object.assign(song, { next: t + 0.8, beat: 0, line: 0, cricket: [t + 0.4, t + 1.1], gecko: t + 9 + rnd() * 10, push: t + 1.4 });
      strain = offline ? wantStrain : 0; lean(0);
      if (offline) return ahead(ctx.length / ctx.sampleRate - 1);
      const tick = () => { try { if (ctx.state === 'running') { lean(0.5); ahead(ctx.currentTime + 1.6); } } catch { /* skip a beat */ } };
      tick();
      timer = setInterval(tick, 500);
    } catch { bed = null; }
  }
  function stopNight(tc = 0.14) {
    clearInterval(timer); timer = 0;
    const b = bed; bed = null; held = null; strain = 0;
    if (!b) return;
    try {
      const t = ctx.currentTime;
      if (b.gain.cancelAndHoldAtTime) b.gain.cancelAndHoldAtTime(t); else b.gain.cancelScheduledValues(t);
      b.gain.setTargetAtTime(0, t, tc);
      for (const v of [...live]) if (v.bed === b) { try { v.src.stop(t + tc * 6); } catch { /* done */ } }
      if (!offline) setTimeout(() => { try { b.disconnect(); } catch { /* done */ } }, tc * 6000 + 300);
    } catch { /* nothing to stop */ }
  }

  // ---------- speaking ----------
  // One mouth for a whole line: a source, a little air, and two or three formants that move from vowel to vowel.
  function murmur(t0, plan, V, r, { to, v = 0.4, tune = 0, p = 0, drop = 0, wander = 0 }) {
    const o = ctx.createOscillator(), air2 = ctx.createBufferSource(), ag = ctx.createGain(), hs = ctx.createBufferSource(), hf = ctx.createBiquadFilter(), hg = ctx.createGain(), amp = ctx.createGain(), lp = ctx.createBiquadFilter(), end = pan(p, to);
    const semi = (n) => V.pitch * 2 ** ((n + tune) / 12), f = [1, 2, 3].map(() => ctx.createBiquadFilter()), fg = [1, 0.55, 0.16].map((a) => { const g = ctx.createGain(); g.gain.value = a; return g; }), nodes = [o, air2, ag, hs, hf, hg, amp, lp, ...f, ...fg];
    if (end !== to) nodes.push(end);
    o.type = V.type; air2.buffer = hiss; air2.loop = true; hs.buffer = hiss; hs.loop = true; ag.gain.value = V.breath * 0.7;
    hf.type = 'bandpass'; hf.frequency.value = Math.min(V.top * 1.5, 2900 * V.size); hf.Q.value = 0.8; lp.type = 'lowpass'; lp.frequency.value = V.top; lp.Q.value = 0.3;
    f.forEach((q, i) => { q.type = 'bandpass'; q.Q.value = V.q * [1, 1.3, 1.6][i]; q.frequency.setValueAtTime([500, 1200, 2500][i] * V.size, t0); o.connect(q); q.connect(fg[i]); fg[i].connect(lp); });
    air2.connect(ag); f.forEach((q) => ag.connect(q));
    lp.connect(amp); amp.connect(end); hs.connect(hf); hf.connect(hg); hg.connect(end);
    amp.gain.setValueAtTime(0, t0); hg.gain.setValueAtTime(0, t0); o.frequency.setValueAtTime(semi(0), t0);
    let was = t0;
    plan.forEach((x, i) => {
      if (drop && i && r() < drop) return;
      const next = plan[i + 1], s = Math.max(was + 0.004, t0 + x.t + (wander ? r() * wander : 0)), d = x.d * (1 - (wander ? r() * 0.2 : 0)), [k, n] = x.of, u = n > 1 ? k / (n - 1) : 0.5;
      const pitch = V.range * (0.5 - u) * 0.8 + (r() - 0.5) * V.range * 0.7 + (x.first ? 0.6 : 0) + (x.loud ? 3 : 0) + (x.end === 'stop' ? -V.fall : x.end === 'comma' ? 1.2 : x.end === 'ask' ? 2 : 0);
      const a = Math.min(d * 0.4, V.tick || x.on === 'stop' ? 0.008 : 0.024), loud = v * (x.first ? 1 : 0.8) * (x.loud ? 1.3 : 1) * (x.end === 'stop' ? 0.86 : 1), rest = x.end || !next ? 0 : loud * V.floor, off = s + d;
      amp.gain.linearRampToValueAtTime(loud, s + a); amp.gain.setValueAtTime(loud, Math.max(s + a, off - d * 0.42)); amp.gain.linearRampToValueAtTime(rest, off);
      if (next && rest) amp.gain.setValueAtTime(rest, off); else amp.gain.setValueAtTime(0, off + 0.001);
      if (next) amp.gain.setValueAtTime(rest, Math.max(off + 0.002, t0 + next.t - 0.001));
      o.frequency.setValueAtTime(semi(pitch + 0.8), s); o.frequency.exponentialRampToValueAtTime(semi(pitch), s + d * 0.4);
      o.frequency.exponentialRampToValueAtTime(semi(x.end === 'ask' ? pitch + 6 : x.end === 'stop' ? pitch - V.fall * 0.5 : pitch - 0.4), off);
      const [a1, a2] = VOWELS[x.v] || VOWELS.e;
      f[0].frequency.linearRampToValueAtTime((x.on === 'hum' ? 260 : a1 * 0.72) * V.size, s); f[0].frequency.linearRampToValueAtTime(a1 * V.size, s + d * 0.45);
      f[1].frequency.linearRampToValueAtTime((a2 + 1300) / 2 * V.size, s); f[1].frequency.linearRampToValueAtTime(a2 * V.size, s + d * 0.5);
      if (x.on === 'hiss' || (V.breath > 0.6 && x.first)) { const h = Math.max(was, s - 0.035); hg.gain.setValueAtTime(0, h); hg.gain.linearRampToValueAtTime(v * (0.09 + V.breath * 0.07), h + 0.018); hg.gain.linearRampToValueAtTime(0, h + 0.06); }
      was = Math.max(off + 0.003, s + 0.03);
    });
    const done = was + 0.03;
    if (V.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2; lg.gain.value = V.vib; l.connect(lg); lg.connect(o.frequency); l.start(t0); keep(l, [l, lg], done); }
    if (V.blades) { // the voice goes through the blades, and the head swings away and comes back
      const l = ctx.createOscillator(), lg = ctx.createGain(), w = ctx.createGain(); l.type = 'triangle'; l.frequency.setValueAtTime(V.blades, t0); lg.gain.value = 0.36; w.gain.value = 0.7;
      if (V.slow) l.frequency.linearRampToValueAtTime(3, done);
      amp.disconnect(); amp.connect(w); w.connect(end); l.connect(lg); lg.connect(w.gain); l.start(t0); keep(l, [l, lg, w], done);
      if (end.pan && !V.slow) { end.pan.setValueAtTime(-0.15, t0); end.pan.linearRampToValueAtTime(0.5, t0 + (done - t0) * 0.45); end.pan.linearRampToValueAtTime(-0.25, done); }
    }
    for (const x of [o, air2, hs]) { x === o ? x.start(t0) : x.start(t0, r() * 1.6); }
    keep(air2, [], done); keep(hs, [], done); keep(o, nodes, done);
    return done - t0;
  }
  function sayAs(name, plan, t, r, to, only = 0) { // the voice, and what it is made of
    const V = MOUTHS[name];
    let len = 0;
    if (V.many && !only) for (let i = 0; i < V.many; i++) len = Math.max(len, murmur(t + i * 0.011, plan, V, r, { to, v: 0.22, tune: [0, 3.2, -2.6, 5.4, 7.1, -4.4][i], p: (i - 2.5) * 0.24, drop: i ? 0.24 : 0, wander: 0.05 }));
    else len = murmur(t, plan, V, r, { to, v: 0.42, p: V.blades ? 0.01 : 0 });
    const was = sfx; sfx = to;
    try {
      plan.forEach((x, i) => {
        const s = t + x.t;
        if (name === 'gorden' && (x.of[0] === 0 || x.end === 'comma')) noise(s, { sweep: [[0, 700], [0.12, 1700], [0.28, 800]], q: 0.7, a: 0.09, d: 0.16, v: 0.07 });
        if (name === 'remah' && !only) noise(s + r() * 0.03, { f: 2600 + r() * 1500, q: 2.5, a: 0.001, d: 0.008, v: 0.08, p: r() - 0.5 });
        if (V.tick) wood(s, V.tick * (x.end ? 0.84 : 1), { v: 0.06, ring: 0.3, touch: 0.5 });
        if (V.knock && !only && (x.of[0] === 0 || (x.first && i % 3 === 0))) wood(s, V.knock * [1, 1.26, 0.89][i % 3], { v: 0.16, ring: 0.6, touch: 0.3, p: i % 2 ? 0.2 : -0.2 });
        if (V.skin) tone(s, 96, { to: 82, glide: 0.08, a: 0.012, d: 0.14, v: x.first ? 0.12 : 0.05 });
        if (name === 'akar' && i === plan.length - 1 && !only) noise(s + x.d * 0.6, { f: 2100, q: 0.7, a: 0.12, d: 0.16, v: 0.03 });
      });
    } finally { sfx = was; }
    return len;
  }
  function openMouth(name, gain, to = lim) { // [where the voice goes, everything that needs closing]
    const V = MOUTHS[name], g = ctx.createGain(), wet = ctx.createGain();
    g.gain.value = gain; wet.gain.value = V.wet; g.connect(to); g.connect(wet); wet.connect(air);
    return { g, wet, gain, ends: 0 };
  }
  function shutUp() {
    const m = mouth; mouth = null;
    if (!m) return;
    try {
      const t = ctx.currentTime;
      if (t < m.ends) {
        m.g.gain.setValueAtTime(m.gain, t); m.g.gain.linearRampToValueAtTime(0, t + 0.045);
        for (const v of [...live]) if (v.mouth === m) { try { v.src.stop(t + 0.06); } catch { /* done */ } }
        under.gain.cancelScheduledValues(t); under.gain.setTargetAtTime(1, t, 0.18);
      }
      if (!offline) setTimeout(() => { try { m.g.disconnect(); m.wet.disconnect(); } catch { /* gone */ } }, 900);
    } catch { /* nothing to stop */ }
  }
  function speak(id, text, { open = false } = {}) {
    if (!ctx) return 0;
    shutUp();
    const name = id === 'payung' && open ? 'payungOpen' : id;
    if (!MOUTHS[name] || !text || quiet || muted) return 0;
    if (!offline && ctx.state !== 'running' && Date.now() - unlockedAt > 800) return 0;
    try {
      const plan = timeLine(readLine(text), MOUTHS[name]); if (!plan.length) return 0;
      const t = ctx.currentTime + 0.05, m = mouth = openMouth(name, SAY[name]);
      let len = 0; saying = m;
      try { len = sayAs(name, plan, t, dice(hashOf(name + text)), m.g); } finally { saying = null; }
      m.ends = t + len;
      under.gain.cancelScheduledValues(t); under.gain.setTargetAtTime(0.6, t - 0.04, 0.05); under.gain.setTargetAtTime(1, t + len, 0.22);
      return len;
    } catch { return 0; }
  }

  // ---------- the last thing ----------
  const PLACED = { // what is left, put down by somebody who does not know what it was
    gorden(t) { noise(t, { type: 'lowpass', sweep: [[0, 500], [0.06, 1300], [0.3, 400]], q: 0.4, a: 0.05, d: 0.22, v: 0.26 }); tone(t + 0.02, 92, { a: 0.02, d: 0.1, v: 0.12 }); tone(t + 0.24, 2080, { d: 0.05, v: 0.028 }); tone(t + 0.24, 1320, { d: 0.03, v: 0.03 }); return 0.5; },
    remah(t) { wood(t, 1180, { v: 0.12, ring: 0.7, touch: 0.2, modes: [[1, 1, 0.1], [2.32, 0.4, 0.06]] }); for (const [d, v] of [[0.09, 0.14], [0.13, 0.09], [0.21, 0.1], [0.36, 0.05]]) noise(t + d, { f: 2700, q: 2, a: 0.001, d: 0.007, v }); return 0.45; },
    kipas(t) { wood(t, 214, { v: 0.24, ring: 0.7, touch: 0.4 }); tone(t, 742, { a: 0.002, d: 0.12, v: 0.05 }); for (const d of [0.2, 0.36]) noise(t + d, { f: 1100, q: 3, a: 0.001, d: 0.012, v: d < 0.3 ? 0.14 : 0.07 }); return 0.5; },
    potret(t) { wood(t, 286, { v: 0.24, ring: 0.7, touch: 0.4 }); wood(t + 0.085, 338, { v: 0.12, ring: 0.6, touch: 0.3 }); noise(t + 0.17, { f: 900, q: 1.5, a: 0.03, d: 0.05, v: 0.06 }); return 0.35; },
    payung(t) { wood(t, 402, { v: 0.2, ring: 0.7, touch: 0.4 }); noise(t + 0.03, { type: 'lowpass', f: 1100, q: 0.4, a: 0.03, d: 0.1, v: 0.12 }); wood(t + 0.2, 388, { v: 0.07, ring: 0.5, touch: 0.3 }); return 0.4; },
    bantal(t) { tone(t, 118, { to: 82, glide: 0.08, a: 0.012, d: 0.13, v: 0.22 }); noise(t, { type: 'lowpass', sweep: [[0, 900], [0.25, 300]], q: 0.4, a: 0.02, d: 0.22, v: 0.3 }); return 0.4; },
    laci(t) { wood(t, 148, { v: 0.3, ring: 0.9, touch: 0.2 }); wood(t + 0.05, 186, { v: 0.12, ring: 0.7, touch: 0.2 }); noise(t + 0.26, { sweep: [[0, 420], [0.12, 620]], q: 1.2, a: 0.08, d: 0.03, v: 0.07 }); wood(t + 0.4, 270, { v: 0.1, ring: 0.5, touch: 0.3 }); return 0.6; },
    akar(t) { wood(t, 438, { v: 0.2, ring: 0.8, touch: 0.2, modes: [[1, 1, 0.12], [2.65, 0.4, 0.07], [5.1, 0.08, 0.03]] }); noise(t + 0.02, { type: 'lowpass', f: 700, q: 0.5, a: 0.006, d: 0.05, v: 0.2 }); for (const [d, v] of [[0.14, 0.05], [0.19, 0.03]]) noise(t + d, { f: 1500, q: 1.5, a: 0.002, d: 0.014, v }); return 0.4; },
  };
  const BREATH = { // the last syllable: [vowel, length, softer or slower than usual]
    gorden: ['o', 0.4, {}], remah: ['i', 0.2, { many: 0, floor: 0 }], kipas: ['a', 0.55, { slow: 1 }], potret: ['a', 0.13, {}], payung: ['o', 0.24, {}], bantal: ['u', 0.42, {}], laci: ['a', 0.36, {}], akar: ['u', 0.7, {}],
  };
  function still(id) {
    if (!ctx || !PLACED[id] || quiet) return 0;
    shutUp(); quiet = true; wantStrain = 0;
    try {
      const now = ctx.currentTime, t = now + 0.06, [v, d, how] = BREATH[id], keepV = MOUTHS[id];
      stopNight(0.09); main.gain.cancelScheduledValues(now); main.gain.setTargetAtTime(0, now, 0.03); // whatever else was sounding
      if (muted || (!offline && ctx.state !== 'running')) return 0;
      const m = farewell = openMouth(id, SAY[id] * 0.62), out2 = ctx.createGain(), wet = ctx.createGain();
      m.wet.gain.value *= 0.5; MOUTHS[id] = { ...keepV, ...how };
      try { sayAs(id, [{ v, t: 0, d, of: [0, 1], first: true, end: 'stop' }], t, dice(hashOf(id)), m.g, 1); } finally { MOUTHS[id] = keepV; }
      const down = t + d + 0.34 + 1; // the room's own echo has to finish before the second of nothing begins
      out2.gain.value = LAST[id]; wet.gain.value = 0.3; out2.connect(lim); out2.connect(wet); wet.connect(air); m.more = [out2, wet];
      const was = sfx; sfx = out2;
      let len = 0;
      try { len = PLACED[id](down); } finally { sfx = was; }
      if (!offline) setTimeout(() => { for (const n of [m.g, m.wet, out2, wet]) { try { n.disconnect(); } catch { /* gone */ } } if (farewell === m) farewell = null; }, (down - now + len + 1) * 1000);
      return down - now + len;
    } catch { return 0; }
  }
  function wake() { // after a still, only night(true) or unmute() brings sound back
    if (!quiet) return;
    quiet = false;
    if (!ctx) return;
    try {
      const t = ctx.currentTime; main.gain.cancelScheduledValues(t); main.gain.setTargetAtTime(0.9, t, 0.05);
      if (farewell) { for (const g of [farewell.g, farewell.more?.[0]]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.03); } farewell = null; }
    } catch { /* fine */ }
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
      if (muted) { if (ctx) shutUp(); } else wake();
      if (!ctx) return;
      try { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(muted ? 0 : 1, t, 0.02); } catch { /* fine */ }
    },
    unmute() { this.mute(false); },
    get muted() { return muted; },
    night(on = true) { wantNight = !!on; if (wantNight) { wake(); startNight(); } else stopNight(); },
    t(t01) { clock = Math.min(0.999, Math.max(0, Number(t01) || 0)); },
    tension(v) { wantStrain = quiet ? 0 : Math.min(1, Math.max(0, Number(v) || 0)); }, // heard only under the night bed
    play(name, opts = {}) { return fire(name === 'knock' && opts?.urgent ? 'urgent' : name, cues, opts); },
    boo(id) { return fire(id, boos); },
    speak(id, text, opts) { if (id) return speak(id, text, opts || {}); if (ctx) shutUp(); return 0; },
    still,
  };
}
