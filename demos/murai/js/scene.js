// The picture: tree, nest, tin and magpie on one canvas. It is told what is true and never decides anything.
import { C, INK, TONES, TAU, clamp, damp, dice, ease, hash, lerp } from './kit.js'
import { WORLD, NEST, PERCH, TIN, LIMBS, limbCurve, placeLeaves, trunkHalf } from './layout.js'
import { drawBird, drawTwig, drawEgg, SHINIES, SHINY_KINDS, star } from './bird.js'

const LEAF = new Path2D('M-1 0C.1-.62.9-.5 1.15 0C.9.5.1.62-1 0Z')
const still = matchMedia('(prefers-reduced-motion: reduce)')

export function createScene(canvas, { onLimb, onLeaf, onTin, onLanded }) {
  const front = canvas.getContext('2d'); let g = front
  let W = 1, H = 1, dpr = 1, leaves = [], clusters = [], byId = new Map(), sprites = new Map()
  let view = 'home', open = null, t = 0, last = 0, running = true, quiet = false, hover = null, dirty = 3
  let twigs = [], eggs = [], moss = 0, tin = 0, marks = {}, lit = null, resting = new Set(), active = {}
  const cam = { x: NEST.x, y: NEST.y - 60, z: 1 }, goal = { ...cam }
  const bird = { x: PERCH.x, y: PERCH.y, face: -1, head: 0, want: 0, tail: 0, lid: 0, beak: 0, tilt: 0, hop: 0, nextLook: 1, nextBlink: 2, nextTail: 1.5, call: 0, puff: 0 }
  let act = null            // the bird's current errand: 'fetch' | 'aim' | 'drop' | 'home' | 'tin'
  const sparks = [], drifters = [], under = document.createElement('canvas'), ug = under.getContext('2d'); let layerAge = 1, layerKey = ''

  // ---- data in ----
  function setTree(limbs) {
    leaves = []; clusters = []; byId.clear()
    for (const { id, skills } of limbs) {
      const L = placeLeaves(id, skills)
      if (id !== 'trunk' && skills.length) clusters.push({ id, x: LIMBS[id][0], y: LIMBS[id][1], r: 26 + 11.6 * Math.sqrt(Math.max(skills.length, 5)) })
      for (const l of L) { leaves.push(l); byId.set(l.id, l) }
    }
    dirty = 3
  }
  function setState(s) {
    twigs = s.nest; eggs = s.eggs; moss = s.moss; tin = s.tin; marks = s.marks; active = s.active; resting = new Set(s.rest); lit = s.lit
    dirty = 3
  }

  // ---- camera ----
  function setView(v, limb = null) { view = v; open = limb; aimCamera(); dirty = 3 }
  function aimCamera(jump) {
    const fit = (w, h) => Math.min(W / w, H / h)
    if (view === 'tree' && open && open !== 'trunk' && LIMBS[open]) { const c = clusters.find(q => q.id === open); Object.assign(goal, { x: LIMBS[open][0], y: LIMBS[open][1], z: fit(330, 270) }); if (c) goal.z = Math.min(goal.z, fit(c.r * 2.5, c.r * 2.3)) }
    else if (view === 'tree' && open === 'trunk') Object.assign(goal, { x: 620, y: 890, z: fit(430, 400) })
    else if (view === 'tree') Object.assign(goal, { x: 620, y: 566, z: fit(WORLD.w - 30, WORLD.h - 40) })
    else if (view === 'aim') Object.assign(goal, { x: NEST.x, y: NEST.y - 90, z: fit(480, 390) })
    else if (view === 'nest') Object.assign(goal, { x: NEST.x + 20, y: NEST.y - 38, z: fit(390, 300) })
    else Object.assign(goal, { x: 646, y: NEST.y - 66, z: fit(524, 400) })
    if (jump || still.matches) Object.assign(cam, goal)
  }
  const toWorld = (px, py) => [(px - W / 2) / cam.z + cam.x, (py - H / 2) / cam.z + cam.y]
  const toScreen = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2]
  function resize() {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2)
    canvas.width = under.width = Math.round(W * dpr); canvas.height = under.height = Math.round(H * dpr)
    aimCamera(true); dirty = 3; if (still.matches) frame(performance.now())
  }

  // ---- parts ----
  function leafSprite(color, cut) {
    const key = color + cut
    if (sprites.has(key)) return sprites.get(key)
    const s = document.createElement('canvas'); s.width = 144; s.height = 84
    const q = s.getContext('2d'); q.translate(68, 42); q.scale(60, 60)
    q.fillStyle = color; q.fill(LEAF); q.strokeStyle = cut; q.lineWidth = .075; q.lineCap = 'round'
    q.beginPath(); q.moveTo(-.95, 0); q.lineTo(.8, 0); q.stroke()
    q.lineWidth = .05; q.beginPath(); for (const x of [-.35, .05, .42]) { q.moveTo(x - .18, 0); q.lineTo(x + .08, -.24); q.moveTo(x - .18, 0); q.lineTo(x + .08, .24) } q.stroke()
    sprites.set(key, s); return s
  }
  function backdrop() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = C.sky; g.fillRect(0, 0, W, H)
    // far things move less than near things
    const par = (k, f) => { g.save(); g.translate(W / 2, H / 2); g.scale(lerp(1, cam.z, k), lerp(1, cam.z, k)); g.translate((620 - cam.x) * k, (600 - cam.y) * k); f(); g.restore() }
    const u = Math.max(W, H)
    par(.18, () => { g.fillStyle = C.sun; g.beginPath(); g.arc(u * .2, -u * .16, u * .19, 0, TAU); g.fill() })
    par(.3, () => {
      g.fillStyle = C.cloud
      for (const [x, y, w] of [[-.42, -.27, .3], [-.3, -.215, .2], [.3, .0, .32], [-.52, .03, .26], [.12, -.36, .22]]) {
        const dx = still.matches ? 0 : Math.sin(t * .03 + x * 9) * 16
        g.beginPath(); g.roundRect(x * u + dx, y * u, w * u, u * .021, u * .012); g.fill(); g.beginPath(); g.roundRect(x * u + dx + w * u * .22, y * u + u * .031, w * u * .5, u * .012, u * .006); g.fill()
      }
    })
  }
  function hills() {
    const hump = (color, y, a, f, p) => { g.fillStyle = color; g.beginPath(); g.moveTo(-900, 1900); for (let x = -900; x <= 2200; x += 40) g.lineTo(x, y + Math.sin(x * f + p) * a + Math.sin(x * f * 2.3 + p) * a * .3); g.lineTo(2200, 1900); g.fill() }
    hump(C.hill, 905, 46, .0042, 1); hump(C.hill2, 985, 34, .0055, 3.6); hump(C.ground, 1066, 14, .006, .4)
    g.strokeStyle = C.hill2; g.lineWidth = 3; g.lineCap = 'round'
  }
  const trunkPath = new Path2D()
  {
    const L = [], R = []
    for (let y = 700; y <= 1090; y += 26) { L.push([620 - trunkHalf(y), y]); R.push([620 + trunkHalf(y), y]) }
    trunkPath.moveTo(...L[0]); L.forEach(p => trunkPath.lineTo(...p)); R.reverse().forEach(p => trunkPath.lineTo(...p)); trunkPath.closePath()
  }
  function branchShape(id, w0, w1) {
    const [sx, sy, bx, by, x, y] = limbCurve(id), n = 16, A = [], B = []
    for (let i = 0; i <= n; i++) {
      const u = i / n, v = 1 - u, px = v * v * sx + 2 * v * u * bx + u * u * x, py = v * v * sy + 2 * v * u * by + u * u * y
      const dx = 2 * v * (bx - sx) + 2 * u * (x - bx), dy = 2 * v * (by - sy) + 2 * u * (y - by), m = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, u ** .7) / 2
      A.push([px - dy / m * w, py + dx / m * w]); B.push([px + dy / m * w, py - dx / m * w])
    }
    const p = new Path2D(); p.moveTo(...A[0]); A.forEach(q => p.lineTo(...q)); B.reverse().forEach(q => p.lineTo(...q)); p.closePath(); return p
  }
  const branches = Object.keys(LIMBS).map(id => ({ id, p: branchShape(id, id === 'video' || id === 'web' ? 46 : 30, 5) }))
  const cuts = []; { const r = dice(7); for (let i = 0; i < 34; i++) { const y = 725 + r() * 300, h = trunkHalf(y), x = 620 + (r() * 2 - 1) * h * .82; cuts.push([x, y, x + (x - 620) * .1, y + 26 + r() * 60, 1.6 + r() * 1.8]) } }
  const stub = new Path2D('M590 742C540 716 510 694 470 690C430 687 408 692 384 682C400 700 420 706 452 712C500 722 540 748 575 780Z')
  const perchLimb = new Path2D('M650 742C690 706 730 674 800 664C826 660 846 662 866 650C852 672 836 676 806 684C752 698 712 736 676 786Z')

  function blob(c) {
    const r = dice(c.id), n = 9; g.beginPath()
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, k = i % n; const d = c.r * (1 + Math.sin(k * 2.4 + c.x) * .09); const x = c.x + Math.cos(a) * d * 1.1, y = c.y + Math.sin(a) * d * .92; i ? g.quadraticCurveTo(c.x + Math.cos(a - TAU / n / 2) * d * 1.26, c.y + Math.sin(a - TAU / n / 2) * d * 1.06, x, y) : g.moveTo(x, y) }
    g.fill(); r()
  }
  function leafLook(l) {
    const m = marks[l.id] || 0, ivy = l.limb === 'trunk'
    if (lit) return lit.has(l.id) ? [C.gold, C.goldDeep, 1.18] : ivy ? [C.ivy[2], C.bark, .9] : [C.blob, C.sky, .9]
    if (m) { const tone = TONES[l.limb][l.tone % 2]; return [tone, ivy ? C.bark : 'rgba(255,248,243,.6)', m > 1 ? 1.45 : 1.28] }
    if (resting.has(l.limb)) return [C.blob, C.sky, .85]
    return ivy ? [C.ivy[l.tone], C.bark, 1] : [C.sleep[l.tone], C.sky, 1]
  }
  /** first the sleeping leaves (top = false), later the ones that mean something */
  function drawLeaves(ivy, top) {
    const [x0, y0] = toWorld(-30, -30), [x1, y1] = toWorld(W + 30, H + 30)
    for (const l of leaves) {
      const special = marks[l.id] || lit?.has(l.id) || active[l.id] || l === hover; if (!!special !== !!top) continue
      if ((l.limb === 'trunk') !== ivy || l.x < x0 || l.x > x1 || l.y < y0 || l.y > y1) continue
      leaf(l)
    }
  }
  function leaf(l) {
    const [color, cut, k] = leafLook(l), on = active[l.id], sw = still.matches || l.limb === 'trunk' || view === 'tree' ? 0 : Math.sin(t * 1.1 + l.sway + l.x * .01) * .09
    const s = l.size * k * (l === hover ? 1.35 : 1) * (on ? 1.2 + Math.sin(t * 2.4) * .06 : 1)
    g.save(); g.translate(l.x + sw * 14, l.y); g.rotate(l.rot + sw)
    if (on || l === hover) { g.strokeStyle = on ? C.gold : INK; g.lineWidth = 5; g.save(); g.scale(s, s); g.lineWidth = 6 / s; g.stroke(LEAF); g.restore() }
    g.drawImage(leafSprite(color, cut), -68 / 60 * s, -42 / 60 * s, 144 / 60 * s, 84 / 60 * s)
    g.restore()
    if ((marks[l.id] || 0) > 1 && !lit) { g.fillStyle = C.berry; g.strokeStyle = INK; g.lineWidth = 1.6; for (const [a, b] of [[-4, 3], [4, 4], [0, -3]]) { g.beginPath(); g.arc(l.x + a, l.y + b + 5, 4.2, 0, TAU); g.fill(); g.stroke() } }
  }

  // ---- nest ----
  const base = []; { const r = dice(21); for (let i = 0; i < 34; i++) base.push({ x: (r() * 2 - 1), r: (r() - .5) * .5, len: 74 + r() * 52, c: ['#7a5a6e', '#8d6a72', '#64496a'][i % 3], s: i, row: i % 5 }) }
  /** where twig number i ends up: the rim gets wider and higher as the nest grows */
  function spot(tw, i) {
    const row = Math.min(9, Math.floor(i / 9)), wide = 56 + row * 5, x = clamp(tw.x, -1, 1)
    return [NEST.x + x * wide, NEST.y + 22 - row * 6 - (i % 9) * 1.1 - x * x * (17 + row * 1.6), x * -.52 + tw.r * .55]
  }
  function rim() { return NEST.y + 14 - Math.min(9, Math.floor(twigs.length / 9)) * 6 }
  function drawNest(front) {
    if (!front) {
      g.fillStyle = INK; g.beginPath(); g.ellipse(NEST.x, rim() + 2, 74 + Math.min(40, twigs.length * .5), 22, 0, 0, TAU); g.fill()
      for (const b of base) if (b.row === 0) twigAt(NEST.x + b.x * 58, rim() - 2 - b.x * b.x * 12, b.x * -.5 + b.r, b.len, b.c, b.s)
      if (moss) { g.fillStyle = TONES.trunk[0]; const r = dice(5); for (let i = 0; i < Math.min(26, moss * 2); i++) { g.globalAlpha = .95; g.beginPath(); g.arc(NEST.x + (r() * 2 - 1) * 58, rim() - 4 - r() * 9, 5 + r() * 5, 0, TAU); g.fill() } g.globalAlpha = 1 }
      const show = eggs.slice(-8), back = show.length > 5 ? 3 : 0
      show.forEach((e, i) => { const row = i < back ? back : show.length - back, k = (i < back ? i : i - back) - (row - 1) / 2; g.save(); g.translate(NEST.x - 8 + k * 25, rim() - (i < back ? 30 : 12) + Math.abs(k) * 2); g.rotate(k * .16); drawEgg(g, e.id + e.round, TONES[e.limb]?.[0] || C.teal, .92); g.restore() })
      return
    }
    for (const b of base) if (b.row) twigAt(NEST.x + b.x * (62 - b.row * 6), NEST.y + 20 + b.row * 6 - b.x * b.x * (20 + b.row * 2), b.x * -.55 + b.r, b.len - b.row * 7, b.c, b.s)
    twigs.forEach((tw, i) => { if (act && act.kind !== 'home' && act.kind !== 'tin' && i === twigs.length - 1) return; const [x, y, r] = spot(tw, i); twigAt(x, y, r, 104, TONES[tw.limb]?.[i % 2] || C.teal, hash(tw.id) + i) })
  }
  function twigAt(x, y, r, len, color, seed) { g.save(); g.translate(x, y); g.rotate(r); drawTwig(g, len, color, seed, 5.5); g.restore() }

  function drawTin() {
    g.save(); g.translate(TIN.x, TIN.y)
    const n = Math.min(4, tin), r = dice(3)
    for (let i = 0; i < n; i++) { g.save(); g.translate(-24 + i * 16, -46 - (i % 2) * 7); g.rotate((r() - .5) * .9); g.scale(.95, .95); SHINIES[SHINY_KINDS[i % 6]](g); g.restore() }
    g.fillStyle = C.berry; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(-38, -40, 76, 56, 6); g.fill(); g.stroke()
    g.fillStyle = C.white; g.beginPath(); g.roundRect(-27, -29, 54, 34, 3); g.fill(); g.stroke()
    g.fillStyle = C.gold; g.lineWidth = 2; star(g, 0, -12, 13); g.stroke()
    const lidY = tin ? -47 - (tin > 2 ? 5 : 0) : -43; g.save(); g.translate(0, lidY); g.rotate(tin ? -.12 - Math.min(tin, 5) * .02 : 0); g.fillStyle = '#ef4a63'; g.lineWidth = 3; g.beginPath(); g.roundRect(-42, -5, 84, 13, 5); g.fill(); g.stroke(); g.restore()
    g.restore()
  }

  // ---- magpie ----
  function perchY() { return PERCH.y - 0 }
  function birdTick(dt) {
    const b = bird
    b.nextLook -= dt; b.nextBlink -= dt; b.nextTail -= dt; b.call = Math.max(0, b.call - dt); b.puff = damp(b.puff, quiet ? 1 : 0, 2, dt)
    if (b.nextLook < 0) { b.want = quiet ? .22 : (Math.random() - .5) * .7; b.nextLook = quiet ? 5 : 1.2 + Math.random() * 3 }
    if (b.nextBlink < 0) { b.lid = 1; b.nextBlink = 2 + Math.random() * 3.4 }
    if (b.nextTail < 0) { b.tail = .34; b.nextTail = 2 + Math.random() * 5 }
    b.head = damp(b.head, b.want, 9, dt); b.tail = damp(b.tail, 0, 4, dt); b.lid = damp(b.lid, quiet ? .62 : 0, 11, dt); b.beak = damp(b.beak, b.call > 0 ? .6 + Math.sin(t * 46) * .4 : 0, 26, dt)
    if (!act) { b.x = damp(b.x, PERCH.x, 6, dt); b.y = damp(b.y, perchY(), 6, dt); b.tilt = damp(b.tilt, 0, 8, dt); return }
    act.t += dt
    if (act.kind === 'fetch') { // off to the right and back with a twig
      const u = clamp(act.t / 1.5), out = u < .45, k = ease(out ? u / .45 : (u - .45) / .55)
      if (out) { b.x = lerp(PERCH.x, PERCH.x + 460, k); b.y = PERCH.y - Math.sin(k * 2) * 170; b.face = 1 }
      else { b.x = lerp(PERCH.x + 460, NEST.x + 90, k); b.y = lerp(PERCH.y - 240, NEST.y - 128, k); b.face = -1; act.carry = true }
      b.tilt = -.2; if (u >= 1) { act.kind = 'aim'; act.t = 0; if (act.early) { act.x = Math.sin(act.seed * 1.9) * .9; act.swing = Math.cos(act.seed * 2.7) * .6; drop() } }
    } else if (act.kind === 'aim' && still.matches) { // no movement wanted: one quiet place per twig
      act.x = Math.sin(act.seed * 1.9) * .9; act.swing = Math.cos(act.seed * 2.7) * .6; b.x = NEST.x + act.x * 92 + 60; b.y = NEST.y - 128; b.face = -1; b.tilt = -.24
    } else if (act.kind === 'aim') { // hovering: the player lets go of the twig
      const x = Math.cos(act.t * 1.7) * 92; b.x = NEST.x + x * 1 + 60; b.y = NEST.y - 128 + Math.sin(act.t * 5) * 5; b.face = -1; b.tilt = -.24
      act.x = clamp((b.x - 60 - NEST.x) / 92, -1, 1); act.swing = Math.sin(act.t * 2.6) * .6
    } else if (act.kind === 'drop') {
      if (!twigs.length) { act = null; onLanded?.(); return }
      const u = clamp(act.t / .42), i = twigs.length - 1, [x, y, r] = spot(twigs[i], i)
      act.px = lerp(act.fx, x, u); act.py = lerp(act.fy, y, u * u); act.pr = lerp(act.fr, r, u)
      b.y = NEST.y - 128 - act.t * 30
      if (u >= 1) { for (let k = 0; k < 9; k++) sparks.push({ x, y, vx: (Math.random() - .5) * 150, vy: -40 - Math.random() * 110, life: .7, c: k % 3 ? act.color : C.gold }); act.kind = 'home'; act.t = 0; act.carry = false; act.hx = b.x; act.hy = b.y; onLanded?.() }
    } else if (act.kind === 'home') {
      const k = ease(clamp(act.t / .7)); b.x = lerp(act.hx, PERCH.x, k); b.y = lerp(act.hy, perchY(), k); b.tilt = -.2 * (1 - k); b.face = -1
      if (act.t > .7) { act = null; b.tail = .4; b.call = .5 }
    } else if (act.kind === 'tin') { // the shiny thing sails into the tin
      const u = clamp(act.t / .8), k = ease(u); act.px = lerp(PERCH.x + 190, TIN.x, k); act.py = lerp(PERCH.y - 210, TIN.y - 40, k) - Math.sin(u * Math.PI) * 90; b.want = lerp(-.3, .25, k)
      if (u >= 1) { for (let k = 0; k < 8; k++) sparks.push({ x: TIN.x, y: TIN.y - 40, vx: (Math.random() - .5) * 160, vy: -60 - Math.random() * 90, life: .7, c: C.gold }); act = null; b.nextLook = 2 }
    }
  }
  function drawMagpie() {
    const b = bird, flying = act && act.kind !== 'tin'
    g.save(); g.translate(b.x, b.y); g.scale(b.face * .82, .82)
    drawBird(g, {
      tilt: b.tilt, head: b.head, tail: b.tail + (flying ? .15 : 0), lid: clamp(b.lid), beak: b.beak, puff: b.puff, legs: flying ? 0 : 1, flap: flying ? still.matches ? .7 : Math.sin(t * 24) : null,
      look: [b.head * 1.4 + .2, quiet ? .6 : b.head], carry: act?.carry ? q => { q.rotate(1.35 + (act.swing || 0)); drawTwig(q, 122, act.color, act.seed, 6) } : null,
    })
    g.restore()
  }

  // ---- frame ----
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; t += dt
    if (!still.matches) { cam.x = damp(cam.x, goal.x, 4.2, dt); cam.y = damp(cam.y, goal.y, 4.2, dt); cam.z = damp(cam.z, goal.z, 4.2, dt) }
    birdTick(dt)
    // Everything behind the nest is painted on its own sheet and reused while it does not change.
    const place = () => g.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (W / 2 - cam.x * cam.z), dpr * (H / 2 - cam.y * cam.z)), key = [cam.x.toFixed(1), cam.y.toFixed(1), cam.z.toFixed(3), W, H, view, hover?.id].join()
    layerAge += dt
    if (key !== layerKey || dirty > 0 || (view !== 'tree' && !still.matches && layerAge > .07)) { g = ug; layerKey = key; layerAge = 0; dirty--; backdrop(); place(); sleeping(); g = front }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(under, 0, 0); place()
    drawLeaves(false, true); drawLeaves(true, true)
    drawNest(false); drawTin()
    if (quiet && !still.matches) drift(dt)
    drawNest(true); drawMagpie()
    if (act?.kind === 'drop') twigAt(act.px, act.py, act.pr, 104, act.color, act.seed)
    if (act?.kind === 'tin') { g.save(); g.translate(act.px, act.py); g.rotate(act.t * 5); g.scale(1.3, 1.3); SHINIES[act.item](g); g.restore() }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.life -= dt; if (s.life <= 0) { sparks.splice(i, 1); continue } s.vy += 330 * dt; s.x += s.vx * dt; s.y += s.vy * dt; g.fillStyle = s.c; g.globalAlpha = clamp(s.life * 2.4); star(g, s.x, s.y, 7); g.globalAlpha = 1 }
    onFrame?.()
  }
  function sleeping() {
    hills()
    g.fillStyle = C.blob; g.globalAlpha = .8; clusters.forEach(blob); g.globalAlpha = 1
    g.fillStyle = C.bark; for (const b of branches) if (b.id !== 'own' || clusters.some(c => c.id === 'own')) g.fill(b.p)
    g.fill(trunkPath); g.fillRect(556, 676, 128, 60); g.fill(stub); g.fill(perchLimb)
    g.strokeStyle = C.bark2; g.lineCap = 'round'; for (const [a, b, c, d, w] of cuts) { g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke() }
    drawLeaves(false, false); drawLeaves(true, false)
  }
  /** While the player works, shiny things sail past and the bird lets them. */
  function drift(dt) {
    if (drifters.length < 2 && Math.random() < dt * .22) drifters.push({ x: cam.x - W / cam.z / 2 - 40, y: NEST.y - 190 - Math.random() * 90, v: 22 + Math.random() * 16, k: SHINY_KINDS[Math.floor(Math.random() * 6)], p: Math.random() * 6 })
    for (let i = drifters.length - 1; i >= 0; i--) {
      const d = drifters[i]; d.x += d.v * dt; if (d.x > cam.x + W / cam.z / 2 + 40) { drifters.splice(i, 1); continue }
      g.save(); g.translate(d.x, d.y + Math.sin(t + d.p) * 10); g.strokeStyle = C.white; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(-14, -34, 0, -50); g.stroke()
      g.fillStyle = C.white; g.beginPath(); g.ellipse(0, -58, 13, 9, 0, Math.PI, 0); g.fill(); g.rotate(Math.sin(t * .8 + d.p) * .4); SHINIES[d.k](g); g.restore()
    }
  }
  let onFrame = null, raf = 0
  // A phone should not work hard to show a bird sitting still: full speed only while something is going on.
  function loop(now) {
    raf = requestAnimationFrame(loop); if (!running) return
    const calm = !act && !sparks.length && dirty <= 0 && Math.abs(cam.z - goal.z) < .002 && Math.hypot(cam.x - goal.x, cam.y - goal.y) * cam.z < .6
    if (still.matches && dirty <= 0 && (!act || (act.kind === 'aim' && act.t > .1))) return
    if (calm && now - last < (view === 'tree' ? 62 : 40)) return
    frame(now)
  }
  document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now() })

  // ---- touch ----
  function hit(e) {
    const r = canvas.getBoundingClientRect(), [x, y] = toWorld(e.clientX - r.left, e.clientY - r.top)
    if (view !== 'tree') return Math.hypot(x - TIN.x, y - TIN.y + 20) < 56 ? { tin: true } : { sky: [x, y] }
    if (open) { let best = null, d = 17; for (const l of leaves) { const q = Math.hypot(l.x - x, l.y - y); if (l.limb === open && q < d) { d = q; best = l } } if (best) return { leaf: best } }
    if (Math.abs(x - 620) < trunkHalf(y) + 14 && y > 735 && y < 1090) return { limb: 'trunk' }
    let near = null, nd = 1.25; for (const c of clusters) { const q = Math.hypot((c.x - x) / 1.1, c.y - y) / c.r; if (q < nd) { nd = q; near = c } }
    return near ? { limb: near.id } : { sky: [x, y] }
  }
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const h = hit(e); const l = h.leaf || null; if (l !== hover) { hover = l; dirty = 2; onLeaf?.(l && l.id, false, l && toScreen(l.x, l.y)) } canvas.style.cursor = h.leaf || h.limb || h.tin ? 'pointer' : ''; if (h.sky && !quiet) { bird.want = clamp((h.sky[1] - bird.y + 90) / -300, -.4, .4) * -1; bird.nextLook = 1.4 } })
  canvas.addEventListener('click', e => { const h = hit(e); if (act && act.kind !== 'tin') return drop(); if (h.tin) onTin?.(); else if (h.leaf) onLeaf?.(h.leaf.id, true); else if (h.limb) onLimb?.(h.limb); else if (view !== 'tree') { bird.tail = .4; bird.call = .35 } })

  function fetchTwig(limb, seed) { dirty = 3; act = { kind: still.matches ? 'aim' : 'fetch', t: 0, carry: true, color: (TONES[limb] || TONES.own)[0], seed, x: 0, swing: 0 }; if (!still.matches) act.carry = false; setView('aim') }
  let wantDrop = null
  function drop() { if (act?.kind === 'fetch') act.early = true; if (act?.kind !== 'aim') return; wantDrop?.({ x: +act.x.toFixed(3), r: +act.swing.toFixed(3) }) }
  /** after the rules have added the twig, let it fall */
  function release() { act.fx = bird.x - 52; act.fy = bird.y - 82; act.fr = act.swing; act.kind = 'drop'; act.t = still.matches ? 1 : 0; act.carry = false; act.px = act.fx; act.py = act.fy; act.pr = act.fr; if (still.matches) { const dt = .5; birdTick(dt); birdTick(1); birdTick(1); frame(performance.now()) } }
  function shiny() { if (still.matches) { dirty = 3; return } act = { kind: 'tin', t: 0, item: SHINY_KINDS[tin % 6] } }

  new ResizeObserver(resize).observe(canvas); resize(); raf = requestAnimationFrame(loop)
  return {
    setTree, setState, setView, fetchTwig, drop, release, shiny, toScreen, resize, still,
    anchor: id => id === 'trunk' ? [620, 905] : [LIMBS[id][0], LIMBS[id][1] - (clusters.find(c => c.id === id)?.r || 60) * .8],
    set quiet(v) { quiet = v; if (!v) drifters.length = 0; dirty = 3 }, set onDrop(f) { wantDrop = f }, set onFrame(f) { onFrame = f }, get aiming() { return act?.kind === 'aim' }, get busy() { return !!act }, get size() { return [W, H] },
    cancel() { act = null }, call() { bird.call = .6; bird.tail = .4 }, draw: () => frame(performance.now()), stop: () => cancelAnimationFrame(raf),
  }
}
