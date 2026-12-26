// The picture. Three views: the tree with a life in every leaf, one life up close, and the branch that leads there.
// It is told what is true and never decides anything.
import { C, INK, TAU, clamp, damp, dice, ease, lerp, mix } from './kit.js'
import { drawBird, star } from './bird.js'
import { PLACES } from './places.js'

const LEAF = new Path2D('M-1 0C.1-.62.9-.5 1.15 0C.9.5.1.62-1 0Z')
// A wide leaf, used as a window.
const WINDOW = new Path2D('M-1.08 .5C-1.12-.42-.42-.94 .42-.9C.92-.88 1.06-.72 1.1-.62C1.12 .28 .62 .9-.28 .9C-.72 .9-1 .74-1.08 .5Z')
const still = matchMedia('(prefers-reduced-motion: reduce)')

const TREE = { w: 900, h: 860, fork: [450, 612] }
const SPOTS = [[450, 168, 1], [182, 318, 1], [718, 318, -1], [168, 566, 1], [732, 566, -1], [450, 424, 1]]
const ROAD = [[-30, 560], [84, 536], [214, 520], [330, 486], [392, 424], [350, 366], [250, 346], [150, 318], [92, 262], [124, 206], [214, 182], [300, 176], [372, 150]]
const END = { x: 500, y: 128, s: 122 }, ROADBOX = { x: 304, y: 304, w: 716, h: 616 }

// ---- the branch as one long measured line ----
const line = (() => {
  const P = ROAD, pts = []
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 16; k++) {
    const t = k / 16, [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]
    pts.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)))
  }
  pts.push(P.at(-1)); const len = [0]
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  return { pts, len, total: len.at(-1) }
})()
/** Point and direction at 0..1 along the branch. */
function along(u) {
  const d = clamp(u) * line.total; let i = 1; while (i < line.len.length - 1 && line.len[i] < d) i++
  const [a, b] = [line.pts[i - 1], line.pts[i]], t = (d - line.len[i - 1]) / (line.len[i] - line.len[i - 1] || 1)
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2(b[1] - a[1], b[0] - a[0])]
}
const stepAt = (n, of) => .1 + n / of * .87

export function createScene(canvas, { goals, onGoal, onHover }) {
  const g = canvas.getContext('2d'); let W = 1, H = 1, dpr = 1, t = 3, last = 0, dirty = 3, running = true
  let view = 'tree', goal = null, count = 0, of = 16, hover = null, marks = {}
  let fade = 1, zoomAt = [0, 0], zoomIn = true; const shot = document.createElement('canvas')
  const bird = { u: stepAt(0, 16), from: 0, to: 0, k: 1, puff: 0, joy: 0 }, sparks = [], pictures = new Map()
  const order = goals.map(q => q.id)

  function resize() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); pictures.clear(); dirty = 3
    if (still.matches) frame(performance.now())
  }
  const fit = () => view === 'tree' ? { x: 450, y: 432, z: Math.min(W / (TREE.w - 20), H / (TREE.h + (H > W ? 60 : 10))) } : view === 'road' ? { x: ROADBOX.x, y: ROADBOX.y, z: Math.min(W / ROADBOX.w, H / ROADBOX.h) } : { x: 0, y: 0, z: Math.min(W / 530, H / 470) }
  const place = c => g.setTransform(dpr * c.z, 0, 0, dpr * c.z, dpr * (W / 2 - c.x * c.z), dpr * (H / 2 - c.y * c.z))
  const toScreen = (x, y) => { const c = fit(); return [(x - c.x) * c.z + W / 2, (y - c.y) * c.z + H / 2] }

  /** Changes the view. The old picture grows and fades, so it feels like flying in or stepping back. */
  function show(v, o = {}) {
    const was = view, wasGoal = goal
    if ((v !== was || o.goal !== wasGoal) && !still.matches && W > 1) {
      shot.width = canvas.width; shot.height = canvas.height; shot.getContext('2d').drawImage(canvas, 0, 0); fade = 0; zoomIn = !(v === 'tree')
      const i = order.indexOf(o.goal ?? wasGoal); zoomAt = was === 'tree' && i >= 0 ? toScreen(...SPOTS[i]) : was === 'road' ? toScreen(END.x, END.y) : [W / 2, H / 2]
    }
    view = v; goal = o.goal ?? null; of = o.of || of; marks = o.marks || marks; hover = null
    if (v === 'road') {
      const target = stepAt(o.count, of)
      if (was === 'road' && wasGoal === goal && o.count !== count && !still.matches) { bird.from = bird.u; bird.to = target; bird.k = 0 } else { bird.u = target; bird.k = 1 }
      count = o.count
    }
    dirty = 3
  }

  // ---- shared parts ----
  function sky(warm) {
    const top = warm < .5 ? mix('#a78bb8', '#f0a5a0', warm * 2) : mix('#f0a5a0', '#ffc27d', warm * 2 - 1), low = warm < .5 ? mix('#c9a0b4', '#f7bfa9', warm * 2) : mix('#f7bfa9', '#ffe0a8', warm * 2 - 1)
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = top; g.fillRect(0, 0, W, H); g.fillStyle = low
    g.fillRect(0, H * .55, W, H); return [top, low]
  }
  function cloud(x, y, w) { g.beginPath(); g.roundRect(x, y, w, 15, 8); g.roundRect(x + w * .2, y + 22, w * .52, 9, 5); g.fill() }
  /** The life at the end, seen through a leaf. */
  function leafWindow(id, x, y, s, flip, { glow = 0, live = false, dim = false, done = 0 } = {}) {
    g.save(); g.translate(x, y); g.rotate(-.1 * flip); g.scale(flip, 1)
    if (glow) { g.save(); g.scale(s, s); g.strokeStyle = C.gold; g.lineWidth = .3; g.globalAlpha = .28 * glow; g.stroke(WINDOW); g.globalAlpha = .55 * glow; g.lineWidth = .18; g.stroke(WINDOW); g.restore() }
    g.save(); g.scale(s, s); g.strokeStyle = INK; g.lineWidth = .13; g.lineJoin = 'round'; g.stroke(WINDOW); g.strokeStyle = done ? C.gold : C.green; g.lineWidth = .075; g.stroke(WINDOW); g.restore()
    g.save(); g.scale(s, s); g.clip(WINDOW); g.scale(1 / s, 1 / s); g.scale(flip, 1); g.rotate(.1 * flip)
    if (live) { const k = s / 218; g.scale(k, k); PLACES[id](g, t) } else { const p = picture(id, s); g.drawImage(p, -s * 1.3, -s * 1.15, s * 2.6, s * 2.3) }
    if (dim) { g.fillStyle = 'rgba(244,185,167,.5)'; g.fillRect(-s * 2, -s * 2, s * 4, s * 4) }
    g.restore(); g.restore()
  }
  /** A still of each life, painted once per size. */
  function picture(id, s) {
    if (pictures.has(id)) return pictures.get(id)
    const z = fit().z * dpr * 1.1, c = document.createElement('canvas'); c.width = Math.ceil(s * 2.6 * z); c.height = Math.ceil(s * 2.3 * z)
    const q = c.getContext('2d'); q.translate(c.width / 2, c.height / 2); q.scale(s / 218 * z, s / 218 * z); PLACES[id](q, 2.2); pictures.set(id, c); return c
  }

  // ---- the tree ----
  const leaves = []; { const r = dice(12); for (const [cx, cy, n, rad] of [[180, 236, 30, 17], [330, 96, 30, 17], [570, 92, 30, 17], [722, 232, 30, 17], [92, 440, 22, 16], [812, 436, 22, 16], [300, 300, 22, 16], [602, 300, 22, 16], [450, 60, 20, 15], [118, 640, 16, 15], [790, 640, 16, 15]]) for (let i = 0; i < n; i++) { const a = i * 2.4 + 1, d = rad * Math.sqrt(i + .6); leaves.push({ x: cx + Math.cos(a) * d * 1.2, y: cy + Math.sin(a) * d, r: a + (r() - .5), s: 19 + r() * 7, c: Math.floor(r() * 3), w: r() * 6 }) } }
  const limb = (x0, y0, bx, by, x1, y1, w0, w1) => { const A = [], B = [], n = 14; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u, x = v * v * x0 + 2 * v * u * bx + u * u * x1, y = v * v * y0 + 2 * v * u * by + u * u * y1, dx = 2 * v * (bx - x0) + 2 * u * (x1 - bx), dy = 2 * v * (by - y0) + 2 * u * (y1 - by), m = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, u ** .7) / 2; A.push([x - dy / m * w, y + dx / m * w]); B.push([x + dy / m * w, y - dx / m * w]) } const p = new Path2D(); [...A, ...B.reverse()].forEach(q => p.lineTo(...q)); p.closePath(); return p }
  const limbs = [limb(420, 690, 330, 520, 200, 340, 40, 9), limb(446, 680, 430, 420, 420, 60, 34, 8), limb(480, 690, 570, 520, 700, 340, 40, 9), limb(420, 706, 320, 650, 160, 590, 40, 9), limb(480, 706, 580, 650, 742, 590, 40, 9), limb(458, 680, 520, 420, 566, 110, 26, 7), limb(432, 680, 360, 420, 326, 110, 26, 7)]
  const trunk = new Path2D('M392 690C404 760 392 838 322 906L578 906C508 838 496 760 508 690Z')
  function drawTree() {
    sky(.5); place(fit()); const flat = (c, y, a, f, p) => { g.fillStyle = c; g.beginPath(); g.moveTo(-1400, 1900); for (let x = -1400; x <= 2300; x += 50) g.lineTo(x, y + Math.sin(x * f + p) * a); g.lineTo(2300, 1900); g.fill() }
    g.fillStyle = C.sun; g.beginPath(); g.arc(640, 210, 150, 0, TAU); g.fill(); g.fillStyle = C.cloud; for (const [x, y, w] of [[-120, 170, 170], [800, 90, 200], [-60, 520, 120], [860, 480, 160]]) cloud(x + Math.sin(t * .05 + x) * 14, y, w)
    flat(C.hill, 744, 30, .0052, 1); flat(C.hill2, 806, 20, .007, 3.4)
    g.fillStyle = C.blob; g.globalAlpha = .75; for (const [x, y, r] of [[190, 236, 128], [340, 110, 128], [566, 104, 128], [716, 236, 128], [108, 450, 104], [796, 448, 104], [450, 250, 150], [450, 70, 104], [124, 640, 82], [784, 640, 82]]) { g.beginPath(); g.ellipse(x, y, r * 1.12, r, 0, 0, TAU); g.fill() } g.globalAlpha = 1
    g.fillStyle = C.bark; limbs.forEach(p => g.fill(p)); g.fill(trunk); g.beginPath(); g.ellipse(450, 700, 62, 34, 0, 0, TAU); g.fill(); g.fillRect(322, 900, 256, 900)
    g.strokeStyle = C.bark2; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = 412 + i * 9.6; g.beginPath(); g.moveTo(x, 730 + (i % 3) * 22); g.lineTo(x + (x - 450) * .16, 790 + (i % 4) * 22); g.stroke() }
    for (const l of leaves) { g.save(); g.translate(l.x, l.y); g.rotate(l.r + (still.matches ? 0 : Math.sin(t * .9 + l.w) * .06)); g.scale(l.s, l.s); g.fillStyle = C.sleep[l.c]; g.fill(LEAF); g.strokeStyle = C.sky; g.lineWidth = .08; g.beginPath(); g.moveTo(-.9, 0); g.lineTo(.8, 0); g.stroke(); g.restore() }
    order.forEach((id, i) => { const [x, y, f] = SPOTS[i], on = hover === id; leafWindow(id, x, y + (still.matches ? 0 : Math.sin(t * .8 + i * 1.3) * 3), on ? 109 : 101, f, { glow: on ? 1 : marks[id] ? .5 : 0, done: marks[id] >= of }) })
    const i = order.indexOf(hover), to = i >= 0 ? SPOTS[i] : [450 + Math.sin(t * .4) * 200, 300]
    g.save(); g.translate(440, 672); const f = to[0] < 440 ? -1 : 1; g.scale(.72 * f, .72); drawBird(g, { head: -.32, look: [.5, -.8], tail: Math.sin(t * .6) * .06, lid: (t * .3) % 1 < .03 ? 1 : 0 }); g.restore()
  }

  // ---- the branch to one life ----
  function strokeRoad(u0, u1, w0, w1, color) {
    const n = Math.max(2, Math.round((u1 - u0) * 120)), A = [], B = []
    for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n), [x, y, a] = along(u), w = lerp(w0, w1, u) / 2; A.push([x + Math.sin(a) * w, y - Math.cos(a) * w]); B.push([x - Math.sin(a) * w, y + Math.cos(a) * w]) }
    g.fillStyle = color; g.beginPath(); [...A, ...B.reverse()].forEach(p => g.lineTo(...p)); g.closePath(); g.fill()
  }
  function drawRoad(dt) {
    if (bird.k < 1) { bird.k = Math.min(1, bird.k + dt / 1.15); bird.u = lerp(bird.from, bird.to, ease(bird.k)); if (bird.k === 1) { const [x, y] = along(bird.u); burst(x, y - 8, 14); bird.joy = 1.4 } }
    bird.joy = Math.max(0, bird.joy - dt)
    const warm = clamp((bird.u - .1) / .87); sky(warm); place(fit())
    // the sun comes up as the bird comes closer
    const sy = lerp(520, 150, warm); g.fillStyle = mix('#dcb3bd', '#fff0c4', warm); g.beginPath(); g.arc(430, sy, lerp(74, 128, warm), 0, TAU); g.fill()
    g.fillStyle = 'rgba(255,255,255,.22)'; for (const [x, y, w] of [[-170, 90, 170], [30, 60, 120], [560, 330, 190], [-120, 400, 130], [470, 470, 120]]) cloud(x + (still.matches ? 0 : Math.sin(t * .06 + x) * 14), y, w)
    const hill = (c, y, a, f, p) => { g.fillStyle = c; g.beginPath(); g.moveTo(-1400, 1700); for (let x = -1400; x <= 2000; x += 50) g.lineTo(x, y + Math.sin(x * f + p) * a); g.lineTo(2000, 1700); g.fill() }
    hill(mix('#8d6f9f', '#ef9a6f', warm), 566, 26, .006, 1); hill(mix('#735888', '#d9765f', warm), 612, 18, .008, 3)
    // branch, and the part that is behind you in gold
    g.fillStyle = C.bark; g.save(); g.translate(-30, 560); g.rotate(-.12); g.fillRect(-1400, -21, 1420, 42); g.restore(); strokeRoad(0, 1, 42, 13, C.bark)
    if (bird.u > .1) { strokeRoad(.1, bird.u, 13, 5, C.gold); const [x, y] = along(.1); g.beginPath(); g.arc(x, y, 6.2, 0, TAU); g.fill() }
    const near = view === 'road'
    for (let i = 0; i <= of; i++) {
      const [x, y, a] = along(stepAt(i, of)), on = i <= count - (bird.k < 1 ? 1 : 0) || i === 0, stop = i > 0 && i % 4 === 0
      if (stop) { // a lantern for every stop
        g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 20); g.stroke(); if (on) { g.fillStyle = 'rgba(255,214,110,.4)'; g.beginPath(); g.arc(x, y + 32, 25, 0, TAU); g.fill() }
        g.fillStyle = on ? C.gold : '#6d5a86'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 32, 11, 14, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = INK; g.fillRect(x - 6, y + 15, 12, 5); if (on) { g.fillStyle = C.white; star(g, x, y + 32, 7) }
      } else {
        const side = i % 2 ? -1 : 1; g.save(); g.translate(x, y); g.rotate(a + side * 1.05); const s = on ? 15 : 8.5; g.translate(s + 5, 0); g.scale(s, s); g.fillStyle = on ? (i % 3 ? '#148c6b' : '#0f7c86') : '#6d5a86'; g.strokeStyle = INK; g.lineWidth = 3 / s; g.lineJoin = 'round'; g.stroke(LEAF); g.fill(LEAF); if (on) { g.strokeStyle = 'rgba(255,248,243,.65)'; g.lineWidth = .09; g.beginPath(); g.moveTo(-.8, 0); g.lineTo(.7, 0); g.stroke() } g.restore()
      }
    }
    const [ex, ey] = along(1); g.strokeStyle = C.bark; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(ex, ey); g.lineTo(END.x - 104, END.y + 34); g.stroke()
    leafWindow(goal, END.x, END.y + (still.matches ? 0 : Math.sin(t * .9) * 3), END.s, 1, { glow: .35 + warm * .4 + (still.matches ? 0 : Math.sin(t * 1.6) * .12), live: near, done: count >= of })
    // the magpie, always looking at where it is going
    const [x, y] = along(bird.u), fly = bird.k < 1, hop = fly ? Math.sin(bird.k * Math.PI) * 46 : bird.joy > 0 ? Math.abs(Math.sin(bird.joy * 9)) * 9 : 0, dir = END.x >= x ? 1 : -1
    g.save(); g.translate(x, y - 8 - hop); g.scale(.56 * dir, .56); drawBird(g, { head: -.2 + Math.sin(t * .8) * .05, look: [.7, -.5], tail: Math.sin(t * .6) * .05 + (fly ? .12 : 0), tilt: fly ? -.16 : 0, legs: fly ? 0 : 1, flap: fly ? Math.sin(t * 25) : null, beak: bird.joy > .7 ? .5 + Math.sin(t * 44) * .5 : 0, lid: (t * .29) % 1 < .03 ? 1 : 0 }); g.restore()
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.l -= dt; if (s.l <= 0) { sparks.splice(i, 1); continue } s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt; g.fillStyle = s.c; g.globalAlpha = clamp(s.l * 2); star(g, s.x, s.y, 8); g.globalAlpha = 1 }
  }
  function burst(x, y, n) { if (still.matches) return; for (let i = 0; i < n; i++) sparks.push({ x, y, vx: (Math.random() - .5) * 210, vy: -60 - Math.random() * 150, l: .6 + Math.random() * .5, c: i % 3 ? C.gold : C.white }) }

  // ---- frame ----
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; t += still.matches ? 0 : dt; dirty--
    if (view === 'tree') drawTree(); else if (view === 'road') drawRoad(dt); else { place(fit()); PLACES[goal](g, t) }
    if (fade < 1) { fade = Math.min(1, fade + dt / .55); const k = ease(fade), z = zoomIn ? 1 + k * 1.9 : 1 - k * .3; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1 - k; g.translate(zoomAt[0], zoomAt[1]); g.scale(z, z); g.translate(-zoomAt[0], -zoomAt[1]); g.drawImage(shot, 0, 0, W, H); g.globalAlpha = 1 }
  }
  // Full speed only while something is going on, so a phone can rest.
  function loop(now) { raf = requestAnimationFrame(loop); if (!running) return; const calm = fade >= 1 && bird.k >= 1 && !sparks.length && bird.joy <= 0 && dirty <= 0; if (calm && (still.matches || now - last < 42)) return; frame(now) }
  let raf = 0
  document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now() })

  function hit(e) {
    if (view !== 'tree') return null
    const r = canvas.getBoundingClientRect(), c = fit(), x = (e.clientX - r.left - W / 2) / c.z + c.x, y = (e.clientY - r.top - H / 2) / c.z + c.y
    let best = null, d = 1.15; SPOTS.forEach(([a, b], i) => { const q = Math.hypot((x - a) / 118, (y - b) / 98); if (q < d) { d = q; best = order[i] } }); return best
  }
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const h = hit(e); if (h !== hover) { hover = h; dirty = 3; onHover?.(h) } canvas.style.cursor = h ? 'pointer' : '' })
  canvas.addEventListener('pointerleave', () => { hover = null; dirty = 3; onHover?.(null) })
  canvas.addEventListener('click', e => { const h = hit(e); if (h) onGoal?.(h) })
  new ResizeObserver(resize).observe(canvas); resize(); raf = requestAnimationFrame(loop)
  return { show, resize, toScreen, get still() { return still.matches }, spot: i => [SPOTS[i][0], SPOTS[i][1] + 102], set hover(v) { hover = v; dirty = 3 }, get flying() { return bird.k < 1 }, /** a happy hop on the spot */ cheer() { if (view !== 'road') return; const [x, y] = along(bird.u); burst(x, y - 8, 9); bird.joy = 1.2; dirty = 3 }, draw: () => frame(performance.now()) }
}
