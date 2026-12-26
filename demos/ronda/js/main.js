// Ronda: the page around the rules. Rules live in rules.js, words in content.js, drawings in art/.
import { FEARS, MONSTERS, PAIRS, HOUSES, NIGHTS, LONG_NIGHT } from './content.js';
import { createNight, forecast } from './rules.js';
import { loadSave, saveSave, crewFor, applyNight, spend, COST, MAX } from './state.js';
import { createMonster } from './art/monsters.js';
import { createTown } from './art/town.js';
import { createRoom } from './art/room.js';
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
const NERVE = { 1: 'Jumpy. A little goes a long way', 2: 'Steady', 3: 'Fearless. Needs a lot' };
const LONG = 8;
const and = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1);

const game = $('#game'), slip = $('#slip'), bench = $('#bench'), sheet = $('#sheet'), rooms = $('#rooms');
let save = loadSave(store);
const kept = saveSave(store, save);
const audio = createAudio();
let muted = !!save.muted;

let night = null, n = 1, town = null, seats = new Map(), walkers = new Map();
let twistAt = 0;
let open = null;          // the call on the slip
let note = '';            // why the last tap on the bench did nothing
const guesses = new Map(); // callId -> {fear: diamonds}, what the player thinks is behind the gap
const pending = new Map(); // callId -> outcome, until the bedroom card has told it
let team = [], half = false, twist = null, stopped = false, lastFocus = null;

/* ==== Small helpers ==== */
function tell(text) { const p = el('<p></p>'); p.textContent = text; $('#tell').append(p); setTimeout(() => p.remove(), 9000); }
function hush() { clearTimeout(say.t); $('#say').replaceChildren(); }
function say(text) {
  tell(text); if (open || twist) return; // nothing may cover a slip
  const box = $('#say'); const p = el('<p></p>'); p.textContent = text; box.replaceChildren(p);
  clearTimeout(say.t); say.t = setTimeout(() => p.remove(), 3600);
}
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

function pickHouse(houseId) {
  if (!night || night.over || !sheet.hidden || twist) return;
  const call = night.calls.find(c => c.houseId === houseId && !pending.has(c.id) && (c.status === 'waiting' || c.status === 'twist'));
  if (!call) return;
  if (call.status === 'twist') return openTwist(call.id);
  audio.play('pick'); openSlip(call.id);
}
const HOUSE_STATE = { waiting: 'waiting', coming: 'coming', twist: 'there' };
const settled = new Map();   // houseId -> asleep | up | woken, once a call there is over
function drawTown() {
  for (const h of HOUSES) {
    const c = night?.calls.find(x => x.houseId === h.id && (x.status !== 'done' || pending.has(x.id)));
    let state = settled.get(h.id) || 'dark', left01 = 0, label = `${h.name}, quiet`;
    if (c) {
      const there = pending.has(c.id) || night.crew.some(m => m.places.some(p => p.callId === c.id && p.phase === 'there'));
      state = there ? 'there' : HOUSE_STATE[c.status] || 'waiting'; left01 = c.left01;
      label = `${c.case.kid.name}, ${h.name}. ${c.status === 'waiting' ? 'Waiting' : c.status === 'twist' ? 'Needs a decision' : 'The watch is on its way'}`;
    }
    town.setHouse(h.id, { state, left01, picked: !!open && c?.id === open, label, act: !!c && !pending.has(c.id) && (c.status === 'waiting' || c.status === 'twist') });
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
    w.node.place(p.houseId, p.phase === 'there' ? 1 : p.t01, back);
    w.mon.el.style.visibility = p.phase === 'there' ? 'hidden' : '';
  }
  for (const [key, w] of walkers) if (!keep.has(key)) { w.node.remove(); w.mon.destroy?.(); walkers.delete(key); }
}

/* ==== Bench ==== */
function buildBench(ids) {
  for (const s of seats.values()) s.mon.destroy?.();
  seats.clear(); bench.replaceChildren(); bench.classList.toggle('few', ids.length <= 4);
  for (const id of ids) {
    const d = M(id);
    const b = el(`<button type="button" class="seat" data-id="${id}">
      <span class="art" aria-hidden="true"></span><span class="where" aria-hidden="true"><span></span><i></i></span>
      <span class="nm"><span>${d.name}</span><span class="candles" aria-hidden="true"></span></span>
      <span class="skills" aria-hidden="true">${FEARS.map(f => `<span class="sk" data-f="${f.id}">${FEAR_ICON[f.id]}<b></b></span>`).join('')}</span></button>`);
    const mon = monsterIn(b.querySelector('.art'), id, 'sit');
    b.addEventListener('click', () => tapSeat(id));
    bench.append(b); seats.set(id, { b, mon, pose: 'sit', sig: '' });
  }
}
function tapSeat(id) {
  if (!night || !sheet.hidden) return sheet.classList.contains('title') || sheet.hidden ? showMonster(id) : null;
  if (twist) return;
  if (!open) return showMonster(id);
  const call = liveCall(open), slots = call.slots;
  if (team.includes(id)) team = team.filter(x => x !== id);
  else {
    const next = team.length >= slots ? [...team.slice(0, slots - 1), id] : [...team, id];
    const ok = night.canSend(open, next);
    if (!ok.ok) { note = ok.why; tell(note); renderSlip(); return; }
    team = next;
  }
  note = ''; audio.play('pick'); renderSlip(); drawBench();
}
function drawBench() {
  for (const [id, s] of seats) {
    const m = night ? crewM(id) : null, base = crewFor(save, n).find(x => x.id === id) || { skills: M(id).skills, candles: 3 };
    const skills = m?.skills || base.skills, max = m?.max ?? base.candles, lit = m?.candles ?? max;
    const place = m?.places?.[0], out = !!place, here = m ? !!night.canSend && m.free : true;
    const where = !out ? '' : place.phase === 'out' ? 'On the way' : place.phase === 'there' ? 'In the room' : 'Walking back';
    const pressed = team.includes(id);
    const sig = [skills, max, lit, where, here, pressed, m?.places?.length].join();
    if (sig !== s.sig) {
      s.sig = sig;
      s.b.classList.toggle('gone', out); s.b.classList.toggle('half-here', out && id === 'remah' && here && m.places.length < 2);
      s.b.classList.toggle('spent', lit < 1); s.b.setAttribute('aria-pressed', pressed);
      s.b.querySelector('.where span').textContent = where;
      s.b.querySelector('.candles').innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < lit ? '' : i === lit ? 'off on-way' : 'off'}"></i>`).join('');
      FEARS.forEach((f, i) => { const k = s.b.querySelector(`[data-f=${f.id}]`); k.lastElementChild.textContent = skills[i]; k.classList.toggle('zero', !skills[i]); });
      s.b.setAttribute('aria-label', `${M(id).name}, ${M(id).gloss}. ${FEARS.map((f, i) => `${f.short} ${skills[i]}`).join(', ')}. ${lit} of ${max} candles. ${where || 'On the bench'}`);
      const pose = pressed ? 'boo' : lit < 1 ? 'tired' : 'sit';
      if (pose !== s.pose) s.mon.pose(s.pose = pose);
    }
    if (out) s.b.querySelector('.where i').style.setProperty('--p', place.phase === 'back' ? 1 - place.t01 : place.phase === 'out' ? place.t01 : 1);
    s.b.querySelector('.on-way')?.style.setProperty('--p', m?.relight01 || 0);
  }
}

/* ==== The slip ==== */
const gapOf = c => 3 - seenFears(c).reduce((n, id) => n + c.case.fears[id], 0); // the diamonds always add up to three
const guessed = c => Object.values(guesses.get(c.id) || {}).reduce((a, b) => a + b, 0);
function tapGuess(c, id) {
  const g = { ...(guesses.get(c.id) || {}) }, gap = gapOf(c);
  if (guessed(c) < gap) g[id] = (g[id] || 0) + 1; else if (g[id]) delete g[id]; else { const old = Object.keys(g)[0]; if (--g[old] < 1) delete g[old]; g[id] = (g[id] || 0) + 1; }
  guesses.set(c.id, g);
}
// what the dial shows: the slip plus the player's own guess. Never the real answer.
function outlook(c) {
  const g = guesses.get(c.id) || {}, full = gapOf(c) > 0 && guessed(c) === gapOf(c);
  if (!full) return forecast({ call: c, team: teamFor(team), half, seen: c.seen });
  const fears = { ...g }; for (const id of seenFears(c)) fears[id] = (fears[id] || 0) + c.case.fears[id];
  return { ...forecast({ call: { fears, nerve: c.case.nerve }, team: teamFor(team), half }), guess: true };
}
function verdict(f) {
  const { sleep, giggle, wail } = f.chance, lean = giggle > wail ? 'too little' : 'too much';
  const t = sleep >= 0.93 ? 'Just enough' : sleep >= 0.65 ? `Probably just enough, maybe ${lean}` : sleep >= 0.35 ? `Just enough or ${lean}, hard to call` : sleep >= 0.08 ? `Probably ${lean}` : giggle > wail ? 'Too little' : 'Too much';
  return f.guess ? `If you are right: ${t[0].toLowerCase()}${t.slice(1)}.` : `${t}.`;
}
const seenFears = c => Object.keys(c.case.fears).filter(f => c.seen.includes(f));
const teamFor = ids => ids.map(crewM);
function openSlip(callId) {
  open = callId; team = []; half = false; note = ''; hush(); lastFocus = document.activeElement;
  game.classList.add('reading');
  const a = town.anchor(liveCall(callId).houseId);
  const left = !phone.matches && a.x > innerWidth - 450;
  slip.classList.toggle('left', left); if (rooms.children.length) rooms.classList.toggle('right', left);
  slip.hidden = false; renderSlip(true); drawBench(); drawTown(); slip.scrollTop = 0;
}
function closeSlip(refocus = true) {
  if (!open) return;
  open = null; team = []; slip.hidden = true; game.classList.remove('reading', 'gap');
  drawBench(); drawTown();
  if (refocus) { if (lastFocus?.isConnected && lastFocus.getAttribute('role') === 'button') lastFocus.focus({ preventScroll: true }); else focusNext(); }
}
function dialHTML(band, f, small) {
  const [a, b] = band;
  return `<div class="dial" aria-hidden="true"><i class="hot" style="left:${b}%"></i><i class="ok" style="left:${a}%;right:${100 - b}%"></i>${f?.soft ? `<i class="soft" style="left:${b}%;width:${f.soft}%"></i>` : ''}${f ? (small ? `<i class="mid" style="left:0"></i>` : `<i class="smear" style="left:${f.lo}%;width:${Math.max(1, f.hi - f.lo)}%"></i>`) : ''}</div>`;
}
function pairNote(ids) {
  if (ids.length < 2) return '';
  const p = PAIRS.find(p => ids.includes(p.a) && ids.includes(p.b));
  return p ? `${p.kind === 'step' ? 'In step, so steadier' : 'They bicker, so less steady'}. ${p.text}` : '';
}
function renderSlip(first) {
  const c = liveCall(open); if (!c) return closeSlip();
  const k = c.case, seen = seenFears(c), hidden = Object.keys(k.fears).length - seen.length;
  for (const s of seats.values()) for (const f of FEARS) s.b.querySelector(`[data-f=${f.id}]`).classList.toggle('on', seen.includes(f.id) || !!guesses.get(c.id)?.[f.id]);
  const f = team.length ? outlook(c) : null, mine = guesses.get(c.id) || {}, gap = gapOf(c), left = gap - guessed(c);
  const can = team.length ? night.canSend(open, team) : { ok: false, why: '' };
  const canRead = hidden && seats.has('potret') ? night.canRead(open) : { ok: false };
  const need = c.slots > 1 ? `Room for ${c.slots}` : 'Room for one';
  game.classList.toggle('gap', hidden > 0);
  const blind = f && hidden && !f.guess;
  const odds = note || (team.length && !can.ok) ? note || can.why : f ? (blind ? 'Hard to say. Part of the fear is missing.' : verdict(f)) : `${NERVE[k.nerve]}. ${need}.`;
  const tired = team.map(crewM).filter(m => m.burnt > 0).map(m => m.name), fresh = team.length === 1 && team[0] !== 'payung' && (save.taught?.[team[0]] || 0) < 3;
  const info = (team.length ? pairNote(team) || (tired.length ? `${and(tired)} ${tired.length > 1 ? 'are' : 'is'} tired, so the dial is wider.` : fresh ? `${M(team[0]).trick.name}. ${M(team[0]).trick.text}` : '') : c.slots > 1 ? 'Pick one or two from the bench.' : 'Pick one from the bench.');
  const gem = n => '<i></i>'.repeat(n);
  const html = `<div class="top"><div><h2 id="slip-h" tabindex="-1">${k.kid.name}, ${k.kid.age}</h2><p class="addr">${H(c.houseId).name}${c.reopened ? '. Still up, second try' : ''}</p></div>
      <button type="button" class="x" data-do="close" aria-label="Put the slip down">${ICON.close}</button></div>
    <div class="scroll"><p class="clue">${k.clue}</p>
    ${seen.length ? `<ul class="fears" aria-label="Fears">${seen.map(id => `<li>${FEAR_ICON[id]}${F(id).name}<span class="w" role="img" aria-label="${k.fears[id]} of 3">${gem(k.fears[id])}</span></li>`).join('')}</ul>` : ''}
    ${hidden ? `<div class="gapbox"><p id="gap-h">${left ? `${seen.length ? 'Something else too. ' : ''}What does the clue say? <span class="w" role="img" aria-label="${left} of 3 missing">${gem(left)}</span>` : 'Your guess. Tap to change it.'}</p>
      <div class="guess" role="group" aria-labelledby="gap-h">${FEARS.map(x => `<button type="button" data-do="guess-${x.id}" aria-pressed="${!!mine[x.id]}" aria-label="${x.name}${mine[x.id] ? `, ${mine[x.id]} of 3` : ''}">${FEAR_ICON[x.id]}<span>${x.short}</span><span class="w">${gem(mine[x.id] || 0)}</span></button>`).join('')}${canRead.ok ? `<button type="button" class="ask" data-do="read" aria-label="Ask Potret what is missing, for one candle">${ICON.candle}<span>Ask Potret</span></button>` : ''}</div></div>` : ''}
    <p class="team">${info}</p></div>
    <div class="aim"><div class="dial-t" aria-hidden="true"><span style="left:0">Giggle</span><span style="left:${c.band[0]}%">Just enough</span><span style="right:0">Wail</span></div>
    ${dialHTML(c.band, f)}
    <div class="oddsrow"><p class="odds">${odds}</p>${team.includes('payung') ? `<span class="opts"><button type="button" class="opt" data-do="half" aria-pressed="${half}">Half open</button><button type="button" class="opt" data-do="full" aria-pressed="${!half}">Wide open</button></span>` : ''}</div></div>
    <button type="button" class="go" data-do="send" ${can.ok ? '' : 'disabled'}>${team.length ? `Send ${and(team.map(id => M(id).name))}` : 'Send'}</button>`;
  const had = slip.contains(document.activeElement) ? document.activeElement.dataset.do : null;
  const top0 = slip.querySelector('.scroll')?.scrollTop || 0;
  slip.innerHTML = html;
  if (first) slip.querySelector('h2').focus({ preventScroll: true });
  else {
    slip.querySelector('.scroll').scrollTop = top0;
    clearTimeout(renderSlip.t); renderSlip.t = setTimeout(() => open && tell(slip.querySelector('.odds').textContent), 350);
    if (had) (slip.querySelector(`[data-do=${had}]:not(:disabled)`) || slip.querySelector('h2')).focus({ preventScroll: true });
  }
}
slip.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  const what = b.dataset.do;
  if (what === 'close') closeSlip();
  else if (what === 'half' || what === 'full') { half = what === 'half'; seats.get('payung').mon.pose(half ? 'half' : 'boo'); renderSlip(); }
  else if (what.startsWith('guess-')) { tapGuess(liveCall(open), what.slice(6)); audio.play('pick'); renderSlip(); }
  else if (what === 'read') { guesses.delete(open); handle(night.read(open)); audio.play('twist'); renderSlip(); drawBench(); }
  else if (what === 'send') sendTeam();
  else if (what.startsWith('choice') && performance.now() - twistAt > 550) choose(+what.slice(6));
});
function sendTeam() {
  if (!open || !team.length || !night.canSend(open, team).ok) return;
  if (stopped) setStopped(false); // sending somebody means the night goes on
  save.taught = { ...save.taught }; for (const id of team) save.taught[id] = (save.taught[id] || 0) + 1;
  const events = night.send(open, team, { half }); audio.play('send');
  closeSlip(false); handle(events); drawTown(); focusNext();
}

/* ==== Twists: something is different in the room ==== */
function openTwist(callId) {
  if (open) closeSlip(false);
  const c = liveCall(callId); if (!c || c.status !== 'twist') return;
  twist = callId; twistAt = performance.now(); hush(); audio.play('twist'); lastFocus = document.activeElement;
  const card = roomFor(callId); card?.box?.remove();
  slip.classList.remove('left'); rooms.classList.remove('right'); slip.hidden = false;
  const t = c.twist, word = { likely: 'Likely', even: 'Could go either way', unlikely: 'Unlikely' };
  slip.innerHTML = `<div class="top"><div><h2 id="slip-h" tabindex="-1">${c.case.kid.name}, ${c.case.kid.age}</h2><p class="addr">${H(c.houseId).name}. ${and(c.team.map(id => M(id).name))} in the room</p></div></div><div class="scroll">
    <div class="stagebox"></div><p class="clue">${t.text}</p>
    <div class="choices">${t.options.map((o, i) => `<button type="button" data-do="choice${i}">${FEAR_ICON[o.fear]}<span>${o.label}</span><em>${word[night.optionOdds(callId, i)]}</em></button>`).join('')}</div></div>`;
  const r = card?.room || makeRoom(c); slip.querySelector('.stagebox').append(r.stage.el); r.stage.kid('peek');
  if (!roomFor(callId)) cards.set(callId, { room: r }); 
  slip.querySelector('h2').focus({ preventScroll: true });
}
function choose(i) {
  const id = twist; twist = null; slip.hidden = true;
  const card = cards.get(id); if (card?.room) showCard(id, card.room);
  handle(night.choose(id, i));
  nextTwist(); if (!twist) focusNext();
}
function nextTwist() { if (twist || open || !night) return; const c = night.calls.find(c => c.status === 'twist'); if (c) openTwist(c.id); }

/* ==== The bedroom cards ==== */
const cards = new Map();
const roomFor = id => cards.get(id);
function makeRoom(c) {
  const hold = document.createElement('div');
  const stage = createRoom(hold, { houseId: c.houseId, kidSeed: c.case.id, reduced });
  stage.light(c.case.fears.dark ? 'dark' : 'lamp');
  const mons = c.team.map((id, i) => { const m = createMonster(id, { reduced }); m.pose('idle'); m.flip(true); m.lookAt(-1, 0); stage.enter(m.el, i); return { id, m }; });
  stage.kid('peek');
  return { stage, mons };
}
function dropCard(card) {
  clearTimeout(card.leave); clearTimeout(card.show); clearTimeout(card.sleep); card.box?.remove(); card.room.mons.forEach(x => x.m.destroy?.()); card.room.stage.destroy();
}
function showCard(callId, room) {
  const c = liveCall(callId), was = roomFor(callId);
  if (was && was.room !== room) dropCard(was); // the same kid again before the first card has gone
  const box = el(`<div class="rm"><div class="stagebox"></div>${dialHTML(c.band, { lo: 0, hi: 0 }, true)}<h3></h3><p></p></div>`);
  box.querySelector('.stagebox').append(room.stage.el);
  box.querySelector('h3').textContent = c.case ? c.case.kid.name : ''; box.querySelector('p').textContent = and((c.team || []).map(id => M(id).name)) + ' in the room';
  if (!rooms.children.length && !phone.matches) { // the side with fewer kids waiting under it
    const xs = night.calls.filter(k => k.status !== 'done' && k.id !== callId).map(k => town.anchor(k.houseId)).filter(a => a.y < 300);
    rooms.classList.toggle('right', open ? slip.classList.contains('left') : xs.filter(a => a.x < 520).length > xs.filter(a => a.x > innerWidth - 520).length);
  }
  for (const o of rooms.children) o.classList.add('old');
  rooms.append(box); for (const max = phone.matches ? 1 : 2; rooms.children.length > max;) { const told = rooms.querySelector('.told'); if (!told) break; told.remove(); } // a result nobody has read yet stays
  const card = { box, room }; cards.set(callId, card); return card;
}
const OUT = { sleep: ['asleep', 'Just enough'], giggle: ['giggle', 'Too little'], wail: ['wail', 'Too much'] };
function finishCard(e) {
  const card = roomFor(e.callId); if (!card?.box) return;
  const [kid, head] = OUT[e.outcome], { stage, mons } = card.room, here = night, name = by(night.calls, e.callId).case.kid.name;
  mons.forEach(({ id, m }) => { m.pose(id === 'payung' && e.half ? 'half' : 'boo'); });
  audio.boo(e.team[0]);
  requestAnimationFrame(() => { card.box.querySelector('.mid').style.left = `${Math.max(1, Math.min(99, e.fright))}%`; });
  stage.kid(e.outcome === 'giggle' ? 'peek' : 'shiver');
  const show = () => {
    if (night !== here) return;
    pending.delete(e.callId); if (!e.reopened) settled.set(e.houseId, { sleep: 'asleep', giggle: 'up', wail: 'woken' }[e.outcome]); drawTown(); drawBar();
    if (e.outcome === 'sleep' && !reduced) card.sleep = setTimeout(() => stage.kid(kid), 1100); else stage.kid(kid); // let the dive under the blanket finish
    audio.play(e.outcome); if (e.outcome === 'wail') stage.light('lamp');
    card.box.querySelector('h3').textContent = `${name}: ${head.toLowerCase()}`; setTimeout(() => card.box.classList.add('told'), 2000); card.box.querySelector('p').textContent = (e.twist ? (e.twist.ok ? 'That worked. ' : 'That did not work. ') : '') + e.line;
    mons.forEach(({ m }) => m.pose('idle'));
    tell(`${name}: ${head.toLowerCase()}. ${e.line}`);
  };
  card.show = setTimeout(show, reduced ? 200 : 950);
  const leave = () => {
    if (phone.matches && open) { card.leave = setTimeout(leave, 400); return; }
    card.box.classList.add('out');
    card.leave = setTimeout(() => { dropCard(card); if (cards.get(e.callId) === card) cards.delete(e.callId); }, 260);
  };
  card.leave = setTimeout(leave, 5200);
}

/* ==== Events from the rules ==== */
function handle(events) {
  if (!Array.isArray(events)) return;
  for (const e of events) {
    const c = e.callId != null ? liveCall(e.callId) : null;
    if (e.type === 'call' || e.type === 'woken') { settled.delete(e.houseId); town.knock(); audio.play('knock'); if (e.type === 'woken') { const here = night; setTimeout(() => night === here && say(e.line), 3600); } else tell(`${c.case.kid.name}, ${H(e.houseId).name}, is up`); }
    else if (e.type === 'arrive') { audio.play('door'); if (c) showCard(e.callId, makeRoom(c)); }
    else if (e.type === 'twist') { setTimeout(nextTwist, 0); }
    else if (e.type === 'result') {
      if (!roomFor(e.callId) && c) showCard(e.callId, makeRoom(c));
      if (!e.reopened) guesses.delete(e.callId);
      pending.set(e.callId, e.reopened ? 'again' : e.outcome); finishCard(e);
    }
    else if (e.type === 'giveup') { settled.set(e.houseId, 'up'); if (open === e.callId) closeSlip(); say(e.line); }
  }
}

/* ==== The clock ==== */
const frozen = () => !night || night.over || stopped || open || twist || !sheet.hidden || document.hidden;
let last = 0, slow = 0, speed = 1;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (!frozen()) {
    handle(night.step(dt * speed)); drawWalkers();
    if ((slow += dt) > 0.12) { slow = 0; drawTown(); drawBench(); drawBar(); }
    if (night.over) endNight();
  }
  requestAnimationFrame(frame);
}
function drawBar() {
  const s = night.score(), told = [...pending.values()], asleep = s.asleep - told.filter(o => o === 'sleep').length, up = s.up - told.filter(o => o === 'giggle' || o === 'wail').length, t01 = Math.min(1, night.t / night.length);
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
  leaveNight(); undo = []; n = nextNight();
  buildBench(crewFor(save, n).map(x => x.id)); drawBench(); town.setTime(0.12); HOUSES.forEach(h => town.setHouse(h.id, { state: ['h3', 'h7', 'h10', 'h14'].includes(h.id) ? 'up' : 'dark' })); // a few lights on, so somebody is home
  const fresh = n === 1;
  putSheet(`<p class="logo" aria-hidden="true">Ronda</p><div class="start"><p>It is past bedtime and some kids are still up. Read the clue, work out the fear, and send the one from the night watch whose fright is <b>just enough</b>.</p>
    <div class="row"><button type="button" class="go" data-go="play">${fresh ? 'Start the first night' : n === LONG ? 'Start the Long Night' : `Start night ${n}`}</button>
    ${fresh ? '' : '<button type="button" class="link" data-go="nights">All nights</button>'}<button type="button" class="link" data-go="help">How it works</button></div></div>`, 'title');
}
function leaveNight() {
  night = null; open = null; twist = null; team = []; slip.hidden = true; game.classList.remove('reading', 'gap', 'on'); $('#bar').hidden = true;
  cards.forEach(dropCard); cards.clear(); pending.clear(); guesses.clear(); rooms.replaceChildren(); hush(); settled.clear(); for (const w of walkers.values()) { w.node.remove(); w.mon.destroy?.(); } walkers.clear(); audio.night(false);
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
  leaveNight(); undo = []; n = i; const d = by2(i);
  buildBench(crewFor(save, n).map(x => x.id)); drawBench(); town.setTime(0);
  putSheet(`<div class="card"><h2>${i === LONG ? d.title : `Night ${i}: ${d.title}`}</h2><p class="lede">${d.tip}</p>
    ${d.newcomer ? newcomerHTML(d.newcomer) : i === 1 ? `<ul class="how">${[HOW[0], HOW[2], HOW[3], HOW[4]].map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
    <div class="foot"><button type="button" class="go" data-go="begin">Light the lamp</button><button type="button" class="link" data-go="title">Not yet</button></div></div>`);
}
const HOW = [
  'A knock on the drum means a kid is still up. Tap the lit window to read the slip.',
  'Diamonds show how much of each fear there is, three in all. If some are missing, the clue tells you what they are. Tap your guess.',
  'Then tap the bench to pick who goes. The numbers are how well each one does each fear.',
  'Aim for the yellow part of the dial. Too little and they giggle. Too much and they wail, and that wakes the house next door.',
  'The strongest fright is often the wrong one. Jumpy kids need a small one.',
  'Every job burns a candle, and a tired monster is less exact. Sitting on the bench relights them, slowly.',
  'The ring around a window is how long that kid will wait. Once somebody sets off, they wait for them.',
  'The clock stops while you read a slip, so take your time.',
];
const legend = () => `<ul class="legend">${FEARS.map(f => `<li>${FEAR_ICON[f.id]}${f.name}</li>`).join('')}</ul>`;
let helpBack = null;
function showHelp() {
  helpBack = night ? 'resume' : 'title';
  putSheet(`<div class="card"><h2>How it works</h2><ul class="how">${HOW.map(x => `<li>${x}</li>`).join('')}</ul>
    <h3>The fears</h3>${legend()}<h3>The watch</h3><ul class="crewlist">${MONSTERS.map(d => `<li><b>${d.name}</b> ${d.gloss}<p>${d.trick.name}. ${d.trick.text}</p></li>`).join('')}</ul>
    <p style="margin-top:20px;font-size:15px">Keys: 1 to 8 pick from the bench, Enter sends, Escape puts the slip down, P pauses. ${kept ? 'Your nights are saved in this browser and nowhere else.' : 'This browser does not allow saving, so your nights are forgotten when you close the page.'}</p>
    <div class="foot"><button type="button" class="go" data-go="${helpBack}">${night ? 'Back to the night' : 'Back'}</button>${night ? '<button type="button" class="link" data-go="title">Leave, and start this night over later</button>' : ''}</div></div>`);
}
function showMonster(id) {
  const c = night ? crewM(id) : crewFor(save, n).find(x => x.id === id), d = M(id), skills = c?.skills || d.skills;
  putSheet(`<div class="card"><h2>${d.name}</h2>${newcomerHTML(id)}<h3>What it is good at</h3><ul class="legend">${FEARS.map((f, i) => `<li>${FEAR_ICON[f.id]}${f.name} <b class="lon" style="font-size:24px">${skills[i]}</b></li>`).join('')}</ul>
    ${PAIRS.filter(p => p.a === id || p.b === id).map(p => `<p><b>${p.kind === 'step' ? 'In step with' : 'Bickers with'} ${M(p.a === id ? p.b : p.a).name}.</b> ${p.text}</p>`).join('')}
    <div class="foot"><button type="button" class="go" data-go="${night ? 'resume' : 'title'}">Back</button></div></div>`);
}
function begin() {
  hideSheet(); audio.unlock(); audio.night(true);
  night = createNight({ n, crew: crewFor(save, n), seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, met: Array.isArray(save.met) ? save.met : [] });
  $('#bar').hidden = false; game.classList.add('on'); setStopped(false); drawTown(); drawBench(); drawBar(); focusNext();
}
function endNight() { // runs once: after this the clock no longer turns for this night
  save.met = [...new Set([...night.calls.map(c => c.case.id), ...(save.met || [])])].slice(0, 60);
  const done = night, score = done.score(); save = applyNight(save, n, score); saveSave(store, save); drawTown(); drawBench(); drawBar();
  const sheetUp = () => {
    if (night !== done) return;
    if (!sheet.hidden) return setTimeout(sheetUp, 500); // help is open
    if (open) closeSlip(false);
    audio.play('over'); audio.night(false); if (score.moons) setTimeout(() => audio.play('moon'), 500);
    showEnd(score);
  };
  setTimeout(sheetUp, reduced ? 3000 : 5200);
}
let lastScore = null, undo = [], spentAt = 0;
function showEnd(score) {
  lastScore = score;
  const long = n === LONG, head = long ? `${score.asleep} asleep` : ['Nobody slept much', 'Some of them slept', 'A quiet enough night', score.asleep === score.seen ? 'The whole hill is asleep' : 'Almost the whole hill is asleep'][score.moons];
  const crew = crewFor(save, Math.min(save.next, LONG)), can = undo.length || save.practice >= Math.min(COST.skill, COST.candle);
  putSheet(`<div class="card"><h2>${head}</h2>${moons(score.moons, 'big-moons')}
    <p class="lede">${long ? `Five kids are up for good, so the night is over.` : `${score.asleep} of ${score.seen} kids asleep.`} ${score.wails ? `${score.wails} ${score.wails === 1 ? 'wail' : 'wails'}.` : 'Not one wail.'}</p>
    <div class="ph"><h3>Practice: ${save.practice}</h3>${undo.length ? '<button type="button" class="opt" data-go="undo">Undo</button>' : ''}</div><p>${can ? `Tap a skill to raise it by one for ${COST.skill} practice. A fourth candle takes ${COST.candle}. More is not always better: jumpy kids need a small fright.` : `Every kid asleep earns one. A skill takes ${COST.skill}, a fourth candle ${COST.candle}. Keep saving.`}</p>
    ${can ? `<div class="train">${crew.map(trainRow).join('')}</div>` : ''}
    <div class="foot">${n < LONG ? `<button type="button" class="go" data-night="${n + 1}">${n + 1 === LONG ? 'The Long Night' : `Night ${n + 1}`}</button>` : ''}<button type="button" class="${n < LONG ? 'link' : 'go'}" data-night="${n}">Play again</button><button type="button" class="link" data-go="title">Home</button></div></div>`);
}
function trainRow(c) {
  const opt = (what, icon, label, val, cost, max) => { const full = val >= max, ok = !full && save.practice >= cost;
    return `<button type="button" data-train="${c.id}:${what}" ${ok ? '' : 'disabled'} aria-label="${M(c.id).name}, ${label}: ${full ? `${val}, the most` : `${val} to ${val + 1}`}">${icon}${val}</button>`; };
  return `<div class="tr" data-row="${c.id}"><div class="mon" data-mon="${c.id}" data-pose="idle"></div><p class="who">${M(c.id).name}</p><div class="plus">${FEARS.map((f, i) => opt(f.id, FEAR_ICON[f.id], f.name, c.skills[i], COST.skill, MAX.skill)).join('')}${opt('candle', ICON.candle, 'candles', c.candles, COST.candle, MAX.candles)}</div></div>`;
}
sheet.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; audio.unlock(); audio.play('pick');
  if (b.dataset.go === 'undo') { save = JSON.parse(undo.pop()); saveSave(store, save); const top = sheet.scrollTop; showEnd(lastScore); sheet.scrollTop = top; return; }
  if (b.dataset.night) return showIntro(+b.dataset.night);
  if (b.dataset.train) {
    const [id, what] = b.dataset.train.split(':'), was = JSON.stringify(save);
    if (performance.now() - spentAt < 350) return; // a double tap is one tap
    const r = spend(save, id, what); if (!r.ok) return;
    undo.push(was); spentAt = performance.now(); save = r.save; saveSave(store, save); audio.play('relight');
    const top = sheet.scrollTop; showEnd(lastScore); sheet.scrollTop = top; sheet.querySelector(`[data-train="${id}:${what}"]:not(:disabled), [data-row="${id}"] button:not(:disabled), .foot button`)?.focus({ preventScroll: true }); return;
  }
  ({ play: () => showIntro(nextNight()), nights: showNights, help: showHelp, title: showTitle, begin, resume: hideSheet })[b.dataset.go]?.();
});

/* ==== Keys ==== */
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (!sheet.hidden) { if (e.key === 'Escape') sheet.querySelector('[data-go=resume],[data-go=title]')?.click(); return; }
  if (!night) return;
  if (e.key === 'Escape' && open) closeSlip();
  else if (/^[1-8]$/.test(e.key)) { if (twist) return; const id = [...seats.keys()][+e.key - 1]; if (id) tapSeat(id); }
  else if (e.key === 'Enter' && open && !e.target.closest('button')) { e.preventDefault(); sendTeam(); }
  else if (e.key === 'p' || e.key === 'P') setStopped(!stopped);
});
addEventListener('pointerdown', () => audio.unlock(), { once: true });

/* ==== Start ==== */
setMuted(muted); setStopped(false); buildTown(); showTitle(); requestAnimationFrame(frame);
$('#veil').remove(); try { sessionStorage.removeItem('ronda.tries'); } catch { /* private window */ }
if (/[?&]test\b/.test(location.search)) window.ronda = { set speed(v) { speed = v; }, forecast, teamFor, get night() { return night; }, get save() { return save; }, handle, begin, showIntro, showEnd, set save(s) { save = s; }, get twist() { return twist; }, get open() { return open; } };
