"""Rootwo geometry: every curve is an arc of |x/a|^p + |y/b|^p = 1, every straight is a line.

A glyph is a list of closed contours. A contour is [start, seg, seg, ...] where a seg is
('L', pt) or ('Q', off, pt). Contours of one glyph always come out with the same number of
points whatever the parameters are (for finite p), so any two styles can be interpolated.
"""
from math import atan, atan2, cos, floor, hypot, inf, log2, pi, radians, sin, sqrt, tan

EM = 2048                       # 2^11
X = EM / 2                      # x-height      = em / 2
CAP = EM / sqrt(2)              # cap height    = em / sqrt 2
ASC = X * 3 / 2                 # ascender      = x + x/2
DESC = -X / 2                   # descender     = -x/2       descender : x : ascender = 1 : 2 : 1


def stem_for(k):
    """Pen width: em * 2^(-k/2). k = 9 thin, 8 light, 7 regular, 6 bold, 5 black."""
    return EM * 2 ** (-k / 2)


STEM_REG = stem_for(7)


class Params:
    def __init__(self, k=7, p=2.0, sx=1.0, slab=False, mono=False, w=None, h=None,
                 x=X, cap=CAP, asc=ASC, desc=DESC, nq=None, contrast=None,
                 rel=1.0, nudge=None, lift=0.0, modulate=False, ink=None):
        self.p, self.sx, self.slab, self.mono, self.nq = p, sx, slab, mono, nq or (4 if p == 2 else 5)
        self.w = stem_for(k) if w is None else w
        n = 2 * log2(stem_for(5) / self.w)          # 0 at black, 1 bold, 2 regular ...
        self.h = self.w * 2 ** -(2 ** -(n + 1)) if h is None else h
        if contrast:
            self.h = self.w * contrast
        self.x, self.cap, self.asc, self.desc = x, cap, asc, desc
        self.rel, self.nudge, self.lift = rel, nudge, lift    # used by styles that redraw the skeleton with a new pen
        self.ink = self.w if ink is None else ink   # width of the pen that will finally be used
        self.modulate = modulate                    # rising strokes thin, falling strokes thick
        self.e = max(0.0, self.w - STEM_REG)        # a heavier pen widens the letter, never the skeleton
        self.c = 2 ** (1 / p - 1 / 2) if p < 2 else 1.0   # keeps diagonal strokes of a diamond at full weight

    def os(self, height):
        """Overshoot: pointed shapes need more, squares need none."""
        return 0.0 if self.p == inf else height / (32 * self.p)

    def inset(self, rx, ry, w=None, h=None):
        """How far the inner edge sits inside the outer one, at the side and at the top.
        For p >= 2 that is the pen itself. Towards p = 1 the sides turn into slanted lines, so the
        inset grows until the slanted stroke measures a full pen across."""
        w, h = w or self.w, h or self.h
        m = (self.c - 1) / (sqrt(2) - 1)
        L = hypot(rx, ry)
        # whatever the pen, a counter keeps at least a quarter of the letter's width and height
        return min(w + m * w * (L / ry - 1), .75 * rx), min(h + m * h * (L / rx - 1), .75 * ry)

    def W(self, v, k=1.0):
        return v * self.sx + self.e * k

    def dirw(self, dx, dy, w=None, h=None, full=False):
        """Thickness of the elliptical pen across a stroke running along (dx, dy)."""
        if self.modulate and dx * dy > 0 and not full:
            return self.h * 1.3
        w, h = w or self.w, h or self.h
        L = hypot(dx, dy)
        return hypot(w * dy / L, h * dx / L)


# ---- one quarter of a Lame curve ------------------------------------------------------------

def unit(p, nu):
    """Point of the unit curve whose normal makes angle nu with the x axis (0..pi/2)."""
    if nu <= 1e-9:
        return 1.0, 0.0
    if nu >= pi / 2 - 1e-9:
        return 0.0, 1.0
    if p == inf:
        return (1.0, tan(nu)) if nu <= pi / 4 else (1 / tan(nu), 1.0)
    if p <= 1.0001:
        s = nu / (pi / 2)
        return 1 - s, s
    r = tan(nu) ** (1 / (p - 1))
    x = (1 + r ** p) ** (-1 / p)
    return x, r * x


def nu_at_x(p, x):
    x = min(max(x, 0.0), 1.0)
    if p == inf:
        return atan2(1, x) if x < 1 else pi / 4
    if p <= 1.0001:
        return (1 - x) * pi / 2
    y = (1 - x ** p) ** (1 / p)
    return pi / 2 if x < 1e-9 else atan((y / x) ** (p - 1))


def nu_at_y(p, y):
    return pi / 2 - nu_at_x(p, y)


def crowd(p):
    """How strongly points gather near the flat ends of the curve (found by minimising the error, see tune.py)."""
    table = ((1, .15), (1.1, .25), (1.15, .4), (1.25, .6), (1.5, 1), (1.75, 1.2), (2, 1), (2.5, 2.35), (3, 2.6), (4, 2.95), (6, 3.3), (8, 3.5))
    for (a, x), (b, y) in zip(table, table[1:]):
        if a <= p <= b:
            return x + (y - x) * (p - a) / (b - a)
    return 1.0


def stations(a, b, p, n):
    """n + 1 normal angles from a to b. Even spacing is right for a circle; flatter curves need
    more points where they leave the straight."""
    m = crowd(p)
    if abs(m - 1) < 1e-9 or p <= 1.0001:
        return [a + (b - a) * i / n for i in range(n + 1)]
    q = pi / 4
    fwd = lambda t: q * t ** m if t <= 1 else 2 * q - q * (2 - t) ** m
    inv = lambda v: (max(v, 0) / q) ** (1 / m) if v <= q else 2 - (max(2 * q - v, 0) / q) ** (1 / m)
    u, w = inv(a), inv(b)
    out = [fwd(u + (w - u) * i / n) for i in range(n + 1)]
    out[0], out[-1] = a, b
    return out


def quarter(H, V, a, b, p, n, shear=0.0):
    """Arc between extreme H (vertical tangent) and extreme V (horizontal tangent).

    Runs from normal angle a to normal angle b. Returns (start, segs)."""
    ox, oy, rx, ry = V[0], H[1], H[0] - V[0], V[1] - H[1]

    def put(u):
        x, y = ox + rx * u[0], oy + ry * u[1]
        return x, y - shear * (x - ox)

    if p == inf:
        pts = [unit(p, a)]
        if (a - pi / 4) * (b - pi / 4) < -1e-9:
            pts.append((1.0, 1.0))
        pts.append(unit(p, b))
        q = [put(u) for u in pts]
        return q[0], [('L', t) for t in q[1:]]
    segs, nus = [], stations(a, b, p, n)
    for i in range(n):
        u0, u1 = unit(p, nus[i]), unit(p, nus[i + 1])
        if p <= 1.0001 or abs(nus[i + 1] - nus[i]) < 1e-7:
            c = ((u0[0] + u1[0]) / 2, (u0[1] + u1[1]) / 2)
        else:                                   # control point = where the two tangents meet
            n0, n1 = (cos(nus[i]), sin(nus[i])), (cos(nus[i + 1]), sin(nus[i + 1]))
            d0, d1 = n0[0] * u0[0] + n0[1] * u0[1], n1[0] * u1[0] + n1[1] * u1[1]
            det = n0[0] * n1[1] - n0[1] * n1[0]
            c = ((d0 * n1[1] - d1 * n0[1]) / det, (n0[0] * d1 - n1[0] * d0) / det)
        segs.append(('Q', put(c), put(u1)))
    return put(unit(p, a)), segs


def reverse(start, segs):
    pts = [start] + [s[-1] for s in segs]
    out = []
    for i in range(len(segs) - 1, -1, -1):
        s = segs[i]
        out.append(('L', pts[i]) if s[0] == 'L' else ('Q', s[1], pts[i]))
    return pts[-1], out


def mid(a, b):
    return (a[0] + b[0]) / 2, (a[1] + b[1]) / 2


def area(c):
    pts = [c[0]]
    for s in c[1:]:
        pts += list(s[1:])
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


class Glyph:
    """Collects contours (filled shapes) and the skeleton (centre lines) that produced them."""

    def __init__(self, P):
        self.P, self.contours, self.skeleton, self.rels, self.flips = P, [], [], [], []

    def add(self, contour, hole=False):
        a = area(contour)
        want_positive = not hole                 # solids counter-clockwise, holes clockwise
        flip = (a > 0) != want_positive and abs(a) > 1e-6
        self.flips.append(flip)
        if flip:
            s, segs = reverse(contour[0], contour[1:])
            contour = [s] + segs
        self.contours.append(contour)

    def bone(self, path):
        self.skeleton.append(path)
        self.rels.append(self.P.rel)

    def poly(self, *pts):
        self.add([pts[0]] + [('L', p) for p in pts[1:]] + [('L', pts[0])])

    def line(self, *pts):
        self.bone([pts[0]] + [('L', p) for p in pts[1:]])

    def rect(self, x0, y0, x1, y1, sk=None):
        self.poly((x0, y0), (x1, y0), (x1, y1), (x0, y1))
        if sk == 'v':
            self.line(((x0 + x1) / 2, y0), ((x0 + x1) / 2, y1))
        if sk == 'h':
            self.line((x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2))

    def stem(self, x, y0, y1, b='', t='', w=None, s=1.0):
        """Vertical. b / t say which sides get a slab at the bottom / top ('l', 'r', 'lr')."""
        P = self.P
        w = w or P.w
        self.rect(x, y0, x + w, y1, 'v')
        if P.slab:
            for y, sides, up in ((y0, b, 1), (y1, t, -1)):
                self.foot(x + w / 2, y, sides, up, w, s)

    def foot(self, cx, y, sides, up, w=None, s=1.0):
        P = self.P
        if not P.slab or not sides:
            return
        w = w or P.w
        L = (P.w * 0.45 + 100) * s * min(1.0, P.sx + 0.1)
        t = P.h * 0.92
        xl = cx - w / 2 - (L if 'l' in sides else 0)
        xr = cx + w / 2 + (L if 'r' in sides else 0)
        self.rect(xl, min(y, y + up * t), xr, max(y, y + up * t), 'h')

    def bar(self, x0, x1, y, h=None):
        """Horizontal, centred on y."""
        h = h or self.P.h
        self.rect(x0, y - h / 2, x1, y + h / 2, 'h')

    def ball(self, cx, cy, r, ry=None):
        P, ry = self.P, ry or r
        pts, start = [], None
        for H, V, a, b in (((cx + r, cy), (cx, cy + ry), 0, pi / 2), ((cx - r, cy), (cx, cy + ry), pi / 2, 0),
                           ((cx - r, cy), (cx, cy - ry), 0, pi / 2), ((cx + r, cy), (cx, cy - ry), pi / 2, 0)):
            s, segs = quarter(H, V, a, b, P.p, P.nq)
            start = start or s
            pts += segs
        self.add([start] + pts)
        self.bone([(cx, cy), ('L', (cx, cy + 0.01)), ('BALL', r)])

    def stroke(self, a, b, w=None, ends='n', sk=True):
        """Straight stroke from a to b on its centre line. ends: 'n' square, 'h' horizontal cut, 'v' vertical cut."""
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = hypot(dx, dy)
        d = w or self.P.dirw(dx, dy)
        n = (-dy / L, dx / L)

        def cut(e):
            v = {'h': (1, 0), 'v': (0, 1)}.get(e, n)          # direction of the cut, long enough to span d
            k = d / 2 / (v[0] * n[0] + v[1] * n[1])
            return v[0] * k, v[1] * k
        o, q = (cut(e) for e in (ends if isinstance(ends, tuple) else (ends, ends)))
        self.poly((a[0] - o[0], a[1] - o[1]), (b[0] - q[0], b[1] - q[1]),
                  (b[0] + q[0], b[1] + q[1]), (a[0] + o[0], a[1] + o[1]))
        if sk:
            self.line(a, b)

    def vee(self, x0, W, ytop, ybot, apex=None, w=None):
        """Two straight strokes meeting in a flat point at ybot. Returns the horizontal thickness."""
        P = self.P
        H, c = abs(ytop - ybot), x0 + W / 2
        a = P.w * 0.9 if apex is None else apex
        run = W / 2 - a / 2
        s = 1 if ytop > ybot else -1
        dl = P.dirw(run, -s * H) if w is None else w                  # left arm, right arm
        dr = P.dirw(run, s * H) if w is None else w
        tl, tr = (d * hypot(run, H) / H for d in (dl, dr))
        # inner edges: left x = x0 + tl + run*t, right x = x0 + W - tr - run*t; they meet at t
        t = (W - tl - tr) / (2 * run)
        self.poly((x0, ytop), (c - a / 2, ybot), (c + a / 2, ybot), (x0 + W, ytop), (x0 + W - tr, ytop),
                  (x0 + tl + run * t, ytop - s * H * t), (x0 + tl, ytop))
        self.line((x0 + tl / 2, ytop), (c, ybot), (x0 + W - tr / 2, ytop))
        self.arms = (tl, tr)
        return max(tl, tr)

    # ---- curved strokes ----------------------------------------------------------------------

    def _cuts(self, nu, mode, ro, ri, axis_o, axis_i):
        """Terminal angle for outer and inner edge. Round: the cut points at the centre.
        As p grows past 2 the cut turns to follow the grid, so a square letter ends squarely."""
        p = self.P.p
        if p <= 2 or mode == 'n':
            return nu, nu
        beta = min(1.0, (p - 2) / 2)
        horiz = nu >= radians(20)                # the stroke is running horizontally here: cut on x
        f = cos(nu) if horiz else sin(nu)
        a, b = (ro[0], ri[0]) if horiz else (ro[1], ri[1])
        cut = min(f * a, .78 * b)
        g = nu_at_x if horiz else nu_at_y
        return g(p, f + beta * (cut / a - f)), g(p, f + beta * (cut / b - f))

    def arc(self, box, a0, a1, w=None, h=None, c0=None, c1=None, pre=(), post=(), sk=True, legs=None):
        """Curved stroke inside the outer box (x0, y0, x1, y1), from angle a0 to a1 in degrees
        (0 = east, 90 = north). c0 / c1 cut the ends: None = as given, 'r' = terminal,
        ('x', X) or ('y', Y) = along a grid line. pre / post add straight pieces as (outer, inner) pairs. legs = (start, end): where a
        straight continuation of each end stops (a y for east / west ends, an x for north / south)."""
        P = self.P
        x0, y0, x1, y1 = box
        cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
        pw, ph = w or P.w, h or P.h
        w, h = P.inset(rx, ry, pw, ph)
        if legs:                                 # straight legs, joined where the inner edge reaches pen width
            v, u = (w - pw) * ry / rx, (h - ph) * rx / ry
            f = {'e': lambda y: [((x1, y), (x1 - pw, y))], 'w': lambda y: [((x0, y), (x0 + pw, y))],
                 'n': lambda x: [((x, y1), (x, y1 - ph))], 's': lambda x: [((x, y0), (x, y0 + ph))]}
            pre, post = [], []
            for spec, a, tgt in ((legs[0], a0, 'pre'), (legs[1], a1, 'post')):
                if spec is None:
                    continue
                side = 'enws'[int(round(a / 90)) % 4]
                if side in 'ew':
                    joint = cy + v * (1 if spec > cy else -1)
                else:
                    joint = cx + u * (1 if spec > cx else -1)
                pts = f[side](joint) + f[side](spec)
                if tgt == 'pre':
                    pre = pts[::-1]
                else:
                    post = pts
        ix, iy = rx - w, ry - h
        step = 1 if a1 > a0 else -1
        # split at the four extremes
        marks = [a0]
        m = (floor(a0 / 90 + 1e-9) + 1) * 90 if step > 0 else (-(floor(-a0 / 90 + 1e-9) + 1)) * 90
        while (m - a1) * step < -1e-6:
            marks.append(m)
            m += 90 * step
        marks.append(a1)
        outer, inner, so, si = [], [], None, None
        for i in range(len(marks) - 1):
            lo, hi = marks[i], marks[i + 1]
            q = int(floor(((lo + hi) / 2 % 360) / 90))
            sx, sy = (1, -1, -1, 1)[q], (1, 1, -1, -1)[q]
            to_nu = (lambda a, q=q: radians(a - 90 * floor(((lo + hi) / 2) / 90)) if q in (0, 2)
                     else pi / 2 - radians(a - 90 * floor(((lo + hi) / 2) / 90)))
            nu0, nu1 = to_nu(lo), to_nu(hi)
            o, n = [nu0, nu1], [nu0, nu1]
            for j, cut in ((0, c0 if i == 0 else None), (1, c1 if i == len(marks) - 2 else None)):
                if cut is None:
                    continue
                if cut in ('r', 'n'):
                    o[j], n[j] = self._cuts(o[j], cut, (rx, ry), (ix, iy), None, None)
                elif cut[0] == 'x':
                    o[j], n[j] = nu_at_x(P.p, abs(cut[1] - cx) / rx), nu_at_x(P.p, abs(cut[1] - cx) / ix)
                else:
                    o[j], n[j] = nu_at_y(P.p, abs(cut[1] - cy) / ry), nu_at_y(P.p, abs(cut[1] - cy) / iy)
            s, segs = quarter((cx + sx * rx, cy), (cx, cy + sy * ry), o[0], o[1], P.p, P.nq)
            so = so or s
            outer += segs
            s, segs = quarter((cx + sx * ix, cy), (cx, cy + sy * iy), n[0], n[1], P.p, P.nq)
            si = si or s
            inner += segs
        self.band(so, outer, si, inner, pre, post, sk)
        return so, outer[-1][-1], si, inner[-1][-1]

    def band(self, so, outer, si, inner, pre=(), post=(), sk=True):
        """Close the region between two parallel edges."""
        o = [('L', q[0]) for q in pre[1:]] + ([('L', so)] if pre else []) + outer + [('L', q[0]) for q in post]
        n = [('L', q[1]) for q in pre[1:]] + ([('L', si)] if pre else []) + inner + [('L', q[1]) for q in post]
        o0, n0 = (pre[0][0], pre[0][1]) if pre else (so, si)
        re, rsegs = reverse(n0, n)
        self.add([o0] + o + [('L', re)] + rsegs + [('L', o0)])
        if sk and len(o) == len(n):
            sks = [mid(o0, n0)]
            for a, b in zip(o, n):
                sks.append(('L', mid(a[1], b[1])) if a[0] == 'L' else ('Q', mid(a[1], b[1]), mid(a[2], b[2])))
            self.bone(sks)

    def ring(self, x0, y0, x1, y1, w=None, h=None):
        P = self.P
        w, h = P.inset((x1 - x0) / 2, (y1 - y0) / 2, w, h)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        loops = []
        for rx, ry in (((x1 - x0) / 2, (y1 - y0) / 2), ((x1 - x0) / 2 - w, (y1 - y0) / 2 - h)):
            start, pts = None, []
            for sx, sy, a, b in ((1, 1, 0, pi / 2), (-1, 1, pi / 2, 0), (-1, -1, 0, pi / 2), (1, -1, pi / 2, 0)):
                s, segs = quarter((cx + sx * rx, cy), (cx, cy + sy * ry), a, b, P.p, P.nq)
                start = start or s
                pts += segs
            loops.append([start] + pts)
        self.add(loops[0])
        self.add(loops[1], hole=True)
        self.bone([mid(loops[0][0], loops[1][0])] + [
            ('L', mid(a[1], b[1])) if a[0] == 'L' else ('Q', mid(a[1], b[1]), mid(a[2], b[2]))
            for a, b in zip(loops[0][1:], loops[1][1:])])

    def ess(self, x0, x1, y0, y1, w=None, h=None, cut=38, top=0.92, split=0.52):
        """S: two bowls sharing one spine. The spine is the same curve, sheared."""
        P = self.P
        w, h = (w or P.w) * P.c, (h or P.h) * P.c
        W, H, cx = x1 - x0, y1 - y0, (x0 + x1) / 2
        k = 0.0 if P.p == inf else 0.30 * (P.p - 1) if P.p < 2 else 0.30 * 2 / P.p
        ym, hs = y0 + H * split, h * (1 + 0.12 * (k / 0.30))
        ux0, ux1 = cx - W * top / 2, cx + W * top / 2
        lo, hi = ym - hs / 2, ym + hs / 2
        cu, cl = (lo + y1) / 2, (y0 + hi) / 2
        n, p = P.nq, P.p
        c = radians(cut)

        rxo, rxi = cx - ux0, cx - ux0 - w                     # upper bowl, outer / inner half widths
        lxo, lxi = x1 - cx, x1 - cx - w                       # lower bowl
        So, Si = (cx, lo), (cx, hi)                           # spine centre, lower / upper edge
        Wo, Wi = (ux0, cu + k * rxo), (ux0 + w, cu + k * rxi)
        Eo, Ei = (x1, cl - k * lxo), (x1 - w, cl - k * lxi)
        ryo = y1 - cu
        # terminals
        to, ti = self._cuts(c, 'r', (rxo, ryo), (rxi, ryo - h), None, None)
        bo, bi = self._cuts(c, 'r', (lxo, cl - y0), (lxi, cl - y0 - h), None, None)
        A, B = [], []                                          # A: outer above, inner below. B: the other edge
        sA, q = quarter((ux1, cu), (cx, y1), to, pi / 2, p, n); A += q
        A += quarter(Wo, (cx, y1), pi / 2, 0, p, n)[1]
        A += quarter((ux0, cu), So, 0, pi / 2, p, n, shear=k)[1]
        A += quarter((x1 - w, cl), So, pi / 2, 0, p, n, shear=k)[1]
        A += quarter(Ei, (cx, y0 + h), 0, pi / 2, p, n)[1]
        A += quarter((x0 + w, cl), (cx, y0 + h), pi / 2, bi, p, n)[1]
        sB, q = quarter((ux1 - w, cu), (cx, y1 - h), ti, pi / 2, p, n); B += q
        B += quarter(Wi, (cx, y1 - h), pi / 2, 0, p, n)[1]
        B += quarter((ux0 + w, cu), Si, 0, pi / 2, p, n, shear=k)[1]
        B += quarter((x1, cl), Si, pi / 2, 0, p, n, shear=k)[1]
        B += quarter(Eo, (cx, y0), 0, pi / 2, p, n)[1]
        B += quarter((x0, cl), (cx, y0), pi / 2, bo, p, n)[1]
        self.band(sA, A, sB, B)
        return cx

    # ---- symmetry ----------------------------------------------------------------------------

    def map(self, f):
        def g(c):
            return [f(c[0])] + [s if s[0] == 'BALL' else (s[0],) + tuple(f(q) for q in s[1:]) for s in c[1:]]
        neg = area([f((0, 0)), ('L', f((1, 0))), ('L', f((1, 1)))]) < 0
        out = []
        for c in self.contours:
            c = g(c)
            if neg:
                s, segs = reverse(c[0], c[1:])
                c = [s] + segs
            out.append(c)
        self.contours = out
        self.skeleton = [g(c) for c in self.skeleton]
        return self

    def turn(self, cx, cy):
        return self.map(lambda q: (2 * cx - q[0], 2 * cy - q[1]))

    def flip_x(self, cx):
        return self.map(lambda q: (2 * cx - q[0], q[1]))

    def flip_y(self, cy):
        return self.map(lambda q: (q[0], 2 * cy - q[1]))

    def shift(self, dx, dy=0):
        return self.map(lambda q: (q[0] + dx, q[1] + dy))

    def merge(self, other):
        self.contours += other.contours
        self.skeleton += other.skeleton
        self.rels += other.rels
        self.flips += other.flips
        return self

    def bounds(self):
        xs, ys = [], []
        for c in self.contours:
            xs.append(c[0][0]); ys.append(c[0][1])
            for s in c[1:]:
                xs.append(s[-1][0]); ys.append(s[-1][1])
        return (min(xs), min(ys), max(xs), max(ys)) if xs else (0, 0, 0, 0)
