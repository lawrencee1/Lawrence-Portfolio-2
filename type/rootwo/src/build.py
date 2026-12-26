"""Build one static font from a style description."""
import os
from math import atan, tan

import numpy as np
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.ttLib import newTable
from fontTools.ttLib.tables._g_l_y_f import Glyph as TTGlyph

import glyphs as G
from geometry import ASC, CAP, DESC, EM, X, Params
from outline import FAR, YS, Spacer, flatten, profile, smear, to_path, tt_glyph, union

FAMILY = 'Rootwo'
VERSION = '1.000'
ASCENT = CAP + X / 2            # capitals sit exactly in the middle of the line box
DESCENT = DESC

KERN_L = [n for n in ('A B C D E F G J K L O P Q R S T U V W X Y Z Thorn Eth a b c e f g h k m n o p q r s t u v w x y z '
                      'germandbls oslash Oslash two four six seven nine zero '
                      'period comma quoteright quotedblright quoteleft quotedblleft quotesingle hyphen endash slash').split()]
KERN_R = [n for n in ('A C G J O Q S T U V W X Y Z a c d e f g m n o p q r s t u v w x y z oslash Oslash ae oe AE '
                      'zero one two four six seven nine '
                      'period comma quoteright quotedblright quoteleft quotedblleft quotesingle hyphen endash slash').split()]


def base_of(name):
    return G.COMP[name][0] if name in G.COMP else name


def kerning(info, s0, strength=.80):
    """Pairs whose shared white is larger than two straight stems' are pulled together, within a safe distance."""
    zc, zl = (YS >= 0) & (YS <= CAP), (YS >= 0) & (YS <= X)
    lim = X * .46
    out = {}
    dmin = s0 * .62
    for a in KERN_L:
        for b in KERN_R:
            ka, kb = info[a]['kind'], info[b]['kind']
            digits = 'zero one two three four five six seven eight nine'.split()
            if a in digits and b in digits:
                continue
            low = ka == 'lc' and kb == 'lc'
            z = zl if low else zc
            raw = info[a]['R'] + info[b]['L']
            both = (info[a]['R'] < FAR / 2) & (info[b]['L'] < FAR / 2)
            m = np.minimum(raw, lim)[z].mean()
            straight = 2 * s0 * (1.0 if low else 1.06)
            # what the spacing solver already accepts for a flat neighbour on each side
            ref = straight + (.13 if low else .16) * X
            k = -(m - ref) * strength
            k = min(k, 0)
            near = (smear(info[a]['R'], 3) + smear(info[b]['L'], 3)).min()
            if k < 0:
                k = max(k, dmin - near if near < FAR / 2 else k, -.17 * EM)
                k = min(k, 0)
            if near < s0 * .7:                                  # hooks that would touch their neighbour
                k = max(k, s0 * .8 - near)
            if abs(k) >= 14:
                out[a, b] = round(k)
    return out


def feature_code(kern, names):
    cls = {}
    for n in names:
        cls.setdefault(base_of(n) if base_of(n) not in ('dotlessi', 'dotlessj') else n, []).append(n)
    fea = ['languagesystem DFLT dflt;', 'languagesystem latn dflt;']
    for b in sorted(set(KERN_L) | set(KERN_R)):
        fea.append('@%s = [%s];' % (b, ' '.join(cls.get(b, [b]))))
    fea.append('feature kern {')
    for (a, b), v in sorted(kern.items()):
        fea.append('  pos @%s @%s %d;' % (a, b, v))
    fea.append('} kern;')
    fea.append('feature frac { sub one slash two by onehalf; sub one slash four by onequarter; sub three slash four by threequarters; } frac;')
    fea.append('feature ordn { sub a by ordfeminine; sub o by ordmasculine; } ordn;')
    return '\n'.join(fea)


def mono_params(name, P0, advance):
    """Solve the width factor so that every letter fills the same cell."""
    wide = name in ('m', 'w', 'M', 'W', 'at', 'percent', 'ae', 'oe', 'AE', 'OE', 'numbersign', 'copyright', 'registered',
                    'perthousand', 'onehalf', 'onequarter', 'threequarters', 'uni1E83', 'uni1E81', 'uni1E85', 'uni0175',
                    'uni1E82', 'uni1E80', 'uni1E84', 'uni0174', 'trademark', 'infinity', 'ellipsis', 'emdash',
                    'guillemotleft', 'guillemotright')
    kind = G.kind_of(name)
    target = advance * (.90 if wide else .76 if kind == 'lc' else .79)
    base = base_of(name)
    if base in ('i', 'l', 'dotlessi', 'I', 'one'):
        target = advance * .70
    if base in ('j', 'dotlessj'):
        target = advance * .56
    if base in ('r', 't', 'f', 'J', 's', 'c'):
        target = advance * .72
    if base in 'AVWXYvwxy' and len(base) == 1:
        target = advance * .88
    k = .8 if base in ('m', 'w', 'M', 'W', 'at', 'percent') else .62 if wide else 1.0
    def par(s):
        return Params(w=P0.w * k, h=P0.h * (k if k == 1 else k * 1.15), p=P0.p, sx=s, mono=True, nq=P0.nq)
    if kind in ('pt', 'hi') or name in ('hyphen', 'uni00AD', 'bar', 'brokenbar', 'parenleft', 'parenright', 'bracketleft',
                                        'bracketright', 'braceleft', 'braceright', 'bullet', 'fraction', 'integral',
                                        'guilsinglleft', 'guilsinglright', 'degree'):
        q = par(1.0)
        b = G.make(name, q).bounds()
        if b[2] - b[0] <= advance * .9:
            return q
    lo, hi = .15, 2.4
    for _ in range(24):
        m = (lo + hi) / 2
        b = G.make(name, par(m)).bounds()
        if b[2] - b[0] > target:
            hi = m
        else:
            lo = m
    return par(lo)


class Style:
    def __init__(self, name, wclass=400, params=None, slant=0.0, effect=None, tight=1.0, spacing_w=None, mono=0,
                 family=None, sub=None, note='', kern=True, wider=0):
        self.name, self.wclass, self.params, self.slant = name, wclass, params or {}, slant
        self.effect, self.tight, self.mono, self.spacing_w, self.note = effect, tight, mono, spacing_w, note
        self.family, self.sub, self.kern, self.wider = family or FAMILY, sub or name, kern, wider


def outlines(style):
    """name -> (pathops path, polygons, params) before spacing."""
    P0 = Params(**style.params)
    out = {}
    for n in G.names():
        P = mono_params(n, P0, style.mono) if style.mono else P0
        g = G.make(n, P)
        path = style.effect(g, P, n) if style.effect else union(g.contours)
        out[n] = path
    return P0, out


def metrics(style, P0, paths):
    sp = Spacer(style.spacing_w or P0.w, tight=style.tight)
    info, adv = {}, {}
    for n, path in paths.items():
        polys = flatten(path)
        allp = np.concatenate(polys)
        xmin, xmax = allp[:, 0].min(), allp[:, 0].max()
        L, R = profile(polys)
        kind = G.kind_of(n)
        # an accent never changes the width of its letter
        if n in G.COMP:
            b = base_of(n)
            l, a = info[b]['shift'], adv[b]
            info[n] = dict(kind=kind, shift=l)
            adv[n] = a
            continue
        l, r = sp.bearings((L, R), kind, xmin, xmax)
        if style.mono:
            w = xmax - xmin
            l = (style.mono - w) / 2
            if n in ('j', 'dotlessj'):
                l -= style.mono * .06
            if n in ('r', 'f', 't'):
                l += style.mono * .02
            r = style.mono - w - l
        shift = l - xmin
        a = round(l + xmax - xmin + r + style.wider)
        info[n] = dict(kind=kind, shift=shift + style.wider / 2, L=np.minimum(L + shift, FAR), R=np.minimum(a - (R + shift), FAR))
        adv[n] = a
    return sp, info, adv


def shifted(path, dx, slant=0.0):
    import pathops
    return path.transform(1, 0, slant, 1, dx - slant * X / 2, 0) if slant else path.transform(1, 0, 0, 1, dx, 0)


def build(style, outdir):
    P0, paths = outlines(style)
    sp, info, adv = metrics(style, P0, paths)
    order = ['.notdef', 'space', 'uni00A0'] + list(paths)
    glyf, hmtx = {}, {}
    P = P0
    nd = G.Glyph(Params(w=90, h=90))
    nd.rect(100, 0, 900, CAP)
    nd.add([(190, 90), ('L', (190, CAP - 90)), ('L', (810, CAP - 90)), ('L', (810, 90)), ('L', (190, 90))], hole=True)
    glyf['.notdef'] = tt_glyph(to_path(nd.contours))
    hmtx['.notdef'] = 1000
    sw = style.mono or round(EM * 2 ** (-7 / 4) * .5 * (1 + (style.tight - 1) * .5) + 130 + style.wider * .6)
    for s in ('space', 'uni00A0'):
        glyf[s], hmtx[s] = TTGlyph(), sw
    for n, path in paths.items():
        glyf[n] = tt_glyph(shifted(path, info[n]['shift'], style.slant))
        hmtx[n] = adv[n]
    kern = kerning(info, sp.s0) if style.kern and not style.mono else {}
    fb = FontBuilder(EM, isTTF=True)
    fb.setupGlyphOrder(order)
    cmap = {0x20: 'space', 0xA0: 'uni00A0'}
    for n in paths:
        u = G.unicode_of(n)
        if u and u not in cmap:
            cmap[u] = n
    cmap.setdefault(0x3BC, 'micro'); cmap.setdefault(0x2206, 'Delta'); cmap.setdefault(0x2010, 'hyphen')
    cmap.setdefault(0x2011, 'hyphen')
    cmap.setdefault(0x2219, 'periodcentered')
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyf)
    gt = fb.font['glyf']
    fb.setupHorizontalMetrics({n: (hmtx[n], getattr(gt[n], 'xMin', 0) if gt[n].numberOfContours else 0) for n in order})
    fb.setupHorizontalHeader(ascent=round(ASCENT), descent=round(DESCENT), lineGap=0)
    finish(fb, style, P0, kern, order, outdir)
    return P0, info, adv, kern


def finish(fb, style, P0, kern, order, outdir):
    it = bool(style.slant)
    ps = (style.family.replace(' ', '') + '-' + style.sub.replace(' ', ''))
    linked = style.sub in ('Regular', 'Bold', 'Italic', 'Bold Italic')
    names = dict(copyright='Copyright 2026. Drawn by equation; see the Rootwo README.',
                 familyName=style.family if linked else f'{style.family} {style.sub}'.replace(' Regular', ''),
                 styleName=style.sub if linked else 'Regular',
                 uniqueFontIdentifier=f'{VERSION};{ps}', fullName=f'{style.family} {style.sub}', psName=ps, version=f'Version {VERSION}')
    if not linked:
        names['typographicFamily'], names['typographicSubfamily'] = style.family, style.sub
    fb.setupNameTable(names, mac=False)
    sel = (1 << 7) | (1 if it else 0) | (1 << 5 if style.sub in ('Bold', 'Bold Italic') else 0)
    if not it and style.sub not in ('Bold', 'Bold Italic'):
        sel |= 1 << 6
    fb.setupOS2(version=4, usWeightClass=style.wclass, usWidthClass=5, fsSelection=sel, sTypoAscender=round(ASCENT),
                sTypoDescender=round(DESCENT), sTypoLineGap=0, usWinAscent=2100, usWinDescent=620, sxHeight=round(X),
                sCapHeight=round(CAP), achVendID='RT2 ', fsType=0, yStrikeoutPosition=round(X / 2), yStrikeoutSize=round(P0.h),
                xAvgCharWidth=round(np.mean([a for a, _ in fb.font['hmtx'].metrics.values()])))
    if style.mono:
        fb.font['OS/2'].panose.bProportion = 9
    fb.font['OS/2'].recalcUnicodeRanges(fb.font)
    fb.setupPost(underlinePosition=round(-X * .22), underlineThickness=round(P0.h * .8), isFixedPitch=int(bool(style.mono)),
                 italicAngle=-round(np.degrees(atan(style.slant)), 3) if it else 0)
    fb.font['head'].macStyle = (1 if style.sub in ('Bold', 'Bold Italic') else 0) | (2 if it else 0)
    fb.font['hhea'].caretSlopeRise, fb.font['hhea'].caretSlopeRun = (1000, round(1000 * style.slant)) if it else (1, 0)
    gasp = newTable('gasp'); gasp.version = 1; gasp.gaspRange = {0xFFFF: 15}
    fb.font['gasp'] = gasp
    prep = newTable('prep')
    from fontTools.ttLib.tables.ttProgram import Program
    prep.program = Program(); prep.program.fromBytecode(bytes([0xB8, 0x01, 0xFF, 0x85, 0xB0, 0x04, 0x8D]))
    fb.font['prep'] = prep
    addOpenTypeFeaturesFromString(fb.font, feature_code(kern, [n for n in order if n in G.REG or n in G.COMP]))
    os.makedirs(outdir + '/ttf', exist_ok=True); os.makedirs(outdir + '/woff2', exist_ok=True)
    fb.font.save(f'{outdir}/ttf/{ps}.ttf')
    fb.font.flavor = 'woff2'
    fb.font.save(f'{outdir}/woff2/{ps}.woff2')
    fb.font.flavor = None
    style.ps = ps
