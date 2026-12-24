// Iron Echo: wires tracking, robots, fight, stage, sound and page together.
// The page comes up first with only the menus. The 3D part loads behind the title.
import { UI } from './ui.js';
import { AudioEngine } from './audio.js';

const $ = (id) => document.getElementById(id);
const CAL_KEY = 'iron-echo-calibration';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

const game = {
  screen: 'title', data: undefined, mode: 'league', foeId: '',
  source: null, usingCamera: false, calibrating: false,
  player: null, foe: null, fight: null, paused: false, live: false,
  excitement: 0.25, afterCalibration: null, calDone: 0, calTime: 0, calStep: '', saved: false, camTicket: 0, endTimer: 0,
  wait: null, hold: 0, lost: 0, back: 0, away: false, still: 0, tries: 0, moveTime: 0,
};

/* A click may come before the 3D part is ready: it is kept and answered as soon as it can be. */
let ready = false, wanted = null;
const soon = (fn) => (...a) => { if (ready) return fn(...a); wanted = () => fn(...a); ui.show('loading', { message: 'Getting the ring ready' }); };

const ui = new UI($('ui'), {
  onCamera: soon(() => startCamera()), onKeyboard: soon(() => startKeyboard()), onMode: soon((m, f) => startMode(m, f)),
  onRecalibrate: () => { if (ready) calibrate(game.live ? resume : openMove); }, onSkipCalibration: () => skipStep(), onReady: () => openLadder(),
  onPause: () => pause(), onResume: () => resume(), onQuit: () => openLadder(),
  onNext: () => next(), onRetry: () => startMode(game.mode, game.foeId),
  onPress: (act) => audio.play(/camera|keyboard|league|next|retry|ready/.test(act) ? 'confirm' : 'click', { strength: 0.6 }),
  onSetting: (k, v) => { if (ready) applySetting(k, v); else soundSetting(k, v); },
});
ui.showDelay = params.has('debug');
ui.show('title');

const audio = new AudioEngine();
for (const k of ['volume', 'muted', 'music']) soundSetting(k, ui.settings[k]);
music('title');
/* Browsers only allow sound after a click or a key, so the first one of any kind starts it. */
const GESTURES = ['pointerdown', 'pointerup', 'click', 'keydown'];
const wake = async () => { if (await audio.unlock()) for (const g of GESTURES) removeEventListener(g, wake, true); };
for (const g of GESTURES) addEventListener(g, wake, true);

function soundSetting(key, value) {
  if (key === 'volume') audio.volume = +value;
  else if (key === 'muted') audio.muted = !!value;
  else if (key === 'music') music(trackFor(game.screen));
}
function trackFor(s) {
  if (s === 'fight' || s === 'versus') return game.mode === 'mirror' ? 'rest' : game.foeId === 'dredge' && game.mode === 'league' ? 'final' : 'fight';
  return s === 'rest' ? 'rest' : 'title';
}
function music(name) { audio.music(ui.settings.music === false ? null : name); }

/* ---------- the heavy part ---------- */
/** Lets the page draw and answer clicks between two heavy steps. A hidden tab draws nothing, hence the timeout. */
const breathe = () => new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); })); });
await breathe();
let modules;
try {
  modules = await Promise.all([
    import('../vendor/three/three.bundle.min.js'), import('./pose.js'), import('./track/solver.js'), import('./track/tracker.js'), import('./track/overlay.js'), import('./track/virtual.js'),
    import('./robots/rig.js'), import('./robots/designs.js'), import('./stage/stage.js'), import('./stage/arena.js'), import('./stage/fx.js'), import('./stage/camera.js'), import('./fight/combat.js'), import('./fight/roster.js'), import('./track/moves.js'), import('./fight/defence.js')]);
} catch (e) {
  if (!(e instanceof SyntaxError) && window.tryAgain?.()) await new Promise(() => {});      // the page is about to load again
  failed('Some files did not load. Check your connection, then load the page again.', e);
}
const [THREE, { makePose }, { PoseSolver }, { Tracker }, { drawOverlay }, { VirtualSource, ScriptedSource, ATTRACT_SCRIPT }, { Robot }, { DESIGNS }, { Stage }, { Arena }, { Fx }, { CameraRig }, { Fight }, { ROSTER }, { Moves }, { Defence }] = modules;
function failed(message, e) { ui.show('error', { title: 'The game could not start', message, fatal: true }); throw e; }

const video = $('cam');
const solver = new PoseSolver(), moves = new Moves();
await breathe();
let stage, arena;
try { stage = new Stage($('view')); await breathe(); arena = new Arena(stage); } catch (e) { failed('This browser could not open 3D graphics. Close other tabs, or try a current version of Chrome, Edge, Firefox or Safari.', e); }
const fx = new Fx(stage.scene);
const rig = new CameraRig(stage.camera);
await breathe();

const pose = makePose();
const attract = new ScriptedSource(ATTRACT_SCRIPT);
let virtual = null, lastFrame = null, lastAspect = 4 / 3, seenAt = -1e9;
game.foeId = ROSTER[0].id;

const pipLook = { mirrored: true, quality: 0 };
const tracker = new Tracker({
  video,
  onFrame(frame, aspect) {
    lastFrame = frame; lastAspect = aspect; seenAt = performance.now();
    solver.push(frame, aspect);
    if (ui.pip.isConnected) { pipLook.quality = solver.status.quality; drawOverlay(ui.pip, video, frame, pipLook); }
  },
  onState({ state, message, code, progress, detail }) {
    if (state === 'error') {
      if (game.source !== solver && game.screen !== 'loading') return;   // switched to keyboard meanwhile
      audio.muffle(0.6); ui.show('error', { message, code });
    } else if (state === 'running') {
      // Unplugged and silent cameras come back by themselves: return to wherever the player was.
      if (ui.screen === 'error' && game.usingCamera) { if (game.live && game.screen === 'fight') pause(true); else { audio.muffle(0); ui.show(game.screen, game.data); } }
    } else if (game.screen === 'loading') ui.show('loading', { message, progress, detail });
  },
});

for (const [k, v] of Object.entries(ui.settings)) applySetting(k, v);

function applySetting(key, value) {
  if (key === 'quality') stage.setQuality(value);
  else if (key === 'view') { if (game.screen === 'fight') rig.view = value; }
  else if (key === 'smoothing') solver.options.smoothing = +value;
  else if (key === 'assist') { if (game.fight) game.fight.assist = +value; }
  else if (key === 'model') { if (game.usingCamera) tracker.setModel(value); }
  else if (key === 'camera') { if (game.usingCamera) openTracker(); }
  else soundSetting(key, value);
}

/* ---------- robots ---------- */
function spawn(slot, id, z) {
  if (game[slot]?.design.id === id) { game[slot].setDamage(0); place(slot, z); game[slot].reset(); return game[slot]; }
  drop(slot);
  const r = new Robot(DESIGNS[id]);
  r.onStep = (foot, strength, point) => { audio.play('step', { strength: strength * (slot === 'player' ? 0.8 : 1), pan: panOf(point) }); fx.splash(point, 0.12 * strength); };
  r.onImpact = (strength, point) => {
    audio.play('fall', { strength, pan: panOf(point) });
    fx.splash(point, strength); arena.impact(point, strength); rig.shake(0.5 * strength);
  };
  stage.scene.add(r.group);
  game[slot] = r;
  place(slot, z);
  arena.follow(game.player?.group, game.foe?.group);
  return r;
}
function place(slot, z) {
  const g = game[slot].group;
  g.position.set(0, 0, z); g.rotation.set(0, z > 0 ? 0 : Math.PI, 0);
}
function drop(slot) {
  if (!game[slot]) return;
  stage.scene.remove(game[slot].group); game[slot].dispose(); game[slot] = null;
  arena.follow(game.player?.group, game.foe?.group);
}
const ndc = new THREE.Vector3();
function panOf(p) { return THREE.MathUtils.clamp(ndc.copy(p).project(stage.camera).x * 0.7, -1, 1) || 0; }

/* ---------- screens ---------- */
/** The fight is seen the way the player chose; every other screen films the robots from outside. */
function show(name, data) { game.screen = name; game.data = data; game.still = 0; rig.view = name === 'fight' ? ui.settings.view : 'behind'; ui.show(name, data); }
/** Runs fn after some seconds of play. Stops with the game, so nothing starts behind a pause or a camera error. */
function later(seconds, fn) { game.wait = { t: seconds, fn }; }
/** The player's robot alone on the deck, `x` to the side to leave room for a menu. */
function alone(mode, x) {
  audio.muffle(0); game.live = game.paused = game.away = false; game.fight = game.wait = null; game.hold = 0;
  drop('foe'); fx.clear(); spawn('player', 'halyard', 0.01);
  rig.mode = mode; rig.focus = null; rig.framing.x = innerWidth > innerHeight ? x : 0; music('title');
}
const openTracker = () => tracker.start({ deviceId: ui.settings.camera || undefined, model: ui.settings.model || 'auto' });

async function startCamera() {
  const ticket = ++game.camTicket;
  show('loading', { message: 'Waking up the tracker' });
  const ok = await openTracker();
  if (!ok || ticket !== game.camTicket) return;
  dropVirtual(); game.usingCamera = true; game.source = solver; moves.clear(); game.fight?.useCamera(true);
  ui.cameras(await tracker.listCameras());
  if (ticket !== game.camTicket) return;
  game.saved = false;
  try { const saved = localStorage.getItem(CAL_KEY); if (saved) game.saved = solver.importCalibration(JSON.parse(saved)); } catch { /* start fresh */ }
  if (game.live) resume(); else show('camera', { saved: game.saved });
}
function startKeyboard() {
  game.camTicket++; tracker.stop();
  game.usingCamera = game.calibrating = false; lastFrame = null; ui.handsFree(null);
  dropVirtual(); virtual = new VirtualSource(document.body); game.source = virtual; game.fight?.useCamera(false);
  if (game.live) resume(); else openLadder();
}
function dropVirtual() { virtual?.dispose(); virtual = null; }

function calibrate(after) {
  if (!game.usingCamera) return after();
  game.afterCalibration = after; game.calibrating = true; game.calDone = game.calTime = 0; game.calStep = ''; game.paused = true;
  solver.beginCalibration(); show('calibrate');
  if (!game.live) rig.mode = 'mirror';
}
/** Skip, or a step that takes too long. Nobody gets stuck: the solver learns the rest while they play. */
function skipStep() {
  if (game.calibrating && solver.calibration.step === 'wide') { solver.skipStep(); game.calTime = 0; return; }
  if (game.calibrating || !game.saved) solver.skipCalibration();
  if (game.calibrating) finishCalibration(); else openMove();
}
function finishCalibration() {
  game.calibrating = false; ui.countdown(0); moves.clear();
  if (solver.calibration.step === 'done') { game.saved = true; try { localStorage.setItem(CAL_KEY, JSON.stringify(solver.exportCalibration())); } catch { /* private window */ } }
  audio.play('calibrated');
  const go = game.afterCalibration || openMove; game.afterCalibration = null; go();
}
/** "It moves with you": a moment alone with the robot before anyone hits back. */
function openMove() {
  if (!game.usingCamera) return openLadder();
  alone('mirror', 0.12); guarding.clear(); game.tries = 0; game.moveTime = 0; show('move');
}
function openLadder() { alone('mirror', 0.35); show('ladder', { roster: ROSTER, usingCamera: game.usingCamera }); }

/** Wherever the player stands now is their usual place. Without this, coming back a step to the side would count as one long dodge. */
function settle() { game.fight?.guarding.clear(); guarding.clear(); moves.clear(); }
function startMode(mode, foeId) {
  audio.muffle(0); fx.clear(); rig.framing.x = 0; rig.focus = null; clearTimeout(game.endTimer);
  game.mode = mode; game.paused = game.away = false; game.live = true; game.wait = null; game.fight = null; game.hold = game.lost = 0; settle();
  if (mode === 'mirror') {
    drop('foe'); spawn('player', 'halyard', 0.01);
    rig.mode = 'mirror'; show('fight', { mode }); music('rest'); return;
  }
  game.foeId = foeId || ROSTER[0].id;
  const foe = ROSTER.find((r) => r.id === game.foeId);
  show('versus', { player: DESIGNS.halyard, foe, mode });
  audio.play('horn'); music(trackFor('fight'));
  const build = () => {
    spawn('player', 'halyard', 0.8); spawn('foe', game.foeId, -0.8);
    const fight = game.fight = new Fight({ player: game.player, foe: game.foe, foeId: game.foeId, assist: +(ui.settings.assist ?? 1), practice: mode === 'practice', camera: game.usingCamera });
    rig.mode = 'fight';
    later(3.2, () => { show('fight', { mode, foe }); if (fight.state.phase === 'intro') fight.startRound(); });
  };
  // Building a new opponent takes a moment: let the versus screen appear first.
  if (manual || game.foe?.design.id === game.foeId) build(); else later(0.06, build);
}
function next() {
  if (game.screen === 'rest') { show('fight', { mode: game.mode }); settle(); game.fight.startRound(); music(trackFor('fight')); return; }
  const i = ROSTER.findIndex((r) => r.id === game.foeId);
  if (game.fight?.state.winner === 'player' && ROSTER[i + 1]) startMode('league', ROSTER[i + 1].id); else openLadder();
}
/** away: the player left the picture. The game waits and carries on when they are back. */
function pause(away = false) {
  if (!game.live || game.screen !== 'fight' || ui.screen === 'pause') return;
  game.paused = true; game.away = away; game.back = 0; audio.muffle(0.6); ui.show('pause', { away });
}
function resume() {
  if (!game.live) return;
  game.paused = game.away = false; game.lost = 0; audio.muffle(0); settle();
  if (game.fight?.state.phase === 'rest') return show('rest', { state: game.fight.state });   // between rounds: the break goes on
  game.screen = 'fight'; game.data = { mode: game.mode, resumed: true }; rig.view = ui.settings.view;
  ui.show('fight', game.data);
  if (game.fight?.state.phase === 'fighting') { game.hold = game.usingCamera ? 1.4 : 0.5; if (game.usingCamera) ui.callout('Fists up', 'big'); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(game.usingCamera); });

/* ---------- fight events ---------- */
const DODGED = { down: 'Ducked it', back: 'Out of reach' };
const LABEL = { jab: 'Jab', cross: 'Cross', hook: 'Hook', uppercut: 'Uppercut', body: 'Body shot' };
const PAINT = { halyard: 0x2f7d6b, bollard: 0xe0a81c, tern: 0xe8e4d8, dredge: 0x9c3a22 };
const lastBlow = new THREE.Vector3(0, 0, -1);

const foeName = () => ROSTER.find((r) => r.id === game.foeId).name;
function onEvent(e) {
  const pan = e.point ? panOf(e.point) : 0, mine = e.who === 'player';
  switch (e.type) {
    case 'swing': audio.play('whoosh', { strength: Math.min(1, e.speed / 7), pan: (e.hand === 'R') === mine ? 0.25 : -0.25 }); break;
    case 'telegraph': ui.telegraph(e.hand, e.ms, e.punch); audio.play('servo', { strength: 0.7, pan: e.hand === 'L' ? 0.4 : -0.4 }); break;
    case 'hit': {
      const target = mine ? game.foe : game.player;
      target.react(e.target, e.dir, e.strength, e.point); rig.impact(e);
      fx.paint = PAINT[target.id]; fx.sparks(e.point, e.dir, e.strength); lastBlow.copy(e.dir);
      audio.play(e.heavy ? 'heavy' : 'jab', { strength: 0.35 + e.strength * 0.65, pan });
      if (e.heavy) {
        fx.shock(e.point, e.strength); fx.steam(e.point, e.dir, e.strength); fx.oil(e.point, e.dir); arena.impact(e.point, e.strength * 0.6);
        stage.slowmo(0.12, reduced ? 0.03 : 0.09); arena.flash(0.35 * e.strength);
        audio.play('cheer', { strength: 0.4 + e.strength * 0.4 });
      }
      stage.hitFx?.((mine ? 0.25 : 0.7) * e.strength);
      if (mine) ui.callout(e.tag === 'perfect' ? `Perfect ${(LABEL[e.punch] || 'hit').toLowerCase()}` : LABEL[e.punch] || 'Hit', e.heavy || e.tag === 'perfect' ? 'heavy' : 'hit');
      game.excitement = Math.min(1, game.excitement + 0.08 + e.strength * 0.2);
      break;
    }
    case 'block':
      (mine ? game.foe : game.player).react('arms', e.dir, e.strength * 0.7);
      fx.sparks(e.point, e.dir, e.strength * 0.4); audio.play('block', { strength: e.strength, pan });
      rig.impact(e); if (!mine) { ui.callout('Blocked', 'block'); ui.guarded(); }
      break;
    case 'dodge': if (e.who === 'foe') { ui.callout(DODGED[e.how] || 'Slipped it', 'dodge'); audio.play('whoosh', { strength: 0.5 }); game.excitement = Math.min(1, game.excitement + 0.1); } break;
    case 'down': {
      const r = mine ? game.foe : game.player;   // `who` threw the last punch
      r.fall(lastBlow); if (!mine) audio.muffle(0.6); rig.focus = r; rig.mode = 'down'; rig.impact(e);
      stage.slowmo(0.25, reduced ? 0.1 : 0.5); arena.flash(0.8); audio.play('cheer', { strength: 1 }); audio.play('thunder', { strength: 0.6 });
      game.excitement = 1; break;
    }
    case 'cancel': ui.telegraphOff(e.hand); break;
    case 'hurt':
      if (e.hurt === 'foe') { ui.callout(`${foeName()} is hurt`, 'big'); audio.play('cheer', { strength: 0.8 }); game.excitement = 1; }
      else { ui.callout('Hurt. Cover up', 'warn'); audio.muffle(0.35); }
      break;
    case 'steady': if (mine === false) audio.muffle(0); break;
    case 'strain': ui.callout('Arms tired. Slip or duck', 'warn'); break;
    case 'read': ui.callout(`${foeName()} reads your ${(LABEL[e.punch] || 'punch').toLowerCase()}`, 'warn'); break;
    case 'slowed': ui.callout(`${foeName()} slows down`, 'warn'); break;
    case 'winded': ui.callout(mine ? 'Out of steam. Breathe' : `${foeName()} is out of steam`, 'warn'); break;
    case 'count': audio.play('count', { strength: 0.4 + e.n * 0.06, n: e.n }); break;
    case 'up': rig.mode = 'fight'; audio.muffle(0); ui.callout(e.who === 'player' ? 'You are up' : `${foeName()} is up`, 'big'); audio.play('cheer', { strength: 0.8 }); break;
    case 'bell': audio.play('bell', { strength: e.start ? 1 : 0.4 }); if (!e.start && game.fight.state.phase === 'rest') { show('rest', { state: game.fight.state }); music('rest'); } break;
    case 'ready': if (game.screen === 'rest') next(); break;
    case 'phase': ui.callout('She is not done', 'warn'); audio.play('horn'); arena.flash(0.8); game.excitement = 1; break;
    case 'round': ui.callout(`Round ${e.n}`, 'big'); break;
    case 'over': {
      const winner = e.winner === 'player' ? game.player : game.foe;
      rig.focus = winner; rig.mode = 'victory'; audio.muffle(0); audio.play('horn'); audio.play('cheer', { strength: 1 }); arena.flash(1);
      const fight = game.fight, id = game.foeId;
      later(3.6, () => {
        game.live = false;
        show('result', { winner: e.winner, how: e.how, foe: ROSTER.find((r) => r.id === id), stats: fight.state.stats, advice: e.winner === 'player' ? '' : fight.state.advice?.text, last: id === ROSTER.at(-1).id });
        music('title');
      });
      break;
    }
  }
}

/* ---------- a player two metres from the keyboard ---------- */
const hand = { x: 0.5, y: 0.5, holding: true };
let raised = false;
/** One raised hand moves a big pointer on menu screens, so nobody has to walk back to the laptop.
 *  Two hands up is a guard or a cheer, not pointing, so nothing is pressed by a boxer who is just standing there. */
function handsFree(now) {
  raised = false;
  const image = now - seenAt < 500 ? lastFrame?.image : null;
  if (!game.usingCamera || !image || game.calibrating || ui.screen === 'versus' || (ui.screen === 'fight' && game.mode === 'league')) return ui.handsFree(null);
  const at = (i, k) => image[i * 4 + k], span = Math.max(0.08, Math.abs(at(11, 0) - at(12, 0))), tall = span * lastAspect;
  const l = at(15, 3) > 0.5 ? at(15, 1) : 2, r = at(16, 3) > 0.5 ? at(16, 1) : 2, left = l < r, w = left ? 15 : 16, s = left ? 11 : 12;
  if (Math.min(l, r) > at(s, 1) + tall * 0.55 || Math.abs(l - r) < tall * 0.5) return ui.handsFree(null);
  // A hand held up beside the shoulder is the middle of the screen, so either hand reaches every button. Mirrored: right is right.
  const x = 0.5 - ((at(w, 0) - at(s, 0)) / span + (left ? -0.3 : 0.3)) * 0.75, y = 0.66 + (at(w, 1) - at(s, 1)) / tall * 0.73;
  hand.x += (THREE.MathUtils.clamp(x, 0, 1) - hand.x) * 0.35; hand.y += (THREE.MathUtils.clamp(y, 0, 1) - hand.y) * 0.35;
  raised = true; ui.handsFree(hand);
}

/** The one thing that would help right now, or nothing. */
let slowFor = 0;
function advice(s, real) {
  if (s.hint || !s.tracking) return s.hint;
  const i = lastFrame?.image, fps = tracker.stats.cameraFps;
  if (i && Math.abs(i[44] - i[48]) * lastAspect > 0.42) return 'Too close. Take a step back';
  slowFor = fps > 0 && fps < 20 ? slowFor + real : 0;
  return slowFor > 3 ? 'More light, please. Your camera slows down in the dark' : null;
}

const STEP_LIMIT = 20, START_IN = 5, BACK_IN = 3, MOVE_LIMIT = 30;   // seconds
const out = (a, axis) => a.u[axis] * 0.52 + a.f[axis] * 0.48;       // how far the wrist is from the shoulder along an axis, -1..1
/** The five moves of the warm-up, each ticked when the game has seen it the way a fight would. */
const fist = (a) => a.u.y * 0.47 + a.f.y * 0.53, low = [0, 0];
const TRIED = [
  () => guarding.wall && !guarding.evading,
  () => /left|right/.test(guarding.evading),
  () => guarding.evading === 'down',
  (p) => Math.min(out(p.armL, 'z'), out(p.armR, 'z')) < -0.8,
  // One fist climbs from its lowest point of the last moment to the chin while the other stays: both together is a guard going up.
  (p, dt) => {
    const up = [p.armL, p.armR].map((a, i) => { const y = fist(a); low[i] = Math.min(y, low[i] + dt * 0.9); return y - low[i]; });
    return [p.armL, p.armR].some((a, i) => up[i] > 0.42 && up[1 - i] < 0.18 && a.f.y > 0.5 && out(a, 'z') < -0.25);
  },
];

/** Screens that move on by themselves, and a fight that waits for a player who walked off. */
function attend(real) {
  const s = solver.status, on = ui.screen;
  if (game.calibrating) {
    if (on !== 'calibrate') return;
    const c = solver.calibration; ui.calibration(c);
    if (c.step !== game.calStep) { if (game.calStep && c.step !== 'none') audio.play('confirm', { strength: 0.7 }); game.calStep = c.step; game.calTime = 0; }
    if (c.step === 'done') { ui.countdown(0); if ((game.calDone += real) > 0.8) finishCalibration(); return; }     // let "All set" be read
    if (s.tracking) game.calTime += real;
    const left = STEP_LIMIT - game.calTime;
    ui.countdown(left < 8 ? Math.max(1, Math.ceil(left)) : 0);
    if (left <= 0) skipStep();
  } else if (on === 'camera') {
    if (!s.tracking || s.quality < 0.45 || trackView.hint) game.still = 0; else if (!raised) game.still += real;
    ui.countdown(game.still > 1 ? Math.max(1, Math.ceil(START_IN + 1 - game.still)) : 0);
    if (game.still > START_IN + 1) calibrate(openMove);
  } else if (on === 'move') {
    game.moveTime += s.tracking ? real : real * 0.3;
    if (s.tracking && game.moveTime > 0.8) for (let i = 0; i < TRIED.length; i++) if (TRIED[i](pose, real) && !(game.tries & 1 << i)) { game.tries |= 1 << i; ui.tried(i); audio.play('confirm', { strength: 0.6 }); if (game.tries === 2 ** TRIED.length - 1) later(1.8, openLadder); }
    if (game.moveTime > MOVE_LIMIT && !raised) openLadder();
  } else if (on === 'pause' && game.away) {
    if (!s.tracking) game.back = 0; else if (!raised) game.back += real;
    ui.countdown(s.tracking ? Math.max(1, Math.ceil(BACK_IN - game.back)) : 0);
    if (game.back > BACK_IN) resume();
  } else if (on === 'fight' && game.fight) {
    game.lost = s.tracking ? 0 : game.lost + real;
    if (game.lost > 1.8 && game.fight.state.phase !== 'over') pause(true);
  }
}

/* ---------- loop ---------- */
const flipped = makePose(), SIDES = [['armL', 'armR'], ['armR', 'armL'], ['legL', 'legR'], ['legR', 'legL']];
/** Face to face the robot works like a mirror: your left hand is the hand on the left of the screen. In a fight you stand behind it and nothing is flipped. */
function mirrored(p) {
  const o = flipped, turn = (a, b) => { a.copy(b); a.y = -a.y; a.z = -a.z; };
  o.t = p.t; o.conf = p.conf; o.root.copy(p.root); o.root.x = -o.root.x;
  turn(o.pelvis, p.pelvis); turn(o.torso, p.torso); turn(o.head, p.head);
  for (const [a, b] of SIDES) { const m = o[a], n = p[b]; m.conf = n.conf; m.u.copy(n.u); m.u.x = -m.u.x; m.f.copy(n.f); m.f.x = -m.f.x; if (m.h) { m.h.copy(n.h); m.h.x = -m.h.x; } }
  return o;
}

const guarding = new Defence();
const camView = { player: null, foe: null }, mood = { excitement: 0, danger: 0 };
const trackView = { state: '', quality: 0, fps: 0, latencyMs: 0, hint: null, legsVisible: false };
let then = performance.now(), uiTick = 0;

function frame() {
  if (!manual) requestAnimationFrame(frame);
  const now = performance.now(), real = Math.min(0.05, Math.max(0, (now - then) / 1000)); then = now;
  tick(now, real, true);
}
let manual = false;
function tick(now, real, draw) {
  const dt = real * stage.timeScale;
  if (virtual) {
    virtual.enabled = game.live && ui.screen === 'fight';
    virtual.down = game.fight?.state.phase === 'down' && game.fight.state.downWho === 'player';
    virtual.update(real);
  }
  // A punch is over in a tenth of a second. On a slow screen the fight takes two or three steps per picture, or it would miss half of them.
  const source = game.source && game.screen !== 'title' ? game.source : attract, parts = game.fight ? Math.min(3, Math.max(1, Math.round(real * 60))) : 1;
  const at = (i) => now - real * 1000 * (1 - i / parts);
  const look = (t) => { source.sample(t, pose); if (source === solver) moves.apply(pose); };
  look(at(1));
  if (game.usingCamera) attend(real);

  const fight = game.fight, open = !game.paused && ui.screen === game.screen;   // false while a pause, an error or the camera setup covers the game
  if (open && game.wait && (game.wait.t -= real) <= 0) { const { fn } = game.wait; game.wait = null; fn(); }
  if (fight && game.fight === fight && open) {
    if (game.hold > 0) { game.hold -= real; game.player.applyPose(pose, dt); }
    else {
      for (let i = 1; i <= parts && game.fight === fight && !(game.hold > 0); i++) {
        if (i > 1) look(at(i));
        for (const e of fight.update(dt / parts, at(i), pose)) onEvent(e);
      }
      const s = fight.state;
      if (game.screen === 'fight') { ui.hud(s); if (s.phase === 'fighting' && game.usingCamera) ui.defence(s.player); }
      game.player.setDamage(1 - s.player.health / 100); game.foe.setDamage(1 - s.foe.health / 100);
      if (s.phase === 'down') (s.downWho === 'foe' ? game.foe : game.player).rise(s.riseProgress);
      mood.danger = s.phase === 'fighting' ? Math.max(0, 1 - s.player.health / 45) : 0;
    }
  } else if (!fight && game.player) {
    game.player.applyPose(rig.mode === 'mirror' ? mirrored(pose) : pose, dt); mood.danger = 0;
    // Mirror shows the same signs, so that blocking and dodging can be learned in peace.
    if (game.usingCamera && open && (game.screen === 'fight' || game.screen === 'move')) { guarding.update(dt, game.player, flipped); if (game.screen === 'fight') ui.defence(guarding, true); }
  }

  game.excitement += (0.25 - game.excitement) * (1 - Math.exp(-real * 0.35));
  mood.excitement = game.excitement;
  camView.player = game.player; camView.foe = game.foe;
  if (game.player) {
    const v = game.player.volumes;
    fx.trail(game.player, dt); audio.motor(Math.min(1, Math.max(v.fistL.v.length(), v.fistR.v.length()) / 7));
  }
  if (game.foe) fx.trail(game.foe, dt);
  rig.update(real, camView); fx.close = rig.inside; fx.update(dt); arena.update(dt, now / 1000, mood); audio.update(real, mood);
  if (draw) stage.render(real);

  if ((uiTick += real) > 0.05) {
    if (game.usingCamera) {
      const s = solver.status, t = tracker.stats;
      trackView.state = s.tracking ? 'tracking' : 'lost'; trackView.quality = s.quality; trackView.hint = advice(s, uiTick); trackView.legsVisible = s.legsVisible;
      trackView.fps = t.fps; trackView.latencyMs = t.latencyMs; ui.tracking(trackView);
      handsFree(now);
    }
    uiTick = 0;
  }
}

/* ---------- curtain up ---------- */
arena.onThunder = (delay, strength) => setTimeout(() => audio.play('thunder', { strength }), delay * 1000);
alone('title', 0.4);
await breathe();
await stage.warm();
document.body.classList.add('ready'); ui.sceneReady();
try { sessionStorage.removeItem('iron-echo-tries'); } catch { /* no storage: nothing was counted */ }
ready = true; requestAnimationFrame(frame);
wanted?.();
if (!navigator.connection?.saveData) tracker.preload(ui.settings.model);   // the tracker's 23 MB, while the player reads the title
if (params.has('debug')) Object.assign(window, {
    /** Test hook: freeze the clock and advance the game by hand, n steps of 1/hz s, drawing the last one. */
    async step(n = 1, before, hz = 60) {
      if (!manual) { manual = true; window.vnow = performance.now(); performance.now = () => window.vnow; }
      for (let i = 0; i < n; i++) { window.vnow += 1000 / hz; before?.(window.vnow); tick(window.vnow, 1 / hz, i === n - 1); }
    },
    game, stage, solver, tracker, rig, ui, audio, arena, fx, pose, startMode, THREE });
