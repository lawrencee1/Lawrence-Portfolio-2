// Puts it all together: loading, the heist, the smash, the kitchen, and what your finger does in each.
import { platform } from './platform.js';
import { level, COUNT, TIPS } from './levels.js';
import { Heist } from './rules.js';
import { PLANETS } from './planets.js';
import { MAX_UP, TOOLS, fresh, join, perks, price, read, write } from './save.js';
import { play, sound } from './sound.js';
import { say, speak } from './words.js';
import { $, ui } from './ui.js';
import { Stage, v3 } from './view/stage.js';
import { Smash } from './view/smash.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let stage, smash, S = fresh(), H, L, perk;
let mode = 'load';                 // home, heist, leave, smash, suck, result, kitchen
let paused = false, held = false, t = 0, clock = 0, tool = 'knife', kitchenAt = 1, earned = 0, hum = null;
const finger = { down: false, moved: false, o: { x: 0, y: 0 }, p: { x: 0, y: 0 }, q: { x: 0, y: 0 } };
const keys = new Set();

let known = false;                 // have we seen the player's old save? Until then nothing may be written over it.
async function store() {
  if (!known) {
    const text = await platform.load();
    if (text === null) return;
    S = join(S, read(text)); known = true; ui.pips(S.pips);
  }
  platform.save(write(S));
}
const lookOf = (k) => PLANETS[(k - 1) % PLANETS.length];

// ---------------------------------------------------------------- heist
function land(n, replay = false) {
  S.at = n;
  L = level(n);
  perk = perks(S.up);
  H = new Heist(L, perk);
  smash.stop();
  stage.view.zoom = 1;
  const rotten = L.lap ? 0.7 : Math.max(0, (L.k - 21) / 40);
  stage.build(H, L.planet, L.planet.id === 'candy' ? 0 : rotten);
  stage.set.scale.setScalar(1);
  ui.colors(L.planet);
  ui.pips(S.pips);
  ui.picks(H.picks.length, 0);
  ui.clock(null); ui.meter(null); ui.tip(''); ui.stick(null);
  $('#result').hidden = true; $('#kitchen').hidden = true; $('#book').hidden = true; $('#stop').hidden = true;
  mode = 'home'; paused = false; keys.clear(); finger.down = false;
  ui.home(S, L.k, S.done === 0);
  if (replay) begin();
  sound.mood('home');
}

function begin() {
  if (mode !== 'home') return;
  mode = 'heist';
  ui.homeOff();
  sound.mood('sneak');
  const tip = !L.lap && TIPS[L.k];
  if (tip) ui.tip(say(tip), { red: tip === 'red', ms: L.k <= 2 ? 6500 : 4600 });
}

function heistEvents() {
  for (const e of H.drain()) {
    if (e.type === 'pip') { play('pip'); ui.pips(S.pips + H.got); }
    else if (e.type === 'hide' || e.type === 'unhide' || e.type === 'spotted' || e.type === 'ouch') play(e.type);
    else if (e.type === 'burnt') { play('burnt'); stage.shake = 0.15; }
    else if (e.type === 'bonk') {
      const g = H.guards[e.i];
      play('bonk'); ui.pips(S.pips + H.got); stage.shake = 0.22; stage.happy = 0.25; hitStop = 0.07;
      stage.burst(v3(g.p).multiplyScalar(L.R + 0.8), 16, g.kind === 'ketchup' ? ['#d4212c', '#ff6a5e'] : ['#f8bd17', '#ffe27a'], { speed: 5, size: 0.17, up: v3(g.p) });
      if (L.k === 1) ui.tip('');
    } else if (e.type === 'pick') {
      const v = v3(H.picks[e.i].v), look = L.planet;
      play('pick'); ui.picks(H.picks.length, H.picks.length - e.left);
      stage.happy = 0.55; stage.boom = 1; stage.shake = 0.25; hitStop = 0.05;
      stage.burst(v.clone().multiplyScalar(L.R + 0.3), 26, [look.flesh, look.flesh, look.pith, '#ffffff'], { speed: 6, size: 0.2, up: v });
      if (L.k === 1 && !L.lap && e.left === 2) ui.tip(say('bonk'), { ms: 5200 });
    } else if (e.type === 'escape') { play('escape'); sound.mood('run'); ui.tip(''); ui.shout(say('run')); }
    else if (e.type === 'caught') {
      const g = H.guards[e.by];
      play('caught'); ui.clock(null); ui.meter(null);
      ui.splat(g?.kind === 'ketchup' ? '#d4212c' : g?.kind === 'mill' ? '#4a4038' : g ? '#f8bd17' : L.planet.flesh);
    } else if (e.type === 'done') leave(e.ok);
  }
}

function heistStep(dt) {
  H.step(dt, direction());
  heistEvents();
  if (mode !== 'heist') return;
  const me = H.me;
  if (me.go > 0.5) { hum = (hum || 0) + dt; if (hum > 0.155) { hum = 0; play('step'); const b = v3(me.p).multiplyScalar(L.R + 0.05); if (!calm.matches) stage.burst(b, 1, ['#ffffff'], { speed: 0.8, size: 0.09, g: 0, life: 0.35 }); } }
  ui.clock(H.phase === 'escape' ? H.left : null);
  ui.meter(H.phase !== 'caught' && (me.cover < 0.995) ? me.cover : null);
}

/** Finger or keys, turned into a direction on the ground. */
function direction() {
  let x = 0, y = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x--; if (keys.has('ArrowRight') || keys.has('KeyD')) x++;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y++; if (keys.has('ArrowDown') || keys.has('KeyS')) y--;
  if (!x && !y && finger.down && finger.moved) { x = finger.p.x - finger.o.x; y = finger.o.y - finger.p.y; }
  const l = Math.hypot(x, y);
  return l ? stage.aim(x / l, y / l) : null;
}

// ---------------------------------------------------------------- after the heist
function leave(ok) {
  mode = 'leave'; clock = 0;
  ui.clock(null); ui.meter(null); ui.stick(null); ui.tip(''); ui.quiet();
  sound.mood('smash');
  if (ok) { play('lift'); ui.shout(say(H.splats ? 'ok' : 'clean')); } else { play('boom'); ui.shout(say('late')); }
}
function leaveStep(dt) {
  clock += dt;
  const k = Math.min(1, clock / 0.95);
  stage.fly = H.escaped ? k * k * 16 : 0;
  stage.view.orbit = k;
  stage.set.scale.setScalar(1 - 0.3 * k * k);
  if (k >= 1) startSmash();
}
function hoverCup() {
  // The cup waits at the top of the screen and catches everything.
  const c = stage.camera, up = v3([0, 0, 0]).setFromMatrixColumn(c.matrixWorld, 1);
  const p = up.clone().multiplyScalar(L.R * 1.4).addScaledVector(c.position.clone().normalize(), L.R * 0.2);
  const o = stage.cup.root;
  o.position.copy(p).addScaledVector(up, Math.sin(t * 2.4) * 0.12); o.quaternion.copy(c.quaternion); o.rotateX(0.45); o.rotateY(-0.5);
  o.scale.setScalar(1.15 + 0.12 * cupBeat); cupBeat *= 0.9;
  return p;
}
let cupBeat = 0, hitStop = 0, smashed = 0;
function startSmash() {
  mode = 'smash'; clock = perk.time;
  stage.set.visible = false; stage.fly = 0; stage.pad.visible = stage.arrow.visible = false;
  stage.hero.root.visible = stage.can.root.visible = false;
  smash.start(L.R);
  finger.down = false; smashed = 0;
  if (H.escaped) { ui.shout(say('smash'), true); ui.meter(1); } else {
    for (const p of smash.pieces) smash.free(p, p.dir.clone().multiplyScalar(6 + Math.random() * 9));
    smash.pay = 40; play('core'); stage.shake = 0.6; clock = 1.3;
  }
}
function smashStep(dt) {
  clock -= dt; smashed += dt;
  if (H.escaped) ui.meter(clock / perk.time);
  hoverCup();
  smash.frame(dt, t);
  if (H.escaped && smash.pieces.every((p) => !p.alive) ) clock = Math.min(clock, 0.25);
  if (clock <= 0) { mode = 'suck'; clock = 1.25; ui.meter(null); smash.suck(hoverCup()); play('grow'); }
}
function suckStep(dt) {
  clock -= dt;
  smash.pull = hoverCup(); smash.frame(dt, t);
  if (smash.core.alive && clock < 0.7) { const m = smash.core.m; m.scale.multiplyScalar(1 - dt * 3); }
  if (clock <= 0) finish();
}

let doneAt = 0;
function finish() {
  mode = 'result'; doneAt = t;
  smash.stop();
  const n = L.n, first = n > S.done, stars = H.stars;
  earned = H.got + (H.escaped ? smash.pay : 40) + (stars === 3 ? 25 : 0);
  S.pips += earned;
  S.stars[L.k] = Math.max(S.stars[L.k] || 0, stars);
  let news = smash.cored ? say('core') : '';
  if (first) {
    S.done = n;
    platform.score(S.done);
    if (TOOLS.some(([, need], i) => i && need === n) || n === 2) news = say('toy');
    if (n === COUNT) news = say('all');
  }
  S.at = first ? n + 1 : Math.min(n + 1, S.done + 1);
  store();
  play('slap');
  for (let i = 0; i < stars; i++) setTimeout(() => mode === 'result' && play('star'), 330 + i * 165);
  ui.pips(S.pips);
  ui.result({ k: L.k, title: say(H.escaped ? (H.splats ? 'ok' : 'clean') : 'late'), stars, pips: earned, news });
  sound.mood('home');
}
const nextPlanet = () => { if (mode !== 'result' || t - doneAt < 0.45) return; play('tap'); $('#result').hidden = true; land(S.at); };

// ---------------------------------------------------------------- kitchen
function openKitchen(k) {
  mode = 'kitchen'; kitchenAt = k;
  $('#home').classList.add('off'); $('#hud').style.opacity = 0;
  L = level(k); H = new Heist(L, perks(S.up)); stage.build(H, L.planet, 0); ui.colors(L.planet);
  stage.set.visible = false; stage.view.orbit = 1; stage.view.zoom = 1;
  for (const o of [stage.hero.root, stage.can.root, stage.cup.root, stage.arrow, stage.pad]) o.visible = false;
  smash.start(L.R);
  ui.kitchen(S, L.planet, tool);
  sound.mood('smash');
}
const stepKitchen = (d) => { const n = Math.min(S.done, PLANETS.length); play('tap'); openKitchen(((kitchenAt - 1 + d + n) % n) + 1); };

// ---------------------------------------------------------------- finger, mouse and keys
const at = (e) => ({ x: e.clientX, y: e.clientY });
const pad = $('#touch');
pad.addEventListener('pointerdown', (e) => {
  if (finger.down || (e.pointerType === 'mouse' && e.button)) return;
  sound.wake();
  try { pad.setPointerCapture(e.pointerId); } catch { /* fine */ }
  Object.assign(finger, { down: true, moved: false, id: e.pointerId, o: at(e), p: at(e), q: at(e) });
  if (mode === 'kitchen' && !smash.healing) {
    if (tool === 'meatball') smash.meatball(finger.p.x, finger.p.y);
    if (tool === 'popcorn') smash.kernel(finger.p.x, finger.p.y);
  }
});
pad.addEventListener('pointermove', (e) => {
  if (!finger.down || e.pointerId !== finger.id || paused) return;
  const list = (mode === 'smash' || mode === 'kitchen') && e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  finger.p = at(list.length ? list[list.length - 1] : e);
  const dx = finger.p.x - finger.o.x, dy = finger.p.y - finger.o.y, l = Math.hypot(dx, dy);
  if (!finger.moved && l > 9) { finger.moved = true; if (mode === 'home') begin(); }
  if (mode === 'heist' || mode === 'home') {
    if (l > 46) { finger.o.x += (dx * (l - 46)) / l; finger.o.y += (dy * (l - 46)) / l; }   // the middle follows, so turning round is quick
    if (finger.moved) ui.stick(finger.o, finger.p);
  } else if (mode === 'smash' || (mode === 'kitchen' && tool === 'knife')) cutTo(finger.p);
});
function cutTo(p) {
  if (!smash.healing && Math.hypot(p.x - finger.q.x, p.y - finger.q.y) > 5) { smash.slice(finger.q, p, perk.blade); blade(finger.q, p); finger.q = p; }
}
const lift = (e) => { if (e.pointerId !== finger.id) return; finger.down = finger.moved = false; ui.stick(null); };
pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift); pad.addEventListener('lostpointercapture', lift);
addEventListener('contextmenu', (e) => e.preventDefault());

// The knife leaves a short white streak.
const streak = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
streak.id = 'streak'; streak.setAttribute('aria-hidden', 'true'); streak.innerHTML = '<path/>'; pad.after(streak);
let trail = [];
function blade(a, b) { if (!trail.length) trail.push({ ...a, t }); trail.push({ ...b, t }); }
function bladeFrame() {
  if (!trail.length) return;
  trail = trail.filter((p) => t - p.t < 0.13);
  let d = '';
  if (trail.length > 1) {
    const left = [], right = [], n = trail.length - 1;
    trail.forEach((p, i) => { const q = trail[Math.min(n, i + 1)], o = trail[Math.max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1, w = (perk.blade * 0.55 * i) / n; left.push(`${(p.x - (dy / l) * w).toFixed(1)} ${(p.y + (dx / l) * w).toFixed(1)}`); right.unshift(`${(p.x + (dy / l) * w).toFixed(1)} ${(p.y - (dx / l) * w).toFixed(1)}`); });
    d = `M${left.concat(right).join('L')}Z`;
  } else trail = [];
  streak.firstChild.setAttribute('d', d);
}
/** Keys cut too: an arrow sends one long cut that way. */
function keyCut(dx, dy) {
  const c = { x: innerWidth / 2 + (dy ? (Math.random() - 0.5) * innerWidth * 0.5 : 0), y: innerHeight / 2 + (dx ? (Math.random() - 0.5) * innerHeight * 0.4 : 0) }, r = Math.max(innerWidth, innerHeight) / 2;
  const a = { x: c.x - dx * r, y: c.y - dy * r }, b = { x: c.x + dx * r, y: c.y + dy * r };
  smash.slice(a, b, perk.blade); trail = []; blade(a, b); trail.splice(1, 0, { ...c, t });
}
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') { if (!$('#book').hidden) closeBook(); else if (paused) resume(); else if (mode === 'heist') pause(); else if (mode === 'kitchen') land(S.at); return; }
  if (!ARROWS[e.code] || paused || !$('#book').hidden) return;
  if (e.target.closest?.('#tools, .sheet')) return;
  e.preventDefault(); sound.wake();
  if (mode === 'home') begin();
  if (mode === 'heist') keys.add(e.code);
  else if ((mode === 'smash' || mode === 'kitchen') && !e.repeat && !smash.healing) keyCut(...ARROWS[e.code]);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); finger.down = finger.moved = false; ui.stick(null); });

// ---------------------------------------------------------------- buttons
let before = null;
const trap = (box) => { before = document.activeElement; box.querySelector('button:not([disabled])')?.focus({ preventScroll: true }); };
function pause() { if (mode !== 'heist' || paused) return; paused = true; keys.clear(); finger.down = finger.moved = false; ui.stick(null); $('#stop').hidden = false; trap($('#stop')); sound.hold(true); }
function resume() { paused = false; $('#stop').hidden = true; sound.hold(held); sound.wake(); before?.focus?.({ preventScroll: true }); }
function closeBook() { play('tap'); $('#book').hidden = true; before?.focus?.({ preventScroll: true }); }
const tap = (q, fn) => $(q).addEventListener('click', (e) => { sound.wake(); fn(e); });
tap('#pause', pause); tap('#goOn', resume);
tap('#redo', () => { const n = L.n; resume(); land(n, true); });
tap('#toBook2', () => { resume(); land(S.at); openBook(); });
tap('#next', (e) => { e.stopPropagation(); nextPlanet(); });
tap('#result', nextPlanet);
const openBook = () => { play('tap'); ui.book(S); trap($('#book')); };
tap('#toBook', openBook);
tap('#book', (e) => { const b = e.target.closest('[data-level]'); if (e.target.closest('.close')) closeBook(); else if (b) { play('tap'); land(+b.dataset.level); } });
tap('#toKitchen', () => { play('tap'); openKitchen(((Math.max(1, S.done) - 1) % PLANETS.length) + 1); });
tap('#kitchen .close', () => { play('tap'); land(S.at); });
tap('#kitchen .prev', () => stepKitchen(-1)); tap('#kitchen .nextp', () => stepKitchen(1));
tap('#regrow', () => { if (!smash.healing) { play('grow'); smash.regrow(); } });
tap('#tools', (e) => { const b = e.target.closest('[data-tool]'); if (!b || b.disabled) return; tool = b.dataset.tool; play('tap'); ui.kitchen(S, L.planet, tool); $(`[data-tool=${tool}]`).focus({ preventScroll: true }); });
tap('#shop', (e) => {
  const b = e.target.closest('[data-up]'); if (!b) return;
  const u = b.dataset.up, l = S.up[u];
  if (l >= MAX_UP || S.pips < price(l)) { play('no'); return; }
  S.pips -= price(l); S.up[u]++; store(); play('buy');
  perk = perks(S.up); H.speed = 4.7 * perk.speed; H.coverMax = 2.6 * perk.cover;
  ui.pips(S.pips); ui.home(S, L.k, false); $(`[data-up=${u}]`)?.focus({ preventScroll: true });
});

// ---------------------------------------------------------------- every frame
let last = 0, slow = 0, seen = 0, alive = true;
function frame(now) {
  if (!alive) return;
  requestAnimationFrame(frame);
  if (held) { last = now; return; }
  const raw = Math.min(0.25, (now - last) / 1000 || 0.016); last = now;
  sound.tick();
  if (paused) return;
  // Turn the picture quality down on phones that cannot keep up.
  if (mode !== 'load') { slow += raw; if (++seen === 80) { if (slow / seen > 0.027 && stage.quality > 0) stage.setQuality(stage.quality - 1); slow = seen = 0; } }
  let dt = Math.min(raw, 0.05);
  if (hitStop > 0) { hitStop -= raw; dt *= 0.12; }
  tick(dt);
  stage.render();
}
function tick(dt) {
  t += dt;
  if (mode === 'heist') { let left = dt; while (left > 1e-4 && mode === 'heist') { const s = Math.min(left, 1 / 60); heistStep(s); left -= s; } }
  else if (mode === 'home') { H.guardsStep(dt, true); H.t += dt; for (const g of H.guards) g.fooled = false; }
  else if (mode === 'leave') leaveStep(dt);
  else if (mode === 'smash') smashStep(dt);
  else if (mode === 'suck') suckStep(dt);
  else if (mode === 'kitchen') { if (tool === 'blender') smash.hold(finger.down ? smash.touch(finger.p.x, finger.p.y).multiplyScalar(1.02) : null); else smash.hold(null); smash.frame(dt, t); }
  if (mode === 'home' || mode === 'heist' || mode === 'leave') stage.heistFrame(dt, t, H);
  bladeFrame();
  stage.bitsStep(dt);
  stage.cameraFrame(dt, t);
}

async function start() {
  addEventListener('error', () => platform.error());
  addEventListener('unhandledrejection', () => platform.error());
  await platform.start();
  platform.firstFrame();                                    // the loading picture is on screen
  const [text, lang] = await Promise.all([platform.load(), platform.language(), document.fonts?.load('20px Shrikhand').catch(() => {})]);
  document.documentElement.lang = speak(lang);
  known = text !== null;
  S = read(text);
  try { stage = new Stage($('#view')); } catch (e) { $('#load').innerHTML = '<p>Juicy Heist</p><span>WebGL?</span>'; platform.error(); return; }
  stage.calm = calm.matches;
  smash = new Smash(stage);
  smash.on = (what) => { play(what); if (what === 'pop' || what === 'slice') { cupBeat = 1; if (mode === 'smash') ui.pips(S.pips + H.got + smash.pay); } };
  perk = perks(S.up);
  ui.words();
  addEventListener('resize', () => stage.resize());
  $('#view').addEventListener('webglcontextrestored', () => { stage.planet.look = null; land(S.at); });
  sound.enable(platform.audioOn());
  platform.onAudio((v) => sound.enable(v));
  platform.onPause(() => { if (mode !== 'load') store(); held = true; finger.down = finger.moved = false; keys.clear(); ui.stick(null); sound.hold(true); });
  platform.onResume(() => { held = false; sound.hold(paused); });
  land(S.at);
  stage.cameraFrame(0, 0); stage.heistFrame(0.016, 0, H); stage.render();
  requestAnimationFrame((n) => { last = n; frame(n); });
  requestAnimationFrame(() => requestAnimationFrame(() => { $('#load').classList.add('off'); setTimeout(() => { $('#load').remove(); platform.ready(); }, 260); }));   // ready only once the loading picture is gone
  if (!platform.inside && new URLSearchParams(location.search).has('dev')) globalThis.juicy = { stage, smash, get S() { return S; }, set S(v) { S = v; }, get H() { return H; }, get mode() { return mode; }, get L() { return L; }, land, begin, openKitchen, finger, sound, tick, keys, set held(v) { held = v; }, draw: () => stage.render(), set tool(v) { tool = v; } };
}
start();
