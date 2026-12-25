import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import * as R from '../js/state.js'
import { readTasks, readPays, promptFor, lookUp } from '../js/scout.js'
import { GOALS, STOPS, NEAR, ALIASES, REASONS } from '../js/content.js'
import { LIMBS, placeLeaves } from '../js/layout.js'
import { TONES } from '../js/kit.js'

const T = 1_800_000_000_000, json = f => JSON.parse(readFileSync(new URL('../data/' + f + '.json', import.meta.url), 'utf8'))
const skills = json('skills'), ladders = json('ladders'), plain = json('plain'), evidence = json('evidence')
const all = skills.limbs.flatMap(l => l.families.flatMap(f => f.skills)), ids = new Set(all.map(s => s.id)), data = { ladders, plain: plain.plain, deeper: plain.deeper }
const step = { q: 'Make one', limb: 'video', note: 'a thing' }
const lay = (s, n, slot = 'main') => { let r; for (let i = 0; i < n; i++) r = R.finish(s, slot, step, T + i); return r }

test('ten twigs make a round and an egg, and the player chooses what is next', () => {
  const s = R.fresh(T); R.carry(s, 'motion-graphics')
  assert.equal(lay(s, 9).round, false); assert.equal(R.midRound(s), true)
  assert.equal(lay(s, 1).round, true); assert.equal(s.eggs.length, 1); assert.deepEqual(s.gate, { id: 'motion-graphics', round: 1 })
  assert.equal(R.finish(s, 'main', step, T), null, 'nothing more counts until a door is chosen')
  R.goDeeper(s); lay(s, 10); assert.equal(s.eggs[1].round, 2)
})
test('nothing is ever taken away when a skill is put down', () => {
  for (const put of [s => R.leave(s, 'main'), s => R.setAside(s, 'main', 'Motion graphics', T), s => R.carry(s, 'english')]) {
    const s = R.fresh(T); R.carry(s, 'motion-graphics'); lay(s, 4); R.placeTwig(s, { id: 'motion-graphics', limb: 'video', x: 0, r: 0 }); put(s)
    assert.equal(R.done(s, 'motion-graphics'), 4); assert.equal(s.nest.length, 1); assert.equal(s.log.length, 4)
    R.carry(s, 'motion-graphics'); assert.equal(R.inRound(s, 'motion-graphics'), 4); assert.equal(s.box.length, 0)
  }
})
test('one main skill and one small one, never the same in both hands', () => {
  const s = R.fresh(T); R.carry(s, 'english'); R.carry(s, 'english', 'root'); assert.deepEqual(s.slots, { main: null, root: 'english' })
  R.carry(s, 'english'); assert.deepEqual(s.slots, { main: 'english', root: null })
  R.carry(s, 'discipline', 'root'); lay(s, 1, 'root'); assert.equal(s.moss, 1); assert.equal(s.nest.length, 0)
})
test('the tin keeps one of each and never what is being carried', () => {
  const s = R.fresh(T); R.carry(s, 'english'); R.tuck(s, { id: 'english', name: 'English' }, T); R.tuck(s, { name: '  ' }, T); assert.equal(s.box.length, 0)
  R.tuck(s, { name: 'Drones' }, T); R.tuck(s, { name: 'drones' }, T); assert.equal(s.box.length, 1); R.letGo(s, 0); assert.equal(s.box.length, 0)
})
test('tasks: own words, then the written ladder, then the general list, then the deeper round', () => {
  const s = R.fresh(T), sk = all.find(x => !ladders[x.id] && x.t === 'craft' && !x.safe); R.carry(s, sk.id)
  assert.equal(R.stepFor(s, sk, data).q, plain.plain.craft[0].q)
  const mine = w => Array.from({ length: 10 }, (_, i) => ({ q: w + i, h: '', m: 10, p: '' }))
  R.setSteps(s, sk.id, mine('Mine ')); assert.equal(R.stepFor(s, sk, data).q, 'Mine 0')
  R.editStep(s, sk.id, { q: 'Changed', h: 'so' }); assert.equal(R.stepFor(s, sk, data).q, 'Changed'); lay(s, 1); assert.equal(R.stepFor(s, sk, data).q, 'Mine 1', 'a change lasts for one task')
  lay(s, 9); R.goDeeper(s); assert.equal(R.stepFor(s, sk, data).q, plain.deeper[0].q)
  R.setSteps(s, sk.id, mine('Round two ')); assert.equal(R.stepFor(s, sk, data).q, 'Round two 0', 'tasks made in round two are used in round two')
})
test('every skill gives ten full tasks with no gaps left in the text', () => {
  const s = R.fresh(T)
  for (const sk of all) for (const n of [0, 4, 9, 10, 19]) { s.prog[sk.id] = n; const x = R.stepFor(s, sk, data); assert.ok(x.q && x.h && x.p && x.m >= 2, sk.id); assert.ok(!/[{}]|undefined/.test(x.q + x.h + x.p), sk.id) }
})
test('skills that can hurt somebody only ever get reading, watching and asking', () => {
  const risky = all.filter(x => x.safe); assert.ok(risky.length > 40)
  for (const id of ['injections-blood-draws', 'electrical-wiring', 'cpr-defibrillator', 'freediving']) assert.ok(risky.some(x => x.id === id), id)
  for (const sk of risky) for (const n of [0, 5, 10, 17]) { const s = R.fresh(T); s.prog[sk.id] = n; assert.equal(R.stepFor(s, { ...sk, n: 'X' }, data).q, plain.plain.know[n % 10].q.replaceAll('{skill}', 'X')) }
})
test('a half written note waits for the player', () => {
  const s = R.fresh(T); R.carry(s, 'english'); R.startFocus(s, 'main', 20, T); R.waitForNote(s, 'main', 'half a li'); assert.equal(s.focus, null)
  const back = R.readSave(JSON.stringify(s), T); assert.deepEqual(back.pending, { slot: 'main', text: 'half a li' }); lay(back, 1); assert.equal(back.pending, null)
  R.waitForNote(s, 'main', 'x'); R.leave(s, 'main'); assert.equal(s.pending, null)
})
test('finishing the small skill does not stop the clock of the big one', () => { const s = R.fresh(T); R.carry(s, 'english'); R.carry(s, 'discipline', 'root'); R.startFocus(s, 'main', 20, T); lay(s, 1, 'root'); assert.equal(s.focus.slot, 'main') })
test('time comes from the clock', () => { const s = R.fresh(T); R.carry(s, 'english'); R.startFocus(s, 'main', 20, T); assert.equal(R.focusLeft(s, T + 5 * 60000), 15 * 60000); assert.equal(R.focusLeft(s, T + 9e9), 0) })
test('a save survives the trip, and a broken one does not break the game', () => {
  const s = R.fresh(T); R.carry(s, 'english'); R.setPlan(s, 'english', { why: 'a', when: 'b' }); lay(s, 3); R.placeTwig(s, { id: 'english', limb: 'trunk', x: .2, r: 5 }); R.tuck(s, { name: 'Drones' }, T); R.addOwn(s, { n: 'Kite making', src: { title: 'Kite', url: 'https://en.wikipedia.org/wiki/Kite' } })
  assert.deepEqual(R.readSave(JSON.stringify(s), T), s)
  for (const bad of ['', 'null', '[]', '{}', '{"v":99}', '{"v":1', 7]) assert.equal(R.readSave(bad, T), null)
  const odd = R.readSave({ v: 1, slots: { main: 5 }, prog: { a: -1, b: 'x', c: 2 }, log: [null, { id: 'c', t: 'no' }], nest: [{ id: 'c', x: 99 }], own: [{ id: 'own-x', n: 'X', src: { url: 'javascript:alert(1)' } }], steps: { c: { round: 0, list: [{ q: 'one' }] } }, box: 'no', gate: { id: 'zzz' } }, T)
  assert.deepEqual(odd.prog, { c: 2 }); assert.equal(odd.nest[0].x, 1); assert.equal(odd.own[0].src, null); assert.deepEqual(odd.steps, {}); assert.equal(odd.gate, null)
  R.prune(Object.assign(odd, { slots: { main: 'gone', root: null } }), id => ids.has(id)); assert.equal(odd.slots.main, null)
})
test('the scout reads JSON, JSON inside talk, and numbered lists, and refuses the rest', () => {
  const j = JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ q: 'Do ' + i, h: 'how', m: 15, p: 'what?' })))
  for (const t of [j, 'Sure. Here you go:\n```json\n' + j + '\n```\nGood luck']) assert.equal(readTasks(t).length, 10)
  const list = Array.from({ length: 10 }, (_, i) => `${i + 1}. **Draw a simple box**: use a pencil, 15 min`).join('\n'); assert.deepEqual([readTasks(list)[0].q, readTasks(list)[0].m], ['Draw a simple box', 15])
  const curly = JSON.stringify(Array.from({ length: 10 }, () => ({ q: 'Write \u201chello\u201d on a page', h: 'Then stop [really].', m: 10, p: 'So?' })))
  assert.equal(readTasks(curly)[0].q, 'Write \u201chello\u201d on a page'); assert.equal(readTasks('Your tasks [for a beginner]:\n' + curly + '\nSources: [1]\nWho pays: Small shops, now and then.').length, 10)
  assert.equal(readTasks(Array.from({ length: 10 }, (_, i) => `### ${i + 1}. Do a small thing`).join('\n')).length, 10); assert.equal(readTasks('{"tasks":' + j + '}').length, 10)
  assert.equal(readPays('x\n**Who pays:** Small shops, now and then.'), 'Small shops, now and then.'); assert.match(promptFor('Kites', '', { round: 1, notes: ['a red kite'] }), /red kite/)
  for (const t of ['', 'no', '[1,2,3]', '[{"q":"only one"}]', j.slice(0, 200)]) assert.equal(readTasks(t), null)
})
test('names made only of pictures do not overwrite each other', () => { const s = R.fresh(T); assert.notEqual(R.addOwn(s, { n: '\u{1F40C}' }), R.addOwn(s, { n: '\u{1F41D}' })); assert.equal(s.own.length, 2) })
test('the scout keeps people, places and firms off the tree', async () => {
  const real = globalThis.fetch
  globalThis.fetch = async u => ({ ok: true, json: async () => String(u).includes('morelike') ? { query: { pages: [{ index: 1, title: 'Pyrotechnics', description: 'Science of fire displays' }, { index: 2, title: 'Intel', description: 'American company' }, { index: 3, title: 'Jane Doe', description: 'Dutch artist born 1970' }] } } : { query: { pages: [{ index: 1, title: 'Drone display', description: 'Use of drones', extract: 'A drone display is a show.', fullurl: 'https://en.wikipedia.org/wiki/Drone_display' }] } } })
  try { const r = await lookUp('drone light shows'); assert.equal(r.title, 'Drone display'); assert.deepEqual(r.near, ['Pyrotechnics']) } finally { globalThis.fetch = real }
})
test('the tree data is whole', () => {
  assert.equal(ids.size, all.length, 'every id is used once')
  for (const l of skills.limbs) { assert.ok(l.id === 'trunk' || LIMBS[l.id], l.id); assert.ok(TONES[l.id]); const p = placeLeaves(l.id, l.families.flatMap(f => f.skills)); assert.equal(p.length, l.families.flatMap(f => f.skills).length); assert.ok(p.every(x => Number.isFinite(x.x + x.y))) }
  for (const g of GOALS) for (const id of g[2]) assert.ok(ids.has(id), id); for (const v of Object.values(ALIASES)) for (const id of v.split(' ')) assert.ok(ids.has(id), id); for (const id of Object.keys(REASONS)) assert.ok(ids.has(id), id); for (const s of STOPS) assert.ok(ids.has(s[2]), s[2]); for (const n of NEAR) assert.ok(skills.limbs.some(l => l.id === n))
  for (const id of [...Object.keys(ladders), ...Object.keys(evidence.skills)]) assert.ok(ids.has(id), id)
  for (const [id, l] of Object.entries(ladders)) assert.equal(l.steps.length, 10, id)
  for (const e of [...Object.values(evidence.skills), ...evidence.general]) assert.match(e.url, /^(https:\/\/|$)/)
})
test('house rules for words: no long dashes, no streaks, no health claims', () => {
  const text = ['data/skills.json', 'data/ladders.json', 'data/plain.json', 'data/evidence.json', 'js/main.js', 'js/content.js', 'index.html'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n')
  assert.doesNotMatch(text, /[\u2013\u2014]/); const ours = ['js/main.js', 'js/content.js', 'index.html', 'data/plain.json'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n')
  assert.doesNotMatch(ours, /\b(ADHD|dopamine|syndrome|day streak|rewire)\b/i)
})
test('every file the page asks for exists', () => { const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); for (const [, f] of html.matchAll(/(?:href|src)="([^":]+)"/g)) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f) })
