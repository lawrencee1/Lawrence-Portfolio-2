// Ronda: the page around the rules. Rules live in rules.js, calls in calls.js, what they say in voices.js, drawings in art/.
import { ABILITIES, WATCH, FRIENDS, RIVALS, HOUSES, NIGHTS, LONG_NIGHT } from './crew.js';
import { CALLS } from './calls.js';
import { createNight, teamShape } from './rules.js';
import { loadSave, saveSave, freshSave, crewFor, bondsOf, finishNight, letGo, teach, spend, bonus } from './state.js';
import { createMonster } from './art/monsters.js';
import { createTown } from './art/town.js';
import { createRoom } from './art/room.js';
import { createLantern } from './art/lantern.js';
import { createFear } from './art/fear.js';
import { createAudio } from './audio.js';
import { createLine } from './line.js';
import { ABILITY_ICON, ICON } from './icons.js';

const $ = s => document.querySelector(s);
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const by = (list, id) => list.find(x => x.id === id);
const M = id => by(WATCH, id), H = id => by(HOUSES, id), A = id => by(ABILITIES, id);
const store = (() => { try { const s = window.localStorage; s.getItem('x'); return s; } catch { return null; } })();
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = window.matchMedia('(max-width: 820px) and (orientation: portrait)');
const LONG = LONG_NIGHT.n, nightOf = i => (i >= LONG ? LONG_NIGHT : NIGHTS[i - 1]);
const and = list => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1));
const names = ids => and(ids.map(id => M(id).name));
const marks = t => t.replace(/\*([^*]+)\*/g, '<b class="hint">$1</b>'), bare = t => t.replace(/\*/g, '');
const kin = (list, id) => list.filter(p => p.includes(id)).map(p => p.find(x => x !== id));

const game = $('#game'), slip = $('#slip'), bench = $('#bench'), sheet = $('#sheet');
let save = loadSave(store);
const kept = saveSave(store, save), audio = createAudio();
let night = null, n = 1, town = null, seats = new Map(), walkers = new Map();
let open = null, choice = null, result = null, team = [], note = '', shape = null, chart = null, stage = null;
let stopped = false, atEnd = false, last4 = null, byKeys = false, shownAt = 0, lastFocus = null;
const settled = new Map(); // houseId -> asleep | lost, once a call there is over
const wish = () => (shape == null ? {} : { open: shape === 'open' }); // only once the player has said which way Payung goes
const crewM = id => by(night.crew, id), callOf = id => by(night.calls, id);

/* ==== Messages ==== */
function tell(text) { const p = el('<p></p>'); p.textContent = text; $('#tell').append(p); setTimeout(() => p.remove(), 9000); }
function hush() { clearTimeout(say.t); $('#say').replaceChildren(); }
function say(text) { tell(text); if (open || choice || result) return; const p = el('<p></p>'); p.textContent = text; $('#say').replaceChildren(p); clearTimeout(say.t); say.t = setTimeout(() => p.remove(), 3800); }
const line = createLine({ box: $('#line'), seat: id => seats.get(id)?.b, inline: id => { // a bubble never covers a slip: where it would, the words go on the slip itself
  if (slip.hidden) return null; const q = slip.querySelector('.quip'), s = seats.get(id)?.b; if (phone.matches || innerHeight < 481 || !s) return q; const a = s.getBoundingClientRect(), b = slip.getBoundingClientRect(), x = a.left + a.width / 2; return x > b.left - 160 && x < b.right + 160 ? q : null; }, alone: id => (night ? !night.crew.some(m => m.id !== id && m.place && m.place.callId === crewM(id)?.place?.callId) && !(team.length > 1) : true), tell, voice: (id, text) => audio.speak?.(id, text, { open: id === 'payung' && !!night && team.length > 1 }), reduced }); // the open line: what they say to each other and to Post
function monsterIn(host, id, pose, m) { const x = createMonster(id, { reduced }); x.pose(pose); if (m?.hurt) x.hurt?.(true); host.append(x.el); return x; }
const clockText = t01 => { const mins = Math.round((20.5 * 60 + t01 * 8 * 60) / 10) * 10, h = Math.floor(mins / 60) % 24; return `${h % 12 || 12}:${String(mins % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
function focusNext() { ($('#town [data-m][role=button]') || bench.querySelector('.seat:not(:disabled)'))?.focus({ preventScroll: true }); }

/* ==== Town ==== */
function buildTown() { town?.destroy?.(); $('#town').replaceChildren(); walkers.clear(); town = createTown($('#town'), { houses: HOUSES, reduced, onPick: pickHouse }); town.setLayout(phone.matches ? 'tall' : 'wide'); }
phone.addEventListener('change', () => town?.setLayout(phone.matches ? 'tall' : 'wide'));
function pickHouse(houseId) {
  if (!night || night.over || !sheet.hidden || choice || result) return;
  const c = night.calls.find(c => c.houseId === houseId && ['waiting', 'choice', 'ready'].includes(c.status));
  if (!c) return;
  if (c.status === 'choice') openChoice(c.id); else if (c.status === 'ready') openResult(c.id); else { audio.play('pick'); openSlip(c.id); }
}
const SAYS = { waiting: 'Calling', coming: 'The watch is on its way', working: 'The watch is inside', choice: 'They need an answer', ready: 'It is over. Open it' };
const SHOW = { waiting: 'waiting', coming: 'coming', working: 'busy', choice: 'there', ready: 'ready' };
function drawTown() {
  for (const h of HOUSES) {
    const c = night?.calls.find(c => c.houseId === h.id && SHOW[c.status]);
    if (!c) { town.setHouse(h.id, { state: settled.get(h.id) || 'dark', left01: 0, label: `${h.name}, ${settled.get(h.id) === 'lost' ? 'dark, and not empty' : 'quiet'}`, act: false }); continue; }
    town.setHouse(h.id, { state: SHOW[c.status], left01: c.status === 'working' ? c.work01 : c.status === 'waiting' || c.status === 'coming' ? c.left01 : 1, picked: open === c.id, label: `${c.call.caller.name}, ${h.name}. ${SAYS[c.status]}`, act: ['waiting', 'choice', 'ready'].includes(c.status) });
  }
}
function drawWalkers() {
  const keep = new Set();
  for (const m of night.crew) if (m.place) {
    const p = m.place, key = `${m.id}:${p.callId}`; keep.add(key); let w = walkers.get(key);
    if (!w) { const mon = createMonster(m.id, { reduced }); mon.pose('walk'); w = { mon, node: town.walker(key, mon.el), hurt: false }; walkers.set(key, w); }
    if (w.hurt !== !!m.hurt) w.mon.hurt?.(w.hurt = !!m.hurt);
    w.node.place(p.houseId, p.phase === 'there' ? 1 : p.t01, p.phase === 'back'); w.mon.el.style.visibility = p.phase === 'there' ? 'hidden' : '';
  }
  for (const [k, w] of walkers) if (!keep.has(k)) { w.node.remove(); w.mon.destroy?.(); walkers.delete(k); }
}

/* ==== Bench ==== */
const WHERE = { bench: '', out: 'On the way', working: 'Inside', back: 'Walking back', resting: 'Resting', down: 'Down', still: 'Still' };
function buildBench(ids) {
  for (const s of seats.values()) s.mon.destroy?.();
  seats.clear(); bench.replaceChildren(); bench.classList.toggle('few', ids.length <= 4);
  for (const id of ids) {
    const b = el(`<button type="button" class="seat" data-id="${id}"><span class="art" aria-hidden="true"></span><span class="where" aria-hidden="true"><span></span><i></i></span><span class="up" aria-hidden="true"></span>
      <span class="nm"><span>${M(id).name}</span></span><span class="skills" aria-hidden="true">${ABILITIES.map(a => `<span class="sk" data-a="${a.id}">${ABILITY_ICON[a.id]}<b></b></span>`).join('')}</span></button>`);
    b.addEventListener('click', () => tapSeat(id)); b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && peek(id)); b.addEventListener('pointerleave', () => chart?.ghost(null));
    bench.append(b); seats.set(id, { b, mon: monsterIn(b.querySelector('.art'), id, 'sit'), pose: 'sit', sig: '' });
  }
}
function drawBench() {
  const list = night ? night.crew : crewFor(save, n).map(m => ({ ...m, state: m.still ? 'still' : 'bench', free: !m.still, rest01: 1 }));
  for (const m of list) {
    const s = seats.get(m.id); if (!s) continue;
    const away = ['out', 'working', 'back'].includes(m.state), pressed = team.includes(m.id), gone = m.state === 'still', sig = [m.stats, m.state, m.free, m.hurt, pressed, m.points].join();
    if (sig !== s.sig) {
      s.sig = sig; const c = s.b.classList;
      c.toggle('gone', away); c.toggle('off', m.state === 'resting'); c.toggle('hurt', !!m.hurt && !gone); c.toggle('down', m.state === 'down'); c.toggle('still', gone);
      s.b.setAttribute('aria-pressed', pressed); s.b.querySelector('.where span').textContent = WHERE[m.state]; s.b.querySelector('.up').textContent = m.points && !gone ? `+${m.points}` : '';
      ABILITIES.forEach((a, i) => { s.b.querySelector(`[data-a=${a.id}] b`).textContent = m.stats[i]; });
      s.b.setAttribute('aria-label', gone ? `${M(m.id).name}. ${M(m.id).still[0].toUpperCase()}${M(m.id).still.slice(1)}, and nothing more` : `${M(m.id).name}, ${M(m.id).gloss}. ${ABILITIES.map((a, i) => `${a.name} ${m.stats[i]}`).join(', ')}. ${WHERE[m.state] || 'On the bench'}${m.hurt ? ', hurt' : ''}${m.points ? `, ${m.points} to spend` : ''}`);
      s.mon.hurt?.(!!m.hurt && !gone && m.state !== 'down');
      const pose = gone ? 'still' : m.state === 'down' ? 'down' : pressed ? 'boo' : m.state === 'resting' ? 'tired' : 'sit';
      if (pose !== s.pose) s.mon.pose(s.pose = pose);
    }
    if (away) s.b.querySelector('.where i').style.setProperty('--p', m.state === 'back' ? 1 - m.place.t01 : m.state === 'out' ? m.place.t01 : callOf(m.place.callId)?.work01 ?? 1);
    s.b.style.setProperty('--rest', m.state === 'resting' ? m.rest01 : 1);
  }
}
function peek(id) { if (open && !team.includes(id) && team.length < callOf(open).slots && crewM(id).free) chart.ghost(night.preview(open, [...team, id], wish()).shape); }
function tapSeat(id) {
  if ((!sheet.hidden && !sheet.classList.contains('title')) || choice || result) return;
  if (!open) return performance.now() - shownAt > 550 ? showMonster(id) : null;
  const { slots } = callOf(open);
  if (team.includes(id)) { team = team.filter(x => x !== id); note = ''; }
  else {
    const next = team.length >= slots ? [...team.slice(0, slots - 1), id] : [...team, id], ok = night.canSend(open, next);
    if (!ok.ok) { note = ok.why; tell(note); if (['resting', 'back'].includes(crewM(id).state)) line.say(id, 'tired', { live: true }); return updateSlip(); }
    team = next; note = ''; const other = team.find(x => x !== id && line.knows(id, x));
    line.say(id, other && Math.random() < 0.6 ? ['with', other] : crewM(id).hurt ? 'sentHurt' : 'picked', { live: true, chance: 0.75 });
  }
  audio.play('pick'); chart.ghost(null); updateSlip(); drawBench();
}

/* ==== The slip: read, pick, send ==== */
const slipTop = (title, sub, x) => `<div class="top"><div><h2 id="slip-h" tabindex="-1">${title}</h2><p class="addr">${sub}</p></div>${x ? `<button type="button" class="x" data-do="close" aria-label="Put the slip down">${ICON.close}</button>` : ''}</div>`;
const from = c => `${c.call.caller.name}, ${H(c.houseId).name}`, whoIs = c => `${c.call.caller.name}, ${c.call.caller.who}<span class="sr">. ${H(c.houseId).name}</span>`;
function raiseSlip(c, html) {
  slip.classList.toggle('left', !phone.matches && town.anchor(c.houseId).x > innerWidth - 470);
  slip.innerHTML = html; slip.hidden = false; shownAt = performance.now(); hush(); game.classList.add('slipped'); slip.querySelector('h2').focus({ preventScroll: true });
}
function openSlip(callId) {
  const c = callOf(callId), k = c.call; open = callId; team = []; note = ''; shape = null; lastFocus = document.activeElement; game.classList.add('reading');
  const warn = [k.limit ? `<p class="limit">${k.limit.text}</p>` : '', k.mark ? `<p class="extra">${k.mark.text}</p>` : ''].join('');
  slip.classList.add('call'); raiseSlip(c, `${slipTop(k.title, whoIs(c), true)}<div class="scroll"><p class="said">${k.said}</p><ul class="todo">${k.todo.map(t => `<li>${marks(t)}</li>`).join('')}</ul>${warn}</div>
    <div class="board"><div class="lamp"></div><div class="who"><div class="slots" role="group" aria-label="Who goes">${Array.from({ length: c.slots }, (_, i) => `<button type="button" class="slot" data-do="drop${i}"></button>`).join('')}</div><p class="info"></p><p class="quip" hidden></p></div></div>
    <button type="button" class="go" data-do="send" disabled>Send</button>`);
  chart = createLantern({ reduced }); chart.marks({ limit: k.limit, mark: k.mark, peek: c.peek }); slip.querySelector('.lamp').append(chart.el);
  updateSlip(); drawBench(); drawTown(); fit();
}
// every hint has to be readable without scrolling: a long call gets smaller type and a smaller lantern
const TIGHT = ['tight', 'tighter', 'tightest'];
function fit() { slip.classList.remove(...TIGHT); const s = slip.querySelector('.scroll'); for (const c of TIGHT) if (s && s.scrollHeight > s.clientHeight + 2) slip.classList.add(c); }
let slotMons = [];
function updateSlip() {
  const c = callOf(open); if (!c) return closeSlip();
  const p = night.preview(open, team, wish()), can = team.length ? night.canSend(open, team) : { ok: false };
  chart.team(p.shape); const says = ABILITIES.map((a, i) => `${a.name} ${p.shape[i]}`).join(', '); chart.label(`What the team can do. ${says}`);
  slotMons.forEach(m => m.destroy?.()); slotMons = [];
  slip.querySelectorAll('.slot').forEach((b, i) => { const id = team[i]; b.replaceChildren(); b.disabled = !id; b.setAttribute('aria-label', id ? `${M(id).name}. Take back` : 'Empty place'); if (id) slotMons.push(monsterIn(b, id, 'idle', crewM(id))); });
  const over = c.call.limit && p.shape[ABILITIES.findIndex(a => a.id === c.call.limit.ability)] > c.call.limit.max;
  const said = note ? [note] : team.length && !can.ok ? [can.why] : over ? ['That is too much. It will go wrong.'] : [p.rivals?.length ? `${names(p.rivals[0])} do not get on. One may let the other down.` : '', p.pair ? `${names(p.pair.ids)} are in step.` : '', ...(p.notes || [])].filter(Boolean);
  if (!said.length && !team.length) said.push(`Room for ${['', 'one', 'two', 'three', 'four'][c.slots]}.`, ...(c.peek ? [`Potret has seen this before: ${A(c.peek.ability).name.toLowerCase()} ${c.peek.amount}.`] : []));
  const info = slip.querySelector('.info'), box = info.parentNode; info.classList.toggle('bad', !!over);
  const flip = team.includes('payung') && crewM('payung').power2 ? ` <button type="button" class="opt" data-do="shape">${(shape ?? (team.length > 1 ? 'open' : 'shut')) === 'open' ? 'Payung: open. Shut it' : 'Payung: shut. Open it'}</button>` : '';
  for (let k = Math.min(2, said.length); ; k--) { info.classList.toggle('sm', k < 1); info.textContent = said.slice(0, Math.max(1, k)).join(' '); if (flip) info.insertAdjacentHTML('beforeend', flip); if (k < 1 || box.scrollHeight <= box.clientHeight + 2) break; } // the first note matters most
  const go = slip.querySelector('.go'); go.disabled = !can.ok; go.textContent = team.length ? `Send ${names(team)}` : 'Send';
  clearTimeout(updateSlip.t); if (team.length) updateSlip.t = setTimeout(() => open && tell(says), 350);
}
function lowerSlip() { slotMons.forEach(m => m.destroy?.()); slotMons = []; chart?.destroy(); chart = null; stage?.destroy(); stage = null; slip.hidden = true; slip.replaceChildren(); slip.classList.remove('call', ...TIGHT, 'wrong'); game.classList.remove('reading', 'slipped'); }
function closeSlip(refocus = true) { if (!open) return; open = null; team = []; lowerSlip(); drawBench(); drawTown(); if (refocus) { if (lastFocus?.isConnected && lastFocus.getAttribute('role') === 'button') lastFocus.focus({ preventScroll: true }); else focusNext(); } }
function sendTeam() {
  if (!open || !team.length || !night.canSend(open, team).ok) return;
  if (stopped) setStopped(false);
  const ids = team.slice(), events = night.send(open, ids, wish()); audio.play('send'); closeSlip(false);
  const refused = events?.some(e => e.type === 'refuse'), first = ids[Math.floor(Math.random() * ids.length)], other = ids.find(x => x !== first);
  if (!refused) line.say(first, other && line.knows(first, other) ? ['with', other] : ids.length === 1 ? 'alone' : 'sent', { chance: 0.7 });
  handle(events); drawWalkers(); drawTown(); drawBench(); focusNext();
}
slip.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  const what = b.dataset.do, calm = performance.now() - shownAt > 550; // a slip that opens under a finger does not take the tap
  if (what === 'close') closeSlip();
  else if (what === 'shape') { shape = (shape ?? (team.length > 1 ? 'open' : 'shut')) === 'open' ? 'shut' : 'open'; updateSlip(); }
  else if (what.startsWith('drop')) { team.splice(+what.slice(4), 1); note = ''; audio.play('pick'); updateSlip(); drawBench(); slip.querySelector('h2').focus({ preventScroll: true }); }
  else if (what === 'send') sendTeam();
  else if (what.startsWith('choice') && calm) choose(+what.slice(6));
  else if (what === 'done' && calm) { if (result.told) closeResult(); else result.hurry(); }
});

/* ==== Inside the house ==== */
function room(c, box, ids = c.team) {
  stage = createRoom(box, { houseId: c.houseId, body: c.call.caller.body || 'child', kidSeed: c.call.caller.name, reduced }); stage.light('dark'); stage.kid('peek');
  const fear = createFear(c.houseId + c.call.id, { reduced }); const kidG = stage.el.querySelector('[data-part=kid]')?.parentNode; if (kidG) kidG.before(fear.el); else stage.el.append(fear.el);
  const mons = ids.map((id, i) => { const m = createMonster(id, { reduced }); m.pose('idle'); if (crewM(id).hurt) m.hurt?.(true); m.flip(true); m.lookAt(-1, 0); stage.enter(m.el, Math.min(i, 2)); return m; });
  const inner = stage.destroy; stage.destroy = () => { mons.forEach(m => m.destroy?.()); inner(); };
  return { mons, fear };
}
function openChoice(callId) {
  if (open) closeSlip(false);
  const c = callOf(callId); if (!c || c.status !== 'choice' || result) return;
  choice = callId; audio.play('choice'); lastFocus = document.activeElement; line.cut();
  const opts = night.choices(callId), shape = night.preview(callId, c.team).shape;
  raiseSlip(c, `${slipTop(c.call.title, `${names(c.team)} inside`)}<div class="scroll"><div class="stagebox big"></div><div class="asked"><p class="said">${marks(c.call.choice.text)}</p><div class="lamp"></div></div>
    <div class="choices">${opts.map(o => `<button type="button" data-do="choice${o.index}" class="${o.who ? 'only' : ''}">${o.who ? `<span class="face" data-face="${o.who}"></span>` : ''}<span>${marks(o.label)}${o.cost ? `<small>${M(o.pays || o.who).name} will ${o.cost === 'down' ? 'not get up again tonight' : 'be hurt'}</small>` : ''}</span></button>`).join('')}</div></div>`);
  room(c, slip.querySelector('.stagebox')); chart = createLantern({ reduced, label: `What they can do. ${ABILITIES.map((a, i) => `${a.name} ${shape[i]}`).join(', ')}` }); chart.team(shape, true); slip.querySelector('.lamp').append(chart.el);
  fit(); slip.querySelectorAll('[data-face]').forEach(x => { const m = monsterIn(x, x.dataset.face, 'idle'); m.face?.(true); slotMons.push(m); });
}
function choose(i) { const id = choice; choice = null; lowerSlip(); audio.play('send'); night.choose(id, i); drawTown(); nextChoice(); if (!choice) focusNext(); }
function nextChoice() { if (choice || open || result || !night || !sheet.hidden) return; const c = night.calls.find(c => c.status === 'choice'); if (c) openChoice(c.id); }

function openResult(callId) {
  if (open) closeSlip(false);
  const c = callOf(callId), ids = c.team.slice(), here = night; line.cut(true);
  raiseSlip(c, `${slipTop(c.call.title, whoIs(c))}<div class="scroll res"><div class="stagebox big"></div><p class="ending"></p><div class="board"><div class="lamp"></div><div class="who"><p class="odds">&nbsp;</p><p class="line"></p><p class="quip" hidden></p></div></div></div><button type="button" class="go quiet" data-do="done">Skip</button>`);
  const q = x => slip.querySelector(x), { mons, fear } = room(c, q('.stagebox'), ids), r = night.open(callId), ok = r.outcome === 'ok', share = Math.round(r.chance * 100), timers = [];
  const me = result = { told: false, hurry() {}, stop: () => timers.forEach(clearTimeout) }, later = (f, ms) => timers.push(setTimeout(() => night === here && result === me && f(), reduced ? 0 : ms));
  chart = createLantern({ reduced }); chart.team(r.shape, true); q('.lamp').append(chart.el); audio.play('door');
  const why = r.byChoice ? (r.byChoice.who ? `${M(r.byChoice.who).name} did it` : `${A(r.byChoice.ability).name}: ${r.byChoice.need} needed, ${r.byChoice.had} there`) : r.limit && r.limit.had > r.limit.max ? `Too much ${A(r.limit.ability).name.toLowerCase()}: ${r.limit.had}, and ${r.limit.max} was the most` : `<b>${share}%</b> covered`;
  const decided = !!r.byChoice || (r.limit && r.limit.had > r.limit.max);
  const show = () => { if (r.byChoice) chart.only(r.byChoice.ability); else chart.need(r.need); q('.odds').innerHTML = why; };
  const tellAll = () => {
    if (me.told || result !== me) return; me.told = true; shownAt = performance.now();
    fear.state(ok ? 'gone' : 'stays'); stage.kid(ok ? 'peek' : 'shiver'); audio.play(ok ? 'held' : 'lost'); if (r.down.length) audio.play('down'); else if (r.hurt.length) audio.play('hurt'); if (ok) timers.push(setTimeout(() => stage && result === me && (stage.light('lamp'), stage.kid('asleep')), reduced ? 0 : 900));
    settled.set(c.houseId, ok ? 'asleep' : 'lost'); mons.forEach((m, i) => { m.pose(r.down.includes(ids[i]) ? 'down' : 'idle'); if (r.hurt.includes(ids[i])) m.hurt?.(true); });
    slip.classList.toggle('wrong', !ok); q('h2').textContent = ok ? `${c.call.caller.name} is all right` : 'It is still in there';
    const last = (r.byChoice ? c.call.choice.options.find(o => o.label === r.byChoice.label)?.[ok ? 'ok' : 'bad'] : '') || c.call.ends?.[ok ? 'ok' : 'bad'] || '', double = r.xp.find(x => x.double), ups = r.xp.filter(x => x.up);
    q('.ending').textContent = last;
    if (!ok && !decided && r.gap?.length) q('.odds').innerHTML += `<small>${r.gap.map(g => `${A(g.ability).name} ${g.need} needed, ${g.had} there`).join('<br>')}</small>`;
    q('.line').textContent = [double ? 'And you got what you came for. Double what they learn.' : '', r.letDown ? `${M(r.letDown[0]).name} let ${M(r.letDown[1]).name} down.` : '', r.retry ? 'Laci has the door shut. There is time for one more try.' : '', r.down.length ? `${names(r.down)} ${r.down.length > 1 ? 'are' : 'is'} down for the night.` : '', r.hurt.length ? `${names(r.hurt)} ${r.hurt.length > 1 ? 'are' : 'is'} hurt.` : '', r.mended?.length ? `${names(r.mended)} ${r.mended.length > 1 ? 'are' : 'is'} mended.` : '', ...ups.map(x => `${M(x.id).name} is rank ${x.rank}.`), ...(r.bond || []).filter(b => b.up).map(b => b.became ? `${names(b.ids)} get on now.` : `${names(b.ids)} work better together.`)].filter(Boolean).join(' ');
    q('.go').textContent = 'Carry on'; if (ups.length) audio.play('moon');
    fit(); tell(`${q('h2').textContent}. ${last} ${bare(q('.odds').innerText.replace(/\n+/g, '. '))}. ${q('.line').textContent}`); drawTown(); drawBench(); drawBar();
    const speaker = r.down[0] || r.hurt[0] || ids[Math.floor(Math.random() * ids.length)];
    line.say(r.retry ? 'laci' : r.byChoice?.who || speaker, r.byChoice?.who ? 'price' : r.retry ? 'holds' : r.down.length ? 'down' : r.hurt.length ? 'hurt' : ok ? 'worked' : 'wrong', { live: true });
    if (ups.length) line.say(ups[0].id, 'rankup', { chance: 0.6 });
    if (r.retry) settled.delete(c.houseId);
  };
  me.hurry = () => { me.stop(); show(); if (decided) return tellAll(); chart.settle(r.spot, 1).then(tellAll); };
  later(() => { mons.forEach(m => m.pose('boo')); fear.state('back'); audio.boo(ids[0]); }, 450);
  later(() => fear.state('there'), 1150);
  later(show, 1300);
  later(() => (decided ? tellAll() : chart.settle(r.spot).then(tellAll)), decided ? 2500 : 1900);
}
function closeResult() { result.stop(); result = null; slip.classList.remove('wrong'); lowerSlip(); drawTown(); drawBench(); focusNext(); nextChoice(); }

/* ==== Events from the rules ==== */
function handle(events) {
  if (!Array.isArray(events)) return;
  for (const e of events) {
    const c = e.callId != null ? callOf(e.callId) : null;
    if (e.type === 'call') {
      settled.delete(e.houseId); town.knock(); audio.play('knock', { urgent: c.leftSeconds < 25 }); tell(`${c.call.title}. ${from(c)}`);
      if (byKeys && !open && (document.activeElement === document.body || document.activeElement?.closest('.seat'))) setTimeout(() => { drawTown(); if (!open && !choice && !result && sheet.hidden) $(`#town [data-m=${e.houseId}]`)?.focus({ preventScroll: true }); }, 0);
    } else if (e.type === 'arrive') audio.play('door');
    else if (e.type === 'choice') setTimeout(nextChoice, 0);
    else if (e.type === 'ready') { audio.play('twist'); tell(`${c.call.title}: it is over. Open it`); }
    else if (e.type === 'rested') audio.play('relight');
    else if (e.type === 'back') line.say(e.ids?.[0], Math.random() < 0.5 ? 'back' : 'rest', { chance: 0.3 });
    else if (e.type === 'refuse') { line.say(e.by, 'refuse'); say(`${M(e.by).name} will not go.`); }
    else if (e.type === 'missed') { settled.set(e.houseId, 'lost'); if (open === e.callId) closeSlip(); audio.play('lost'); say(`Nobody came to ${H(e.houseId).name}. It is still in there.`); }
  }
}

/* ==== The clock ==== */
const frozen = () => !night || night.over || stopped || open || choice || result || !sheet.hidden || document.hidden;
let last = 0, slow = 0, speed = 1;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (!frozen()) {
    const calm = !night.calls.some(c => ['waiting', 'ready', 'choice'].includes(c.status)); // nobody needs you: the clock hurries, but not while somebody is talking
    handle(night.step(dt * speed * (calm && !line.busy() ? 2.5 : 1))); drawWalkers();
    if ((slow += dt) > 0.12) { slow = 0; drawTown(); drawBench(); drawBar(); }
    if (night.over) endNight();
  }
  line.tick(dt, { talk: !frozen(), n, night });
  requestAnimationFrame(frame);
}
function drawBar() {
  const done = night.calls.filter(c => c.status === 'done'), ok = done.filter(c => c.outcome === 'ok').length, bad = done.length - ok, missed = night.calls.filter(c => c.status === 'missed').length, t01 = Math.min(1, night.t / night.length);
  const wait = night.calls.filter(c => c.status === 'waiting'); audio.tension?.(Math.min(1, wait.length * 0.18 + wait.reduce((a, c) => Math.max(a, 1 - c.left01), 0) * 0.45 + (bad + missed) * 0.04));
  $('#clock b').textContent = stopped ? 'Paused' : clockText(t01); town.setTime(t01); audio.t(t01);
  const html = `<span>${ok} held</span><span class="${bad + missed ? 'red' : ''}">${bad + missed}${n >= LONG ? ` of ${LONG_NIGHT.lives}` : ''} lost</span>`; if (drawBar.was !== html) $('#tally').innerHTML = drawBar.was = html;
  const kit = [['bandage', night.items.bandage, 'bandage'], ['bell', night.items.bell, 'bell']].filter(k => k[1] > 0).map(k => `<span title="${k[2]}">${ICON[k[0]]}${k[1] > 1 ? k[1] : ''}</span>`).join(''); if (drawBar.kit !== kit) $('#kit').innerHTML = drawBar.kit = kit;
}
function setStopped(on) { if (night?.over) return; stopped = on; game.classList.toggle('paused', on && !!night); if (night) drawBar(); $('#b-pause').innerHTML = on ? ICON.play : ICON.pause; $('#b-pause').setAttribute('aria-label', on ? 'Carry on' : 'Pause'); if (on && night) say('Paused. You can still read the slips'); else hush(); }
function setMuted(on) { audio.mute(on); $('#b-sound').innerHTML = on ? ICON.mute : ICON.sound; $('#b-sound').setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); if (save.muted !== on) { save.muted = on; saveSave(store, save); } }
$('#b-pause').onclick = () => setStopped(!stopped); $('#b-sound').onclick = () => setMuted(!save.muted); $('#b-help').onclick = () => showHelp();
$('#b-help').innerHTML = ICON.help; $('#b-help').setAttribute('aria-label', 'How it works');

/* ==== Sheets ==== */
let sheetMons = [], opener = null;
function putSheet(html, kind = 'dim') {
  if (sheet.hidden) opener = document.activeElement;
  sheetMons.forEach(m => m.destroy?.()); sheetMons = []; sheet.className = kind; sheet.innerHTML = html; sheet.hidden = false; sheet.scrollTop = 0; shownAt = performance.now();
  const modal = kind !== 'title'; game.inert = modal; sheet.setAttribute('role', modal ? 'dialog' : 'region'); if (modal) sheet.setAttribute('aria-modal', 'true'); else sheet.removeAttribute('aria-modal');
  sheet.setAttribute('aria-label', sheet.querySelector('h2')?.textContent || 'Ronda');
  sheet.querySelectorAll('[data-mon]').forEach(x => { const m = monsterIn(x, x.dataset.mon, x.dataset.pose || 'idle'); if (x.dataset.hurt) m.hurt?.(true); sheetMons.push(m); });
  if (modal) { const h = sheet.querySelector('h2'); h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
function hideSheet() { sheetMons.forEach(m => m.destroy?.()); sheetMons = []; sheet.hidden = true; sheet.replaceChildren(); game.inert = false; if (night) { if (opener?.isConnected && opener !== document.body && !opener.closest('[hidden]')) opener.focus({ preventScroll: true }); else focusNext(); } opener = null; }
function leaveNight() { result?.stop(); night = null; open = choice = result = null; team = []; atEnd = false; lowerSlip(); line.clear(); game.classList.remove('on'); $('#bar').hidden = true; hush(); settled.clear(); for (const w of walkers.values()) { w.node.remove(); w.mon.destroy?.(); } walkers.clear(); audio.night(false); oldHouses(); }
// what went wrong before is still there: those windows stay black until somebody gets it out
function oldHouses() { for (const k of CALLS) { const was = save.history[k.id]; if (was) settled.set(k.house, was === 'ok' ? 'asleep' : 'lost'); } for (const [h, s] of settled) if (s === 'asleep') settled.delete(h); }
const nextNight = () => Math.min(LONG, save.next), crewNow = i => crewFor(save, i).map(m => m.id);

function showTitle() {
  leaveNight(); n = nextNight(); buildBench(crewNow(n)); drawBench(); town.setTime(0.12); drawTown(); const fresh = n === 1;
  putSheet(`<p class="logo" aria-hidden="true">Ronda</p><div class="start"><p>Some nights a kid is so afraid that the fear gets out, and stands in the room. Then somebody calls the watch.</p><p>You are the voice at the post. You choose who goes in.</p>
    <div class="row"><button type="button" class="go" data-go="play">${fresh ? 'Take the first night' : n === LONG ? 'Take the Long Night' : `Take night ${n}`}</button>${fresh ? '' : '<button type="button" class="link" data-go="nights">The log</button>'}<button type="button" class="link" data-go="help">How it works</button></div></div>`, 'title');
}
const FIRST = ['When the drum knocks, tap the lit window. Read who is calling and what has to be done. The marked words are all you get.', 'Tap the bench to choose who goes. Their abilities add up to one shape. You will not see what the job needs until it is over.', 'Whoever comes back from a job that went wrong is hurt for the rest of the night. Hurt twice, and they are down.'];
const HOW = [...FIRST, 'Opening a finished job shows what it needed, in red, over what you sent. The firefly stops somewhere in the red. If your team reached that far, it worked. Cover most of it and you can count on it.', 'Sometimes they need an answer from inside. There is no luck in that: your team has what it takes, or it does not. Now and then one of them knows a way that nobody else does.', 'Friends get better together. Rivals may let each other down, until they have been through enough.', 'Everybody walks back and rests. Two calls will want the same one. You choose who waits.', 'The clock stops while you read. It does not stop while you wonder.'];
function showNights() {
  putSheet(`<div class="card"><h2>The log</h2><ol class="nights">${[...NIGHTS, LONG_NIGHT].map(x => { const got = save.nights?.[x.n], shut = x.n > save.next; return `<li><button type="button" data-night="${x.n}" ${shut || (got && x.n < LONG) ? 'disabled' : ''}><b>${x.n >= LONG ? '+' : x.n}</b><span>${x.title}</span><span>${got ? (x.n >= LONG ? `Best: ${got.worked}` : `<b class="grade">${got.grade}</b>`) : ''}</span></button></li>`; }).join('')}</ol>
    <div class="foot"><button type="button" class="go quiet" data-go="title">Back</button><button type="button" class="link" data-go="again">Start over from the first night</button></div></div>`);
}
function showIntro(i) {
  leaveNight(); n = i; const d = nightOf(i), crew = crewNow(n), before = i > 1 ? crewNow(i - 1) : [], fresh = i > 1 ? crew.filter(id => !before.includes(id)) : []; buildBench(crew); drawBench(); town.setTime(0); drawTown();
  const gone = WATCH.filter(m => save.crew[m.id]?.still);
  putSheet(`<div class="card"><h2>${i >= LONG ? d.title : `Night ${i}: ${d.title}`}</h2>${save.told?.first ? '' : `<ul class="how">${FIRST.map(x => `<li>${x}</li>`).join('')}</ul>`}
    ${fresh.map(id => `<div class="new"><div class="mon" data-mon="${id}" data-pose="idle"></div><div><h3>${M(id).name}<span class="gloss">${M(id).gloss}</span></h3><p>${line.pick(id, 'arrive') || line.pick(id, 'picked')}</p></div></div>`).join('')}
    ${i === NIGHTS.find(x => x.cut)?.n ? '<p class="lede">There is oil for eight tonight. After that there is oil for seven. Whoever works hardest burns the most.</p>' : gone.length && i === NIGHTS.find(x => x.cut)?.n + 1 ? `<p class="lede">${M(gone[0].id).name}’s place on the bench is where it always was. It is ${M(gone[0].id).still}.</p>` : i >= LONG ? '<p class="lede">It does not stop until five are lost.</p>' : ''}
    <div class="foot"><button type="button" class="go" data-go="begin">Light the lamp</button><button type="button" class="link" data-go="title">Not yet</button></div></div>`);
}
let helpBack = 'title';
function showHelp() {
  helpBack = night ? 'resume' : 'title';
  putSheet(`<div class="card"><h2>How it works</h2><ul class="how">${HOW.map(x => `<li>${x}</li>`).join('')}</ul><h3>What they can do</h3><ul class="legend">${ABILITIES.map(a => `<li>${ABILITY_ICON[a.id]}<span><b>${a.name}</b> ${a.hint}</span></li>`).join('')}</ul>
    <p class="small">Tap somebody on the bench to see them up close, use the bandage or the bell, or spend what they have learned. Keys: 1 to 8 pick, Enter sends or opens, Escape puts the slip down, P pauses. ${kept ? 'Everything is saved in this browser and nowhere else.' : 'This browser does not allow saving, so this is forgotten when you close the page.'}</p>
    <div class="foot"><button type="button" class="go" data-go="${helpBack}">${night ? 'Back to the night' : 'Back'}</button>${night ? '<button type="button" class="link" data-go="title">Leave, and start this night over later</button>' : ''}</div></div>`);
}
const memberOf = id => (night && !atEnd ? crewM(id) : by(crewFor(save, Math.max(n, 1)), id));
function showMonster(id, extra = '') {
  const c = memberOf(id), d = M(id), live = night && !atEnd, plus = [0, 0, 0, 0, 0], back = extra || (atEnd ? 'end' : night ? 'resume' : 'title'), points = extra === 'bonus' ? 1 : c.points || 0, base = (c.base || c.stats).slice();
  if (c.still || c.state === 'still') return putSheet(`<div class="card"><h2>${d.name}</h2><div class="farewell"><div class="mon" data-mon="${id}" data-pose="still"></div></div><p class="lede">It is ${d.still}.</p><div class="foot"><button type="button" class="go quiet" data-go="${back}">Back</button></div></div>`);
  const bond = (x, kind) => { const lv = line.bond(save, night, id, x); return `<li><b>${M(x).name}</b> ${kind === 'friend' ? `in step${lv > 1 ? `, level ${lv}` : ''}` : lv ? 'they get on now' : 'they do not get on'}</li>`; }, here = x => !save.crew[x]?.still && by(live ? night.crew : crewFor(save, Math.max(n, 1)), x);
  putSheet(`<div class="card"><h2>${d.name}<span class="gloss">${d.gloss}</span></h2><div class="trainer"><div class="lamp"></div><div><p class="lvl"></p><ul class="tr5">${ABILITIES.map((a, i) => `<li>${ABILITY_ICON[a.id]}<span>${a.name}</span><b data-v="${i}"></b><button type="button" class="opt" data-plus="${i}" aria-label="One more ${a.name.toLowerCase()}">+1</button></li>`).join('')}</ul></div></div>
    ${live && c.hurt && c.state !== 'down' && night.items.bandage ? `<button type="button" class="opt wide" data-fix="bandage">${ICON.bandage} Use tonight’s bandage on ${d.name}</button>` : ''}${live && c.state === 'down' && night.items.bell ? `<button type="button" class="opt wide" data-fix="bell">${ICON.bell} Ring the bell. ${d.name} gets back up, hurt</button>` : ''}
    <p><b>${d.powers[0].name}.</b> ${d.powers[0].text}${live && c.power1 === false ? ' <i>From tomorrow night.</i>' : ''}</p>${c.power2 ? `<p><b>${d.powers[1].name}.</b> ${d.powers[1].text}</p>` : ''}${c.scar || save.crew[id]?.scar ? '<p>It has a scar. That does not mend.</p>' : ''}
    <ul class="ties">${kin(FRIENDS, id).filter(here).map(x => bond(x, 'friend')).join('')}${kin(RIVALS, id).filter(here).map(x => bond(x, 'rival')).join('')}</ul>
    <div class="foot"><button type="button" class="go" data-keep="1"></button><button type="button" class="link" data-reset="1">Start over</button></div></div>`);
  const w = createLantern({ reduced }); sheet.querySelector('.lamp').append(w.el); w.team(base, true); sheetMons.push(w);
  const used = () => plus.reduce((a, b) => a + b, 0), left = () => points - used();
  const draw = () => {
    sheet.querySelector('.lvl').textContent = `Rank ${c.rank}. ${left() ? `${left()} to spend` : used() ? 'All spent' : c.xpNext != null ? `${Math.max(0, c.xpNext - c.xp)} to the next` : ''}${c.state === 'down' ? '. Down for the night' : c.hurt ? '. Hurt tonight' : ''}`;
    ABILITIES.forEach((a, i) => { sheet.querySelector(`[data-v="${i}"]`).textContent = base[i] + plus[i]; const b = sheet.querySelector(`[data-plus="${i}"]`); b.disabled = !left() || base[i] + plus[i] >= 10; b.hidden = !points; });
    w.ghost(base.map((v, i) => v + plus[i])); w.label(ABILITIES.map((a, i) => `${a.name} ${base[i] + plus[i]}`).join(', ')); sheet.querySelector('[data-keep]').textContent = used() ? 'Keep it' : 'Back'; sheet.querySelector('[data-reset]').hidden = !used();
  };
  draw();
  sheet.firstElementChild.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.plus) { plus[+b.dataset.plus]++; audio.play('pick'); draw(); if (b.disabled) sheet.querySelector('[data-keep]').focus(); }
    else if (b.dataset.reset) { plus.fill(0); draw(); sheet.querySelector('h2').focus(); }
    else if (b.dataset.fix) { const r = night[b.dataset.fix](id); if (r?.ok !== false) { audio.play(b.dataset.fix); hideSheet(); drawBench(); drawBar(); line.say(id, b.dataset.fix === 'bell' ? 'bell' : 'bandaged'); } }
    else if (b.dataset.keep) {
      ABILITIES.forEach((a, i) => { for (let k = 0; k < plus[i]; k++) { if (live) night.train(id, a.id); else { const r = (extra === 'bonus' ? bonus : spend)(save, id, a.id); if (r?.save) save = r.save; } } });
      if (used()) { audio.play('relight'); if (!live) saveSave(store, save); }
      ({ end: showEnd, bonus: used() ? nextStep : showBonus, resume: hideSheet, title: showTitle })[back](); if (night) drawBench();
    }
  });
}

/* ==== The end of a night ==== */
// what still has to be decided before the next night. It is in the save, so closing the page does not make it go away
const after = () => { const d = save.due || {}; return [d.bonus && 'bonus', d.cut && 'cut', d.teach && 'teach'].filter(Boolean); };
function begin() {
  hideSheet(); shownAt = performance.now(); audio.unlock(); audio.night(true); atEnd = false; save.told = { ...save.told, first: true };
  night = createNight({ n, crew: crewFor(save, n), bonds: bondsOf(save), calls: CALLS, history: save.history, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, refuse: save.refuse });
  line.start({ save, n, crew: night.crew }); $('#bar').hidden = false; game.classList.add('on'); setStopped(false); drawTown(); drawBench(); drawBar(); focusNext();
}
function endNight() { // runs once: after this the clock no longer turns for this night
  atEnd = true; const done = night, r = finishNight(save, night); save = r.save; save.told = { ...save.told, talk: line.used() }; saveSave(store, save); last4 = r; drawTown(); drawBench(); drawBar();
  const up = () => { if (night !== done || !atEnd) return; if (!sheet.hidden) { if (!sheet.querySelector('.verdict')) setTimeout(up, 500); return; } if (open) closeSlip(false); audio.play('over'); audio.night(false); line.clear(); showEnd(); };
  setTimeout(up, reduced ? 300 : 1800);
}
function showEnd() {
  const { review: v, scars, stilled = [] } = last4, who = ids => ids.map(id => { const k = by(CALLS, id); return `<li><b>${k.caller.name}</b> ${k.title}</li>`; }).join('');
  const rich = crewFor(save, n).filter(c => c.points > 0 && !c.still);
  putSheet(`<div class="card verdict"><div class="gradebox"><b>${v.grade}</b><div><h2>${n >= LONG ? 'The Long Night is over' : `Night ${n}`}</h2><p class="lede">${v.worked.length} held. ${v.wrong.length ? `${v.wrong.length} went wrong.` : 'None went wrong.'}${v.missed.length ? ` Nobody came to ${v.missed.length}.` : ''}</p></div></div>
    ${v.wrong.length || v.missed.length ? `<h3>Still in there</h3><ul class="names">${who([...v.wrong, ...v.missed])}</ul>` : ''}${v.worked.length ? `<h3>Asleep</h3><ul class="names ok">${who(v.worked)}</ul>` : ''}
    ${v.best ? `<div class="new"><div class="mon" data-mon="${v.best}"></div><div><h3>${M(v.best).name}</h3><p>Carried the night.</p></div></div>` : ''}${(scars || []).map(id => stilled.includes(id) ? `<div class="farewell"><div class="mon" data-mon="${id}" data-pose="still"></div></div><p class="lede">${M(id).name} did not get up. It is ${M(id).still} now.</p>` : `<p class="lede">${M(id).name} went down once too often. It has a scar now, and that does not mend.</p>`).join('')}
    ${rich.length ? `<h3>To spend</h3><div class="train">${rich.map(c => `<div class="tr"><div class="mon" data-mon="${c.id}"></div><p class="who2">${M(c.id).name}</p><button type="button" class="opt" data-spend="${c.id}">${c.points} to spend</button></div>`).join('')}</div>` : ''}
    <div class="foot"><button type="button" class="go" data-go="step">${after().length ? 'Go on' : n >= LONG ? 'Again' : nextNight() >= LONG ? 'The Long Night' : `Night ${nextNight()}`}</button><button type="button" class="link" data-go="title">Home</button></div></div>`);
}
function nextStep() { const s = after()[0]; if (s === 'bonus') showBonus(); else if (s === 'cut') showCut(); else if (s === 'teach') showTeach(); else showIntro(nextNight()); }
function showBonus() { putSheet(`<div class="card verdict"><h2>A good night</h2><p class="lede">One point, for anybody you like.</p><div class="train">${crewFor(save, Math.max(1, Math.min(save.next, LONG) - 1)).filter(c => !c.still).map(c => `<div class="tr"><div class="mon" data-mon="${c.id}"></div><p class="who2">${M(c.id).name}</p><button type="button" class="opt" data-bonus="${c.id}">Give it</button></div>`).join('')}</div></div>`); }
function showCut() {
  const ids = save.due.cut;
  putSheet(`<div class="card verdict cutting"><h2>Oil for seven</h2><p class="lede">These two have worked the hardest, and burnt the most. One of them goes still tonight, for good.</p>
    <div class="pair">${ids.map(id => { const c = by(crewFor(save, n), id), f = kin(FRIENDS, id)[0]; return `<div class="plea"><div class="mon" data-mon="${id}"></div><h3>${M(id).name}</h3><p class="small">Rank ${c.rank}. ${ABILITIES.map((a, i) => `${a.name} ${c.stats[i]}`).join(', ')}.${f ? ` In step with ${M(f).name}.` : ''}</p><p class="said">${(save.crew[id].downsEver || save.crew[id].scar ? line.pick(id, 'pleaDown') : '') || line.pick(id, 'plea')}</p><button type="button" class="opt wide" data-cut="${id}">Let ${M(id).name} go</button></div>`; }).join('')}</div></div>`);
}
function cutNow(b) {
  const id = b.dataset.cut;
  if (!b.dataset.sure) { sheet.querySelectorAll('[data-cut]').forEach(x => { delete x.dataset.sure; x.textContent = `Let ${M(x.dataset.cut).name} go`; x.classList.remove('go'); }); b.dataset.sure = '1'; b.textContent = `Yes. Say goodbye to ${M(id).name}`; b.classList.add('go'); shownAt = performance.now(); return; }
  if (performance.now() - shownAt < 700) return;
  const other = save.due.cut.find(x => x !== id), r = letGo(save, id); if (r?.save) save = r.save; saveSave(store, save);
  putSheet(`<div class="card verdict farewell2"><h2 class="sr">${M(id).name}</h2><div class="farewell"><div class="mon" data-mon="${id}" data-pose="idle"></div></div><p class="said last">${line.pick(id, 'last')}</p><p class="said other" hidden>${M(other).name}: ${line.pick(other, 'stays')}</p>${r?.inherits ? `<p class="small left" hidden>${M(r.inherits.id).name} has kept something of it. ${A(r.inherits.ability).name}, one more, for good.</p>` : ''}<div class="foot"><button type="button" class="go quiet" data-go="step" hidden>Go on</button></div></div>`);
  const mon = sheetMons[0], q = x => sheet.querySelector(x);
  setTimeout(() => { audio.still?.(id); mon.pose('still'); }, reduced ? 0 : 3800); setTimeout(() => { if (q('.other')) q('.other').hidden = false; if (q('.left')) q('.left').hidden = false; }, reduced ? 0 : 6200); setTimeout(() => { if (q('.farewell2 [data-go]')) { q('.farewell2 [data-go]').hidden = false; } }, reduced ? 0 : 7600);
}
function showTeach() {
  putSheet(`<div class="card verdict"><h2>One lesson</h2><p class="lede">There is time to teach one of them something before morning. The other will not ask again.</p><div class="pair">${save.due.teach.map(id => `<div class="plea"><div class="mon" data-mon="${id}"></div><h3>${M(id).name}</h3><p><b>${M(id).powers[1].name}.</b> ${M(id).powers[1].text}</p><button type="button" class="opt wide" data-teach="${id}">Teach ${M(id).name}</button></div>`).join('')}</div></div>`);
}
sheet.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; audio.unlock(); audio.play('pick');
  if (b.dataset.spend) return showMonster(b.dataset.spend); if (b.dataset.bonus) return showMonster(b.dataset.bonus, 'bonus'); if (b.dataset.cut) return cutNow(b);
  if (b.dataset.teach) { const r = teach(save, b.dataset.teach); if (r?.save) save = r.save; saveSave(store, save); audio.play('moon'); return nextStep(); }
  if (b.dataset.night) return after().length ? nextStep() : showIntro(+b.dataset.night);
  if (b.dataset.go === 'again') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Yes, forget everything and start over'; return; } const { muted } = save; save = freshSave(); save.muted = muted; saveSave(store, save); return showTitle(); }
  ({ play: () => (after().length ? nextStep() : showIntro(nextNight())), nights: showNights, help: showHelp, title: showTitle, begin, resume: hideSheet, end: showEnd, step: nextStep })[b.dataset.go]?.();
});

/* ==== Keys ==== */
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return; byKeys = true;
  if (!sheet.hidden) { if (e.key === 'Escape') { sheet.querySelector('[data-reset]:not([hidden])')?.click(); sheet.querySelector('[data-keep],[data-go=resume],[data-go=title]:not(.link)')?.click(); } return; }
  if (!night) return;
  if (result && (e.key === 'Escape' || (e.key === 'Enter' && !e.target.closest('button')))) { e.preventDefault(); slip.querySelector('[data-do=done]').click(); }
  else if (e.key === 'Escape' && open) closeSlip();
  else if (/^[1-8]$/.test(e.key)) { if (choice || result) return; const id = [...seats.keys()][+e.key - 1]; if (id) tapSeat(id); }
  else if (e.key === 'Enter' && open && !e.target.closest('button')) { e.preventDefault(); sendTeam(); }
  else if (e.key === 'p' || e.key === 'P') setStopped(!stopped);
});
addEventListener('pointerdown', () => { byKeys = false; audio.unlock(); });

/* ==== Start ==== */
setMuted(!!save.muted); setStopped(false); buildTown(); showTitle(); requestAnimationFrame(frame);
$('#veil').remove(); try { sessionStorage.removeItem('ronda.tries'); } catch { /* private window */ }
if (/[?&]test\b/.test(location.search)) window.ronda = { set speed(v) { speed = v; }, get night() { return night; }, get save() { return save; }, set save(v) { save = v; }, set last4(v) { last4 = v; }, handle, showIntro, showEnd, showMonster, showCut, showTeach, teamShape, get choice() { return choice; }, get open() { return open; }, get result() { return result; }, line };
