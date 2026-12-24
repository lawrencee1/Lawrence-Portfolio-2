// Landmarks away from the centre: Monkey Forest, Campuhan, the museums and the Arjuna junction. Each place belongs to the tile that holds its middle.
import * as M from '../lib/outer_monkey.js';
import * as P from '../lib/outer_west.js';
const PLACES = { monkeybridge: M.bridge, dalemagung: M.dalemAgung, monkeygate: M.lobby, gununglebah: P.gunungLebah, dalemubud: P.dalemUbud, blanco: P.blanco, neka: P.neka, arjuna: P.arjunaStatue };
export function build(t, W, out) {
  for (const id in PLACES) { const s = W.site(id); if (s && s.x >= t.x0 && s.x < t.x1 && s.z >= t.z0 && s.z < t.z1) PLACES[id](out, W, s, t.lod); }
  if (t.lod < 2 && t.x0 < -700 && t.x1 > -880 && t.z0 < -270) P.ridge(t, W, out);
  if (!t.lod) M.paths(t, W, out);
}
