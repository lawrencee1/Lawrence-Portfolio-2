"""Compare finished outlines with a second, independent geometry library (shapely).
Prints how many shapes were compared and which ones differ by more than a sliver."""
from multiprocessing import Pool

from shapely.affinity import translate
from shapely.geometry import Polygon
from shapely.ops import unary_union

import build as B
import glyphs as G
from geometry import Params, area, stem_for
from outline import flatten, to_path, union
from styles import STYLES, region


def raw(contours):
    pos, neg = [], []
    for c in contours:
        (pos if area(c) > 0 else neg).append(Polygon(flatten(to_path([c]), 6)[0]).buffer(0))
    return pos, neg


def merged(contours):
    """Fill the raw strokes without the boolean solver used by the build."""
    pos, neg = raw(contours)
    empty = Polygon()
    for h in neg:
        over = [p for p in pos if p.intersects(h)]
        ring = [p for p in over if p.contains(h.buffer(-1))]
        host = min(ring, key=lambda p: p.area) if ring else None
        empty = empty.union(h.difference(unary_union([p for p in over if p is not host])))
    return unary_union(pos).difference(empty)


def one(job):
    i, n = job
    st = STYLES[i]
    P0 = Params(**st.params)
    P = B.mono_params(n, P0, st.mono) if st.mono else P0
    g = G.make(n, P)
    full = region(union(g.contours))
    if st.name == 'Contour':
        d = stem_for(5.3) / 9
        lv = [full] + [full.buffer(-d * i, join_style=2, mitre_limit=4) for i in range(1, 9)]
        want, got = unary_union([lv[i].difference(lv[i + 1]) for i in range(0, 8, 2)]), region(st.effect(g, P, n))
    elif st.name == 'Solid':
        v = 300 / 2 ** .5
        trail = unary_union([translate(full, v * i / 60, -v * i / 60) for i in range(61)])
        want, got = trail.difference(full.buffer(40, join_style=2, mitre_limit=4)).union(full), region(st.effect(g, P, n))
    else:
        want, got = merged(g.contours), full
    return st.name, n, got.symmetric_difference(want).buffer(-3).area


if __name__ == '__main__':
    ix = [i for i, s in enumerate(STYLES) if not s.effect or s.name in ('Stencil', 'Harmonic', 'Contour', 'Solid')]
    with Pool() as pool:
        r = pool.map(one, [(i, n) for i in ix for n in G.names()], 20)
    bad = sorted([(round(a), s, n) for s, n, a in r if a > 300], reverse=True)
    print(len(r), 'shapes compared,', len(bad), 'differ', bad)
