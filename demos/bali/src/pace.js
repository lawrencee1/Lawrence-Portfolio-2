// Keeps the ride smooth on slower devices. While you ride it measures frames per second; when they stay low it first draws a little less sharp, then a little less far.
// A step that does not help is taken back (a phone that saves battery may show 30 pictures a second whatever we do). ctx.quality.level itself never changes here.
const GOOD = 38, SPAN = 2.5, KNOBS = [[1, .82, .66], [1, .8, .65]];   // frames per second we want, seconds per measurement, factors for sharpness and distance
export class Pace {
  /** apply(sharp, far) gets the two factors. slow() is called once when nothing more can be done and it is still very slow. */
  constructor(apply, slow) { this.apply = apply; this.slow = slow; this.at = [0, 0]; this.knob = 0; this.bad = 0; this.base = 0; this.rest = 5; this.t = this.n = 0; this.fps = 0; this.done = false; }
  _set() { this.apply(KNOBS[0][this.at[0]], KNOBS[1][this.at[1]]); this.rest = this.knob ? 4 : 1; this.t = this.n = 0; }
  /** Once per frame with the real time since the last one, in seconds. riding = false in menus, on the map and during the first flight. */
  tick(dt, riding) {
    if (this.done) return; if (!riding || dt > .6) { this.t = this.n = 0; this.rest = Math.max(this.rest, 1.5); return; }
    if (this.rest > 0) { this.rest -= dt; return; } this.t += dt; if (++this.n < 5 || this.t < SPAN) return; const fps = this.fps = this.n / this.t; this.t = this.n = 0;
    if (this.base) { const helped = fps > this.base * 1.06; this.base = 0; if (!helped) { this.at[this.knob]--; this.knob++; this._set(); this.bad = 1; if (this.knob > 1) this._end(fps); return; } }
    if (fps >= GOOD) { this.bad = 0; return; } if (++this.bad < 2) return;
    if (this.at[this.knob] === KNOBS[this.knob].length - 1) { if (++this.knob > 1) return this._end(fps); }
    this.base = fps; this.at[this.knob]++; this._set();
  }
  _end(fps) { this.done = true; if (fps < 24) this.slow?.(); }
}
