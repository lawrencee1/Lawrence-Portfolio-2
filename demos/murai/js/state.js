// The rules. Plain functions on a plain object: no page, no clock, no storage. Covered by tests/state.test.mjs.
export const VERSION = 1
export const ROUND = 10
const LIMIT = { log: 2000, nest: 400, box: 200, own: 300, text: 240, note: 400 }

export function fresh(now) {
  return {
    v: VERSION, made: now, slots: { main: null, root: null }, prog: {}, log: [], nest: [], eggs: [], box: [], moss: 0, let: 0,
    rest: ['building'], own: [], steps: {}, gate: null, focus: null, plan: {}, edit: {}, goal: null, stop: null, noRoot: false, sound: true,
  }
}

export const done = (s, id) => s.prog[id] || 0
export const inRound = (s, id) => done(s, id) % ROUND
export const roundOf = (s, id) => Math.floor(done(s, id) / ROUND)
/** Leaving a round half way is allowed, but the game asks first. */
export const midRound = s => !!s.slots.main && !s.gate && inRound(s, s.slots.main) > 0

export function carry(s, id, slot = 'main') {
  const other = slot === 'main' ? 'root' : 'main'
  if (s.slots[other] === id) s.slots[other] = null
  s.slots[slot] = id
  s.box = s.box.filter(b => b.id !== id)
  if (slot === 'main') { s.gate = null; s.noRoot = false }
  if (s.focus && s.focus.id !== s.slots.main && s.focus.id !== s.slots.root) s.focus = null
  return s
}
/** Puts what is being carried into the tin. Its twigs are kept. */
export function setAside(s, slot, name, now) {
  const id = s.slots[slot]; if (!id) return s
  s.slots[slot] = null; if (slot === 'main') s.gate = null
  if (s.focus?.id === id) s.focus = null
  return tuck(s, { id, name }, now)
}
/** "This one is not for me." The twigs stay in the nest and nothing goes in the tin. */
export function leave(s, slot) {
  const id = s.slots[slot]; if (!id) return s
  s.slots[slot] = null; if (slot === 'main') s.gate = null
  if (s.focus?.id === id) s.focus = null
  return s
}
export function tuck(s, { id = null, name }, now) {
  name = String(name || '').trim().slice(0, 80); if (!name) return s
  if (id && (id === s.slots.main || id === s.slots.root)) return s
  if (s.box.some(b => (id && b.id === id) || b.name.toLowerCase() === name.toLowerCase())) return s
  s.box.unshift({ id, name, t: now }); s.box.length = Math.min(s.box.length, LIMIT.box)
  return s
}
export function letGo(s, i) { if (s.box[i]) { s.box.splice(i, 1); s.let++ } return s }

/** One task finished. Returns what the picture and the screen should celebrate. */
export function finish(s, slot, { q, note = '', limb, mins = 0 }, now) {
  const id = s.slots[slot]; if (!id || (slot === 'main' && s.gate)) return null
  s.prog[id] = done(s, id) + 1
  s.log.push({ t: now, id, q: String(q).slice(0, LIMIT.text), note: String(note).trim().slice(0, LIMIT.note), slot, m: mins })
  if (s.log.length > LIMIT.log) s.log.shift()
  s.focus = null
  const round = inRound(s, id) === 0
  if (slot === 'root') s.moss++
  if (round) { s.eggs.push({ id, limb, round: roundOf(s, id), t: now }); if (slot === 'main') s.gate = { id, round: roundOf(s, id) } }
  return { id, round, n: s.prog[id] }
}
export function placeTwig(s, { id, limb, x, r }) {
  const n = (v, m) => Math.max(-m, Math.min(m, Number.isFinite(v) ? v : 0))
  s.nest.push({ id, limb, x: n(x, 1), r: n(r, 1) }); if (s.nest.length > LIMIT.nest) s.nest.shift()
  return s
}
/** The player chose where the last twig lands. */
export function moveTwig(s, { x, r }) { const t = s.nest.pop(); return t ? placeTwig(s, { ...t, x, r }) : s }
export function goDeeper(s) { s.gate = null; return s }
export function setPlan(s, id, { why = '', when = '' }) { s.plan[id] = { why: String(why).trim().slice(0, 140), when: String(when).trim().slice(0, 140) }; return s }
export function editStep(s, id, { q, h }) { const c = cleanStep({ q, h, m: 20 }); if (c) s.edit[id] = { at: done(s, id), step: { q: c.q, h: c.h } }; return s }
export function toggleRest(s, limb) { s.rest = s.rest.includes(limb) ? s.rest.filter(x => x !== limb) : [...s.rest, limb]; return s }

export function startFocus(s, slot, mins, now) { const id = s.slots[slot]; if (id) s.focus = { slot, id, start: now, mins }; return s }
export function focusLeft(s, now) { return s.focus ? Math.max(0, s.focus.start + s.focus.mins * 60000 - now) : 0 }

export const slug = n => 'own-' + (String(n).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 48) || 'skill')
export function addOwn(s, { n, d = '', t = 'know', src = null, near = [] }) {
  n = String(n).trim().slice(0, 48); if (!n) return null
  const id = slug(n), old = s.own.find(o => o.id === id)
  const skill = { id, n, d: String(d).trim().slice(0, LIMIT.text), t, src, near: near.slice(0, 6).map(x => String(x).slice(0, 60)) }
  if (old) Object.assign(old, skill); else { if (s.own.length >= LIMIT.own) return null; s.own.push(skill) }
  return id
}
export function dropOwn(s, id) {
  s.own = s.own.filter(o => o.id !== id); s.box = s.box.filter(b => b.id !== id); delete s.steps[id]; delete s.edit[id]; delete s.plan[id]
  for (const k of ['main', 'root']) if (s.slots[k] === id) { s.slots[k] = null; if (k === 'main') s.gate = null }
  if (s.focus?.id === id) s.focus = null
  return s
}
export const cleanStep = x => {
  const str = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''
  const q = str(x?.q, 110), m = Math.round(Number(x?.m))
  return q ? { q, h: str(x?.h, 320), m: m >= 2 && m <= 60 ? m : 20, p: str(x?.p, 80) } : null
}

/** Which task comes next. Order: the player's own words, written ladder, then the general one for this kind of skill. */
export function stepFor(s, skill, data) {
  const n = inRound(s, skill.id), round = roundOf(s, skill.id), own = s.steps[skill.id]
  const base = round > 0 ? data.deeper : own?.length === ROUND ? own : data.ladders[skill.id]?.steps || data.plain[skill.t] || data.plain.know
  const edit = s.edit[skill.id]
  const step = edit && edit.at === done(s, skill.id) ? { ...base[n], ...edit.step } : base[n]
  const fill = v => String(v || '').replaceAll('{skill}', skill.n.replace(/^(?!(?:[A-Z]{2,}|[A-Z][a-z]*[A-Z]))[A-Z]/, c => skill.t === 'language' ? c : c.toLowerCase()))
  const up = v => v && v[0].toUpperCase() + v.slice(1)
  return { q: up(fill(step.q)), h: up(fill(step.h)), m: step.m, p: up(fill(step.p)), n }
}

/** Reads a save that may be old, cut short or edited by hand. Anything odd is left out; the rest survives. */
export function readSave(raw, now) {
  let d; try { d = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { return null }
  if (!d || typeof d !== 'object' || Array.isArray(d) || !(d.v >= 1) || d.v > VERSION) return null
  const s = fresh(now), str = (v, n = 80) => typeof v === 'string' ? v.slice(0, n) : '', num = v => Number.isFinite(v) ? v : 0, arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []
  const id = v => typeof v === 'string' && v && v.length < 80 && !/^(__proto__|constructor|prototype)$/.test(v) ? v : null
  s.made = num(d.made) || now
  s.slots = { main: id(d.slots?.main), root: id(d.slots?.root) }
  for (const [k, v] of Object.entries(d.prog || {})) if (id(k) && Number.isInteger(v) && v > 0) s.prog[k] = v
  s.log = arr(d.log).filter(l => id(l.id) && num(l.t)).map(l => ({ t: l.t, id: l.id, q: str(l.q, LIMIT.text), note: str(l.note, LIMIT.note), slot: l.slot === 'root' ? 'root' : 'main', m: num(l.m) })).slice(-LIMIT.log)
  s.nest = arr(d.nest).filter(n => id(n.id)).map(n => ({ id: n.id, limb: str(n.limb, 20), x: Math.max(-1, Math.min(1, num(n.x))), r: Math.max(-1, Math.min(1, num(n.r))) })).slice(-LIMIT.nest)
  s.eggs = arr(d.eggs).filter(e => id(e.id)).map(e => ({ id: e.id, limb: str(e.limb, 20), round: num(e.round) || 1, t: num(e.t) }))
  s.box = arr(d.box).filter(b => str(b.name).trim()).map(b => ({ id: id(b.id), name: str(b.name), t: num(b.t) || now })).slice(0, LIMIT.box)
  s.moss = Math.max(0, num(d.moss)); s.let = Math.max(0, num(d.let))
  if (Array.isArray(d.rest)) s.rest = d.rest.filter(x => typeof x === 'string').slice(0, 30)
  s.own = arr(d.own).filter(o => id(o.id) && str(o.n)).map(o => ({ id: o.id, n: str(o.n, 48), d: str(o.d, LIMIT.text), t: str(o.t, 12) || 'know', src: o.src && /^https:\/\//.test(o.src.url) ? { title: str(o.src.title, 120), url: str(o.src.url, 400) } : null, near: (Array.isArray(o.near) ? o.near : []).filter(x => typeof x === 'string').slice(0, 6) })).slice(0, LIMIT.own)
  for (const [k, v] of Object.entries(d.steps || {})) if (id(k) && Array.isArray(v)) { const c = v.map(cleanStep).filter(Boolean); if (c.length === ROUND) s.steps[k] = c }
  for (const [k, v] of Object.entries(d.edit || {})) if (id(k) && Number.isInteger(v?.at) && str(v?.step?.q)) s.edit[k] = { at: v.at, step: { q: str(v.step.q, 110), h: str(v.step.h, 320) } }
  for (const [k, v] of Object.entries(d.plan || {})) if (id(k) && v) s.plan[k] = { why: str(v.why, 140), when: str(v.when, 140) }
  if (d.gate && id(d.gate.id) && d.gate.id === s.slots.main) s.gate = { id: d.gate.id, round: num(d.gate.round) || 1 }
  if (d.focus && [s.slots.main, s.slots.root].includes(id(d.focus.id)) && num(d.focus.start) && num(d.focus.mins) > 0) s.focus = { slot: d.focus.slot === 'root' ? 'root' : 'main', id: d.focus.id, start: d.focus.start, mins: d.focus.mins }
  s.goal = str(d.goal, 12) || null; s.stop = str(d.stop, 12) || null; s.sound = d.sound !== false; s.noRoot = !!d.noRoot
  return s
}
/** Forget skills that are no longer in the tree, without losing the diary. */
export function prune(s, has) {
  for (const k of ['main', 'root']) if (s.slots[k] && !has(s.slots[k])) { s.slots[k] = null; if (k === 'main') s.gate = null }
  s.box.forEach(b => { if (b.id && !has(b.id)) b.id = null })
  if (s.focus && !has(s.focus.id)) s.focus = null
  return s
}
