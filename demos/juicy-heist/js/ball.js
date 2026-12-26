// Walking maths on a ball. A place is a unit vector [x,y,z]; a direction is a unit vector lying flat on the ground there.
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix = (a, s, b, t) => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
export const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const angle = (a, b) => Math.acos(clamp(dot(a, b), -1, 1));

/** Lay a direction flat on the ground at p. */
export const flat = (p, d) => unit(mix(d, 1, p, -dot(d, p)));

/** Any direction at p, always the same one for the same p. */
export const anyDir = (p) => flat(p, Math.abs(p[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]);

/** Turn direction d at p to the left by a radians. */
export const turn = (p, d, a) => mix(d, Math.cos(a), cross(p, d), Math.sin(a));

/** Walk from p along d for a radians. Returns the new place and the same direction carried along. */
export const walk = (p, d, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return { p: unit(mix(p, c, d, s)), d: unit(mix(p, -s, d, c)) };
};

/** The direction at p that leads to q. */
export const toward = (p, q) => {
  const f = mix(q, 1, p, -dot(q, p));
  const l = Math.hypot(f[0], f[1], f[2]);
  return l < 1e-6 ? anyDir(p) : [f[0] / l, f[1] / l, f[2] / l];
};

/** Carry a direction along the shortest way from p to q. */
export const carry = (p, d, q) => {
  const a = angle(p, q);
  if (a < 1e-6) return flat(q, d);
  const t = toward(p, q);
  const side = cross(p, t);
  const t2 = walk(p, t, a).d;
  return flat(q, mix(t2, dot(d, t), side, dot(d, side)));
};

/** Signed angle from direction a to direction b, both at p. Left is positive. */
export const between = (p, a, b) => Math.atan2(dot(cross(a, b), p), dot(a, b));

/** A flat x/y sheet laid on the ball at c: `up` is the direction of +y. Lengths are world units on a ball of radius R. */
export const sheet = (c, up, R) => {
  const right = cross(up, c);
  return (x, y) => {
    const l = Math.hypot(x, y);
    if (l < 1e-9) return c.slice();
    return walk(c, mix(right, x / l, up, y / l), l / R).p;
  };
};

/** How far (radians) a look from p along d gets before it meets the round block at c with radius r (radians). */
export const reach = (p, d, c, r) => {
  const x = dot(c, p), y = dot(c, d);
  const m = Math.hypot(x, y), k = Math.cos(r) / m;
  if (k >= 1) return Infinity;
  const a = Math.atan2(y, x) - Math.acos(k);
  return a > 0 ? a : Infinity;
};

/** Small repeatable random numbers. */
export const dice = (seed) => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
