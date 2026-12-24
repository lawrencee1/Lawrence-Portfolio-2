// Where a sound is: left or right, near or far. Also the generated echo of the place.
import { clamp, rng } from './dsp.js';
/** Echo of an open pavilion: a few early taps from pillars and walls, then a soft dark tail. */
export function echo(ac, secs) {
  const n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = rng(300 + c); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n, k = .55 * (1 - u) ** 2 + .06; lp += ((r() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-5.6 * u) * Math.min(1, i / (ac.sampleRate * .018)) * (1 - u); } for (const [t, a] of [[.011, .5], [.019, .42], [.031, .34], [.043, .24], [.061, .18]]) d[Math.floor((t + c * .0037) * ac.sampleRate)] += a; } return b;
}
export class Ear {
  constructor() { this.x = this.z = this.vx = this.vz = 0; this.y = 0; this.fx = 0; this.fz = 1; }
  /** Follow the rider while riding, the camera otherwise. */
  move(ctx, dt) {
    const c = ctx.camera, p = ctx.player, ride = ctx.mode === 'ride' && !ctx.fixedCam || !c, x = ride ? p.pos.x : c.position.x, z = ride ? p.pos.z : c.position.z; let fx = Math.sin(p.heading), fz = Math.cos(p.heading); this.y = ride ? p.pos.y + 1.6 : c.position.y;
    if (c?.matrixWorld) { const e = c.matrixWorld.elements, l = Math.hypot(e[8], e[10]); if (l > .2) { fx = -e[8] / l; fz = -e[10] / l; } } if (dt > 0) { const j = Math.hypot(x - this.x, z - this.z) > 40; this.vx = j ? 0 : (x - this.x) / dt; this.vz = j ? 0 : (z - this.z) / dt; } this.x = x; this.z = z; this.fx = fx; this.fz = fz;
  }
  /** { d, pan, lp, g }: distance, place left to right, brightness limit in Hz, loudness for a source heard at full level from `ref` metres. */
  hear(x, z, ref = 8) { const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz) || .01, side = (-dx * this.fz + dz * this.fx) / d, front = (dx * this.fx + dz * this.fz) / d; return { d, pan: clamp(side, -1, 1) * .85 * Math.min(1, d / 4), lp: 15000 / (1 + d / 55) * (front < 0 ? .75 : 1), g: ref / (ref + Math.max(0, d - ref)), side, front }; }
}
