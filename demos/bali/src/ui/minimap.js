// The round map in the corner. It turns with you, so ahead is always up; the N on the rim shows north (kaja, towards the mountain, in this part of Bali).
import { INK, LEAF2, MARI } from './mapart.js';
export class MiniMap {
  constructor(ctx, art, finds, cv) { Object.assign(this, { ctx, art, finds, cv, g: cv.getContext('2d'), t: 1, z: 1 }); }
  update(dt) {
    if ((this.t += dt) < 1 / 24) return; this.t = 0; const { ctx, g, cv } = this, dpr = Math.min(2, devicePixelRatio || 1), css = cv.clientWidth, S = Math.round(css * dpr); if (!S) return; if (cv.width !== S) cv.width = cv.height = S;
    const p = ctx.player, x = p.pos.x, z = p.pos.z, R = S / 2, rim = 9 * dpr, r = R - rim, span = 105 + Math.min(70, Math.abs(p.speed) * 6); this.z += (span - this.z) * (this.z < 50 ? 1 : .06); const s = r / this.z, turn = p.heading - Math.PI; // heading 180 deg = north = up
    g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(R, R, r, 0, 7); g.clip(); g.fillStyle = '#efe0b2'; g.fillRect(0, 0, S, S); this.art.draw(g, x, z, s, S, S, turn); const c = Math.cos(turn), n = Math.sin(turn), to = (a, b) => { const u = (a - x) * s, v = (b - z) * s; return [R + u * c - v * n, R + u * n + v * c]; };
    const T = this.finds.s.track; g.beginPath(); let pen = false; for (let i = Math.max(0, T.length - 400); i < T.length;) { if (T[i] === null) { pen = false; i++; continue; } if (T[i + 1] === undefined) break; const q = to(T[i], T[i + 1]); pen ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); pen = true; i += 2; } g.lineCap = g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 4.4 * dpr; g.stroke(); g.strokeStyle = MARI; g.lineWidth = 2.4 * dpr; g.stroke();
    for (const [a, b, got] of this.finds.spots) { let [u, v] = to(a, b); const d = Math.hypot(u - R, v - R), far = d > r - 7 * dpr; if (far && got) continue; if (far) { if (d > r * 5) continue; const k = (r - 6 * dpr) / d; u = R + (u - R) * k; v = R + (v - R) * k; } this.flower(u, v, (far ? 3.2 : 5) * dpr, got); } g.restore();
    // you
    g.save(); g.translate(R, R); g.beginPath(); g.moveTo(0, -8.5 * dpr); g.lineTo(6.4 * dpr, 7 * dpr); g.lineTo(0, 3.6 * dpr); g.lineTo(-6.4 * dpr, 7 * dpr); g.closePath(); g.lineWidth = 3.4 * dpr; g.lineJoin = 'round'; g.strokeStyle = LEAF2; g.stroke(); g.fillStyle = INK; g.fill(); g.restore();
    // rim
    g.lineWidth = rim; g.strokeStyle = LEAF2; g.beginPath(); g.arc(R, R, R - rim / 2 - dpr * .5, 0, 7); g.stroke(); g.lineWidth = 1.3 * dpr; g.strokeStyle = INK; g.beginPath(); g.arc(R, R, r + .5, 0, 7); g.stroke(); g.beginPath(); g.arc(R, R, R - dpr, 0, 7); g.stroke();
    g.beginPath(); for (let i = 0; i < 32; i++) { const a = turn + i / 32 * 6.2832, k = i % 8 ? .45 : 0; g.moveTo(R + Math.sin(a) * (R - rim + rim * k), R - Math.cos(a) * (R - rim + rim * k)); g.lineTo(R + Math.sin(a) * (R - dpr), R - Math.cos(a) * (R - dpr)); } g.lineWidth = dpr; g.stroke();
    const nx = R + Math.sin(turn) * (R - 9.5 * dpr), ny = R - Math.cos(turn) * (R - 9.5 * dpr); g.beginPath(); g.arc(nx, ny, 8.6 * dpr, 0, 7); g.fillStyle = INK; g.fill(); g.fillStyle = LEAF2; g.font = `700 ${11 * dpr}px ${getComputedStyle(cv).fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + .6 * dpr);
  }
  flower(x, y, r, got) { const g = this.g; g.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; g.moveTo(x + Math.cos(a) * r * .6 + r * .52, y + Math.sin(a) * r * .6); g.arc(x + Math.cos(a) * r * .6, y + Math.sin(a) * r * .6, r * .52, 0, 7); } g.lineWidth = r * .5; g.strokeStyle = INK; g.stroke(); g.fillStyle = got ? LEAF2 : MARI; g.fill(); g.beginPath(); g.arc(x, y, r * .3, 0, 7); g.fillStyle = INK; g.fill(); }
}
