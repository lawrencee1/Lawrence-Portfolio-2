"""Draw a labelled overhead map of part of the pack, to see what is really there.
Usage: python map.py <pack.bin.gz> <out.png> <x0> <z0> <x1> <z1>"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np, matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection, LineCollection
from pack import load
J, A, H = load(sys.argv[1]); x0, z0, x1, z1 = map(float, sys.argv[3:7])
fig, ax = plt.subplots(figsize=(13, 13 * (z1 - z0) / (x1 - x0)), dpi=100); L = A['land'].reshape(J['nz'], J['nx'])
col = np.array([[228, 222, 210], [178, 214, 120], [70, 120, 70], [170, 200, 130], [200, 210, 160], [90, 150, 200], [130, 200, 120], [190, 190, 190], [40, 95, 60], [205, 205, 110], [240, 215, 170]], np.uint8)
gy, gx = np.gradient(H, 4); sh = np.clip(1 - (gx + gy) * .6, .55, 1.25)[..., None]
ax.imshow(np.clip(col[L] * sh, 0, 255).astype(np.uint8), extent=(J['x0'] - 2, J['x1'] + 2, J['z1'] + 2, J['z0'] - 2), interpolation='nearest')
em = A['edgeMeta'].reshape(-1, 8).astype(int); xz = A['edgeXZ'].reshape(-1, 2) / 10; o = 0; seg = {}; big = x1 - x0 > 1500
lab = {}
for m in em:
    p = xz[o:o + m[7]]; o += m[7]; seg.setdefault((m[2] < 4, m[2] < 9, bool(m[4] & 1)), []).append(p)
    if m[5] >= 0 and x0 < p[len(p) // 2][0] < x1 and z0 < p[len(p) // 2][1] < z1: lab.setdefault(m[5], []).append(p[len(p) // 2])
bm = A['bldMeta'].reshape(-1, 4).astype(int); bx = A['bldXZ'].reshape(-1, 2) / 10; o = 0; P = []; C = []; cc = ['#c96f4a', '#e0a030', '#a85fa0', '#4a6fc9', '#888888', '#5f3030', '#555555']
for m in bm:
    q = bx[o:o + m[2]]; o += m[2]
    if x0 < q[0][0] < x1 and z0 < q[0][1] < z1: P.append(q); C.append(cc[m[0]])
ax.add_collection(PolyCollection(P, facecolors=C, edgecolors='k', linewidths=0 if big else .4))
for (a, b, br), s in seg.items(): ax.add_collection(LineCollection(s, colors='red' if br else '#222' if a else '#555' if b else '#a07040', linewidths=(2.2 if a else 1.2 if b else .7), linestyles='-' if b else '--'))
if not big:
    for i, (n, q) in enumerate(zip(J['places'], A['placeXZ'].reshape(-1, 3))):
        if x0 < q[0] / 10 < x1 and z0 < q[1] / 10 < z1 and x1 - x0 < 420: ax.text(q[0] / 10, q[1] / 10, n, fontsize=5)
    for c, x, z, n in J['points']:
        if x0 < x < x1 and z0 < z < z1: ax.plot(x, z, 'b.', ms=4); ax.text(x, z, c, fontsize=5, color='b')
for s in J['sites']:
    if x0 < s['x'] < x1 and z0 < s['z'] < z1: ax.plot(s['x'], s['z'], 'm*', ms=9); ax.text(s['x'], s['z'], s['name'], color='m', fontsize=7)
for n, q in lab.items(): c = q[len(q) // 2]; ax.text(*c, J['names'][n], fontsize=6 if big else 8, color='navy', weight='bold')
ax.set_xlim(x0, x1); ax.set_ylim(z1, z0); ax.grid(alpha=.25); fig.tight_layout(); fig.savefig(sys.argv[2])
