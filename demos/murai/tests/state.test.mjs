import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import * as R from '../js/state.js'


globalThis.Path2D ??= class {}
const { PLACES } = await import('../js/places.js')
const T = 1_800_000_000_000, read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), goals = JSON.parse(read('data/goals.json')), ids = goals.map(g => g.id)
const walk = (s, n) => { let r; for (let i = 0; i < n; i++) r = R.advance(s, T + i); return r }

test('sixteen steps, a lantern after every four, and then you are there', () => {
  const s = R.start(R.fresh(T), 'director', T); assert.equal(walk(s, 3).stop, 0); assert.equal(walk(s, 1).stop, 1); const r = walk(s, 12)
  assert.deepEqual(r, { n: 16, stop: 4, end: true }); assert.ok(R.arrived(s)); assert.equal(R.advance(s, T), null)
  assert.equal(R.clients(s), 1)
  R.ask(R.again(s, 9), 3, T); assert.equal(R.count(s), 9); assert.equal(s.asked.director, 3); assert.equal(R.clients(s), 1, 'the client you have stays'); walk(s, 7); assert.equal(R.clients(s), 2)
})
test('changing branch keeps the steps of both', () => {
  const s = R.start(R.fresh(T), 'director', T); assert.equal(R.busyWith(s, 'ads'), null); walk(s, 5); assert.equal(R.busyWith(s, 'ads'), 'director'); assert.equal(R.busyWith(s, 'director'), null)
  R.start(s, 'ads', T); walk(s, 2); R.start(s, 'director', T); assert.equal(R.count(s), 5); assert.equal(R.count(s, 'ads'), 2); R.back(s); assert.equal(R.count(s), 4)
})
test('a save survives the trip, and a broken one does not break the page', () => {
  const s = R.start(R.fresh(T), 'web', T); walk(s, 7); assert.deepEqual(R.readSave(JSON.stringify(s), ids, T), s)
  for (const bad of ['', 'null', '[]', '{}', '{"v":1}', '{"v":2']) assert.equal(R.readSave(bad, ids, T), null)
  assert.deepEqual(R.readSave('{"v":2,"goal":"x","done":{"web":99,"ads":"a","__proto__":3},"at":"no"}', ids, T), { ...R.fresh(T), done: { web: 16 } })
})
test('every goal is whole: a picture, a price with a source, three lines of life, four times four steps', () => {
  assert.equal(goals.length, 6)
  for (const g of goals) {
    assert.ok(PLACES[g.id], g.id); assert.match(g.money.url, /^https:\/\//); assert.ok(g.money.src && g.money.price && g.money.per); assert.equal(g.life.length, 3)
    assert.equal(g.stops.length, R.STOPS); for (const p of g.stops) { assert.equal(p.steps.length, R.PER_STOP); assert.ok(p.name && p.won) }
    for (let n = 0; n < R.STEPS; n++) { const x = R.stepOf(g, n); assert.ok(x.q.length <= 52 && x.h.length <= 180 && x.m >= 2 && x.m <= 30, `${g.id} ${n}`); if (x.open) assert.match(x.open[1], /^https:\/\//) }
    assert.ok(g.dream && g.first && g.money.short); assert.match(g.stops[2].steps[g.next - 8].q, /^(Find|Pick)/, g.id + ' next client starts at the finding step'); assert.ok(g.stops[2].steps[3].ask)
  }
})
test('the sum on every leaf is really three thousand', () => { for (const g of goals) { const [, a, b] = g.money.month.match(/^(\d+) .* at \$([\d,]+)$/); assert.equal(a * b.replace(',', ''), 3000, g.id); const [lo, hi] = g.money.price.match(/[\d,]+/g).map(x => +x.replace(',', '')); assert.ok(b.replace(',', '') >= lo && b.replace(',', '') <= hi, g.id) } })
test('offers stay inside the prices that were found', () => { for (const g of goals) for (const p of g.stops) for (const s of p.steps) assert.doesNotMatch(s.copy || '', /guarantee|promise you|best price/i) })
test('house rules for words: no long dashes, no health claims, nothing to type', () => {
  const text = ['data/goals.json', 'js/main.js', 'index.html'].map(read).join('\n'); assert.doesNotMatch(text, /[\u2013\u2014]/); assert.doesNotMatch(text, /\b(ADHD|dopamine|syndrome|streak)\b/i); assert.doesNotMatch(read('js/main.js'), /h\('(input|textarea)/)
})
test('every file the page asks for exists', () => { for (const [, f] of read('index.html').matchAll(/(?:href|src)="([^":]+)"/g)) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f) })
