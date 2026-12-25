// Joins the rules, the picture and the screens. The only file that uses storage.
import * as R from './state.js'
import { createScene } from './scene.js'
import { LIMBS } from './layout.js'
import { TONES, hash } from './kit.js'
import { h, icon, ask, toast, copy, SOUND } from './ui.js'
import { lookUp, promptFor, readTasks, localAI, writeHere } from './scout.js'
import { GOALS, STOPS, FACTS, NEAR } from './content.js'

const KEY = 'murai.save.v1', $ = id => document.getElementById(id), now = () => Date.now()
const panel = $('panel'), nav = $('nav'), tags = $('tags')
const get = f => fetch(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(f); return r.json() })
let data, S, scene, byId = new Map(), limbs = [], total = 0
let tab = 'twig', stage = null, openLimb = null, filter = null, query = '', openKeys = new Set(), after = null, timer = 0, scout = { term: '' }, ai = 'unavailable', savedOK = true

// ---- save ----
function load() { try { const raw = localStorage.getItem(KEY); return raw ? R.readSave(raw, now()) : null } catch { return null } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); savedOK = true } catch { if (savedOK) toast('This browser is not letting Murai save. Your nest will be gone when you close the page.'); savedOK = false } }
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { const s = R.readSave(e.newValue, now()); if (s) { S = R.prune(s, id => byId.has(id) || s.own.some(o => o.id === id)); plant(); draw() } } })

// ---- the tree as data ----
function plant() {
  byId.clear(); limbs = data.limbs.map(l => ({ ...l, skills: l.families.flatMap(f => f.skills.map(s => { const x = { ...s, limb: l.id, family: f.name }; byId.set(s.id, x); return x })) }))
  total = byId.size
  const own = S.own.map(o => { const x = { ...o, limb: 'own', family: 'New growth' }; byId.set(o.id, x); return x })
  if (own.length) limbs.push({ id: 'own', name: 'New growth', say: 'Leaves your scout found', families: [{ name: 'New growth', skills: own }], skills: own })
  if (scene) { scene.setTree(limbs); labels() }
}
const limbName = id => limbs.find(l => l.id === id)?.name || 'The tree'
const main = () => byId.get(S.slots.main), root = () => byId.get(S.slots.root)
const sound = k => { if (S.sound) try { SOUND[k]() } catch { /* no audio here */ } }
const commit = () => { save(); draw() }

// ---- drawing the page ----
function litSet() {
  if (tab !== 'tree') return null
  if (query.trim()) return new Set(search(query).map(s => s.id))
  if (!filter) return null
  return new Set([...byId.values()].filter(FILTERS[filter][1]).map(s => s.id))
}
function syncScene() {
  const marks = {}; for (const [id, n] of Object.entries(S.prog)) marks[id] = n >= R.ROUND ? 2 : 1
  const active = {}; for (const k of ['main', 'root']) if (S.slots[k]) active[S.slots[k]] = 1
  scene.setState({ nest: S.nest, eggs: S.eggs, moss: S.moss, tin: S.box.length, marks, active, rest: S.rest, lit: litSet() })
  scene.quiet = !!S.focus
  if (after?.kind !== 'aim') scene.setView(tab === 'tree' ? 'tree' : tab === 'nest' ? 'nest' : !S.slots.main && !S.log.length && !stage ? 'tree' : 'home', openLimb)
  tags.hidden = tab !== 'tree' || !!openLimb
}
const TABS = [['twig', 'Next twig', 'twig'], ['tree', 'Tree', 'tree'], ['tin', 'Tin', 'tin'], ['nest', 'Nest', 'egg']]
function draw(keep = true) {
  const focusKey = document.activeElement?.dataset?.k, y = panel.scrollTop
  const at = document.activeElement?.selectionStart
  nav.replaceChildren(...TABS.map(([id, text, ic]) => h('button', { 'aria-current': tab === id ? 'page' : null, 'data-k': 'tab-' + id, onclick: () => go(id) }, icon(ic), text)))
  panel.replaceChildren({ twig: viewTwig, tree: viewTree, tin: viewTin, nest: viewNest }[tab]())
  panel.dataset.tab = tab
  if (keep) panel.scrollTop = y; else panel.scrollTop = 0
  if (focusKey) { const el = document.querySelector(`[data-k="${CSS.escape(focusKey)}"]`); if (el) { el.focus({ preventScroll: true }); if (at != null && el.setSelectionRange) try { el.setSelectionRange(at, at) } catch { /* not a text field */ } } }
  syncScene(); tick()
}
function go(id, extra) { if (after?.kind === 'aim') return; tab = id; if (id !== 'tree') { openLimb = null } after = null; extra?.(); draw(false); panel.focus({ preventScroll: true }) }
/** A drop-down box that remembers whether it is open and only fills itself when it is. */
function fold(key, head, body, cls = '', onOpen) {
  const el = h('details' + cls, { open: openKeys.has(key) }), inside = h('.in')
  const fill = () => { if (!inside.firstChild) inside.append(...[body()].flat(3).filter(Boolean)) }
  if (el.open) fill()
  el.append(h('summary', { 'data-k': key }, head), inside)
  el.addEventListener('toggle', () => { const was = openKeys.has(key); if (el.open) { openKeys.add(key); fill() } else openKeys.delete(key); if (was !== el.open) onOpen?.(el.open, el) })
  return el
}
const link = (url, text) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text, h('span.sr', {}, ' (opens a new tab)'))

// ---- next twig ----
function marksRow(id) {
  const n = R.inRound(S, id), full = S.gate?.id === id ? R.ROUND : n
  return h('.marks', { role: 'img', 'aria-label': `${full} of ${R.ROUND} twigs in this round` }, Array.from({ length: R.ROUND }, (_, i) => h('i' + (i < full ? '.on' : ''))))
}
// Early on, count what is there. Near the end, count what is left.
const countLine = n => n === 0 ? 'First twig' : n < 5 ? `${n} in the nest` : n === 9 ? 'Last twig of this round' : `${R.ROUND - n} to go`

function viewTwig() {
  if (after?.kind === 'aim') return h('section', {}, h('h1', {}, 'Where should it go?'), h('p', {}, 'The bird is holding your twig over the nest. Let go when it looks right. Anywhere is right.'), h('button.main.big', { 'data-k': 'drop', onclick: () => scene.drop() }, 'Let go'))
  if (stage) return viewPick()
  if (!main()) return S.log.length ? viewEmpty() : viewWelcome()
  if (S.focus) return viewFocus()
  if (after?.kind === 'note') return viewNote(after.slot)
  if (S.gate) return viewRound()
  const s = main(), st = R.stepFor(S, s, data), n = st.n, plan = S.plan[s.id], end = R.roundOf(S, s.id) ? null : data.ladders[s.id]?.end
  return h('section', {},
    after?.kind === 'done' && h('.landed', {}, h('p', {}, h('b', {}, after.note ? `“${after.note}”` : 'It is in the nest.'), after.note ? ' It is in the nest.' : ''), h('p', {}, 'That is enough for one day. The next one is below when you want it.')),
    h('p.where', {}, h('span.dot', { style: `background:${TONES[s.limb][0]}` }), s.n, h('span.count', {}, countLine(n))),
    marksRow(s.id),
    h('h1.task', {}, st.q), h('p.how', {}, st.h),
    n >= 5 && end && h('p.end', {}, h('b', {}, 'At twig ten: '), end),
    (n === 3 || n === 7) && plan?.why && h('p.end', {}, h('b', {}, 'You picked this because: '), plan.why),
    plan?.when && n < 3 && h('p.end', {}, h('b', {}, 'Your plan: '), plan.when),
    h('.row', {}, h('button.main.big', { 'data-k': 'start', onclick: () => begin('main', st.m) }, `Start ${st.m} minutes`), h('button.plain.big', { 'data-k': 'did', onclick: () => { after = { kind: 'note', slot: 'main' }; draw(false) } }, 'I did it')),
    fold('short', 'Not feeling it?', () => [
      h('p', {}, 'Do the first five minutes and stop. It counts as a whole twig.'), h('.row', {}, h('button.plain', { onclick: () => begin('main', 5) }, 'Start 5 minutes'), h('button.plain', { onclick: () => changeStep(s, st) }, 'Change this task')),
      !data.ladders[s.id] && !S.steps[s.id] && h('p', {}, 'These are general tasks. ', h('button.link', { onclick: () => makeTasks(s) }, `Get ten made for ${s.n}`)),
      h('p', {}, h('button.link', { onclick: () => notForMe(s) }, 'This one is not for me')),
    ], '.quiet'),
    rootCard(), tinForm())
}
function rootCard() {
  const r = root()
  if (r) {
    const st = R.stepFor(S, r, data)
    return fold('root', h('span.label', {}, h('b', {}, r.n), h('span.sub', {}, `Small and alongside, ${st.m} minutes`)), () => [h('h3', {}, st.q), h('p', {}, st.h), h('.row', {}, h('button.main', { onclick: () => begin('root', st.m) }, `Start ${st.m} minutes`), h('button.plain', { onclick: () => { after = { kind: 'note', slot: 'root' }; draw(false) } }, 'I did it')), h('p', {}, h('button.link', { onclick: () => { R.setAside(S, 'root', r.n, now()); commit() } }, 'Put it in the tin'))], '.box.trunk')
  }
  if (!S.log.length || S.noRoot) return null
  const want = byId.get(STOPS.find(x => x[0] === S.stop)?.[2] || 'finishing-things')
  if (!want || want.id === S.slots.main) return null
  return h('.offer', {}, h('p', {}, h('b', {}, 'Room for one small soft skill. '), `${want.n}, a few minutes at a time, alongside ${main().n.toLowerCase() === main().n ? main().n : 'your main one'}. It lines the nest with moss.`), h('.row', {}, h('button.plain', { onclick: () => { R.carry(S, want.id, 'root'); openKeys.add('root'); commit() } }, `Add ${want.n}`), h('button.link', { onclick: () => go('tree', () => { openKeys.add('limb-trunk') }) }, 'See the others'), h('button.link', { onclick: () => { S.noRoot = true; commit() } }, 'No thanks')))
}
function tinForm() {
  return h('form.tinform', { onsubmit: e => { e.preventDefault(); const f = e.target.elements.what, v = f.value.trim(); if (!v) return f.focus(); const known = search(v).find(s => s.n.toLowerCase() === v.toLowerCase()); drop2tin({ id: known?.id, name: v }); f.value = '' } },
    h('label', { for: 'what' }, 'Seen something shiny?'), h('.row.tight', {}, h('input', { id: 'what', name: 'what', maxlength: 80, autocomplete: 'off', placeholder: 'What is it?', 'data-k': 'what' }), h('button.plain', {}, 'Put it in the tin')))
}
function drop2tin(item) {
  const n = S.box.length; R.tuck(S, item, now())
  if (S.box.length === n) return toast(item.id && item.id === S.slots.main ? 'You are already carrying that one.' : 'That is already in the tin.')
  save(); scene.shiny(); sound('tin'); toast('It is in the tin, for some other time. You can stop holding it.'); draw()
}
async function changeStep(s, st) {
  const a = await ask({ title: 'Change this task', body: [h('label', {}, 'The task', h('input', { name: 'q', value: st.q, maxlength: 110, required: true })), h('label', {}, 'How', h('textarea', { name: 'h', rows: 4, maxlength: 320 }, st.h))], buttons: [['ok', 'Use mine'], ['', 'Cancel']] })
  if (a.value === 'ok' && a.data.q.trim()) { R.editStep(S, s.id, a.data); commit() }
}
async function notForMe(s) {
  const a = await ask({ title: 'Fair enough', body: h('p', {}, `Finding out that ${s.n} is not for you is worth something. The twigs you laid stay in the nest.`), buttons: [['go', 'Put it down'], ['tin', 'Keep it in the tin'], ['', 'Go back', 'link']] })
  if (a.value === 'go') R.leave(S, 'main'); else if (a.value === 'tin') R.setAside(S, 'main', s.n, now()); else return
  after = null; save(); draw(false)
}

// ---- working on it ----
function begin(slot, mins) { R.startFocus(S, slot, mins, now()); after = null; sound('knock'); save(); draw(false) }
function viewFocus() {
  const f = S.focus, s = byId.get(f.id), st = R.stepFor(S, s, data)
  return h('section', {}, h('p.where', {}, h('span.dot', { style: `background:${TONES[s.limb][0]}` }), s.n), h('p.clock', { id: 'clock', role: 'timer' }), h('h1.task', {}, st.q), h('p.how', {}, st.h),
    h('.row', {}, h('button.main.big', { 'data-k': 'finish', onclick: () => { after = { kind: 'note', slot: f.slot }; S.focus = null; save(); draw(false) } }, 'Done'), h('button.plain.big', { onclick: () => { S.focus = null; save(); draw(false) } }, 'Stop for now')), tinForm())
}
let rang = 0
function tick() {
  clearTimeout(timer); const c = $('clock')
  if (!S.focus) { document.title = 'Murai | One skill at a time'; return }
  const left = R.focusLeft(S, now()), m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60, text = `${m}:${String(s).padStart(2, '0')}`
  if (left > 0) { if (c) c.textContent = text; document.title = text + ' | Murai' }
  else { if (c) c.textContent = 'Time. Finish the thought, then press Done.'; c?.classList.add('over'); document.title = 'Time | Murai'; if (rang !== S.focus.start) { rang = S.focus.start; if (now() - S.focus.start - S.focus.mins * 60000 < 90000) { sound('bell'); navigator.vibrate?.(200) } } }
  timer = setTimeout(tick, left > 0 ? 1000 - (now() - S.focus.start) % 1000 + 5 : 5000)
}
function viewNote(slot) {
  const s = byId.get(S.slots[slot]), st = R.stepFor(S, s, data)
  return h('section', {}, h('p.where', {}, h('span.dot', { style: `background:${TONES[s.limb][0]}` }), s.n), h('h1.task', {}, st.p || 'What did you make?'), h('p.how', {}, 'One line is plenty. You can leave it empty.'),
    h('form', { onsubmit: e => { e.preventDefault(); finish(slot, st, e.target.elements.note.value) } }, h('label.sr', { for: 'note' }, st.p), h('input', { id: 'note', name: 'note', maxlength: 400, autocomplete: 'off', 'data-k': 'note' }), h('.row', {}, h('button.main.big', {}, slot === 'main' ? 'Take it to the nest' : 'Add the moss'), h('button.link', { type: 'button', onclick: () => { after = null; draw(false) } }, 'Go back'))))
}
function finish(slot, st, note) {
  const s = byId.get(S.slots[slot]), res = R.finish(S, slot, { q: st.q, note, limb: s.limb, mins: st.m }, now()); if (!res) return
  const n = note.trim()
  if (slot === 'root') { after = null; save(); sound('knock'); toast(res.round ? `Ten times ${s.n}. There is a new egg in the nest.` : 'A bit of moss for the nest.'); return draw(false) }
  R.placeTwig(S, { id: s.id, limb: s.limb, x: Math.sin(hash(s.id) + res.n * 2.3), r: Math.cos(res.n * 1.7) * .5 }); save()
  after = { kind: 'aim', note: n, round: res.round }; draw(false)
  scene.fetchTwig(s.limb, hash(s.id) + S.nest.length - 1); sound('chatter')
}
function landed() { sound('knock'); if (after?.kind !== 'aim') return; const { note, round } = after; after = { kind: 'done', note }; if (round) setTimeout(() => sound('round'), 260); draw(false); panel.focus({ preventScroll: true }) }

function viewRound() {
  const s = main(), made = S.log.filter(l => l.id === s.id && l.slot === 'main').slice(-R.ROUND), fam = near(s)
  return h('section', {}, h('p.where', {}, h('span.dot', { style: `background:${TONES[s.limb][0]}` }), s.n), marksRow(s.id), h('h1', {}, 'Ten twigs. There is an egg in the nest.'),
    h('p.how', {}, data.ladders[s.id] && S.gate.round === 1 ? data.ladders[s.id].end : `That is round ${S.gate.round} of ${s.n}.`),
    fold('made', 'What you made this round', () => h('ol.made', {}, made.map(l => h('li', {}, l.note || l.q)))),
    h('h2', {}, 'What now?'), h('p', {}, 'All three are good.'),
    h('.doors', {},
      h('button.door', { onclick: () => { R.leave(S, 'main'); after = null; save(); draw(false) } }, h('b', {}, 'Rest'), h('span', {}, 'Nothing to carry for a while')),
      h('button.door', { onclick: () => { R.goDeeper(S); after = null; commit() } }, h('b', {}, 'Ten more of this'), h('span', {}, `Go deeper into ${s.n}`)),
      h('button.door', { onclick: () => { R.leave(S, 'main'); after = null; save(); go('tin') } }, h('b', {}, 'Look around'), h('span', {}, 'See what is in the tin'))),
    h('h2', {}, `Growing next to ${s.n}`), h('.list', {}, fam.map(x => skillRow(x, 'near'))), scoutTeaser(s))
}
const near = s => s.limb === 'own' ? [] : [...byId.values()].filter(x => x.limb === s.limb && x.family === s.family && !R.done(S, x.id) && x.id !== s.id).sort((a, b) => b.w - a.w || b.k - a.k).slice(0, 3)
function viewEmpty() { return h('section', {}, h('h1', {}, 'Nothing to carry right now'), h('p.how', {}, 'The nest is safe, and it can wait. When you want one, pick one.'), h('.row', {}, h('button.main.big', { onclick: () => startPick() }, 'Help me pick'), h('button.plain.big', { onclick: () => go('tree') }, 'Look at the tree')), S.box.length > 0 && h('p', {}, h('button.link', { onclick: () => go('tin') }, 'Or see what is in the tin')), tinForm()) }

// ---- picking ----
function viewWelcome() {
  return h('section', {}, h('h1.hero', {}, 'One twig at a time builds a nest.'), h('p.how', {}, `Every leaf on this tree is a skill. There are ${total.toLocaleString('en')}, with room for yours. Pick one, do one small task, and the bird brings a twig. New ideas wait in the tin.`),
    h('.row', {}, h('button.main.big', { 'data-k': 'pick', onclick: () => startPick() }, 'Help me pick one'), h('button.plain.big', { onclick: () => go('tree') }, 'Show me the tree')),
    h('p.small', {}, 'Free. Saved only in this browser.'))
}
function startPick() { stage = { step: 'goal', again: 0 }; tab = 'twig'; draw(false) }
function viewPick() {
  const back = h('button.link', { onclick: () => { stage = stage.step === 'goal' ? null : { ...stage, step: stage.step === 'stop' ? 'goal' : 'stop' }; draw(false) } }, 'Back')
  const choice = (list, set) => h('.doors', {}, list.map(x => h('button.door', { onclick: () => set(x[0]) }, h('b', {}, x[1]))))
  if (stage.step === 'goal') return h('section', {}, h('h1', {}, 'What do you want most right now?'), choice(GOALS, v => { S.goal = v; stage.step = 'stop'; stage.again = 0; save(); draw(false) }), back)
  if (stage.step === 'stop') return h('section', {}, h('h1', {}, 'What usually gets in the way?'), choice(STOPS, v => { S.stop = v; stage.step = 'three'; save(); draw(false) }), back)
  const g = GOALS.find(x => x[0] === S.goal) || GOALS[0], pool = g[2].filter(id => byId.has(id) && !(S.prog[id] >= R.ROUND) && id !== S.slots.main), three = pool.slice(stage.again * 3, stage.again * 3 + 3), more = pool.length > (stage.again + 1) * 3 && stage.again < 2
  if (stage.first !== stage.again) { stage.first = stage.again; three.forEach((id, i) => { openKeys.delete('sk-pick-' + id); if (!i) openKeys.add('sk-pick-' + id) }) }
  return h('section', {}, h('h1', {}, stage.again ? 'Three others' : 'Three worth carrying'), h('p.how', {}, g[3]), h('.list', {}, three.map(id => skillRow(byId.get(id), 'pick'))),
    more ? h('p', {}, h('button.link', { onclick: () => { stage.again++; draw(false) } }, 'Show three others')) : h('p.how', {}, 'That is enough to choose from. Take the one you would still do on a tired evening.'),
    facts(), back)
}
function facts() { return fold('facts', 'What is changing, December 2026', () => [h('ul.facts', {}, data.evidence.general.map(g => h('li', {}, g.say, ' ', link(g.url, g.src)))), h('p.small', {}, 'Found through search on 25 December 2026. Check the source before you quote a number.')], '.quiet') }

async function take(s) {
  if (s.id === S.slots.main) return go('twig')
  const cur = main()
  if (cur && R.midRound(S)) {
    const n = R.inRound(S, cur.id)
    const a = await ask({ title: `You are carrying ${cur.n}`, body: h('p', {}, `${n} ${n === 1 ? 'twig' : 'twigs'} into this round. ${s.n} will still be there at some other time.`), buttons: [['keep', `Keep ${s.n} in the tin`], ['switch', 'Switch anyway']] })
    if (a.value === 'keep') return drop2tin({ id: s.id, name: s.n })
    if (a.value !== 'switch') return
  }
  const p = S.plan[s.id] || {}
  const a = await ask({ title: `Carry ${s.n}`, body: [h('p', {}, 'Two short lines help it stick. Skip them if you like.'), h('label', {}, 'Why this one?', h('input', { name: 'why', maxlength: 140, value: p.why || '', autocomplete: 'off' })), h('label', {}, 'When will you do it?', h('input', { name: 'when', maxlength: 140, value: p.when || '', placeholder: 'When I make coffee, I open my editor', autocomplete: 'off' }))], buttons: [['ok', 'Carry it'], ['', 'Not yet']] })
  if (a.value !== 'ok') return
  if (cur) R.setAside(S, 'main', cur.n, now())
  R.setPlan(S, s.id, a.data); R.carry(S, s.id); stage = null; save(); sound('chatter'); scene.call(); go('twig')
}

// ---- the tree ----
const FILTERS = { work: ['Brings work', s => s.w >= 2], near: ['Close to video and web', s => s.k >= 2], you: ['Hard for AI', s => s.a === 'you'] }
const WORK = ['Little paid work', 'Some paid work', 'Good for paid work', 'Strong for paid work'], NEARBY = ['New ground', 'Some way off', 'Nearby', 'Next door to video and web'], AIS = { you: 'People do this one', both: 'You and AI together', ai: 'AI makes it, you judge it' }
const plainText = t => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
function search(q) {
  const words = plainText(q).split(/\s+/).filter(Boolean); if (!words.length) return []
  const score = s => { const n = plainText(s.n), all = `${n} ${plainText(s.d)} ${plainText(s.family)} ${s.id}`; if (!words.every(w => all.includes(w))) return 0; const f = words.join(' '); return n === f ? 9 : n.startsWith(f) ? 7 : words.every(w => n.includes(w)) ? 5 : 1 }
  return [...byId.values()].map(s => [score(s), s]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || b[1].w - a[1].w).map(x => x[1])
}
function pips(n) { return h('span.pips', { 'aria-hidden': 'true' }, [1, 2, 3].map(i => h('i' + (i <= n ? '.on' : '')))) }
function skillRow(s, where = 'tree') {
  const n = R.done(S, s.id)
  return fold(`sk-${where}-${s.id}`, [h('b', {}, s.n), s.id === S.slots.main ? h('span.tagged', {}, 'carrying') : n >= 10 ? h('span.tagged.egg', {}, 'egg laid') : n ? h('span.tagged', {}, `${n} ${n === 1 ? 'twig' : 'twigs'}`) : S.box.some(b => b.id === s.id) ? h('span.tagged.tin', {}, 'in the tin') : null], () => skillBody(s), '.skill')
}
function skillBody(s) {
  const ev = data.evidence.skills[s.id], st = R.stepFor(S, s, data), lad = data.ladders[s.id], mine = S.steps[s.id]
  return [h('p', {}, s.d), s.limb === 'own' ? s.src && h('p.small', {}, 'From ', link(s.src.url, `Wikipedia: ${s.src.title}`), ', shared under CC BY-SA.') : h('ul.rate', {}, h('li', {}, pips(s.w), WORK[s.w]), h('li', {}, pips(s.k), NEARBY[s.k]), h('li', {}, h('span.pips.ai', { 'aria-hidden': 'true', 'data-a': s.a }), AIS[s.a])),
    ev && h('p.ev', {}, ev.say, ' ', link(ev.url, ev.src)),
    h('p.first', {}, h('b', {}, n0(s) ? 'Next twig: ' : 'First twig: '), st.q, h('span.sub', {}, `${st.m} minutes`)), lad && !mine && h('p.first', {}, h('b', {}, 'After ten: '), lad.end),
    !lad && !mine && h('p', {}, 'It has general tasks for now. ', h('button.link', { onclick: () => makeTasks(s) }, 'Get ten made for it')),
    s.id === S.slots.main ? h('.row', {}, h('button.main', { onclick: () => go('twig') }, 'Go to the next twig')) : h('.row', {}, h('button.main', { 'data-k': 'take-' + s.id, onclick: () => take(s) }, 'Carry this one'), !S.box.some(b => b.id === s.id) && h('button.plain', { onclick: () => drop2tin({ id: s.id, name: s.n }) }, 'Some other time')),
    s.limb === 'trunk' && S.slots.main && ![S.slots.main, S.slots.root].includes(s.id) && h('p', {}, h('button.link', { onclick: () => { const r = root(); if (r) R.setAside(S, 'root', r.n, now()); R.carry(S, s.id, 'root'); openKeys.add('root'); save(); go('twig') } }, 'Or grow it alongside, a few minutes at a time')),
    s.limb === 'own' && h('.row', {}, s.near?.length ? h('span', {}, 'Close by: ', s.near.map((x, i) => [i ? ', ' : '', h('button.link', { onclick: () => sendScout(x) }, x)])) : null, h('button.link', { onclick: async () => { const a = await ask({ title: `Take ${s.n} off the tree?`, body: h('p', {}, 'Twigs you laid for it stay in the nest.'), buttons: [['ok', 'Take it off'], ['', 'Keep it']] }); if (a.value === 'ok') { R.dropOwn(S, s.id); plant(); if (!S.own.length && openLimb === 'own') openLimb = null; commit() } } }, 'Take it off the tree'))]
}
const n0 = s => R.done(S, s.id) > 0
function limbBox(l, big) {
  const f = filter && FILTERS[filter][1], hits = f ? l.skills.filter(f).length : l.skills.length, resting = S.rest.includes(l.id)
  return fold('limb-' + l.id, [h('span.label', {}, h('b', {}, l.name), h('span.sub', {}, l.say)), h('span.num', {}, String(hits))], () => [
    ...l.families.map(fam => { const list = f ? fam.skills.filter(f) : fam.skills; return list.length ? fold(`fam-${l.id}-${fam.name}`, [h('b', {}, fam.name), h('span.num', {}, String(list.length))], () => h('.list', {}, list.map(s => skillRow(byId.get(s.id)))), '.fam') : null }),
    !hits && h('p', {}, 'Nothing here with that light on.'),
    l.id !== 'trunk' && l.id !== 'own' && h('p', {}, h('button.link', { onclick: () => { R.toggleRest(S, l.id); openKeys.delete('limb-' + l.id); openLimb = null; commit(); toast(resting ? `${l.name} is back on the tree.` : `${l.name} is resting at the bottom of the list.`) } }, resting ? 'Wake this limb' : 'I do not need this one for now')),
  ], `.box${big ? '.trunk' : ''}`, open => { for (const k of [...openKeys]) if (open && k.startsWith('limb-') && k !== 'limb-' + l.id) openKeys.delete(k); openLimb = open ? l.id : openLimb === l.id ? null : openLimb; draw(); if (open) reveal('limb-' + l.id) })
}
function reveal(key) { const el = panel.querySelector(`[data-k="${CSS.escape(key)}"]`); if (el) { const y = el.getBoundingClientRect().top - panel.getBoundingClientRect().top; if (y < 0 || y > panel.clientHeight * .35) panel.scrollTo({ top: panel.scrollTop + y - 12, behavior: scene.still.matches ? 'auto' : 'smooth' }) } }
function viewTree() {
  const awake = limbs.filter(l => !S.rest.includes(l.id)), rest = limbs.filter(l => S.rest.includes(l.id)), trunk = limbs[0], close = awake.filter(l => NEAR.includes(l.id) || l.id === 'own'), far = awake.filter(l => l !== trunk && !close.includes(l))
  const found = query.trim() ? search(query) : null
  return h('section', {}, h('h1', {}, 'Every leaf is a skill'), h('p.how', {}, `${total.toLocaleString('en')} of them, and you only need one.`),
    h('.row', {}, h('button.main', { onclick: () => startPick() }, 'Help me pick one')),
    h('.searchbox', {}, icon('search'), h('input', { type: 'search', 'aria-label': 'Search the tree', placeholder: 'Search the tree', value: query, 'data-k': 'search', oninput: e => { query = e.target.value; draw() } })),
    found ? h('div', {}, h('p.small', { role: 'status' }, found.length ? `${found.length} ${found.length === 1 ? 'leaf' : 'leaves'}` : 'Not on the tree yet.'), h('.list', {}, found.slice(0, 24).map(s => skillRow(s, 'find'))), found.length > 24 && h('p.small', {}, 'Showing the closest 24. Add a word to narrow it down.'), (found.length < 4) && scoutBox(query))
      : [h('fieldset.lights', {}, h('legend', {}, 'Light up the leaves that are'), Object.entries(FILTERS).map(([k, [text]]) => h('button', { 'aria-pressed': String(filter === k), 'data-k': 'f-' + k, onclick: () => { filter = filter === k ? null : k; draw() } }, text))),
        limbBox(trunk, true), h('.boxes', {}, close.map(l => limbBox(l))),
        fold('far', [h('b', {}, 'The rest of the tree'), h('span.sub', {}, `${far.length} more limbs, from sound to sport`)], () => h('.boxes', {}, far.map(l => limbBox(l))), '.more'),
        rest.length ? fold('rest', [h('b', {}, 'Resting'), h('span.sub', {}, rest.map(l => l.name).join(', '))], () => h('.boxes', {}, rest.map(l => limbBox(l))), '.more') : null,
        scoutBox(''), facts(), h('p.small', {}, 'The marks for work, distance and AI are our own judgement, made in December 2026. Sources are inside a skill where we found one.')])
}
function showLimb(id) { tab = 'tree'; query = ''; const l = limbs.find(x => x.id === id); if (!l) return; if (id !== 'trunk') openKeys.add(S.rest.includes(id) ? 'rest' : NEAR.includes(id) || id === 'own' ? '' : 'far'); for (const k of [...openKeys]) if (k.startsWith('limb-')) openKeys.delete(k); openKeys.add('limb-' + id); openLimb = id; draw(); reveal('limb-' + id) }
function showLeaf(id) { const s = byId.get(id); if (!s) return; openKeys.add(`fam-${s.limb}-${s.family}`); openKeys.add('sk-tree-' + id); showLimb(s.limb); reveal('sk-tree-' + id) }

// ---- the scout ----
function scoutTeaser(s) { return h('.offer', {}, h('p', {}, h('b', {}, 'Further out? '), 'The scout can look for skills near this one that are not on the tree yet.'), h('.row', {}, h('button.plain', { onclick: () => sendScout(s.n) }, 'Send the scout'))) }
function sendScout(term) { tab = 'tree'; openLimb = null; query = ''; openKeys.add('scout'); for (const k of [...openKeys]) if (k.startsWith('limb-')) openKeys.delete(k); scout = { term }; draw(false); reveal('scout'); runScout(term) }
async function runScout(term) {
  term = term.trim(); if (!term) return
  scout.ctl?.abort(); const ctl = new AbortController(), my = scout = { term, busy: true, ctl }; draw()
  const stop = setTimeout(() => ctl.abort(), 12000)
  try { my.res = await lookUp(term, ctl.signal) } catch { my.fail = true } finally { clearTimeout(stop); my.busy = false }
  if (scout === my) { draw(); if (tab === 'tree') reveal('scout') }
}
function scoutBox(term) {
  if (term && !scout.busy && scout.term !== term && !scout.res) scout.term = term
  return fold(term ? 'scout-find' : 'scout', h('span.label', {}, h('b', {}, 'Send the scout'), h('span.sub', {}, 'For skills that are not on the tree yet')), () => {
    const r = scout.res, t = scout.term, known = r && search(r.found ? r.title : t).find(s => plainText(s.n) === plainText(r.found ? r.title.replace(/\s*\(.*\)/, '') : t))
    return [h('p', {}, 'Name anything you are curious about. The scout looks it up on Wikipedia, grows a leaf for it, and finds what lives next to it. Only the words you type here are sent.'),
      h('form.row.tight', { onsubmit: e => { e.preventDefault(); runScout(e.target.elements.term.value) } }, h('input', { name: 'term', 'aria-label': 'What should the scout look for?', value: term && !r ? term : t || '', maxlength: 80, autocomplete: 'off', placeholder: 'Drone light shows', 'data-k': 'scout-term' }), h('button.main', { disabled: scout.busy }, scout.busy ? 'Looking' : 'Go')),
      h('div', { role: 'status' }, scout.busy && h('p', {}, 'The bird is out looking.'),
        scout.fail && h('p', {}, 'The scout could not get through. You can still grow the leaf and write what it is yourself.'),
        r && !r.found && h('p', {}, `Nothing on Wikipedia under “${t}”. You can still grow the leaf.`),
        r?.found && [h('h3', {}, r.title), h('p', {}, r.what), h('p.small', {}, 'From ', link(r.url, 'Wikipedia'), ', shared under CC BY-SA.')]),
      known && h('p', {}, h('button.link', { onclick: () => showLeaf(known.id) }, `${known.n} is already on the tree`)),
      (r || scout.fail) && !known && h('.row', {}, h('button.main', { onclick: () => grow(r?.found ? { n: r.title.replace(/\s*\(.*\)/, ''), d: r.what, src: { title: r.title, url: r.url }, near: r.near } : { n: t }) }, 'Grow this leaf')),
      r?.near?.length ? [h('h3', {}, 'What lives next to it'), h('.chips', {}, r.near.map(x => h('button', { onclick: () => sendScout(x) }, x)))] : null]
  }, '.box.scout')
}
async function grow(o) {
  if (!o.d) { const a = await ask({ title: `Grow ${o.n}`, body: h('label', {}, 'What is it, in one line?', h('input', { name: 'd', maxlength: 200, autocomplete: 'off' })), buttons: [['ok', 'Grow it'], ['', 'Cancel']] }); if (a.value !== 'ok') return; o.d = a.data.d }
  const id = R.addOwn(S, o); if (!id) return toast('The tree has no room for more leaves of your own.')
  scout = { term: '' }; query = ''; openKeys.delete('scout'); plant(); save(); sound('knock'); showLeaf(id); toast(`${o.n} is on the tree.`)
}
async function makeTasks(s) {
  const can = ai === 'available' || ai === 'downloadable' || ai === 'downloading', text = promptFor(s.n, s.d), said = h('p.small', { role: 'status' }), box = h('textarea', { name: 'paste', rows: 5, placeholder: 'Paste the answer here', 'aria-label': 'The answer from your AI' }), ctl = new AbortController()
  const use = steps => { S.steps[s.id] = steps; delete S.edit[s.id]; save(); document.querySelector('dialog[open]')?.close('used'); toast(`Ten tasks for ${s.n}, ready.`); draw() }
  const here = h('button.main', { type: 'button', onclick: async () => {
    here.disabled = true; said.textContent = ai === 'available' ? 'Writing. This can take a minute.' : 'Chrome is fetching its small AI first. That happens once and can take a while.'
    try { const steps = await writeHere(s.n, s.d, { signal: ctl.signal, onLoad: v => { said.textContent = v < 1 ? `Fetching the small AI, ${Math.round(v * 100)}%.` : 'Writing. This can take a minute.' } }); if (steps) return use(steps); said.textContent = 'That did not come out as ten tasks. Try once more, or use the other way.' } catch (e) { if (e.name !== 'AbortError') said.textContent = 'It did not work on this computer. The other way below does.' }
    here.disabled = false } }, 'Write them on this computer')
  await ask({ wide: true, title: `Ten tasks for ${s.n}`, body: [
    can && [h('p', {}, 'This browser has a small AI of its own. It is free, and nothing leaves your computer.'), h('.row', {}, here), h('h3', {}, 'Or use your own AI chat')],
    h('p', {}, '1. Copy the question. 2. Paste it into Claude, ChatGPT or any AI you use. 3. Bring the answer back here.'),
    h('.row', {}, h('button.' + (can ? 'plain' : 'main'), { type: 'button', onclick: async e => { const b = e.currentTarget; b.textContent = await copy(text) ? 'Copied' : 'Could not copy'; setTimeout(() => { b.textContent = 'Copy the question' }, 2500) } }, 'Copy the question')), box,
    h('.row', {}, h('button.plain', { type: 'button', onclick: () => { const steps = readTasks(box.value); if (steps) use(steps); else said.textContent = box.value.trim() ? 'I could not find ten tasks in that. Copy the whole answer, or ask it for exactly ten.' : 'Paste the answer first.' } }, 'Use these tasks')), said,
    h('p.small', {}, 'Read them before you start. An AI can be wrong about safety, tools and prices.')], buttons: [['', 'Close', 'link']] })
  ctl.abort()
}

// ---- the tin ----
const ago = t => { const d = Math.floor((now() - t) / 864e5); return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago` }
function viewTin() {
  const row = (b, i) => { const s = b.id && byId.get(b.id); return fold(`tin-${b.t}-${b.name}`, [h('b', {}, b.name), h('span.sub', {}, `since ${ago(b.t)}`)], () => [s ? skillBody(s) : h('.row', {}, h('button.main', { onclick: () => sendScout(b.name) }, 'Send the scout to find out')), h('p', {}, h('button.link', { onclick: () => { R.letGo(S, i); commit(); toast('Gone. One less thing to hold.') } }, 'I do not want it any more'))], '.skill') }
  return h('section', {}, h('h1', {}, 'The tin'), h('p.how', {}, S.box.length ? 'Shiny things you are keeping for some other time. They have no date, and they do not go bad.' : 'Empty. When a new skill catches your eye, put it here and go back to what you were doing.'),
    tinForm(), S.box.length > 0 && fold('lid', [h('b', {}, 'Lift the lid')], () => h('.list', {}, S.box.map(row)), '.box.tinbox'),
    fold('fact', 'Do magpies really like shiny things?', () => h('p', {}, FACTS.magpie[0], ' ', link(FACTS.magpie[2], FACTS.magpie[1])), '.quiet'))
}

// ---- the nest ----
function viewNest() {
  const groups = new Map(); for (const l of [...S.log].reverse()) { if (!groups.has(l.id)) groups.set(l.id, []); groups.get(l.id).push(l) }
  const list = () => [...groups].map(([id, ls]) => `${byId.get(id)?.n || id}\n${[...ls].reverse().map(l => `- ${l.note || l.q}`).join('\n')}`).join('\n\n')
  return h('section', {}, h('h1', {}, 'What you have made'), h('p.how', {}, S.log.length ? `${S.nest.length} ${S.nest.length === 1 ? 'twig' : 'twigs'} in the nest${S.eggs.length ? `, ${S.eggs.length} ${S.eggs.length === 1 ? 'egg' : 'eggs'}` : ''}. Every line below is something you did.` : 'Nothing yet. The first twig is the easiest one.'),
    [...groups].map(([id, ls]) => fold('made-' + id, [h('span.dot', { style: `background:${TONES[byId.get(id)?.limb || 'own'][0]}` }), h('b', {}, byId.get(id)?.n || 'A skill you took off'), h('span.num', {}, String(ls.length))], () => h('ul.made', {}, ls.map(l => h('li', {}, l.note || l.q, h('span.sub', {}, new Date(l.t).toLocaleDateString('en', { day: 'numeric', month: 'short' }))))), '.fam')),
    S.log.length > 0 && h('.row', {}, h('button.plain', { onclick: async () => toast(await copy(list()) ? 'Copied. Good raw material for a case study.' : 'Could not copy here.') }, 'Copy it all as a list')),
    fold('settings', 'Settings and backup', () => [h('.row', {}, h('button.plain', { 'aria-pressed': String(S.sound), 'data-k': 'sound', onclick: () => { S.sound = !S.sound; commit(); sound('chatter') } }, S.sound ? 'Sound is on' : 'Sound is off'), h('button.plain', { onclick: backup }, 'Save a backup file'), h('button.plain', { onclick: restore }, 'Open a backup')), h('p', {}, h('button.link', { onclick: startOver }, 'Start over'))], '.quiet'),
    fold('notes', 'Notes and sources', () => [FACTS.notes.map(n => h('p', {}, n[0], n[1] ? [' ', link(n[2], n[1])] : '')), h('p', {}, 'Letters: Truculenta by Omnibus-Type and Commissioner by Kostas Bartsokas, both under the SIL Open Font License.')], '.quiet'))
}
function backup() { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), download: 'murai-nest.json' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
function restore() { const f = h('input', { type: 'file', accept: '.json,application/json' }); f.onchange = async () => { const s = R.readSave(await f.files[0]?.text(), now()); if (!s) return toast('That file is not a Murai backup.'); const a = await ask({ title: 'Use this backup?', body: h('p', {}, `It has ${s.nest.length} twigs. It replaces the nest you have here.`), buttons: [['ok', 'Use it'], ['', 'Cancel']] }); if (a.value !== 'ok') return; S = s; plant(); R.prune(S, id => byId.has(id)); commit() }; f.click() }
async function startOver() { const a = await ask({ title: 'Start over?', body: h('p', {}, 'The nest, the tin, your notes and your own leaves will be gone. Save a backup first if you are not sure.'), buttons: [['', 'Keep my nest'], ['yes', 'Start over', 'plain']] }); if (a.value === 'yes') { S = R.fresh(now()); openKeys.clear(); stage = null; after = null; plant(); save(); go('twig') } }

// ---- labels on the picture ----
function labels() {
  tags.replaceChildren(...limbs.map(l => h('button.tag' + (NEAR.includes(l.id) || l.id === 'trunk' ? '.near' : '') + (l.id === 'trunk' ? '.big' : ''), { 'data-limb': l.id, tabindex: -1, 'aria-hidden': 'true', onclick: () => showLimb(l.id) }, l.name)))
}
function placeLabels() { if (tags.hidden) return; for (const el of tags.children) { const [x0, y] = scene.toScreen(...scene.anchor(el.dataset.limb)), half = (el.half ||= el.offsetWidth / 2) + 6, x = Math.max(half, Math.min(scene.size[0] - half, x0)); el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)` } }

// ---- start ----
async function boot() {
  const [skills, ladders, evidence, plain] = await Promise.all(['skills', 'ladders', 'evidence', 'plain'].map(get))
  data = { limbs: skills.limbs, ladders, evidence, plain: plain.plain, deeper: plain.deeper }
  S = load() || R.fresh(now()); plant(); R.prune(S, id => byId.has(id))
  scene = createScene($('view'), {
    onLimb: showLimb, onTin: () => go('tin'), onLanded: landed,
    onLeaf: (id, click, at) => { if (click) return showLeaf(id); const el = $('leafname'); el.hidden = !id; if (id) { el.textContent = byId.get(id)?.n; el.style.transform = `translate(${at[0]}px,${at[1]}px) translate(-50%,-190%)` } },
  })
  scene.onDrop = at => { R.moveTwig(S, at); save(); scene.setState({ nest: S.nest, eggs: S.eggs, moss: S.moss, tin: S.box.length, marks: {}, active: {}, rest: S.rest, lit: null }); syncScene(); scene.release() }
  scene.onFrame = placeLabels
  plant(); draw(false); localAI().then(v => { ai = v })
  try { sessionStorage.removeItem('murai.tries') } catch { /* private window */ }
  $('veil').classList.add('out'); setTimeout(() => $('veil').remove(), 700)
  if (new URLSearchParams(location.search).has('dev')) window.murai = { get S() { return S }, set S(v) { S = v; plant(); commit() }, R, scene, go, draw, byId, showLimb, showLeaf, sendScout, data }
}
addEventListener('visibilitychange', () => { if (!document.hidden && S) tick() })
boot().catch(e => { console.error(e); window.lost() })
