// Starts everything and runs the frame loop. Address options (used by tools/shot.mjs):
// ?shot=1 still frames on demand   ?cam=x,y,z,tx,ty,tz fixed camera   ?at=x,z,headingDeg start here   ?hour=17.5  ?rain=0.7  ?q=low|medium|high  ?only=ground,flora
import * as THREE from 'three';
import { World, fetchPack } from './world.js';
import { Tiles } from './tiles.js';
import { U } from './uniforms.js';
import { Pace } from './pace.js';
const Q = new URLSearchParams(location.search), $ = s => document.querySelector(s), nums = k => Q.get(k)?.split(',').map(Number), num = (k, d) => Q.get(k) && Number.isFinite(+Q.get(k)) ? +Q.get(k) : d;
const LEVELS = { low: { ranges: [95, 330], pixel: 1, shadow: 1024, workers: 2, far: 2600, post: false }, medium: { ranges: [150, 520], pixel: 1.5, shadow: 2048, workers: 2, far: 4000, post: true }, high: { ranges: [220, 800], pixel: 2, shadow: 4096, workers: 3, far: 6000, post: true } };
const phone = matchMedia('(pointer:coarse)').matches, saved = (() => { try { return localStorage.getItem('keliling.q'); } catch { return null; } })(), level = LEVELS[Q.get('q')] ? Q.get('q') : LEVELS[saved] ? saved : phone ? 'low' : 'medium';
const ctx = window.__bali = {
  THREE, U, Q, quality: { level, ...LEVELS[level] }, phone, shot: Q.has('shot'), packUrl: new URL('../data/ubud.bin.gz', import.meta.url).href,
  mode: 'loading',                                   // loading, intro, ride, map, photo, pause
  hour: num('hour', 8.2), rain: num('rain', 0), // time of day 0..24, rain 0..1 (the sky module eases towards these)
  player: { pos: new THREE.Vector3(), heading: 0, speed: 0, bike: 'onthel', road: null, area: '' },
  modules: {}, _h: {},
  on(k, f) { (this._h[k] ||= []).push(f); return () => { this._h[k] = this._h[k].filter(g => g !== f); }; },
  emit(k, v) { for (const f of this._h[k] || []) f(v); },
  setMode(m) { if (m === this.mode) return; const was = this.mode; this.mode = m; this.emit('mode', { mode: m, was }); },
  fail(msg) { console.error('fatal', msg); this.emit('fail', msg); window.__error = msg; },
};
async function start() {
  const canvas = $('#view'), renderer = ctx.renderer = new THREE.WebGLRenderer({ canvas, antialias: !ctx.quality.post, powerPreference: 'high-performance', preserveDrawingBuffer: ctx.shot });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.AgXToneMapping; renderer.info.autoReset = false;
  const scene = ctx.scene = new THREE.Scene(), camera = ctx.camera = new THREE.PerspectiveCamera(60, 1, .15, 40000); scene.matrixWorldAutoUpdate = true;
  ctx.world = new World(await fetchPack(ctx.packUrl)); ctx.emit('world');
  const A = nums('at') || [], at = Number.isFinite(A[0] + A[1]) ? [A[0], A[1], A[2] || 0] : [-14, 12, 200]; Object.assign(ctx.player, { heading: at[2] * Math.PI / 180 }); ctx.player.pos.set(at[0], ctx.world.heightAt(at[0], at[1]), at[1]);
  const names = Q.get('mods')?.split(',') || ['sky', 'rider', 'life', 'audio', 'ui'], path = { sky: './sky.js', rider: './rider.js', life: './life/index.js', audio: './audio/index.js', ui: './ui/index.js' };
  for (const n of names) try { ctx.modules[n] = await (await import(path[n])).create(ctx) || {}; } catch (e) { console.error(`module ${n} failed`, e.stack || e); if (!ctx.shot && (n === 'sky' || n === 'rider' || n === 'ui')) throw e; ctx.modules[n] = {}; }   // no ride without light, bike or buttons: say so. Life and sound may be missing
  const tiles = ctx.tiles = new Tiles(ctx, { only: Q.get('only')?.split(',') }), mods = Object.values(ctx.modules);
  const size = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ctx.shot ? devicePixelRatio : Math.min(devicePixelRatio, ctx.quality.pixel)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); for (const m of mods) m.resize?.(w, h); };
  addEventListener('resize', size); size(); ctx.resize = size;
  const full = { pixel: ctx.quality.pixel, ranges: ctx.quality.ranges }, pace = ctx.pace = new Pace((sharp, far) => { ctx.quality.pixel = Math.max(.7, Math.min(devicePixelRatio, full.pixel) * sharp); ctx.quality.ranges = full.ranges.map(r => r * far); size(); tiles.dirty = true; }, () => ctx.emit('slow'));
  const cam = nums('cam'), fix = c => { if (c) { camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); ctx.fixedCam = true; } }; fix(cam); if (ctx.shot || Q.has('at')) ctx.setMode('ride'); else ctx.setMode('intro');
  let t = 0; const frame = (dt) => { t += dt; U.uTime.value = t; for (const m of mods) m.update?.(dt, t); if (ctx.fixedCam) fix(ctx.camSpec || cam); camera.updateMatrixWorld(); U.uCam.value.copy(camera.position); ctx.focus = ctx.fixedCam || ctx.mode !== 'ride' ? null : ctx.player.pos; tiles.update(camera, dt); };
  const draw = () => { renderer.info.reset(); ctx.modules.sky?.render ? ctx.modules.sky.render() : renderer.render(scene, camera); };
  if (ctx.shot) { // still frames for tools/shot.mjs: wait for the tiles, settle, draw once
    ctx.still = async (spec = {}) => { if (spec.cam) { ctx.camSpec = spec.cam; fix(spec.cam); } else if (spec.at) { ctx.fixedCam = false; ctx.player.pos.set(spec.at[0], ctx.world.surfaceAt(spec.at[0], spec.at[1]), spec.at[1]); ctx.player.heading = spec.at[2] * Math.PI / 180; ctx.player.speed = spec.at[3] || 0; ctx.emit('teleport'); } if (spec.hour !== undefined) ctx.hour = spec.hour; if (spec.rain !== undefined) ctx.rain = spec.rain;
      tiles.dirty = true;   // pick the tiles for the new place at once, or old ones can count as ready
      for (let i = 0, ok = 0; i < 1500 && ok < 3; i++) { frame(1 / 60); await new Promise(r => setTimeout(r, 25)); ok = tiles.idle ? ok + 1 : 0; } for (let i = 0; i < (spec.settle ?? 90); i++) frame(1 / 30); tiles.dirty = true; frame(0); const t0 = performance.now(); draw(); renderer.getContext().finish(); return { ms: Math.round(performance.now() - t0), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, texs: renderer.info.memory.textures, built: tiles.stats.built, cost: Object.fromEntries(Object.entries(tiles.stats.cost).map(([k, v]) => [k, Math.round(v)])) }; };
    window.__ready = true; return;
  }
  let last = performance.now(); ctx.frames = 0; renderer.setAnimationLoop(now => { const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; ctx.frames++; if (document.hidden) return; pace.tick(raw, ctx.mode === 'ride' && !ctx.covered); frame(ctx.mode === 'pause' ? 0 : dt); if (!ctx.covered) draw(); }); window.__ready = true;   // covered: the full map hides the world
}
start().catch(e => { ctx.fail(String(e?.stack || e)); });
