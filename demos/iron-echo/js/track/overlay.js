// The player's self-view: their own picture, dimmed to deep sea teal, with a glowing amber skeleton
// and fists that light up with speed. Drawn once per tracked frame into a canvas of any size.
const NOSE = 0, EARS = [7, 8];
const SHAPE = [[11, 12], [11, 23], [12, 24], [23, 24]];
const ARMS = [[11, 13], [13, 15], [12, 14], [14, 16]];
const LEGS = [[23, 25], [25, 27], [24, 26], [26, 28]];
const JOINTS = [11, 12, 13, 14, 23, 24], KNEES = [25, 26, 27, 28];
const GLOWING = [LEGS, SHAPE, ARMS], DOTS = [JOINTS, KNEES];
const FISTS = [{ wrist: 15, a: 17, b: 19 }, { wrist: 16, a: 18, b: 20 }];
const TRAIL = 7, TAU = Math.PI * 2;

const states = new WeakMap();
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Below 0.25 a point is a guess and stays hidden, above 0.7 it is solid. */
const seen = (v) => clamp01((v - 0.25) / 0.45);

function stateOf(canvas) {
  let s = states.get(canvas);
  if (s) return s;
  s = {
    ctx: canvas.getContext('2d', { alpha: false }), w: 0, h: 0, cssW: 0, cssH: 0, t: 0, amber: 1, step: -1, main: '', glow: '', hot: '',
    p: new Float32Array(33 * 3), last: new Float32Array(6), haveLast: false, vignette: null, vigKey: '',
    fists: [0, 1].map(() => ({ x: new Float32Array(TRAIL), y: new Float32Array(TRAIL), n: 0, speed: 0, pulse: 0 })),
  };
  // Asking for the size on every frame would force a layout, so it is only measured when it changes.
  if (typeof ResizeObserver !== 'undefined' && canvas instanceof HTMLElement) {
    const measure = () => { s.cssW = canvas.clientWidth; s.cssH = canvas.clientHeight; };
    measure(); new ResizeObserver(measure).observe(canvas);
  }
  states.set(canvas, s);
  return s;
}

function fit(canvas, s) {
  if (s.cssW && s.cssH) {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    const w = Math.round(s.cssW * dpr), h = Math.round(s.cssH * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  s.w = canvas.width; s.h = canvas.height;
}

function bones(c, p, list, alpha, width, color) {
  c.strokeStyle = color; c.lineWidth = width;
  for (let i = 0; i < list.length; i++) {
    const a = list[i][0] * 3, b = list[i][1] * 3, v = Math.min(p[a + 2], p[b + 2]);
    if (v <= 0.02) continue;
    c.globalAlpha = alpha * v;
    c.beginPath(); c.moveTo(p[a], p[a + 1]); c.lineTo(p[b], p[b + 1]); c.stroke();
  }
}

function ring(c, x, y, r, alpha, width) {
  if (alpha <= 0.01) return;
  c.globalAlpha = alpha; c.lineWidth = width;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
}

/** Nobody in view: a soft outline shows where to stand. */
function ghost(c, w, h, t) {
  const u = Math.min(w, h) * 0.0095, x = w / 2, y = h * 0.52;
  c.strokeStyle = '#f3e6c4'; c.lineWidth = Math.max(1.5, u * 0.55); c.globalAlpha = 0.42 + 0.2 * Math.sin(t / 420);
  c.setLineDash([u * 2.2, u * 1.6]);
  c.beginPath(); c.ellipse(x, y - 27 * u, 7.5 * u, 9.5 * u, 0, 0, TAU);
  for (const k of [-1, 1]) {
    c.moveTo(x + k * 5 * u, y - 16 * u); c.quadraticCurveTo(x + k * 6 * u, y - 12 * u, x + k * 14 * u, y - 10 * u);
    c.quadraticCurveTo(x + k * 21 * u, y - 8 * u, x + k * 22 * u, y + 2 * u); c.lineTo(x + k * 24 * u, y + 56 * u);
  }
  c.stroke(); c.setLineDash([]);
}

/** quality 0..1 (from the solver) turns the skeleton from amber to a tired red-grey. */
export function drawOverlay(canvas, video, frame, { mirrored = true, quality = 1 } = {}) {
  const s = stateOf(canvas), c = s.ctx;
  fit(canvas, s);
  const { w, h } = s;
  if (!w || !h) return;
  const vw = video?.videoWidth || video?.width || 640, vh = video?.videoHeight || video?.height || 480;
  const k = Math.max(w / vw, h / vh), dw = vw * k, dh = vh * k, ox = (w - dw) / 2, oy = (h - dh) / 2;

  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (video && (video.readyState === undefined || video.readyState >= 2)) {
    if (mirrored) c.setTransform(-1, 0, 0, 1, w, 0);
    c.drawImage(video, ox, oy, dw, dh);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'color'; c.globalAlpha = 0.82; c.fillStyle = '#1f8f8a'; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = 1; c.fillStyle = '#7ba6a8'; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  } else { c.fillStyle = '#0b2a2e'; c.fillRect(0, 0, w, h); }
  const key = w + 'x' + h;
  if (s.vigKey !== key) {
    s.vigKey = key; s.vignette = c.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.56);
    s.vignette.addColorStop(0, 'rgba(3,18,22,.12)'); s.vignette.addColorStop(1, 'rgba(3,18,22,.82)');
  }
  c.fillStyle = s.vignette; c.fillRect(0, 0, w, h);

  const img = frame?.image, t = frame?.t ?? performance.now();
  const dt = Math.min(Math.max((t - s.t) / 1000, 0), 0.2); s.t = t;
  if (!img) {
    s.haveLast = false; for (const f of s.fists) { f.n = 0; f.speed = f.pulse = 0; }
    ghost(c, w, h, t); c.globalAlpha = 1;
    return;
  }

  const p = s.p;
  for (let i = 0, a = 0, b = 0; i < 33; i++, a += 4, b += 3) {
    p[b] = ox + (mirrored ? 1 - img[a] : img[a]) * dw; p[b + 1] = oy + img[a + 1] * dh; p[b + 2] = seen(img[a + 3]);
  }
  const span = Math.hypot(p[33] - p[36], p[34] - p[37]), torso = Math.hypot((p[33] + p[36] - p[69] - p[72]) / 2, (p[34] + p[37] - p[70] - p[73]) / 2);
  const size = Math.max(span, torso * 0.62, 8);             // stays steady when the player turns sideways
  const u = Math.max(1.6, Math.min(size * 0.045, Math.min(w, h) * 0.018));
  const q = clamp01(quality), good = clamp01((q - 0.25) / 0.35);
  s.amber += (good - s.amber) * 0.15;
  const step = Math.round(s.amber * 24);
  if (step !== s.step) {
    const hue = Math.round(12 + step * 1.12), sat = Math.round(40 + step * 2.4);
    s.step = step; s.main = `hsl(${hue} ${sat}% 60%)`; s.glow = `hsl(${hue - 13} ${sat}% 50%)`; s.hot = `hsl(${hue + 8} 100% 86%)`;
  }
  const { main, glow, hot } = s;

  c.lineCap = 'round'; c.lineJoin = 'round';
  c.globalCompositeOperation = 'lighter';                    // stacked strokes glow without a blur filter
  for (const list of GLOWING) {
    const dim = list === LEGS ? 0.6 : 1;
    bones(c, p, list, 0.16 * dim, u * 5.5, glow); bones(c, p, list, 0.34 * dim, u * 2.6, glow);
  }
  c.globalCompositeOperation = 'source-over';
  bones(c, p, LEGS, 0.7, u * 0.8, main); bones(c, p, SHAPE, 0.85, u * 0.85, main); bones(c, p, ARMS, 1, u * 1.05, hot);

  // Head: a ring around the ears with a short line to the shoulders.
  const hv = p[2]; let hx = p[0], hy = p[1];
  const ex = (p[EARS[0] * 3] + p[EARS[1] * 3]) / 2, ey = (p[EARS[0] * 3 + 1] + p[EARS[1] * 3 + 1]) / 2;
  if (hv > 0.02) {
    hx = hx * 0.35 + ex * 0.65; hy = hy * 0.35 + ey * 0.65 - size * 0.03;
    const r = size * 0.33, nx = (p[33] + p[36]) / 2, ny = (p[34] + p[37]) / 2, l = Math.hypot(nx - hx, ny - hy) || 1;
    c.strokeStyle = glow; ring(c, hx, hy, r, 0.3 * hv, u * 3.2); c.strokeStyle = main; ring(c, hx, hy, r, 0.85 * hv, u * 0.8);
    if (l > r) { c.globalAlpha = 0.7 * hv * Math.min(p[35], p[38]); c.beginPath(); c.moveTo(hx + (nx - hx) * r / l, hy + (ny - hy) * r / l); c.lineTo(nx, ny); c.stroke(); }
    c.fillStyle = hot; c.globalAlpha = 0.9 * hv; c.beginPath(); c.arc(p[NOSE], p[NOSE + 1], u * 0.8, 0, TAU); c.fill();
  }

  c.fillStyle = hot;
  for (const list of DOTS) for (let i = 0; i < list.length; i++) {
    const a = list[i] * 3; if (p[a + 2] <= 0.02) continue;
    c.globalAlpha = p[a + 2]; c.beginPath(); c.arc(p[a], p[a + 1], u * (list === KNEES ? 0.9 : 1.2), 0, TAU); c.fill();
  }

  const world = frame.world;
  for (let i = 0; i < 2; i++) {
    const f = s.fists[i], { wrist, a, b } = FISTS[i], v = p[wrist * 3 + 2];
    // The middle of the fist sits a little past the knuckle line, away from the wrist.
    const mx = (p[a * 3] + p[b * 3]) / 2, my = (p[a * 3 + 1] + p[b * 3 + 1]) / 2;
    const x = p[wrist * 3] + (mx - p[wrist * 3]) * 0.8, y = p[wrist * 3 + 1] + (my - p[wrist * 3 + 1]) * 0.8;
    if (world) {
      const o = wrist * 4, l = i * 3, dx = world[o] - s.last[l], dy = world[o + 1] - s.last[l + 1], dz = world[o + 2] - s.last[l + 2];
      s.last[l] = world[o]; s.last[l + 1] = world[o + 1]; s.last[l + 2] = world[o + 2];
      const speed = s.haveLast && dt > 0.004 ? Math.hypot(dx, dy, dz) / dt : 0;
      f.speed += (speed - f.speed) * (speed > f.speed ? 0.7 : 0.22);
    }
    const hotness = clamp01((f.speed - 0.9) / 3.6);
    if (hotness > 0.75 && f.pulse <= 0) f.pulse = 1;
    f.pulse = Math.max(0, f.pulse - dt * 3.2);
    f.x.copyWithin(1, 0, TRAIL - 1); f.y.copyWithin(1, 0, TRAIL - 1); f.x[0] = x; f.y[0] = y; f.n = Math.min(f.n + 1, TRAIL);
    if (v <= 0.02) { f.n = 0; continue; }
    const r = size * (0.15 + 0.045 * hotness);

    c.globalCompositeOperation = 'lighter'; c.strokeStyle = glow;
    if (hotness > 0.05) for (let n = f.n; n >= 2; n = n > 4 ? 4 : n - 2) {      // a comet: long and thin under short and wide
      c.globalAlpha = v * hotness * (n > 4 ? 0.35 : 0.5); c.lineWidth = r * (n > 4 ? 0.7 : n > 2 ? 1.2 : 1.7);
      c.beginPath(); c.moveTo(f.x[0], f.y[0]); for (let j = 1; j < n; j++) c.lineTo(f.x[j], f.y[j]); c.stroke();
    }
    c.fillStyle = glow; c.globalAlpha = v * (0.14 + 0.5 * hotness); c.beginPath(); c.arc(x, y, r * (1.3 + 0.7 * hotness), 0, TAU); c.fill();
    ring(c, x, y, r, v * (0.3 + 0.4 * hotness), u * 3.4);
    ring(c, x, y, r * (1.2 + 1.5 * (1 - f.pulse)), v * f.pulse * 0.8, u * 1.1);
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = hotness > 0.35 ? '#fff4d6' : hot;
    ring(c, x, y, r, v, u * (1.1 + 0.9 * hotness));
    if (hotness > 0.1) { c.fillStyle = main; c.globalAlpha = v * hotness * 0.85; c.beginPath(); c.arc(x, y, r * 0.55, 0, TAU); c.fill(); }
  }
  s.haveLast = !!world;
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
