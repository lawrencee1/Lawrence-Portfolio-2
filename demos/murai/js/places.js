// The six lives at the end of the branch. Each one is a picture the magpie is already in.
// Drawn around 0,0. What matters stays inside 260 by 220; the background runs far past it, so any shape of window works.
import { C, INK, TAU, dice, ease } from './kit.js'
import { drawBird, star } from './bird.js'

const box = (g, x, y, w, h, r, fill, line = 4) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill() } if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke() } }
const flat = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
const dot = (g, c, x, y, r, line = 0) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke() } }
const poly = (g, c, pts, line = 0) => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); if (c) { g.fillStyle = c; g.fill() } if (line) { g.strokeStyle = INK; g.lineWidth = line; g.lineJoin = 'round'; g.stroke() } }
const stroke = (g, c, w, ...pts) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke() }
const bird = (g, x, y, s, face, pose, t, seed = 0) => {
  g.save(); g.translate(x, y); g.scale(s * face, s)
  const blink = (t * .31 + seed) % 1 < .035 ? 1 : 0
  drawBird(g, { head: Math.sin(t * .7 + seed) * .07 + (pose.nod || 0), tail: Math.sin(t * .5 + seed) * .05, lid: blink, look: [.4, 0], ...pose }); g.restore()
}
const plant = (g, x, y, s, t) => { g.save(); g.translate(x, y); g.scale(s, s); for (let i = 0; i < 5; i++) { g.save(); g.rotate(-1.05 + i * .52 + Math.sin(t * .8 + i) * .03); g.fillStyle = i % 2 ? '#148c6b' : '#0b7a5b'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-20, -48, 0, -92); g.quadraticCurveTo(20, -48, 0, 0); g.fill(); g.stroke(); g.restore() } poly(g, C.white, [[-24, -4], [24, -4], [17, 40], [-17, 40]], 4); g.restore() }

// what the bird wears
const beret = g => { g.fillStyle = C.berry; g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.ellipse(-4, -36, 34, 12, -.2, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-8, -47); g.lineTo(-10, -56); g.stroke() }
const phones = g => { g.strokeStyle = INK; g.lineWidth = 13; g.beginPath(); g.arc(2, -8, 35, Math.PI * 1.02, Math.PI * 1.78); g.stroke(); g.strokeStyle = C.gold; g.lineWidth = 7; g.stroke(); g.fillStyle = C.gold; g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.ellipse(-12, -2, 11, 16, -.1, 0, TAU); g.fill(); g.stroke() }
const shades = g => { g.fillStyle = '#0c0c1c'; g.strokeStyle = C.gold; g.lineWidth = 3.4; g.beginPath(); g.roundRect(-3, -26, 34, 21, [5, 5, 11, 11]); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-3, -20); g.lineTo(-24, -15); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(5, -11); g.lineTo(12, -21); g.stroke() }

export const PLACES = {
  // a cinema of your own, and the film on the wall is yours
  director(g, t) {
    flat(g, '#8a63c9', -1600, -1600, 3200, 1760); flat(g, '#5b3f97', -1600, 150, 3200, 1500)
    poly(g, 'rgba(255,214,140,.28)', [[-190, 60], [190, 60], [420, 420], [-420, 420]])
    box(g, -222, -196, 444, 262, 8, INK, 0)
    g.save(); g.beginPath(); g.rect(-206, -180, 412, 230); g.clip()
    flat(g, '#ff9d6c', -210, -184, 420, 240); flat(g, '#ffb978', -210, -110, 420, 60); const pan = Math.sin(t * .16) * 40
    dot(g, '#fff0c2', 70 + pan * .4, -78 - Math.sin(t * .1) * 12, 46)
    g.fillStyle = '#c8475a'; g.beginPath(); g.moveTo(-320 + pan, 60); g.quadraticCurveTo(-120 + pan, -90, 60 + pan, -14); g.quadraticCurveTo(180 + pan, 24, 330 + pan, -30); g.lineTo(330, 80); g.lineTo(-320, 80); g.fill()
    g.fillStyle = '#7c2b57'; g.beginPath(); g.moveTo(-320 + pan * 1.8, 60); g.quadraticCurveTo(-60 + pan * 1.8, -20, 320 + pan * 1.8, 34); g.lineTo(320, 90); g.lineTo(-320, 90); g.fill()
    // a traveller crossing the dunes
    for (let i = 0; i < 3; i++) { const x = -130 + ((t * 9 + i * 34) % 300), y = 8 - Math.sin((x + 130) / 300 * 2.6) * 18; stroke(g, '#2a1236', 5, [x, y], [x, y - 18]); dot(g, '#2a1236', x, y - 23, 5) }
    flat(g, INK, -210, -184, 420, 22); flat(g, INK, -210, 32, 420, 24); g.restore()
    // director's chair
    stroke(g, INK, 13, [18, 200], [122, 92]); stroke(g, INK, 13, [122, 200], [18, 92]); stroke(g, '#d9a05b', 7, [18, 200], [122, 92]); stroke(g, '#d9a05b', 7, [122, 200], [18, 92])
    box(g, 6, 82, 128, 18, 5, C.berry); stroke(g, INK, 13, [134, 88], [142, -6]); stroke(g, '#d9a05b', 7, [134, 88], [142, -6])
    bird(g, 62, 82, 1.12, -1, { wear: beret, look: [.5, -.5], nod: -.12 }, t)
    // clapperboard
    g.save(); g.translate(-168, 142); g.rotate(-.08); box(g, -56, -26, 112, 74, 5, C.white); for (let i = 0; i < 3; i++) stroke(g, INK, 4, [-42, -6 + i * 16], [i === 2 ? 4 : 40, -6 + i * 16]); g.translate(-56, -28); g.rotate(-.16 - Math.max(0, Math.sin(t * .9)) ** 14 * .3); box(g, 0, -20, 112, 20, 3, INK); for (let i = 0; i < 4; i++) poly(g, C.white, [[8 + i * 27, -3], [20 + i * 27, -17], [31 + i * 27, -17], [19 + i * 27, -3]]); g.restore()
  },
  // your ad above the city, and everybody is looking up
  ads(g, t) {
    flat(g, '#ffb38f', -1600, -1600, 3200, 3200); dot(g, '#ffd9b0', -250, -150, 92)
    const r = dice(4); for (let i = -14; i < 15; i++) { const h = 150 + r() * 210, w = 74 + r() * 34; flat(g, i % 2 ? '#e5806c' : '#d86f63', i * 82, 210 - h, w, h + 900); for (let k = 0; k < 9; k++) if (r() > .45) flat(g, '#ffd98c', i * 82 + 12 + (k % 3) * 20, 228 - h + Math.floor(k / 3) * 28, 9, 13) }
    stroke(g, INK, 18, [-110, 80], [-110, 420]); stroke(g, INK, 18, [130, 80], [130, 420])
    box(g, -236, -150, 480, 236, 8, '#0f7c86', 8)
    g.save(); g.beginPath(); g.rect(-230, -144, 468, 224); g.clip()
    dot(g, '#18a39f', 96, -30, 150); const b = Math.sin(t * 2) * 7
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * .12; poly(g, i % 2 ? '#ffc933' : '#ffe08a', [[96, -30], [96 + Math.cos(a) * 700, -30 + Math.sin(a) * 700], [96 + Math.cos(a + .26) * 700, -30 + Math.sin(a + .26) * 700]]) }
    dot(g, '#0f7c86', 96, -30, 92)
    g.save(); g.translate(96, -26 + b); g.rotate(Math.sin(t * 1.2) * .06); box(g, -33, -62, 66, 124, 13, C.berry, 5); box(g, -24, -78, 48, 18, 5, C.white, 5); box(g, -33, -20, 66, 44, 0, C.white, 4); g.fillStyle = C.berry; star(g, 0, 2, 17); g.restore()
    for (let i = 0; i < 3; i++) box(g, -196, -96 + i * 46, [176, 132, 92][i], 26, 6, [C.white, C.white, C.gold][i], 0); g.restore()
    bird(g, -150, -152, .56, 1, { look: [.5, .5], nod: .1 }, t)
    for (const [x, s, f, q] of [[-196, .42, 1, 1], [-20, .36, 1, 2.2], [66, .44, -1, 3.1], [200, .38, -1, 4]]) { flat(g, INK, x - 30, 200, 60, 5); bird(g, x, 201, s, f, { nod: -.5, look: [.2, -1] }, t, q) }
    flat(g, INK, -1600, 203, 3200, 1200)
  },
  // a desk by the sea, and shapes that do what you say
  motion(g, t) {
    flat(g, '#7fd0c4', -1600, -1600, 3200, 3200); flat(g, '#6cc2b6', -1600, 120, 3200, 40)
    box(g, -250, -200, 190, 190, 95, '#ffd7a8', 7); g.save(); g.beginPath(); g.roundRect(-246, -196, 182, 182, 91); g.clip(); flat(g, '#ff9f86', -250, -200, 200, 110); dot(g, '#fff1cf', -150, -104 + Math.sin(t * .2) * 6, 30); flat(g, '#2a7fb8', -250, -92, 200, 100); for (let i = 0; i < 4; i++) stroke(g, '#8fd0e6', 4, [-226 + i * 40 + Math.sin(t + i) * 6, -74 + i * 15], [-196 + i * 40 + Math.sin(t + i) * 6, -74 + i * 15]); g.restore(); stroke(g, INK, 6, [-155, -196], [-155, -12])
    box(g, -92, -128, 330, 200, 11, INK, 0); box(g, -80, -116, 306, 170, 4, '#2b2652', 0); stroke(g, INK, 22, [73, 70], [73, 122]); box(g, 20, 116, 106, 14, 6, INK, 0)
    // the curve and what moves on it
    g.strokeStyle = '#6f66b0'; g.lineWidth = 3; g.setLineDash([3, 9]); g.beginPath(); g.moveTo(-56, 30); g.bezierCurveTo(30, 30, 60, -92, 200, -92); g.stroke(); g.setLineDash([])
    const u = ease((Math.sin(t * 1.3) + 1) / 2), v = 1 - u, X = v ** 3 * -56 + 3 * v * v * u * 30 + 3 * v * u * u * 60 + u ** 3 * 200, Y = v ** 3 * 30 + 3 * v * v * u * 30 + 3 * v * u * u * -92 + u ** 3 * -92
    for (let i = 5; i > 0; i--) { g.globalAlpha = .1 * (6 - i); dot(g, C.gold, X - i * 9 * Math.cos(t * 1.3), Y + i * 5 * Math.cos(t * 1.3), 15) } g.globalAlpha = 1; dot(g, C.gold, X, Y, 17)
    g.save(); g.translate(-22, -72); g.rotate(u * 3.1); box(g, -19, -19, 38, 38, 5 + u * 14, '#ff6f7f', 0); g.restore(); g.save(); g.translate(172, 14); g.scale(1 + u * .4, 1 + u * .4); poly(g, '#4fd1c1', [[0, -18], [17, 13], [-17, 13]]); g.restore()
    box(g, -1600, 130, 3200, 24, 0, '#d9a05b', 5); flat(g, '#4aa89c', -1600, 157, 3200, 1500); plant(g, -206, 92, .92, t)
    box(g, 176, 92, 38, 38, 6, C.berry, 4); g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(217, 110, 10, -1.5, 1.5); g.stroke()
    bird(g, -66, 130, 1.08, 1, { look: [.6, -.3] }, t)
  },
  // the room behind a channel, with the line going up
  youtube(g, t) {
    flat(g, '#f58f9b', -1600, -1600, 3200, 3200); for (let i = -9; i < 10; i++) flat(g, '#ee8191', i * 170, -1600, 82, 1800)
    box(g, -236, -196, 300, 186, 12, INK, 0); g.save(); g.beginPath(); g.roundRect(-226, -186, 280, 166, 6); g.clip(); flat(g, '#ffe2b8', -230, -190, 300, 180); flat(g, '#f3b562', -230, -62, 300, 60)
    bird(g, -90, -22, .98, 1, { beak: Math.max(0, Math.sin(t * 9)) * .7, look: [.7, 0] }, t, 3); flat(g, C.white, -212, -42, 200, 9); flat(g, C.berry, -212, -42, 60 + (t * 7) % 140, 9); g.restore()
    // more and more people watching
    box(g, 92, -196, 150, 186, 10, '#2b2652', 6); const grow = (Math.sin(t * .5) + 1) * .12; for (let i = 0; i < 5; i++) { const h = 22 + i * i * 6.2 * (.86 + grow); box(g, 108 + i * 25, -30 - h, 17, h, 3, i === 4 ? C.gold : '#4fd1c1', 0) }
    for (const [x, y, k] of [[-188, 34, 0], [-108, 34, 1], [-28, 34, 2]]) { box(g, x - 34, y - 24, 68, 46, 6, ['#0f7c86', '#5b2f97', '#2a47b8'][k], 4); poly(g, C.white, [[x - 8, y - 12], [x + 13, y - 1], [x - 8, y + 10]]) }
    box(g, -1600, 128, 3200, 24, 0, '#7a3f5e', 5); flat(g, '#c95a72', -1600, 154, 3200, 1500)
    box(g, -210, 92, 170, 36, 6, '#2b2652', 4); for (let i = 0; i < 6; i++) { const y = 104 + Math.sin(t * 1.4 + i * 1.7) * 5; stroke(g, '#6f66b0', 4, [-192 + i * 27, 100], [-192 + i * 27, 121]); dot(g, C.gold, -192 + i * 27, y + 5, 5) }
    stroke(g, INK, 8, [214, 128], [214, 70], [182, 40]); box(g, 158, 14, 32, 46, 15, INK, 0); box(g, 164, 20, 20, 22, 9, '#8d88b5', 0)
    bird(g, 74, 128, 1.14, -1, { wear: phones, look: [.5, -.4] }, t)
  },
  // paid to be here
  travel(g, t) {
    flat(g, '#ff9e7a', -1600, -1600, 3200, 1700); flat(g, '#ffb585', -1600, -60, 3200, 60); dot(g, '#ffe3a6', 60, -40, 96); dot(g, '#fff2cd', 60, -40, 70)
    g.fillStyle = '#c55f78'; g.beginPath(); g.moveTo(-700, 40); g.quadraticCurveTo(-420, -110, -230, 6); g.quadraticCurveTo(-140, 40, -80, 40); g.fill(); g.beginPath(); g.moveTo(180, 40); g.quadraticCurveTo(340, -70, 700, 40); g.fill()
    flat(g, '#1d8fa3', -1600, 34, 3200, 92); for (let i = 0; i < 9; i++) { const w = 90 - i * 7; flat(g, '#ffd99c', 60 - w / 2 + Math.sin(t * 1.4 + i) * 7, 42 + i * 9, w, 3.6) }
    // the pool with no edge
    flat(g, '#37c5c4', -1600, 118, 3200, 74); flat(g, C.white, -1600, 112, 3200, 9); for (let i = -8; i < 9; i++) stroke(g, '#9be8e0', 4, [i * 92 + Math.sin(t + i) * 9, 146 + (i & 1) * 22], [i * 92 + 34 + Math.sin(t + i) * 9, 146 + (i & 1) * 22])
    flat(g, '#f6d3b0', -1600, 192, 3200, 1500); flat(g, INK, -1600, 189, 3200, 5)
    // palm
    g.save(); g.translate(-206, 192); g.strokeStyle = INK; g.lineWidth = 25; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-34, -150, 22, -296); g.stroke(); g.strokeStyle = '#a5684f'; g.lineWidth = 17; g.stroke(); g.translate(22, -296); for (let i = 0; i < 7; i++) { g.save(); g.rotate(-2.9 + i * .48 + Math.sin(t * .7 + i) * .035); g.fillStyle = i % 2 ? '#0b7a5b' : '#148c6b'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(70, -34, 146, 26); g.quadraticCurveTo(70, 8, 0, 0); g.fill(); g.stroke(); g.restore() } g.restore()
    // phone on a tripod, one small bag
    stroke(g, INK, 6, [206, 192], [180, 100]); stroke(g, INK, 6, [154, 192], [180, 100]); stroke(g, INK, 6, [180, 192], [180, 100]); box(g, 146, 62, 68, 42, 6, INK, 0); box(g, 152, 67, 56, 32, 3, '#ffb585', 0); dot(g, '#fff2cd', 184, 82, 9); if (Math.sin(t * 3) > 0) dot(g, C.berry, 160, 74, 4)
    box(g, -128, 130, 76, 62, 8, C.berry, 5); stroke(g, INK, 5, [-108, 130], [-108, 114], [-72, 114], [-72, 130]); stroke(g, INK, 4, [-128, 160], [-52, 160])
    bird(g, 50, 190, 1.16, 1, { wear: shades, nod: -.1 }, t)
  },
  // a website is a shop window, and this street is yours
  web(g, t) {
    flat(g, '#8fc0ee', -1600, -1600, 3200, 3200); for (let i = 0; i < 5; i++) { const x = ((i * 260 + t * 6) % 1300) - 650; g.fillStyle = '#b9d9f6'; g.beginPath(); g.roundRect(x, -190 + (i % 3) * 46, 130, 24, 12); g.roundRect(x + 30, -204 + (i % 3) * 46, 62, 30, 15); g.fill() }
    flat(g, '#5b3f97', -1600, 176, 3200, 1500); flat(g, '#e7b7a0', -1600, 176, 3200, 26); flat(g, INK, -1600, 173, 3200, 5)
    box(g, -206, -176, 412, 352, 12, C.white, 7); box(g, -206, -176, 412, 40, [12, 12, 0, 0], '#2b2652', 7); for (let i = 0; i < 3; i++) dot(g, ['#ff6f7f', C.gold, '#4fd1c1'][i], -184 + i * 22, -156, 6.5); box(g, -112, -167, 290, 22, 11, '#5a539b', 0)
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? C.white : C.berry; g.beginPath(); g.roundRect(-206 + i * 51.5, -132, 51.5, 62, [0, 0, 24, 24]); g.fill(); g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke() }
    box(g, -178, -46, 190, 150, 6, '#ffe2b8', 6); g.save(); g.beginPath(); g.rect(-174, -42, 182, 142); g.clip(); const m = Math.sin(t * .6) * 16; dot(g, '#ff9f86', -60 + m, 10, 44); g.fillStyle = '#0f7c86'; g.beginPath(); g.moveTo(-180, 110); g.quadraticCurveTo(-120 + m, 10, -40, 74); g.quadraticCurveTo(0, 40 + m, 20, 110); g.fill(); g.restore()
    poly(g, C.white, [[-98, 12], [-66, 30], [-98, 48]], 5)
    box(g, 40, -46, 132, 222, [66, 66, 0, 0], '#0f7c86', 6); dot(g, C.gold, 62, 76, 7, 3)
    g.save(); g.translate(106, -8); g.rotate(Math.sin(t * 1.1) * .05); box(g, -34, 0, 68, 32, 5, C.gold, 4); g.fillStyle = INK; g.font = "750 24px Truculenta, sans-serif"; g.textAlign = 'center'; g.fillText('OPEN', 0, 24); g.restore()
    plant(g, -176, 136, .74, t); bird(g, -34, 177, 1.04, 1, { look: [.3, -.5], nod: -.06 }, t)
    // somebody clicks
    const k = (t * .4) % 1, cx = 206 - ease(Math.min(1, k * 1.6)) * 92, cy = 196 - ease(Math.min(1, k * 1.6)) * 112; if (k > .66 && k < .8) { g.strokeStyle = C.white; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, (k - .66) * 190, 0, TAU); g.stroke() }
    g.save(); g.translate(cx, cy); g.scale(1.5, 1.5); poly(g, C.white, [[0, 0], [0, 27], [7, 21], [12, 32], [17, 30], [12, 19], [21, 19]], 2.6); g.restore()
  },
}
