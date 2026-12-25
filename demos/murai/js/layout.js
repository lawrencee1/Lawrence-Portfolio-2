// Where every limb and leaf goes. One leaf is one skill, so this is the whole map.
import { dice, hash, lerp } from './kit.js'

export const WORLD = { w: 1240, h: 1130 }
export const NEST = { x: 620, y: 660 }
export const PERCH = { x: 712, y: 655 }
export const TIN = { x: 476, y: 668 }

/** centre of each limb's leaves, and the point where the limb bends on its way there */
export const LIMBS = {
  video: [372, 512, 520, 610], web: [868, 512, 725, 610], ai: [508, 372, 585, 540], selling: [742, 366, 660, 540],
  design: [262, 392, 420, 520], sound: [352, 250, 480, 440], words: [508, 196, 570, 400], stage: [660, 166, 640, 400],
  making: [826, 236, 740, 430], tech: [962, 418, 820, 530], science: [990, 216, 840, 430],
  care: [152, 520, 330, 600], home: [1092, 522, 910, 610], body: [196, 262, 340, 450],
  public: [1100, 356, 930, 510], travelwork: [152, 660, 330, 690], building: [1090, 668, 910, 696], own: [330, 730, 440, 716],
}
const FROM = { video: [560, 700], web: [680, 700] }

export function limbCurve(id) {
  const [x, y, bx, by] = LIMBS[id], [sx, sy] = FROM[id] || [x < 620 ? 580 : 660, 715]
  return [sx, sy, bx, by, x, y]
}

const leafCache = new Map()
/** Leaves spread like seeds in a sunflower, pushed a little by dice so it looks grown and not printed. */
export function placeLeaves(limb, skills) {
  if (limb === 'trunk') return placeIvy(skills)
  const [cx, cy] = LIMBS[limb]
  const n = skills.length, spread = 11.6 * Math.max(1, Math.sqrt(26 / Math.max(n, 6)))
  return skills.map((s, i) => {
    const key = `${s.id}/${i}/${n}`
    if (leafCache.has(key)) return leafCache.get(key)
    const r = dice(hash(s.id)), a = i * 2.39996 + 1.1, d = spread * Math.sqrt(i + .6)
    const x = cx + Math.cos(a) * d * 1.12 + (r() - .5) * 9, y = cy + Math.sin(a) * d * .92 + (r() - .5) * 9
    const leaf = { id: s.id, limb, x, y, rot: a + (r() - .5) * 1.1, size: 17 + r() * 4.5, tone: Math.floor(r() * 3), sway: r() * 6 }
    leafCache.set(key, leaf); return leaf
  })
}
function trunkHalf(y) { // half the trunk's width at a height
  const t = (y - 720) / 330
  return t < 0 ? 62 : lerp(60, 96, t) + Math.max(0, t - .55) ** 2 * 460
}
function placeIvy(skills) {
  const rows = Math.ceil(Math.sqrt(skills.length * 2.1)), out = []
  let i = 0
  const total = Array.from({ length: rows }, (_, r) => trunkHalf(745 + r / rows * 320)).reduce((a, b) => a + b, 0)
  for (let r = 0; r < rows && i < skills.length; r++) {
    const y = 745 + r / rows * 320, half = trunkHalf(y) - 6
    const n = r === rows - 1 ? skills.length - i : Math.min(skills.length - i, Math.max(3, Math.round(half / total * skills.length)))
    for (let k = 0; k < n; k++, i++) {
      const d = dice(hash(skills[i].id)), u = (k + .5 + (r % 2 ? .22 : -.22)) / n * 2 - 1
      out.push({ id: skills[i].id, limb: 'trunk', x: 620 + u * half + (d() - .5) * 8, y: y + (d() - .5) * 11, rot: Math.PI / 2 + u * .9 + (d() - .5) * .9, size: 14 + d() * 4, tone: Math.floor(d() * 3), sway: d() * 6 })
    }
  }
  return out
}
export { trunkHalf }
