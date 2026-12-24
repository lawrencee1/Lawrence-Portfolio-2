// How deep is each joint? The picture says exactly where a fist is, but not how far it is in front of the body:
// a guard in front of the face, a rising uppercut and a jab at the camera can look much alike. A small network
// looks at both arms at once, where they were a moment ago and how this player's own guard looks, and answers in
// arm lengths. It was trained on drawn 3D people whose true joints are known (weights in lift-weights.js).
import { NET } from './lift-weights.js';

const NOSE = 0, EAR = 7, SH = 11, EL = 13, WR = 15, INDEX = 19, HIP = 23;
export const INPUTS = 47;
const PAST = [0.045, 0.1], KEEP = 16;      // seconds back, frames kept

export class Lift {
  constructor(net = NET) {
    this.net = net; this.x = new Float64Array(INPUTS); this.out = [new Float64Array(8), new Float64Array(8)];
    this.a = new Float64Array(64); this.b = new Float64Array(64);
    this.now = [new Float64Array(4), new Float64Array(4)];
    this.ring = new Float64Array(KEEP * 9); this.old = new Float64Array(4); this.home = new Float64Array([0.12, -0.45, 0.02, 0.05]);
    this.clear();
  }
  clear() { this.n = 0; this.ready = false; }

  /** One camera frame, after the trunk is placed and before the arms are solved. `t` in seconds. */
  see(s, t) {
    const { A, body } = s, z = s.z;
    for (let k = 0; k < 2; k++) {
      const o = this.now[k], g = k ? 1 : -1, m = z / (body.u[k] + body.f[k]), q = (SH + k) * 2;
      // own outward is +x, up is +y. In the picture an unmirrored player's right hand is on the left.
      o[0] = -g * (A[(EL + k) * 2] - A[q]) * m; o[1] = -(A[(EL + k) * 2 + 1] - A[q + 1]) * m;
      o[2] = -g * (A[(WR + k) * 2] - A[q]) * m; o[3] = -(A[(WR + k) * 2 + 1] - A[q + 1]) * m;
    }
    const r = this.ring, at = (this.n % KEEP) * 9; r[at] = t; for (let i = 0; i < 4; i++) { r[at + 1 + i] = this.now[0][i]; r[at + 5 + i] = this.now[1][i]; }
    this.n++;
    for (let k = 0; k < 2; k++) { this.fill(s, k, t); if (this.net) this.run(this.out[k]); }
    this.ready = !!this.net;
  }
  /** Turn of the shoulders in the facing frame: both arms give an answer, the average is steadier. */
  get yaw() { return (this.out[1][2] - this.out[0][2]) / 2; }

  /** Where arm k was at time t, between the two frames around it. */
  past(k, t) {
    const { ring: r, old } = this, have = Math.min(this.n, KEEP); let b = -1, a = -1;
    for (let i = 0; i < have; i++) { const j = ((this.n - 1 - i) % KEEP) * 9; if (r[j] <= t) { a = j; break; } b = j; }
    if (a < 0) a = b; if (b < 0) b = a;
    const span = r[b] - r[a], w = span > 1e-6 ? Math.min(1, Math.max(0, (t - r[a]) / span)) : 0;
    for (let i = 0; i < 4; i++) old[i] = r[a + 1 + k * 4 + i] * (1 - w) + r[b + 1 + k * 4 + i] * w;
    return old;
  }

  fill(s, k, t) {
    const { x, now } = this, { A, M, V, body } = s, g = k ? -1 : 1, arm = body.u[k] + body.f[k], z = s.z; let n = 0;
    const me = now[k], ot = now[1 - k];
    for (let i = 0; i < 4; i++) x[n++] = me[i];
    for (let i = 0; i < 4; i++) x[n++] = ot[i];
    // this player's own guard
    const h = body.home[k], e = this.home;
    if (h) { x[n++] = g * h[0] / arm; x[n++] = -h[1] / arm; x[n++] = g * h[2] / arm; x[n++] = -h[3] / arm; } else for (let i = 0; i < 4; i++) x[n++] = e[i];
    // the model's own guess in three dimensions
    const v = (i, j) => { const a = i * 3, b = j * 3; x[n++] = g * (M[a] - M[b]) / arm; x[n++] = -(M[a + 1] - M[b + 1]) / arm; x[n++] = (M[a + 2] - M[b + 2]) / arm; };
    v(EL + k, SH + k); v(WR + k, EL + k); v(INDEX + k, WR + k); v(WR + 1 - k, SH + 1 - k);
    // head and shoulders against the picture
    const mx = (A[SH * 2] + A[SH * 2 + 2]) / 2, my = (A[SH * 2 + 1] + A[SH * 2 + 3]) / 2, W = z / body.W;
    x[n++] = g * (A[NOSE * 2] - mx) * W; x[n++] = -(A[NOSE * 2 + 1] - my) * W;
    x[n++] = Math.hypot(A[SH * 2] - A[SH * 2 + 2], A[SH * 2 + 1] - A[SH * 2 + 3]) * W;
    x[n++] = -g * (M[SH * 3 + 2] - M[SH * 3 + 5]) / body.W;
    x[n++] = -g * (M[EAR * 3 + 2] - M[EAR * 3 + 5]) / body.W;
    // the line of sight to the fist, for perspective
    x[n++] = g * A[(WR + k) * 2]; x[n++] = A[(WR + k) * 2 + 1];
    // the way here
    for (const d of PAST) { const p = this.past(k, t - d); for (let i = 0; i < 4; i++) x[n++] = (me[i] - p[i]) * 3; }
    for (const d of PAST) { const p = this.past(1 - k, t - d); x[n++] = (ot[2] - p[2]) * 3; x[n++] = (ot[3] - p[3]) * 3; }
    while (n < INPUTS) x[n++] = 0;
    for (let i = 0; i < INPUTS; i++) x[i] = x[i] > 3 ? 3 : x[i] < -3 ? -3 : x[i] === x[i] ? x[i] : 0;
  }

  run(out) {
    const { net, x } = this; let from = x, to = this.a;
    for (let l = 0; l < net.length; l++) {
      const { w, b } = net[l], last = l === net.length - 1, dst = last ? out : to, m = from === x ? INPUTS : net[l - 1].b.length;
      for (let i = 0; i < b.length; i++) { let v = b[i]; for (let j = 0, o = i * m; j < m; j++) v += w[o + j] * from[j]; dst[i] = last ? v : Math.tanh(v); }
      from = to; to = to === this.a ? this.b : this.a;
    }
  }
}
