// How deep is each joint? The picture says exactly where a fist is, but not how far it is in front of the body:
// a guard in front of the face, a rising uppercut and a jab at the camera can look much alike. A small network
// looks at both arms at once, where they were a moment ago and how this player's own guard looks, and answers in
// arm lengths. It was trained on drawn 3D people whose true joints are known (weights in lift-weights.js).
// Everything it sees is turned to the line from the camera to the player's spot and mirrored to "own right arm",
// so one set of weights serves both arms, both stances and a player who stands off to the side.
import { NET } from './lift-weights.js';

const NOSE = 0, EAR = 7, SH = 11, EL = 13, WR = 15, INDEX = 19, HIP = 23;
export const INPUTS = 51;
const PAST = [0.045, 0.1], KEEP = 16;      // seconds back, frames kept
const HOME = [0.12, -0.45, 0.02, 0.05];    // a usual guard, until this player's own is known

const OUT = 13;                            // elbow and wrist depth, turn, nod, tilt, the fist's way in 40 and 80 ms, the turn in 40 and 80 ms
const root = (x) => (x > 0 ? Math.sqrt(x) : 0);

export class Lift {
  constructor(net = NET) {
    this.net = net && net[0].w.length === INPUTS * net[0].b.length && net[net.length - 1].b.length === OUT ? net : null;   // weights of another shape would only make noise
    this.x = new Float64Array(INPUTS); this.out = [new Float64Array(OUT), new Float64Array(OUT)];
    this.a = new Float64Array(192); this.b = new Float64Array(192);
    this.now = [new Float64Array(4), new Float64Array(4)];
    this.ring = new Float64Array(KEEP * 9); this.old = new Float64Array(4); this.d = new Float64Array(3);
    this.clear();
  }
  clear() { this.n = 0; this.ready = false; }

  /** One camera frame, after the trunk is placed and before the arms are solved. `t` in seconds. */
  see(s, t) {
    const { body } = s, { now, d } = this; this.cs = Math.cos(body.side); this.sn = Math.sin(body.side);
    this.far = s.z;
    for (let k = 0; k < 2; k++) {
      const o = now[k], g = k ? -1 : 1, m = this.far / (body.u[k] + body.f[k]);
      this.ray(s, SH + k); const x = d[0], y = d[1];     // own outward is +x, up is +y; in the picture an unmirrored player's right hand is on the left
      this.ray(s, EL + k); o[0] = g * (d[0] - x) * m; o[1] = (y - d[1]) * m;
      this.ray(s, WR + k); o[2] = g * (d[0] - x) * m; o[3] = (y - d[1]) * m;
    }
    const r = this.ring, at = (this.n % KEEP) * 9; r[at] = t; for (let i = 0; i < 4; i++) { r[at + 1 + i] = now[0][i]; r[at + 5 + i] = now[1][i]; }
    this.n++;
    this.ready = !!this.net;
    for (let k = 0; k < 2 && this.ready; k++) { this.fill(s, k, t); this.run(this.out[k]); }
  }
  /** Joint i in the picture, seen along the line to the player's spot. */
  ray(s, i) { const { d, cs, sn } = this, a = s.A[i * 2], q = a * sn + cs; d[0] = (a * cs - sn) / q; d[1] = s.A[i * 2 + 1] / q; }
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

  /** The model's own bone from j to i, in arm lengths: outward, up, away from the camera. */
  bone(M, i, j, g, arm, n) {
    const { x, cs, sn } = this, a = i * 3, b = j * 3, dx = M[a] - M[b], dz = M[a + 2] - M[b + 2];
    x[n] = g * (dx * cs - dz * sn) / arm; x[n + 1] = -(M[a + 1] - M[b + 1]) / arm; x[n + 2] = (dx * sn + dz * cs) / arm; return n + 3;
  }

  fill(s, k, t) {
    const { x, now, d, cs, sn, far } = this, { A, M, V, body } = s, g = k ? -1 : 1, arm = body.u[k] + body.f[k], me = now[k], ot = now[1 - k]; let n = 0;
    for (let i = 0; i < 4; i++) x[n++] = me[i];
    for (let i = 0; i < 4; i++) x[n++] = ot[i];
    // this player's own guard
    const h = body.home[k];
    for (let i = 0; i < 4; i++) x[n++] = h ? (i & 1 ? -1 : g) * h[i] / arm : HOME[i];
    // the model's own guess in three dimensions
    n = this.bone(M, EL + k, SH + k, g, arm, n); n = this.bone(M, WR + k, EL + k, g, arm, n); n = this.bone(M, INDEX + k, WR + k, g, arm, n); n = this.bone(M, WR + 1 - k, SH + 1 - k, g, arm, n);
    // head and shoulders against the picture
    const W = far / body.W; this.ray(s, SH); const ax = d[0], ay = d[1]; this.ray(s, SH + 1); const bx = d[0], by = d[1]; this.ray(s, NOSE);
    x[n++] = g * (d[0] - (ax + bx) / 2) * W; x[n++] = -(d[1] - (ay + by) / 2) * W;
    x[n++] = Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)) * W;
    x[n++] = -g * ((M[SH * 3] - M[SH * 3 + 3]) * sn + (M[SH * 3 + 2] - M[SH * 3 + 5]) * cs) / body.W;
    x[n++] = -g * ((M[EAR * 3] - M[EAR * 3 + 3]) * sn + (M[EAR * 3 + 2] - M[EAR * 3 + 5]) * cs) / body.W;
    // the line of sight to the fist and how near the player is, for perspective
    this.ray(s, WR + k); const wx = d[0], wy = d[1]; x[n++] = g * wx; x[n++] = wy; x[n++] = arm / far * 3 - 1;
    // the hand
    this.ray(s, INDEX + k); x[n++] = g * (d[0] - wx) * far / arm; x[n++] = -(d[1] - wy) * far / arm;
    // how much depth is left over for each bone: one that looks short points at the camera or away from it
    const lu = body.u[k] / arm, lf = body.f[k] / arm, ux = me[0], uy = me[1], fx = me[2] - ux, fy = me[3] - uy;
    x[n++] = root(lu * lu - ux * ux - uy * uy); x[n++] = root(lf * lf - fx * fx - fy * fy); x[n++] = root(1 - me[2] * me[2] - me[3] * me[3]);
    // how sure the model is
    x[n++] = V[EL + k] - 1; x[n++] = V[WR + k] - 1;
    // the way here
    for (let j = 0; j < PAST.length; j++) { const p = this.past(k, t - PAST[j]); for (let i = 0; i < 4; i++) x[n++] = (me[i] - p[i]) * 3; }
    for (let j = 0; j < PAST.length; j++) { const p = this.past(1 - k, t - PAST[j]); x[n++] = (ot[2] - p[2]) * 3; x[n++] = (ot[3] - p[3]) * 3; }
    // nothing seen in training was further out, and a broken landmark must not spread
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
