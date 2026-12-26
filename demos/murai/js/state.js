// The rules. Plain functions on a plain object: no page, no clock, no storage. Covered by tests/state.test.mjs.
export const VERSION = 2
export const STOPS = 4, PER_STOP = 4, STEPS = STOPS * PER_STOP

export const fresh = now => ({ v: VERSION, goal: null, done: {}, won: {}, asked: {}, at: now, sound: true })
export const count = (s, id = s.goal) => s.done[id] || 0
export const arrived = (s, id = s.goal) => count(s, id) >= STEPS
/** Another goal that is on the way right now, if there is one. */
export const busyWith = (s, id) => s.goal && s.goal !== id && count(s) > 0 && !arrived(s) ? s.goal : null

export function start(s, id, now) { s.goal = id; s.at = now; return s }
/** One step done. Says whether that was the last step before a lantern, or the last one of all. */
export function advance(s, now) {
  if (!s.goal || arrived(s)) return null
  const n = s.done[s.goal] = count(s) + 1; s.at = now
  if (n === STEPS) s.won[s.goal] = clients(s) + 1
  return { n, stop: n % PER_STOP === 0 ? n / PER_STOP : 0, end: n === STEPS }
}
export function back(s) { if (s.goal && count(s) > 0 && !arrived(s)) s.done[s.goal]--; return s }
/** How many clients this branch has brought so far. Never taken away. */
export const clients = (s, id = s.goal) => s.won[id] || 0
/** After arriving: the bird goes back to the finding step for the next client. */
export function again(s, from) { if (arrived(s)) { s.done[s.goal] = from; s.asked[s.goal] = 0 } return s }
/** Messages sent today, with no answer yet. */
export function ask(s, n, now) { s.asked[s.goal] = (s.asked[s.goal] || 0) + n; s.at = now; return s }

export function stepOf(goal, n) {
  const i = Math.min(n, STEPS - 1), stop = Math.floor(i / PER_STOP)
  return { ...goal.stops[stop].steps[i % PER_STOP], stop, stopName: goal.stops[stop].name, left: PER_STOP - i % PER_STOP }
}

/** Reads a save that may be old, cut short or edited by hand. Anything odd is left out. */
export function readSave(raw, ids, now) {
  let d; try { d = JSON.parse(raw) } catch { return null }
  if (!d || typeof d !== 'object' || d.v !== VERSION) return null
  const s = fresh(now); for (const id of ids) for (const [k, top] of [['done', STEPS], ['won', 999], ['asked', 9999]]) if (Number.isInteger(d[k]?.[id])) s[k][id] = Math.max(0, Math.min(top, d[k][id]))
  s.goal = ids.includes(d.goal) ? d.goal : null; s.at = Number.isFinite(d.at) ? d.at : now; s.sound = d.sound !== false
  return s
}
