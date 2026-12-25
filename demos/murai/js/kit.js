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

export const INK = '#1a1830'
export const C = {
  sky: '#f4b9a7', sun: '#f9d2c4', cloud: '#f7c8b9', hill: '#e79a8b', hill2: '#d98579', ground: '#30234a',
  bark: '#30234a', cut: '#e79a8b', bark2: '#46345f',
  sleep: ['#cf7d78', '#c7716f', '#d68a82'], blob: '#e2998c', ivy: ['#5b4774', '#664f7e', '#523f6b'],
  gold: '#ffc933', goldDeep: '#c98a00', white: '#fff8f3', berry: '#d5203f',
  teal: '#0f7c86', blue: '#2a47b8', violet: '#5b2f97',
}
/** Awake leaves take the colours in a magpie's wing. Neighbouring limbs differ. */
export const TONES = {
  video: ['#0d6d7a', '#12808c'], web: ['#2a47b8', '#3a5acb'], ai: ['#5b2f97', '#6e3fae'], selling: ['#0b7a5b', '#148c6b'],
  design: ['#3f3aa8', '#5049bd'], sound: ['#0b7a5b', '#148c6b'], words: ['#2a47b8', '#3a5acb'], stage: ['#5b2f97', '#6e3fae'],
  tech: ['#0d6d7a', '#12808c'], science: ['#3f3aa8', '#5049bd'], making: ['#0b7a5b', '#148c6b'], building: ['#2a47b8', '#3a5acb'],
  travelwork: ['#5b2f97', '#6e3fae'], care: ['#3f3aa8', '#5049bd'], home: ['#0b7a5b', '#148c6b'], body: ['#0d6d7a', '#12808c'],
  public: ['#5b2f97', '#6e3fae'], own: ['#0d6d7a', '#12808c'], trunk: ['#2fb39a', '#5cc7b2'],
}
