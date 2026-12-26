"""Find, for each exponent p, the point spacing that keeps the drawn curve closest to the equation."""
from math import pi

import numpy as np

import geometry as g


def error(p, n, R=746):
    s, segs = g.quarter((1, 0), (0, 1), 0, pi / 2, p, n)
    t = np.linspace(0, 1, 40)[:, None]
    pts, cur = [], np.array(s)
    for _, c, e in segs:
        c, e = np.array(c), np.array(e)
        pts.append((1 - t) ** 2 * cur + 2 * t * (1 - t) * c + t * t * e)
        cur = e
    q = np.vstack(pts)
    q = q[(q[:, 0] > 1e-4) & (q[:, 1] > 1e-4)]
    f = (q ** p).sum(1)
    return (np.abs(f - 1) / (p * np.hypot(q[:, 0] ** (p - 1), q[:, 1] ** (p - 1)))).max() * R


if __name__ == '__main__':
    for n in (4, 5, 6):
        for p in (1.25, 1.5, 1.75, 2, 2.5, 3, 4, 6, 8):
            best = min((lambda m: (setattr(g, 'crowd', lambda _: m), error(p, n), m)[1:])(m) for m in np.arange(.5, 6, .05))
            print(n, p, 'm=%.2f' % best[1], 'error %.3f' % best[0])
