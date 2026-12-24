// The way in: the still picture comes alive, a slow flight over the ridge and the rice fields down to the palace crossroads, and a ticket to start.
import { COVER } from './cover.js'; import { BIKES, bikeSvg, sym } from './art.js'; import { $, el, clamp, smooth } from './dom.js';
// seconds from the last key, camera x, height above ground, z, then the point looked at
const KEYS = [[0, ...COVER.cam], [8, 60, 335, 640, -420, 20, -420], [9, -480, 215, 180, -800, 20, -560], [8, -835, 120, -150, -790, 34, -700], [10, -775, 96, -760, -470, 40, -1190], [9, -500, 112, -1160, 40, 60, -1510], [9, -170, 88, -1010, 170, 14, -640], [10, 70, 62, -430, 6, 8, -40], [8, 52, 33, -92, -12, 4, 0], [7, 34, 20, 22, -14, -4, 10]];
export class Intro {
  constructor(ui) {
    this.ui = ui; const ctx = this.ctx = ui.ctx, W = ctx.world, V = ctx.THREE.Vector3; this.root = $('#intro'); let t = 0; this.keys = KEYS.map(k => ({ t: t += k[0], p: new V(k[1], W.heightAt(k[1], k[3]) + k[2], k[3]), l: new V(k[4], W.heightAt(k[4], k[6]) + k[5], k[6]) })); this.end = t; this.t = 0; this.p = new V(); this.l = new V(); this.run = false; const K = this.keys; K.forEach((k, i) => { const a = K[i - 1], b = K[i + 1]; for (const n of ['p', 'l']) k['m' + n] = a && b ? b[n].clone().sub(a[n]).divideScalar(b.t - a.t) : new V(); });
    this.view = new ctx.THREE.PerspectiveCamera(); this.last = null;
  }
  /** Same field of view as the still picture has once the browser has cropped it to this window. */
  fov(a) { const pic = a < 1 ? COVER.tall : COVER.aspect, f = Math.tan(COVER.fov * Math.PI / 360) * Math.min(1, pic / a); return Math.atan(f) * 360 / Math.PI; }
  enter() { this.on = true; this.t = 0; this.place(0); }
  progress() { const T = this.ctx.tiles; if (!T) return 0; const n = [...T.nodes.values()]; let need = 0, have = 0; for (const q of n) if (q.state) { need++; if (q.state === 3) have++; } return need < 40 ? 0 : have / need; }
  ready() {
    if (this.open) return; this.open = true; window.__boot?.set(1); const p = this.ctx.player, s = this.ui.finds.s.last, from = s && Math.hypot(s[0] - p.pos.x, s[1] - p.pos.z) > 60 ? s : null, where = from && (this.ui.spot(from[0], from[1], 30)?.road || 'where you stopped'), n = this.ui.finds.count;
    const tk = el(`<form class="ticket" aria-label="Start your ride"><div class="tk-main paper"><p class="tk-t" role="status">Good for one ride around Ubud, as long as you like.</p><fieldset><legend>Choose your bike</legend><div class="bikes">${Object.entries(BIKES).map(([k, v]) => `<label><input type="radio" name="bike" value="${k}" ${k === p.bike ? 'checked' : ''}><span>${bikeSvg(k)}<b>${v.name}</b></span></label>`).join('')}</div></fieldset>${from ? `<label class="sw"><input type="checkbox" name="last" checked><span>Carry on from ${where}${n ? `, with ${n} ${n === 1 ? 'stamp' : 'stamps'}` : ''}</span></label>` : ''}</div><button class="tk-stub go"><span>Start</span>${sym('play')}</button></form>`);
    this.root.append(tk); tk.addEventListener('change', e => { if (e.target.name === 'bike') { this.ui.bike(e.target.value); const b = BIKES[e.target.value]; $('.tk-t', tk).textContent = `${b.name}: ${b.note}`; } }); tk.addEventListener('submit', e => { e.preventDefault(); this.start(from && tk.elements.last?.checked ? from : null); });
    this.root.classList.remove('loading'); this.root.classList.add('ready'); $('.loadline', this.root).textContent = this.ui.calm ? '' : this.ctx.phone ? 'Tap the view to skip the flight' : 'Press any key to skip the flight'; setTimeout(() => { this.run = true; }, this.ui.calm ? 0 : 700); if (!this.ctx.phone) $('.tk-stub', tk).focus({ preventScroll: true });
    addEventListener('keydown', this.key = e => { if (this.ctx.mode === 'intro' && !['Tab', 'Shift', 'Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) this.skip(); }); this.root.addEventListener('pointerdown', e => { if (!e.target.closest('.ticket')) this.skip(); });
  }
  skip() { if (!this.run || this.t >= this.end || this.ui.calm) return; this.ui.hold(2.6); this.t = this.end; $('.loadline', this.root).textContent = ''; }
  start(from) {
    const c = this.ctx; c.audio?.start?.(); removeEventListener('keydown', this.key); const p = c.player, cam = c.camera; if (from) { p.pos.set(from[0], c.world.surfaceAt(from[0], from[1]), from[1]); p.heading = from[2] / 57.3; p.speed = 0; c.emit('teleport'); } const d = Math.hypot(cam.position.x - p.pos.x, cam.position.y - p.pos.y, cam.position.z - p.pos.z);
    this.root.classList.add('gone'); setTimeout(() => this.root.remove(), 900); if (this.ui.calm || from) this.ui.wipe(from ? 'Welcome back' : 'Ubud', () => c.setMode('ride')); else { this.ui.hold(clamp(1.5 + d / 230, 1.6, 5)); c.setMode('ride'); }
  }
  /** Position on the flight at time t; after the end the camera circles the bike slowly. */
  place(t) {
    const K = this.keys, c = this.ctx.camera; if (t >= this.end) { const p = this.ctx.player.pos, a0 = Math.atan2(K.at(-1).p.x - p.x, K.at(-1).p.z - p.z), a = a0 - (t - this.end) * .045, k = smooth((t - this.end) / 12), R = 48 - 14 * k; this.p.set(p.x + Math.sin(a) * R, p.y + 20 - 6 * k, p.z + Math.cos(a) * R); this.l.set(p.x, p.y - 4, p.z); if (t - this.end < 2.5) { const m = smooth((t - this.end) / 2.5); this.p.lerp(K.at(-1).p, 1 - m); this.l.lerp(K.at(-1).l, 1 - m); } }
    else { let i = 0; while (i < K.length - 2 && t >= K[i + 1].t) i++; const A = K[i], B = K[i + 1], h = B.t - A.t, u = (t - A.t) / h, u2 = u * u, u3 = u2 * u; for (const n of ['p', 'l']) this[n].copy(A[n]).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(A['m' + n], (u3 - 2 * u2 + u) * h).addScaledVector(B[n], 3 * u2 - 2 * u3).addScaledVector(B['m' + n], (u3 - u2) * h); const g = this.ctx.world.heightAt(this.p.x, this.p.z) + 14; if (this.p.y < g) this.p.y = g; }
    c.up.set(0, 1, 0); c.position.copy(this.p); c.lookAt(this.l); const f0 = this.fov(c.aspect), f = f0 + (60 - f0) * smooth(t / 10); if (Math.abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); }
  }
  update(dt) {
    if (!this.open) { this.t0 ??= performance.now(); const q = this.progress(), T = this.ctx.tiles; window.__boot?.set(.5 + q * .5, q > .8 ? 'Nearly there' : 'Drawing the streets'); const far = T && [...T.nodes.values()].every(n => n.lod < 2 || n.state === 3); if (T && far && (T.idle || performance.now() - this.t0 > 16000)) this.ready(); }
    if (this.run && !this.ui.calm && (this.t += dt) >= this.end && !this.landed) { this.landed = true; $('.loadline', this.root).textContent = ''; } this.place(this.t);
  }
}
