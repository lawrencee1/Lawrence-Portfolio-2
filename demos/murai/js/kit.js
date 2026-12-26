// Small drawing and number helpers shared by the scene files.
export const TAU = Math.PI * 2
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const ease = t => t * t * (3 - 2 * t)
/** Moves a towards b by the same amount per second whatever the frame rate. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt))

export function hash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
/** The same seed always gives the same row of numbers, so the tree never reshuffles itself. */
export function dice(seed) {
  let a = typeof seed === 'string' ? hash(seed) : seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Mixes two #rrggbb colours. */
export function mix(a, b, t) {
  const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), [x, y] = [n(a), n(b)]
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join('')
}

export const INK = '#1a1830'
export const C = {
  sky: '#f4b9a7', sun: '#f9d2c4', cloud: '#f7c8b9', hill: '#e79a8b', hill2: '#d98579', bark: '#30234a', bark2: '#46345f',
  sleep: ['#cf7d78', '#c7716f', '#d68a82'], blob: '#e2998c', gold: '#ffc933', goldDeep: '#c98a00', white: '#fff8f3', berry: '#d5203f',
  teal: '#0f7c86', blue: '#2a47b8', violet: '#5b2f97', green: '#148c6b',
}
