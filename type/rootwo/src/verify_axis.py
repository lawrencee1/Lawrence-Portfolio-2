"""How closely does the variable font follow the equation between its drawn stops?"""
import sys

import numpy as np
from fontTools.ttLib import TTFont

f = TTFont(sys.argv[1] + '/ttf/Rootwo-Variable.ttf')


def outer(p):
    gs = f.getGlyphSet(location={'NORM': p})
    from fontTools.pens.recordingPen import RecordingPen
    pen = RecordingPen(); gs['O'].draw(pen)
    pts, cur = [], None
    t = np.linspace(0, 1, 12)[:, None]
    for v, a in pen.value:
        if v == 'moveTo':
            cur = np.array(a[0], float)
        elif v == 'lineTo':
            cur = np.array(a[0], float); pts.append(cur[None])
        elif v == 'qCurveTo':
            off = [np.array(q, float) for q in a[:-1]]
            ends = [(x + y) / 2 for x, y in zip(off, off[1:])] + [np.array(a[-1], float)]
            for c, e in zip(off, ends):
                pts.append((1 - t) ** 2 * cur + 2 * t * (1 - t) * c + t * t * e); cur = e
        elif v == 'closePath':
            break
    return np.vstack(pts)


def miss(p):
    q = outer(p)
    lo, hi = q.min(0), q.max(0)
    c, r = (lo + hi) / 2, (hi - lo) / 2
    u = np.abs(q - c) / r
    # distance to the curve measured along the ray from the centre
    k = (u ** p).sum(1) ** (1 / p)
    return (np.abs(1 - 1 / k) * np.hypot(*(q - c).T)).max()


if __name__ == '__main__':
    ps = np.round(np.concatenate([np.arange(1, 2, .05), np.arange(2, 8.01, .1)]), 2)
    e = np.array([miss(p) for p in ps])
    for a, b in ((1, 1.5), (1.5, 2), (2, 3), (3, 4), (4, 6), (6, 8)):
        m = (ps >= a) & (ps <= b)
        print(a, b, 'worst %.2f units at p = %.2f' % (e[m].max(), ps[m][e[m].argmax()]))
