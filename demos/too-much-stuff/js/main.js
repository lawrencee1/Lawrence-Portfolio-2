// Puts it together: loading, your finger, what is said and heard, and what happens between two rides.
import { platform } from './platform.js';
import { REACH, Ride } from './rules.js';
import { HALF, LEG, makeRoad, placeAt } from './route.js';
import { RIDES, STUFF, UNLOCKS, opened, poolFor } from './stuff.js';
import { after, fresh, read, reward, write } from './save.js';
import { earned, starred, starsOf, tally } from './rewards.js';
import { carOf, garage } from './garage.js';
import { Show } from './view/show.js';
import { play, sound } from './sound.js';
import { called, place, say, skin, speak } from './words.js';
import { showCard } from './card.js';

const $ = (q) => document.querySelector(q), calm = matchMedia('(prefers-reduced-motion: reduce)');
let film = { at: 0, m: 0, pic: '' }, jumped = 0, show, ride, S = fresh(), mode = 'load', t = 0, held = false, want = 0, creak = 0, slowed = 1, shown = null, known = false, pics = {}, warned = {}, beat = false, wake = null, count = 0, dead = 0, told = new Set(), look = 0;
const finger = { down: false, x: 0, at: 0 }, keys = new Set(), todo = [], later = (s, fn) => todo.push([t + s, fn]);

/** Roll a new road and stand at the start of it. */
function ready(quick) {
  const pool = poolFor(S.pop), news = pool.slice(S.seen); S.seen = pool.length;
  const road = makeRoad({ pool, fresh: news, piles: S.piles, towns: S.towns }); if (S.best > 120) { road.events.push({ z: S.best, type: 'best' }); road.events.sort((a, b) => a.z - b.z); }
  ride = new Ride(road, { ride: carOf(S), stars: starred(S.care), lesson: S.rides < 1 ? 2 : S.rides < 2 && !S.pop ? 1 : 0 }); if (S.rides < 2) ride.R = { ...ride.R, calm: ride.R.calm * 0.86 };      // the first two rides are a little kinder
  todo.length = 0; warned = S.rides > 6 ? { cable: 9, branch: 9, thief: 9 } : {}; beat = S.best < 120; want = 0; film = { at: 0, m: 0, pic: '' }; shown = null; wake = null; count = 0; slowed = 1;
  told = new Set(S.skins); show.skin = S.skin; show.start(ride, road, { towns: S.towns, best: S.best }); show.stage = 'title'; mode = 'title'; $('#card').hidden = true; $('#pick').classList.remove('on'); $('#shout').className = '';
  $('#title').classList.toggle('off', !!quick); $('#hud').classList.remove('on'); const p = S.piles[0]; $('#wait').innerHTML = p ? `${`${say('yours')} ${p.ids.length} ${say('waiting')} ${say('at')} ${p.z} m`.trim()}` : ''; sound.size(0); hud(); badge();
  if (quick) go();
}
/** Something new hangs in the garage. */
function badge() { for (const b of document.querySelectorAll('.shop')) { b.innerHTML = `${say('garage')}${S.fresh.length ? `<i>${S.fresh.length}</i>` : ''}`; } }
/** While you ride: tell it the moment a skin is earned. */
function watch(dt) {
  if ((look -= dt) > 0 || ride.teeter) return; look = 0.5; const now = { ...S, tall: Math.max(S.tall, ride.best), best: Math.max(S.best, ride.z), stats: tally(S.stats, ride) };
  const id = earned(now).find((k) => !told.has(k)); if (!id) return; told.add(id); look = 1.8; play('great', 3); shout(`${say('newskin')} ${skin(id)}!`, 'gold');
}
/** Into the garage: the vehicle stands there, the road waits. */
function openGarage() {
  sound.wake(); play('tap'); ready(); $('#title').classList.add('off'); mode = 'garage'; show.shop = true;
  garage({ s: () => S, pics: () => pics, icons: (ids) => show.icons(ids), wear: (id) => { S = { ...S, skin: id, fresh: S.fresh.filter((k) => k !== id) }; play('open'); redo(); }, drive: (car) => { S = { ...S, car }; play('tap'); redo(); }, close: () => closeGarage(true) });
}
const redo = () => { ready(); $('#title').classList.add('off'); mode = 'garage'; show.wear(S.skin, carOf(S)); show.puff(0, 1, -ride.z, 26, ['#ffd21f', '#ffffff', '#ff2e7e', '#35b8f0'], { v: 4, s: 0.13, g: 5, life: 0.9 }); store(); };
function closeGarage(ride_) { if (mode !== 'garage') return; $('#garage').hidden = true; show.shop = false; show.open = 0; S = { ...S, fresh: [] }; store(); ready(); if (ride_) go(); }
function go() { if (mode !== 'title') return; mode = 'ride'; show.stage = 'ride'; $('#title').classList.add('off'); $('#hud').classList.add('on'); sound.size(ride.items.length); }

let shoutT; function shout(text, cls = '') { const e = $('#shout'); e.className = ''; void e.offsetWidth; e.textContent = text; e.className = `on ${cls}`; clearTimeout(shoutT); shoutT = setTimeout(() => { e.className = ''; }, 1500); }
function hud() {
  const h = ride.height.toFixed(1); if ($('#tall').textContent !== h) $('#tall').textContent = h; $('#folk').textContent = ride.folk; const w = say(ride.folk === 1 ? 'person' : 'people'); if ($('#people').textContent !== w) $('#people').textContent = w;
  const p = ride.route.events.find((e) => e.type === 'pile' && e.z > ride.z + 2), n = placeAt(ride.z), left = Math.ceil((n + 1) * LEG - ride.z), goal = $('#goal');
  const near = p && p.z - ride.z < left + 40; goal.classList.toggle('pile', !!near); const text = near ? `${p.ids.length} ${say('things')} ${say('inn')} ${Math.ceil(p.z - ride.z)} m` : `${place(n + 1)} ${say('inn')} ${left} m`; if (goal.firstChild.textContent !== text) goal.firstChild.textContent = text; goal.lastChild.style.transform = `scaleX(${near ? 1 - Math.min(1, (p.z - ride.z) / 300) : 1 - left / LEG})`;
}

/** The two banners: who holds out what, or build here and ride on. */
function banners() {
  const e = ride.live.find((q) => (q.type === 'stop' || q.type === 'fork') && !q.done && q.z - ride.z < 78), box = $('#pick');
  if (!e) { if (shown) { box.classList.remove('on'); shown = null; } return; }
  if (shown !== e) { shown = e; box.className = e.type; if (e.type === 'stop') for (const s of ['left', 'right']) { const [a, b] = called(e[s]); $(`#pick .${s}`).innerHTML = `${pics[e[s]] ? `<img src="${pics[e[s]]}" alt="">` : ''}<b>${a}${starsOf(S.care[e[s]]) ? ` <em class="st">${'★'.repeat(starsOf(S.care[e[s]]))}</em>` : ''}</b><span>${b}</span>`; } void box.offsetWidth; box.classList.add('on'); }
  if (e.type === 'fork') { const a = `<b>${say('build')}</b><span>${ride.folk} × ${e.place} = <em>${ride.folk * e.place}</em> ${say('people')}</span>`, b = `<b>${say('onward')}</b><span>${place(e.place + 1)}: × ${e.place + 1}</span>`; if ($('#pick .left').innerHTML !== a) { $('#pick .left').innerHTML = a; $('#pick .right').innerHTML = b; } }
  const need = e.type === 'stop' ? REACH : 0; box.dataset.side = ride.x < -need ? 'left' : ride.x > need ? 'right' : '';      // in the middle you take nothing
}
/** Say what to do about a danger, the first few times only. */
function warn() {
  const w = ride.live.find((q) => q.type === 'river' && !q.done && !q.said && q.z - ride.z < 40); if (w && !ride.awake('boat')) { w.said = true; warned.river = (warned.river || 0) + 1; if (warned.river < 4) { shout(say('still'), 'warn'); return; } }
  const e = ride.live.find((q) => ['cable', 'branch', 'thief'].includes(q.type) && !q.done && !q.said && q.z - ride.z < 46 && q.z - ride.z > 15); if (!e || (e.type !== 'thief' && ride.awake('pole')) || (e.type === 'thief' && (ride.awake('lamp') || ride.has('monkey')))) return;
  if (e.type === 'cable' ? Math.abs(ride.x) > 1.7 : e.side * ride.x < -1.1) return; e.said = true; warned[e.type] = (warned[e.type] || 0) + 1; if (warned[e.type] > 2) return;
  shout(say(e.type === 'cable' ? 'side' : e.type === 'branch' ? (e.side > 0 ? 'left' : 'right') : e.side > 0 ? 'tl' : 'tr'), 'warn');
}

function tell(e) {
  if (e.type === 'ahead') show.ahead(e.e);
  else if (e.type === 'add') { if (ride.took[e.id] && !told.has(`${e.id}*`)) { const n = S.care[e.id] || 0, st = starsOf(n + ride.took[e.id]); if (st > starsOf(n)) { told.add(`${e.id}*`); later(0.7, () => { if (mode === 'ride' && !ride.teeter) { play('open'); shout(`${'★'.repeat(st)} ${called(e.id)[0]}!`, 'gold'); } }); } } show.sync(ride); if (!show.source) play('toss'); sound.size(ride.items.length); }
  else if (e.type === 'fall') { show.fall(e.list, ride); if (ride.phase !== 'over') play(e.why === 'slide' ? 'slide' : 'fall'); show.shake = e.why === 'slide' ? 0.12 : 0.35; sound.size(ride.items.length); show.seat(ride, ride.guests); }
  else if (e.type === 'over') { mode = 'crash'; dead = t; show.over = { t: 0 }; show.source = null; play('crash'); shout(say('tipped'), 'bad'); show.shake = 0.7; $('#pick').classList.remove('on'); $('#hud').classList.remove('on'); sound.size(0); }
  else if (e.type === 'ended') later(Math.max(0, 1.15 - (t - dead)), () => finish({ crash: ride.crash }));
  else if (e.type === 'caught') { show.sync(ride); show.tell('caught'); play('caught'); shout(say('caught')); show.shake = 0.3; }
  else if (e.type === 'taller') later(0.4, () => { if (mode !== 'ride' || ride.teeter || (S.tall || 0) > ride.height) return; play('taller'); shout(say(e.than), 'big'); });
  else if (e.type === 'teeter') { play('teeter'); warned.tip = (warned.tip || 0) + 1; if (S.rides < 3 && warned.tip < 4) shout(say('under'), 'warn'); }
  else if (e.type === 'phew') { play(e.grade > 1 ? 'great' : 'phew', e.grade); shout(`${say(['', 'phew', 'nice', 'wow'][e.grade])} +${e.more}`, e.grade > 2 ? 'big good' : 'good'); show.seat(ride, e.n); if (e.grade > 1) { const p = ride.tower().pop(); if (p) show.puff(p.topX, p.topY, -ride.z, e.grade * 14, ['#ffd21f', '#ff2e7e', '#7dff8e', '#ffffff'], { v: 5, s: 0.18, g: 6, life: 1.1 }); } }
  else if (e.type === 'flap') { show.tell('flap'); play('flap'); shout(say('flap')); const o = show.tower.find((q) => q.id === 'hens'); if (o) show.puff(o.root.position.x, o.root.position.y + 0.6, -ride.z, 16, ['#ffffff', '#ffe6b8'], { v: 3, g: 3, s: 0.12, life: 1.2 }); }
  else if (e.type === 'honk') { show.tell('honk'); play('honk'); }
  else if (e.type === 'lifted') { show.tell('lifted'); const o = show.world.things.get(e.e.n); if (o) o.lift = 1.7; play('guest'); }
  else if (e.type === 'snag') { play('snag'); const o = show.world.things.get(e.e.n); if (o) o.hit = t; }
  else if (e.type === 'hole') { play('hole'); show.shake = 0.18; show.puff(e.x, 0.1, -ride.z, 8, ['#6fb4d8', '#ffffff'], { v: 2.6 }); }
  else if (e.type === 'float') { play('jump'); shout(say('float')); }
  else if (e.type === 'gate') { play('hole'); show.shake = 0.25; }
  else if (e.type === 'bump') { play('bump'); show.shake = 0.3; if (e.what === 'ducks') show.puff(e.x, 0.5, -ride.z, 14, ['#ffffff'], { v: 3, g: 4 }); }
  else if (e.type === 'blast') { play('blast'); shout(say('blast'), 'good'); show.shake = 0.4; show.puff(ride.x, 1.6, -ride.z - 2, 40, ['#ff2e7e', '#ffd21f', '#35b8f0', '#7dff8e', '#ffffff'], { v: 9, s: 0.26, g: 3, life: 1.2 }); }
  else if (e.type === 'stolen') { show.stolen(e.uid, e.e, ride); play('steal'); shout(say('stolen'), 'bad'); }
  else if (e.type === 'pile') { play('pile'); shout(say('pile'), 'big'); show.source = { x: ride.x, z: ride.z }; show.shake = 0.3; later(0.4 + e.n * 0.11, () => { show.source = null; }); }
  else if (e.type === 'pilemiss') shout(say('pilemiss'), 'bad');
  else if (e.type === 'jump') { play('jump'); jumped = ride.height; }
  else if (e.type === 'beam') { play('beam'); shout(say('beam'), 'good'); }
  else if (e.type === 'both') { show.tell('both'); shout(say('both'), 'good'); }
  else if (e.type === 'rested') { show.wake(e.id); play('count'); }
  else if (e.type === 'smash') { show.tell('smash'); play('blast'); shout(say('smash'), 'good'); show.shake = 0.4; const o = show.world.things.get(e.e.n); if (o) o.root.visible = false; show.puff(e.e.x, 1.2, -e.e.z, 34, ['#ffd21f', '#ff8a1f', '#aeb6c6', '#ffffff', '#ea2a2a'], { v: 8, s: 0.3, g: 9, life: 1.1 }); }
  else if (e.type === 'bounce') { show.fall(e.list, ride); for (const o of show.loose) if (e.list.some((i) => i.uid === o.uid)) o.life = 0.55; show.tell('bounce'); play('spring'); shout(say('bounce'), 'good'); }
  else if (e.type === 'hop') { show.tell('hop'); play('spring'); }
  else if (e.type === 'jet') { show.tell('jet'); play('jet'); shout(say('jet'), 'big'); }
  else if (e.type === 'eaten') { show.tell('eaten'); const n = show.tower.findIndex((q) => q.uid === e.uid); if (n >= 0) show.scene.remove(show.tower.splice(n, 1)[0].root); show.sync(ride); play('steal'); }
  else if (e.type === 'down') { play('down'); if (e.clean && jumped > 9) shout(say('clean'), 'good'); jumped = 0; show.shake = 0.3 * e.hard; show.puff(ride.x, 0.1, -ride.z, 10, ['#ffe6b8', '#ffffff'], { v: 3 }); }
  else if (e.type === 'sail') { play('splash'); shout(say('sail')); wake = e.e; }
  else if (e.type === 'wind') { play('wind'); shout(say('wind'), 'warn'); }
  else if (e.type === 'guest') { show.seat(ride, e.n); play('guest'); }
  else if (e.type === 'onward') { play('place'); shout(`${place(e.place)}!`, 'big'); }
  else if (e.type === 'land') { show.world.stopRoad(ride.z + 29); $('#hud').classList.remove('on'); play('place'); ride.folkThen = ride.folk; ride.tallThen = ride.height; }
  else if (e.type === 'stopped') { mode = 'village'; show.unload(ride); }
}
/** While the tower stands tall and quiet, take its picture. The best one ever is the PR photo on the card. */
function snap() {
  const m = ride.height; if (mode !== 'ride' || ride.phase !== 'ride' || ride.teeter || ride.strain > 0.32 || ride.y > 0.1 || m < 5 || t - film.at < 0.8 || m < film.m * 1.03 + 0.4 || show.tower.some((o) => o.fly < 1)) return;
  film.at = t; film.m = m; film.pic = show.photo().toDataURL('image/jpeg', 0.74);
}
/** The ride is over, one way or the other. */
function finish({ crash = null } = {}) {
  const r = { z: ride.z, crash, settled: ride.settled, folk: ride.folkThen || ride.folk, tall: ride.best, pic: film.pic, took: ride.took, caught: ride.caught, saves: ride.saves, backs: ride.backs, great: ride.great }, before = S;
  S = after(S, r); const got = S.skins.filter((k) => !before.skins.includes(k)); if (got.length) S.skin = got[got.length - 1];      // the newest coat of paint goes on at once
  r.record = S.tall > before.tall; if (r.record && film.pic) S.pic = film.pic; const w = S.won; store(); S.won = w; platform.score(S.pop); mode = 'card'; $('#hud').classList.remove('on'); $('#shout').className = '';
  badge(); showCard({ r, before, s: S, pics, art: (ids) => show.icons(ids), tick: () => play('count'), unlock: () => play('open') });
}
async function store() { if (!known) { const text = await platform.load(); if (text === null) return; const o = read(text, Object.keys(STUFF)); if (o.pop > S.pop) S = reward({ ...o, won: S.won }); known = true; } platform.save(write(S)); }

function tick(raw) {
  // time stretches a little when the tower is about to go, so you can save it
  const goal = mode === 'crash' && t - dead < 0.7 ? 0.35 : mode === 'ride' && ride.teeter ? (ride.lesson ? 0.42 : ride.has('clock') ? 0.32 : 0.58) : 1; slowed += (goal - slowed) * Math.min(1, raw * 10); const dt = raw * slowed; t += dt;
  for (let i = todo.length - 1; i >= 0; i--) if (t >= todo[i][0]) todo.splice(i, 1)[0][1]();
  if (mode === 'ride' || mode === 'crash') {
    if (keys.size) want = Math.max(-HALF, Math.min(HALF, want + ((keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)) * dt * 9));
    let left = dt; while (left > 1e-4 && ride.phase !== 'done') { const s = Math.min(left, 1 / 90); ride.step(s, want); left -= s; }
    for (const e of ride.drain()) tell(e);
    if (wake) { if (ride.z < wake.z + wake.len) show.puff(ride.x + (Math.random() - 0.5), 0.1, -ride.z + 0.4, 2, ['#ffffff', '#bdeeff'], { v: 2.4, s: 0.14 }); else wake = null; }
    if (mode === 'ride') {
      sound.tense(ride.teeter ? 1 : 0); if (ride.strain > 0.5 && (creak -= dt) < 0) { creak = 0.34 - ride.strain * 0.26; play('creak', ride.strain); }
      if (!beat && ride.z > S.best) { beat = true; play('taller'); shout(say('newbest'), 'big'); }
      watch(dt); if (ride.phase === 'ride') { banners(); warn(); } else $('#pick').classList.remove('on'); hud(); sound.engine(ride.speed, ride.items.length);
    } else { sound.engine(ride.speed, 0); sound.tense(0); }
  } else sound.engine(mode === 'title' ? 1 : 0, 0);
  show.frame(dt, t, ride);
}

const pad = $('#touch'), metres = () => (HALF * 2.6) / Math.min(innerWidth * 0.66, 400);
pad.addEventListener('pointerdown', (e) => { if (finger.down) return; sound.wake(); try { pad.setPointerCapture(e.pointerId); } catch { /* fine */ } Object.assign(finger, { down: true, id: e.pointerId, x: e.clientX, at: want }); });
pad.addEventListener('pointermove', (e) => { if (!finger.down || e.pointerId !== finger.id) return; const dx = e.clientX - finger.x; if (mode === 'title' && Math.abs(dx) > 8) go(); if (mode !== 'ride') return; want = finger.at + dx * metres(); const m = HALF - 0.4; if (Math.abs(want) > m) { want = Math.sign(want) * m; finger.x = e.clientX; finger.at = want; } });
const up = (e) => { if (e.pointerId === finger.id) finger.down = false; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (!['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code) || e.ctrlKey || e.metaKey) return; e.preventDefault(); sound.wake(); go(); keys.add(e.code); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); finger.down = false; });
for (const b of document.querySelectorAll('.shop')) b.addEventListener('click', openGarage);
addEventListener('keydown', (e) => { if (e.code === 'Escape') closeGarage(); });
$('#again').addEventListener('click', () => { sound.wake(); play('tap'); ready(true); });

let before = 0, slow = 0, seen = 0;
function frame(now) {
  requestAnimationFrame(frame); if (held) { before = now; return; }
  const raw = Math.min(0.25, (now - before) / 1000 || 0.016); before = now; sound.tick();
  slow += raw; if (++seen === 80) { if (slow / seen > 0.027) show.lower(); slow = seen = 0; }
  tick(Math.min(raw, 0.05)); show.render(); snap();
}
(async () => {
  addEventListener('error', () => platform.error()); addEventListener('unhandledrejection', () => platform.error());
  await platform.start(); platform.firstFrame();
  const [text, lang] = await Promise.all([platform.load(), platform.language(), document.fonts?.load('20px Sigmar').catch(() => {})]);
  // whoever was already good finds their skins waiting
  known = text !== null; S = read(text, Object.keys(STUFF)); { const had = S.skins.length; S = reward(S); if (S.skins.length > had) { S.skin = S.skins[S.skins.length - 1]; store(); } } document.documentElement.lang = speak(lang); $('#hint b').textContent = say('drag');
  show = new Show($('#view')); show.calm = calm.matches;
  show.landed = (o, x, y, z) => { play('land'); show.shake = Math.max(show.shake, 0.08); show.puff(x, y + 0.1, z + 0.4, o.quick ? 3 : 8, ['#ffffff', '#ffd21f', '#ff2e7e'], { v: 2.6, s: 0.1 }); }; show.settled = () => play('settle', count++); show.finished = () => finish(); show.boom = () => play('boom');
  addEventListener('resize', () => show.resize());
  sound.enable(platform.audioOn()); platform.onAudio((v) => sound.enable(v)); platform.onPause(() => { held = true; finger.down = false; keys.clear(); sound.hold(true); }); platform.onResume(() => { held = false; sound.hold(false); });
  ready(); tick(0.016); show.render();
  requestAnimationFrame((n) => { before = n; frame(n); $('#load').classList.add('off'); setTimeout(() => { $('#load').remove(); platform.ready(); }, 260); setTimeout(() => { pics = show.icons([...Object.keys(STUFF), ...Object.keys(RIDES)]); }, 500); });
  if (!platform.inside && new URLSearchParams(location.search).has('dev')) globalThis.tms = { show, go, tick, ready, finish, snap, openGarage, closeGarage, UNLOCKS, opened, get pics() { return pics; }, get ride() { return ride; }, get mode() { return mode; }, get S() { return S; }, set S(v) { S = { ...S, ...v }; }, set want(v) { want = v; }, set held(v) { held = v; } };
})();
