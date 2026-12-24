// Placeholder houses: walls plus a hip roof. To be replaced by the Balinese architecture generator.
export function build(t, W, out) {
  const m = out.mesh('plaster'), r = out.mesh('roofTile');
  for (const i of W.buildingsIn(t.x0, t.z0, t.x1, t.z1)) { const b = W.building(i), y = W.heightAt(b.x, b.z), h = b.floors * 3.1; m.at(b.x, y, b.z, b.rot).box(0, h / 2 - .5, 0, b.w, h + 1, b.d, 0xe8dcc4, 'bt');
    const o = .7, w = b.w / 2 + o, d = b.d / 2 + o, k = Math.min(w, d), rh = k * .75, a = [-w, h, d], c = [w, h, d], e = [w, h, -d], f = [-w, h, -d], p = w > d ? [-(w - k), h + rh, 0] : [0, h + rh, d - k], q = w > d ? [w - k, h + rh, 0] : [0, h + rh, -(d - k)]; r.at(b.x, y, b.z, b.rot);
    if (w > d) { r.quad(a, c, q, p, 0xb5562f); r.quad(e, f, p, q, 0xb5562f); r.tri(c, e, q, 0xb5562f); r.tri(f, a, p, 0xb5562f); } else { r.tri(a, c, p, 0xb5562f); r.tri(e, f, q, 0xb5562f); r.quad(c, e, q, p, 0xb5562f); r.quad(f, a, p, q, 0xb5562f); }
    if (t.lod === 0) out.collide(b.x, b.z, b.w, b.d, b.rot, y - 1, y + h); }
}
