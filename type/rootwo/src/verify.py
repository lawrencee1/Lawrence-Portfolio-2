"""Measure the finished font files against the rules they claim to follow."""
import glob, sys
from math import pi

import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

from geometry import CAP, X, Params, quarter
from outline import flatten, to_path
import pathops

d = sys.argv[1]
ok = True


def check(name, value, limit, unit='units of 2048'):
    global ok
    good = value <= limit
    ok &= good
    print(f"{'pass' if good else 'FAIL'}  {name}: {value:.3f} {unit} (limit {limit})")


def polys(font, ch):
    gs, name = font.getGlyphSet(), font.getBestCmap()[ord(ch)]
    p = pathops.Path(); gs[name].draw(p.getPen(glyphSet=gs))
    return flatten(p, 24)


def gap(A, B):
    """Largest distance from a point of A to the outline B, and back."""
    def one(P, Q):
        worst = 0
        segs = [(q, np.roll(q, -1, 0)) for q in Q]
        for p in P:
            for pt in p[::3]:
                best = 1e9
                for a, b in segs:
                    v = b - a
                    L = (v ** 2).sum(1); L[L == 0] = 1
                    t = np.clip(((pt - a) * v).sum(1) / L, 0, 1)
                    best = min(best, np.hypot(*(a + v * t[:, None] - pt).T).min())
                worst = max(worst, best)
        return worst
    return max(one(A, B), one(B, A))


R = TTFont(d + '/ttf/Rootwo-Regular.ttf')
# 1. o is a circle
for ch in 'oO':
    p = max(polys(R, ch), key=lambda q: np.ptp(q[:, 0]))
    c = (p.min(0) + p.max(0)) / 2
    r = np.hypot(*(p - c).T)
    check(f'"{ch}" outer edge, distance from a true circle of radius {r.mean():.1f}', np.abs(r - r.mean()).max(), 1.0)
# 2. the curves obey |x|^p + |y|^p = 1 before rounding
for p in (1, 1.5, 2, 2.5, 4, 8):
    s, segs = quarter((746, 0), (0, 746), 0, pi / 2, p, Params(p=p).nq)
    pts = np.vstack([q for q in flatten(to_path([[s] + segs + [('L', (0, 0)), ('L', s)]]), 30)])
    pts = pts[(pts[:, 0] > 1e-3) & (pts[:, 1] > 1e-3)] / 746
    f = (pts ** p).sum(1)
    grad = p * np.hypot(pts[:, 0] ** (p - 1), pts[:, 1] ** (p - 1))
    check(f'capital O curve at p = {p}, distance from the equation', (np.abs(f - 1) / grad).max() * 746, 1.0)
# 3. symmetry
def norm(ps):
    lo = np.min([p.min(0) for p in ps], 0)
    return [p - [lo[0], 0] for p in ps]
def mapped(ps, sx, sy, cy):
    return norm([np.c_[p[:, 0] * sx, (p[:, 1] - cy) * sy + cy] for p in ps])
for a, b, sx, sy, cy, t in (('b', 'd', -1, 1, 512, 'mirror'), ('b', 'p', 1, -1, 512, 'flip'), ('b', 'q', -1, -1, 512, 'half turn'),
                            ('n', 'u', -1, -1, 512, 'half turn'), ('6', '9', -1, -1, CAP / 2, 'half turn')):
    check(f'{a} to {b} by a {t}', gap(mapped(polys(R, a), sx, sy, cy), norm(polys(R, b))), 1.5)
# 4. files
files = sorted(glob.glob(d + '/ttf/*.ttf'))
base = set(R.getBestCmap())
for f in files:
    t = TTFont(f)
    cm = t.getBestCmap()
    gl = t['glyf']
    empty = [n for n in cm.values() if n not in ('space', 'uni00A0') and gl[n].numberOfContours == 0]
    w = {t['hmtx'][n][0] for n in cm.values()}
    bad = set(cm) != base or empty or min(w) <= 0 or t['OS/2'].sxHeight != 1024 or t['OS/2'].sCapHeight != 1448
    if 'Mono' in f and len(w) != 1:
        bad = True
    ok &= not bad
    if bad:
        print('FAIL', f, empty, len(cm), sorted(w)[:4])
print(f'{len(files)} files, {len(base)} characters each, all with x-height 1024 and cap height 1448')
print('ALL PASS' if ok else 'PROBLEMS')
