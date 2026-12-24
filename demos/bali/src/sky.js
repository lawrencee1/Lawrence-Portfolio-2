// Light, weather and the final picture. Time of day follows ctx.hour (0..24) and rain follows ctx.rain (0..1); set them anywhere and the sky eases there.
// ctx.clock = true lets a whole day pass in 24 minutes. ctx.sky tells the rest of the ride what it looks like: { sunDir, sunElevation, isNight, label }.
// Light is already "exposed": 1 is a bright surface at any hour, so lamps, signs and lit windows can use plain values (1 to 4) at night.
import * as THREE from 'three';
import { ATM, setMistMap } from './sky/chunks.js'; import { SkyLut, skyIn, sunThrough, sunAt, moonAt } from './sky/atmos.js'; import { Clouds } from './sky/clouds.js'; import { makeDome, skyUniforms } from './sky/dome.js'; import { makeFar } from './sky/far.js'; import { makeEdge } from './sky/edge.js'; import { makeLamps } from './sky/lamps.js'; import { makeRain } from './sky/rain.js'; import { Post } from './sky/post.js';
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), mul = (a, k) => a.map((v, i) => v * (k.length ? k[i] : k)), plus = (a, b) => a.map((v, i) => v + b[i]), lum = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
const curve = pts => h => { let i = 0; while (i + 2 < pts.length && h >= pts[i + 1][0]) i++; return mix(pts[i][1], pts[i + 1][1], ss(pts[i][0], pts[i + 1][0], h)); };
const SUN = 5, SKY = 1.75; // strength of the noon sun; how much brighter the sky is drawn than single scattering gives
const HAZE = curve([[0, 2], [5.5, 1.7], [8, 1.5], [12, 1.9], [16, 2.3], [17.6, 3.1], [18.3, 3.2], [20, 2.1], [24, 2]]), COVER = curve([[0, .36], [5, .38], [7, .33], [10, .43], [13, .5], [15.5, .53], [18, .45], [20, .36], [24, .36]]), TOWER = curve([[0, .1], [9, 0], [12.5, .35], [15, .85], [17.8, .9], [20, .2], [24, .1]]), CAP = curve([[0, .5], [6, .22], [8.5, .4], [11, 1.1], [16, 1.35], [18.5, .9], [21, .6], [24, .5]]), MIST = curve([[0, .12], [4.8, .3], [5.8, 1], [6.8, .85], [8.3, 0], [21, 0], [24, .12]]);
const RAYS = [[.12, 0, .16], [.12, .9, .16], [.12, 1.8, .16], [.12, 3.1, .16], [.55, .2, .5], [.55, 1.6, .5], [.55, 3, .5], [1.2, .5, 1]].map(([el, az, w]) => [el, az, w]), RW = RAYS.reduce((s, r) => s + r[2], 0);

export async function create(ctx) {
  const { scene, camera, renderer, U } = ctx, gl = renderer.getContext(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, lowQ = ctx.quality.level === 'low';
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.type = THREE.PCFShadowMap; scene.background = null; scene.fog = new THREE.Fog(0xa9c9e2, 1, 1e5); setMistMap(ctx.world);
  const lut = new SkyLut(), clouds = new Clouds(renderer, lowQ ? { size: [1024, 256], steps: 70 } : ctx.shot && !ctx.Q?.has('fullsky') ? { size: [1024, 320], steps: 80 } : { size: [2048, 512] }), S = skyUniforms(lut, clouds), dome = makeDome(S), far = await makeFar(ctx.world, S), edge = lowQ ? null : makeEdge(ctx.world, far.yAt); scene.add(dome, far.group); if (edge) scene.add(edge.group);
  // the near world uses 90% of the depth range, horizon and sky the last 10%: no flicker, and the sky is only drawn where nothing covers it
  const first = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false })); first.frustumCulled = false; first.renderOrder = -1e6; first.onBeforeRender = () => gl.depthRange(0, .9); scene.add(first);
  for (const o of [dome, ...far.group.children, ...edge ? edge.group.children.filter(o => !o.userData.near) : []]) { o.onBeforeRender = () => gl.depthRange(.9, 1); o.onAfterRender = () => gl.depthRange(0, .9); } const wasAfter = scene.onAfterRender; scene.onAfterRender = (...a) => { gl.depthRange(0, 1); wasAfter?.(...a); };
  // --- lights: a crisp shadow map around the rider and a wide one behind it (chunks.js joins them)
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), sun = new THREE.DirectionalLight(0xffffff, 1), wide = new THREE.DirectionalLight(0x000000, 1); scene.add(hemi, sun, sun.target, wide, wide.target);
  const mapN = Math.min(2048, ctx.quality.shadow), mapF = Math.min(lowQ ? 1024 : 2048, ctx.quality.shadow); [[sun, mapN], [wide, mapF]].forEach(([l, n]) => { l.castShadow = true; l.shadow.mapSize.set(n, n); l.shadow.autoUpdate = false; l.shadow.camera.near = 1; l.shadow.camera.far = 900; });
  // --- reflections of the sky (wet roads, water, glass): a small cube picture, redrawn when the light has changed enough
  const cube = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); for (let s = 64; s >= 8; s >>= 1) cube.texture.mipmaps.push({ width: s, height: s }); cube.texture.isPMREMTexture = true;
  const envScene = new THREE.Scene(), envCam = new THREE.CubeCamera(.1, 10, cube); envScene.add(makeDome(S, true)); scene.environment = cube.texture;
  const lamps = makeLamps(ctx), rain = makeRain(ctx), post = ctx.quality.post && renderer.extensions.has('EXT_color_buffer_float') ? new Post(renderer, { ao: ctx.quality.level === 'high' }) : null;
  const sv = new THREE.Vector3(), mv = new THREE.Vector3(), lit = new THREE.Vector3(0, 1, 0), dirQ = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c3 = new THREE.Vector3(), fwd = new THREE.Vector3();
  let H = ctx.hour, R = ctx.rain, wet = ctx.rain, frame = 0, now = 0, envKey = '', envAt = -9, flash = 0, nextFlash = 20, st = {}, castHigh = null, castSeen = null;
  const info = ctx.sky = { sunDir: sv, sunElevation: 0, isNight: false, label: '', hour: H, rain: R, moonDir: mv, lightDir: lit, flash: 0 };

  function light() { // everything that follows from hour and rain, worked out on the CPU once per frame
    sunAt(H, sv); moonAt(H, mv); const se = Math.asin(sv.y), over = ss(.08, .7, R), haze = HAZE(H) * (1 + R * .8), key = `${H.toFixed(3)},${R.toFixed(2)}`; if (key === st.key) return; st.key = key; st.over = over; st.se = se; st.haze = haze;
    const T = sunThrough(sv.y, haze), sk = (el, az) => skyIn(el, az, se, haze); let E = [0, 0, 0]; for (const [el, az, w] of RAYS) E = plus(E, mul(sk(el, az), w * Math.PI / RW)); E = mul(E, SKY);
    const up = Math.max(sv.y, 0), ratio = (lum(T) * (.25 + .75 * up) + lum(E)) / 1.12, A = Math.min(60, Math.max(ratio, 1e-6) ** -.69), level = Math.min(1, Math.max(ratio, 1e-6) ** .31), dark = ss(-.045, -.13, se), moonUp = ss(.02, .25, mv.y) * ss(-.06, -.15, se); // A = how far the eye adapts; dark = 1 at full night
    st.A = A; st.dark = dark; const cover = COVER(H), nightSky = mul([.0105, .0195, .043], ss(.02, -.12, se) * mix(1.05, 1.15, moonUp)), greyL = mix(.70 * level, .072, dark) * (1 - .3 * R), grey = mul(mix3([.92, .96, 1], [.95, 1, 1.12], dark), greyL); st.nightSky = nightSky; st.grey = grey;
    const low = ss(0, .3, sv.y); E = mix3(E, mul([1.04, 1, .95], lum(E)), .35); let sunC = mul(T, SUN * A * mix(.74, 1, low) * (1 - dark) * (1 - .996 * over) * mix(1, .9, cover)), sky = mul(E, SUN * A * (1 - dark)); sky = plus(mix3(sky, mul([1, .98, .95], lum(sky) * 1.25), cover * .45), mul([.36, .44, .74], ss(.0, -.12, se) * mix(1.75, 1.1, moonUp))); sky = mix3(sky, mul(grey, Math.PI * mix(.95, 2.6, dark)), over);
    const moonC = mul([.84, 1, 1.6], moonUp * (1 - .9 * over)), useMoon = se < -.05; lit.copy(useMoon ? mv : sv); if (lit.y < .012) { lit.y = .012; lit.normalize(); } st.c = useMoon ? moonC : sunC; const li = Math.max(...st.c, 1e-5); sun.color.setRGB(...mul(st.c, 1 / li)); sun.intensity = li;
    const down = plus(mul(st.c, Math.max(lit.y, 0)), sky); st.sky = sky; st.bounce = mul(down, [.20, .175, .115]); st.uNight = Math.max(ss(.055, -.07, se), .3 * ss(.5, 1, R));
    // sky picture values
    const k = SUN * A * SKY * (1 - dark) * mix(.5, 1, low), warm = mix3([1.12, .80, .98], [1, 1, 1], ss(-.03, .13, sv.y)), v = (u, x) => S[u].value.set(...x); v('uSkyK', mul(warm, k)); v('uDusk', mul([1, 1, 1], .115 * level ** .5 * ss(.14, -.01, se) * ss(-.19, -.07, se) * (1 - over))); v('uNightSky', nightSky); S.uSun.value.copy(sv); S.uMoon.value.copy(mv); S.uLit.value.copy(lit); v('uMoonK', mul([1, .95, .86], ss(-.02, .06, mv.y) * mix(.25, 1, ss(.0, -.12, se)) * (1 - over)));
    const Tc = sunThrough(Math.min(1, sv.y + .034), haze * .9, 4.5), cs = useMoon && dark > .5 ? mul(moonC, .085) : mul(Tc, SUN * A * .26 * (1 - dark)); v('uCloudSun', cs); v('uCloudSky', plus(mul(sky, .30 * mix(1, .4, dark)), mul(st.bounce, .12 * mix(1, .4, dark)))); v('uGrey', grey); S.uGreyK.value = over; const gold = st.gold = ss(.34, .08, sv.y) * ss(-.07, .0, se) * (1 - over); S.uGold.value = gold; S.uStars.value = ss(-.07, -.19, se) * (1 - over); S.uHazeKm.value = .011 * haze; v('uSunDisc', mul(plus(T, mul([1, .8, .5], .3 * T[0])), 30 * (1 - over) * ss(-.03, .0, se)));
    v('uGround', mul(st.bounce, 1 / Math.PI));
    // the air: colour at the horizon away from the sun, extra towards it, thickness
    const side = mul(mul(sk(.05, 1.7), warm), k), front = mul(mul(sk(.05, .3), warm), k), base = mix3(plus(side, mul(nightSky, 1.25)), mul(grey, 1.05), over), glow = mix3(front.map((x, i) => Math.max(0, x - side[i]) * mix(1, [1.12, .74, .52][i], gold)), [0, 0, 0], over); ATM.set([...lit, haze * 2.5e-5 * (1 + R), ...base, 1250, ...glow, MIST(H) * (1 - .6 * over)], 0); ATM.set([.82, 1, 1.22], 12);
    ATM.set(mix3(base, mul(sky, .30 * mix(1, .4, dark)), .6), 16); ATM[24] = R * R * .0009; scene.fog.color.setRGB(...base); st.moonUp = moonUp;
    const f = far.uniforms; f.uSunE.value.set(...st.c); f.uSkyE.value.set(...sky); f.uBounce.value.set(...st.bounce); f.uTown.value = st.uNight; U.uSunDir.value.copy(lit); U.uSunColor.value.setRGB(...mul(st.c, 1 / SUN)); U.uNight.value = st.uNight;
    info.sunElevation = se * 180 / Math.PI; info.isNight = se < -.07; const e = info.sunElevation, am = H < 12.3; info.label = R > .55 ? 'Tropical shower' : R > .12 ? 'Light rain' : e < -12 ? 'Night' : e < -1 ? am ? 'Dawn' : 'Dusk' : e < 3.5 ? am ? 'Sunrise' : 'Sunset' : e < 14 ? am ? 'Early morning light' : 'Golden hour' : H < 10.5 ? 'Morning' : H < 14 ? 'Midday' : 'Afternoon'; info.hour = H; info.rain = R;
  }
  const setClouds = u => { u.uSunC.value.copy(lit); u.uCover.value = mix(COVER(H), .92, ss(.05, .6, R)); u.uTower.value = mix(TOWER(H), .7, R); u.uCap.value = CAP(H); const t = ctx.shot ? H * 420 : now + H * 90; u.uDrift.value.set(-t * .011, t * .0012, -t * .004); };

  // --- shadow cameras: centred ahead of the rider, moved in whole texels so edges stand still
  function place(l, cx, cy, cz, r) { const c = l.shadow.camera, n = l.shadow.mapSize.x, tx = 2 * r / n; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); } a.set(0, 1, 0).cross(dirQ).normalize(); b.copy(dirQ).cross(a); c3.set(cx, cy, cz); const u = Math.round(c3.dot(a) / tx) * tx, v = Math.round(c3.dot(b) / tx) * tx, w = Math.round(c3.dot(dirQ) / 4) * 4; l.target.position.set(0, 0, 0).addScaledVector(a, u).addScaledVector(b, v).addScaledVector(dirQ, w); l.position.copy(l.target.position).addScaledVector(dirQ, 420); l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.shadow.normalBias = tx * 1.4; l.shadow.bias = -tx * 1.1 / 900; l.shadow.needsUpdate = true; }
  function shadows() {
    if (dirQ.angleTo(lit) > .004 || ctx.shot) dirQ.copy(lit); const W = ctx.world, p = ctx.focus || camera.position, g = W.heightAt(camera.position.x, camera.position.z), high = Math.max(0, camera.position.y - g - 8); fwd.set(-camera.matrixWorld.elements[8], 0, -camera.matrixWorld.elements[10]).normalize();
    const q = v => Math.round(v / 8) * 8, rn = q(24 + Math.min(high * .5, 130)), rf = q(104 + Math.min(high * 1.8, 584)), look = ctx.focus ? .5 : .75, put = (l, r) => { const x = p.x + fwd.x * r * look, z = p.z + fwd.z * r * look; place(l, x, ctx.focus && r < 60 ? p.y : W.heightAt(x, z), z, r); }; put(sun, rn); sun.shadow.radius = 1.7; wide.shadow.radius = 1.4; if (ctx.shot || frame % (lowQ ? 6 : 4) === 0) put(wide, rf);
    const hi = rf > ctx.quality.ranges[0] * .95, seen = ctx.tiles?.shown; if (seen && (hi !== castHigh || seen !== castSeen)) { castHigh = hi; castSeen = seen; for (const n of seen) if (n.lod && n.group) for (const o of n.group.children) { o.castShadow = hi && n.lod === 1 && o.material.userData.cast !== false; if (n.lod === 2) o.receiveShadow = hi && o.material.userData.receive !== false; } }
  }
  const api = {
    update(dt, t) {
      now = t; frame++; if (ctx.clock && dt) ctx.hour = (ctx.hour + dt / 60) % 24; let d = ctx.hour - H; d = ((d + 36) % 24) - 12; H = ctx.shot || Math.abs(d) < .02 ? ctx.hour : (H + d * Math.min(1, dt * 1.6) + 24) % 24; R = ctx.shot || Math.abs(ctx.rain - R) < .004 ? ctx.rain : R + (ctx.rain - R) * Math.min(1, dt * .45);
      wet = ctx.shot ? Math.min(1, R * 1.25) : Math.min(1, Math.max(0, wet + (R > .05 ? dt * R / 14 : -dt / 80))); U.uWet.value = wet; light();
      const gust = .5 + .5 * Math.sin(t * .23) * Math.sin(t * .071 + 1.3) + .22 * Math.sin(t * .9) * Math.sin(t * .37), w = .15 * Math.sin(t * .02); U.uWind.value.set(Math.cos(.55 + w), Math.min(1.4, .28 + .3 * gust + R * .55), Math.sin(.55 + w));
      // far lightning: rare, never when the visitor asked for less motion
      if (R > .6 && !calm && !ctx.shot) { nextFlash -= dt; if (nextFlash < 0) { nextFlash = 22 + Math.random() * 45; flash = 1; ctx.emit('thunder', { delay: 2 + Math.random() * 5, power: .4 + Math.random() * .6 }); } } flash = Math.max(0, flash - dt * 2.6); const fl = flash * (flash > .75 || (flash < .55 && flash > .3) ? 1 : .35); info.flash = fl; S.uFlash.value = fl * 1.3; S.uTimeS.value = ctx.shot ? H * 60 : t; ATM[19] = ctx.shot ? H * 300 : t;
      hemi.color.setRGB(...mul(st.sky, 1 + fl * .8)); hemi.groundColor.setRGB(...st.bounce);
    },
    render() {
      lut.update(renderer, st.se, st.haze); let turned = false; if (ctx.shot || !clouds.fresh) { const k = `${H},${R}`; if (k !== st.ck) { st.ck = k; clouds.now(setClouds); turned = true; } } else turned = clouds.step(setClouds, lowQ ? 120 : 90);
      const k = `${H.toFixed(1)},${R.toFixed(1)}`; if (k !== envKey && now - envAt > .4 || turned && now - envAt > 8 || ctx.shot && turned) { envKey = k; envAt = now; envCam.update(renderer, envScene); }
      shadows(); const cam = camera.position, px = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); lamps.update(ctx.shot ? 1 : 1 / 60, ctx.focus || cam, st.uNight, U.uWet.value * R, px); rain.update(1 / 60, R, S.uGrey.value, camera, ctx.focus);
      S.uTurn.value.set(1, 0, 0, 0, 1, 0, 0, 0, 1); const an = H * Math.PI / 12, cs = Math.cos(an), sn = Math.sin(an); S.uTurn.value.set(cs, sn, 0, -sn * .989, cs * .989, .148, sn * .148, -cs * .148, .989);
      if (!post) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      a.copy(sv).multiplyScalar(1e4).add(cam).project(camera); const on = a.z < 1 && Math.abs(a.x) < 1.5 && Math.abs(a.y) < 1.5, edge = on ? ss(1.5, .9, Math.max(Math.abs(a.x), Math.abs(a.y))) : 0;
      post.render(scene, camera, { bloom: mix(.16, .3, st.uNight), rays: edge * .5 * ss(-1.5, 2, info.sunElevation) * ss(26, 9, info.sunElevation) * (1 - st.over), sun: { x: a.x * .5 + .5, y: a.y * .5 + .5 }, vignette: .22, frame: ctx.shot ? 0 : frame }); renderer.setRenderTarget(null);
    },
    resize() { if (post) { const v = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(v.x, v.y); } },
    lut, clouds, far, edge, post,
  };
  light(); setClouds(clouds.u); return api;
}
