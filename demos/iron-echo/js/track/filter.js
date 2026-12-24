// One tracked quantity (a direction, an angle or a distance) between camera frames and the screen.
//
// correct() runs once per camera frame. It is a One Euro style filter driven by surprise as well as
// speed: a still limb is averaged hard, and the first frame of a punch opens the filter at once.
// at() runs on every screen refresh. It carries the motion forward to "now", brakes when the limb is
// already slowing down, and hides each correction in a short critically damped blend, so the picture
// never steps when a new camera frame lands.

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smooth = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

/** Shared by all tracks: when the screen last showed a pose, and how far ahead of the camera to run. */
export class Clock {
  constructor() { this.shown = -1; this.lead = 0; this.cap = 0.11; this.still = 1; }
}

const RESET = 0.3;             // seconds without a measurement after which old motion means nothing

export class Track {
  /**
   * n: 1 for an angle or a distance, 3 for a direction or an offset. unit: keep it at length 1.
   * noise: usual frame to frame error at rest (rad or m). rest: averaging time at rest (s).
   * open: surprise, in noises, where the filter starts to open and is fully open.
   * gate: speed (per s) where prediction starts and is fully on. reach: the furthest it may predict.
   * rise, surge: how much gain in speed is carried forward, and for how long (s). brake: how hard slowing down counts.
   * settle: seconds the filter stays open after a movement. blend: time constant that hides corrections.
   * stops: do not predict past `home` when returning to it.
   * hold, ease: seconds to keep the last value when it is no longer seen, then to settle to `home`.
   */
  constructor(n, clock, { unit = true, noise, rest = 0.3, open = [1.6, 4.5], gate, reach, blend = 0.012, rise = 0.25, surge = 0, brake = 1, settle = 0.07, stops = false, hold = 0.3, ease = 0.6, home }) {
    Object.assign(this, { n, clock, unit, noise, rest, open, gate, reach, blend, rise, surge, brake, settle, stops, hold, ease });
    const make = () => new Float64Array(n);
    this.home = make(); this.home.set(home);
    this.x = make(); this.x.set(home);       // filtered value at time t
    this.v = make(); this.a = make();        // its velocity and acceleration
    this.o = make(); this.w = make();        // screen offset still to be blended away, and its velocity
    this.y = make(); this.y.set(home);       // what at() last wrote
    this.p = make(); this.y0 = make(); this.e = make();
    this.plan = null; this.led = 0;          // where it will have gone 40 and 80 ms on, as offsets, and how far that is believed
    this.t = -1;                             // seconds of the last measurement, -1 = never seen
    this.t0 = 0;                             // when the offset was taken
    this.openness = 0; this.dt = 0.033; this.tau = blend;
  }

  /** Feed a measurement z taken at t (s). noisy > 1 trusts it less. moving 0..1: other proof that it moves. */
  correct(z, t, noisy, moving) { this.remember(); this.update(z, t, noisy, moving); this.link(); }

  /** The same without the bookkeeping for continuity: call remember() before and link() after. */
  update(z, t, noisy = 1, moving = 0) {
    const { n, x, v, a, e, p, clock } = this;
    const gap = t - this.t;
    if (this.t < 0 || gap > RESET) {
      for (let i = 0; i < n; i++) { x[i] = z[i]; v[i] = a[i] = 0; }
      this.openness = 0.5; this.tau = this.t < 0 && clock.shown < 0 ? 0 : Math.max(this.blend, 0.06);
      this.t = t;
      return;
    }
    if (gap < 0.004) return;
    const dt = Math.min(gap, 0.12), noise = this.noise * noisy * (0.4 + 1.6 * clock.still);
    this.predict(dt, p, false);
    let r = 0, speed = 0;
    for (let i = 0; i < n; i++) { e[i] = z[i] - p[i]; r += e[i] * e[i]; speed += v[i] * v[i]; }
    r = Math.sqrt(r) / noise; speed = Math.sqrt(speed);
    const k = Math.max(moving, smooth(r, this.open[0], this.open[1]), smooth(speed, this.gate[1], this.gate[1] * 2.5));
    this.openness = Math.max(k, this.openness * Math.exp(-dt / this.settle));
    const g = this.openness, slow = 1 - Math.exp(-dt / (this.rest * (0.3 + 2 * clock.still)));
    const gain = slow + (0.97 - slow) * g, vGain = 0.12 + 0.83 * g;
    let len = 0;
    for (let i = 0; i < n; i++) { p[i] += e[i] * gain; len += p[i] * p[i]; }
    len = this.unit ? Math.sqrt(len) || 1 : 1;
    for (let i = 0; i < n; i++) {
      const next = p[i] / len, vel = v[i] + ((next - x[i]) / dt - v[i]) * vGain;
      a[i] += ((vel - v[i]) / dt - a[i]) * vGain;
      v[i] = vel; x[i] = next;
    }
    this.dt = dt; this.t = t; this.tau = this.blend;
  }

  /** Value h seconds after the last measurement. */
  predict(h, dst, gated = true) {
    const { n, x, v, a, led } = this;
    if (led > 0) {       // through the three known places, and no further than the last
      const q = Math.min(h / 0.04, 2), p = this.plan, one = q > 0 ? q * (2 - q) : 2 * q, two = q > 0 ? q * (q - 1) / 2 : -q / 2;
      if (led < 1) this.led = 0, this.predict(h, dst, gated), this.led = led;
      for (let i = 0; i < n; i++) { const y = x[i] + p[i] * one + p[n + i] * two; dst[i] = led < 1 ? dst[i] + (y - dst[i]) * led : y; }
      return dst;
    }
    let s = 0, along = 0;
    for (let i = 0; i < n; i++) { s += v[i] * v[i]; along += v[i] * a[i]; }
    s = Math.sqrt(s);
    if (s < 1e-6) { for (let i = 0; i < n; i++) dst[i] = x[i]; return dst; }
    along /= s;
    // v is the average over the last frame, so it describes the middle of that frame
    const now = Math.max(0, s + clamp(along * this.dt * 0.5, -0.5 * s, this.rise * s));
    let d;
    if (h > 0 && along < 0) { along *= this.brake; const stop = Math.min(h, now / -along); d = (now + 0.5 * along * stop) * stop; }
    else { const b = clamp(h, 0, this.surge); d = now * h + Math.min(along, s / this.dt) * b * (h - b / 2); }
    if (gated) d *= smooth(s, this.gate[0], this.gate[1]);
    d = this.reach * Math.tanh(d / this.reach);
    if (this.stops && d > 0 && !this.unit) {
      let to = 0, off = 0;
      for (let i = 0; i < n; i++) { const h = this.home[i] - x[i]; to += h * v[i]; off += h * h; }
      to /= s; if (to > 0.7 * Math.sqrt(off)) d = Math.min(d, to + 0.01);
    } else if (this.stops && d > 0) {
      // a limb on its way home (an arm returning to guard) stops there: do not predict past it
      let near = 0, toward = 0;
      for (let i = 0; i < n; i++) { near += x[i] * this.home[i]; toward += v[i] * this.home[i]; }
      const side = Math.sqrt(Math.max(1e-9, 1 - near * near));
      if (toward > 0.7 * s * side) d = Math.min(d, Math.acos(clamp(near, -1, 1)) + 0.03);
    }
    if (this.unit) { const c = Math.cos(d), k = Math.sin(d) / s; for (let i = 0; i < n; i++) dst[i] = x[i] * c + v[i] * k; }
    else { const k = d / s; for (let i = 0; i < n; i++) dst[i] = x[i] + v[i] * k; }
    return dst;
  }

  /** What the screen should show at `now` (s). Returns this.y. */
  at(now, dst = this.y) {
    const { n, clock, home, o, w } = this;
    if (this.t < 0) { for (let i = 0; i < n; i++) dst[i] = home[i]; }
    else {
      const age = now - this.t;
      this.predict(clamp(age + clock.lead, -0.05, clock.cap), dst);
      const f = this.fade(now);
      if (f > 0) for (let i = 0; i < n; i++) dst[i] += (home[i] - dst[i]) * f;
    }
    if (this.tau > 0) {
      const t = Math.max(0, now - this.t0), q = 1 / this.tau, k = Math.exp(-t * q);
      if (k > 1e-4) for (let i = 0; i < n; i++) dst[i] += (o[i] + (w[i] + o[i] * q) * t) * k;
    }
    if (this.unit) {
      let l = 0; for (let i = 0; i < n; i++) l += dst[i] * dst[i];
      l = Math.sqrt(l);
      if (l > 1e-3) for (let i = 0; i < n; i++) dst[i] /= l; else for (let i = 0; i < n; i++) dst[i] = home[i];
    }
    return dst;
  }

  /** Move `home` a share k of the way to the present value. */
  learnHome(k) { for (let i = 0; i < this.n; i++) this.home[i] += (this.x[i] - this.home[i]) * k; }

  /** 0 while the value is fresh, 1 when it has settled back to `home`. */
  fade(now) { return this.t < 0 ? 1 : smooth(now - this.t, this.hold, this.hold + this.ease); }

  // Continuity: remember() before a change notes what is on screen and how it moves,
  // link() after it turns the difference into an offset that dies away.
  remember() {
    const T = this.clock.shown;
    if (T < 0) return;
    this.at(T - 0.004, this.y0); this.at(T, this.y);
  }

  link() {
    const { n, o, w, y, y0, clock } = this, T = clock.shown;
    if (T < 0 || this.tau === 0) { o.fill(0); w.fill(0); this.t0 = 0; return; }
    const keep = this.tau; this.tau = 0;
    const p1 = this.at(T, this.e), p0 = this.at(T - 0.004, this.p);
    this.tau = keep;
    for (let i = 0; i < n; i++) { o[i] = y[i] - p1[i]; w[i] = (o[i] - y0[i] + p0[i]) / 0.004; }
    this.t0 = T;
  }
}
