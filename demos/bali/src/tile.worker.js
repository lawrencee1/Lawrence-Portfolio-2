// Builds one map tile at a time, off the main thread.
import { World, fetchPack } from './world.js';
import { Out } from './mesh.js';
import { LAYERS } from './layers/index.js';
let W, only;
self.onmessage = async ({ data: m }) => {
  if (m.type === 'init') { try { W = new World(await fetchPack(m.url)); only = m.only; self.postMessage({ type: 'ready' }); } catch (e) { self.postMessage({ type: 'fail', error: String(e) }); } return; }
  const out = new Out(), t0 = performance.now(), cost = {};
  for (const [name, layer] of Object.entries(LAYERS)) {
    if (only && !only.includes(name)) continue;
    const t = performance.now(); try { layer.build(m.tile, W, out, m.opts); } catch (e) { console.error(`layer ${name} failed on tile`, m.tile, e.stack || e); } cost[name] = performance.now() - t;
  }
  const [p, buf] = out.pack(m.tile.lod === 0 && m.tile); self.postMessage({ type: 'tile', id: m.id, p, ms: performance.now() - t0, cost }, buf);
};
