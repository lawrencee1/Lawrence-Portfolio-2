// The heart of Ubud: palace, community hall, village temple, water garden, market, museum and the crossroads, each on its real site.
// Every place is built whole by the tile that holds its centre. The drawing is in lib/center_*.js.
import { Frame } from '../lib/center.js';
import { saraswati } from '../lib/center_saraswati.js';
import { palace } from '../lib/center_palace.js';
import { market, wantilan } from '../lib/center_market.js';
import { puradesa } from '../lib/center_puradesa.js';
import { lukisan } from '../lib/center_lukisan.js';
import { crossroads } from '../lib/center_cross.js';
import { bare } from '../lib/center_terrace.js';
const PLACES = { palace, wantilan, puradesa, saraswati, market, lukisan };
export function build(t, W, out) {
  for (const id in PLACES) { const s = W.site(id); if (!s || s.x < t.x0 || s.x >= t.x1 || s.z < t.z0 || s.z >= t.z1) continue; PLACES[id](new Frame(out, s.x, s.y ?? W.heightAt(s.x, s.z), s.z, s.rot, t.lod, W)); }
  crossroads(out, t, W); bare(t, W, out);
}
