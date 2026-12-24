// Webcam to raw pose frames, with as little delay as the browser allows. Everything stays on the
// device: the only requests are for this site's own model files.
const at = (p) => new URL(p, import.meta.url).href;
const WASM = at('../../vendor/mediapipe/vision_wasm_module_internal.wasm');
const MODELS = { full: at('../../vendor/mediapipe/pose_full.task'), lite: at('../../vendor/mediapipe/pose_lite.task') };
// Real sizes in bytes. The content-length header counts compressed bytes, so progress cannot trust it.
export const SIZES = { [WASM]: 13793942, [MODELS.full]: 9398198, [MODELS.lite]: 5777746 };

const TEXT = {
  insecure: 'The camera only works on a secure page. Open this page with https and try again.',
  unsupported: 'This browser cannot track you. Use a current version of Chrome, Edge, Firefox or Safari.',
  blocked: 'The camera is blocked for this page. Allow it in your browser settings, then try again.',
  dismissed: 'Camera access was not allowed. Try again and choose Allow when the browser asks.',
  system: 'Your computer is blocking the camera. Allow it for this browser in the privacy settings, then try again.',
  nocamera: 'No camera found. Plug one in or switch it on, then try again.',
  busy: 'The camera is in use by another app. Close video calls and camera apps, then try again.',
  unplugged: 'Plug it back in to carry on.',
  silent: 'The camera stopped sending pictures. Check its cover or privacy switch.',
  files: 'The tracking files did not load. Check your connection and try again.',
  crashed: 'Tracking stopped working. Reload the page to try again.',
  unknown: 'The camera could not start. Unplug it or restart the browser, then try again.',
};
class TrackError extends Error { constructor(code) { super(TEXT[code]); this.code = code; } }

const FULL_LIMIT = 28, GPU_LITE_LIMIT = 45, WINDOW = 2000;   // ms
const RESTARTS = 3;

/* ---------- files ---------- */

const files = new Map();   // url -> Promise, shared by every start, restart and model change
const loaded = new Map();  // url -> {got, size}

function load(url, isWasm) {
  if (files.has(url)) return files.get(url);
  const p = (async () => {
    let res;
    for (const wait of [600, 2000, 5000, 0]) {          // a file that is refused or lost once usually comes the next time
      res = await fetch(url).catch(() => null);
      if (res?.ok || !wait) break;
      await new Promise((r) => setTimeout(r, wait));
    }
    if (!res?.ok) throw new Error(`${res?.status ?? 'no answer'} ${url}`);
    const seen = { got: 0 };
    loaded.set(url, seen);
    const reader = res.body.getReader();
    const body = new ReadableStream({
      async pull(c) {
        const { value, done } = await reader.read();
        if (done) { seen.got = SIZES[url]; c.close(); return; }
        seen.got += value.byteLength; c.enqueue(value);
      },
    });
    const type = isWasm ? 'application/wasm' : 'application/octet-stream';
    const out = new Response(body, { headers: { 'content-type': type } });
    if (!isWasm) return out.blob();
    return WebAssembly.compileStreaming ? WebAssembly.compileStreaming(out) : WebAssembly.compile(await out.arrayBuffer());
  })();
  files.set(url, p);
  p.catch(() => files.delete(url));   // so that trying again really tries again
  return p;
}
const loadAll = async (model) => { const [wasm, blob] = await Promise.all([load(WASM, true), load(MODELS[model])]); return { wasm, model: blob }; };
/** What to show while waiting: the download as it really is, then a line without a bar while the model starts. */
function progressOf(model) {
  let got = 0, size = 0;
  for (const u of [WASM, MODELS[model]]) { got += Math.min(loaded.get(u)?.got ?? 0, SIZES[u]); size += SIZES[u]; }
  if (got >= size) return { message: 'Waking up the tracker.' };
  return { message: 'Loading the tracker.', progress: got / size, detail: `${Math.floor(got / 1e6)} of ${Math.round(size / 1e6)} MB. Only the first visit has to wait for this.` };
}

/* ---------- engine: one detector, in a worker or in the page ---------- */

class Engine {
  /** The worker's own files can fail to arrive too. A new worker asks for them again. */
  static async open(options) {
    for (const wait of [800, 2500, 0]) {
      try { return await Engine.#open(options); } catch (e) {
        if (!wait || !/failed to load|dynamically imported|importing a module|error loading/i.test(e.message)) throw e;
        await new Promise((r) => setTimeout(r, wait));
      }
    }
  }
  static async #open({ model, delegate, inline }) {
    const e = new Engine();
    e.model = model; e.inline = inline; e.busy = false; e.sentAt = 0;
    const assets = await loadAll(model).catch(() => { throw new TrackError('files'); });
    if (inline) {
      const { Detector } = await import('./pose-worker.js');
      e.detector = await Detector.create({ ...assets, delegate });
      e.detector.onlost = () => e.onfail?.('graphics context lost');
      e.delegate = e.detector.delegate;
      return e;
    }
    const w = e.worker = new Worker(at('./pose-worker.js'), { type: 'module' });
    try {
      await new Promise((ok, no) => {
        const timer = setTimeout(() => no(new Error('worker start timed out')), 45000);
        w.onerror = (ev) => { clearTimeout(timer); no(new Error(ev.message || 'worker failed to load')); };
        w.onmessage = ({ data }) => { clearTimeout(timer); e.delegate = data.delegate; data.type === 'ready' ? ok() : no(new Error(data.message)); };
        w.postMessage({ type: 'init', ...assets, delegate, origin: performance.timeOrigin });
      });
    } catch (err) { w.terminate(); throw err; }
    w.onerror = (ev) => { ev.preventDefault?.(); e.onfail?.(ev.message || 'worker error'); };
    w.onmessageerror = () => e.onfail?.('unreadable message');
    w.onmessage = ({ data }) => {
      e.busy = false;
      if (data.type === 'pose') e.onpose?.(data); else e.onfail?.(data.message);
    };
    return e;
  }
  send(image, t) {
    this.busy = true; this.sentAt = performance.now();
    if (this.worker) { this.worker.postMessage({ type: 'frame', frame: image, t }, [image]); return; }
    let m; try { m = this.detector.detect(image, t); } catch (err) { this.busy = false; this.onfail?.(String(err)); return; }
    this.busy = false; this.onpose?.(m);
  }
  /** Let the worker read this camera track itself. A clone, so that it can be let go on its own. */
  follow(track) {
    this.track = track.clone();
    const { readable } = new window.MediaStreamTrackProcessor({ track: this.track, maxBufferSize: 1 });
    this.worker.postMessage({ type: 'follow', readable }, [readable]);
    this.following = true;
  }
  detach() { this.onpose = this.onfail = null; this.track?.stop(); this.track = null; this.following = this.busy = false; }
  pause(on) { this.worker?.postMessage({ type: 'pause', on }); }
  close() { this.detach(); this.worker?.terminate(); this.detector?.close(); }
}

/* ---------- camera ---------- */

function cameraError(e) {
  const n = e?.name, m = String(e?.message || '');
  if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError')
    return new TrackError(/system/i.test(m) ? 'system' : /dismiss/i.test(m) ? 'dismissed' : 'blocked');
  if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') return new TrackError('nocamera');
  if (n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError') return new TrackError('busy');
  if (n === 'NotSupportedError' || n === 'TypeError') return new TrackError('unsupported');
  return new TrackError('unknown');
}

async function openCamera(deviceId) {
  // Small and fast beats sharp: the model works on 256 px crops. resizeMode none avoids a software scaler.
  const want = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, resizeMode: { ideal: 'none' } };
  const ask = (extra) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...want, ...extra } });
  try {
    if (deviceId) try { return await ask({ deviceId: { exact: deviceId } }); } catch (e) {
      if (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError') throw e;   // that camera is gone: use any
    }
    return await ask({ facingMode: 'user' });
  } catch (e) { throw cameraError(e); }
}

const median = (a, n) => { const s = Array.from(a.subarray(0, n)).sort((x, y) => x - y); return s[n >> 1]; };

/* ---------- tracker ---------- */

export class Tracker {
  #run = 0; #engine = null; #stream = null; #track = null; #opts = {}; #want = 'auto'; #bitmaps;
  #state = ''; #failure = ''; #vfc = 0; #watch = 0; #poll = 0; #lock = null;
  #newest = 0; #sent = 0; #lead = Infinity; #lastTick = 0; #lastPose = 0; #shownAt = 0; #lastPicture = -1;
  #frames = 0; #fpsAt = 0; #countAt = 0;
  #caps = new Float64Array(16); #capN = 0; #lag = 0;            // real capture times, to correct direct frames
  #times = new Float32Array(150); #timeN = 0; #timeFrom = 0;    // recent inference times
  #tier = 0; #trial = 0; #building = false; #crashes = 0; #crashedAt = 0;
  #stats = { fps: 0, inferMs: 0, latencyMs: 0, delegate: '', model: '', cameraFps: 0, path: '', restarts: 0 };

  constructor({ video, onFrame, onState = () => {} }) {
    this.video = video; this.onFrame = onFrame; this.onState = onState;
    video.muted = true; video.playsInline = true; video.autoplay = true;
    // VideoFrame is the cheapest hand-over in desktop Chrome and Edge; everywhere else a bitmap is the safe one.
    this.#bitmaps = !(typeof VideoFrame !== 'undefined' && navigator.userAgentData && !navigator.userAgentData.mobile);
    document.addEventListener('visibilitychange', this.#visible);
    navigator.mediaDevices?.addEventListener?.('devicechange', this.#devices);
  }

  get stats() { return this.#stats; }
  get running() { return this.#state === 'running'; }

  /** Optional: fetch the files early (title screen), so that start() feels instant. */
  preload(model = 'full') {
    for (const f of ['../../vendor/mediapipe/vision_bundle.mjs', '../../vendor/mediapipe/vision_wasm_module_internal.js']) fetch(at(f), { priority: 'low' }).then((r) => r.arrayBuffer()).catch(() => {});
    return loadAll(model === 'lite' ? 'lite' : 'full').then(() => true, () => false);
  }

  async listCameras() {
    const all = await (navigator.mediaDevices?.enumerateDevices?.() ?? Promise.resolve([])).catch(() => []);
    return all.filter((d) => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` }));
  }

  /** Never rejects: problems arrive through onState as {state:'error', message, code}. Resolves true when running. */
  async start({ deviceId, model = 'auto', delegate = 'auto' } = {}) {
    const run = ++this.#run;
    const keep = this.#engine && this.#want === model && this.#opts.delegate === delegate ? this.#engine : null;
    this.#release(!keep);
    this.#opts = { deviceId, model, delegate }; this.#want = model; this.#crashes = 0; this.#stats.restarts = 0;
    let ticker = 0, building = null;
    const drop = () => building?.then((e) => { if (e !== this.#engine) e.close(); }, () => {});
    try {
      if (!window.isSecureContext) throw new TrackError('insecure');
      if (!navigator.mediaDevices?.getUserMedia || typeof WebAssembly !== 'object') throw new TrackError('unsupported');
      const first = model === 'lite' ? 'lite' : 'full';
      if (!keep) this.#tier = 0;
      const known = await navigator.permissions?.query?.({ name: 'camera' }).then((p) => p.state, () => '');
      if (run !== this.#run) return false;
      if (known === 'granted') this.#say('loading', 'Starting the camera.');
      else this.#say('asking', 'Allow the camera when your browser asks. The picture never leaves this device.');
      // Load and warm up the model while the player deals with the permission prompt.
      building = keep ? Promise.resolve(keep) : this.#build(first, delegate);
      building.catch(() => {});
      const stream = await openCamera(deviceId);
      if (run !== this.#run) { stream.getTracks().forEach((t) => t.stop()); drop(); return false; }
      this.#attach(stream);
      const tell = () => { const { message, ...more } = keep ? { message: 'Waking up the tracker.' } : progressOf(first); this.#say('loading', message, more); };
      tell(); ticker = setInterval(tell, 200);
      const engine = await building;
      await this.video.play().catch(() => {});
      if (run !== this.#run) { drop(); return false; }
      this.#use(engine);
      clearInterval(ticker); ticker = 0;
      this.#watch = setInterval(this.#check, 500);
      await this.#firstPose(run);
      if (run !== this.#run) return false;
      this.#say('running', '');
      this.#stayAwake();
      return true;
    } catch (e) {
      if (run === this.#run) this.#fail(e instanceof TrackError ? e.code : 'crashed');
      drop();
      return false;
    } finally { clearInterval(ticker); }
  }

  stop() { this.#run++; this.#release(true); this.#state = ''; }

  /** Change the model while playing. The new one is warmed up first, then swapped in. */
  async setModel(model) {
    this.#want = this.#opts.model = model; this.#tier = 0;
    if (this.#engine) await this.#swap(model === 'lite' ? 'lite' : 'full', this.#opts.delegate);
  }

  dispose() {
    this.stop();
    document.removeEventListener('visibilitychange', this.#visible);
    navigator.mediaDevices?.removeEventListener?.('devicechange', this.#devices);
  }

  #say(state, message, extra) { this.#state = state; this.onState({ state, message, ...extra }); }
  #fail(code) { this.#run++; this.#failure = code; this.#release(true); this.#say('error', TEXT[code], { code }); }

  #release(dropEngine) {
    clearInterval(this.#watch); clearTimeout(this.#poll); this.#poll = 0;
    if (this.#vfc) this.video.cancelVideoFrameCallback(this.#vfc);
    this.#vfc = 0;
    if (this.#track) this.#track.onended = this.#track.onmute = this.#track.onunmute = null;
    this.#stream?.getTracks().forEach((t) => t.stop());
    if (this.#stream) this.video.srcObject = null;
    this.#stream = this.#track = null;
    if (dropEngine) { this.#engine?.close(); this.#engine = null; } else this.#engine?.detach();
    this.#lock?.release?.().catch(() => {}); this.#lock = null;
  }

  #attach(stream) {
    this.#stream = stream; this.#track = stream.getVideoTracks()[0];
    this.#lead = Infinity; this.#newest = this.#sent = 0; this.#capN = 0; this.#lag = 0; this.#stats.cameraFps = 0;
    this.#lastTick = performance.now();
    this.#track.onended = () => this.#fail('unplugged');
    this.video.srcObject = stream;
    if (this.video.requestVideoFrameCallback) this.#vfc = this.video.requestVideoFrameCallback(this.#tick);
    else this.#pollFrames();
  }

  /** Worker with the best delegate, then a CPU worker, then inside the page. */
  async #build(model, delegate) {
    const plans = [];
    if (typeof Worker !== 'undefined') {
      plans.push({ model, delegate });
      if (delegate !== 'CPU') plans.push({ model, delegate: 'CPU' });
    }
    plans.push({ model, delegate, inline: true }, { model, delegate: 'CPU', inline: true });
    let last;
    for (const plan of plans) {
      try { return await Engine.open(plan); } catch (e) { last = e; if (e instanceof TrackError) throw e; console.warn('[tracker]', plan.delegate, plan.inline ? 'page' : 'worker', e.message); }
    }
    throw /no-webgl/.test(last?.message) ? new TrackError('unsupported') : last;
  }

  #use(engine) {
    this.#engine = engine;
    engine.onpose = this.#pose; engine.onfail = this.#crash;
    this.#timeN = 0; this.#timeFrom = performance.now() + 400;   // the first frames run slow, do not judge them
    this.#lastPose = performance.now();
    this.#stats.delegate = engine.delegate; this.#stats.model = engine.model;
    // Chrome and Edge can hand the camera track's frames straight to the worker, which saves the wait
    // for the page's next repaint. Phones rotate frames, so they use the video element like the rest.
    const direct = engine.worker && window.MediaStreamTrackProcessor && !navigator.userAgentData?.mobile;
    if (direct) try { engine.follow(this.#track); } catch { /* the video path works too */ }
    this.#stats.path = engine.following ? 'direct' : engine.inline ? 'page' : 'video';
    engine.pause(document.hidden);
    this.#pump();
  }

  async #firstPose(run) {
    const from = this.#lastPose, limit = performance.now() + 15000;
    while (run === this.#run && this.#lastPose === from) {
      if (performance.now() > limit) throw new TrackError('silent');
      await new Promise((r) => setTimeout(r, 15));
    }
  }

  /* ---------- frames ---------- */

  #tick = (now, meta) => {
    this.#vfc = this.video.requestVideoFrameCallback(this.#tick);
    if (this.#poll) { clearTimeout(this.#poll); this.#poll = 0; }
    let t = meta.captureTime;
    if (t > 0) this.#caps[this.#capN++ & 15] = t;
    else {
      const m = meta.mediaTime * 1000, arrived = meta.presentationTime || now;
      this.#lead = Math.min(this.#lead + 0.02, arrived - m);
      if (arrived - m - this.#lead > 1000) this.#lead = arrived - m;   // the clock jumped
      t = m + this.#lead;
    }
    this.#seen(Math.min(t, performance.now()), meta.presentedFrames);
  };

  #seen(t, count = this.#frames + 1) {
    const now = performance.now();
    this.#lastTick = now; this.#newest = t;
    if (now - this.#fpsAt > 1000) {
      if (this.#fpsAt && count > this.#frames && now - this.#fpsAt < 3000) this.#stats.cameraFps = Math.round((count - this.#countAt) * 1000 / (now - this.#fpsAt));
      this.#fpsAt = now; this.#countAt = count;
    }
    this.#frames = count;
    this.#pump();
  }

  /** For browsers without requestVideoFrameCallback, or when it goes quiet. */
  #pollFrames = () => {
    this.#poll = setTimeout(this.#pollFrames, 8);
    if (this.video.readyState >= 2 && this.#moved()) this.#seen(performance.now() - 8);
  };
  /** Has the video element shown a new picture since the last call? */
  #moved() {
    const c = this.video.getVideoPlaybackQuality?.().totalVideoFrames || this.video.currentTime, moved = c !== this.#lastPicture;
    this.#lastPicture = c;
    return moved;
  }

  /** Send the newest unseen frame, never more than one at a time. */
  #pump() {
    const e = this.#engine;
    if (!e || e.following || e.busy || document.hidden || this.#newest <= this.#sent || !this.video.videoWidth) return;
    const t = this.#sent = this.#newest;
    if (e.inline) return e.send(this.video, t);
    if (this.video.readyState < 2) return;
    if (!this.#bitmaps) try { return e.send(new VideoFrame(this.video, { timestamp: t * 1000 }), t); } catch { this.#bitmaps = true; }
    e.busy = true; e.sentAt = performance.now();
    createImageBitmap(this.video).then((b) => (e === this.#engine ? e.send(b, t) : b.close()), () => { e.busy = false; });
  }

  #pose = (m) => {
    const now = performance.now(), s = this.#stats, gap = now - this.#lastPose;
    if (this.#engine.following) this.#correct(m);
    this.#lastPose = now;
    if (gap < 1000) s.fps += (1000 / Math.max(gap, 1) - s.fps) * (s.fps ? 0.06 : 1);
    s.inferMs += (m.inferMs - s.inferMs) * (s.inferMs ? 0.1 : 1);
    s.latencyMs += (now - m.t - s.latencyMs) * (s.latencyMs ? 0.1 : 1);
    if (now > this.#timeFrom && this.#timeN < 150) this.#times[this.#timeN++] = m.inferMs;
    const v = this.video;
    this.onFrame(m, v.videoWidth ? v.videoWidth / v.videoHeight : 4 / 3);
    this.#pump();
  };

  /** Direct frames carry arrival-based times. The video element knows real capture times: learn the difference. */
  #correct(m) {
    let best = Infinity;
    for (let i = 0; i < 16; i++) { const d = m.t - this.#caps[i]; if (d >= -1 && d < best) best = d; }
    if (best < 34) this.#lag += (best - this.#lag) * 0.05;
    m.t -= this.#lag;
  }

  /* ---------- health ---------- */

  #check = () => {
    const e = this.#engine, now = performance.now();
    if (document.hidden || !e || !this.#track) return;
    const seen = now - this.#lastTick, answered = now - Math.max(this.#lastPose, this.#shownAt);
    const quiet = e.following ? Math.min(seen, answered) : seen;
    if (seen > 700 && !this.#poll && this.#moved() && seen > 1500 && this.video.readyState >= 2) this.#pollFrames();   // pictures move but the callback is silent
    if (quiet > 3000 && this.#state === 'running') {
      this.video.play().catch(() => {});
      this.#say('error', TEXT.silent, { code: 'silent' });
    } else if (quiet < 600 && this.#state === 'error') this.#say('running', '');
    if (seen < 1000 && (e.following ? answered : e.busy ? now - e.sentAt : 0) > 3000) return this.#crash('no answer');
    if (this.#want === 'auto' && now - this.#timeFrom > WINDOW && this.#timeN >= 12) this.#review();
  };

  /** Step down when this machine cannot keep up: lite model, then the CPU if the graphics chip is the bottleneck. */
  #review() {
    const m = median(this.#times, this.#timeN), e = this.#engine;
    this.#timeN = 0; this.#timeFrom = performance.now();
    if (this.#building) return;
    if (this.#trial) {                       // the CPU was only worth it if it is faster
      if (m > this.#trial) this.#swap('lite', this.#opts.delegate);
      this.#trial = 0;
    } else if (this.#tier === 0 && m > FULL_LIMIT) { this.#tier = 1; this.#swap('lite', e.delegate); }
    else if (this.#tier === 1 && m > GPU_LITE_LIMIT && e.delegate === 'GPU' && this.#opts.delegate === 'auto') { this.#tier = 2; this.#trial = m; this.#swap('lite', 'CPU'); }
  }

  /** Warm up a second engine next to the running one, then switch between two frames. */
  async #swap(model, delegate) {
    if (this.#building) return;
    this.#building = true;
    const run = this.#run;
    try {
      const next = await this.#build(model, delegate);
      if (run !== this.#run || !this.#track) { next.close(); return; }
      const old = this.#engine;
      this.#use(next); old?.close();
    } catch (e) { console.warn('[tracker] could not change model:', e.message); } finally { this.#building = false; }
  }

  #crash = async (why) => {
    const e = this.#engine, run = this.#run;
    if (!e) return;
    console.warn('[tracker] restarting:', why);
    if (e.worker && !e.following && !this.#bitmaps) this.#bitmaps = true;   // maybe VideoFrame is what it could not take
    e.close(); this.#engine = null;
    const now = performance.now();
    this.#crashes = now - this.#crashedAt < 30000 ? this.#crashes + 1 : 1; this.#crashedAt = now;
    this.#stats.restarts++;
    if (this.#crashes > RESTARTS) return this.#fail('crashed');
    try {
      const next = await this.#build(e.model, this.#crashes > 1 ? 'CPU' : e.delegate);
      if (run !== this.#run) return next.close();
      if (this.#engine) return next.close();    // a model change got there first
      this.#use(next);
    } catch (err) { if (run === this.#run) this.#fail(err instanceof TrackError ? err.code : 'crashed'); }
  };

  #visible = () => {
    if (!this.#track) return;
    this.#engine?.pause(document.hidden);
    if (document.hidden) return;
    const now = performance.now();
    this.#shownAt = this.#lastTick = now; this.#timeN = 0; this.#timeFrom = now + 400;
    this.#lead = Infinity;
    this.video.play().catch(() => {});
    if (this.#state === 'running') this.#stayAwake();
    this.#pump();
  };

  /** A camera that was pulled out and is back again picks up where it left off. */
  #devices = async () => {
    if (this.#state !== 'error' || this.#track || !/unplugged|nocamera/.test(this.#failure)) return;
    const run = this.#run;
    if ((await this.listCameras()).length && run === this.#run) this.start(this.#opts);
  };

  /** Nobody touches the keyboard while boxing, so the screen would dim. */
  async #stayAwake() {
    const run = this.#run, lock = await navigator.wakeLock?.request('screen').catch(() => null);
    if (run === this.#run) this.#lock = lock; else lock?.release();
  }
}
