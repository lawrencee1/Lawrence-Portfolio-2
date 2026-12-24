"""Read ubud.bin.gz back into Python (for maps and checks)."""
import gzip, json, struct
import numpy as np
def load(path):
    raw = gzip.decompress(open(path, 'rb').read()); n = struct.unpack('<I', raw[4:8])[0]; J = json.loads(raw[8:8 + n]); b = 8 + n
    A = {k: np.frombuffer(raw, dtype='<' + t if t[0] != 'u' else t, count=c, offset=b + o) for k, t, o, c in J['sections']}
    r = A['height'].reshape(J['nz'], J['nx']).astype(np.int64); a = r.copy(); a[0] = np.cumsum(r[0]); a[:, 0] = np.cumsum(r[:, 0])
    a[1:, 1:] = 0; m = r.copy(); m[0] = 0; m[:, 0] = 0; a = np.cumsum(np.cumsum(m, 0), 1) + a[0][None, :] + a[:, 0][:, None] - a[0, 0]
    return J, A, a / 50
