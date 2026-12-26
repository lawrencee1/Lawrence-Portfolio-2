// Ronda: the page around the rules. Rules live in rules.js, words in content.js, drawings in art/.
import { FEARS, MONSTERS, PAIRS, HOUSES, NIGHTS, LONG_NIGHT } from './content.js';
import { createNight, shadow, coverage } from './rules.js';
import { loadSave, saveSave, crewFor, applyNight, train } from './state.js';
import { createMonster } from './art/monsters.js';
import { createTown } from './art/town.js';
import { createRoom } from './art/room.js';
import { createShadow } from './art/shadow.js';
import { createAudio } from './audio.js';
import { FEAR_ICON, ICON, moon } from './icons.js';

const $ = s => document.querySelector(s);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const by = (list, id) => list.find(x => x.id === id);
const M = id => by(MONSTERS, id), F = id => by(FEARS, id), H = id => by(HOUSES, id);
const store = (() => { try { const s = window.localStorage; s.getItem('x'); return s; } catch { return null; } })();
const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduced = mq.matches;
const phone = window.matchMedia('(max-width: 820px) and (orientation: portrait)');
const LONG = 8;
const and = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1);

const game = $('#game'), slip = $('#slip'), bench = $('#bench'), sheet = $('#sheet'), rest = { ready: 'On the bench', out: 'On the way', busy: 'Busy', back: 'Walking back', resting: 'Resting', hiding: 'Hiding' };
let save = loadSave(store);
const kept = saveSave(store, save);
const audio = createAudio();
let muted = !!save.muted;

let night = null, n = 1, town = null, seats = new Map(), walkers = new Map();
let lastScore = null, atEnd = false, byKeys = false;
let shownAt = 0;          // when a slip opened by itself or changed under the finger
let result = null;        // the job being looked at
let open = null;          // the call on the slip
let note = '';            // why the last tap on the bench did nothing
let team = [], wall = null, stage = null, twist = null, stopped = false, lastFocus = null;

/* ==== Small helpers ==== */
function tell(text) { const p = el('<p></p>'); p.textContent = text; $('#tell').append(p); setTimeout(() => p.remove(), 9000); }
function hush() { clearTimeout(say.t); $('#say').replaceChildren(); }
function say(text) {
  tell(text); if (open || twist) return; // nothing may cover a slip
  const box = $('#say'); const p = el('<p></p>'); p.textContent = text; box.replaceChildren(p);
  clearTimeout(say.t); say.t = setTimeout(() => p.remove(), 3600);
}
const hints = t => t.replace(/\*([^*]+)\*/g, '<b class="hint">$1</b>'), bare = t => t.replace(/\*/g, '');
const cap = t => t[0].toUpperCase() + t.slice(1);
const crewM = id => by(night.crew, id);
const liveCall = id => by(night.calls, id);
function monsterIn(host, id, pose, slotReduced = reduced) {
  const m = createMonster(id, { reduced: slotReduced }); m.pose(pose); host.append(m.el); return m;
}
const clockText = t01 => {
  const mins = Math.round((20.5 * 60 + t01 * 8 * 60) / 10) * 10, h = Math.floor(mins / 60) % 24;
  return `${h % 12 || 12}:${String(mins % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

// after something closes, the keyboard goes to the next kid waiting, or to the bench
function focusNext() { ($('#town [data-m][role=button]') || bench.querySelector('.seat'))?.focus({ preventScroll: true }); }

/* ==== Town ==== */
function buildTown() {
  town?.destroy?.(); $('#town').replaceChildren(); walkers.clear();
  town = createTown($('#town'), { houses: HOUSES, reduced, onPick: pickHouse });
  town.setLayout(phone.matches ? 'tall' : 'wide');
}
phone.addEventListener('change', () => { town?.setLayout(phone.matches ? 'tall' : 'wide'); });

const live = c => c.status !== 'done';
function pickHouse(houseId) {
  if (!night || night.over || !sheet.hidden || twist || result) return;
  const call = night.calls.find(c => c.houseId === houseId && ['waiting', 'twist', 'ready'].includes(c.status));
  if (!call) return;
  if (call.status === 'twist') return openTwist(call.id);
  if (call.status === 'ready') return openResult(call.id);
  audio.play('pick'); openSlip(call.id);
}
const settled = new Map();   // houseId -> asleep | up, once a call there is over
const SAYS = { waiting: 'Waiting', coming: 'The watch is on its way', busy: 'The watch is in the room', twist: 'Needs a decision', ready: 'Done. Open it to see how it went' };
function drawTown() {
  for (const h of HOUSES) {
    const c = night?.calls.find(x => x.houseId === h.id && live(x));
    if (!c) { town.setHouse(h.id, { state: settled.get(h.id) || 'dark', left01: 0, picked: false, label: `${h.name}, quiet`, act: false }); continue; }
    town.setHouse(h.id, {
      state: c.status === 'twist' ? 'there' : c.status, left01: c.status === 'busy' ? c.busy01 : c.status === 'ready' || c.status === 'twist' ? 1 : c.left01,
      picked: open === c.id, label: `${c.case.kid.name}, ${h.name}. ${SAYS[c.status]}`, act: ['waiting', 'twist', 'ready'].includes(c.status),
    });
  }
}
function drawWalkers() {
  const keep = new Set();
  for (const m of night.crew) for (const p of m.places) {
    const key = `${m.id}:${p.callId}`; keep.add(key);
    let w = walkers.get(key);
    if (!w) {
      const mon = createMonster(m.id, { reduced }); mon.pose('walk');
      w = { mon, node: town.walker(key, mon.el) }; walkers.set(key, w);
    }
    const back = p.phase === 'back';
    w.node.place(p.houseId, p.phase === 'out' || back ? p.t01 : 1, back);
    w.mon.el.style.visibility = p.phase === 'out' || p.phase === 'back' ? '' : 'hidden';
  }
  for (const [key, w] of walkers) if (!keep.has(key)) { w.node.remove(); w.mon.destroy?.(); walkers.delete(key); }
}

/* ==== Bench ==== */
const candle = '<span class="candles" aria-hidden="true"><i></i></span>';
function buildBench(ids) {
  for (const s of seats.values()) s.mon.destroy?.();
  seats.clear(); bench.replaceChildren(); bench.classList.toggle('few', ids.length <= 4);
  for (const id of ids) {
    const d = M(id);
    const b = el(`<button type="button" class="seat" data-id="${id}">
      <span class="art" aria-hidden="true"></span><span class="where" aria-hidden="true"><span></span><i></i></span><span class="up" aria-hidden="true"></span>
      <span class="nm"><span>${d.name}</span>${candle}</span>
      <span class="skills" aria-hidden="true">${FEARS.map(f => `<span class="sk" data-f="${f.id}">${FEAR_ICON[f.id]}<b></b></span>`).join('')}</span></button>`);
    const mon = monsterIn(b.querySelector('.art'), id, 'sit');
    b.addEventListener('click', () => tapSeat(id));
    b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && peek(id)); b.addEventListener('pointerleave', () => wall?.ghost(null));
    bench.append(b); seats.set(id, { b, mon, pose: 'sit', sig: '' });
  }
}
// with a mouse, the shadow shows what one more would add before you pick it
function peek(id) {
  if (!open || team.includes(id) || team.length >= liveCall(open).slots || !crewM(id).free) return;
  wall.ghost(shadow([...team, id].map(crewM)).fingers);
}
function tapSeat(id) {
  if (!sheet.hidden && !sheet.classList.contains('title')) return;
  if (twist || result) return;
  if (!open) return performance.now() - shownAt > 550 ? showMonster(id) : null; // the second half of a double tap
  const { slots } = liveCall(open);
  if (team.includes(id)) team = team.filter(x => x !== id);
  else {
    const next = team.length >= slots ? [...team.slice(0, slots - 1), id] : [...team, id], ok = night.canSend(open, next);
    if (!ok.ok) { note = ok.why; tell(note); updateSlip(); return; }
    team = next;
  }
  note = ''; audio.play('pick'); wall.ghost(null); updateSlip(); drawBench();
}
function drawBench() {
  const saved = night ? null : crewFor(save, n);
  for (const [id, s] of seats) {
    const m = night ? crewM(id) : { ...saved.find(x => x.id === id), state: 'ready', free: true, rest01: 1, places: [] };
    const away = ['out', 'busy', 'back', 'hiding'].includes(m.state) && !m.free, off = m.state === 'resting' && !m.free, pressed = team.includes(id), pts = m.points || 0;
    const skills = m.skills.map(v => Math.max(0, v - (m.shaken ? 1 : 0)));
    const sig = [skills, m.state, m.free, m.shaken, pressed, pts].join();
    if (sig !== s.sig) {
      s.sig = sig;
      s.b.classList.toggle('gone', away); s.b.classList.toggle('off', off); s.b.classList.toggle('shaken', !!m.shaken); s.b.setAttribute('aria-pressed', pressed);
      s.b.querySelector('.where span').textContent = rest[m.state];
      s.b.querySelector('.up').textContent = pts ? `+${pts}` : '';
      s.b.querySelector('.candles i').className = m.free ? '' : 'off on-way';
      FEARS.forEach((f, i) => { const k = s.b.querySelector(`[data-f=${f.id}]`); k.lastElementChild.textContent = skills[i]; k.classList.toggle('zero', !skills[i]); });
      s.b.setAttribute('aria-label', `${M(id).name}, ${M(id).gloss}. ${FEARS.map((f, i) => `${f.short} ${skills[i]}`).join(', ')}. ${m.free ? 'Ready' : rest[m.state]}${m.shaken ? ', shaken' : ''}${pts ? `, ${pts} to spend` : ''}`);
      const pose = pressed ? 'boo' : off ? 'asleep' : m.shaken ? 'tired' : 'sit';
      if (pose !== s.pose) s.mon.pose(s.pose = pose);
    }
    const p = m.places[0], done = m.state === 'back' ? 1 - (p?.t01 || 0) : m.state === 'out' ? p?.t01 || 0 : m.state === 'busy' ? liveCall(p?.callId)?.busy01 ?? 1 : m.rest01;
    if (away) s.b.querySelector('.where i').style.setProperty('--p', done);
    s.b.querySelector('.on-way')?.style.setProperty('--p', off ? m.rest01 : 0);
  }
}

/* ==== The slip: read, pick, send ==== */
const needOf = c => FEARS.map(f => c.case.need[f.id] || 0);
function pairNote(ids) {
  const with_ = kind => PAIRS.filter(p => p.kind === kind && ids.includes(p.a) && ids.includes(p.b)).map(p => `${M(p.a).name} and ${M(p.b).name}`);
  const step = with_('step'), bicker = with_('bicker');
  return [step.length ? `In step, shadow grows: ${step.join(', ')}.` : '', bicker.length ? `Bickering, shadow shrinks: ${bicker.join(', ')}.` : ''].filter(Boolean).join(' ');
}
const slipTop = (c, extra = '', x = false) => `<div class="top"><div><h2 id="slip-h" tabindex="-1">${c.case.kid.name}, ${c.case.kid.age}</h2><p class="addr">${H(c.houseId).name}${extra}</p></div>${x ? `<button type="button" class="opt ask" data-do="read" hidden>Ask Potret</button><button type="button" class="x" data-do="close" aria-label="Put the slip down">${ICON.close}</button>` : ''}</div>`;
function raiseSlip(c, html) {
  const a = town.anchor(c.houseId);
  slip.classList.toggle('left', !phone.matches && a.x > innerWidth - 450);
  slip.innerHTML = html; slip.hidden = false; shownAt = performance.now(); hush();
  slip.querySelector('h2').focus({ preventScroll: true });
}
function openSlip(callId) {
  const c = liveCall(callId);
  open = callId; team = []; note = ''; lastFocus = document.activeElement; game.classList.add('reading');
  raiseSlip(c, `${slipTop(c, '', true)}
    <div class="scroll"><p class="clue">${hints(c.case.clue)}<span class="sr"> Marked words: ${(c.case.clue.match(/\*([^*]+)\*/g) || []).map(bare).join(', ')}.</span></p><div class="wallbox"></div>
    <div class="who"><div class="slots" role="group" aria-label="Who goes">${Array.from({ length: c.slots }, (_, i) => `<button type="button" class="slot" data-do="drop${i}"></button>`).join('')}</div><p class="info"></p></div></div>
    <button type="button" class="go" data-do="send" disabled>Send</button>`);
  wall = createShadow({ reduced }); slip.querySelector('.wallbox').append(wall.el);
  if (c.read) wall.need(needOf(c), true);
  updateSlip(); drawBench(); drawTown();
}
let slotMons = [];
function updateSlip() {
  const c = liveCall(open); if (!c) return closeSlip();
  const sh = shadow(team.map(crewM)), can = team.length ? night.canSend(open, team) : { ok: false }, ask = !c.read && seats.has('potret') && night.canRead(open).ok;
  wall.team(sh.fingers); if (c.read) wall.need(needOf(c));
  const says = FEARS.map((f, i) => `${f.short} ${sh.fingers[i]}${c.read && needOf(c)[i] ? ` of ${needOf(c)[i]}` : ''}`).join(', ');
  wall.label(`The shadow. ${says}`);
  slotMons.forEach(m => m.destroy?.()); slotMons = [];
  slip.querySelectorAll('.slot').forEach((b, i) => {
    const id = team[i]; b.replaceChildren(); b.disabled = !id; b.setAttribute('aria-label', id ? `${M(id).name}. Take back` : 'Empty place');
    if (id) slotMons.push(monsterIn(b, id, 'idle'));
  });
  const solo = team.length === 1 && (save.taught?.[team[0]] || 0) < 3, weak = team.filter(id => crewM(id).shaken).map(id => M(id).name);
  const text = note || (team.length && !can.ok ? can.why : '') || pairNote(team) || (weak.length ? `${and(weak)} ${weak.length > 1 ? 'are' : 'is'} shaken, so the shadow is smaller.` : '') || (solo ? `${M(team[0]).trick.name}. ${M(team[0]).trick.text}` : '')
    || (team.length ? '' : `Room for ${['', 'one', 'two', 'three'][c.slots]}. Pick from the bench.`);
  const had = document.activeElement?.closest?.('#slip [data-do=read]');
  slip.querySelector('.info').textContent = text; slip.querySelector('[data-do=read]').hidden = !ask;
  if (had) slip.querySelector('h2').focus({ preventScroll: true });
  const go = slip.querySelector('.go'); go.disabled = !can.ok; go.textContent = team.length ? `Send ${and(team.map(id => M(id).name))}` : 'Send';
  clearTimeout(updateSlip.t); if (team.length) updateSlip.t = setTimeout(() => open && tell(says), 350);
}
function lowerSlip() {
  slotMons.forEach(m => m.destroy?.()); slotMons = []; wall?.destroy(); wall = null; stage?.destroy(); stage = null;
  slip.hidden = true; slip.replaceChildren(); game.classList.remove('reading');
}
function closeSlip(refocus = true) {
  if (!open) return;
  open = null; team = []; lowerSlip(); drawBench(); drawTown();
  if (refocus) { if (lastFocus?.isConnected && lastFocus.getAttribute('role') === 'button') lastFocus.focus({ preventScroll: true }); else focusNext(); }
}
function sendTeam() {
  if (!open || !team.length || !night.canSend(open, team).ok) return;
  if (stopped) setStopped(false); // sending somebody means the night goes on
  save.taught = { ...save.taught }; for (const id of team) save.taught[id] = (save.taught[id] || 0) + 1;
  const events = night.send(open, team); audio.play('send');
  closeSlip(false); handle(events); drawWalkers(); drawTown(); focusNext();
}
slip.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  const what = b.dataset.do, settledDown = performance.now() - shownAt > 550; // a slip that opens under a finger does not take the tap
  if (what === 'close') closeSlip();
  else if (what.startsWith('drop')) { team.splice(+what.slice(4), 1); note = ''; audio.play('pick'); updateSlip(); drawBench(); slip.querySelector('h2').focus({ preventScroll: true }); }
  else if (what === 'read') { team = team.filter(x => x !== 'potret'); handle(night.read(open)); note = 'Red is what frightens this one. Cover as much of it as you can.'; audio.play('twist'); updateSlip(); drawBench(); }
  else if (what === 'send') sendTeam();
  else if (what.startsWith('choice') && settledDown) choose(+what.slice(6));
  else if (what === 'done' && settledDown) { if (result.told) closeResult(); else result.hurry(); }
});

/* ==== The bedroom ==== */
function room(c, box) {
  stage = createRoom(box, { houseId: c.houseId, kidSeed: c.case.id, reduced });
  stage.light(c.case.need.dark ? 'dark' : 'lamp'); stage.kid('peek');
  const mons = c.team.map((id, i) => { const m = createMonster(id, { reduced }); m.pose('idle'); m.flip(true); m.lookAt(-1, 0); stage.enter(m.el, i); return m; });
  const inner = stage.destroy; stage.destroy = () => { mons.forEach(m => m.destroy?.()); inner(); };
  return mons;
}
// something comes up: only the ability you choose is put to the test
function openTwist(callId) {
  if (open) closeSlip(false);
  const c = liveCall(callId); if (!c || c.status !== 'twist' || result) return;
  twist = callId; audio.play('twist'); lastFocus = document.activeElement;
  raiseSlip(c, `${slipTop(c, `. ${and(c.team.map(id => M(id).name))} in the room`)}
    <div class="scroll"><div class="duo"><div class="stagebox"></div><div class="wallbox"></div></div><p class="clue">${hints(c.twist.text)}</p>
    <div class="choices">${c.twist.options.map((o, i) => `<button type="button" data-do="choice${i}"><span>${hints(o.label)}</span></button>`).join('')}</div></div>`);
  room(c, slip.querySelector('.stagebox'));
  const sh = c.fingers || shadow(c.team.map(crewM)).fingers; wall = createShadow({ reduced, label: `What they brought. ${FEARS.map((f, i) => `${f.short} ${sh[i]}`).join(', ')}` }); wall.team(sh, true); slip.querySelector('.wallbox').append(wall.el);
}
function choose(i) {
  const id = twist; twist = null; lowerSlip(); audio.play('send');
  night.choose(id, i); drawTown(); nextTwist(); if (!twist) focusNext();
}
function nextTwist() { if (twist || open || result || !night || !sheet.hidden) return; const c = night.calls.find(c => c.status === 'twist'); if (c) openTwist(c.id); }

// opening a finished job: the need stands up behind the shadow, and the moth settles
function openResult(callId) {
  if (open) closeSlip(false);
  const c = liveCall(callId), here = night, r = night.open(callId), kid = c.case.kid.name, share = Math.round(r.chance * 100), timers = [];
  const later = (f, ms) => timers.push(setTimeout(() => night === here && result === me && f(), reduced ? 0 : ms));
  const me = result = { told: false, hurry: () => {}, stop: () => timers.forEach(clearTimeout) };
  raiseSlip(c, `${slipTop(c)}<div class="scroll res"><div class="stagebox"></div><p class="line"></p><p class="odds"></p><div class="wallbox"></div></div><button type="button" class="go quiet" data-do="done">Skip</button>`);
  const q = x => slip.querySelector(x), mons = room(c, q('.stagebox'));
  wall = createShadow({ reduced, label: `The shadow covered ${share}% of what ${kid} is afraid of` }); wall.team(r.fingers, true); if (r.only != null) wall.only(r.only); q('.wallbox').append(wall.el);
  q('.odds').textContent = r.only != null ? `Down to one thing: ${F(FEARS[r.only].id).name.toLowerCase()}` : 'Here goes';
  audio.play('door');
  const tellAll = () => {
    if (me.told || result !== me) return; me.told = true; shownAt = performance.now();
    const slept = r.outcome === 'sleep';
    settled.set(c.houseId, slept ? 'asleep' : 'up'); stage.kid(slept ? 'shiver' : 'wail'); audio.play(slept ? 'sleep' : 'wail');
    timers.push(setTimeout(() => stage && result === me && stage.kid(slept ? 'asleep' : 'up'), reduced ? 0 : slept ? 1500 : 1300));
    mons.forEach(m => m.pose(slept ? 'idle' : 'tired'));
    q('h2').textContent = slept ? `${kid} is asleep` : `Boo, says ${kid}`;
    const ups = r.xp.filter(x => x.up), notes = [...ups.map(x => `${M(x.id).name} is level ${x.level} and has a point to spend.`), r.shaken.length ? `${and(r.shaken.map(id => M(id).name))} ${r.shaken.length > 1 ? 'are' : 'is'} shaken.` : '', r.hiding.length ? `${and(r.hiding.map(id => M(id).name))} ${r.hiding.length > 1 ? 'are' : 'is'} hiding under the bench.` : ''].filter(Boolean);
    q('.line').textContent = [r.line, ...notes].join(' '); q('.go').textContent = 'Carry on'; if (ups.length) audio.play('moon');
    tell(`${q('h2').textContent}. Afraid of ${FEARS.map((f, i) => (r.need[i] ? `${f.name.toLowerCase()}, ${r.need[i]}, covered ${Math.min(r.need[i], r.fingers[i])}` : '')).filter(Boolean).join('; ')}. ${share}% covered. ${q('.line').textContent}`); drawTown(); drawBench(); drawBar();
  };
  const show = () => { wall.need(r.need); q('.odds').innerHTML = `<b>${share}%</b> covered${r.only != null ? `, down to ${FEARS[r.only].name.toLowerCase()}` : ''}`; };
  me.hurry = () => { me.stop(); show(); wall.land(r.land, 0).then(tellAll); wall.hurry(); };
  later(() => { mons.forEach(m => m.pose('boo')); audio.boo(c.team[0]); }, 350);
  later(show, 900);
  later(() => wall.land(r.land).then(tellAll), 1550);
}
function closeResult() {
  result.stop(); result = null; lowerSlip(); drawTown(); drawBench(); focusNext(); nextTwist();
}

/* ==== Events from the rules ==== */
function handle(events) {
  if (!Array.isArray(events)) return;
  for (const e of events) {
    const c = e.callId != null ? liveCall(e.callId) : null;
    if (e.type === 'call') { settled.delete(e.houseId); town.knock(); if (byKeys && !open && (document.activeElement === document.body || document.activeElement?.closest('.seat'))) setTimeout(() => { drawTown(); if (!open && !twist && !result && sheet.hidden) $(`#town [data-m=${e.houseId}]`)?.focus({ preventScroll: true }); }, 0); audio.play('knock'); tell(`${c.case.kid.name}, ${H(e.houseId).name}, is up`); }
    else if (e.type === 'arrive') audio.play('door');
    else if (e.type === 'twist') setTimeout(nextTwist, 0);
    else if (e.type === 'ready') { audio.play('twist'); tell(`${c.case.kid.name}, ${H(e.houseId).name}: done. Open it to see how it went`); }
    else if (e.type === 'rested') audio.play('relight');
    else if (e.type === 'giveup') { settled.set(e.houseId, 'up'); if (open === e.callId) closeSlip(); say(e.line); }
  }
}

/* ==== The clock ==== */
const frozen = () => !night || night.over || stopped || open || twist || result || !sheet.hidden || document.hidden;
let last = 0, slow = 0, speed = 1;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (!frozen()) {
    // nobody waiting and nothing to open: the clock hurries to the next thing
    const calm = !night.calls.some(c => c.status === 'waiting' || c.status === 'ready' || c.status === 'twist');
    handle(night.step(dt * speed * (calm ? 3 : 1))); drawWalkers();
    if ((slow += dt) > 0.12) { slow = 0; drawTown(); drawBench(); drawBar(); }
    if (night.over) endNight();
  }
  requestAnimationFrame(frame);
}
function drawBar() {
  const { asleep, up } = night.score(), t01 = Math.min(1, night.t / night.length);
  $('#clock b').textContent = stopped ? 'Paused' : clockText(t01); town.setTime(t01); audio.t(t01);
  const html = `<span>${asleep} asleep</span><span>${up}${night.endless ? ' of 5' : ''} up for good</span>`;
  if (drawBar.was !== html) $('#tally').innerHTML = drawBar.was = html;
}
function setStopped(on) {
  if (night?.over) return;
  stopped = on; game.classList.toggle('paused', on && !!night); if (night) drawBar(); $('#b-pause').innerHTML = on ? ICON.play : ICON.pause; $('#b-pause').setAttribute('aria-label', on ? 'Carry on' : 'Pause');
  if (on && night) say('Paused. You can still read the slips'); else hush();
}
function setMuted(on) { muted = on; audio.mute(on); $('#b-sound').innerHTML = on ? ICON.mute : ICON.sound; $('#b-sound').setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); if (save.muted !== on) { save.muted = on; saveSave(store, save); } }
$('#b-pause').onclick = () => setStopped(!stopped);
$('#b-sound').onclick = () => setMuted(!muted);
$('#b-help').onclick = () => showHelp();
$('#b-help').innerHTML = ICON.help; $('#b-help').setAttribute('aria-label', 'How it works');

/* ==== Sheets ==== */
let sheetMons = [], opener = null;
function putSheet(html, kind = 'dim') {
  if (sheet.hidden) opener = document.activeElement;
  sheetMons.forEach(m => m.destroy?.()); sheetMons = [];
  sheet.className = kind; sheet.innerHTML = html; sheet.hidden = false; sheet.scrollTop = 0;
  const modal = kind !== 'title'; game.inert = modal;
  sheet.setAttribute('role', modal ? 'dialog' : 'region'); if (modal) sheet.setAttribute('aria-modal', 'true'); else sheet.removeAttribute('aria-modal');
  sheet.setAttribute('aria-label', sheet.querySelector('h2')?.textContent || 'Ronda');
  sheet.querySelectorAll('[data-mon]').forEach(x => sheetMons.push(monsterIn(x, x.dataset.mon, x.dataset.pose || 'idle')));
  if (modal) { const h = sheet.querySelector('h2'); h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
function hideSheet() { sheetMons.forEach(m => m.destroy?.()); sheetMons = []; sheet.hidden = true; sheet.replaceChildren(); game.inert = false;
  if (night) { if (opener?.isConnected && opener !== document.body && !opener.closest('[hidden]')) opener.focus({ preventScroll: true }); else focusNext(); } opener = null; }
const moons = (k, cls = 'moons') => `<span class="${cls}" role="img" aria-label="${k} of 3 moons">${[1, 2, 3].map(i => moon(i <= k)).join('')}</span>`;
const nextNight = () => save.next;
const nightName = i => by2(i).title;
const by2 = i => i === LONG ? LONG_NIGHT : NIGHTS.find(x => x.n === i);

function showTitle() {
  leaveNight(); atEnd = false; n = nextNight();
  buildBench(crewFor(save, n).map(x => x.id)); drawBench(); town.setTime(0.12); HOUSES.forEach(h => town.setHouse(h.id, { state: ['h3', 'h7', 'h10', 'h14'].includes(h.id) ? 'up' : 'dark' })); // a few lights on, so somebody is home
  const fresh = n === 1;
  putSheet(`<p class="logo" aria-hidden="true">Ronda</p><div class="start"><p>It is past bedtime and some kids are still up. Read the clue, work out the fear, and send whoever on the night watch can cover it.</p>
    <div class="row"><button type="button" class="go" data-go="play">${fresh ? 'Start the first night' : n === LONG ? 'Start the Long Night' : `Start night ${n}`}</button>
    ${fresh ? '' : '<button type="button" class="link" data-go="nights">All nights</button>'}<button type="button" class="link" data-go="help">How it works</button></div></div>`, 'title');
}
function leaveNight() {
  result?.stop(); night = null; open = null; twist = null; result = null; team = []; lowerSlip(); game.classList.remove('on'); $('#bar').hidden = true; hush(); settled.clear(); for (const w of walkers.values()) { w.node.remove(); w.mon.destroy?.(); } walkers.clear(); audio.night(false);
}
function showNights() {
  putSheet(`<div class="card"><h2>The nights</h2><ol class="nights">${[1, 2, 3, 4, 5, 6, 7, LONG].map(i => { const shut = i > (save.next), got = save.nights?.[i];
    return `<li><button type="button" data-night="${i}" ${shut ? 'disabled' : ''}><b>${i === LONG ? '+' : i}</b><span>${nightName(i)}${shut ? '. Opens after the night before' : ''}</span>${got ? (i === LONG ? `<span>Best: ${got.asleep} asleep</span>` : moons(got.moons)) : '<span></span>'}</button></li>`; }).join('')}</ol>
    <div class="foot"><button type="button" class="go quiet" data-go="title">Back</button></div></div>`);
}
function newcomerHTML(id) {
  const d = M(id);
  return `<div class="new"><div class="mon" data-mon="${id}" data-pose="boo"></div><div><h3>${d.name}<span class="gloss">${d.gloss}</span></h3><p>${d.line}</p><p><b>${d.trick.name}.</b> ${d.trick.text}</p></div></div>`;
}
function showIntro(i) {
  leaveNight(); atEnd = false; n = i; const d = by2(i);
  buildBench(crewFor(save, n).map(x => x.id)); drawBench(); town.setTime(0);
  putSheet(`<div class="card"><h2>${i === LONG ? d.title : `Night ${i}: ${d.title}`}</h2><p class="lede">${d.tip}</p>
    ${save.how !== 2 ? `<ul class="how">${FIRST.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}${d.newcomer ? newcomerHTML(d.newcomer) : ''}
    <div class="foot"><button type="button" class="go" data-go="begin">Light the lamp</button><button type="button" class="link" data-go="title">Not yet</button></div></div>`);
}
const FIRST = [
  'A knock means a kid is still up. Tap the lit window and read the slip. The marked words are hints.',
  'Tap the bench to pick who goes. Together they cast one shadow, a finger for each fear.',
  'When a moth sits on the window, open it. Red is what the kid was afraid of. If the moth settles on your shadow, the kid sleeps.',
];
const HOW = [
  'A knock on the drum means a kid is still up. Tap the lit window and read the slip. The marked words hint at what frightens them.',
  'Tap the bench to pick who goes. The numbers are how good each one is at each fear, and together they make one shadow on the wall.',
  'You never see how much a job needs. Guess from the words, and cover as much as you can with the places you have.',
  'When a job is done, a moth sits on the window. Open it: the red is what the kid was afraid of, and the moth settles somewhere on the red. If the shadow covers that spot, the kid sleeps.',
  'Everybody has to walk back and rest before they can go again, so do not send your best to everything.',
  'If it goes wrong, the kid says boo back and the team is shaken: weaker until they have had a proper rest.',
  'Kids asleep make the watch better. A yellow number on the bench means a point to spend. Tap that one, even in the middle of a night.',
  'The clock stops while you read, so take your time.',
];
const legend = () => `<ul class="legend">${FEARS.map(f => `<li>${FEAR_ICON[f.id]}${f.name}</li>`).join('')}</ul>`;
let helpBack = null;
function showHelp() {
  helpBack = night ? 'resume' : 'title';
  putSheet(`<div class="card"><h2>How it works</h2><ul class="how">${HOW.map(x => `<li>${x}</li>`).join('')}</ul>
    <h3>The fears</h3>${legend()}<h3>The watch</h3><ul class="crewlist">${MONSTERS.map(d => `<li><b>${d.name}</b> ${d.gloss}<p>${d.trick.name}. ${d.trick.text}</p></li>`).join('')}</ul>
    <p style="margin-top:20px;font-size:15px">Keys: 1 to 8 pick from the bench, Enter sends or opens, Escape puts the slip down, P pauses. ${kept ? 'Your nights are saved in this browser and nowhere else.' : 'This browser does not allow saving, so your nights are forgotten when you close the page.'}</p>
    <div class="foot"><button type="button" class="go" data-go="${helpBack}">${night ? 'Back to the night' : 'Back'}</button>${night ? '<button type="button" class="link" data-go="title">Leave, and start this night over later</button>' : ''}</div></div>`);
}
const holder = () => (night && !atEnd ? night.crew : crewFor(save, Math.min(save.next, LONG))); // during a night the points are spent live
function showMonster(id) {
  const c = by(holder(), id) || by(crewFor(save, LONG), id), d = M(id), plus = [0, 0, 0, 0, 0], back = atEnd ? 'end' : night ? 'resume' : 'title';
  putSheet(`<div class="card">${c.points ? `<h2>${d.name}<span class="gloss">${d.gloss}</span></h2>` : `<h2 class="sr">${d.name}</h2>${newcomerHTML(id)}`}
    <div class="trainer"><div class="wallbox small"></div><div><p class="lvl"></p><ul class="tr5">${FEARS.map((f, i) => `<li>${FEAR_ICON[f.id]}<span>${f.name}</span><b data-v="${i}"></b><button type="button" class="opt" data-plus="${i}" aria-label="One more for ${f.name.toLowerCase()}">+1</button></li>`).join('')}</ul></div></div>
    ${PAIRS.filter(p => p.a === id || p.b === id).map(p => `<p><b>${p.kind === 'step' ? 'In step with' : 'Bickers with'} ${M(p.a === id ? p.b : p.a).name}.</b> ${p.text}</p>`).join('')}
    <div class="foot"><button type="button" class="go" data-keep="1"></button><button type="button" class="link" data-reset="1">Start over</button></div></div>`);
  const w = createShadow({ reduced }); sheet.querySelector('.wallbox').append(w.el); w.team(c.skills, true); sheetMons.push(w);
  const used = () => plus.reduce((a, b) => a + b, 0), left = () => (c.points || 0) - used();
  const draw = () => {
    sheet.querySelector('.lvl').textContent = `Level ${c.level}. ${left() ? `${left()} to spend` : used() ? 'All spent' : `Next level after ${c.xpNext != null ? c.xpNext - c.xp : 'a few'} more asleep`}`;
    FEARS.forEach((f, i) => { sheet.querySelector(`[data-v="${i}"]`).textContent = c.skills[i] + plus[i]; const b = sheet.querySelector(`[data-plus="${i}"]`); b.disabled = !left() || c.skills[i] + plus[i] >= 8; b.hidden = !c.points; });
    w.ghost(c.skills.map((v, i) => v + plus[i])); w.label(`Skills. ${FEARS.map((f, i) => `${f.short} ${c.skills[i] + plus[i]}`).join(', ')}`);
    sheet.querySelector('[data-keep]').textContent = used() ? 'Keep it' : 'Back'; sheet.querySelector('[data-reset]').hidden = !used();
  };
  draw();
  sheet.firstElementChild.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.plus) { plus[+b.dataset.plus]++; audio.play('pick'); draw(); if (b.disabled) sheet.querySelector('[data-keep]').focus(); }
    else if (b.dataset.reset) { plus.fill(0); draw(); sheet.querySelector('h2').focus(); }
    else if (b.dataset.keep) {
      FEARS.forEach((f, i) => { for (let k = 0; k < plus[i]; k++) night && !atEnd ? night.train(id, f.id) : train(save, id, f.id); });
      if (used()) { audio.play('relight'); if (!night || atEnd) saveSave(store, save); }
      ({ end: () => showEnd(lastScore), resume: hideSheet, title: showTitle })[back](); if (night) drawBench();
    }
  });
}
function begin() {
  hideSheet(); shownAt = performance.now(); audio.unlock(); save.how = 2; audio.night(true); atEnd = false;
  night = createNight({ n, crew: crewFor(save, n), seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, met: Array.isArray(save.met) ? save.met : [] });
  $('#bar').hidden = false; game.classList.add('on'); setStopped(false); drawTown(); drawBench(); drawBar(); focusNext();
}
function endNight() { // runs once: after this the clock no longer turns for this night
  atEnd = true; save.met = [...new Set([...night.calls.map(c => c.case.id), ...(save.met || [])])].slice(0, 60);
  const done = night, score = lastScore = done.score(); save = applyNight(save, n, score, done.crew) || save; saveSave(store, save); drawTown(); drawBench(); drawBar();
  const sheetUp = () => {
    if (night !== done || !atEnd) return;
    if (!sheet.hidden) { if (!sheet.querySelector('.big-moons')) setTimeout(sheetUp, 500); return; } // something else is open
    if (open) closeSlip(false);
    audio.play('over'); audio.night(false); if (score.moons) setTimeout(() => audio.play('moon'), 500);
    showEnd(score);
  };
  setTimeout(sheetUp, reduced ? 300 : 1400);
}
function showEnd(score) {
  lastScore = score;
  const long = n === LONG, head = long ? `${score.asleep} asleep` : ['Nobody slept much', 'Some of them slept', 'A quiet enough night', score.asleep === score.seen ? 'The whole hill is asleep' : 'Almost the whole hill is asleep'][score.moons];
  const crew = holder(), rich = crew.filter(c => c.points > 0);
  putSheet(`<div class="card"><h2>${head}</h2>${moons(score.moons, 'big-moons')}
    <p class="lede">${long ? 'Five kids are up for good, so the night is over.' : `${score.asleep} of ${score.seen} kids asleep.`}</p>
    ${rich.length ? `<h3>Points to spend</h3><div class="train">${rich.map(c => `<div class="tr"><div class="mon" data-mon="${c.id}"></div><p class="who">${M(c.id).name}</p><button type="button" class="opt" data-spend="${c.id}">${c.points} to spend</button></div>`).join('')}</div>` : ''}
    <div class="foot">${n < LONG ? `<button type="button" class="go" data-night="${n + 1}">${n + 1 === LONG ? 'The Long Night' : `Night ${n + 1}`}</button>` : ''}<button type="button" class="${n < LONG ? 'link' : 'go'}" data-night="${n}">Play again</button><button type="button" class="link" data-go="title">Home</button></div></div>`);
}
sheet.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; audio.unlock(); audio.play('pick');
  if (b.dataset.spend) return showMonster(b.dataset.spend);
  if (b.dataset.night) return showIntro(+b.dataset.night);
  ({ play: () => showIntro(nextNight()), nights: showNights, help: showHelp, title: showTitle, begin, resume: hideSheet })[b.dataset.go]?.();
});

/* ==== Keys ==== */
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  byKeys = true;
  if (!sheet.hidden) { if (e.key === 'Escape') { sheet.querySelector('[data-reset]:not([hidden])')?.click(); sheet.querySelector('[data-keep],[data-go=resume],[data-go=title]')?.click(); } return; }
  if (!night) return;
  if (result && (e.key === 'Escape' || (e.key === 'Enter' && !e.target.closest('button')))) { e.preventDefault(); slip.querySelector('[data-do=done]').click(); }
  else if (e.key === 'Escape' && open) closeSlip();
  else if (/^[1-8]$/.test(e.key)) { if (twist || result) return; const id = [...seats.keys()][+e.key - 1]; if (id) tapSeat(id); }
  else if (e.key === 'Enter' && open && !e.target.closest('button')) { e.preventDefault(); sendTeam(); }
  else if (e.key === 'p' || e.key === 'P') setStopped(!stopped);
});
addEventListener('pointerdown', () => { byKeys = false; audio.unlock(); });

/* ==== Start ==== */
setMuted(muted); setStopped(false); buildTown(); showTitle(); requestAnimationFrame(frame);
$('#veil').remove(); try { sessionStorage.removeItem('ronda.tries'); } catch { /* private window */ }
if (/[?&]test\b/.test(location.search)) window.ronda = { set speed(v) { speed = v; }, get night() { return night; }, get save() { return save; }, set save(v) { save = v; }, handle, showIntro, showEnd, showMonster, shadow, coverage, get twist() { return twist; }, get open() { return open; }, get result() { return result; } };
