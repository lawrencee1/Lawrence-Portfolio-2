// Joins the rules, the picture and the screens. The only file that uses storage.
import * as R from './state.js'
import { createScene } from './scene.js'
import { LIMBS } from './layout.js'
import { TONES, hash } from './kit.js'
import { h, icon, ask, toast, copy, SOUND } from './ui.js'
import { lookUp, promptFor, readTasks, readPays, localAI, writeHere } from './scout.js'
import { GOALS, STOPS, FACTS, NEAR, REASONS, ALIASES } from './content.js'

const KEY = 'murai.save.v1', $ = id => document.getElementById(id), now = () => Date.now()
const panel = $('panel'), nav = $('nav'), tags = $('tags')
const get = f => fetch(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(f); return r.json() })
let data, S, scene, byId = new Map(), limbs = [], total = 0
let tab = 'twig', stage = null, openLimb = null, lights = new Set(), query = '', openKeys = new Set(), after = null, timer = 0, scout = { term: '' }, ai = 'unavailable', savedOK = true

// ---- save ----
function load() { try { const raw = localStorage.getItem(KEY); return raw ? R.readSave(raw, now()) : null } catch { return null } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); savedOK = true } catch { if (savedOK) toast('This browser is not letting Murai save. Your nest will be gone when you close the page.'); savedOK = false } }
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { const s = R.readSave(e.newValue, now()); if (!s) return; if (after?.kind === 'aim') { scene.cancel(); after = null } S = R.prune(s, id => byId.has(id) || s.own.some(o => o.id === id)); plant(); draw() } })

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
  return lights.size ? new Set([...byId.values()].filter(isLit).map(s => s.id)) : null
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
  const at = document.activeElement, focusKey = at?.dataset?.k, caret = at?.selectionStart, y = panel.scrollTop, had = panel.contains(at)
  const typed = keep ? [...panel.querySelectorAll('input[data-k], textarea[data-k]')].map(f => [f.dataset.k, f.value]) : []
  nav.replaceChildren(...TABS.map(([id, text, ic]) => h('button', { 'aria-current': tab === id ? 'page' : null, 'data-k': 'tab-' + id, onclick: () => go(id) }, icon(ic), text)))
  panel.replaceChildren({ twig: viewTwig, tree: viewTree, tin: viewTin, nest: viewNest }[tab]())
  panel.dataset.tab = tab
  for (const [k, v] of typed) { const f = v && byKey(k); if (f) f.value = v }
  panel.scrollTop = keep ? y : 0
  const same = focusKey && byKey(focusKey)
  if (same) { same.focus({ preventScroll: true }); if (caret != null && same.setSelectionRange) try { same.setSelectionRange(caret, caret) } catch { /* not a text field */ } } else if (had) toTop()
  syncScene(); tick()
}
const byKey = k => document.querySelector(`[data-k="${CSS.escape(k)}"]`)
/** A new screen: put the reader on its first line, so keys scroll and a screen reader says where we are. */
function toTop() { const el = panel.querySelector('.landed') || panel.querySelector('h1'); if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }) } }
let away = false // whether the phone's Back button has somewhere to go inside the game
function go(id, extra) {
  if (after?.kind === 'aim') { after.next = id; return scene.drop() }
  tab = id; stage = null; after = null; if (id !== 'tree') openLimb = null
  $('toasts').replaceChildren(); extra?.(); draw(false); toTop()
  if (id !== 'twig' && !away) { away = true; history.pushState({ murai: 1 }, '') } else if (id === 'twig' && away) { away = false; history.back() }
}
addEventListener('popstate', () => { if (!S || !away) return; away = false; if (tab !== 'twig') { tab = 'twig'; stage = null; openLimb = null; draw(false); toTop() } })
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

const unsaved = () => !savedOK && h('.warn', {}, h('p', {}, 'This browser is not letting Murai save. The nest will be gone when you close the page.'), h('button.plain', { onclick: backup }, 'Save a backup file'))
function viewTwig() {
  if (after?.kind === 'aim') return h('section', {}, h('h1', {}, 'Where should it go?'), h('p', {}, 'The bird is holding your twig over the nest. Let go when it looks right. Anywhere is right.'), h('button.main.big', { 'data-k': 'drop', onclick: () => scene.drop() }, 'Let go'))
  if (S.focus) return viewFocus()
  if (stage) return viewPick()
  if (S.pending) return viewNote(S.pending.slot)
  if (!main()) return S.log.length || root() ? viewEmpty() : viewWelcome()
  if (S.gate) return viewRound()
  const s = main(), st = R.stepFor(S, s, data), n = st.n, plan = S.plan[s.id], end = R.roundOf(S, s.id) ? null : data.ladders[s.id]?.end
  const kind = R.kindOfSteps(S, s, data)
  return h('section', {}, unsaved(),
    after?.kind === 'done' && h('.landed', {}, h('p', {}, h('b', {}, after.note ? `“${after.note}”` : 'It is in the nest.'), after.note ? ' It is in the nest.' : ''), h('p', {}, 'That is enough for one day. The next one is below when you want it.')),
    h('p.where', {}, h('span.dot', { style: `background:${TONES[s.limb][0]}` }), s.n, h('span.count', {}, countLine(n))),
    marksRow(s.id),
    h('h1.task', {}, st.q), h('p.how', {}, st.h), s.safe && kind === 'plain' && h('p.end', {}, SAFE),
    n >= 5 && end && h('p.end', {}, h('b', {}, 'At twig ten: '), end),
    (n === 3 || n === 7) && plan?.why && h('p.end', {}, h('b', {}, 'You picked this because: '), plan.why),
    plan?.when && n < 3 && h('p.end', {}, h('b', {}, 'Your plan: '), plan.when),
    h('.row', {}, h('button.main.big', { 'data-k': 'start', onclick: () => begin('main', st.m) }, `Start ${st.m} minutes`), h('button.plain.big', { 'data-k': 'did', onclick: () => didIt('main') }, 'I did it')),
    fold('short', 'Not feeling it?', () => [
      h('p', {}, 'Do the first five minutes and stop. It counts as a whole twig.'), h('.row', {}, h('button.plain', { onclick: () => begin('main', 5) }, 'Start 5 minutes'), h('button.plain', { onclick: () => changeStep(s, st) }, 'Change this task')),
      taskLink(s),
      h('p', {}, h('button.link', { onclick: () => notForMe(s) }, 'This one is not for me')),
    ], '.quiet'),
    rootCard(), tinForm())
}
const SAFE = 'Learn the hands-on part from a trained teacher. These tasks stay with reading, watching and asking.'
function taskLink(s) {
  const kind = R.kindOfSteps(S, s, data)
  if (kind === 'written' || s.safe) return null
  return h('p', {}, kind === 'made' ? 'These ten were made for you. ' : 'These are general tasks. ', h('button.link', { onclick: () => makeTasks(s) }, kind === 'made' ? 'Get ten new ones' : `Get ten made for ${s.n}`))
}
function didIt(slot) { R.waitForNote(S, slot); after = null; stage = null; save(); draw(false) }
const small = m => Math.min(10, m)
function rootCard() {
  const r = root()
  if (r) {
    const st = R.stepFor(S, r, data)
    return fold('root', h('span.label', {}, h('b', {}, r.n), h('span.sub', {}, `Small and alongside, ${small(st.m)} minutes`)), () => [h('h3', {}, st.q), h('p', {}, st.h), st.m > 10 && h('p.small', {}, 'The first ten minutes are enough.'), h('.row', {}, h('button.main', { onclick: () => begin('root', small(st.m)) }, `Start ${small(st.m)} minutes`), h('button.plain', { onclick: () => didIt('root') }, 'I did it')), h('p', {}, h('button.link', { onclick: () => { R.setAside(S, 'root', r.n, now()); commit() } }, 'Put it in the tin'))], '.box.trunk')
  }
  if (!S.log.length || S.noRoot || !main() || S.gate) return null
  const want = byId.get(STOPS.find(x => x[0] === S.stop)?.[2] || 'finishing-things')
  if (!want || want.id === S.slots.main) return null
  return h('.offer', {}, h('p', {}, h('b', {}, 'Room for one small soft skill. '), `${want.n}, a few minutes at a time, alongside your main one. It lines the nest with moss.`), h('.row', {}, h('button.plain', { onclick: () => { R.carry(S, want.id, 'root'); openKeys.add('root'); commit() } }, `Add ${want.n}`), h('button.link', { onclick: () => go('tree', () => { openKeys.add('limb-trunk') }) }, 'See the others'), h('button.link', { onclick: () => { S.noRoot = true; commit() } }, 'No thanks')))
}
function tinForm() {
  return h('form.tinform', { onsubmit: e => { e.preventDefault(); const f = e.target.elements.what, v = f.value.trim(); if (!v) return f.focus(); const known = search(v).find(s => s.n.toLowerCase() === v.toLowerCase()); f.value = ''; drop2tin({ id: known?.id, name: v }) } },
    h('label', { for: 'what' }, 'Seen something shiny?'), h('.row.tight', {}, h('input', { id: 'what', name: 'what', maxlength: 80, autocomplete: 'off', placeholder: 'What is it?', 'data-k': 'what' }), h('button.plain', {}, 'Put it in the tin')))
}
function drop2tin(item) {
  const no = R.tinSays(S, item); if (no) return toast({ carried: 'You are already carrying that one.', there: 'That is already in the tin.', full: 'The tin is full. Let something go first.' }[no])
  R.tuck(S, item, now())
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
    h('.row', {}, h('button.main.big', { 'data-k': 'finish', onclick: () => didIt(f.slot) }, 'Done'), h('button.plain.big', { onclick: () => { S.focus = null; save(); draw(false) } }, 'Stop for now')), tinForm())
}
let rang = 0
function tick() {
  clearTimeout(timer); const c = $('clock')
  if (!S.focus) { document.title = 'Murai | One skill at a time'; return }
  const left = R.focusLeft(S, now()), m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60, text = `${m}:${String(s).padStart(2, '0')}`
  if (left > 0) { if (c) c.textContent = text; document.title = text + ' | Murai' }
  else { if (c) c.textContent = 'Time. Finish the thought, then press Done.'; c?.classList.add('over'); document.title = 'Time | Murai'; if (rang !== S.focus.start) { rang = S.focus.start; toast('Time. Finish the thought, then press Done.'); if (now() - S.focus.start - S.focus.mins * 60000 < 90000) { sound('bell'); navigator.vibrate?.(200) } } }
  timer = setTimeout(tick, left > 0 ? 1000 - (now() - S.focus.start) % 1000 + 5 : 5000)
}
function viewNote(slot) {
  const s = byId.get(S.slots[slot]), st = R.stepFor(S, s, data), q = st.p || 'What did you make?'
  return h('section', {}, h('p.where', {}, h('span.dot', { style: `background:${TONES[s.limb][0]}` }), s.n), h('h1.task', {}, q), h('p.how', {}, 'One line is plenty. You can leave it empty.'),
    h('form', { onsubmit: e => { e.preventDefault(); finish(slot, st, e.target.elements.note.value) } }, h('label.sr', { for: 'note' }, q), h('input', { id: 'note', name: 'note', maxlength: 400, autocomplete: 'off', 'data-k': 'note', value: S.pending.text, oninput: e => { S.pending.text = e.target.value; save() } }), h('.row', {}, h('button.main.big', {}, slot === 'main' ? 'Take it to the nest' : 'Add the moss'), h('button.link', { type: 'button', onclick: () => { S.pending = null; save(); draw(false) } }, 'Go back'))))
}
function finish(slot, st, note) {
  const s = byId.get(S.slots[slot]), res = R.finish(S, slot, { q: st.q, note, limb: s.limb, mins: st.m }, now()); if (!res) return
  const n = note.trim()
  if (slot === 'root') { after = null; save(); sound('knock'); toast(res.round ? `Ten times ${s.n}. There is a new egg in the nest.` : 'A bit of moss for the nest.'); return draw(false) }
  R.placeTwig(S, { id: s.id, limb: s.limb, x: Math.sin(hash(s.id) + res.n * 2.3), r: Math.cos(res.n * 1.7) * .5 }); save()
  after = { kind: 'aim', note: n, round: res.round }; draw(false)
  scene.fetchTwig(s.limb, hash(s.id) + S.nest.length - 1); sound('chatter')
}
function landed() { if (after?.kind !== 'aim') return; sound('knock'); const { note, round, next } = after; after = { kind: 'done', note }; if (round) setTimeout(() => sound('round'), 260); if (next && next !== 'twig') return go(next); draw(false); toTop() }

function viewRound() {
  const s = main(), made = S.log.filter(l => l.id === s.id && l.slot === 'main').slice(-R.ROUND), fam = near(s)
  return h('section', {}, h('p.where', {}, h('span.dot', { style: `background:${TONES[s.limb][0]}` }), s.n), marksRow(s.id), h('h1', {}, 'Ten twigs. There is an egg in the nest.'),
    h('p.how', {}, data.ladders[s.id] && S.gate.round === 1 ? data.ladders[s.id].end : `That is round ${S.gate.round} of ${s.n}.`),
    fold('made', 'What you made this round', () => h('ol.made', {}, made.map(l => h('li', {}, l.note || l.q)))),
    h('h2', {}, 'What now?'), h('p', {}, 'All three are good.'),
    h('.doors', {},
      h('button.door', { onclick: () => { R.leave(S, 'main'); after = null; save(); draw(false) } }, h('b', {}, 'Rest'), h('span', {}, 'Nothing to carry for a while')),
      h('button.door', { onclick: () => { R.goDeeper(S); after = null; save(); draw(false) } }, h('b', {}, 'Ten more of this'), h('span', {}, `Go deeper into ${s.n}`)),
      h('button.door', { onclick: () => { R.leave(S, 'main'); save(); go(S.box.length ? 'tin' : 'tree') } }, h('b', {}, 'Look around'), h('span', {}, S.box.length ? 'See what is in the tin' : 'See what else is on the tree'))),
    fam.length > 0 && h('h2', {}, `Growing next to ${s.n}`), h('.list', {}, fam.map(x => skillRow(x, 'near'))), rootCard(), scoutTeaser(s))
}
const near = s => s.limb === 'own' ? [] : [...byId.values()].filter(x => x.limb === s.limb && x.family === s.family && !R.done(S, x.id) && x.id !== s.id).sort((a, b) => b.w - a.w || b.k - a.k).slice(0, 3)
function viewEmpty() { return h('section', {}, unsaved(), h('h1', {}, root() ? 'Nothing big to carry right now' : 'Nothing to carry right now'), h('p.how', {}, 'The nest is safe, and it can wait. When you want one, pick one.'), h('.row', {}, h('button.main.big', { onclick: () => startPick() }, 'Help me pick'), h('button.plain.big', { onclick: () => go('tree') }, 'Look at the tree')), S.box.length > 0 && h('p', {}, h('button.link', { onclick: () => go('tin') }, 'Or see what is in the tin')), rootCard(), tinForm()) }

// ---- picking ----
function viewWelcome() {
  return h('section', {}, h('h1.hero', {}, 'One twig at a time builds a nest.'), h('p.how', {}, `Every leaf on this tree is a skill. There are ${total.toLocaleString('en')}, with room for yours. Pick one, do one small task, and the bird brings a twig. New ideas wait in the tin.`),
    h('.row', {}, h('button.main.big', { 'data-k': 'pick', onclick: () => startPick() }, 'Help me pick one'), h('button.plain.big', { onclick: () => go('tree') }, 'Show me the tree')),
    h('p.small', {}, 'Free. Saved only in this browser.'))
}
function startPick() { go('twig', () => { stage = { step: 'goal', again: 0 } }) }
function viewPick() {
  const back = h('button.link', { onclick: () => { stage = stage.step === 'goal' ? null : { ...stage, step: stage.step === 'stop' ? 'goal' : 'stop' }; draw(false) } }, 'Back')
  const choice = (list, set) => h('.doors', {}, list.map(x => h('button.door', { onclick: () => set(x[0]) }, h('b', {}, x[1]))))
  if (stage.step === 'goal') return h('section', {}, h('h1', {}, 'What do you want most right now?'), choice(GOALS, v => { S.goal = v; stage.step = 'stop'; stage.again = 0; save(); draw(false) }), back)
  if (stage.step === 'stop') return h('section', {}, h('h1', {}, 'What usually gets in the way?'), choice(STOPS, v => { S.stop = v; stage.step = 'three'; save(); draw(false) }), back)
  const g = GOALS.find(x => x[0] === S.goal) || GOALS[0], pool = g[2].filter(id => byId.has(id) && !(S.prog[id] >= R.ROUND) && id !== S.slots.main && !S.known.includes(id) && !S.box.some(b => b.id === id)), three = pool.slice(stage.again * 3, stage.again * 3 + 3), more = pool.length > (stage.again + 1) * 3 && stage.again < 2
  if (stage.first !== three.join()) { stage.first = three.join(); three.forEach((id, i) => { openKeys.delete('sk-pick-' + id); if (!i) openKeys.add('sk-pick-' + id) }) }
  return h('section', {}, h('h1', {}, stage.again ? 'Three others' : 'Three worth carrying'), h('p.how', {}, g[3]), h('.list', {}, three.map(id => skillRow(byId.get(id), 'pick', REASONS[id]))),
    !three.length && h('p', {}, 'You know all of these. Have a look at the tree, or change your answer.'),
    more ? h('p', {}, h('button.link', { onclick: () => { stage.again++; draw(false) } }, 'Show three others')) : three.length > 0 && h('p.how', {}, 'That is enough to choose from. Take the one you would still do on a tired evening.'),
    facts(), back)
}
function facts() { return fold('facts', 'What is changing, December 2026', () => [h('ul.facts', {}, data.evidence.general.map(g => h('li', {}, g.say, ' ', link(g.url, g.src)))), h('p.small', {}, 'Found through search on 25 December 2026. Check the source before you quote a number.')], '.quiet') }

function alongside(s) { const r = root(); if (r) R.setAside(S, 'root', r.n, now()); R.carry(S, s.id, 'root'); openKeys.add('root'); save(); go('twig') }
async function take(s) {
  if (s.id === S.slots.main) return go('twig')
  const cur = main()
  if (cur && R.midRound(S)) {
    const n = R.inRound(S, cur.id)
    const a = await ask({ title: `You are carrying ${cur.n}`, body: h('p', {}, `${n} ${n === 1 ? 'twig' : 'twigs'} into this round. ${s.n} will still be there at some other time.`), buttons: [['keep', `Keep ${s.n} in the tin`], s.limb === 'trunk' && ['side', 'Grow it alongside', 'plain'], ['switch', 'Switch anyway', 'plain']].filter(Boolean) })
    if (a.value === 'side') return alongside(s)
    if (a.value === 'keep') return drop2tin({ id: s.id, name: s.n })
    if (a.value !== 'switch') return
  }
  const p = S.plan[s.id] || {}
  const a = await ask({ title: `Carry ${s.n}`, body: [h('p', {}, 'Two short lines help it stick. Skip them if you like.'), h('label', {}, 'Why this one?', h('input', { name: 'why', maxlength: 140, value: p.why || '', autocomplete: 'off' })), h('label', {}, 'When will you do it?', h('input', { name: 'when', maxlength: 140, value: p.when || '', placeholder: 'When I make coffee, I open my editor', autocomplete: 'off' }))], buttons: [['ok', 'Carry it'], ['', 'Not yet']] })
  if (a.value !== 'ok') return
  if (cur && S.gate) R.leave(S, 'main'); else if (cur) R.setAside(S, 'main', cur.n, now())
  R.setPlan(S, s.id, a.data); R.carry(S, s.id); stage = null; save(); sound('chatter'); scene.call(); go('twig')
}

// ---- the tree ----
const FILTERS = { work: ['Brings work', s => s.w >= 2], near: ['Close to video and web', s => s.k >= 2], you: ['Done by people', s => s.a === 'you'] }
const isLit = s => s.limb !== 'own' && [...lights].every(k => FILTERS[k][1](s)), best = (a, b) => b.w - a.w || b.k - a.k
const WORK = ['Rarely asked of a video or web freelancer', 'Sometimes asked of a video or web freelancer', 'Good client work in video and web', 'Strong client work in video and web'], HELPS = ['Little to do with paid work', 'Helps a bit with paid work', 'Helps a lot with paid work', 'Brings in paid work'], NEARBY = ['New ground', 'Some way off', 'Nearby', 'Next door to video and web'], AIS = { you: 'People do this one', both: 'You and AI together', ai: 'AI makes it, you judge it' }
// British and American spelling, hyphens and dots should not matter when searching.
const plainText = t => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'\u2019.]/g, '').replace(/-/g, '').replace(/jewellery/g, 'jewelry').replace(/isation/g, 'ization').replace(/is(e|ed|er|ing)\b/g, 'iz$1').replace(/our/g, 'or').replace(/\s+/g, ' ').trim()
const nicknames = Object.entries(ALIASES).map(([k, v]) => [plainText(k), v.split(' ')])
function search(q) {
  const f = plainText(q), words = f.split(' ').filter(Boolean); if (!words.length) return []
  const meant = new Set(nicknames.filter(([k]) => k === f || (f.length > 3 && k.startsWith(f))).flatMap(x => x[1]))
  const score = s => { if (meant.has(s.id)) return 8; const n = plainText(s.n), all = `${n} ${plainText(s.d)} ${plainText(s.family)}`; if (!words.every(w => all.includes(w))) return 0; return n === f ? 9 : n.startsWith(f) ? 7 : words.every(w => n.includes(w)) ? 5 : 1 }
  return [...byId.values()].map(s => [score(s), s]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || b[1].w - a[1].w).map(x => x[1])
}
function pips(n) { return h('span.pips', { 'aria-hidden': 'true' }, [1, 2, 3].map(i => h('i' + (i <= n ? '.on' : '')))) }
function skillRow(s, where = 'tree', reason = '') {
  const n = R.done(S, s.id)
  return fold(`sk-${where}-${s.id}`, [reason ? h('span.label', {}, h('b', {}, s.n), h('span.sub', {}, reason)) : h('b', {}, s.n), lights.size > 0 && where !== 'pick' && s.w != null && pips(s.w), s.id === S.slots.root ? h('span.tagged', {}, 'alongside') : s.id === S.slots.main ? h('span.tagged', {}, 'carrying') : n >= 10 ? h('span.tagged.egg', {}, 'egg laid') : n ? h('span.tagged', {}, `${n} ${n === 1 ? 'twig' : 'twigs'}`) : S.box.some(b => b.id === s.id) ? h('span.tagged.tin', {}, 'in the tin') : null], () => skillBody(s, where), '.skill')
}
function skillBody(s, where) {
  const ev = data.evidence.skills[s.id], st = R.stepFor(S, s, data), written = R.kindOfSteps(S, s, data) === 'written', side = s.limb === 'trunk' && S.slots.main && !S.gate
  const redo = f => () => { f(); save(); draw() }
  return [h('p', {}, s.d),
    s.limb === 'own' ? [s.src && h('p.small', {}, 'From ', link(s.src.url, `Wikipedia: ${s.src.title}`), ', shared under CC BY-SA.'), h('p.ev', {}, s.pays ? ['Your AI on who pays for it: ', s.pays] : 'Nobody has judged the paid work for this one yet.')]
      : [h('ul.rate', {}, h('li', {}, pips(s.w), (['trunk', 'selling'].includes(s.limb) ? HELPS : WORK)[s.w]), h('li', {}, pips(s.k), NEARBY[s.k]), h('li', {}, h('span.pips.ai', { 'aria-hidden': 'true', 'data-a': s.a }), AIS[s.a])), h('p.small', {}, 'Our opinion, December 2026.')],
    ev && h('p.ev', {}, ev.say, ev.url && [' ', link(ev.url, ev.src)]),
    h('p.first', {}, h('b', {}, n0(s) ? 'Next twig: ' : 'First twig: '), st.q, ' ', h('span.sub', {}, `${st.m} minutes`)), written && h('p.first', {}, h('b', {}, 'After ten: '), data.ladders[s.id].end),
    s.safe && h('p', {}, SAFE), taskLink(s),
    s.id === S.slots.main ? h('.row', {}, h('button.main', { onclick: () => go('twig') }, 'Go to the next twig'))
      : s.id === S.slots.root ? h('.row', {}, h('button.main', { onclick: () => { openKeys.add('root'); go('twig') } }, 'Go to its next task'), h('button.plain', { onclick: () => take(s) }, 'Make it the main one'))
      : h('.row', {}, side ? [h('button.main', { onclick: () => alongside(s) }, 'Grow it alongside'), h('button.plain', { onclick: () => take(s) }, 'Make it the main one')] : h('button.main', { 'data-k': 'take-' + s.id, onclick: () => take(s) }, 'Carry this one'), !S.box.some(b => b.id === s.id) && h('button.plain', { onclick: () => drop2tin({ id: s.id, name: s.n }) }, 'Some other time')),
    where === 'pick' && h('p', {}, h('button.link', { onclick: redo(() => R.toggleKnown(S, s.id)) }, 'I already do this, show me another')),
    where !== 'pick' && S.known.includes(s.id) && h('p', {}, 'You said you already do this. ', h('button.link', { onclick: redo(() => R.toggleKnown(S, s.id)) }, 'Suggest it again')),
    s.limb === 'own' && h('.row', {}, s.near?.length ? h('span', {}, 'Close by: ', s.near.map((x, i) => [i ? ', ' : '', h('button.link', { onclick: () => sendScout(x) }, x)])) : null, h('button.link', { onclick: async () => { const a = await ask({ title: `Take ${s.n} off the tree?`, body: h('p', {}, 'Twigs you laid for it stay in the nest.'), buttons: [['ok', 'Take it off'], ['', 'Keep it']] }); if (a.value === 'ok') { R.dropOwn(S, s.id); plant(); if (!S.own.length && openLimb === 'own') openLimb = null; commit() } } }, 'Take it off the tree'))]
}
const n0 = s => R.done(S, s.id) > 0
function limbBox(l, big) {
  const f = lights.size ? isLit : null, hits = f ? l.skills.filter(f).length : l.skills.length, resting = S.rest.includes(l.id)
  return fold('limb-' + l.id, [h('span.label', {}, h('b', {}, l.name), h('span.sub', {}, l.say)), h('span.num', {}, String(hits))], () => [
    ...l.families.map(fam => { const list = f ? fam.skills.map(x => byId.get(x.id)).filter(f).sort(best) : fam.skills; return list.length ? fold(`fam-${l.id}-${fam.name}`, [h('b', {}, fam.name), h('span.num', {}, String(list.length))], () => h('.list', {}, list.map(s => skillRow(byId.get(s.id)))), '.fam') : null }),
    !hits && h('p', {}, 'Nothing here with that light on.'),
    l.id !== 'trunk' && l.id !== 'own' && h('p', {}, h('button.link', { onclick: () => { R.toggleRest(S, l.id); openKeys.delete('limb-' + l.id); openLimb = null; save(); draw(); toast(resting ? `${l.name} is back on the tree.` : `${l.name} is resting at the bottom of the list.`) } }, resting ? 'Wake this limb' : 'I do not need this one for now')),
  ], `.box${big ? '.trunk' : ''}`, open => { for (const k of [...openKeys]) if (open && k.startsWith('limb-') && k !== 'limb-' + l.id) openKeys.delete(k); openLimb = open ? l.id : openLimb === l.id ? null : openLimb; draw(); if (open) reveal('limb-' + l.id) })
}
function reveal(key, focus) { const el = panel.querySelector(`[data-k="${CSS.escape(key)}"]`); if (el) { if (focus) el.focus({ preventScroll: true }); const y = el.getBoundingClientRect().top - panel.getBoundingClientRect().top; if (y < 0 || y > panel.clientHeight * .35) panel.scrollTo({ top: panel.scrollTop + y - 12, behavior: scene.still.matches ? 'auto' : 'smooth' }) } }
function viewTree() {
  const awake = limbs.filter(l => !S.rest.includes(l.id)), rest = limbs.filter(l => S.rest.includes(l.id)), trunk = limbs[0], close = awake.filter(l => NEAR.includes(l.id) || l.id === 'own'), far = awake.filter(l => l !== trunk && !close.includes(l))
  const results = h('div.results'), said = h('p.small', { role: 'status' }), count = l => lights.size ? l.skills.filter(isLit).length : 0
  const show = () => {
    const found = query.trim() ? search(query) : null
    said.textContent = !found ? '' : !found.length ? 'No leaf with that name.' : found.length > 24 ? `${found.length} leaves. Here are the closest 24.` : `${found.length} ${found.length === 1 ? 'leaf' : 'leaves'}`
    results.replaceChildren(...(found ? [h('.list', {}, found.slice(0, 24).map(s => skillRow(s, 'find'))), found.length < 4 && scoutBox(query.trim())] : [
      h('fieldset.lights', {}, h('legend', {}, 'Light up the leaves that are'), Object.entries(FILTERS).map(([k, [text]]) => h('button', { 'aria-pressed': String(lights.has(k)), 'data-k': 'f-' + k, onclick: () => { lights.has(k) ? lights.delete(k) : lights.add(k); draw() } }, text))),
      lights.size > 0 && h('div', {}, h('h2', {}, 'The strongest five'), h('.list', {}, [...byId.values()].filter(isLit).sort(best).slice(0, 5).map(s => skillRow(s, 'best')))),
      limbBox(trunk, true), h('.boxes', {}, close.map(l => limbBox(l))),
      fold('far', [h('b', {}, 'The rest of the tree'), h('span.sub', {}, lights.size ? `${far.reduce((n, l) => n + count(l), 0)} lit leaves on ${far.length} more limbs` : `${far.length} more limbs, from sound to sport`)], () => h('.boxes', {}, far.map(l => limbBox(l))), '.more'),
      rest.length ? fold('rest', [h('b', {}, 'Resting'), h('span.sub', {}, rest.map(l => l.name).join(', '))], () => h('.boxes', {}, rest.map(l => limbBox(l))), '.more') : null,
      scoutBox(''), facts(), h('p.small', {}, 'The marks for work, distance and AI are our own judgement, made in December 2026 for freelance video and web work. Sources are inside a skill where we found one.')]).filter(Boolean))
  }
  show()
  return h('section', {}, h('h1', {}, 'Every leaf is a skill'), h('p.how', {}, `${total.toLocaleString('en')} of them, and you only need one.`),
    main() ? h('.row', {}, h('button.main', { onclick: () => go('twig') }, 'Go to the next twig'), h('button.link', { onclick: () => startPick() }, 'Help me pick another')) : h('.row', {}, h('button.main', { onclick: () => startPick() }, 'Help me pick one')),
    h('.searchbox', {}, icon('search'), h('input', { type: 'search', 'aria-label': 'Search the tree', placeholder: 'Search the tree', value: query, 'data-k': 'search', oninput: e => { query = e.target.value; openLimb = null; show(); syncScene() } })), said, results)
}
function showLimb(id) { tab = 'tree'; query = ''; const l = limbs.find(x => x.id === id); if (!l) return; if (id !== 'trunk') openKeys.add(S.rest.includes(id) ? 'rest' : NEAR.includes(id) || id === 'own' ? '' : 'far'); for (const k of [...openKeys]) if (k.startsWith('limb-')) openKeys.delete(k); openKeys.add('limb-' + id); openLimb = id; stage = null; draw(); reveal('limb-' + id); if (!away) { away = true; history.pushState({ murai: 1 }, '') } }
function showLeaf(id) { const s = byId.get(id); if (!s) return; openKeys.add(`fam-${s.limb}-${s.family}`); openKeys.add('sk-tree-' + id); showLimb(s.limb); reveal('sk-tree-' + id, true) }

// ---- the scout ----
function scoutTeaser(s) { return h('.offer', {}, h('p', {}, h('b', {}, 'Further out? '), 'The scout can look for skills near this one that are not on the tree yet.'), h('.row', {}, h('button.plain', { onclick: () => sendScout(s.n) }, 'Send the scout'))) }
function sendScout(term) { go('tree', () => { openLimb = null; query = ''; openKeys.add('scout'); for (const k of [...openKeys]) if (k.startsWith('limb-')) openKeys.delete(k); scout = { term } }); reveal('scout', true); runScout(term) }
async function runScout(term) {
  term = term.trim(); if (!term) return
  scout.ctl?.abort(); const ctl = new AbortController(), my = scout = { term, asked: scout.asked, busy: true, ctl }; draw()
  const stop = setTimeout(() => ctl.abort(), 12000)
  try { my.res = await lookUp(term, ctl.signal) } catch { my.fail = true } finally { clearTimeout(stop); my.busy = false }
  const box = tab === 'tree' && (byKey('scout-find') || byKey('scout'))
  if (scout === my && box && !document.querySelector('dialog[open]')) { const near = Math.abs(box.getBoundingClientRect().top - panel.getBoundingClientRect().top) < panel.clientHeight; draw(); if (near) reveal(box.dataset.k) }
}
function scoutBox(term) {
  if (term && !scout.busy && scout.asked !== term) scout = { term, asked: term }
  return fold(term ? 'scout-find' : 'scout', h('span.label', {}, h('b', {}, 'Send the scout'), h('span.sub', {}, 'For skills that are not on the tree yet')), () => {
    const r = scout.res, t = scout.term, known = r && search(r.found ? r.title : t).find(s => plainText(s.n) === plainText(r.found ? r.title.replace(/\s*\(.*\)/, '') : t))
    return [h('p', {}, 'Name anything you are curious about. The scout looks it up on Wikipedia, grows a leaf for it, and finds what lives next to it. Only the words you type here are sent.'),
      h('form.row.tight', { onsubmit: e => { e.preventDefault(); runScout(e.target.elements.term.value) } }, h('input', { name: 'term', 'aria-label': 'What should the scout look for?', value: t || '', maxlength: 80, autocomplete: 'off', placeholder: 'Drone light shows', 'data-k': 'scout-term' }), h('button.main', { disabled: scout.busy }, scout.busy ? 'Looking' : 'Go')),
      h('div', { role: 'status' }, scout.busy && h('p', {}, 'The bird is out looking.'),
        scout.fail && h('p', {}, 'The scout could not get through. You can still grow the leaf and write what it is yourself.'),
        r && !r.found && h('p', {}, `Nothing on Wikipedia under “${t}”. You can still grow the leaf.`),
        r?.found && [h('h3', {}, r.title), h('p', {}, r.what), h('p.small', {}, 'From ', link(r.url, 'Wikipedia'), ', shared under CC BY-SA.')]),
      known && h('p', {}, h('button.link', { onclick: () => showLeaf(known.id) }, `${known.n} is already on the tree`)),
      (r || scout.fail) && !known && h('.row', {}, h('button.main', { onclick: () => grow(r?.found ? { n: r.title.replace(/\s*\(.*\)/, ''), d: r.what, src: { title: r.title, url: r.url }, near: r.near } : { n: t }) }, 'Grow this leaf')),
      r?.near?.length ? [h('h3', {}, 'What lives next to it'), h('.chips', {}, r.near.map(x => h('button', { onclick: () => sendScout(x) }, x)))] : null]
  }, '.box.scout')
}
const KINDS = [['tool', 'A program or a tool'], ['craft', 'Something I make or perform'], ['make', 'Something I do with my hands'], ['talk', 'Something I do with people'], ['body', 'Something my body does'], ['language', 'A language'], ['know', 'A subject to understand']]
async function grow(o) {
  const a = await ask({ title: `Grow ${o.n}`, body: [!o.d && h('label', {}, 'What is it, in one line?', h('input', { name: 'd', maxlength: 200, autocomplete: 'off' })), h('fieldset.kinds', {}, h('legend', {}, 'What kind of thing is it? This decides its first tasks.'), KINDS.map(([v, text]) => h('label', {}, h('input', { type: 'radio', name: 't', value: v, checked: v === 'craft' }), text)))], buttons: [['ok', 'Grow it'], ['', 'Cancel']] })
  if (a.value !== 'ok') return
  const id = R.addOwn(S, { ...o, d: o.d || a.data.d, t: a.data.t }); if (!id) return toast('The tree has no room for more leaves of your own.')
  scout = { term: '' }; query = ''; openKeys.delete('scout'); plant(); save(); sound('knock'); showLeaf(id); toast(`${o.n} is on the tree.`)
}
async function makeTasks(s) {
  const can = ai === 'available' || ai === 'downloadable' || ai === 'downloading', round = R.roundOf(S, s.id), text = promptFor(s.n, s.d, { round, notes: S.log.filter(l => l.id === s.id).slice(-R.ROUND).map(l => l.note || l.q) }), said = h('p.small', { role: 'status' }), box = h('textarea', { name: 'paste', rows: 5, placeholder: 'Paste the answer here', 'aria-label': 'The answer from your AI' }), ctl = new AbortController()
  const use = (steps, pays) => { R.setSteps(S, s.id, steps); const mine = S.own.find(o => o.id === s.id); if (mine && pays) { mine.pays = pays; plant() } save(); document.querySelector('dialog[open]')?.close('used'); toast(`Ten tasks for ${s.n}, ready.`); draw() }
  const here = h('button.main', { type: 'button', onclick: async () => {
    here.disabled = true; said.textContent = ai === 'available' ? 'Writing. This can take a minute.' : 'Chrome is fetching its small AI first. That happens once and can take a while.'
    try { const steps = await writeHere(text, { signal: ctl.signal, onLoad: v => { said.textContent = v < 1 ? `Fetching the small AI, ${Math.round(v * 100)}%.` : 'Writing. This can take a minute.' } }); if (steps) return use(steps); said.textContent = 'That did not come out as ten tasks. Try once more, or use the other way.' } catch (e) { if (e.name !== 'AbortError') said.textContent = 'It did not work on this computer. The other way below does.' }
    here.disabled = false } }, 'Write them on this computer')
  await ask({ wide: true, title: `Ten tasks for ${s.n}`, body: [
    can && [h('p', {}, 'This browser has a small AI of its own. It is free, and nothing leaves your computer.'), h('.row', {}, here), h('h3', {}, 'Or use your own AI chat')],
    h('p', {}, '1. Copy the question. 2. Paste it into Claude, ChatGPT or any AI you use. 3. Bring the answer back here.'),
    h('.row', {}, h('button.' + (can ? 'plain' : 'main'), { type: 'button', onclick: async e => { const b = e.currentTarget; b.textContent = await copy(text) ? 'Copied' : 'Could not copy'; setTimeout(() => { b.textContent = 'Copy the question' }, 2500) } }, 'Copy the question')), box,
    h('.row', {}, h('button.plain', { type: 'button', onclick: () => { const steps = readTasks(box.value); if (steps) use(steps, readPays(box.value)); else said.textContent = box.value.trim() ? 'I could not find ten tasks in that. Copy the whole answer, or ask it for exactly ten.' : 'Paste the answer first.' } }, 'Use these tasks')), said,
    h('p.small', {}, 'Read them before you start. An AI can be wrong about safety, tools and prices.')], buttons: [['', 'Close', 'link']] })
  ctl.abort()
}

// ---- the tin ----
const ago = t => { const d = Math.floor((now() - t) / 864e5); return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago` }
function viewTin() {
  const row = (b, i) => { const s = b.id && byId.get(b.id); return fold(`tin-${b.t}-${b.name}`, [h('b', {}, b.name), h('span.sub', {}, `since ${ago(b.t)}`)], () => [s ? skillBody(s) : h('.row', {}, h('button.main', { onclick: () => sendScout(b.name) }, 'Send the scout to find out')), h('p', {}, h('button.link', { onclick: () => { R.letGo(S, i); save(); draw(); toast('Gone. One less thing to hold.') } }, 'I do not want it any more'))], '.skill') }
  return h('section', {}, h('h1', {}, 'The tin'), h('p.how', {}, S.box.length ? 'Shiny things you are keeping for some other time. They have no date, and they do not go bad.' : 'Empty. When a new skill catches your eye, put it here and go back to what you were doing.'),
    tinForm(), S.box.length > 0 && fold('lid', [h('b', {}, 'Lift the lid')], () => h('.list', {}, S.box.map(row)), '.box.tinbox'),
    fold('fact', 'Do magpies really like shiny things?', () => h('p', {}, FACTS.magpie[0], ' ', link(FACTS.magpie[2], FACTS.magpie[1])), '.quiet'))
}

// ---- the nest ----
function viewNest() {
  const groups = new Map(); for (const l of [...S.log].reverse()) { if (!groups.has(l.id)) groups.set(l.id, []); groups.get(l.id).push(l) }
  const list = () => [...groups].map(([id, ls]) => `${byId.get(id)?.n || id}\n${[...ls].reverse().map(l => `- ${l.note || l.q}`).join('\n')}`).join('\n\n')
  return h('section', {}, unsaved(), h('h1', {}, 'What you have made'), h('p.how', {}, S.log.length ? `${S.nest.length} ${S.nest.length === 1 ? 'twig' : 'twigs'} in the nest${S.eggs.length ? `, ${S.eggs.length} ${S.eggs.length === 1 ? 'egg' : 'eggs'}` : ''}. Every line below is something you did.` : 'Nothing yet. The first twig is the easiest one.'),
    [...groups].map(([id, ls]) => fold('made-' + id, [h('span.dot', { style: `background:${TONES[byId.get(id)?.limb || 'own'][0]}` }), h('b', {}, byId.get(id)?.n || 'A skill you took off'), h('span.num', {}, String(ls.length))], () => h('ul.made', {}, ls.map(l => h('li', {}, l.note || l.q, ' ', h('span.sub', {}, new Date(l.t).toLocaleDateString('en', { day: 'numeric', month: 'short' }))))), '.fam')),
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
