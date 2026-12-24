// Sound of the ride. Everything is synthesised (no files) and starts at the first tap or key press. ctx.audio = { start, setVolume, setMusic, toggle, muted, mood }
// buses: music, places (scene), bike, signals  ->  gentle compressor  ->  soft ceiling  ->  out.  One generated echo is shared by all.
import { clamp, lerp, smooth, calm } from './dsp.js'; import { Scene, during } from './scene.js'; import { makeBank } from './bank.js'; import { Gamelan, MOODS } from './music.js'; import { Bike } from './bike.js'; import { Ear, echo } from './space.js'; import { KEYS } from './voices.js';
const LEVEL = { music: .42, place: .8, bike: .62, signal: .7, echo: .9 };
/** The whole graph on any audio context (the live one, or an offline one for checks). */
export function build(ac, ctx, bank, { seed = 1, low = false } = {}) {
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, soft = ac.createWaveShaper(), comp = ac.createDynamicsCompressor(), n = 1025, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / 512 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } soft.curve = c; soft.connect(ac.destination); comp.threshold.value = -17; comp.knee.value = 14; comp.ratio.value = 2.6; comp.attack.value = .012; comp.release.value = .28; const trim = G(1, soft); comp.connect(trim); // the compressor adds its own make-up gain; trim sets the final level
  const master = G(1, comp), conv = ac.createConvolver(); conv.buffer = echo(ac, low ? .8 : 1.35); const back = G(LEVEL.echo, master); conv.connect(back); const bus = {}; for (const k of ['music', 'place', 'bike', 'signal']) { bus[k] = G(LEVEL[k], master); bus[k + 'W'] = G(LEVEL[k], conv); }
  const ear = new Ear(), score = G(1, bus.music), scoreW = G(1, bus.musicW), gam = new Gamelan(ac, bank, score, scoreW, { seed, mood: 'ride' }), scene = new Scene(ac, bank, bus.place, bus.placeW, ear, ctx, seed + 5), bike = new Bike(ac, bank, bus.bike, bus.bikeW, ctx); if (low) gam.density = .5;
  const E = { ac, bus, master, gam, scene, bike, ear, far: null, march: null, walk: null, look: .7, music: 1, forced: null };
  /** Which mood fits here and now. */
  E.pickMood = () => { const h = ctx.hour, e = scene.e; if (h >= 18.6 || h < 5) return 'night'; if (e && e.td < 34 && ctx.player.speed < 4) return 'night'; return h < 9.4 ? 'morning' : h < 16.4 ? 'ride' : 'golden'; };
  E.signal = (name, g, rate = 1, at = 0, wet = .3) => { const b = bank(name); if (!b) return; const s = ac.createBufferSource(), v = G(g, bus.signal), w = G(g * wet, bus.signalW); s.buffer = b; s.playbackRate.value = rate; s.connect(v); s.connect(w); s.start(ac.currentTime + at); s.onended = () => { v.disconnect(); w.disconnect(); }; };
  E.found = () => { const home = gam.home ?? 0; const up = [0, 1, 2, 3, 5].map(i => 1 + ((home + 4) % 5) + i); up.forEach((a, i) => { E.signal(`pemade${clamp(a, ...KEYS.pemade)}`, .17 + i * .015, 1, .02 + i * .105, .6); if (i > 1) E.signal(`kantil${clamp(a + 5, ...KEYS.kantil)}`, .07, 1, .03 + i * .105, .8); }); E.signal(`jublag${home}`, .2, 1, 0, .5); E.signal(`jublag${(home + 3) % 5}`, .13, 1, .54, .5); };
  let planned = 0, moodT = 0, maybe = '', held = 0;
  /** A second group of players somewhere on the map, heard from there: made when needed, let go when far. */
  const band = (F, on, mood, h, gain, now) => {
    if (!on) { if (F) { F.v.gain.setTargetAtTime(0, now, .8); if ((F.off += .5) > 6) { F.g.hush(now); F.v.disconnect(); F = null; } } return F; }
    if (!F) { const lp = ac.createBiquadFilter(), pan = ac.createStereoPanner(), v = G(0), w = G(.8, bus.placeW); lp.type = 'lowpass'; lp.Q.value = .3; calm(lp.frequency, pan.pan); lp.connect(pan); pan.connect(v); v.connect(bus.place); v.connect(w); F = { lp, pan, v, g: new Gamelan(ac, bank, lp, G(.5, lp), { seed: seed + mood.length, mood }) }; }
    F.off = 0; F.h = h; F.lp.frequency.setTargetAtTime(clamp(5200 - h.d * 17, 900, 5200), now, .5); F.pan.pan.setTargetAtTime(h.pan * .8, now, .3); F.v.gain.setTargetAtTime(gain * h.g, now, .6); return F;
  };
  E.update = dt => {
    ear.move(ctx, dt); const now = ac.currentTime; scene.update(dt); bike.update(dt); if ((moodT -= dt) < 0) {
      moodT = .5; const m = E.forced || E.pickMood(); if (m !== maybe) { maybe = m; held = 0; } else held += .5; if (E.forced || held > 6 || !gam.want) gam.setMood(m); // a mood has to last a few seconds before the players turn to it
      const e = scene.e; let g = MOODS[gam.mood].gain; if (e) { g *= 1 - .45 * e.sanctuary - .25 * smooth(.3, 1, e.water) - .2 * smooth(.3, 1, e.rain); if (e.td < 40) g *= lerp(.55, 1, smooth(12, 40, e.td)); }
      // evenings near the palace a group rehearses: the score steps back and you hear them instead, from their place
      const s = ctx.world?.site('palace'), h = s ? ear.hear(s.x, s.z, 45) : null, reh = s && !E.forced ? during(ctx.hour, 18.7, 21.4, .25) * smooth(330, 200, h.d) : 0; E.far = band(E.far, reh > .02, 'rehearsal', h, reh * .62, now);
      // the procession on the main street carries its own gamelan; its place comes from the street life about twice a second, and when that stops the sound walks away
      const P = E.walk; if (P && ctx.mode === 'ride' && now - P.t > 2.5) E.walk = null; const q = E.walk ? ear.hear(P.x, P.z, 12) : E.march?.h, near = E.walk ? smooth(64, 28, q.d) : 0; E.march = band(E.march, near > .01, 'march', q, near * 1.2, now); g *= 1 - .98 * near;
      g *= 1 - .97 * smooth(.05, .6, reh); if (ctx.mode === 'map') g *= .8;
      for (const b of [score, scoreW]) b.gain.setTargetAtTime(g * E.music, now, 1.6); E.scoreOn = g * E.music > .02;
    } E.plan();
  };
  /** The street life says who is close: { kind, x, z, d }. Anything odd or missing is ignored. */
  E.near = o => { if (!o || !Number.isFinite(o.x + o.z)) return; if (o.kind === 'procession') E.walk = { x: o.x, z: o.z, t: ac.currentTime }; else scene.near(o); };
  /** Notes are written ahead on the audio clock; called from a timer too, so slow frames never make a hole. */
  E.plan = () => { const now = ac.currentTime; if (planned) { const late = now - planned; E.look = clamp(Math.max(late * 1.8 + .3, E.look * .995), .7, 2.6); } planned = now; // slow machine: write further ahead
    if (E.scoreOn !== false) gam.schedule(now, now + E.look); E.far?.g.schedule(now, now + E.look); E.march?.g.schedule(now, now + E.look); };
  return E;
}
export function create(ctx) {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('keliling.audio') || '{}'); } catch { } const st = { volume: saved.volume ?? .9, music: saved.music ?? .8, muted: !!saved.muted }, keep = () => { try { localStorage.setItem('keliling.audio', JSON.stringify(st)); } catch { } }; let ac = null, E = null, bank = null, down = false, timer = 0;
  const level = (tc = .12) => { if (!E) return; down = document.hidden || ctx.mode === 'pause' || st.muted; E.master.gain.setTargetAtTime(down ? 0 : st.volume ** 1.6 * (ctx.mode === 'map' ? .7 : 1), ac.currentTime, tc); clearTimeout(timer); if (down) timer = setTimeout(() => down && ac.state === 'running' && ac.suspend(), document.hidden ? 60 : 700); else if (ac.state === 'suspended') ac.resume(); };
  const A = ctx.audio = {
    get muted() { return st.muted; }, get volume() { return st.volume; }, get music() { return st.music; }, get started() { return !!ac; }, get mood() { return E?.gam.mood; },
    /** Call from a tap or key press. Safe to call again. */
    start() { if (ctx.shot || st.muted) return; if (!ac) { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; ac = new C({ latencyHint: 'balanced' }); bank ||= makeBank(); E = A.engine = build(ac, ctx, bank, { seed: Date.now() % 1e6, low: ctx.quality?.level === 'low' }); E.master.gain.value = 0; E.music = st.music * 1.25; setInterval(() => { if (ac.state === 'running' && !down) E.plan(); }, 90); level(.8); } else if (ac.state !== 'running' && !down) ac.resume(); },
    setVolume(v) { st.volume = clamp(v); keep(); level(); }, setMusic(v) { st.music = clamp(v); if (E) E.music = st.music * 1.25; keep(); }, toggle(on) { st.muted = on === undefined ? !st.muted : !on; keep(); if (!st.muted) A.start(); level(); return !st.muted; }, setMood(m) { if (E) E.forced = m || null; },
  };
  if (ctx.shot) return { update() { } };
  const wake = () => { A.start(); if (ac?.state === 'running') for (const k of G) removeEventListener(k, wake, true); }, G = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']; for (const k of G) addEventListener(k, wake, true); bank = makeBank(); // sounds are prepared while the intro shows
  document.addEventListener('visibilitychange', () => level(.02)); ctx.on('mode', () => level(.2));
  const sig = (k, f) => ctx.on(k, v => { if (E && !st.muted && !down) f(v); }); sig('bell', () => { E.signal('bell', .34, 1, 0, .35); }); sig('bump', v => E.signal('bump', .3 * clamp(typeof v === 'number' ? v : v?.strength ?? (v?.speed / 8 || .7), .25, 1), .92 + Math.random() * .16, 0, .1)); sig('found', () => E.found()); sig('uiTick', v => E.signal(v === 'back' || v === 'close' ? 'tock' : 'tick', .12, 1, 0, .1)); sig('thunder', v => E.scene.thunder(v)); sig('lightning', v => E.scene.thunder(v)); sig('teleport', () => { E.scene.e = null; E.walk = null; });
  sig('near', o => E.near(o));
  let last = 0; return { update() { const now = performance.now(), dt = clamp((now - last) / 1000, 0, .5); last = now; if (E && ac.state === 'running' && !down) E.update(dt); } }; // real time, because the game clock is capped on slow machines
}
