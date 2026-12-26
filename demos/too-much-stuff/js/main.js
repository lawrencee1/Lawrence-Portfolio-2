// Puts the test ride together: loading, your finger, what is said and heard, the ending.
import { platform } from './platform.js';
import { Ride, CRUISE } from './rules.js';
import { HALF, RIDE, remix } from './route.js';
import { Show } from './view/show.js';
import { play, sound } from './sound.js';
import { say, speak } from './words.js';

const $ = (q) => document.querySelector(q), calm = matchMedia('(prefers-reduced-motion: reduce)');
let show, ride, mode = 'load', t = 0, held = false, want = 0, creak = 0, slowed = 1, shown = null;
const finger = { down: false, x: 0, at: 0 }, keys = new Set();

let rides = 0, best = 0, known = false;
function ready() { const road = remix(RIDE, rides); ride = new Ride(road); show.start(ride, road); show.stage = 'title'; mode = 'title'; want = 0; $('#title').classList.remove('off'); $('#end').hidden = true; $('#hud').classList.remove('on'); shown = null; $('#pick').classList.remove('on'); sound.size(0); hud(); }
function go() { if (mode !== 'title') return; mode = 'ride'; show.stage = 'ride'; $('#title').classList.add('off'); $('#hud').classList.add('on'); sound.size(1); }

let shoutT; function shout(text, cls = '') { const e = $('#shout'); e.className = ''; void e.offsetWidth; e.textContent = text; e.className = `on ${cls}`; clearTimeout(shoutT); shoutT = setTimeout(() => { e.className = ''; }, 1500); }
function hud() { const h = ride.height.toFixed(1); if ($('#tall').textContent !== h) $('#tall').textContent = h; $('#count').textContent = ride.items.length; }

/** The two banners that tell you what each person is holding out. */
function banners() {
  const e = ride.live.find((q) => q.type === 'stop' && !q.done && q.z - ride.z < 62), box = $('#pick');
  if (!e) { if (shown) { box.classList.remove('on'); shown = null; } return; }
  if (shown !== e) { shown = e; for (const s of ['left', 'right']) { const [a, b] = say(e[s] === 'house' ? 'hut' : e[s]); $(`#pick .${s} b`).textContent = a; $(`#pick .${s} span`).textContent = b; } box.classList.add('on'); }
  box.dataset.side = ride.x < 0 ? 'left' : 'right';
}

/** Say what to do about a low cable or branch, the first few times only. */
let warned = 0;
function warn() {
  const e = ride.live.find((q) => (q.type === 'cable' || q.type === 'branch') && !q.done && !q.said && q.z - ride.z < 42 && q.z - ride.z > 14);
  if (!e || ride.has('pole')) return;
  const bad = e.type === 'cable' ? Math.abs(ride.x) < 1.7 : e.side * ride.x > -1.1; if (!bad) return;
  e.said = true; if (warned++ < 4) shout(say(e.type === 'cable' ? 'side' : e.side > 0 ? 'left' : 'right'), 'warn');
}

function tell(e) {
  if (e.type === 'ahead') show.ahead(e.e);
  else if (e.type === 'add') { show.sync(ride); play('toss'); sound.size(ride.items.length); }
  else if (e.type === 'fall') { show.fall(e.list, ride); play('fall'); shout(say('oops'), 'bad'); show.shake = 0.3; sound.size(ride.items.length); show.seat(ride, ride.guests); }
  else if (e.type === 'caught') { show.sync(ride); show.tell('caught'); play('caught'); shout(say('caught')); }
  else if (e.type === 'taller') later(0.45, () => { play('taller'); shout(say(e.than), 'big'); });
  else if (e.type === 'phew') { play('phew'); shout(say('phew'), 'good'); }
  else if (e.type === 'flap') { show.tell('flap'); play('flap'); shout(say('flap')); const o = show.tower.find((q) => q.id === 'hens'); if (o) show.puff(o.root.position.x, o.root.position.y + 0.6, -ride.z, 16, ['#ffffff', '#ffe6b8'], { v: 3, g: 3, s: 0.12, life: 1.2 }); }
  else if (e.type === 'honk') { show.tell('honk'); play('honk'); }
  else if (e.type === 'lifted') { show.tell('lifted'); const o = show.world.things.get(e.e.n); if (o) o.lift = 1.7; play('guest'); }
  else if (e.type === 'snag') { play('snag'); const o = show.world.things.get(e.e.n); if (o) o.hit = t; }
  else if (e.type === 'hole') { play('hole'); show.shake = 0.18; show.puff(e.x, 0.1, -ride.z, 8, ['#6fb4d8', '#ffffff'], { v: 2.6 }); }
  else if (e.type === 'float') { play('jump'); shout(say('float')); }
  else if (e.type === 'gate') { play('hole'); show.shake = 0.22; }
  else if (e.type === 'bump') { play('bump'); show.shake = 0.25; if (e.what === 'ducks') show.puff(e.x, 0.5, -ride.z, 14, ['#ffffff'], { v: 3, g: 4 }); }
  else if (e.type === 'jump') play('jump');
  else if (e.type === 'down') { play('down'); show.shake = 0.3 * e.hard; show.puff(ride.x, 0.1, -ride.z, 10, ['#ffe6b8', '#ffffff'], { v: 3 }); }
  else if (e.type === 'sail') { play('splash'); shout(say('sail')); wake = e.e; }
  else if (e.type === 'wind') { play('wind'); shout(say('wind')); }
  else if (e.type === 'guest') { show.seat(ride, e.n); play('guest'); }
  else if (e.type === 'stopped') finish();
}
let wake = null; const todo = []; const later = (s, fn) => todo.push([t + s, fn]);

let last = null;
function finish() {
  mode = 'village'; last = { things: ride.items.length, tall: ride.height, folk: ride.folk }; $('#hud').classList.remove('on'); show.unload(ride);
}
function ended() { mode = 'end'; rides++; const record = last.tall > best + 0.05 && rides > 1; best = Math.max(best, last.tall); if (known) platform.save(JSON.stringify({ v: 1, rides, best: +best.toFixed(1) })); platform.score(Math.round(best * 10)); $('#end h2').textContent = rides === 1 ? say('home') : `${say('nth')} ${rides}`; $('#end small').textContent = record ? say('record') : rides > 1 ? `${say('top')} ${best.toFixed(1)} m` : ''; $('#end p').innerHTML = `<b>${last.tall.toFixed(1)} m</b><b>${last.things} ${say('things')}</b><b>${last.folk} ${say('people')}</b>`; $('#end').hidden = false; play('taller'); $('#again').focus({ preventScroll: true }); }

function tick(raw) {
  // time stretches a little when the tower is about to go, so you can save it
  const goal = mode === 'ride' && ride.strain > 0.75 && ride.shield <= 0 ? 0.62 : 1; slowed += (goal - slowed) * Math.min(1, raw * 10); const dt = raw * slowed; t += dt;
  for (let i = todo.length - 1; i >= 0; i--) if (t >= todo[i][0]) todo.splice(i, 1)[0][1]();
  if (mode === 'ride') {
    if (keys.size) want = Math.max(-HALF, Math.min(HALF, want + ((keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)) * dt * 7.5));
    let left = dt; while (left > 1e-4) { const s = Math.min(left, 1 / 90); ride.step(s, want); left -= s; }
    for (const e of ride.drain()) tell(e);
    if (wake) { if (ride.z < wake.z + wake.len) show.puff(ride.x + (Math.random() - 0.5), 0.1, -ride.z + 0.4, 2, ['#ffffff', '#bdeeff'], { v: 2.4, s: 0.14 }); else wake = null; }
    if (ride.strain > 0.7 && (creak -= dt) < 0) { creak = 0.24; play('creak'); }
    banners(); warn(); hud(); sound.engine(ride.speed, ride.items.length);
  } else sound.engine(mode === 'title' ? 1 : 0, 0);
  show.frame(dt, t, ride);
}

const pad = $('#touch'), metres = () => (HALF * 2.5) / Math.min(innerWidth * 0.72, 420);
pad.addEventListener('pointerdown', (e) => { if (finger.down) return; sound.wake(); try { pad.setPointerCapture(e.pointerId); } catch { /* fine */ } Object.assign(finger, { down: true, id: e.pointerId, x: e.clientX, at: want }); });
pad.addEventListener('pointermove', (e) => { if (!finger.down || e.pointerId !== finger.id) return; const dx = e.clientX - finger.x; if (mode === 'title' && Math.abs(dx) > 8) go(); if (mode !== 'ride') return; want = finger.at + dx * metres(); const m = HALF - 0.3; if (Math.abs(want) > m) { want = Math.sign(want) * m; finger.x = e.clientX; finger.at = want; } });
const up = (e) => { if (e.pointerId === finger.id) finger.down = false; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (!['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code) || e.ctrlKey || e.metaKey) return; e.preventDefault(); sound.wake(); go(); keys.add(e.code); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); finger.down = false; });
$('#again').addEventListener('click', () => { sound.wake(); play('tap'); ready(); });

let before = 0, slow = 0, seen = 0;
function frame(now) {
  requestAnimationFrame(frame); if (held) { before = now; return; }
  const raw = Math.min(0.25, (now - before) / 1000 || 0.016); before = now; sound.tick();
  slow += raw; if (++seen === 80) { if (slow / seen > 0.027) show.lower(); slow = seen = 0; }
  tick(Math.min(raw, 0.05)); show.render();
}
(async () => {
  addEventListener('error', () => platform.error()); addEventListener('unhandledrejection', () => platform.error());
  await platform.start(); platform.firstFrame();
  const [text, lang] = await Promise.all([platform.load(), platform.language(), document.fonts?.load('20px Sigmar').catch(() => {})]);
  known = text !== null; try { const o = JSON.parse(text || '{}'); rides = Math.max(0, o.rides | 0); best = Math.max(0, +o.best || 0); } catch { /* start fresh */ }
  document.documentElement.lang = speak(lang); $('#hint b').textContent = say('drag'); $('#again').textContent = say('again'); $('#things').textContent = say('things');
  show = new Show($('#view')); show.calm = calm.matches;
  show.landed = (o, x, y, z) => { play('land'); show.shake = 0.08; show.puff(x, y + 0.1, z + 0.4, 8, ['#ffffff', '#ffd21f', '#ff2e7e'], { v: 2.6, s: 0.1 }); }; show.settled = () => play('settle', settledN++); show.finished = ended; show.boom = () => play('boom');
  addEventListener('resize', () => show.resize());
  sound.enable(platform.audioOn()); platform.onAudio((v) => sound.enable(v)); platform.onPause(() => { held = true; finger.down = false; keys.clear(); sound.hold(true); }); platform.onResume(() => { held = false; sound.hold(false); });
  ready(); tick(0.016); show.render();
  requestAnimationFrame((n) => { before = n; frame(n); $('#load').classList.add('off'); setTimeout(() => { $('#load').remove(); platform.ready(); }, 260); });
  if (!platform.inside && new URLSearchParams(location.search).has('dev')) globalThis.tms = { show, set rides(v) { rides = v; }, go, tick, ready, get ride() { return ride; }, get mode() { return mode; }, set want(v) { want = v; }, set held(v) { held = v; }, CRUISE };
})();
let settledN = 0;
