"""The family. One skeleton; every style changes a number or applies one operation to the same letters."""
from math import cos, hypot, inf, pi, radians, sin

import numpy as np
import pathops
from fontTools.pens.recordingPen import RecordingPen
from pathops import LineCap, LineJoin, PathOp
from shapely.affinity import translate
from shapely.geometry import Polygon
from shapely.ops import unary_union

import glyphs as G
from build import Style, base_of
from geometry import ASC, CAP, DESC, X, Params, area, reverse, stem_for
from outline import boolean, clean, flatten, to_path, union

ITALIC = 2 ** -2.5              # slope, 10.02 degrees


# ---- path operations -----------------------------------------------------------------------------

def join(paths):
    """Union of simple shapes that all wind the same way."""
    out = pathops.Path()
    for p in paths:
        out.addPath(p)
    try:
        out.simplify(fix_winding=True, keep_starting_points=False, clockwise=False)
        return out
    except pathops.PathOpsError:                # merge one at a time instead
        out = clean(paths[0])
        for p in paths[1:]:
            out = boolean(out, clean(p), PathOp.UNION)
        return out


def minus(a, b):
    return boolean(a, b, PathOp.DIFFERENCE)


def copy(p):
    q = pathops.Path()
    q.addPath(p)
    return q


def offset_in(path, d):
    """All points of the shape further than d from its edge: one level of the distance function."""
    edge = copy(path)
    edge.stroke(2 * d, LineCap.BUTT_CAP, LineJoin.MITER_JOIN, 4)
    edge.convertConicsToQuads(0.5)
    edge = clean(edge)
    return minus(path, edge)


def offset_out(path, d):
    edge = copy(path)
    edge.stroke(2 * d, LineCap.BUTT_CAP, LineJoin.MITER_JOIN, 4)
    edge.convertConicsToQuads(0.5)
    edge = clean(edge)
    return join([edge, path])


def pieces(contour):
    """(p0, p1) or (p0, c, p1) for each segment."""
    cur = contour[0]
    for s in contour[1:]:
        if s[0] == 'BALL':
            continue
        yield (cur,) + tuple(s[1:])
        cur = s[-1]


def split_quad(a, c, b, t):
    ac = (a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t)
    cb = (c[0] + (b[0] - c[0]) * t, c[1] + (b[1] - c[1]) * t)
    m = (ac[0] + (cb[0] - ac[0]) * t, ac[1] + (cb[1] - ac[1]) * t)
    return (a, ac, m), (m, cb, b)


def sweep(segs, v):
    """The area a curve covers when it slides along v. Exact: the curve is split where it runs along v."""
    out = []
    for s in segs:
        parts = [s]
        if len(s) == 3:
            a, c, b = s
            d0 = (c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]
            d1 = (b[0] - c[0]) * v[1] - (b[1] - c[1]) * v[0]
            if d0 * d1 < 0:
                parts = split_quad(a, c, b, d0 / (d0 - d1))
        for q in parts:
            q = list(q)
            w = [(p[0] + v[0], p[1] + v[1]) for p in q]
            if len(q) == 2:
                c = [q[0], ('L', q[1]), ('L', w[1]), ('L', w[0]), ('L', q[0])]
            else:
                c = [q[0], ('Q', q[1], q[2]), ('L', w[2]), ('Q', w[1], w[0]), ('L', q[0])]
            ar = area(c)
            if abs(ar) < 1:
                continue
            if ar < 0:
                st, sg = reverse(c[0], c[1:])
                c = [st] + sg
            out.append(c)
    return out


# ---- styles drawn from the skeleton with another pen ----------------------------------------------

def bones(n, base, ph, **kw):
    """The bare skeleton of a glyph, shrunk so that a pen of height ph fills the normal height."""
    eps = 2.0
    s = base.x / X
    P = Params(w=eps, h=eps, p=base.p, sx=base.sx, nq=base.nq, x=X - ph, cap=CAP - ph, asc=ASC - ph, desc=DESC,
               nudge=kw.get('nudge', 0), mono=base.mono, lift=.8125 * ph, ink=ph if kw.get('ink') is None else kw['ink'])
    P.os = lambda H: H / 64
    g = G.make(n, P)
    g.shift(0, ph / 2)
    return g


def ball_of(b):
    return next((s[1] for s in b[1:] if s[0] == 'BALL'), None)


def disc(cx, cy, r):
    k = []
    for i in range(16):
        a = i * pi / 8
        k.append((cx + r * cos(a), cy + r * sin(a)))
    c = [k[0]]
    for i in range(16):
        a = (i + .5) * pi / 8
        R = r / cos(pi / 16)
        c.append(('Q', (cx + R * cos(a), cy + R * sin(a)), k[(i + 1) % 16]))
    return c


def round_pen(g, P, n):
    """Minkowski sum of the skeleton and a disc."""
    b = bones(n, P, P.w, nudge=P.w * .55)
    out = []
    for sk, rel in zip(b.skeleton, b.rels):
        if ball_of(sk) is not None:
            c = sk[0]
            r = P.w * .62 * (rel ** .5) if n != 'bullet' else P.x * .24
            out.append(to_path([disc(c[0], max(c[1], 0) if n not in G.MARKS else c[1], r)]))
            continue
        p = pathops.Path(); pen = p.getPen()
        pen.moveTo(sk[0])
        closed = hypot(sk[0][0] - sk[-1][-1][0], sk[0][1] - sk[-1][-1][1]) < 1
        for s in sk[1:]:
            pen.lineTo(s[1]) if s[0] == 'L' else pen.qCurveTo(s[1], s[2])
        pen.closePath() if closed else pen.endPath()
        p.stroke(P.w * (rel if rel < 1 else 1), LineCap.ROUND_CAP, LineJoin.ROUND_JOIN, 4)
        p.convertConicsToQuads(0.3)
        out.append(clean(p))
    return join(out)


def nib_pen(width, thick, angle):
    """Minkowski sum of the skeleton and a flat nib held at a fixed angle."""
    a = radians(angle)
    v1 = (width * cos(a), width * sin(a))
    v2 = (-thick * sin(a), thick * cos(a))
    ph = v1[1] + v2[1]

    def f(g, P, n):
        b = bones(n, P, ph, nudge=P.w * .3, ink=v1[0])
        cs = []
        for sk, rel in zip(b.skeleton, b.rels):
            r = rel ** .6
            e1, e2 = (v1[0] * r, v1[1] * r), (v2[0] * r, v2[1] * r)
            o = (-(e1[0] + e2[0]) / 2, -(e1[1] + e2[1]) / 2)
            if ball_of(sk) is not None:
                x, y = sk[0]
                k = .78                                       # dots are the nib itself, turned square
                q = [(x + s * width * k * cos(a) / 1.4 + t * width * k * -sin(a) / 1.4,
                      y + s * width * k * sin(a) / 1.4 + t * width * k * cos(a) / 1.4) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                cs.append([q[0]] + [('L', z) for z in q[1:]] + [('L', q[0])])
                continue
            segs = [tuple((p[0] + o[0], p[1] + o[1]) for p in s) for s in pieces(sk)]
            sh = lambda v: [tuple((p[0] + v[0], p[1] + v[1]) for p in s) for s in segs]
            cs += sweep(segs, e1) + sweep(sh(e2), e1) + sweep(segs, e2) + sweep(sh(e1), e2)
            for x, y in (segs[0][0], segs[-1][-1]):
                q = [(x, y), (x + e1[0], y + e1[1]), (x + e1[0] + e2[0], y + e1[1] + e2[1]), (x + e2[0], y + e2[1])]
                cs.append([q[0]] + [('L', z) for z in q[1:]] + [('L', q[0])])
        return join([to_path([c]) for c in cs])
    return f


def beads(d, pitch):
    """Equal discs at equal steps of arc length along the skeleton."""
    def f(g, P, n):
        b = bones(n, P, d, nudge=0)
        pts = []
        items = sorted(zip(b.skeleton, b.rels), key=lambda t: -len(t[0]))
        for sk, rel in items:
            r = d / 2 * (rel ** .5)
            if ball_of(sk) is not None:
                pts.append((sk[0][0], sk[0][1], r * 1.12)); continue
            line = [sk[0]]
            for s in pieces(sk):
                if len(s) == 2:
                    line.append(s[1])
                else:
                    for i in range(1, 13):
                        t = i / 12
                        line.append(tuple((1 - t) ** 2 * s[0][k] + 2 * t * (1 - t) * s[1][k] + t * t * s[2][k] for k in (0, 1)))
            L = np.array(line)
            seg = np.hypot(*(L[1:] - L[:-1]).T)
            # corners are always beads: cut the line where it turns sharply
            stops = [0]
            for i in range(1, len(L) - 1):
                u, v = L[i] - L[i - 1], L[i + 1] - L[i]
                if np.hypot(*u) > 1 and np.hypot(*v) > 1 and np.dot(u, v) / np.hypot(*u) / np.hypot(*v) < .8:
                    stops.append(i)
            stops.append(len(L) - 1)
            acc = np.concatenate([[0], np.cumsum(seg)])
            step = pitch * (rel ** .5)
            for i, j in zip(stops, stops[1:]):
                T = acc[j] - acc[i]
                k = max(1, round(T / step))
                for m in range(k + 1):
                    s = acc[i] + T * m / k
                    pts.append((np.interp(s, acc, L[:, 0]), np.interp(s, acc, L[:, 1]), r))
        keep = []
        for x, y, r in pts:
            if all(hypot(x - a, y - c) > (r + q) * 1.0 for a, c, q in keep):
                keep.append((x, y, r))
        return to_path([disc(*k) for k in keep])
    return f


# ---- operations on the finished letter -----------------------------------------------------------

def region(path, steps=6):
    """The filled area as a shapely shape, for checking one geometry library against another."""
    out = Polygon()
    for q in sorted((Polygon(p).buffer(0) for p in flatten(path, steps)), key=lambda q: -q.area):
        out = out.symmetric_difference(q)
    return out


def from_region(shape):
    cs = []
    for q in getattr(shape, 'geoms', [shape]):
        if q.area < 400:
            continue
        for k, r in enumerate([q.exterior] + list(q.interiors)):
            pts = list(r.simplify(.4).coords)[:-1]
            c = [pts[0]] + [('L', p) for p in pts[1:]] + [('L', pts[0])]
            if (area(c) > 0) != (k == 0):
                st, sg = reverse(c[0], c[1:])
                c = [st] + sg
            cs.append(c)
    return to_path(cs)


def agreed(make, want, full, *values):
    """Boolean solvers sometimes drop a piece without saying so. Check the curved drawing against an
    independent library; where they still disagree after small changes, use that library's outline
    (straight segments, never more than 0.4 units off the curve)."""
    shape = region(full)
    for i in range(3):
        v = [x * (1 + .0025 * i) for x in values]
        try:
            p = make(*v)
        except pathops.PathOpsError:
            continue
        if region(p).symmetric_difference(want(shape, *v)).buffer(-3).area < 300:
            return p
    return from_region(want(region(full, 24), *values))


def contour_lines(d):
    """Keep every other band of the distance function, like height lines on a map."""
    def f(g, P, n):
        full = union(g.contours)

        def make(d):
            lvl = [full]
            for i in range(1, 8):
                q = offset_in(full, d * i)
                if not list(q.segments):
                    break
                lvl.append(q)
            return join([minus(lvl[i], lvl[i + 1]) if i + 1 < len(lvl) else lvl[i] for i in range(0, len(lvl), 2)])

        def want(shape, d):
            lv = [shape] + [shape.buffer(-d * i, join_style=2, mitre_limit=4) for i in range(1, 9)]
            return unary_union([lv[i].difference(lv[i + 1]) for i in range(0, 8, 2)])
        return agreed(make, want, full, d)
    return f


def holes(path):
    """Contours that bound a counter, as polygons."""
    out = []
    for poly in flatten(path):
        x, y = poly[:, 0], poly[:, 1]
        a = (x * np.roll(y, -1) - np.roll(x, -1) * y).sum() / 2
        out.append((a, poly))
    return out


def stencil(gap):
    """One vertical cut through every closed counter, so that no part can fall out."""
    def f(g, P, n):
        full = union(g.contours)
        polys, base = holes(full), base_of(n)
        cuts = []
        for a, h in polys:
            if a > 0 or abs(a) < 2500:
                continue
            xs, x0, x1, y0, y1 = h[:, 0], h[:, 0].min(), h[:, 0].max(), h[:, 1].min(), h[:, 1].max()
            c = (x0 + x1) / 2
            t = min(gap, (x1 - x0) * .8)
            e = P.w * 1.35
            m = (y0 + y1) / 2                              # letters with a heavy joint are opened on their thin side only
            lo = m if base in ('R', 'e') else y0 - e
            hi = m if base in ('A', 'four', 'Delta', 'AE') else y1 + e
            cuts.append([(c - t / 2, lo), ('L', (c + t / 2, lo)), ('L', (c + t / 2, hi)), ('L', (c - t / 2, hi)),
                         ('L', (c - t / 2, lo))])
        return minus(full, union(cuts)) if cuts else full
    return f


def solid(depth, gap, angle=-45):
    """The letter and the trail it leaves when it slides along one direction."""
    a = radians(angle)
    v = (depth * cos(a), depth * sin(a))

    def f(g, P, n):
        full = union(g.contours)
        rec = []
        pen = RecordingPen(); full.draw(pen)
        cur = start = None
        for verb, pts in pen.value:
            if verb == 'moveTo':
                cur = start = pts[0]
            elif verb == 'lineTo':
                rec.append((cur, pts[0])); cur = pts[0]
            elif verb == 'qCurveTo':
                off = list(pts[:-1])
                if pts[-1] is None:
                    m = ((off[-1][0] + off[0][0]) / 2, (off[-1][1] + off[0][1]) / 2)
                    cur = start = m
                    pts = off + [m]
                ends = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(off, off[1:])] + [pts[-1]]
                for c, e in zip(off, ends):
                    rec.append((cur, c, e)); cur = e
            elif verb == 'closePath' and start and cur != start:
                rec.append((cur, start)); cur = start

        def make(k, gap):
            u = (v[0] * k, v[1] * k)
            trail = join([to_path([c]) for c in sweep(rec, u)])
            return join([minus(trail, offset_out(full, gap)), full])

        def want(shape, k, gap):
            trail = unary_union([translate(shape, v[0] * k * i / 60, v[1] * k * i / 60) for i in range(61)])
            return trail.difference(shape.buffer(gap, join_style=2, mitre_limit=4)).union(shape)
        return agreed(make, want, full, 1.0, gap)
    return f


def harmonics(N):
    """Fourier series of each outline, cut off after N harmonics."""
    def f(g, P, n):
        full = union(g.contours)
        out = []
        for a, poly in holes(full):
            if abs(a) < 3000:
                continue
            q = np.vstack([poly, poly[:1]])
            d = np.hypot(*(q[1:] - q[:-1]).T)
            keep = np.concatenate([[True], d > 1e-6])
            q = q[keep]; d = d[d > 1e-6]
            s = np.concatenate([[0], np.cumsum(d)])
            M = 512
            t = np.arange(M) * s[-1] / M
            z = np.interp(t, s, q[:, 0]) + 1j * np.interp(t, s, q[:, 1])
            F = np.fft.fft(z)
            per = s[-1]
            K = max(2, min(N, round(per / 520)))          # shorter outlines need fewer terms for the same softness
            k = np.fft.fftfreq(M, 1 / M)
            w = np.where(np.abs(k) <= K, 1.0, 0.0) * np.exp(-(k / (K * 1.35)) ** 2 * .5)
            w[0] = 1
            nseg = 8 * K
            u = np.arange(nseg) / nseg
            idx = np.nonzero(w > 0)[0]
            def ev(u):
                return (F[idx] * w[idx] / M * np.exp(2j * pi * np.outer(u, k[idx]))).sum(1)
            def dv(u):
                return (F[idx] * w[idx] / M * 2j * pi * k[idx] * np.exp(2j * pi * np.outer(u, k[idx]))).sum(1)
            nseg *= 2
            u = np.arange(nseg) / nseg
            p, dd = ev(u), dv(u)
            c = [(p[0].real, p[0].imag)]
            for i in range(nseg):
                a0, a1, t0, t1 = p[i], p[(i + 1) % nseg], dd[i], dd[(i + 1) % nseg]
                det = t0.real * t1.imag - t0.imag * t1.real
                m = (a0 + a1) / 2
                if abs(det) > 1e-6 * abs(t0) * abs(t1):
                    e = a1 - a0
                    lam = (e.real * t1.imag - e.imag * t1.real) / det
                    mu = (e.real * t0.imag - e.imag * t0.real) / det
                    cc = a0 + lam * t0
                    if lam > 0 and mu < 0 or lam * mu < 0:
                        if abs(cc - m) < abs(a1 - a0) * 1.2:
                            m = cc
                c.append(('Q', (m.real, m.imag), (a1.real, a1.imag)))
            out.append((abs(a), a > 0, c))
        # largest first, so that a letter inside a ring survives the ring's hole
        A = pathops.Path()
        for _, solid_, c in sorted(out, key=lambda q: -q[0]):
            A = boolean(A, to_path([c]), PathOp.UNION if solid_ else PathOp.DIFFERENCE)
        return A
    return f


# ---- the list ------------------------------------------------------------------------------------

STYLES = [
    Style('Thin', 100, dict(k=9)),
    Style('Light', 300, dict(k=8)),
    Style('Regular', 400, dict(k=7)),
    Style('Bold', 700, dict(k=6)),
    Style('Black', 900, dict(k=5)),
    Style('Italic', 400, dict(k=7), slant=ITALIC),
    Style('Bold Italic', 700, dict(k=6), slant=ITALIC),
    Style('Diamond', 400, dict(k=6.6, p=1)),
    Style('Squircle', 400, dict(k=6.8, p=4)),
    Style('Square', 400, dict(k=6.6, p=inf)),
    Style('Narrow', 700, dict(k=6, p=2.5, sx=2 ** -.75)),
    Style('Mono', 400, dict(k=7.2, p=2.5), mono=1229),
    Style('Slab', 400, dict(k=6.8, slab=True)),
    Style('Contrast', 400, dict(k=6, contrast=2 ** -2.5, modulate=True), spacing_w=200),
    Style('Round', 700, dict(k=6), effect=round_pen),
    Style('Nib', 400, dict(k=6.5), effect=nib_pen(250, 44, 38)),
    Style('Contour', 900, dict(k=5.3, contrast=.8), effect=contour_lines(stem_for(5.3) / 9), spacing_w=250),
    Style('Stencil', 900, dict(k=5.5), effect=stencil(84)),
    Style('Solid', 900, dict(k=6), effect=solid(300, 40), spacing_w=200, wider=0),
    Style('Beads', 400, dict(k=7), effect=beads(128, 162), spacing_w=128),
    Style('Harmonic', 900, dict(k=5.5), effect=harmonics(18)),
]
