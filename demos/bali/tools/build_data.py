"""Turn the raw map layers into the small packs the page loads.
Usage: python build_data.py <raw_dir> <out_dir>
Local frame: metres, x = east, z = south, y = height above a 100 m datum; origin = Ubud Palace crossroads."""
import gzip, json, math, re, struct, sys, time
from collections import defaultdict
import numpy as np, pyarrow.parquet as pq, shapely, shapely.affinity, shapely.ops, shapely.wkb as wkb
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.strtree import STRtree
RAW, OUT = sys.argv[1:3]
T0 = time.time()
def log(*a): print(f'{time.time()-T0:6.1f}s', *a, flush=True)
LON0, LAT0 = 115.2625, -8.5069
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
X0, Z0, X1, Z1, CELL = -2048, -2048, 1536, 2560, 4
NX, NZ = (X1 - X0) // CELL + 1, (Z1 - Z0) // CELL + 1
WORLD = box(X0, Z0, X1, Z1)
def geo(b): return shapely.transform(shapely.force_2d(wkb.loads(b)), lambda c: np.c_[(c[:, 0] - LON0) * KX, -(c[:, 1] - LAT0) * KZ])
def rows(n): return pq.read_table(f'{RAW}/{n}.parquet').to_pylist()
def name(r): return ((r.get('names') or {}) or {}).get('primary')
def lines(g):
    if g.is_empty: return []
    if g.geom_type == 'LineString': return [g]
    return [p for p in getattr(g, 'geoms', []) if p.geom_type == 'LineString']
def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon']

# ---------------------------------------------------------------- terrain
d = np.load(f'{RAW}/dem15.npz'); n = 2 ** 15 * 256
gx, gz = np.meshgrid(X0 + np.arange(NX) * CELL, Z0 + np.arange(NZ) * CELL)
def dem_at(d, x, z, zoom):
    lon, lat = x / KX + LON0, -z / KZ + LAT0; n = 2 ** zoom * 256
    px = (lon + 180) / 360 * n - d['x0'] * 256
    py = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - d['y0'] * 256
    return px, py
dem = gaussian_filter(d['h'], 4.0)
px, py = dem_at(d, gx, gz, 15)
H = map_coordinates(dem, [py, px], order=1) - 100
log('terrain', H.shape, H.min(), H.max())
def samp(h, x, z): return map_coordinates(h, [(np.asarray(z) - Z0) / CELL, (np.asarray(x) - X0) / CELL], order=1, mode='nearest')
def resample(ls, step):
    n = max(1, int(round(ls.length / step)))
    return np.array([ls.interpolate(i / n, normalized=True).coords[0][:2] for i in range(n + 1)])

# ---------------------------------------------------------------- rivers: carve gorges
WATER = {'river': (9, 5.0, 16), 'stream': (3.2, 1.8, 7), 'drain': (1.0, .5, 2), 'ditch': (.8, .4, 2), 'canal': (1.6, .8, 3)}
rivers = []
for r in rows('water'):
    g = geo(r['geometry']).intersection(WORLD)
    if r['class'] in WATER:
        w, dep, run = WATER[r['class']]
        for ls in lines(g):
            if ls.length < 8: continue
            p = resample(ls, 5); y = gaussian_filter(samp(H, p[:, 0], p[:, 1]), 4, mode='nearest')
            y = np.minimum.accumulate(y) if y[0] >= y[-1] else np.minimum.accumulate(y[::-1])[::-1]
            rivers.append(dict(p=p, y=y - dep, w=w, dep=dep, run=run, k=r['class']))
H0 = H.copy()
for cls in ('river', 'stream'):
    rs = [r for r in rivers if r['k'] == cls]
    if not rs: continue
    P = np.vstack([r['p'] for r in rs]); Y = np.concatenate([r['y'] for r in rs]); w, dep, run = WATER[cls]
    dist, i = cKDTree(P).query(np.c_[gx.ravel(), gz.ravel()], distance_upper_bound=60)
    ok = np.isfinite(dist); dd = dist[ok]; yy = Y[i[ok]]
    t = np.clip((dd - w / 2 - 1) / run, 0, None)
    bed = yy - .9 + t ** 1.25 * dep * 1.25
    h = H.ravel(); h[ok] = np.where(dd < w / 2 + run * 2.4, np.minimum(h[ok], bed), h[ok])
H = gaussian_filter(H, .6)
log('rivers', len(rivers))

# ---------------------------------------------------------------- roads
CLASS = ['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'service', 'pedestrian', 'track', 'footway', 'path', 'steps', 'unclassified']
WIDTH = dict(trunk=7.2, primary=7, secondary=6.4, tertiary=5.4, residential=4.2, living_street=2.8, service=3.2, pedestrian=4, track=2.4, footway=1.7, path=1.5, steps=1.9, unclassified=4)
WALKED = re.compile(r'Raya Ubud|Monkey Forest|Hanoman|Dewisita|Dewi Sita|Suweta|Karna|Gootama|Sugriwa|Raya Pengosekan|Raya Peliatan|Cok Gede Rai|Raya Campuhan|Raya Sanggingan|Raya Andong|Bisma|Kajeng|Sri Wedari|Jembawan|Sukma')
names, name_ix = [], {}
def nid(s):
    if not s: return -1
    if s not in name_ix: name_ix[s] = len(names); names.append(s)
    return name_ix[s]
node_ix, node_xy, edges = {}, [], []
def node(cid, xy):
    if cid not in node_ix: node_ix[cid] = len(node_xy); node_xy.append(tuple(xy))
    return node_ix[cid]
def cut(ls, a, b): return shapely.ops.substring(ls, a, b, normalized=True)
def chaikin(p, it=2):
    for _ in range(it):
        if len(p) < 3: return p
        q = .75 * p[:-1] + .25 * p[1:]; r = .25 * p[:-1] + .75 * p[1:]
        m = np.empty((2 * len(q), 2)); m[0::2] = q; m[1::2] = r; m[0] = p[0]; m[-1] = p[-1]; p = m
    return p
for r in rows('segment'):
    if r['subtype'] != 'road' or r['class'] not in WIDTH: continue
    g = geo(r['geometry']); cl = r['class']; nm = name(r)
    w = next((v['value'] for v in (r['width_rules'] or []) if v['value']), None)
    w = min(max(w, 1.2), 9) if w else WIDTH[cl]
    if cl in ('trunk', 'primary') and w < 6: w = 6
    surf = next((v['value'] for v in (r['road_surface'] or []) if v['value']), None)
    ow = 0
    for a in r['access_restrictions'] or []:
        hd = (a.get('when') or {}).get('heading')
        if a.get('access_type') == 'denied' and hd and not (a['when'].get('mode')): ow = 1 if hd == 'backward' else 2
    cs = sorted(r['connectors'], key=lambda c: c['at'])
    ats = [(c['at'], c['connector_id']) for c in cs]
    if not ats or ats[0][0] > 1e-6: ats.insert(0, (0, r['id'] + 'a'))
    if ats[-1][0] < 1 - 1e-6: ats.append((1, r['id'] + 'b'))
    fl = [(v['between'] or [0, 1], v['values']) for v in (r['road_flags'] or [])]
    for (a, ca), (b, cb) in zip(ats, ats[1:]):
        if b - a < 1e-9: continue
        ls = cut(g, a, b)
        if ls.geom_type != 'LineString' or ls.length < .5: continue
        c = np.array(ls.coords)[:, :2]
        ins = [WORLD.contains(Point(q)) for q in c]
        if not any(ins): continue
        if not all(ins):
            ps = lines(ls.intersection(WORLD))
            if not ps: continue
            ls2 = max(ps, key=lambda q: q.length); c2 = np.array(ls2.coords)[:, :2]
            if np.hypot(*(c2[0] - c[0])) > .5: ca = r['id'] + f'c{a}'
            if np.hypot(*(c2[-1] - c[-1])) > .5: cb = r['id'] + f'd{b}'
            c = c2
        mid = (a + b) / 2; f = 0
        for (s, e), v in fl:
            if s <= mid <= e: f |= (1 if 'is_bridge' in v else 0) | (2 if 'is_tunnel' in v else 0) | (32 if 'is_covered' in v else 0)
        if ow: f |= 4
        if cl in ('trunk', 'primary', 'secondary', 'tertiary') and w >= 5: f |= 16
        cen = c.mean(0)
        if (nm and WALKED.search(nm) and cl not in ('footway', 'path', 'steps', 'living_street')) or (f & 16 and np.hypot(*cen) < 1500): f |= 8
        if ow == 2: c = c[::-1]; ca, cb = cb, ca
        p = resample(LineString(chaikin(c)), 4 if len(c) > 2 else 5)
        edges.append(dict(p=p, a=node(ca, p[0]), b=node(cb, p[-1]), c=CLASS.index(cl), w=w, f=f, n=nid(nm), s={'paved': 0, 'paving_stones': 1, 'unpaved': 2, 'dirt': 3, 'gravel': 4}.get(surf, 0 if cl not in ('path', 'track') else 3)))
log('edges', len(edges), 'nodes', len(node_xy), 'km', round(sum(len(e['p']) * 4 for e in edges) / 1000))
# heights along the network: smooth, but close to the ground; bridges float between their banks
off, V, lam = [], [np.array(node_xy)], [np.full(len(node_xy), .05)]
k = len(node_xy); I, J = [], []
bridge_nodes = set()
for e in edges:
    m = len(e['p']); ix = np.r_[e['a'], np.arange(k, k + m - 2), e['b']]; k += m - 2; off.append(ix)
    V.append(e['p'][1:-1]); lam.append(np.full(m - 2, 0 if e['f'] & 1 else (.05 if e['c'] < 9 else .25)))
    I.append(ix[:-1]); J.append(ix[1:])
    if e['f'] & 1: bridge_nodes |= {e['a'], e['b']}
V = np.vstack(V); lam = np.concatenate(lam); I = np.concatenate(I); J = np.concatenate(J)
base = samp(H0, V[:, 0], V[:, 1]); y = base.copy(); deg = np.bincount(I, minlength=k) + np.bincount(J, minlength=k)
for _ in range(900): y = (lam * base + np.bincount(I, y[J], k) + np.bincount(J, y[I], k)) / (lam + np.maximum(deg, 1e-9) )
for e, ix in zip(edges, off): e['y'] = y[ix]
log('road heights; max grade', max(np.abs(np.diff(e['y'])).max() / 4 for e in edges if len(e['y']) > 1))
P = []
GAP = next(q['span'] for q in json.load(open(f'{sys.path[0]}/sites.json')) if 'span' in q)   # x, z, radius
stream_t = cKDTree(np.vstack([r['p'] for r in rivers if r['k'] in ('river', 'stream')])); wt_near = lambda a: stream_t.query(a[:, :2])[0]
for e in edges:
    if e['f'] & 3: continue
    q = np.c_[e['p'], e['y']]; mid = (q[:-1] + q[1:]) / 2
    a = np.vstack([q, mid])
    if e['c'] >= 9: a = a[(np.hypot(a[:, 0] - GAP[0], a[:, 1] - GAP[1]) > GAP[2]) | (wt_near(a) > 5)]   # the dragon bridge spans its stream: no path dam under it
    if not len(a): continue
    P.append(np.c_[a, np.full(len(a), e['w'] / 2 + (1.6 if e['f'] & 8 else .5)), np.full(len(a), 3 if e['c'] < 5 else 1.5 if e['c'] < 9 else .7)])
P = np.vstack(P); dist, i = cKDTree(P[:, :2]).query(np.c_[gx.ravel(), gz.ravel()], k=5, distance_upper_bound=26)
ok = np.isfinite(dist); i2 = np.where(ok, i, 0)
edge = np.where(ok, np.maximum(dist - P[i2, 3], 0), 1e3); blend = np.where(P[i2, 4] > 1, 11, 5)
wt = np.where(ok, np.clip(1 - edge / blend, 0, 1) ** 2 * P[i2, 4] / (dist + .4) ** 2, 0)
near_big = np.min(np.where(ok & (P[i2, 4] > 1), edge / blend, 9), axis=1)  # real roads only: footpaths must not cut trenches through level sites
near = np.min(np.where(ok, edge / blend, 9), axis=1); ws = wt.sum(1)
rh = np.where(ws > 0, (wt * P[i2, 2]).sum(1) / np.maximum(ws, 1e-9), 0)
t = np.clip(1 - near, 0, 1); t = t * t * (3 - 2 * t); t = np.where(near <= 0, 1, t)
H = (H.ravel() * (1 - t) + rh * t).reshape(H.shape)
log('roads burned in')

# ---------------------------------------------------------------- land classes (4 m)
from PIL import Image, ImageDraw
LAND = dict(yard=0, paddy=1, jungle=2, grass=3, garden=4, water=5, pitch=6, cemetery=7, sanctuary=8, ridge=9, plaza=10)
def raster(ps, pad=0):
    im = Image.new('L', (NX, NZ)); dr = ImageDraw.Draw(im)
    for p in ps:
        dr.polygon([((x - X0) / CELL, (z - Z0) / CELL) for x, z in p.exterior.coords], fill=1)
        for h in p.interiors: dr.polygon([((x - X0) / CELL, (z - Z0) / CELL) for x, z in h.coords], fill=0)
    return np.asarray(im).astype(bool)
areas = defaultdict(list)
for t in ('land_use', 'land', 'land_cover', 'water'):
    for r in rows(t):
        for p in polys(geo(r['geometry']).buffer(0).intersection(WORLD)):
            areas[f"{t}:{r['subtype'] if t == 'land_cover' else r['class']}"].append((p, name(r)))
R = {k: raster([p for p, _ in v]) for k, v in areas.items()}
Z = np.zeros_like(H, bool); get = lambda k: R.get(k, Z)
B = []
for r in rows('building'):
    for p in polys(geo(r['geometry']).buffer(0)):
        if WORLD.contains(p.centroid) and p.area > 6: B.append((p, r))
bd = np.zeros(H.shape)
for p, _ in B: bd[int((p.centroid.y - Z0) / CELL), int((p.centroid.x - X0) / CELL)] += p.area
dens = gaussian_filter(bd, 6) / CELL ** 2
b_near = distance_transform_edt(bd == 0) * CELL
gzg, gxg = np.gradient(gaussian_filter(H0, 2), CELL); slope = np.hypot(gxg, gzg)
L = np.full(H.shape, LAND['garden'], np.uint8)
L[get('land_cover:forest') | get('land_cover:shrub')] = LAND['jungle']
L[(get('land_cover:crop')) & (dens < .06) & (b_near > 14) & (slope < .3)] = LAND['paddy']
L[dens > .10] = LAND['yard']
L[slope > .42] = LAND['jungle']
L[get('land:forest') | get('land:wood') | get('land:scrub')] = LAND['jungle']
L[(get('land_use:farmland')) & (b_near > 9)] = LAND['paddy']
L[get('land:grassland') | get('land_use:grass') | get('land_use:garden') | get('land_use:park')] = LAND['grass']
L[get('land_use:pitch')] = LAND['pitch']; L[get('land_use:cemetery')] = LAND['cemetery']
L[get('land_use:nature_reserve')] = LAND['sanctuary']
rp = np.vstack([e['p'] for e in edges if e['n'] >= 0 and names[e['n']] == 'Campuhan Ridge Walk'])
rd = cKDTree(rp).query(np.c_[gx.ravel(), gz.ravel()])[0].reshape(H.shape); L[(rd < 34) & (gz < -330)] = LAND['ridge']
for cls, w in (('river', 6), ('stream', 2.5)):
    q = np.vstack([r['p'] for r in rivers if r['k'] == cls]); dd = cKDTree(q).query(np.c_[gx.ravel(), gz.ravel()])[0].reshape(H.shape)
    L[(dd < w * 4) & (L != 9) & (L != 8) & (L != 6)] = LAND['jungle']; L[dd < w] = LAND['water']
log('land', {k: round(float((L == v).mean()), 3) for k, v in LAND.items()})

# ---------------------------------------------------------------- places
def cat(r): return (r.get('basic_category') or '') + ' ' + ((r.get('taxonomy') or {}).get('primary') or '')
KIND = [('temple', 'hindu_place|place_of_worship'), ('market', 'market'), ('cafe', 'cafe|coffee|bakery|ice_cream|smoothie|juice|dessert|gelato|yogurt'),
        ('food', 'restaurant|diner|food|bar$|bar |pub|bistro|steak|grill|pizz|warung'), ('spa', 'spa|massage|beauty|salon|barber|yoga|wellness'),
        ('stay', 'hotel|lodg|resort|hostel|rental_home|bed_and_breakfast|villa|homestay|inn'), ('craft', 'art|craft|gallery|jewel|souvenir|furniture|museum|antique'),
        ('grocery', 'grocery|convenience|supermarket|pharmacy|drug'), ('bank', 'bank|money|atm|currency'), ('rental', 'rental|motorcycle|bicycle|scooter|automotive|laundry|mobile_phone|tour|travel'),
        ('shop', 'store|shop|cloth|fashion|boutique|book|tattoo')]
KN = [k for k, _ in KIND]
BAD = re.compile(r'near|belvilla|hotel o |collection o|oyo|capital o|villa.*villa|\bpt\b|\bcv\b|real estate|driver|formerly|http|www|\.com|@|\+62|\d{4}|tattoo shop|dr\.|clinic|dokter|notaris|slot|casino|massage.*24|weed|shroom|mushroom', re.I)
OKC = re.compile(r'^[\w\s&\'’.,!\-éèêáàíóúüñç()+/]+$')
places, temples = [], []
for r in rows('place'):
    nm = name(r); 
    if not nm or r['confidence'] < .55 or r.get('operating_status') not in (None, 'open'): continue
    g = geo(r['geometry']); c = cat(r)
    if not WORLD.contains(g): continue
    kd = next((k for k, pat in KIND if re.search(pat, c)), None)
    if re.match(r'(pura|merajan) ', nm, re.I): kd = 'temple'
    if kd == 'temple':
        if re.match(r'(pura|merajan) ', nm, re.I): None if re.search(r'Gunung Lebah|Saraswati|Pura Desa Ubud|Dalem Agung|Puri Saren|Dalem Desa Pakraman', nm) else temples.append((nm.strip(), g.x, g.y, r['confidence']))
        continue
    if kd is None or BAD.search(nm) or not OKC.match(nm) or not 3 <= len(nm) <= 24: continue
    places.append(dict(n=nm.strip(), k=KN.index(kd), x=g.x, z=g.y, q=r['confidence']))
log('places', len(places), 'temples', len(temples))

# ---------------------------------------------------------------- landmark and temple sites
SITES = json.load(open(f'{sys.path[0]}/sites.json'))
roadpts = np.vstack([np.c_[e['p'], np.full(len(e['p']), j)] for j, e in enumerate(edges) if e['c'] < 9]); rtree = cKDTree(roadpts[:, :2])
def rect(x, z, w, d, rot):  # rot: direction the front faces, radians, 0 = south (+z), pi/2 = east
    c, s = math.cos(rot), math.sin(rot)
    return Polygon([(x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
site_polys = []
for s in SITES:
    s['poly'] = Polygon(s['clear']) if 'clear' in s else rect(s['x'], s['z'], s['w'], s['d'], s['rot']); site_polys.append(s['poly'])
sanctuary = [p for p, _ in areas['land_use:nature_reserve']]
roads_u = shapely.union_all([LineString(e['p']).buffer(e['w'] / 2 + .8) for e in edges if e['c'] < 9])
minor = [LineString(e['p']).buffer(e['w'] / 2) for e in edges if e['c'] >= 9]; minor_t = STRtree(minor)
shapely.prepare(roads_u); gen = []
for nm, x, z, q in sorted(temples, key=lambda t: -t[3]):
    p = Point(x, z)
    if any(s.distance(p) < 14 for s in site_polys) or any(s.contains(p) for s in sanctuary): continue
    dist, i = rtree.query((x, z)); best = None
    rx, rz, ej = roadpts[i]
    fx, fz = (rx - x, rz - z); f = math.hypot(fx, fz) or 1; rot = math.atan2(fx / f, fz / f) if dist > 1 else 0
    rot = round(rot / (math.pi / 2)) * (math.pi / 2)
    for (w, dd) in ((22, 30), (18, 24), (14, 18), (11, 13)):
        for rr in range(0, 22, 3):
            for a in range(0, 360, 30):
                X, Y_ = x + rr * math.cos(math.radians(a)), z + rr * math.sin(math.radians(a)); c = rect(X, Y_, w, dd, rot)
                if WORLD.contains(c) and not roads_u.intersects(c) and not any(s.intersects(c) for s in site_polys): best = (X, Y_, w, dd, c); break
            if best: break
        if best: break
    if best:
        gen.append(dict(id=f'temple{len(gen)}', kind='temple', name=nm, x=round(best[0], 1), z=round(best[1], 1), w=best[2], d=best[3], rot=round(rot, 4))); site_polys.append(best[4])
log('temple sites', len(gen))
# flatten site ground
for s, p in zip(SITES + gen, site_polys):
    if s.get('level') is False: continue
    m = raster([p.buffer(3)]); 
    if m.sum() < 4: continue
    lv = float(np.median(H[m])); s['y'] = round(lv, 2); dd = distance_transform_edt(~m) * CELL; t = np.clip(1 - dd / 9, 0, 1); t = t * t * (3 - 2 * t)
    keep = np.clip(near_big.reshape(H.shape) * 3, 0, 1); H = H * (1 - t * keep) + lv * t * keep
    L[raster([p])] = np.where(L[raster([p])] == 8, 8, LAND['plaza'])

# ---------------------------------------------------------------- buildings
KINDS = ['house', 'shop', 'villa', 'hotel', 'bale', 'hall', 'shed']
st = STRtree(site_polys); out = []; dropped = 0
bigroad = cKDTree(np.vstack([e['p'] for e in edges if e['c'] < 5])); 
pt = cKDTree([(p['x'], p['z']) for p in places]); rng = np.random.default_rng(7)
for p, r in B:
    p = p.simplify(.45)
    if p.geom_type != 'Polygon' or p.area < 6: continue
    c = p.centroid
    if any(site_polys[i].contains(c) or site_polys[i].intersection(p).area > p.area * .25 for i in st.query(p)): dropped += 1; continue
    if any(s.contains(c) for s in sanctuary): dropped += 1; continue
    if roads_u.intersects(p):   # footprints and road lines come from different surveys: nudge clear of the road, else trim
        moved = None
        dd, i = rtree.query((c.x, c.y)); v = np.array([c.x, c.y]) - roadpts[i, :2]; v = v / (np.hypot(*v) or 1)
        for m in (.6, 1.2, 1.8, 2.5, 3.2, 4):
            q = shapely.affinity.translate(p, *(v * m))
            if not roads_u.intersects(q): moved = q; break
        if moved is None:
            q = p.difference(roads_u.intersection(box(*p.bounds))); q = max(polys(q), key=lambda a: a.area) if polys(q) else None
            if q is None or q.area < max(9, p.area * .45): dropped += 1; continue
            q = q.buffer(-.2).simplify(.8)
            if q.geom_type != 'Polygon' or q.area < 9: dropped += 1; continue
            moved = q
        p = moved; c = p.centroid
    if any(minor[i].intersection(p).area > p.area * .4 for i in minor_t.query(p)): dropped += 1; continue
    o = p.minimum_rotated_rectangle
    if o.geom_type != 'Polygon': continue
    q = np.array(o.exterior.coords)[:4]; e1, e2 = q[1] - q[0], q[2] - q[1]; l1, l2 = np.hypot(*e1), np.hypot(*e2)
    if min(l1, l2) < 1.4: dropped += 1; continue
    cc = q.mean(0)
    dd, i = rtree.query((c.x, c.y)); ej = int(roadpts[i, 2]); e = edges[ej]; edge = p.distance(LineString(e['p'])) - e['w'] / 2
    f = roadpts[i, :2] - cc; face = math.atan2(f[0], f[1])
    # rect axis: rot such that local +z (front) is the rectangle side nearest to the road direction
    cand = [math.atan2(*(s * a / b)) for a, b in ((e1, l1), (e2, l2)) for s in (1, -1)]
    rot = min(cand, key=lambda a: abs(math.remainder(a - face, 2 * math.pi)))
    ax = e1 if min(abs(math.remainder(math.atan2(*(e1 / l1)) - rot, math.pi)), 9) < .3 else e2
    depth = np.hypot(*ax); width = l1 if ax is e2 else l2
    ix = min(max(int((c.y - Z0) / CELL), 0), NZ - 1), min(max(int((c.x - X0) / CELL), 0), NX - 1); de = dens[ix]
    area = p.area; fl = r.get('num_floors') or 0; cls = r.get('class')
    pads = L[max(ix[0] - 8, 0):ix[0] + 9, max(ix[1] - 8, 0):ix[1] + 9]; rural = (pads == LAND['paddy']).mean() + (pads == LAND['jungle']).mean()
    if cls == 'roof' or cls == 'shelter' or area < 20: kd = 'bale'
    elif edge < 8 and (e['c'] < 4 or (e['c'] == 4 and e['f'] & 8)) and area > 22: kd = 'shop'
    elif cls == 'hotel' or area > 520: kd = 'hotel' if cls != 'school' else 'hall'
    elif area > 330: kd = 'hall'
    elif rural > .3 and area > 45: kd = 'villa'
    else: kd = 'house'
    u = rng.random()
    if not fl: fl = {'shop': 1 + (u > .35) + (u > .88 and area > 60), 'house': 1 + (u > .78 and area > 60), 'villa': 1 + (u > .7), 'hotel': 2 + (u > .6), 'hall': 1 + (u > .75), 'bale': 1}[kd]
    out.append(dict(p=np.array(p.exterior.coords)[:-1], k=kd, fl=int(min(fl, 4)), r=(cc[0], cc[1], width, depth, rot), fit=area / (l1 * l2), e=ej, ed=edge, poly=p, pl=-1))
log('buildings', len(out), 'dropped', dropped, {k: sum(b['k'] == k for b in out) for k in KINDS})
# give each place the closest roadside building
bt = STRtree([b['poly'] for b in out]); used = 0
for j, pl in sorted(enumerate(places), key=lambda t: -t[1]['q']):
    pp = Point(pl['x'], pl['z']); c = [(out[i]['poly'].distance(pp) + max(out[i]['ed'], 0) * .8, i) for i in bt.query(pp.buffer(28)) if out[i]['pl'] < 0 and (out[i]['ed'] < 12) and out[i]['k'] != 'bale']
    if c:
        i = min(c)[1]; b = out[i]; b['pl'] = j; used += 1
        if pl['k'] != KN.index('stay') and b['k'] in ('house', 'villa') and b['ed'] < 6: b['k'] = 'shop'
log('places on buildings', used)
keep = sorted({b['pl'] for b in out if b['pl'] >= 0}); remap = {o: i for i, o in enumerate(keep)}; places = [places[i] for i in keep]
for b in out: b['pl'] = remap.get(b['pl'], -1)
out.sort(key=lambda b: (int((b['r'][1] - Z0) // 128), int((b['r'][0] - X0) // 128)))

# ---------------------------------------------------------------- points
KEEP = {'traffic_signals', 'bench', 'gate', 'artwork', 'bus_stop', 'motorcycle_parking', 'parking', 'fountain', 'bicycle_rental', 'atm', 'viewpoint', 'waste_basket', 'crossing', 'mobile_phone_tower', 'information'}
points = []
for r in rows('infrastructure'):
    if r['class'] in KEEP:
        g = geo(r['geometry']).representative_point()
        if WORLD.contains(g): points.append([r['class'], round(g.x, 1), round(g.y, 1), name(r) or ''])

# ---------------------------------------------------------------- write
sec = []
def add(k, a, dt): sec.append((k, np.asarray(a).astype(dt)))
def delta2d(a):  # residual from the plane predictor, small numbers compress well
    a = a.astype(np.int32); r = a.copy(); r[1:, 1:] = a[1:, 1:] - a[1:, :-1] - a[:-1, 1:] + a[:-1, :-1]; r[0, 1:] = np.diff(a[0]); r[1:, 0] = np.diff(a[:, 0]); return r
hq = np.round(H * 50).astype(np.int32); res = delta2d(hq); assert abs(res).max() < 32767, abs(res).max()
add('height', res, '<i2'); add('land', L, 'u1')
def dm(a): return np.round(np.asarray(a) * 10)
add('edgeMeta', [[e['a'], e['b'], e['c'], round(e['w'] * 10), e['f'], e['n'], e['s'], len(e['p'])] for e in edges], '<i2')
add('edgeXZ', np.vstack([dm(e['p']) for e in edges]), '<i2'); add('edgeY', np.concatenate([np.round(e['y'] * 50) for e in edges]), '<i2')
add('bldMeta', [[KINDS.index(b['k']), b['fl'], len(b['p']), min(255, round(b['fit'] * 255))] for b in out], 'u1')
add('bldRef', [[b['e'], b['pl'], min(32000, max(-100, round(b['ed'] * 10)))] for b in out], '<i2')
add('bldRect', [[*dm(b['r'][:4]), round(b['r'][4] * 10000)] for b in out], '<i2'); add('bldXZ', np.vstack([dm(b['p']) for b in out]), '<i2')
add('placeXZ', [[*dm((p['x'], p['z'])), p['k']] for p in places], '<i2')
add('waterMeta', [[list(WATER).index(r['k']), round(r['w'] * 10), len(r['p'])] for r in rivers], '<i2'); add('waterXZ', np.vstack([dm(r['p']) for r in rivers]), '<i2'); add('waterY', np.concatenate([np.round(r['y'] * 50) for r in rivers]), '<i2')
pools = [p for k in ('water:swimming_pool', 'water:pond') for p, _ in areas[k] if p.area > 8]
fields = [p.simplify(1) for p, _ in areas['land_use:farmland'] if p.area > 60]
js = dict(area='ubud', x0=X0, z0=Z0, x1=X1, z1=Z1, cell=CELL, nx=NX, nz=NZ, lon0=LON0, lat0=LAT0, kx=KX, kz=KZ, base=100, landClasses=list(LAND), roadClasses=CLASS, buildingKinds=KINDS, placeKinds=KN, waterClasses=list(WATER),
          names=names, places=[p['n'] for p in places], points=points, nodes=len(node_xy),
          sites=[{k: v for k, v in s.items() if k != 'poly'} for s in SITES] + gen,
          pools=[[round(v, 1) for xy in p.exterior.coords[:-1] for v in xy] for p in pools],
          fields=[[round(v, 1) for xy in p.exterior.coords[:-1] for v in xy] for p in fields],
          sanctuary=[[round(v, 1) for xy in p.simplify(1).exterior.coords[:-1] for v in xy] for p in sanctuary],
          credits='© OpenStreetMap contributors, Overture Maps Foundation, Google Open Buildings, Microsoft; heights: AWS Terrain Tiles (SRTM/NASA)')
body = b''; tab = []
for k, a in sec:
    body += b'\0' * (-len(body) % 8); b = a.tobytes(); tab.append([k, a.dtype.str[1:], len(body), a.size]); body += b
js['sections'] = tab; head = json.dumps(js, ensure_ascii=False, separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 8) % 8)
raw = struct.pack('<4sI', b'BALI', len(head)) + head + body
open(f'{OUT}/ubud.bin.gz', 'wb').write(gzip.compress(raw, 9, mtime=0)); log('pack', len(raw), len(gzip.compress(raw, 9)))
# far ground: all of Bali every 400 m, for the volcanoes on the horizon
d = np.load(f'{RAW}/dem_far.npz'); fx, fz = np.meshgrid(np.arange(-88000, 50001, 400), np.arange(-52000, 40001, 400)); px, py = dem_at(d, fx, fz, 10)
F = np.clip(np.round(map_coordinates(gaussian_filter(d['h'], .8), [py, px], order=1, mode='nearest')), -20, 3200).astype('<i2')
raw = struct.pack('<4s6i', b'FAR1', -88000, -52000, 400, F.shape[1], F.shape[0], 100) + F.tobytes(); open(f'{OUT}/far.bin.gz', 'wb').write(gzip.compress(raw, 9, mtime=0)); log('far', F.shape, F.max(), len(gzip.compress(raw, 9)))
