// Pose inference. Normally runs as a module worker; tracker.js imports `Detector` straight into the
// page when the browser cannot run it in a worker.
import { PoseLandmarker } from '../../vendor/mediapipe/vision_bundle.mjs';

// The library reports usage counts to its maker about a minute after it starts, with no switch to turn that off.
// This page promises that nothing is sent, so requests to any other address are refused. vercel.json says the same in a header.
const HOME = new URL(import.meta.url).origin, ownFetch = self.fetch.bind(self);
self.fetch = (what, init) => (new URL(what?.url ?? what, import.meta.url).origin === HOME ? ownFetch(what, init) : Promise.reject(new TypeError('This page sends nothing to other sites')));

const LOADER = new URL('../../vendor/mediapipe/vision_wasm_module_internal.js', import.meta.url).href;
const W = 640, H = 480;

const makeCanvas = (w, h) => {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
};

/** 'hardware', 'software' (the GPU delegate would crawl there) or 'none'. */
function graphics() {
  const gl = makeCanvas(1, 1).getContext('webgl2');
  if (!gl) return 'none';
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) ? 'software' : 'hardware';
}

/** A plain drawn figure: enough for the model to find a person, so both of its networks get warmed up. */
function drawDummy(g) {
  g.fillStyle = '#c9cfd2'; g.fillRect(0, 0, W, H);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (color, width, ...p) => {
    g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  };
  const skin = '#c98f6b', shirt = '#2f4a66', dark = '#23262b';
  line(dark, 34, 304, 285, 298, 365, 296, 440); line(dark, 34, 336, 285, 342, 365, 344, 440);
  line(shirt, 26, 286, 152, 254, 205, 250, 232); line(shirt, 26, 354, 152, 386, 205, 390, 232);
  line(skin, 19, 252, 226, 262, 286); line(skin, 19, 388, 226, 378, 286);
  g.fillStyle = shirt; g.beginPath(); g.roundRect(278, 136, 84, 158, 24); g.fill();
  line(skin, 24, 320, 120, 320, 142);
  g.fillStyle = skin; g.beginPath(); g.ellipse(320, 92, 27, 35, 0, 0, 7); g.fill();
  g.fillStyle = dark; g.beginPath(); g.ellipse(320, 68, 29, 18, 0, 3, 6.5); g.fill();
  for (const x of [310, 330]) { g.beginPath(); g.arc(x, 90, 3, 0, 7); g.fill(); }
  line('#7d3f35', 3, 312, 110, 328, 110); line('#a86f50', 3, 320, 93, 319, 101);
}

export class Detector {
  /** wasm: compiled WebAssembly.Module, model: Blob, delegate: 'auto' | 'GPU' | 'CPU'. */
  static async create({ wasm, model, delegate = 'auto' }) {
    const gfx = graphics();
    if (gfx === 'none') throw new Error('no-webgl');
    const d = new Detector();
    d.delegate = delegate === 'auto' ? (gfx === 'software' ? 'CPU' : 'GPU') : delegate;
    d.last = 0;
    // Loading the glue code ourselves works the same in a worker and in a page, and handing over an
    // already compiled module makes a restart or a model change almost instant.
    self.ModuleFactory = (await import(LOADER)).default;
    self.Module = { instantiateWasm: (imports, done) => { WebAssembly.instantiate(wasm, imports).then((i) => done(i, wasm)); return {}; } };
    const canvas = makeCanvas(1, 1);
    canvas.addEventListener('webglcontextlost', () => d.onlost?.());
    d.task = await PoseLandmarker.createFromOptions({ wasmLoaderPath: '', wasmBinaryPath: '' }, {
      baseOptions: { modelAssetBuffer: new Uint8Array(await model.arrayBuffer()), delegate: d.delegate },
      canvas, runningMode: 'VIDEO', numPoses: 1,
      // Slightly forgiving: motion blur in a fast punch must not drop the player.
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.4, minTrackingConfidence: 0.4,
    });
    d.warmUp();
    // Some graphics drivers run the model without an error and return nonsense: the figure is the proof.
    if (d.delegate === 'GPU' && !d.warmed) { d.close(); throw new Error('the graphics chip gives wrong results'); }
    return d;
  }

  warmUp() {
    const c = makeCanvas(W, H), g = c.getContext('2d');
    drawDummy(g);
    let found = false;
    for (let i = 1; i <= 3; i++) found = !!this.detect(c, i).world || found;
    g.fillStyle = '#888'; g.fillRect(0, 0, W, H);
    for (let i = 4; i <= 5; i++) this.detect(c, i);   // forget the figure again
    this.warmed = found;
  }

  /** Returns the raw frame message of the contract. */
  detect(image, t) {
    const a = performance.now();
    this.last = Math.max(this.last + 1, t);            // the graph rejects a timestamp that does not grow
    const r = this.task.detectForVideo(image, this.last);
    const world = r.worldLandmarks?.[0], pic = r.landmarks?.[0], seen = world?.length === 33 && pic?.length === 33;
    const out = { type: 'pose', t, inferMs: 0, world: null, image: null };
    if (seen) {
      const all = new Float32Array(33 * 8);            // one buffer, two views: a single transfer
      out.world = all.subarray(0, 132); out.image = all.subarray(132);
      for (let i = 0, k = 0; i < 33; i++, k += 4) {
        const w = world[i], p = pic[i];
        all[k] = w.x; all[k + 1] = w.y; all[k + 2] = w.z; all[k + 3] = w.visibility ?? 0;
        all[132 + k] = p.x; all[133 + k] = p.y; all[134 + k] = p.z; all[135 + k] = p.visibility ?? 0;
      }
    }
    r.close?.();
    out.inferMs = performance.now() - a;
    return out;
  }

  close() { try { this.task.close(); } catch { /* already gone */ } }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let detector = null, paused = false, skew = 0;
  const fail = (where, e) => self.postMessage({ type: 'error', where, message: String(e?.message || e) });

  const run = (image, t) => {
    try {
      const m = detector.detect(image, t);
      self.postMessage(m, m.world ? [m.world.buffer] : []);
    } catch (e) { fail('detect', e); } finally { image?.close?.(); }
  };

  // Camera frames straight from the track, without waiting for the page to paint. The browser keeps
  // only the newest unread frame, so each read is as fresh as it gets.
  const follow = async (readable) => {
    const reader = readable.getReader();
    let lead = Infinity;
    for (;;) {
      const { value: frame, done } = await reader.read();
      if (done) return;
      if (paused) { frame.close(); continue; }
      // Frame timestamps use the camera's own clock. The smallest delay seen so far maps them to the
      // page's clock; the slow leak follows drift between the two.
      const now = performance.now() + skew, ts = frame.timestamp / 1000;
      lead = Math.min(lead + 0.02, now - ts);
      if (now - ts - lead > 1000) lead = now - ts;
      run(frame, ts + lead);
    }
  };

  self.onmessage = async ({ data: m }) => {
    if (m.type === 'frame') run(m.frame, m.t);
    else if (m.type === 'follow') follow(m.readable).catch((e) => fail('follow', e));
    else if (m.type === 'pause') paused = m.on;
    else if (m.type === 'init') {
      skew = performance.timeOrigin - m.origin;
      try {
        detector = await Detector.create(m);
        detector.onlost = () => fail('detect', 'graphics context lost');
        self.postMessage({ type: 'ready', delegate: detector.delegate });
      } catch (e) { fail('init', e); }
    }
  };
}
