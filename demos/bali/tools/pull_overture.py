"""Download the raw map layers for one area from Overture Maps (open data, public S3 bucket).
Usage: python pull_overture.py <out_dir> <theme> <type>     e.g.  python pull_overture.py raw buildings building
Layers used: buildings/building, transportation/segment, places/place, base/{land_use,land_cover,land,water,infrastructure}
"""
import os, sys
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
RELEASE = '2026-12-16.0'
W, S, E, N = 115.243, -8.530, 115.277, -8.488   # central Ubud
out, theme, typ = sys.argv[1:4]
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY') or None)
d = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={typ}/', filesystem=s3, format='parquet')
f = (pc.field('bbox', 'xmin') < E) & (pc.field('bbox', 'xmax') > W) & (pc.field('bbox', 'ymin') < N) & (pc.field('bbox', 'ymax') > S)
t = d.to_table(filter=f)
pq.write_table(t, f'{out}/{typ}.parquet')
print(typ, t.num_rows)
