"""Rootwo Variable: weight and the exponent p as two continuous axes."""
import sys
from multiprocessing import Pool

import numpy as np
from fontTools import varLib
from fontTools.designspaceLib import AxisDescriptor, DesignSpaceDocument, InstanceDescriptor, SourceDescriptor
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import newTable
from fontTools.ttLib.tables import _g_l_y_f as gl

import glyphs as G
from build import ASCENT, DESCENT, FAMILY, VERSION, Style, feature_code, kerning, metrics
from geometry import CAP, EM, X, Params, reverse, stem_for
from outline import union

WEIGHTS = {100: 9, 400: 7, 900: 5}
NORMS = [1, 1.5, 2, 3, 4, 8]                             # drawn at every weight
MORE = [1.04, 1.1, 1.25, 1.75, 2.25, 2.5, 3.5, 5, 6.5]     # drawn at Regular only, where the outline changes fastest
NQ = 5


def draw_master(args):
    k, p = args
    P = Params(k=k, p=p, nq=NQ)
    raw, paths = {}, {}
    for n in G.names():
        g = G.make(n, P)
        raw[n] = (g.contours, g.flips)
        paths[n] = union(g.contours)
    st = Style('v', params=dict(k=k, p=p))
    sp, info, adv = metrics(st, P, paths)
    kern = kerning(info, sp.s0) if p == 2 else None
    return (k, p), raw, {n: info[n]['shift'] for n in info}, adv, kern, P.h


def pen(k):
    return round(stem_for(k))


def turn(c):
    s, segs = reverse(c[0], c[1:])
    return [s] + segs


def master_font(raw, ref, shift, adv, P_h, order, cmap, sw):
    glyf, bad = {}, []
    nd = G.Glyph(Params(w=90, h=90)); nd.rect(100, 0, 900, CAP)
    raw = dict(raw); raw['.notdef'] = (nd.contours, nd.flips)
    for n in order:
        if n in ('space', 'uni00A0'):
            glyf[n] = gl.Glyph(); continue
        cs, flips = raw[n]
        rf = ref[n][1] if n in ref else flips
        tt, dx = TTGlyphPen(None), shift.get(n, 0)
        if len(cs) != len(rf):
            bad.append(n); rf = flips
        for c, a, b in zip(cs, flips, rf):
            if a != b:
                c = turn(c)
            c = turn(c)                                  # TrueType wants solids clockwise
            tt.moveTo((c[0][0] + dx, c[0][1]))
            for s in c[1:]:
                q = [(x + dx, y) for x, y in s[1:]]
                tt.lineTo(q[0]) if s[0] == 'L' else tt.qCurveTo(*q)
            tt.closePath()
        g = glyf[n] = tt.glyph(dropImpliedOnCurves=False)
        g.flags[0] |= gl.flagOverlapSimple if g.numberOfContours else 0
    fb = FontBuilder(EM, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyf)
    a = lambda n: sw if n in ('space', 'uni00A0') else 1000 if n == '.notdef' else adv[n]
    t = fb.font['glyf']
    fb.setupHorizontalMetrics({n: (a(n), t[n].xMin if t[n].numberOfContours else 0) for n in order})
    fb.setupHorizontalHeader(ascent=round(ASCENT), descent=round(DESCENT), lineGap=0)
    fb.setupNameTable(dict(familyName=FAMILY + ' Variable', styleName='Regular', uniqueFontIdentifier=VERSION + ';RootwoVariable',
                           fullName=FAMILY + ' Variable', psName='RootwoVariable', version='Version ' + VERSION,
                           copyright='Copyright 2026. Drawn by equation; see the Rootwo README.'), mac=False)
    fb.setupOS2(version=4, usWeightClass=400, fsSelection=(1 << 7) | (1 << 6), sTypoAscender=round(ASCENT), sTypoDescender=round(DESCENT),
                sTypoLineGap=0, usWinAscent=2100, usWinDescent=620, sxHeight=round(X), sCapHeight=round(CAP), achVendID='RT2 ', fsType=0,
                yStrikeoutPosition=round(X / 2), yStrikeoutSize=166)
    fb.setupPost(underlinePosition=round(-X * .22), underlineThickness=133)
    return fb.font, bad


def build(outdir):
    keys = [(k, p) for k in WEIGHTS.values() for p in NORMS] + [(7, p) for p in MORE]
    with Pool(4) as pool:
        res = {r[0]: r[1:] for r in pool.map(draw_master, keys)}
    ref = res[7, 2][0]
    names = list(ref)
    order = ['.notdef', 'space', 'uni00A0'] + names
    cmap = {0x20: 'space', 0xA0: 'uni00A0'}
    for n in names:
        cmap.setdefault(G.unicode_of(n), n)
    for u, n in ((0x3BC, 'micro'), (0x2206, 'Delta'), (0x2010, 'hyphen'), (0x2011, 'hyphen'), (0x2219, 'periodcentered')):
        cmap.setdefault(u, n)
    sw = round(EM * 2 ** (-7 / 4) * .5 + 130)
    ds = DesignSpaceDocument()
    w = {u: pen(k) for u, k in WEIGHTS.items()}
    ds.addAxis(AxisDescriptor(tag='wght', name='Weight', minimum=100, default=400, maximum=900,
                              map=[(100, w[100]), (300, pen(8)), (400, w[400]), (700, pen(6)), (900, w[900])]))
    ds.addAxis(AxisDescriptor(tag='NORM', name='Norm p', minimum=1, default=2, maximum=8))
    lens = {}
    for u, k in WEIGHTS.items():
        for p in NORMS + (MORE if k == 7 else []):
            raw, shift, adv, kern, h = res[k, p]
            font, bad = master_font(raw, ref, shift, adv, h, order, cmap, sw)
            for n in names:
                c = font['glyf'][n]
                sig = (list(getattr(c, 'endPtsOfContours', [])), [f & 1 for f in getattr(c, 'flags', [])])
                if lens.setdefault(n, sig) != sig:
                    bad.append(n)
            if bad:
                print('incompatible at', u, p, sorted(set(bad)))
            s = SourceDescriptor(name=f'{u}-{p}', location={'Weight': w[u], 'Norm p': p}, font=font)
            ds.addSource(s)
    for nm, u, p in (('Thin', 100, 2), ('Light', 300, 2), ('Regular', 400, 2), ('Bold', 700, 2), ('Black', 900, 2),
                     ('Diamond', 400, 1), ('Squircle', 400, 4)):
        ds.addInstance(InstanceDescriptor(familyName=FAMILY + ' Variable', styleName=nm,
                                          location={'Weight': pen({100: 9, 300: 8, 400: 7, 700: 6, 900: 5}[u]), 'Norm p': p}))
    vf, _, _ = varLib.build(ds)
    kerns = {u: res[k, 2][3] for u, k in WEIGHTS.items()}
    pairs = sorted(set().union(*kerns.values()))
    code = feature_code({}, names)
    lines = []
    for a, b in pairs:
        v = {u: kerns[u].get((a, b), 0) for u in WEIGHTS}
        lines.append('  pos @%s @%s (%s);' % (a, b, ' '.join(f'wght={u}:{x}' for u, x in v.items())))
    code = code.replace('feature kern {\n', 'feature kern {\n' + '\n'.join(lines) + '\n')
    addOpenTypeFeaturesFromString(vf, code)
    gasp = newTable('gasp'); gasp.version = 1; gasp.gaspRange = {0xFFFF: 15}
    vf['gasp'] = gasp
    vf.save(f'{outdir}/ttf/Rootwo-Variable.ttf')
    vf.flavor = 'woff2'
    vf.save(f'{outdir}/woff2/Rootwo-Variable.woff2')
    return vf


if __name__ == '__main__':
    build(sys.argv[1])
