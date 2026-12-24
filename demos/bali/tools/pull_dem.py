"""Download ground heights (AWS Terrain Tiles, terrarium encoding).
Usage: python pull_dem.py <out_dir>   writes dem15.npz (Ubud) and dem_far.npz (all of Bali, coarse)."""
import io, math, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
def grab(z, W, S, E, N, name):
    n = 2 ** z
    X = lambda lon: (lon + 180) / 360 * n
    Y = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(X(W)), int(X(E)), int(Y(N)), int(Y(S))
    def g(p):
        b = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{p[0]}/{p[1]}.png', timeout=30).read()
        a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(float)
        return p, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    out = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
    with ThreadPoolExecutor(16) as ex:
        for (x, y), a in ex.map(g, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]):
            out[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a
    np.savez(f'{sys.argv[1]}/{name}.npz', h=out, x0=x0, y0=y0, z=z)
    print(name, out.shape, out.min(), out.max())
grab(15, 115.236, -8.537, 115.284, -8.481, 'dem15')
grab(10, 114.40, -8.90, 115.75, -8.02, 'dem_far')
