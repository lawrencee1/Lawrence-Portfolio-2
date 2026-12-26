import * as G from './shaders.js';
import { Weather } from './sound.js';

const cv = document.getElementById('view'), $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
const fail = m => { $('load').hidden = true; $('fail').hidden = false; $('failmsg').textContent = m; document.body.classList.add('failed'); };
if (!gl) fail('This picture is drawn live with WebGL 2, which this browser has switched off or does not support.');
else boot().catch(e => { console.error(e); fail('The picture could not be loaded. Check the connection and reload the page.'); });

async function boot() {
  const linear = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  if (!linear) throw new Error('no float targets');
  const meta = await (await fetch('plates/meta.json')).json();
  const LV = await (await fetch('live.json')).json(); const F = 1758, wideW = 2275, aspect = () => cv.clientWidth / Math.max(1, cv.clientHeight);
  const set = 'w';           // phones get a cropped, lighter set of plates
  const M = meta[set], K = meta.scene;

  // ---- loading, with real byte progress -------------------------------------
  const names = Object.keys(M.size), total = names.reduce((a, n) => a + M.size[n], 0); let got = 0;
  const bar = $('bar'), pct = $('pct');
  const get = async n => {
    const r = await fetch(`plates/${M.file[n]}`); if (!r.ok) throw new Error(n);
    const rd = r.body?.getReader(), parts = [];
    if (rd) for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; const k = Math.min(1, got / total); bar.style.width = k * 100 + '%'; pct.textContent = `${(got / 1e6).toFixed(1)} of ${(total / 1e6).toFixed(1)} MB`; }
    else parts.push(await r.arrayBuffer());
    return createImageBitmap(new Blob(parts, { type: M.file[n].endsWith('png') ? 'image/png' : 'image/jpeg' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  };
  const tex = {};
  const upload = (img, mip) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    par(mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE); return t;
  };
  const par = (mi, ma, w) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mi); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, ma); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); };
  let flow = null;
  await Promise.all(names.map(async n => {
    const b = await get(n);
    if (n === 'flow') { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); flow = { w: b.width, h: b.height, d: x.getImageData(0, 0, b.width, b.height).data }; }
    else tex[n] = upload(b, false);
    b.close?.();
  }));

  { const d = new Float32Array(await (await fetch('plates/dep.bin')).arrayBuffer()), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, M.dep[0], M.dep[1], 0, gl.RED, gl.FLOAT, d); par(gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE); tex.dep = t; }
  // ---- programs -----------------------------------------------------------------
  const fill = s => s.replaceAll('ZW-', `(${K.zw.toFixed(4)})-`).replaceAll('HANDXY', `vec2(${K.hand[0].toFixed(4)},${K.hand[1].toFixed(4)})`).replaceAll('HANDA', `(${(-K.handA).toFixed(5)})`).replaceAll('SIM.xy', `vec2(${K.sim[0]},${K.sim[1]})`).replaceAll('SIM.zw', `vec2(${K.sim[2]},${K.sim[3]})`).replaceAll('EYE', `vec2(${K.eye[0].toFixed(1)},${K.eye[1].toFixed(1)})`);
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, fill(s)); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h), t === gl.VERTEX_SHADER ? 'V' : 'F'); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size }; }
    return { p, u };
  };
  const P = { cityt: prog(G.QUAD, G.CITYT), spr: prog(G.SPR_V, G.SPR_F), wave: prog(G.QUAD, G.WAVE), fade: prog(G.QUAD, G.FADE), bead: prog(G.BEAD_V, G.BEAD_F), scene: prog(G.QUAD, G.SCENE), rain: prog(G.RAIN_V, G.RAIN_F), splash: prog(G.SPLASH_V, G.SPLASH_F), drip: prog(G.DRIP_V, G.DRIP_F), bolt: prog(G.BOLT_V, G.BOLT_F), down: prog(G.QUAD, G.DOWN), up: prog(G.QUAD, G.UP), final: prog(G.QUAD, G.FINAL) };
  let cur, unit;
  const use = p => { cur = p; unit = 0; gl.useProgram(p.p); };
  const set_ = o => { for (const k in o) { const u = cur.u[k]; if (!u) continue; const v = o[k];
    if (u.t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, unit++); }
    else if (u.t === gl.FLOAT) gl.uniform1f(u.l, v); else if (u.t === gl.INT) gl.uniform1i(u.l, v); else if (u.t === gl.FLOAT_VEC2) gl.uniform2fv(u.l, v); else if (u.t === gl.FLOAT_VEC3) gl.uniform3fv(u.l, v); else gl.uniform4fv(u.l, v); } };
  const live = (await import('./live.js')).make(LV); const bufN = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufN); gl.bufferData(gl.ARRAY_BUFFER, 40 * 60000, gl.DYNAMIC_DRAW); let cityT, liveT;

  // ---- targets ---------------------------------------------------------------------
  const target = (w, h, f = gl.RGBA16F) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); par(gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, b, w, h }; };
  const drop = t => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.b); };
  const to = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.b : null); gl.viewport(0, 0, t ? t.w : cv.width, t ? t.h : cv.height); };
  const quadB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
  const vao = fn => { const v = gl.createVertexArray(); gl.bindVertexArray(v); fn(); gl.bindVertexArray(null); return v; };
  const att = (b, l, n, stride = 0, off = 0, div = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(l, div); };
  const vQuad = vao(() => att(quadB, 0, 2)); const quad = () => { gl.bindVertexArray(vQuad); gl.drawArrays(gl.TRIANGLES, 0, 6); };
  cityT = target(M.dep[0], M.dep[1]); const vSpr = vao(() => { att(quadB, 0, 2); att(bufN, 1, 4, 40, 0, 1); att(bufN, 2, 4, 40, 16, 1); att(bufN, 3, 2, 40, 32, 1); });
  let wave = [target(256, 256), target(256, 256)], trail = [0, 1].map(() => target(Math.round((M.col[2] - M.col[0]) * .75), Math.round((M.col[3] - M.col[1]) * .75)));
  let hdr, chain = [], ups = [], scale = 1, W = 0, H = 0;

  // ---- impacts, beads, drips ---------------------------------------------------------
  const rnd = (() => { let s = 20261226; return () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; })(), pts = M.splash, nS = pts.length / 3, sb = new Float32Array(nS * 4); for (let i = 0; i < nS; i++) sb.set([pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], rnd()], i * 4);
  const bufS = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufS); gl.bufferData(gl.ARRAY_BUFFER, sb, gl.STATIC_DRAW);
  const seven = gl.createBuffer(); { const q = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], a = []; for (let i = 0; i < 7; i++) a.push(...q); gl.bindBuffer(gl.ARRAY_BUFFER, seven); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); }
  const vSplash = vao(() => { att(seven, 0, 2); att(bufS, 1, 4, 0, 0, 1); });
  const NB = set === 'p' ? 260 : 420, beads = [], bufB = gl.createBuffer(), dB = new Float32Array(NB * 4); gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.bufferData(gl.ARRAY_BUFFER, dB, gl.DYNAMIC_DRAW); const vBead = vao(() => att(bufB, 0, 4));
  const ND = 260, drips = [], bufD = gl.createBuffer(), dD = new Float32Array(ND * 6); gl.bindBuffer(gl.ARRAY_BUFFER, bufD); gl.bufferData(gl.ARRAY_BUFFER, dD, gl.DYNAMIC_DRAW); const vDrip = vao(() => { att(quadB, 0, 2); att(bufD, 1, 4, 24, 0, 1); att(bufD, 2, 2, 24, 16, 1); });
  const bufL = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufL); gl.bufferData(gl.ARRAY_BUFFER, 4, gl.DYNAMIC_DRAW); const vBolt = vao(() => att(bufL, 0, 4)); let nBolt = 0;
  const [cx0, cy0, cx1, cy1] = M.col;
  const flowAt = (x, y) => { const i = Math.floor((x - cx0) / (cx1 - cx0) * flow.w), j = Math.floor((y - cy0) / (cy1 - cy0) * flow.h); if (i < 0 || j < 0 || i >= flow.w || j >= flow.h) return null; const k = (j * flow.w + i) * 4, d = flow.d; return d[k + 2] < 8 ? null : [d[k] / 127.5 - 1, d[k + 1] / 127.5 - 1, d[k + 2] / 255]; };
  const seedBead = b => { const g = M.beads, i = Math.floor(rnd() * g.length / 3) * 3; b.x = g[i] + (rnd() - .5) * 4; b.y = g[i + 1]; b.D = g[i + 2]; b.r = .7 + 1.5 * rnd() ** 2.2; b.v = 0; b.ph = rnd() * 9; b.wait = rnd() * 2.5; b.dx = 0; return b; };
  for (let i = 0; i < NB; i++) beads.push(seedBead({}));
  const letGo = (x, y, D, r) => { if (drips.length < ND) drips.push({ x, y, D, z: 0, v: .15 + rnd() * .3, r: r * (.0055 + .002 * rnd()), a: 0 }); };
  const ripples = [];
  const ripple = (x, y, a, w) => { if (ripples.length < 24) ripples.push([x, y, a, w]); };

  // ---- state and controls ---------------------------------------------------------------
  const S = { t: 0, rain: .62, swing: 0, sv: 0, cam: [0, 0], aim: [0, 0], bolt: 0, seq: [], bp: [430, 210, 0], next: 9, gust: 0, acc: 0, frame: 0 };
  const snd = new Weather();
  const view = [0, 0, 1, 1];
  const layout = () => { view[0] = M.view[0]; view[1] = M.view[1]; view[2] = M.view[2] - M.view[0]; view[3] = M.view[3] - M.view[1]; };
  const resize = () => {
    layout(); const dpr = Math.min(devicePixelRatio || 1, 2.5), cap = 9e6; let w = cv.clientWidth * dpr, h = cv.clientHeight * dpr; const k = Math.min(1, Math.sqrt(cap / (w * h))) * scale; w = Math.max(64, Math.round(w * k)); h = Math.max(64, Math.round(h * k));
    if (w === W && h === H) return; W = cv.width = w; H = cv.height = h; if (hdr) drop(hdr); chain.forEach(drop); ups.forEach(drop); hdr = target(W, H); liveT = target(W, H); chain = []; ups = [];
    let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); chain.push(target(a, b)); if (i < 5) ups.push(target(a, b)); }
  };
  const px = e => { const r = cv.getBoundingClientRect(); return [view[0] + (e.clientX - r.left) / r.width * view[2], view[1] + (e.clientY - r.top) / r.height * view[3]]; };
  const poolAt = (x, y) => { // screen point to the water surface, in simulation units
    if (y < 1090) return null; const D = K.zw * F / (640 - y), wx = (x - 315) / F * D - K.hand[0], wy = D - K.hand[1], c = Math.cos(-K.handA), s = Math.sin(-K.handA), u = (c * wx - s * wy - K.sim[0]) / K.sim[2], v = (s * wx + c * wy - K.sim[1]) / K.sim[3]; return u > 0 && u < 1 && v > 0 && v < 1 ? [u, v] : null; };
  let down = false, last = null;
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); S.aim = [((e.clientX - r.left) / r.width - .5) * 2, ((e.clientY - r.top) / r.height - .5) * 2]; const p = px(e), w = poolAt(...p); if (w && (down || e.pointerType === 'mouse')) { if (!last || Math.hypot(w[0] - last[0], w[1] - last[1]) > .012) { ripple(w[0], w[1], down ? .05 : .018, .026); last = w; } } const d = Math.hypot(p[0] - K.hook[0], (p[1] - K.hook[1] - 85) * .8); if (d < 60 && e.movementX) S.sv -= Math.max(-.5, Math.min(.5, e.movementX * .012)); cv.style.cursor = w || d < 60 ? 'pointer' : 'default'; });
  cv.addEventListener('pointerdown', e => { down = true; const p = px(e), w = poolAt(...p); if (w) ripple(w[0], w[1], .16, .035); else if (Math.hypot(p[0] - K.hook[0], (p[1] - K.hook[1] - 85) * .8) < 75) S.sv += p[0] < K.hook[0] ? -.9 : .9; else if (p[1] < 620) strike(p[0], Math.min(p[1], 420)); });
  addEventListener('pointerup', () => { down = false; last = null; }); cv.addEventListener('pointerleave', () => { S.aim = [0, 0]; });

  function strike(x, y) {
    if (calm) { S.seq = [[0, .35, .9]]; S.bp = [x, y, 1]; snd.thunder(.8); return; }
    S.bp = [x, y, 1]; const t = S.t; S.seq = [[t, 1, .07], [t + .09, .45, .06], [t + .19, .85, .30]]; if (rnd() < .4) S.seq.push([t + .52, .5, .22]); snd.thunder(.6 + rnd() * 2);
    const v = [], seg = (x0, y0, x1, y1, w, d) => { const n = Math.max(5, Math.hypot(x1 - x0, y1 - y0) / 9 | 0); let ax = x0, ay = y0, off = 0; for (let i = 1; i <= n; i++) { const f = i / n; off = off * .82 + (rnd() - .5) * 15; const bx = x0 + (x1 - x0) * f + off * Math.sin(f * Math.PI) ** .5 + (rnd() - .5) * 4, by = y0 + (y1 - y0) * f + (rnd() - .5) * 4; const L = Math.hypot(bx - ax, by - ay) || 1, wd = 1.9 * (.35 + w), nx = -(by - ay) / L * wd, ny = (bx - ax) / L * wd, k = w * (1 - f * .35);
      v.push(ax + nx, ay + ny, 1, k, ax - nx, ay - ny, -1, k, bx + nx, by + ny, 1, k, bx + nx, by + ny, 1, k, ax - nx, ay - ny, -1, k, bx - nx, by - ny, -1, k); if (d < 3 && rnd() < .16) seg(bx, by, bx + (rnd() - .5) * 190 / (d + 1), by + (40 + rnd() * 130) / (d + 1), w * .42, d + 1); ax = bx; ay = by; } };
    seg(x + (rnd() - .5) * 120, -40, x + (rnd() - .5) * 200, 612 + rnd() * 12, 1, 0); nBolt = v.length / 4; gl.bindBuffer(gl.ARRAY_BUFFER, bufL); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
  }

  // ---- simulation step (fixed 1/60 s) ------------------------------------------------------
  const lan0 = K.lantern;
  function sim(dt) {
    S.t += dt; const t = S.t; S.gust = Math.sin(t * .23) * .6 + Math.sin(t * .61 + 1) * .3 + Math.sin(t * 1.7 + 2) * .12;
    S.sv += (-7.0 * Math.sin(S.swing) - .30 * S.sv + (.30 * S.gust + .22 * Math.sin(t * 2.3)) * (calm ? .15 : .55) * (.5 + S.rain)) * dt; S.swing += S.sv * dt; S.swing = Math.max(-.5, Math.min(.5, S.swing));
    S.bolt = 0; for (const [a, k, d] of S.seq) if (t > a) S.bolt += k * Math.exp(-(t - a) / d) * (t - a < 1.6); if (calm) S.bolt = 0;
    if (!calm && t > S.next) { S.next = t + 11 + rnd() * 17; strike(set === 'p' ? 380 + rnd() * 260 : 420 + rnd() * 900, 150 + rnd() * 200); }
    const cm = calm ? 0 : 1; const gx = S.aim[0] * .30 + Math.sin(t * .17) * .10 * cm, gy = -S.aim[1] * .12 + Math.sin(t * .13 + 1) * .05 * cm, e = 1 - Math.exp(-dt * 2.2); S.cam[0] = S.cam[1] = 0;
    if (rnd() < dt * 60 * (.25 + S.rain * .6)) { const g = M.drips, i = Math.floor(rnd() * g.length / 3) * 3; letGo(g[i] + (rnd() - .5) * 3, g[i + 1], g[i + 2], .8 + rnd() * .9); }
    for (let i = drips.length; i--;) { const d = drips[i]; d.a += dt; d.v += 9.81 * dt; d.z += d.v * dt; if (d.y + d.z * F / d.D > 1330 || d.a > 2) drips.splice(i, 1); }
  }
  const wetSurface = () => {};

  // ---- one frame --------------------------------------------------------------------------------
  function draw() {
    const t = S.t, fl = .94 + .05 * Math.sin(t * 9.1) * Math.sin(t * 3.7) + .04 * Math.sin(t * 21.3 + Math.sin(t * 5)), sw = S.swing, L = .93, lan = [lan0[0] - Math.sin(sw) * L, lan0[1], lan0[2] + L - Math.cos(sw) * L];
    const fog = .75 + .55 * S.rain, eye = .82 + .18 * Math.sin(t * .9) + .06 * Math.sin(t * 7.3), sp = M.spill, fr = sp ? Math.floor(t * sp.fps) % sp.n + 1 : 0;
    const base = { uView: view, uCam: S.cam, uT: t % 3600, uRain: .35 + .65 * S.rain, uBolt: S.bolt, uLan: lan, uLan0: lan0, rCol: M.col, uDA: tex.da, uFlick: fl };
    const lt = ((t - (S.t0 || 0)) % 20 + 20) % 20, L_ = live(lt); gl.disable(gl.BLEND);
    to(cityT); use(P.cityt); set_({ uC: tex.city, uN0: tex.n0, uN1: tex.n1, uN2: tex.n2, uN3: tex.n3, uLed: tex.led, uLid: tex.lid, uWid: tex.wid, uDep: tex.dep, uNt: L_.neon, uT: lt }); quad();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const spr = (a, n, r, flip) => { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, bufN); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * 10); use(P.spr); set_({ uDep: tex.dep, uRc: M.city, uR: r, uFlip: flip }); gl.bindVertexArray(vSpr); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); };
    spr(L_.city, L_.nc, M.city, 0); to(liveT); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); spr(L_.air, L_.na, [view[0], view[1], view[0] + view[2], view[1] + view[3]], 1);
    to(hdr); gl.disable(gl.BLEND); use(P.scene);
    set_({ ...base, rSky: M.sky, rCity: M.city, rRefl: M.refl, rPool: M.pool, rLan: K.lanRect, uHook: K.hook, uHookD: K.hookD, uSwing: sw, uEye: eye, uFog: fog, uGust: S.gust, uBoltP: S.bp, uSky: tex.sky, uCloud: tex.cloud, uAux: tex.aux, uCity: cityT.t, uLive: liveT.t, uBeam: L_.beam, uSheet: L_.sheet, uCityX: tex.cityx, uGlow: tex.glow, uCS: tex.pool, uCC: tex.pool, uCL: tex.pool, uCE: tex.pool, uNrm: tex.pool, uLanE: tex.pool, uLanA: tex.lana, uRefl: tex.pool, uReflA: tex.pool, uPoolT: tex.pool, uShape: tex.shape, uW: wave[0].t, uTrail: tex.pool,
      uSpill: tex.pool, uSpillX: tex.pool, rSpill: [0, 0, 1, 1], uSpillF: [1, 1, 1, 0] }); quad();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const blur = chain[3].t;
    if (S.bolt > .02 && nBolt) { use(P.bolt); set_({ ...base }); gl.bindVertexArray(vBolt); gl.drawArrays(gl.TRIANGLES, 0, nBolt); }
    if (drips.length) { drips.forEach((d, i) => dD.set([d.x, d.y + d.z * F / d.D, d.D, Math.min(1, d.a * 9), d.r, d.v * .0075], i * 6)); gl.bindBuffer(gl.ARRAY_BUFFER, bufD); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dD, 0, drips.length * 6); use(P.drip); set_({ ...base, uBlur: blur }); gl.bindVertexArray(vDrip); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, drips.length); }
    use(P.rain); set_({ ...base, uBlur: blur, uWind: -1.5 - S.gust * 1.3 }); const wide = Math.min(3, view[2] / 600); gl.bindVertexArray(vQuad); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.floor((900 + 4600 * S.rain) * wide)); gl.disable(gl.BLEND);
    let src = hdr; chain.forEach((c, i) => { to(c); use(P.down); set_({ uS: src.t, uFirst: i ? 0 : 1 }); quad(); src = c; });
    let u = chain[5]; for (let i = 4; i >= 0; i--) { to(ups[i]); use(P.up); set_({ uS: u.t, uB: chain[i].t, uK: .62 }); quad(); u = ups[i]; }
    to(null); use(P.final); set_({ uS: hdr.t, uB: ups[0].t, uT: t % 97, uRes: [W, H], uExp: 1.42 }); quad();
  }

  // ---- interface --------------------------------------------------------------------------------
  const rr = $('rain'); rr.addEventListener('input', () => { S.rain = +rr.value; snd.rain(S.rain); });
  $('sound').addEventListener('click', async () => { const on = await snd.toggle(S.rain); $('sound').setAttribute('aria-pressed', on); $('sound').querySelector('span').textContent = on ? 'Sound on' : 'Sound off'; });
  $('flash').addEventListener('click', () => strike(set === 'p' ? 360 + rnd() * 260 : 420 + rnd() * 900, 150 + rnd() * 200)); $('flash').hidden = calm;
  $('hide').addEventListener('click', () => { document.body.classList.add('bare'); }); addEventListener('pointerdown', e => { if (!document.body.classList.contains('bare') || e.target !== cv) return; const p = px(e); if (!poolAt(...p) && Math.hypot(p[0] - K.hook[0], (p[1] - K.hook[1] - 85) * .8) > 75) document.body.classList.remove('bare'); }, true); addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('bare'); });
  addEventListener('resize', resize); resize();
  // let the bronze get wet before the curtain goes up
  for (let i = 0; i < 90; i++) sim(1 / 30);
  S.next = S.t + 7; draw(); $('load').classList.add('gone'); document.body.classList.add('ready'); setTimeout(() => document.body.classList.add('quiet'), 14000);
  window.scene = { S, sim, draw() { resize(); draw(); gl.finish(); }, step(dt) { const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i++) sim(dt / n); wetSurface(dt); resize(); draw(); gl.finish(); }, strike, ripple, get size() { return [W, H]; } };
  if (window.__still) return;
  let prev = performance.now(), slow = 0, fast = 0, lost = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; fail('The graphics driver stopped the picture. Reload the page to start it again.'); });
  const loop = now => { if (lost) return; requestAnimationFrame(loop); if (document.hidden) { prev = now; return; } const raw = (now - prev) / 1000, dt = Math.min(.05, raw); prev = now; const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i++) sim(dt / n); wetSurface(dt); draw();
    // hold the frame rate: trade resolution before smoothness
    if (raw > .027 && raw < .5) { if (++slow > 40 && scale > .45) { scale *= .85; slow = 0; resize(); } } else { slow = Math.max(0, slow - 1); } };
  requestAnimationFrame(loop);
}
