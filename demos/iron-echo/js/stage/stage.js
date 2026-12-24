// Renderer, night lighting, environment reflections, post effects and adaptive resolution.
// The scene is drawn into the corner of a full-size HDR target. Changing how much of that target is
// used costs nothing, so resolution can follow the frame rate a little every frame without any popping.
import * as THREE from '../../vendor/three/three.bundle.min.js';
const { EffectComposer, RenderPass } = THREE;

const clamp = THREE.MathUtils.clamp;
const calmQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** True when the player asked their system for less motion. Live. */
export const calm = () => !!calmQuery?.matches;

// px = most canvas pixels, min = lowest share of the width used, msaa samples, shadow map size
export const TIERS = {
  low: { px: 1.0e6, dpr: 1, min: .7, msaa: 0, shadow: 1024 },
  medium: { px: 2.1e6, dpr: 1.5, min: .66, msaa: 2, shadow: 2048 },
  high: { px: 3.4e6, dpr: 2, min: .6, msaa: 4, shadow: 2048 },
};
const ORDER = ['low', 'medium', 'high'];

/** Watches frame intervals and answers with a render scale. Pure logic: see tests/arena-governor.test.mjs */
export class Governor {
  constructor(min = .6, target = 60) { this.budget = 1000 / target; this.setMin(min); this.reset(); }
  setMin(min) { this.steps = [1]; while (this.steps.at(-1) * .925 > min) this.steps.push(this.steps.at(-1) * .925); this.steps.push(min); this.level = Math.min(this.level ?? 0, this.steps.length - 1); }
  reset() { this.level = 0; this.hold = 4; this.calm = 0; this.frozen = 1.5; this.drops = 0; this.probe = 0; this.starved = 0; this._clear(); }
  _clear() { this.n = 0; this.sum = 0; this.slow = 0; }
  get scale() { return this.steps[this.level]; }
  /** Returns 'tier' when even the lowest resolution is too slow, so a cheaper tier is needed. */
  sample(ms) {
    if (!(ms > 0) || ms > 220) { this._clear(); return null; }            // tab switch, loading, breakpoint
    this.n++; this.sum += ms; if (ms > this.budget * 1.2) this.slow++;
    if (this.frozen > 0) { this.frozen -= ms / 1000; if (this.n > 60) this._clear(); return null; }
    if (this.n < 24 || this.sum < 450) return null;
    const avg = this.sum / this.n, secs = this.sum / 1000, slow = this.slow / this.n;
    this._clear();
    if (this.probe > 0) this.probe -= secs;
    if (slow > .3) {
      this.calm = 0;
      if (this.probe > 0) { this.hold = Math.min(this.hold * 2, 60); this.probe = 0; }  // the last step up was a mistake
      if (!this.drops) { this.before = avg; this.from = this.level; }
      if (++this.drops > 3 && avg > this.before * .93) {                   // fewer pixels did not help: not the GPU's fault
        this.level = this.from; this.drops = 0; this.frozen = 20; return null;
      }
      if (this.level < this.steps.length - 1) { this.level += avg > this.budget * 1.7 && this.level < this.steps.length - 2 ? 2 : 1; return null; }
      if (++this.starved > 2) { this.starved = 0; this.drops = 0; this.level = Math.min(2, this.steps.length - 1); this.frozen = 1; return 'tier'; }
    } else if (slow < .06) {
      this.drops = 0; this.starved = 0; this.calm += secs;
      if (this.level && this.calm > this.hold) { this.level--; this.calm = 0; this.probe = 3; }
    }
    return null;
  }
}

// ---- post effects -------------------------------------------------------------------------------
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const quadCam = new THREE.Camera();
class Quad {
  constructor() {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.mesh = new THREE.Mesh(g); this.mesh.frustumCulled = false;
  }
  draw(renderer, material, target) { this.mesh.material = material; renderer.setRenderTarget(target); renderer.render(this.mesh, quadCam); }
}
const pass = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

/** Wide soft glow: five shrinking copies, then five growing ones added back. About a third of the cost of
 *  UnrealBloomPass and it never touches the multisampled target. */
class GlowPass {
  constructor(quad, share) {
    this.enabled = true; this.needsSwap = false; this.quad = quad;
    this.mips = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.downU = { tex: { value: null }, texel: { value: new THREE.Vector2() }, share, first: { value: 1 }, knee: { value: new THREE.Vector2(1.05, .55) } };
    this.upU = { tex: { value: null }, texel: { value: new THREE.Vector2() }, gain: { value: 1 } };
    this.down = pass(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 texel, share, knee; uniform float first;
      vec3 tap(vec2 o){ vec3 c = texture2D(tex, clamp(vUv * share + o * texel, texel, share - texel)).rgb;
        if (first < .5) return c;
        c = min(c, vec3(24.)); float b = max(c.r, max(c.g, c.b)), s = clamp(b - knee.x + knee.y, 0., 2. * knee.y);
        c *= max(s * s / (4. * knee.y), b - knee.x) / max(b, 1e-4);
        return c / (1. + .18 * max(c.r, max(c.g, c.b))); }            // tames single hot pixels, which would flicker
      void main(){ vec3 c = tap(vec2(0.)) * .25 + (tap(vec2(-1.)) + tap(vec2(1.)) + tap(vec2(-1.,1.)) + tap(vec2(1.,-1.))) * .125
        + (tap(vec2(-2.,0.)) + tap(vec2(2.,0.)) + tap(vec2(0.,-2.)) + tap(vec2(0.,2.))) * .0625; gl_FragColor = vec4(c, 1.); }`, this.downU);
    this.up = pass(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 texel; uniform float gain;
      vec3 t(float x, float y){ return texture2D(tex, vUv + vec2(x, y) * texel).rgb; }
      void main(){ gl_FragColor = vec4(gain * (t(0.,0.) * .25 + (t(-1.,0.) + t(1.,0.) + t(0.,-1.) + t(0.,1.)) * .125 + (t(-1.,-1.) + t(1.,1.) + t(-1.,1.) + t(1.,-1.)) * .0625), 1.); }`,
      this.upU, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  }
  get texture() { return this.mips[0].texture; }
  setSize(w, h) {
    const k = Math.min(.5, 960 / w); w *= k; h *= k;
    for (const m of this.mips) { m.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h))); w /= 2; h /= 2; }
  }
  render(renderer, _, read) {
    const auto = renderer.autoClear, { downU, upU, mips } = this; renderer.autoClear = false;
    let src = read; downU.first.value = 1; const sx = downU.share.value.x, sy = downU.share.value.y;
    for (const m of mips) {
      downU.tex.value = src.texture; downU.texel.value.set(1 / src.width, 1 / src.height);
      this.quad.draw(renderer, this.down, m); src = m; downU.first.value = 0; downU.share.value.set(1, 1);
    }
    downU.share.value.set(sx, sy);
    for (let i = mips.length - 1; i > 0; i--) {
      upU.tex.value = mips[i].texture; upU.texel.value.set(1 / mips[i].width, 1 / mips[i].height); upU.gain.value = i === 4 ? .8 : .9;
      this.quad.draw(renderer, this.up, mips[i - 1]);
    }
    renderer.autoClear = auto;
  }
  dispose() { this.mips.forEach(m => m.dispose()); this.down.dispose(); this.up.dispose(); }
}

/** Everything else in one go: upscale and sharpen, lens split on hits, glow, exposure, ACES, grade, vignette, grain. */
class FinalPass {
  constructor(quad, glow, share) {
    this.enabled = true; this.needsSwap = false; this.quad = quad; this.renderToScreen = true;
    this.uniforms = {
      tex: { value: null }, glow: { value: glow.texture }, share, texel: { value: new THREE.Vector2() }, time: { value: 0 }, hit: { value: 0 },
      exposure: { value: 1 }, glowGain: { value: .11 }, sharp: { value: .2 }, grain: { value: .028 }, vignette: { value: .42 }, fade: { value: 0 },
    };
    this.material = pass(`varying vec2 vUv; uniform sampler2D tex, glow; uniform vec2 share, texel;
      uniform float time, hit, exposure, glowGain, sharp, grain, vignette, fade;
      vec3 at(vec2 uv){ return texture2D(tex, clamp(uv * share, texel * .5, share - texel * .5)).rgb; }
      float key(vec3 c){ float l = dot(c, vec3(.299,.587,.114)); return l / (1. + l); }
      vec3 aces(vec3 c){                                                         // Stephen Hill's ACES fit
        c = mat3(.59719,.076,.0284, .35458,.90834,.13383, .04823,.01566,.83777) * c;
        c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
        return clamp(mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602) * c, 0., 1.); }
      void main(){
        vec2 px = texel / share, mid = vUv - .5; float r2 = dot(mid, mid);
        vec3 c = at(vUv), n = at(vUv + vec2(0., px.y)), s = at(vUv - vec2(0., px.y)), e = at(vUv + vec2(px.x, 0.)), w = at(vUv - vec2(px.x, 0.));
        float m = key(c), kn = key(n), ks = key(s), ke = key(e), kw = key(w), lo = min(m, min(min(kn, ks), min(ke, kw))), hi = max(m, max(max(kn, ks), max(ke, kw)));
      #ifdef EDGES
        vec2 g = vec2(kn - ks, ke - kw); float edge = hi - lo;                  // no multisampling: blur along the edge
        if (edge > max(.03, hi * .14)) { vec2 d = clamp(vec2(g.x, -g.y) / max(edge, 1e-4), -1., 1.) * px;
          c = mix(c, .5 * (at(vUv + d * .5) + at(vUv - d * .5)), .8); }
      #else
        c = max(c + (c * 4. - n - s - e - w) * sharp * (1. - smoothstep(.12, .4, hi - lo)), 0.);
      #endif
        if (hit > .004) { vec2 d = mid * (.25 + r2 * 3.) * hit * .016; c.r = mix(c.r, at(vUv + d).r, .9); c.b = mix(c.b, at(vUv - d).b, .9); }
        c += texture2D(glow, vUv).rgb * glowGain * (1. + hit * .6);
        c *= exposure * (1. - vignette * smoothstep(.12, .62, r2 * (1. + hit * .35)) * 1.35);
        c = aces(c);
        float l = dot(c, vec3(.2126,.7152,.0722));
        c *= mix(vec3(.80,1.03,1.13), vec3(1.), smoothstep(0., .16, l));        // teal night in the shadows
        c *= mix(vec3(1.), vec3(1.06,1.,.90), smoothstep(.22, .85, l));         // sodium amber in the lights
        c = mix(vec3(dot(c, vec3(.2126,.7152,.0722))), c, 1.08);
        c = mix(12.92 * c, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
        c = mix(c, c * c * (3. - 2. * c), .16);
        vec3 q = fract(vec3(gl_FragCoord.xyx) * vec3(.1031,.1030,.0973) + fract(time * 7.13)); q += dot(q, q.yzx + 33.33);
        c += (fract((q.x + q.y) * q.z) - .5) * grain * (1.2 - l);
        gl_FragColor = vec4(c * (1. - fade), 1.);
      }`, this.uniforms);
  }
  setSize(w, h) { this.uniforms.texel.value.set(1 / w, 1 / h); }
  render(renderer, _, read) { this.uniforms.tex.value = read.texture; this.quad.draw(renderer, this.material, null); }
  dispose() { this.material.dispose(); }
}

// ---- reflections --------------------------------------------------------------------------------
/** A small harbour at night, only ever seen in the reflections of metal: floodlight banks, the lit rows of the
 *  stands, a wet deck glowing underneath and a low overcast sky. */
function harbourReflections(renderer) {
  const scene = new THREE.Scene(), bin = [];
  const mesh = (g, m) => { bin.push(g, m); const o = new THREE.Mesh(g, m); scene.add(o); return o; };
  mesh(new THREE.SphereGeometry(40, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d); float a = atan(n.x, n.z);
      float cloud = .5 + .5 * sin(a * 3. + n.y * 9.) * sin(a * 7. - n.y * 14. + 1.3);
      vec3 c = mix(vec3(.050,.085,.092), vec3(.012,.022,.030), smoothstep(0., .7, n.y)) * (.6 + .8 * cloud);
      c += vec3(.30,.16,.055) * exp(-abs(n.y - .03) * 16.) * (.35 + .65 * step(.2, fract(a * 4.3)));
      vec3 deck = mix(vec3(.018,.026,.028), vec3(.20,.14,.080), smoothstep(-.45, -1., n.y));
      gl_FragColor = vec4(n.y < 0. ? deck : c, 1.); }`,
  }));
  const plane = new THREE.PlaneGeometry(1, 1); bin.push(plane);
  const panel = (x, y, z, w, h, r, g, b) => {
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.color.setRGB(r, g, b); bin.push(m);
    const o = new THREE.Mesh(plane, m); o.position.set(x, y, z); o.scale.set(w, h, 1); o.lookAt(0, 1, 0); scene.add(o);
  };
  panel(8, 12, 6, 5, 3.4, 13, 9.4, 5.6); panel(-8, 10, -9, 4.5, 3, 6.5, 11, 12.5); panel(8.5, 10, -9, 4.5, 3, 14, 8.2, 3.2);
  panel(-7, 6, 13, 10, 4, 1.25, 1.75, 1.9); panel(12, 3.5, 11, 5, 3, 1.5, 1.05, .6);                                          // soft cool fill behind the main camera
  for (const [x, z, w] of [[-14, 0, 20], [14, 1, 20], [-7, -14, 10], [7, -14, 10], [0, 15, 20]]) {
    panel(x, 2.9, z, w, .5, 2.6, 1.5, .62); panel(x, .3, z, w * .8, .22, .6, 1.05, 1.1);
    for (let i = -2; i <= 2; i++) panel(x + (z && Math.abs(z) > 3 ? i * w * .2 : 0), 5.2, z + (Math.abs(z) > 3 ? 0 : i * 3.6), .35, .35, 14, 11, 7);
  }
  const gen = new THREE.PMREMGenerator(renderer), rt = gen.fromScene(scene, .012, .1, 60);
  gen.dispose(); bin.forEach(o => o.dispose());
  return rt;
}

// ---- stage --------------------------------------------------------------------------------------
function guessTier(gl) {
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'low';
  if (/nvidia|geforce|rtx|quadro|radeon (rx|pro)|apple m\d/i.test(name)) return 'high';
  return 'medium';
}

export class Stage {
  constructor(canvas, { quality = 'auto' } = {}) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.info.autoReset = false;
    r.setPixelRatio(1); r.setClearColor(0x05090b, 1);
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0x0c171b, .013);
    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, .1, 700); this.camera.position.set(.9, 2.4, 3.6); this.camera.lookAt(0, 1.45, -.8);
    this._lights(); this._reflect();

    this.share = { value: new THREE.Vector2(1, 1) };
    const quad = new Quad(), rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, resolveDepthBuffer: false });
    this.composer = new EffectComposer(r, rt); this.composer.setPixelRatio(1);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.glow = new GlowPass(quad, this.share); this.final = new FinalPass(quad, this.glow, this.share);
    this.composer.addPass(this.glow); this.composer.addPass(this.final);

    this.governor = new Governor(); this.scale = 1; this.exposure = 1.12;
    this._slow = { from: 1, to: 1, t0: 0, hold: 0, back: 1 }; this._hit = 0; this._kick = 0; this._last = 0; this._fps = 60; this._lost = false; this._hooks = { quality: [], restore: [], before: [] };
    this._info = { calls: 0, triangles: 0, fps: 60, frameMs: 16.7, pixelRatio: 1, scale: 1, width: 0, height: 0, quality, tier: '', programs: 0 };
    this.autoTier = guessTier(r.getContext());

    this._onLost = e => { e.preventDefault(); this._lost = true; };
    this._onBack = () => { this._env = null; this._reflect(); this._hooks.restore.forEach(f => f()); this._lost = false; this._last = 0; };
    canvas.addEventListener('webglcontextlost', this._onLost); canvas.addEventListener('webglcontextrestored', this._onBack);
    this._onSize = () => { this._resized = true; };                                // applied at the next frame, together with its redraw
    globalThis.addEventListener?.('resize', this._onSize);
    if (globalThis.ResizeObserver) (this._ro = new ResizeObserver(this._onSize)).observe(canvas);
    this.setQuality(quality);
  }

  _lights() {
    const s = this.scene, spot = (color, power, x, y, z, angle, penumbra, ty = .9) => {
      const l = new THREE.SpotLight(color, power, 0, angle, penumbra, 0); l.position.set(x, y, z); l.target.position.set(0, ty, 0); s.add(l, l.target); return l;
    };
    const key = spot(0xffdcae, 4.7, 5.1, 9.4, 4.7, .40, .55, .7);                 // front right, high: its shadows fall beside the other robot, not on it
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.00025; key.shadow.normalBias = .022; key.shadow.radius = 3.2;
    key.shadow.camera.near = 5; key.shadow.camera.far = 17;
    this.lights = {
      key,
      rimL: spot(0x9fe6f2, 6.2, -5.6, 8.2, -6.6, .46, .6, 1.3),
      rimR: spot(0xffa64a, 7.0, 5.8, 8.2, -6.2, .46, .6, 1.3),
      sky: new THREE.DirectionalLight(0xbfe2ff, 0),                                 // lightning and the lighthouse sweep, driven by the arena
      hemi: new THREE.HemisphereLight(0x5f8790, 0x4a3625, .72),
    };
    this.lights.sky.position.set(-6, 14, -20); s.add(this.lights.sky, this.lights.hemi);
  }
  _reflect() { this._env?.dispose(); this._env = harbourReflections(this.renderer); this.scene.environment = this._env.texture; this.scene.environmentIntensity = .95; }

  on(name, fn) { this._hooks[name].push(fn); return this; }                       // 'quality'(tier) | 'restore'() | 'before'(renderer, camera)

  setQuality(q) {
    if (!TIERS[q]) q = 'auto';
    this.quality = q; this._info.quality = q; this._tier(q === 'auto' ? this.autoTier : q);
  }
  _tier(name) {
    const t = TIERS[name], sh = this.lights.key.shadow; this.tier = name; this._info.tier = name;
    this.governor.setMin(t.min); this.governor.reset(); this.scale = 1;
    if (sh.mapSize.x !== t.shadow) { sh.mapSize.set(t.shadow, t.shadow); sh.radius = t.shadow / 640; sh.map?.dispose(); sh.map = null; }
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) if (rt.samples !== t.msaa) { rt.samples = t.msaa; rt.dispose(); }
    const edges = !t.msaa; if (!!this.final.material.defines.EDGES !== edges) { if (edges) this.final.material.defines.EDGES = 1; else delete this.final.material.defines.EDGES; this.final.material.needsUpdate = true; }
    this.resize(); this._hooks.quality.forEach(f => f(name));
  }

  resize() {
    this._resized = false;
    const c = this.canvas, w = c.clientWidth || globalThis.innerWidth || 1280, h = c.clientHeight || globalThis.innerHeight || 720, t = TIERS[this.tier];
    const pr = Math.min(globalThis.devicePixelRatio || 1, t.dpr, Math.sqrt(t.px / (w * h))), W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    this.pixelRatio = pr; this.width = W; this.height = H;
    this.renderer.setSize(W, H, false); this.composer.setSize(W, H);
    if (Math.abs(c.clientWidth - w) > 1) { c.style.width = '100vw'; c.style.height = '100vh'; }   // unstyled canvas would grow with its own buffer
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  /** Slow the game to `scale` for `seconds` of real time, then ease back. Multiply game dt by timeScale. */
  slowmo(scale, seconds) { const s = this._slow, now = performance.now(); s.from = this.timeScale; s.to = clamp(scale, .02, 1); s.t0 = now; s.hold = seconds * 1000; s.back = clamp(seconds * 550, 180, 700); }
  get timeScale() {
    const s = this._slow, t = performance.now() - s.t0;
    if (t < 50) return s.from + (s.to - s.from) * t / 50;
    if (t < s.hold) return s.to;
    const k = Math.min(1, (t - s.hold) / s.back); return s.to + (1 - s.to) * k * k * (3 - 2 * k);
  }
  /** Lens split and a brief brightness kick, 0..1. Fades by itself. */
  hitFx(amount) { const a = clamp(amount, 0, 1) * (calm() ? .25 : 1); this._hit = Math.max(this._hit, a); this._kick = Math.max(this._kick, a * .22); }
  /** 0 = clear picture, 1 = black. */
  set fade(v) { this.final.uniforms.fade.value = clamp(v, 0, 1); }
  get fade() { return this.final.uniforms.fade.value; }
  /** Pixels in the height of the part really drawn: what gl_PointSize must be based on. */
  get viewHeight() { return this.height * this.share.value.y; }

  /** Compile every shader up front so the first punch does not stutter. */
  async warm() {
    const r = this.renderer; r.setRenderTarget(this.composer.readBuffer);               // shaders differ between an HDR target and the screen
    try { const done = r.compileAsync(this.scene, this.camera); r.setRenderTarget(null); await done; } catch { r.setRenderTarget(null); }
    this.render(); this._last = 0;                                                      // shadow and post shaders, buffers and textures
  }

  render() {
    const now = performance.now(), ms = this._last ? now - this._last : 0; this._last = now;
    if (this._lost) return;
    const real = Math.min(ms, 100) / 1000, r = this.renderer, u = this.final.uniforms, info = this._info;
    if (ms > 0 && ms < 1000) { this._fps += (1000 / ms - this._fps) * .06; info.frameMs += (ms - info.frameMs) * .06; }
    if (this.quality === 'auto') {
      if (this.governor.sample(ms) === 'tier' && this.tier !== 'low') this._tier(this.autoTier = ORDER[ORDER.indexOf(this.tier) - 1]);
      const d = this.governor.scale - this.scale; this.scale += clamp(d, -real * .22, real * .10);
    } else this.scale = 1;
    if (this._resized) this.resize();

    // even sizes: neighbouring scales then land on the same pixels and nothing shimmers while it settles
    const w = Math.min(this.width, 2 * Math.round(this.width * this.scale / 2)), h = Math.min(this.height, 2 * Math.round(this.height * this.scale / 2)), rt = this.composer.readBuffer;
    rt.viewport.set(0, 0, w, h); rt.scissor.set(0, 0, w, h); rt.scissorTest = w < this.width; this.share.value.set(w / this.width, h / this.height);

    this._hit = Math.max(0, this._hit - real * (1.2 + this._hit * 5)); this._kick *= Math.exp(-real * 14);
    u.hit.value = this._hit; u.time.value = now * .001 % 61; u.exposure.value = this.exposure * (1 + this._kick); u.sharp.value = .10 + (1 - this.scale) * .5;

    r.info.reset();
    for (const f of this._hooks.before) f(r, this.camera);
    this.composer.render(real);
    info.calls = r.info.render.calls; info.triangles = r.info.render.triangles; info.programs = r.info.programs.length;
    info.fps = this._fps; info.scale = this.scale; info.pixelRatio = this.pixelRatio * this.scale; info.width = w; info.height = h;
  }
  /** Reused object: read it, do not keep it. */
  get info() { return this._info; }

  dispose() {
    globalThis.removeEventListener?.('resize', this._onSize); this._ro?.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this._onLost); this.canvas.removeEventListener('webglcontextrestored', this._onBack);
    this.glow.dispose(); this.final.dispose(); this.composer.dispose(); this._env.dispose(); this.renderer.dispose();
  }
}
