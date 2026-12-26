// The magpie. Drawn facing right, standing at 0,0, about 130 units tall with a tail that is far too long.
import { INK, C, TAU, clamp } from './kit.js'

const P = d => new Path2D(d)
const BODY = P('M8-104C34-110 56-92 54-66C52-40 28-24 0-25C-24-26-48-36-62-50C-54-66-32-80-20-90C-12-97-4-102 8-104Z')
const BELLY = P('M54-62C50-38 27-24 0-25C-20-26-38-32-50-40C-30-40-14-44 4-50C22-56 38-68 48-80C53-75 55-69 54-62Z')
const HEAD = P('M-24 8C-30-12-22-34 0-38C20-41 34-28 35-12C36 6 22 22 2 24C-10 25-20 20-24 8Z')
const BEAK_TOP = P('M28-20C44-22 58-17 74-5C60-4 46-3 30-4Z')
const BEAK_LOW = P('M28-6C42-5 54-4 66-3C54 4 42 6 28 4Z')
const WING = P('M26-84C10-94-12-88-30-74C-52-58-76-46-100-30C-74-28-44-32-20-42C4-50 24-62 26-84Z')
const PATCH = P('M20-86C8-93-10-88-24-77C-34-69-40-62-46-57C-30-58-12-62 2-68C14-73 22-78 20-86Z')
const TAIL = P('M4-13C-40-13-96-10-168-6C-174 0-172 7-164 9C-140 13-128 12-120 15C-92 19-72 17-60 19C-34 20-10 18 4 13Z')
const TAILCUT = [P('M-22-5C-70-5-120-3-156 0'), P('M-22 3C-60 4-90 6-122 7'), P('M-14 10C-32 12-46 12-60 12')]
const WINGCUT = [P('M-26-62C-46-52-64-44-82-36'), P('M-14-58C-34-48-50-42-66-37'), P('M0-60C-16-51-32-45-48-39')]
// An open wing: black hand, white fingers.
const OPEN = P('M22 6C10-34-10-78-46-122C-50-128-56-126-56-119C-62-124-68-121-67-114C-74-117-79-113-77-106C-84-108-88-103-85-97C-91-97-94-91-90-86C-74-48-52-14-26 8Z')
const FINGERS = ['M-50-112C-40-88-28-66-14-46', 'M-61-107C-50-84-38-64-24-44', 'M-71-99C-60-78-47-58-33-40', 'M-79-90C-68-70-55-52-42-36'].map(P)

let sheenWing, sheenTail
function sheens(g) {
  sheenWing = g.createLinearGradient(20, -80, -96, -30)
  sheenWing.addColorStop(0, INK); sheenWing.addColorStop(.35, '#213c9b'); sheenWing.addColorStop(.7, '#0f7c86'); sheenWing.addColorStop(1, INK)
  sheenTail = g.createLinearGradient(0, 0, -168, 0)
  sheenTail.addColorStop(0, INK); sheenTail.addColorStop(.3, '#0f7c86'); sheenTail.addColorStop(.62, '#2a47b8'); sheenTail.addColorStop(.88, '#6a35a6'); sheenTail.addColorStop(1, INK)
}

/** pose: tilt, head, nod, tail, flap (null when folded), lid 0..1, beak 0..1, legs 0..1, puff, wear(g) draws a hat or glasses in head space */
export function drawBird(g, pose = {}) {
  const { tilt = 0, head = 0, nod = 0, tail = 0, flap = null, lid = 0, beak = 0, legs = 1, puff = 0, wear, look = [0, 0] } = pose
  if (!sheenWing) sheens(g)
  g.save()
  g.lineCap = g.lineJoin = 'round'
  // legs stay put while the body leans
  if (legs > .02) {
    g.strokeStyle = INK; g.lineWidth = 5
    for (const x of [-7, 13]) {
      g.beginPath(); g.moveTo(x, -30); g.lineTo(x + 3, -30 + 28 * legs); g.stroke()
      g.lineWidth = 4; g.beginPath(); g.moveTo(x - 3, 0 - (1 - legs) * 26); g.lineTo(x + 11, 0 - (1 - legs) * 26); g.stroke(); g.lineWidth = 5
    }
  }
  g.translate(0, -34); g.rotate(tilt); g.scale(1 + puff * .06, 1 + puff * .05); g.translate(0, 34)
  if (flap !== null) { g.save(); g.translate(2, -78); g.scale(.92, -flap * .9 || .01); g.rotate(-.25); g.fillStyle = '#0f1024'; g.fill(OPEN); g.restore() }
  // tail
  g.save(); g.translate(-50, -48); g.rotate(-.24 + tail); g.fillStyle = sheenTail; g.fill(TAIL)
  g.strokeStyle = 'rgba(255,248,243,.5)'; g.lineWidth = 1.8; for (const c of TAILCUT) g.stroke(c)
  g.restore()
  g.fillStyle = INK; g.fill(BODY)
  g.fillStyle = C.white; g.fill(BELLY)
  if (flap === null) {
    g.fillStyle = sheenWing; g.fill(WING)
    g.strokeStyle = 'rgba(255,248,243,.55)'; g.lineWidth = 1.8; for (const c of WINGCUT) g.stroke(c)
    g.fillStyle = C.white; g.fill(PATCH)
  }
  // head
  g.save(); g.translate(30, -104 + nod); g.rotate(head)
  g.fillStyle = INK; g.fill(HEAD)
  g.fillStyle = '#0c0c1c'
  g.save(); g.translate(28, -5); g.rotate(beak * .34); g.translate(-28, 5); g.fill(BEAK_LOW); g.restore()
  g.save(); g.translate(28, -8); g.rotate(-beak * .2); g.translate(-28, 8); g.fillStyle = INK; g.fill(BEAK_TOP)
  g.strokeStyle = 'rgba(255,248,243,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(34, -15); g.quadraticCurveTo(48, -15, 58, -10); g.stroke(); g.restore()
  // eye
  const lx = clamp(look[0], -1, 1) * 2.6, ly = clamp(look[1], -1, 1) * 2.2
  g.save(); g.beginPath(); g.ellipse(12, -14, 10.5, 10.5, 0, 0, TAU); g.clip()
  g.fillStyle = C.white; g.fillRect(-4, -28, 32, 28)
  g.fillStyle = INK; g.beginPath(); g.arc(14 + lx, -13.5 + ly, 6.4, 0, TAU); g.fill()
  g.fillStyle = '#fff'; g.beginPath(); g.arc(16.6 + lx, -16.4 + ly, 2.2, 0, TAU); g.fill()
  if (lid > .01) { g.fillStyle = '#33305a'; g.fillRect(-4, -26, 32, 22 * lid + 1) }
  g.restore()
  wear?.(g)
  g.restore()
  if (flap !== null) {
    g.save(); g.translate(8, -80); g.scale(1, -flap || .01)
    g.fillStyle = sheenWing; g.fill(OPEN); g.strokeStyle = C.white; g.lineWidth = 7.5; for (const f of FINGERS) g.stroke(f)
    g.restore()
    g.fillStyle = C.white; g.fill(PATCH)
  }
  g.restore()
}

export function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, q = i % 2 ? r * .26 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } g.closePath(); g.fill() }
