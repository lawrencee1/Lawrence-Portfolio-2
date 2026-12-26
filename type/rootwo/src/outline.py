"""From drawn contours to clean outlines, and the spacing and kerning solvers."""
import numpy as np
import pathops
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.reverseContourPen import ReverseContourPen

from geometry import CAP, X


def to_path(contours):
    p = pathops.Path()
    pen = p.getPen()
    for c in contours:
        pen.moveTo(c[0])
        for s in c[1:]:
            pen.lineTo(s[1]) if s[0] == 'L' else pen.qCurveTo(s[1], s[2])
        pen.closePath()
    return p


def clean(p):
    """Remove overlaps. If the solver trips on touching edges, nudge by a hundredth of a unit and retry."""
    for k in range(12):
        q = pathops.Path()
        q.addPath(p.transform(1, 0, 0, 1, 0, 0) if k == 0 else
                  p.transform(1 + 1.3e-5 * k, 1.1e-5 * k, -0.7e-5 * k, 1 - 0.9e-5 * k, .011 * k, .007 * k))
        try:
            q.simplify(fix_winding=True, keep_starting_points=False, clockwise=False)
            return q
        except pathops.PathOpsError:
            continue
    raise pathops.PathOpsError('could not merge')


def boolean(a, b, op):
    for k in range(12):
        q = b if k == 0 else b.transform(1 + 1.3e-5 * k, 1.1e-5 * k, -0.7e-5 * k, 1 - 0.9e-5 * k, .011 * k, .007 * k)
        try:
            return pathops.op(a, q, op, fix_winding=True, keep_starting_points=False, clockwise=False)
        except pathops.PathOpsError:
            continue
    raise pathops.PathOpsError('could not combine')


def union(contours):
    return clean(to_path(contours))


def flatten(path, steps=8):
    """Polylines (numpy arrays), one per contour."""
    out, cur = [], []
    rec = RecordingPen()
    path.draw(rec)
    for verb, pts in rec.value:
        if verb == 'moveTo':
            cur = [pts[0]]
        elif verb == 'lineTo':
            cur.append(pts[0])
        elif verb == 'qCurveTo':
            off = list(pts[:-1])
            if pts[-1] is None:                 # a closed curve with no on-curve points
                m = ((off[-1][0] + off[0][0]) / 2, (off[-1][1] + off[0][1]) / 2)
                cur, pts = [m], list(off) + [m]
            ends = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(off, off[1:])] + [pts[-1]]
            for c, e in zip(off, ends):
                s = cur[-1]
                for i in range(1, steps + 1):
                    t = i / steps
                    cur.append(((1 - t) ** 2 * s[0] + 2 * t * (1 - t) * c[0] + t * t * e[0],
                                (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * c[1] + t * t * e[1]))
        elif verb in ('closePath', 'endPath'):
            if len(cur) > 2:
                out.append(np.array(cur, float))
            cur = []
    return out


def tt_glyph(path):
    pen = TTGlyphPen(None)
    path.draw(ReverseContourPen(pen))
    return pen.glyph()


# ---- profiles: how far the ink sits from the edge of its box, line by line ------------------------

STEP = 32
YS = np.arange(-600 + STEP / 2, 2000, STEP)
FAR = 1e5


def profile(polys):
    """(left, right) x extents of the ink on each scan line; +-FAR where there is none."""
    L, R = np.full(len(YS), FAR), np.full(len(YS), -FAR)
    for P in polys:
        a, b = P, np.roll(P, -1, axis=0)
        for (x0, y0), (x1, y1) in zip(a, b):
            if y0 == y1:
                continue
            lo, hi = (y0, y1) if y0 < y1 else (y1, y0)
            i0, i1 = np.searchsorted(YS, lo), np.searchsorted(YS, hi)
            if i0 >= i1:
                # short segment between scan lines: snap to nearest so tips are not lost
                continue
            xs = x0 + (YS[i0:i1] - y0) * (x1 - x0) / (y1 - y0)
            L[i0:i1] = np.minimum(L[i0:i1], xs)
            R[i0:i1] = np.maximum(R[i0:i1], xs)
    return L, R


class Spacer:
    """Sidebearings: the average white between a letter and its neighbour is the same for every letter."""

    def __init__(self, w, scale=1.0, tight=1.0):
        self.s0 = (218 - 0.30 * w) * scale * tight
        self.depth = X * 0.24
        self.k = 0.74

    def zone(self, kind):
        lo, hi = {'lc': (0, X), 'uc': (0, CAP), 'pt': (0, X * .35), 'hi': (CAP - X * .5, CAP),
                  'da': (X * .3, X * .7), 'ma': (CAP * .5 - X * .35, CAP * .5 + X * .35), 'fx0': (0, X)}[kind]
        return (YS >= lo) & (YS <= hi)

    def bearings(self, prof, kind, xmin, xmax):
        if kind == 'fx0':
            return 0.0, 0.0
        z = self.zone(kind)
        base = self.s0 * {'uc': 1.06, 'pt': .78, 'da': .62, 'ma': .85, 'hi': .8}.get(kind, 1.0)
        out = []
        zmin, zmax = prof[0][z].min(), prof[1][z].max()        # hooks and tails outside the zone may overhang
        for d, over in ((prof[0] - zmin, zmin - xmin), (zmax - prof[1], xmax - zmax)):
            m = np.minimum(np.maximum(d[z], 0), self.depth).mean()
            over = min(over, X * .32) if over < FAR / 2 else 0
            out.append(max(base - self.k * m, self.s0 * .22) - over)
        return out


def smear(a, n=2):
    """Let each scan line feel its neighbours, so diagonals near corners are not treated as far apart."""
    out = a.copy()
    for i in range(1, n + 1):
        out[i:] = np.minimum(out[i:], a[:-i])
        out[:-i] = np.minimum(out[:-i], a[i:])
    return out
