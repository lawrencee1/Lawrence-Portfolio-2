"""The letters. Each function draws one glyph from the numbers in Params; no outline is hand-placed."""
from math import cos, hypot, inf, pi, radians, sin, sqrt

from geometry import Glyph, Params, nu_at_x, quarter, unit

R2 = sqrt(2)
REG = {}                         # name -> (function, unicode, kind)


def glyph(name, uni=None, kind='lc'):
    def deco(f):
        REG[name] = (f, uni, kind)
        return f
    return deco


def draw(name, P):
    g = Glyph(P)
    REG[name][0](g, P)
    return g


# ---- lowercase -----------------------------------------------------------------------------------

def D(P):
    """Width of the round bowl. At regular weight and lighter this makes o a true circle."""
    return P.W(P.x + 2 * P.x / 64)


def nudge(P):
    """How far an arch starts behind its stem, so the join never clogs."""
    return P.w * (P.c - 0.5) if P.nudge is None else P.nudge


def arch(g, P, x0, W, foot='lr', y0=0, s=1.0):
    a = nudge(P)
    rx = (W + a) / 2
    ry = min(rx, (P.x * 2 ** -0.25 + P.w * .5) / 2 + P.e * 0.35, P.x * 0.62)
    top = P.x + P.os(P.x)
    g.arc((x0 - a, top - 2 * ry, x0 + W, top), 150, 0, c0=('x', x0 + P.w * 0.02), legs=(None, y0))
    if P.slab:
        g.foot(x0 + W - P.w / 2, y0, foot, 1, s=s)


def lean(P, a):
    """Pointed letters need a longer arm before the cut than round ones."""
    return a * (1 - .45 * (P.c - 1) / (R2 - 1))


def nW(P):
    return P.W(P.x * 2 ** -0.25)


@glyph('n', 0x6E)
def _(g, P):
    g.stem(0, 0, P.x, 'lr', 'l')
    arch(g, P, 0, nW(P))


@glyph('h', 0x68)
def _(g, P):
    g.stem(0, 0, P.asc, 'lr', 'l')
    arch(g, P, 0, nW(P))


@glyph('u', 0x75)
def _(g, P):
    g.stem(0, 0, P.x, 'r' if P.slab else '', 'l')
    arch(g, P, 0, nW(P), foot='r')
    g.turn(nW(P) / 2, P.x / 2)


@glyph('m', 0x6D)
def _(g, P):
    W = P.W(P.x * 0.78, 0.85)
    g.stem(0, 0, P.x, 'lr', 'l', s=.7)
    arch(g, P, 0, W, s=.55)
    arch(g, P, W - P.w, W, s=.7)


@glyph('r', 0x72)
def _(g, P):
    W = P.W(P.x * 0.74)
    a = nudge(P)
    rx = (W + a) / 2
    ry = min(rx, P.x * .5)
    top = P.x + P.os(P.x)
    g.stem(0, 0, P.x, 'lr', 'l', s=1.3 if P.mono else 1)
    g.arc((-a, top - 2 * ry, W, top), 150, lean(P, 48), c0=('x', P.w * 0.02), c1='r')


def bowl_stem(g, P):
    """b, d, p and q are this one drawing, mirrored and turned."""
    o = P.os(P.x)
    g.stem(0, 0, P.asc)
    g.ring(0, -o, D(P), P.x + o)


@glyph('b', 0x62)
def _(g, P):
    bowl_stem(g, P)
    g.foot(P.w / 2, P.asc, 'l', -1)
    g.foot(P.w / 2, 0, 'l', 1)


@glyph('d', 0x64)
def _(g, P):
    bowl_stem(g, P)
    g.flip_x(D(P) / 2)
    g.foot(D(P) - P.w / 2, P.asc, 'l', -1)
    g.foot(D(P) - P.w / 2, 0, 'r', 1)


@glyph('p', 0x70)
def _(g, P):
    bowl_stem(g, P)
    g.flip_y(P.x / 2)
    g.foot(P.w / 2, P.x, 'l', -1)
    g.foot(P.w / 2, P.desc, 'lr', 1)


@glyph('q', 0x71)
def _(g, P):
    bowl_stem(g, P)
    g.turn(D(P) / 2, P.x / 2)
    g.foot(D(P) - P.w / 2, P.x, 'r', -1)
    g.foot(D(P) - P.w / 2, P.desc, 'lr', 1)


@glyph('a', 0x61)
def _(g, P):
    o, W = P.os(P.x), D(P)
    g.ring(0, -o, W, P.x + o)
    g.stem(W - P.w, 0, P.x, 'r', 'r')


@glyph('o', 0x6F)
def _(g, P):
    o = P.os(P.x)
    g.ring(0, -o, D(P), P.x + o)


@glyph('c', 0x63)
def _(g, P):
    o = P.os(P.x)
    g.arc((0, -o, D(P), P.x + o), 45, 315, c0='r', c1='r')


@glyph('e', 0x65)
def _(g, P):
    o, W, y = P.os(P.x), D(P), P.x / 2
    g.arc((0, -o, W, P.x + o), -8, 318, c0=('y', y - P.h / 2), c1='r')
    g.bar(P.w * .5, W - P.w * .62 * P.c, y)


@glyph('g', 0x67)
def _(g, P):
    o, W = P.os(P.x), D(P)
    g.ring(0, -o, W, P.x + o)
    # the hook is the same circle, moved down by exactly half an x-height
    g.arc((0, -o - P.x / 2, W, P.x / 2 + o), 0, -135, c1='r', legs=(P.x, None))
    g.foot(W - P.w / 2, P.x, 'r', -1)


def hookr(P):
    return P.W(P.x * .147, .25) + P.w * (1 + 1.1 * (P.c - 1) / (R2 - 1))


@glyph('f', 0x66)
def _(g, P):
    r, top = hookr(P), P.asc + P.os(P.x) * .7
    if P.mono:
        r = P.W(P.x * .3) + P.w * .5
    ry = min(r, P.x * .45)
    g.arc((0, top - 2 * ry, 2 * r, top), 180, lean(P, 58), c1='r', legs=(0, None))
    g.foot(P.w / 2, 0, 'lr', 1, s=1.3 if P.mono else 1)
    g.bar(-P.W(P.x * .19, .1), r * 1.5, P.x - P.h / 2)


@glyph('t', 0x74)
def _(g, P):
    r = hookr(P)
    if P.mono:
        r = P.W(P.x * .3) + P.w * .5
    ry, bot = min(r, P.x * .45), -P.os(P.x)
    g.arc((0, bot, 2 * r, bot + 2 * ry), 180, 360 - lean(P, 58), c1='r', legs=(P.x * 1.25 + P.e * .3, None))
    g.bar(-P.W(P.x * .19, .1), r * 1.55, P.x - P.h / 2)


def dot_r(P):
    return (P.w * 1.22 + 6) / 2 * (P.c ** 1.3)


def tittle(g, P, cx):
    g.ball(cx, P.x * 1.3125 + P.lift, dot_r(P))


@glyph('dotlessi', 0x131)
def _(g, P):
    if P.mono:
        W = P.W(P.x * .82)
        g.rect(0, 0, W, P.h, 'h')
        g.rect(W / 2 - P.w / 2, 0, W / 2 + P.w / 2, P.x, 'v')
        g.rect(W * .06, P.x - P.h, W / 2, P.x, 'h')
    else:
        g.stem(0, 0, P.x, 'lr', 'l')


@glyph('i', 0x69)
def _(g, P):
    REG['dotlessi'][0](g, P)
    tittle(g, P, P.W(P.x * .82) / 2 if P.mono else P.w / 2)


@glyph('l', 0x6C)
def _(g, P):
    if P.mono:
        W = P.W(P.x * .82)
        g.rect(0, 0, W, P.h, 'h')
        g.rect(W / 2 - P.w / 2, 0, W / 2 + P.w / 2, P.asc, 'v')
        g.rect(W * .06, P.asc - P.h, W / 2, P.asc, 'h')
    else:
        g.stem(0, 0, P.asc, 'lr', 'l')


@glyph('dotlessj', 0x237)
def _(g, P):
    r = hookr(P)
    if P.mono:
        r = P.W(P.x * .32) + P.w * .5
    ry, bot = min(r, P.x * .45), P.desc - P.os(P.x)
    g.arc((P.w - 2 * r, bot, P.w, bot + 2 * ry), 0, lean(P, 58) - 180, c1='r', legs=(P.x, None))
    if P.mono:
        g.rect(P.w * .5 - P.W(P.x * .38), P.x - P.h, P.w * .5, P.x, 'h')
    g.foot(P.w / 2, P.x, 'l', -1)


@glyph('j', 0x6A)
def _(g, P):
    REG['dotlessj'][0](g, P)
    tittle(g, P, P.w / 2)


def kay(g, P, top, H, W):
    """A stem and two arms that leave its middle at mirror angles."""
    w = P.w
    g.stem(0, 0, top, 'lr', 'l')
    dx, dy = W - w * .5, H / 2
    for y, s in ((H, 1), (0, -1)):
        tx = P.dirw(dx * .8, s * dy) * hypot(dx * .8, dy) / dy
        x1 = W - tx / 2
        g.stroke((w * .5, H / 2), (x1, y), w=P.dirw(x1 - w * .5, s * dy), ends=('v', 'h'))
        g.foot(x1, y, 'lr', -s, w=tx, s=.7)


@glyph('k', 0x6B)
def _(g, P):
    kay(g, P, P.asc, P.x, P.W(P.x * .84, 1.2))


@glyph('s', 0x73)
def _(g, P):
    o = P.os(P.x)
    g.ess(0, P.W(P.x * .72), -o, P.x + o)


@glyph('v', 0x76)
def _(g, P):
    W = P.W(P.x * .93, 1.3)
    g.vee(0, W, P.x, 0)
    tl, tr = g.arms
    g.foot(tl / 2, P.x, 'lr', -1, w=tl, s=.75)
    g.foot(W - tr / 2, P.x, 'lr', -1, w=tr, s=.75)


@glyph('w', 0x77)
def _(g, P):
    W = P.W(P.x * .80, 1.0 if not P.mono else 0)
    tx = g.vee(0, W, P.x, 0)
    s = W - tx
    g.vee(s, W, P.x, 0)
    tl, tr = g.arms
    g.foot(tl / 2, P.x, 'lr', -1, w=tl, s=.75)
    g.foot(s + W - tr / 2, P.x, 'lr', -1, w=tr, s=.75)


@glyph('x', 0x78)
def _(g, P):
    cross(g, P, P.W(P.x * .88, 1.4), P.x)


def cross(g, P, W, H):
    for s in (-1, 1):
        d = P.dirw(W * .8, s * H)
        tx = d * hypot(W * .8, H) / H
        a, b = (tx / 2, W - tx / 2) if s < 0 else (W - tx / 2, tx / 2)
        g.stroke((a, H), (b, 0), ends='h')
        g.foot(a, H, 'lr', -1, w=tx, s=.7)
        g.foot(b, 0, 'lr', 1, w=tx, s=.7)


@glyph('y', 0x79)
def _(g, P):
    W = P.W(P.x * .93, 1.3)
    run = (W - P.w) / 2
    a = P.dirw(run, P.x) * hypot(run, P.x) / P.x        # the point of the v is as wide as the tail that leaves it
    g.vee(0, W, P.x, 0, apex=a)
    tl, tr = g.arms
    slope = (W - a) / 2 / P.x
    d = P.dirw(slope, 1)
    c = W / 2 + a / 2 - tr / 2
    end = (c + slope * P.desc, P.desc)
    g.stroke((c + slope * P.h * .5, P.h * .5), end, w=d, ends='h')
    g.foot(tl / 2, P.x, 'lr', -1, w=tl, s=.75)
    g.foot(W - tr / 2, P.x, 'lr', -1, w=tr, s=.75)
    g.foot(end[0], P.desc, 'lr', 1, w=tr, s=.75)


def zed(g, P, W, H):
    h = P.h
    dx, dy = W * .78, H - 2 * h
    tx = P.dirw(dx, dy, full=True) * hypot(dx, dy) / dy
    g.poly((0, 0), (W, 0), (W, h), (tx, h), (W, H - h), (W, H), (0, H), (0, H - h), (W - tx, H - h), (0, h))
    g.line((0, H - h / 2), (W - tx / 2, H - h / 2), (tx / 2, h / 2), (W, h / 2))


@glyph('z', 0x7A)
def _(g, P):
    zed(g, P, P.W(P.x * .78, 1.0), P.x)


# ---- capitals ------------------------------------------------------------------------------------
# Widths come from one ladder: cap height times 2^0, 2^(-1/4), 2^(-1/2), 2^(-3/4).

def cw(P, q, k=1.0):
    return P.W(P.cap * 2 ** (-q / 4), k)


def Dc(P):
    return P.W(P.cap + 2 * P.cap / 64)


def midline(P):
    return P.cap * (1 / 2 + 1 / 64)


@glyph('A', 0x41, 'uc')
def _(g, P):
    W = cw(P, 1, 1.5)
    a = P.w * .95
    g.vee(0, W, 0, P.cap, apex=a)
    y = P.cap * (1 - 1 / R2)
    tl, tr = g.arms
    x = (W / 2 - a / 2) * y / P.cap
    g.bar(x + tl * .5, W - x - tr * .5, y)
    g.foot(tl / 2, 0, 'lr', 1, w=tl, s=.75)
    g.foot(W - tr / 2, 0, 'lr', 1, w=tr, s=.75)


def dee(g, P, W, y0, y1, x0=0.0, rx=None):
    """Half a round letter on a stem."""
    ry = (y1 - y0) / 2
    rx = rx or ry
    rx = min(rx, W - P.w * 1.05)
    xs = W - rx
    g.arc((xs - rx, y0, W, y1), -90, 90, legs=(x0 + 1, x0 + 1))


@glyph('B', 0x42, 'uc')
def _(g, P):
    W, m, h = cw(P, 3, 1.25), midline(P), P.h * P.c
    g.stem(0, 0, P.cap, 'l', 'l')
    dee(g, P, W * .92, m - h / 2, P.cap)
    dee(g, P, W, 0, m + h / 2)


@glyph('C', 0x43, 'uc')
def _(g, P):
    o = P.os(P.cap)
    g.arc((0, -o, Dc(P), P.cap + o), 45, 315, c0='r', c1='r')


@glyph('D', 0x44, 'uc')
def _(g, P):
    g.stem(0, 0, P.cap, 'l', 'l')
    dee(g, P, cw(P, 1), 0, P.cap)


@glyph('E', 0x45, 'uc')
def _(g, P):
    W = cw(P, 3, .7)
    g.stem(0, 0, P.cap, 'l', 'l')
    g.bar(P.w * .5, W, P.h / 2)
    g.bar(P.w * .5, W, P.cap - P.h / 2)
    g.bar(P.w * .5, W * .92, midline(P))


@glyph('F', 0x46, 'uc')
def _(g, P):
    W = cw(P, 3, .7) * .96
    g.stem(0, 0, P.cap, 'lr', 'l')
    g.bar(P.w * .5, W, P.cap - P.h / 2)
    g.bar(P.w * .5, W * .92, midline(P) - P.h * .3)


@glyph('G', 0x47, 'uc')
def _(g, P):
    o, W, y = P.os(P.cap), Dc(P), P.cap / 2
    g.arc((0, -o, W, P.cap + o), 45, 368, c0='r', c1=('y', y + P.h / 2))
    g.bar(W * .54, W - P.w * .62 * P.c, y)


@glyph('H', 0x48, 'uc')
def _(g, P):
    W = cw(P, 2)
    g.stem(0, 0, P.cap, 'lr', 'lr')
    g.stem(W - P.w, 0, P.cap, 'lr', 'lr')
    g.bar(P.w * .5, W - P.w * .5, midline(P))


@glyph('I', 0x49, 'uc')
def _(g, P):
    if P.mono:
        W = P.W(P.x * .82)
        g.rect(0, 0, W, P.h, 'h')
        g.rect(0, P.cap - P.h, W, P.cap, 'h')
        g.rect(W / 2 - P.w / 2, 0, W / 2 + P.w / 2, P.cap, 'v')
    else:
        g.stem(0, 0, P.cap, 'lr', 'lr')


@glyph('J', 0x4A, 'uc')
def _(g, P):
    W = P.W(P.cap * .5, .8)
    r, o = W * .56, P.os(P.cap)
    g.arc((W - 2 * r, -o, W, 2 * r - o), 0, -135, c1='r', legs=(P.cap, None))
    g.foot(W - P.w / 2, P.cap, 'lr', -1)


@glyph('K', 0x4B, 'uc')
def _(g, P):
    kay(g, P, P.cap, P.cap, cw(P, 2, 1.3))


@glyph('L', 0x4C, 'uc')
def _(g, P):
    g.stem(0, 0, P.cap, 'l', 'lr')
    g.bar(P.w * .5, cw(P, 3, .7) * .94, P.h / 2)


@glyph('M', 0x4D, 'uc')
def _(g, P):
    W = cw(P, .5, 1.7)
    g.stem(0, 0, P.cap, 'lr', 'l', s=.8, w=P.h * 1.3 if P.modulate else None)
    g.stem(W - P.w, 0, P.cap, 'lr', 'r', s=.8)
    g.vee(0, W, P.cap, P.cap * (1 - 1 / R2) - P.e * .2, apex=P.w * .8)


@glyph('N', 0x4E, 'uc')
def _(g, P):
    W = cw(P, 1.75, 1.2)
    u = P.h * 1.3 if P.modulate else P.w
    g.stem(0, 0, P.cap, 'lr', 'l', w=u)
    g.stem(W - u, 0, P.cap, '', 'lr', w=u)
    d = P.dirw(W * .8, -P.cap)
    tx = d * hypot(W * .8, P.cap) / P.cap
    g.stroke((tx / 2, P.cap), (W - tx / 2, 0), ends='h')


@glyph('O', 0x4F, 'uc')
def _(g, P):
    o = P.os(P.cap)
    g.ring(0, -o, Dc(P), P.cap + o)


@glyph('P', 0x50, 'uc')
def _(g, P):
    g.stem(0, 0, P.cap, 'lr', 'l')
    dee(g, P, cw(P, 3, 1.25), P.cap * (1 - 2 ** -.75), P.cap)


@glyph('Q', 0x51, 'uc')
def _(g, P):
    o, W = P.os(P.cap), Dc(P)
    g.ring(0, -o, W, P.cap + o)
    c, r, q = (W / 2, P.cap / 2), P.cap / 2, W / 2
    k = 1 / R2                                         # the tail runs along the 315 degree radius
    a, b = (.34, 1.16) if P.p <= 2 else (.45, 1.42 if P.p > 6 else 1.3)
    g.stroke((c[0] + q * a * k, c[1] - r * a * k), (c[0] + q * b * k, c[1] - r * b * k))


@glyph('R', 0x52, 'uc')
def _(g, P):
    W = cw(P, 3, 1.3)
    y = P.cap * (1 - 2 ** -.75)
    g.stem(0, 0, P.cap, 'lr', 'l')
    dee(g, P, W * .98, y, P.cap)
    x0, W = P.w * .5 + (W - P.w) * .32, W * 1.04
    dx = W - x0
    tx = P.dirw(dx * .75, -y) * hypot(dx * .75, y) / y
    g.stroke((x0, y + P.h * .7), (W - tx / 2, 0), ends='h', w=P.dirw(W - tx / 2 - x0, -y))
    g.foot(W - tx / 2, 0, 'lr', 1, w=tx, s=.7)


@glyph('S', 0x53, 'uc')
def _(g, P):
    o = P.os(P.cap)
    g.ess(0, cw(P, 3) * 1.02, -o, P.cap + o)


@glyph('T', 0x54, 'uc')
def _(g, P):
    W = cw(P, 2, .8)
    g.bar(0, W, P.cap - P.h / 2)
    g.stem(W / 2 - P.w / 2, 0, P.cap - P.h * .5, 'lr')


@glyph('U', 0x55, 'uc')
def _(g, P):
    W, o = cw(P, 2), P.os(P.cap)
    r = W / 2
    ry = min(r, P.cap * .42)
    g.arc((0, -o, W, 2 * ry - o), 180, 360, legs=(P.cap, P.cap))
    g.foot(P.w / 2, P.cap, 'lr', -1)
    g.foot(W - P.w / 2, P.cap, 'lr', -1)


@glyph('V', 0x56, 'uc')
def _(g, P):
    W = cw(P, 1, 1.5)
    g.vee(0, W, P.cap, 0, apex=P.w * .95)
    tl, tr = g.arms
    g.foot(tl / 2, P.cap, 'lr', -1, w=tl, s=.75)
    g.foot(W - tr / 2, P.cap, 'lr', -1, w=tr, s=.75)


@glyph('W', 0x57, 'uc')
def _(g, P):
    W = P.W(P.cap * .74, 1.2 if not P.mono else 0)
    tx = g.vee(0, W, P.cap, 0)
    g.vee(W - tx, W, P.cap, 0)
    tl, tr = g.arms
    g.foot(tl / 2, P.cap, 'lr', -1, w=tl, s=.75)
    g.foot(2 * W - tx - tr / 2, P.cap, 'lr', -1, w=tr, s=.75)


@glyph('X', 0x58, 'uc')
def _(g, P):
    cross(g, P, cw(P, 1.5, 1.5), P.cap)


@glyph('Y', 0x59, 'uc')
def _(g, P):
    W = cw(P, 1.5, 1.5)
    y = P.cap * .44
    g.vee(0, W, P.cap, y, apex=P.w)
    tl, tr = g.arms
    g.stem(W / 2 - P.w / 2, 0, y + P.h * .3, 'lr')
    g.foot(tl / 2, P.cap, 'lr', -1, w=tl, s=.7)
    g.foot(W - tr / 2, P.cap, 'lr', -1, w=tr, s=.7)


@glyph('Z', 0x5A, 'uc')
def _(g, P):
    zed(g, P, cw(P, 2, 1), P.cap)


# ---- figures -------------------------------------------------------------------------------------

def Wd(P):
    return P.W(P.cap * .625, .85)


@glyph('zero', 0x30, 'uc')
def _(g, P):
    o, W = P.os(P.cap), Wd(P) * 1.04
    g.ring(0, -o, W, P.cap + o)
    if P.mono:
        g.ball(W / 2, P.cap / 2, P.w * .62)


@glyph('one', 0x31, 'uc')
def _(g, P):
    if P.mono:
        W = P.W(P.x * .82)
        g.rect(0, 0, W, P.h, 'h')
        x = W / 2 - P.w / 2
    else:
        x = P.W(P.cap * .235, .15)
    g.stem(x, 0, P.cap, 'lr' if not P.mono else '')
    s = x if not P.mono else x * .86
    dy = s * .72
    top = P.cap
    d = P.dirw(s, dy)
    ty = d * hypot(s, dy) / s                          # flag, cut vertically, flush with the top of the stem
    g.poly((x + P.w * .5, top), (x - s, top - dy - (P.w * .5) * dy / s), (x - s, top - dy - (P.w * .5) * dy / s - ty),
           (x + P.w * .5, top - ty))
    g.line((x - s, top - dy - (P.w * .5) * dy / s - ty / 2), (x + P.w * .5, top - ty / 2))


def tangent(p, cx, cy, rx, ry, target, n=60):
    """Angle in the lower right quarter whose tangent line passes through target."""
    if p <= 1.0001:
        return 0.0
    lo, hi = 0.0, pi / 2 * .9999
    def side(nu):
        x, y = unit(p, nu)
        px, py = cx + rx * x, cy - ry * y
        nx, ny = cos(nu) / rx, -sin(nu) / ry
        return nx * (target[0] - px) + ny * (target[1] - py)
    # at nu = 0 the target is on the inside (negative); at pi/2 it is outside
    for _ in range(n):
        m = (lo + hi) / 2
        if side(m) < 0:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


@glyph('two', 0x32, 'uc')
def _(g, P):
    W, o, p = Wd(P), P.os(P.cap), P.p
    w, h = P.w * P.c, P.h * P.c
    top = P.cap + o
    if p == inf:
        m = midline(P)
        g.rect(0, P.cap - h, W, P.cap, 'h'); g.rect(W - w, m, W, P.cap, 'v'); g.rect(0, m - h / 2, W, m + h / 2, 'h')
        g.rect(0, 0, w, m, 'v'); g.rect(0, 0, W, h, 'h')
        return
    ry = min(P.cap * .3 + P.e * .1, W * .52)
    rx, cx, cy = W * .97 / 2, W * .97 / 2, top - ry
    w, h = P.inset(rx, ry)
    y = P.h
    tx = P.w * 1.32
    no = tangent(p, cx, cy, rx, ry, (tx, y))
    ni = tangent(p, cx, cy, rx - w, ry - h, (0, y))
    c = radians(22)
    n = P.nq
    co, ci = g._cuts(c, 'r', (rx, ry), (rx - w, ry - h), None, None)
    so, O = quarter((cx - rx, cy), (cx, cy + ry), co, pi / 2, p, n)
    O += quarter((cx + rx, cy), (cx, cy + ry), pi / 2, 0, p, n)[1]
    O += quarter((cx + rx, cy), (cx, cy - ry), 0, no, p, n)[1]
    si, I = quarter((cx - rx + w, cy), (cx, cy + ry - h), ci, pi / 2, p, n)
    I += quarter((cx + rx - w, cy), (cx, cy + ry - h), pi / 2, 0, p, n)[1]
    I += quarter((cx + rx - w, cy), (cx, cy - ry + h), 0, ni, p, n)[1]
    g.band(so, O, si, I, post=[((tx, y), (0, y)), ((tx, y / 2), (0, y / 2))])
    g.rect(0, 0, W, P.h, 'h')


@glyph('three', 0x33, 'uc')
def _(g, P):
    W, o, h = Wd(P), P.os(P.cap), P.h * P.c
    m = midline(P)
    U = W * .93
    x0 = (W - U) * .5
    s = W * .10
    for box, a, b, end in (((x0, m - h / 2, x0 + U, P.cap + o), 148, -90, 1), ((0, -o, W, m + h / 2), -148, 90, 1)):
        g.arc(box, a, b, c0='r', legs=(None, W * .5 - s))


@glyph('four', 0x34, 'uc')
def _(g, P):
    W = P.W(P.cap * .70, 1.35)
    xs, yb = W * .73 - P.w * .5, P.cap * .235 - P.e * .12
    g.stem(xs, 0, P.cap, 'lr')
    g.bar(0, W, yb)
    b = yb - P.h / 2
    dx, dy = xs, P.cap - b
    tx = P.dirw(dx, dy) * hypot(dx, dy) / dy
    r = xs + P.w
    g.poly((0, b), (tx, b), (r, P.cap), (r - tx, P.cap))
    g.line((tx / 2, yb), (r - tx / 2, P.cap))


@glyph('five', 0x35, 'uc')
def _(g, P):
    W, o = Wd(P), P.os(P.cap)
    yb = P.cap * .635
    ry = (yb + o) / 2
    sx = W * .09
    bx0 = min(0.0, W - 2 * ry * 1.02) if P.p < 6 else 0.0
    w, h = P.w * P.c, P.h * P.c
    # where the bowl crosses the stem
    rx, cx = (W - bx0) / 2, (W + bx0) / 2
    xc = sx + P.w - 4                                    # the bowl leaves the stem at its right edge
    f = abs(xc - cx)
    w, h = P.inset(rx, ry)
    if P.p == inf:
        g.rect(sx * 0, yb - h, sx * 0 + P.w, P.cap, 'v')
        g.arc((0, -o, W, yb), 90, -150, c1='r', pre=[((P.w * .5, yb), (P.w * .5, yb - h))])
        g.rect(0, P.cap - P.h, W * .95, P.cap, 'h')
        return
    g.arc((bx0, -o, W, yb), 140, -146, c0=('x', xc), c1='r')
    yi = (yb - ry) + (ry - h) * unit(P.p, nu_at_x(P.p, min(1, f / (rx - w))))[1]
    g.rect(sx, yi, sx + P.w, P.cap, 'v')
    g.rect(sx, P.cap - P.h, W * .93, P.cap, 'h')


def six(g, P):
    W, o, p, n = Wd(P) * 1.02, P.os(P.cap), P.p, P.nq
    w, h = P.w * P.c, P.h * P.c
    rt = P.cap * .635
    g.ring(0, -o, W, rt)
    cy, top = (rt - o) / 2, P.cap + o
    cx, ry2 = W * .54, P.cap * .30
    rx2 = W * .97 - cx
    w, h = P.inset(cx, top - cy)
    w2, h2 = P.inset(rx2, ry2)
    h2 = h
    c = radians(42)
    to, ti = g._cuts(c, 'r', (rx2, ry2), (rx2 - w2, ry2 - h2), None, None)
    so, O = quarter((0, cy), (cx, top), 0, pi / 2, p, n)
    O += quarter((cx + rx2, top - ry2), (cx, top), pi / 2, to, p, n)[1]
    si, I = quarter((w, cy), (cx, top - h), 0, pi / 2, p, n)
    I += quarter((cx + rx2 - w2, top - ry2), (cx, top - h), pi / 2, ti, p, n)[1]
    g.band(so, O, si, I)
    return W


@glyph('six', 0x36, 'uc')
def _(g, P):
    six(g, P)


@glyph('nine', 0x39, 'uc')
def _(g, P):
    W = six(g, P)
    g.turn(W / 2, P.cap / 2)


@glyph('seven', 0x37, 'uc')
def _(g, P):
    W, h = Wd(P) * .98, P.h
    dx, dy = W * .62, P.cap - h
    tx = P.dirw(dx, dy, full=True) * hypot(dx, dy) / dy
    x = W * .16
    g.poly((0, P.cap), (0, P.cap - h), (W - tx, P.cap - h), (x, 0), (x + tx, 0), (W, P.cap - h), (W, P.cap))
    g.line((0, P.cap - h / 2), (W - tx / 2, P.cap - h / 2), (x + tx / 2, 0))


@glyph('eight', 0x38, 'uc')
def _(g, P):
    W, o, h, m = Wd(P) * 1.02, P.os(P.cap), P.h * P.c, midline(P)
    U = W * .9
    g.ring((W - U) / 2, m - h / 2, (W + U) / 2, P.cap + o)
    g.ring(0, -o, W, m + h / 2)


# ---- punctuation ---------------------------------------------------------------------------------

def dot(g, P, cx, cy):
    g.ball(cx, cy, dot_r(P))


@glyph('period', 0x2E, 'pt')
def _(g, P):
    r = dot_r(P)
    dot(g, P, r, r)


@glyph('comma', 0x2C, 'pt')
def _(g, P):
    tick(g, P, 0, dot_r(P) * 2, -P.x * .19)


def tick(g, P, x0, top, bot):
    """A short slanted stroke: comma, quotes, apostrophe."""
    dy = top - bot
    dx = dy * .30
    tx = P.w * 1.05
    g.poly((x0 + dx, top), (x0, bot), (x0 + tx * .82, bot), (x0 + dx + tx, top))
    g.line((x0 + dx + tx / 2, top), (x0 + tx * .41, bot))


def quote(g, P, n, y, turn):
    H = P.x * .36
    for i in range(n):
        tick(g, P, i * (P.ink * 1.3 + P.x * .10), y + H, y)
    if turn:
        b = g.bounds()
        g.turn((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)


for nm, u, n, y, t in (('quoteright', 0x2019, 1, 1, 0), ('quoteleft', 0x2018, 1, 1, 1), ('quotedblright', 0x201D, 2, 1, 0),
                       ('quotedblleft', 0x201C, 2, 1, 1), ('quotesinglbase', 0x201A, 1, 0, 0), ('quotedblbase', 0x201E, 2, 0, 0)):
    REG[nm] = ((lambda g, P, n=n, y=y, t=t: quote(g, P, n, P.cap - P.x * .36 if y else dot_r(P) * 2 - P.x * .36, t)), u,
               'hi' if y else 'pt')


def straight_quote(g, P, n):
    H = P.x * .36
    for i in range(n):
        x = i * (P.ink * 1.15 + P.x * .12)
        g.rect(x, P.cap - H, x + P.w, P.cap, 'v')


REG['quotesingle'] = (lambda g, P: straight_quote(g, P, 1), 0x27, 'hi')
REG['quotedbl'] = (lambda g, P: straight_quote(g, P, 2), 0x22, 'hi')


@glyph('colon', 0x3A, 'pt')
def _(g, P):
    r = dot_r(P)
    dot(g, P, r, r)
    dot(g, P, r, P.x - r)


@glyph('semicolon', 0x3B, 'pt')
def _(g, P):
    r = dot_r(P)
    tick(g, P, 0, r * 2, -P.x * .19)
    dot(g, P, P.x * .19 * .3 + r * .9 + r * .3, P.x - r)


@glyph('exclam', 0x21, 'pt')
def _(g, P):
    r = dot_r(P)
    dot(g, P, r, r)
    g.rect(r - P.w / 2, max(P.cap * .29, 2 * r + P.x * .1), r + P.w / 2, P.cap, 'v')


@glyph('exclamdown', 0xA1, 'pt')
def _(g, P):
    REG['exclam'][0](g, P)
    b = g.bounds()
    g.turn(b[2] / 2, P.x / 2)


@glyph('question', 0x3F, 'uc')
def _(g, P):
    W, o, r, h = P.W(P.cap * .55, .8), P.os(P.cap), dot_r(P), P.h * P.c
    ry = P.cap * .29
    top = P.cap + o
    b = top - 2 * ry
    cx = W / 2
    g.arc((0, b, W, top), 158, -90, c0='r', legs=(None, cx - P.w / 2))
    g.rect(cx - P.w / 2, max(P.cap * .29, 2 * r + P.x * .1), cx + P.w / 2, b + h * .9, 'v')
    dot(g, P, cx, r)


@glyph('questiondown', 0xBF, 'uc')
def _(g, P):
    REG['question'][0](g, P)
    b = g.bounds()
    g.turn((b[0] + b[2]) / 2, P.x / 2)


def paren_box(P):
    return P.cap / 2 - P.x * .82, P.cap / 2 + P.x * .82


@glyph('parenleft', 0x28, 'uc')
def _(g, P):
    y0, y1 = paren_box(P)
    W = P.W(P.x * .98, .8)
    g.arc((0, y0 - P.x * .08, W, y1 + P.x * .08), 114, 246, c0='r', c1='r', w=P.w * .92)


@glyph('parenright', 0x29, 'uc')
def _(g, P):
    REG['parenleft'][0](g, P)
    g.flip_x(0)


@glyph('bracketleft', 0x5B, 'uc')
def _(g, P):
    y0, y1 = paren_box(P)
    W, h, w = P.W(P.x * .33, .5) , P.h * .9, P.w * .92
    g.rect(0, y0, w, y1, 'v')
    g.rect(0, y0, W, y0 + h, 'h')
    g.rect(0, y1 - h, W, y1, 'h')


@glyph('bracketright', 0x5D, 'uc')
def _(g, P):
    REG['bracketleft'][0](g, P)
    g.flip_x(0)


@glyph('braceleft', 0x7B, 'uc')
def _(g, P):
    y0, y1 = paren_box(P)
    m, w, h = (y0 + y1) / 2, P.w * .92, P.h * .9
    r = min(P.W(P.x * .13, .1) + w * (1 + .8 * (P.c - 1) / (R2 - 1)), (y1 - m) * .47)
    a = max(P.W(P.x * .2, .1) + w * .3, r - w + 4)     # x of the spine
    j = (m + y1) / 2                                   # where the two hooks hand over
    for s in (1, -1):
        G = Glyph(P)
        G.arc((a, y1 - 2 * r, a + 2 * r, y1), 180, 90, w=w, h=h, legs=(j - 4, a + r * 1.25))
        G.arc((a + w - 2 * r, m - h / 2, a + w, m - h / 2 + 2 * r), 0, -90, w=w, h=h, legs=(j + 4, 0))
        if s < 0:
            G.flip_y(m)
        g.merge(G)


@glyph('braceright', 0x7D, 'uc')
def _(g, P):
    REG['braceleft'][0](g, P)
    g.flip_x(0)


@glyph('slash', 0x2F, 'uc')
def _(g, P):
    y0, y1 = paren_box(P)
    W = P.W(P.x * .62, .6)
    g.stroke((0, y0), (W, y1), ends='h')


@glyph('backslash', 0x5C, 'uc')
def _(g, P):
    REG['slash'][0](g, P)
    g.flip_x(0)


@glyph('bar', 0x7C, 'uc')
def _(g, P):
    g.rect(0, P.desc, P.w * .9, P.asc, 'v')


@glyph('brokenbar', 0xA6, 'uc')
def _(g, P):
    m = (P.asc + P.desc) / 2
    g.rect(0, P.desc, P.w * .9, m - P.x * .12, 'v')
    g.rect(0, m + P.x * .12, P.w * .9, P.asc, 'v')


def dash(W, y=None):
    return lambda g, P: g.bar(0, P.W(P.x * W, .2) if W < 1 else P.x * W, P.x * .5 if y is None else y(P))


REG['hyphen'] = (dash(.46), 0x2D, 'da')
REG['uni00AD'] = (dash(.46), 0xAD, 'da')
REG['endash'] = (dash(1.0), 0x2013, 'da')
REG['emdash'] = (dash(2.0), 0x2014, 'fx0')
REG['underscore'] = (lambda g, P: g.rect(0, P.desc * .5, P.x, P.desc * .5 + P.h, 'h'), 0x5F, 'fx0')

MATHW = .92


def bh(P):
    """Height a bar will really have once the final pen is applied."""
    return P.ink * .9 if P.lift else P.h


def mw(P):
    return P.W(P.x * MATHW, .5)


def my(P):
    return P.cap / 2


@glyph('plus', 0x2B, 'ma')
def _(g, P):
    W, y = mw(P), my(P)
    g.bar(0, W, y)
    g.rect(W / 2 - P.w * .46, y - W / 2, W / 2 + P.w * .46, y + W / 2, 'v')


@glyph('minus', 0x2212, 'ma')
def _(g, P):
    g.bar(0, mw(P), my(P))


@glyph('equal', 0x3D, 'ma')
def _(g, P):
    d = P.x * .15 + bh(P) * .5
    g.bar(0, mw(P), my(P) + d)
    g.bar(0, mw(P), my(P) - d)


@glyph('notequal', 0x2260, 'ma')
def _(g, P):
    REG['equal'][0](g, P)
    W, y = mw(P), my(P)
    H = W * .52 + P.e * .1
    g.stroke((W / 2 - H * .5, y - H), (W / 2 + H * .5, y + H), ends='h', w=P.h)


@glyph('plusminus', 0xB1, 'ma')
def _(g, P):
    W, y = mw(P), my(P) + P.x * .1
    g.bar(0, W, y)
    g.rect(W / 2 - P.w * .46, y - W * .42, W / 2 + P.w * .46, y + W * .46, 'v')
    g.bar(0, W, y - W * .42 - P.x * .12 - bh(P) * .5 - (bh(P) - P.h) * .5)


@glyph('multiply', 0xD7, 'ma')
def _(g, P):
    W, y = mw(P), my(P)
    r = W * .36
    for s in (1, -1):
        g.stroke((W / 2 - r, y - r * s), (W / 2 + r, y + r * s))


@glyph('divide', 0xF7, 'ma')
def _(g, P):
    W, y, r = mw(P), my(P), dot_r(P)
    g.bar(0, W, y)
    d = bh(P) / 2 + P.x * .11 + max(r, P.ink * .55)
    dot(g, P, W / 2, y + d)
    dot(g, P, W / 2, y - d)


def chevron(g, P, W, y, H, w=None):
    """> as one polygon."""
    d = w or P.dirw(W, H)
    L = hypot(W, H)
    ty = d * L / W
    g.poly((0, y + H), (W, y + ty / 2), (W, y - ty / 2), (0, y - H), (0, y - H + ty), (W - (ty / 2) * W / H * 1.0, y), (0, y + H - ty))
    g.line((0, y + H - ty / 2), (W, y), (0, y - H + ty / 2))


@glyph('greater', 0x3E, 'ma')
def _(g, P):
    chevron(g, P, mw(P) * .92, my(P), P.x * .42 + P.e * .3)


@glyph('less', 0x3C, 'ma')
def _(g, P):
    REG['greater'][0](g, P)
    g.flip_x(mw(P) * .46)


@glyph('greaterequal', 0x2265, 'ma')
def _(g, P):
    w = P.dirw(1, .5) - P.e * .25
    H = P.x * .36 + P.e * .25
    chevron(g, P, mw(P) * .92, my(P) + P.x * .13 + P.e * .2, H, w)
    g.bar(0, mw(P) * .92, my(P) + P.x * .05 + P.e * .2 - H - bh(P) * .5 - (bh(P) - P.h) * .6, P.h - P.e * .2)


@glyph('lessequal', 0x2264, 'ma')
def _(g, P):
    REG['greaterequal'][0](g, P)
    g.flip_x(mw(P) * .46)


def wave(g, P, y, R, w=None, h=None):
    """~ : two arcs of the same circle, joined at 45 degrees where their slopes agree."""
    q = Params(w=P.w, p=1.0 if P.p == inf else P.p, nq=P.nq) if P.p == inf else P
    w = (w or P.h) * (q.c if q.c != 1 else 1)
    f = unit(q.p, pi / 4)[0]
    Ro, Ri = R + w / 2, R - w / 2
    n = q.nq
    s, O = quarter((-Ro, 0), (0, Ro), radians(20), pi / 2, q.p, n)
    O += quarter((Ro, 0), (0, Ro), pi / 2, pi / 4, q.p, n)[1]
    t, I = quarter((-Ri, 0), (0, Ri), radians(20), pi / 2, q.p, n)
    I += quarter((Ri, 0), (0, Ri), pi / 2, pi / 4, q.p, n)[1]
    c = (2 * R) * f
    O += quarter((c - Ri, c), (c, c - Ri), pi / 4, pi / 2, q.p, n)[1]
    O += quarter((c + Ri, c), (c, c - Ri), pi / 2, radians(20), q.p, n)[1]
    I += quarter((c - Ro, c), (c, c - Ro), pi / 4, pi / 2, q.p, n)[1]
    I += quarter((c + Ro, c), (c, c - Ro), pi / 2, radians(20), q.p, n)[1]
    G = Glyph(P)
    G.band(s, O, t, I)
    G.shift(0, y - c / 2)
    b = G.bounds()
    G.shift(-b[0], 0)
    g.merge(G)
    return b[2] - b[0]


@glyph('asciitilde', 0x7E, 'ma')
def _(g, P):
    wave(g, P, my(P), P.x * .22 + P.w * .22)


@glyph('approxequal', 0x2248, 'ma')
def _(g, P):
    R = P.x * .22 + P.w * .22
    d = P.x * .13 + bh(P) * .55
    wave(g, P, my(P) + d, R)
    wave(g, P, my(P) - d, R)


@glyph('asciicircum', 0x5E, 'hi')
def _(g, P):
    W = P.W(P.x * .72, .9)
    g.vee(0, W, P.cap - P.x * .55, P.cap, apex=P.w * .9)


@glyph('asterisk', 0x2A, 'hi')
def _(g, P):
    r = P.x * .27 + P.e * .45
    c = (r, P.cap - r)
    for a in (90, 30, 150):
        v = (r * cos(radians(a)), r * sin(radians(a)))
        g.stroke((c[0] - v[0], c[1] - v[1]), (c[0] + v[0], c[1] + v[1]), w=P.w * .72 - P.e * .28)


@glyph('numbersign', 0x23, 'uc')
def _(g, P):
    W, w = P.W(P.cap * .74, 1.2), P.w * .84
    sl = .16
    for x in (W * .30, W * .70):
        g.stroke((x - P.cap * sl / 2, 0), (x + P.cap * sl / 2, P.cap), w=w, ends='h')
    for s in (-1, 1):
        y = P.cap / 2 + s * (P.cap * .155 + P.e * .15)
        dx = s * P.cap * .155 * sl
        g.bar(dx, W + dx, y, P.h * .84)


@glyph('percent', 0x25, 'uc')
def _(g, P):
    Q = small(P, .60)
    d = P.W(P.cap * .46, .7)
    r = d / 2
    W = P.W(P.cap * 1.18, 1.3)
    o = P.os(P.cap)
    for x, y in ((0, P.cap - d + o), (W - d, -o)):
        G = Glyph(Q)
        G.ring(x, y, x + d, y + d)
        g.merge(G)
    g.stroke((W * .27, 0), (W * .73, P.cap), ends='h', w=Q.w)


@glyph('perthousand', 0x2030, 'uc')
def _(g, P):
    REG['percent'][0](g, P)
    Q = small(P, .60)
    d = P.W(P.cap * .46, .7)
    W, o = P.W(P.cap * 1.18, 1.3), P.os(P.cap)
    G = Glyph(Q)
    x = W + P.x * .07
    G.ring(x, -o, x + d, d - o)
    g.merge(G)


def small(P, k, **kw):
    """Same letter at a smaller size, with a pen that does not shrink as fast."""
    d = dict(w=P.w * k, h=P.h * k, p=P.p, sx=P.sx, nq=P.nq, x=P.x, cap=P.cap, asc=P.asc, desc=P.desc,
             ink=P.ink * k, rel=P.rel * k, nudge=None if P.nudge is None else P.nudge * k)
    d.update(kw)
    return Params(**d)


@glyph('ampersand', 0x26, 'uc')
def _(g, P):
    """Et: a rounded E whose lower bowl closes on a t."""
    W, o, h, w, m = P.W(P.cap * .66, .9), P.os(P.cap), P.h * P.c, P.w * P.c, midline(P)
    U = W * .84
    x0 = W * .08
    s = W * .06
    cu, cl = x0 + U / 2, W / 2
    g.arc((x0, m - h / 2, x0 + U, P.cap + o), 32, 270, c0='r', legs=(None, cl + s))
    y = m + P.cap * .13 + h / 2
    ry = (m + h / 2 + o) / 2
    g.arc((0, -o, W, m + h / 2), 90, 360, legs=(cl + s, y))
    g.rect(cl, m - P.h / 2, W + P.W(P.cap * .14, .2), m + P.h / 2, 'h')


@glyph('at', 0x40, 'uc')
def _(g, P):
    Q = small(P, .70)
    S = P.W(P.cap * 1.10, 1.6)
    H = max(S, P.cap * .98)
    y = P.cap / 2
    d, e = S * .50, H * .50
    G = Glyph(Q)
    G.arc((0, y - H / 2, S, y + H / 2), 0, 308, c1='r')
    c = S / 2
    G.ring(c - d / 2, y - e / 2, c + d / 2, y + e / 2)
    xr = c + d / 2                                     # the a's stem, then a small bowl out to the ring
    r = (S - xr + Q.w) / 2
    b = y - e / 2 - r * .1
    G.arc((xr - Q.w, b, S, b + 2 * r), 180, 360, legs=(y + e / 2, y + 1))
    g.merge(G)


@glyph('dollar', 0x24, 'uc')
def _(g, P):
    o = P.os(P.cap)
    W = cw(P, 3) * 1.02
    cx = g.ess(0, W, -o, P.cap + o)
    e = P.x * .17
    for a, b in ((P.cap - P.h * .5, P.cap + e), (-e, P.h * .5)):
        g.rect(cx - P.w * .45, a, cx + P.w * .45, b, 'v')


@glyph('cent', 0xA2, 'lc')
def _(g, P):
    REG['c'][0](g, P)
    e, cx = P.x * .19, D(P) / 2
    for a, b in ((P.x - P.h * .5, P.x + e), (-e, P.h * .5)):
        g.rect(cx - P.w * .45, a, cx + P.w * .45, b, 'v')


@glyph('sterling', 0xA3, 'uc')
def _(g, P):
    W, o = P.W(P.cap * .62, .9), P.os(P.cap)
    x = W * .16
    r = (W - x) * .5
    top = P.cap + o
    g.arc((x, top - 2 * r, x + 2 * r, top), 180, lean(P, 38), c1='r', legs=(P.h * .5, None))
    g.bar(0, W, P.h / 2)
    g.bar(0, W * .72, P.cap * .47)


@glyph('Euro', 0x20AC, 'uc')
def _(g, P):
    o, W = P.os(P.cap), Dc(P) * .92
    x = P.W(P.cap * .1, .1)
    g.arc((x, -o, x + W, P.cap + o), 48, 312, c0='r', c1='r')
    d = P.cap * .075 + P.h * .42
    for s in (1, -1):
        g.bar(0, x + W * .60, P.cap / 2 + s * d, P.h * .85)


@glyph('yen', 0xA5, 'uc')
def _(g, P):
    REG['Y'][0](g, P)
    W = cw(P, 1.5, 1.5)
    y = P.cap * .44
    for t in (y - P.h * .55, y - P.h * .55 - P.h * .85 - P.x * .11):
        g.bar(W * .16, W * .84, t, P.h * .85)


@glyph('bullet', 0x2022, 'ma')
def _(g, P):
    r = P.x * .19 + P.w * .25
    g.ball(r, P.x * .5, r)


@glyph('periodcentered', 0xB7, 'pt')
def _(g, P):
    r = dot_r(P)
    dot(g, P, r, P.x * .5)


@glyph('ellipsis', 0x2026, 'pt')
def _(g, P):
    r = dot_r(P)
    s = 2 * max(r, P.ink * .62) + P.x * .24
    for i in range(3):
        dot(g, P, r + i * s, r)


def guil(g, P, n, left):
    q = min(P.dirw(1, 1.2) * .86, P.x * .19)
    W, H = P.x * .22 + P.e * .1, P.x * .30 + P.e * .2
    for i in range(n):
        G = Glyph(P)
        chevron(G, P, W + q * .4, P.x * .5, H, w=q)
        G.shift(i * (W + q * .4 + P.x * .05 + max(q, P.ink * .8) * .5))
        g.merge(G)
    if left:
        g.flip_x(0)


REG['guillemotleft'] = (lambda g, P: guil(g, P, 2, 1), 0xAB, 'lc')
REG['guillemotright'] = (lambda g, P: guil(g, P, 2, 0), 0xBB, 'lc')
REG['guilsinglleft'] = (lambda g, P: guil(g, P, 1, 1), 0x2039, 'lc')
REG['guilsinglright'] = (lambda g, P: guil(g, P, 1, 0), 0x203A, 'lc')


@glyph('degree', 0xB0, 'hi')
def _(g, P):
    Q = small(P, .62)
    d = P.x * .36 + P.e * .4
    G = Glyph(Q)
    G.ring(0, P.cap - d, d, P.cap)
    g.merge(G)


def circled(g, P, letter, k):
    Q = small(P, .5)
    S = P.cap * 1.06 + P.e * .8
    y0 = P.cap / 2 - S / 2
    G = Glyph(Q)
    G.ring(0, y0, S, y0 + S)
    c = P.cap * k
    I = Glyph(small(P, .5, cap=c, x=P.x * k))
    I.P.e = 0
    I.P.os = lambda H: 0.0
    REG[letter][0](I, I.P)
    b = I.bounds()
    I.shift(S / 2 - (b[0] + b[2]) / 2, P.cap / 2 - c / 2)
    g.merge(G).merge(I)


REG['copyright'] = (lambda g, P: circled(g, P, 'C', .5), 0xA9, 'uc')
REG['registered'] = (lambda g, P: circled(g, P, 'R', .5), 0xAE, 'uc')


@glyph('trademark', 0x2122, 'hi')
def _(g, P):
    x = 0
    k = .5
    for L in 'TM':
        Q = small(P, .52, cap=P.cap * k, x=P.x * k)
        Q.e = P.e * .4
        G = Glyph(Q)
        REG[L][0](G, Q)
        b = G.bounds()
        G.shift(x - b[0], P.cap * (1 - k))
        x += b[2] - b[0] + P.x * .09
        g.merge(G)


def sup(letter, y=1.0, k=.6, wk=.74):
    def f(g, P):
        Q = small(P, wk, cap=P.cap * k, x=P.x * k, asc=P.asc * k, desc=P.desc * k, sx=P.sx * 1.0)
        Q.e = P.e * k
        # widths in letters are given in units of x and cap, which are already scaled
        G = Glyph(Q)
        REG[letter][0](G, Q)
        G.shift(0, P.cap * (1 - k) if y == 1.0 else y)
        g.merge(G)
    return f


for nm, L, u in (('onesuperior', 'one', 0xB9), ('twosuperior', 'two', 0xB2), ('threesuperior', 'three', 0xB3)):
    REG[nm] = (sup(L), u, 'hi')
for nm, L, u in (('ordfeminine', 'a', 0xAA), ('ordmasculine', 'o', 0xBA)):
    REG[nm] = (sup(L, y=None or .0001, k=.6), u, 'hi')


def _ordf(L):
    f = sup(L, y=0.0001, k=.6)

    def h(g, P):
        f(g, P)
        g.shift(0, P.cap - P.x * .6)
        b = g.bounds()
        g.rect(b[0], b[1] - P.x * .1 - P.h * .7, b[2], b[1] - P.x * .1, 'h')
    return h


REG['ordfeminine'] = (_ordf('a'), 0xAA, 'hi')
REG['ordmasculine'] = (_ordf('o'), 0xBA, 'hi')


def fraction(n, d):
    def f(g, P):
        A, B = Glyph(P), Glyph(P)
        sup(n)(A, P)
        sup(d, y=0.0001)(B, P)
        a, b = A.bounds(), B.bounds()
        A.shift(-a[0])
        wa = a[2] - a[0]
        s = P.cap * .52
        g.merge(A)
        g.stroke((wa + P.x * .02, 0), (wa + P.x * .02 + s, P.cap), ends='h', w=P.w * .68)
        B.shift(wa + s * (.62) + P.x * .02 - b[0] + P.w * .45)
        g.merge(B)
    return f


REG['onehalf'] = (fraction('one', 'two'), 0xBD, 'uc')
REG['onequarter'] = (fraction('one', 'four'), 0xBC, 'uc')
REG['threequarters'] = (fraction('three', 'four'), 0xBE, 'uc')


@glyph('fraction', 0x2044, 'fx0')
def _(g, P):
    g.stroke((0, 0), (P.cap * .52, P.cap), ends='h', w=P.w * .68)


# ---- mathematics and arrows ----------------------------------------------------------------------

@glyph('pi', 0x3C0, 'lc')
def _(g, P):
    W = P.W(P.x * 1.02, .9)
    g.bar(0, W, P.x - P.h / 2)
    for x in (W * .17, W * .83 - P.w):
        g.rect(x, 0, x + P.w, P.x - P.h * .5, 'v')


@glyph('phi', 0x3C6, 'lc')
def _(g, P):
    o, W = P.os(P.x), D(P) * 1.1
    g.ring(0, -o, W, P.x + o)
    g.rect(W / 2 - P.w / 2, P.desc, W / 2 + P.w / 2, P.asc * .95, 'v')


@glyph('infinity', 0x221E, 'ma')
def _(g, P):
    d, y = P.x * .78 + P.e * .7, my(P)
    g.ring(0, y - d / 2, d, y + d / 2)
    g.ring(d - P.w * P.c, y - d / 2, 2 * d - P.w * P.c, y + d / 2)


@glyph('radical', 0x221A, 'uc')
def _(g, P):
    H = P.cap
    a, b, c = P.x * .20, P.W(P.x * .52, .8), P.W(P.x * 1.0, 1.4)
    d = P.dirw(b - a, H * .5)
    g.stroke((a, H * .52), (b, 0), ends='h')
    g.stroke((b, 0), (c, H), ends='h')
    g.rect(a - P.x * .2, H * .52 - P.h, a, H * .52, 'h')
    g.rect(c, H - P.h, c + P.x * .42, H, 'h')


@glyph('summation', 0x2211, 'uc')
def _(g, P):
    W, H = cw(P, 2, 1), P.cap
    g.rect(0, H - P.h, W, H, 'h')
    g.rect(0, 0, W, P.h, 'h')
    tx = P.dirw(W * .5, H * .5) * hypot(W * .5, H * .5) / (H * .5)
    m = W * .56
    g.poly((0, H - P.h * .5), (tx, H - P.h * .5), (m, H / 2), (tx, P.h * .5), (0, P.h * .5), (0, P.h * .75), (m - tx, H / 2),
           (0, H - P.h * .75))
    g.line((tx / 2, H), (m - tx / 2, H / 2), (tx / 2, 0))


@glyph('Delta', 0x394, 'uc')
def _(g, P):
    W = cw(P, 1, 1.5)
    g.vee(0, W, 0, P.cap, apex=P.w * .95)
    g.rect(P.w * .6, 0, W - P.w * .6, P.h, 'h')


@glyph('theta', 0x3B8, 'uc')
def _(g, P):
    o, W = P.os(P.cap), P.W(P.cap * .625, .85)
    g.ring(0, -o, W, P.cap + o)
    g.bar(P.w * .5, W - P.w * .5, P.cap / 2)


@glyph('integral', 0x222B, 'uc')
def _(g, P):
    y0, y1 = paren_box(P)
    r = hookr(P)
    g.arc((-P.w / 2, y1 - 2 * r, 2 * r - P.w / 2, y1), 180, lean(P, 50), c1='r', legs=(P.cap / 2 - 4, None))
    g.arc((P.w / 2 - 2 * r, y0, P.w / 2, y0 + 2 * r), 0, lean(P, 50) - 180, c1='r', legs=(P.cap / 2 + 4, None))


@glyph('micro', 0xB5, 'lc')
def _(g, P):
    REG['u'][0](g, P)
    g.rect(0, P.desc, P.w, P.x, 'v')


def arrow(ang):
    def f(g, P):
        L = P.x * .98 + P.e * .7
        r, y = L / 2, my(P)
        a = r * .80
        t = min(P.dirw(1, 1), L * .19)
        b = min(P.h, L * .19)
        g.rect(-r, -b / 2, r - t * .5, b / 2, 'h')
        G = Glyph(P)
        q = t * R2
        G.poly((r, 0), (r - a, a), (r - a - q / 2, a - q / 2), (r - q, 0), (r - a - q / 2, -a + q / 2), (r - a, -a))
        G.line((r - a - q / 4, a - q / 4), (r - q / 2, 0), (r - a - q / 4, q / 4 - a))
        g.merge(G)
        c, s = cos(radians(ang)), sin(radians(ang))
        g.map(lambda v: (v[0] * c - v[1] * s + r, v[0] * s + v[1] * c + y))
    return f


for nm, u, a in (('arrowright', 0x2192, 0), ('arrowup', 0x2191, 90), ('arrowleft', 0x2190, 180), ('arrowdown', 0x2193, 270),
                 ('arrowupright', 0x2197, 45), ('arrowdownright', 0x2198, 315)):
    REG[nm] = (arrow(a), u, 'ma')


# ---- extra letters -------------------------------------------------------------------------------

@glyph('germandbls', 0xDF)
def _(g, P):
    W, o = P.W(P.x * .88, 1.25), P.os(P.x)
    top, h, m, U = P.asc + o * .7, P.h * P.c, P.x * .84, W * .94
    b = m - h / 2
    in0 = (P.ink * 1.2 if P.lift else P.w * 1.2) + P.x * .08           # the bars start to the right of the stem
    r1 = (top - b) / 2
    r2 = (m + h / 2 + o) / 2
    rx1, rx2 = (min(max(r, P.w * 1.4), u - in0 - P.x * .02) for r, u in ((r1, U), (r2, W)))
    ru = min(r1, U / 2)
    # the roof: an arch from the stem to the upper bowl, then the upper bowl's lower half
    g.arc((0, top - 2 * ru, U, top), 180, 0, legs=(0, (b + top) / 2 - 2))
    g.arc((U - 2 * rx1, b, U, b + 2 * r1), 0, -90, legs=((b + top) / 2 + 2, in0))
    g.arc((W - 2 * rx2, -o, W, m + h / 2), 90, -90, legs=(in0, in0))


@glyph('ae', 0xE6)
def _(g, P):
    REG['a'][0](g, P)
    G = Glyph(P)
    REG['e'][0](G, P)
    G.shift(D(P) - P.w * P.c)
    g.merge(G)


@glyph('oe', 0x153)
def _(g, P):
    REG['o'][0](g, P)
    G = Glyph(P)
    REG['e'][0](G, P)
    G.shift(D(P) - P.w * P.c)
    g.merge(G)


@glyph('AE', 0xC6, 'uc')
def _(g, P):
    W = cw(P, 3, .7) * .95
    x = P.W(P.cap * .58, .8)
    g.stem(x, 0, P.cap)
    for y, k in ((P.h / 2, 1), (P.cap - P.h / 2, 1), (midline(P), .92)):
        g.bar(x + P.w * .5, x + W * k, y)
    d = P.dirw(x, P.cap)
    tx = d * hypot(x, P.cap) / P.cap
    r = x + P.w
    g.poly((0, 0), (tx, 0), (r, P.cap), (r - tx, P.cap))
    g.line((tx / 2, 0), (r - tx / 2, P.cap))
    g.bar(x * .42, x + P.w * .5, P.cap * .28)


@glyph('OE', 0x152, 'uc')
def _(g, P):
    o, W = P.os(P.cap), Dc(P)
    g.ring(0, -o, W, P.cap + o)
    G = Glyph(P)
    x = W - P.w * 1.35
    V = cw(P, 3, .7) * .95
    G.stem(x, 0, P.cap)
    for y, k in ((P.h / 2, 1), (P.cap - P.h / 2, 1), (midline(P), .92)):
        G.bar(x - (W * .33 if k == 1 else -P.w * .5), x + V * k, y)
    g.merge(G)


def slashed(base, w, H):
    def f(g, P):
        REG[base][0](g, P)
        W, h = w(P), H(P)
        e = P.x * .06
        g.stroke((W * .06, -e), (W * .94, h + e), w=P.w * .62, ends='h')
    return f


REG['oslash'] = (slashed('o', D, lambda P: P.x), 0xF8, 'lc')
REG['Oslash'] = (slashed('O', Dc, lambda P: P.cap), 0xD8, 'uc')


@glyph('Eth', 0xD0, 'uc')
def _(g, P):
    REG['D'][0](g, P)
    g.bar(-P.W(P.x * .14, .1), P.W(P.cap * .42, .6), midline(P))


REG['Dcroat'] = (REG['Eth'][0], 0x110, 'uc')


@glyph('Thorn', 0xDE, 'uc')
def _(g, P):
    g.stem(0, 0, P.cap, 'lr', 'lr')
    dee(g, P, cw(P, 3, .9), P.cap * .22, P.cap * .22 + P.cap * .58)


@glyph('thorn', 0xFE)
def _(g, P):
    o = P.os(P.x)
    g.stem(0, P.desc, P.asc, 'lr', 'l')
    g.ring(0, -o, D(P), P.x + o)


@glyph('dcroat', 0x111)
def _(g, P):
    REG['d'][0](g, P)
    W = D(P)
    g.bar(W - P.w - P.x * .32, W + P.x * .15, P.x * 1.27, P.h * .85)


@glyph('eth', 0xF0)
def _(g, P):
    o, W = P.os(P.x), D(P)
    g.ring(0, -o, W, P.x + o)
    a, b = (W * .30, P.asc), (W - P.w * .75, P.x * .55)
    g.stroke(a, b)
    g.stroke((W * .26, P.asc * .82), (W * .86, P.asc * .98), w=P.w * .62)


@glyph('Lslash', 0x141, 'uc')
def _(g, P):
    REG['L'][0](g, P)
    g.stroke((-P.x * .2, P.cap * .36), (P.w + P.x * .34, P.cap * .62), w=P.h * .85, ends='v')


@glyph('lslash', 0x142)
def _(g, P):
    REG['l'][0](g, P)
    g.stroke((-P.x * .2, P.x * .54), (P.w + P.x * .2, P.x * .96), w=P.h * .85, ends='v')


REG['Hbar'] = (lambda g, P: (REG['H'][0](g, P), g.bar(-P.x * .14, cw(P, 2) + P.x * .14, P.cap * .78, P.h * .85)), 0x126, 'uc')


@glyph('hbar', 0x127)
def _(g, P):
    REG['h'][0](g, P)
    g.bar(-P.x * .15, P.w + P.x * .32, P.x * 1.27, P.h * .85)


# ---- accents (drawn centred on x = 0, sitting on y = 0) -------------------------------------------

MARKS = {}


def mark(f):
    MARKS[f.__name__] = f
    return f


def mk(P):
    return P.w * .82 + 8


@mark
def acute(g, P):
    H, t = P.x * .24, mk(P)
    d = P.x * .10
    g.poly((-d - t * .45, 0), (-d + t * .45, 0), (d + t * .75, H), (d - t * .35, H))
    g.line((-d, 0), (d + t * .2, H))


@mark
def grave(g, P):
    acute(g, P)
    g.flip_x(0)


@mark
def hungarumlaut(g, P):
    for s in (-1, 1):
        G = Glyph(P)
        acute(G, P)
        G.shift(s * (P.x * .09 + max(mk(P), P.ink * .72) * .55))
        g.merge(G)


@mark
def circumflex(g, P):
    W = P.x * .42 + P.w * .9
    g.vee(-W / 2, W, 0, P.x * .235 + P.w * .1, apex=mk(P) * .95, w=mk(P) * .78)


@mark
def caron(g, P):
    circumflex(g, P)
    g.flip_y((P.x * .235 + P.w * .1) / 2)


@mark
def dieresis(g, P):
    r = dot_r(P) * .88
    d = P.x * .10 + max(r, P.ink * .5)
    for s in (-1, 1):
        g.ball(s * d, r, r)


@mark
def dotaccent(g, P):
    r = dot_r(P)
    g.ball(0, r, r)


@mark
def ring(g, P):
    Q = small(P, .58)
    d = P.x * .30 + P.w * .35
    G = Glyph(Q)
    G.ring(-d / 2, 0, d / 2, d)
    g.merge(G)


@mark
def macron(g, P):
    W = P.x * .46 + P.e * .3
    g.rect(-W / 2, 0, W / 2, P.h * .78, 'h')


@mark
def breve(g, P):
    W, H = P.x * .46 + P.w * .3, P.x * .24
    g.arc((-W / 2, 0, W / 2, 2 * H), 192, 348, w=P.w * .66, h=P.h * .74, c0='n', c1='n')


@mark
def tilde(g, P):
    R = P.x * .115 + P.w * .16
    G = Glyph(P)
    W = wave(G, P, 0, R, w=P.h * .74)
    b = G.bounds()
    G.shift(-W / 2, -b[1])
    g.merge(G)


@mark
def cedilla(g, P):
    r = P.x * .11 + P.w * .32
    w = P.w * .62
    g.rect(-w / 2, -P.x * .10, w / 2, P.h * .3, 'v')
    g.arc((-r, -P.x * .08 - 2 * r + w * .5, r, -P.x * .08 + w * .5), 90, -140, w=w, h=P.h * .62, c1='r')


@mark
def commabelow(g, P):
    tick(g, P, 0, -P.x * .12, -P.x * .40)
    b = g.bounds()
    g.shift(-(b[0] + b[2]) / 2)


@mark
def ogonek(g, P):
    r = P.x * .13 + P.w * .3
    w = P.w * .62
    g.arc((-r, -2 * r + P.h * .3, r, P.h * .3), 125, 300, w=w, h=P.h * .62, c0='n', c1='r')


COMP = {}                       # name -> (base, mark, unicode)
_acc = dict(grave='ÀÈÌÒÙàèìòùǸǹẀẁỲỳ', acute='ÁÉÍÓÚÝáéíóúýĆćĹĺŃńŔŕŚśŹźǴǵẂẃ', circumflex='ÂÊÎÔÛâêîôûĈĉĜĝĤĥĴĵŜŝŴŵŶŷ',
            tilde='ÃÑÕãñõĨĩŨũẼẽ', dieresis='ÄËÏÖÜäëïöüÿŸẄẅ', ring='ÅåŮů', caron='ČčĎĚěŇňŘřŠšŤŽžǍǎǏǐǑǒǓǔ',
            macron='ĀāĒēĪīŌōŪū', breve='ĂăĔĕĞğĬĭŎŏŬŭ', dotaccent='ĊċĖėĠġİŻż', hungarumlaut='ŐőŰű', cedilla='ÇçŞşŢţ',
            ogonek='ĄąĘęĮįŲų', commabelow='ĢĶķĻļŅņŖŗȘșȚț')
import unicodedata as _u
for m, chars in _acc.items():
    for ch in chars:
        b = _u.normalize('NFD', ch)[0]
        base = {'i': 'dotlessi', 'j': 'dotlessj'}.get(b, b)
        if ch in 'įĮ':
            base = b
        COMP['uni%04X' % ord(ch)] = (base, m, ord(ch))


def place(name, P):
    """Compose letter + accent. The gap is the same fraction of the x-height everywhere."""
    base, m, _ = COMP[name]
    g = draw(base, P)
    G = Glyph(small(P, 1.0, rel=.72) if P.lift else P)      # accents use a lighter pen in skeleton styles
    MARKS[m](G, G.P)
    b, a = g.bounds(), G.bounds()
    below = m in ('cedilla', 'ogonek', 'commabelow')
    cx = (b[0] + b[2]) / 2
    if base == 'dotlessj' and not P.mono:
        cx = P.w / 2
    if base in 'EFL' or base == 'dotlessi' and P.mono:
        cx = (b[0] + b[2]) / 2
    if m == 'ogonek':
        cx = b[2] - P.w * .5 - (a[2] - a[0]) * .1 if base in 'aAuU' else cx + (b[2] - b[0]) * (.12 if base in 'eE' else 0)
    if below:
        G.shift(cx, 0)
    else:
        top = P.cap if base.isupper() else P.x if base not in 'bdhkl' else P.asc
        gap = P.x * (.14 if base.isupper() else .17) + P.lift * .95
        G.shift(cx - (a[0] + a[2]) / 2 * (m not in ('acute', 'grave', 'hungarumlaut')), top + gap)
    return g.merge(G)


def names():
    return list(REG) + list(COMP)


def make(name, P):
    return place(name, P) if name in COMP else draw(name, P)


def unicode_of(name):
    return COMP[name][2] if name in COMP else REG[name][1]


def kind_of(name):
    if name in COMP:
        return REG[COMP[name][0]][2]
    return REG[name][2]
