// Everything that moves in Ubud apart from the rider. This file owns the instanced models and the shared facts (hour, view, walls); the behaviour is in traffic.js, walkers.js and wild.js.
import * as THREE from 'three';
import { U } from '../uniforms.js';
import { rng } from '../world.js';
import { Crowd, VEIL } from './rig.js';
import { personGeometry, personMat, gearGeometry, GEAR } from './people.js';
import { scooterGeometry, scooterMat, carGeometry, farCarGeometry, carMat, thingGeometry, CARS } from './vehicles.js';
import * as A from './animals.js';
import { Traffic, rush } from './traffic.js';
import { Walkers } from './walkers.js';
import { Wild } from './wild.js';
import { Market } from './market.js';
// ---------------------------------------------------------------- what people and vehicles must not walk through: the colliders of the loaded tiles, in 6 m squares
class Solid {
  constructor(ctx) { this.ctx = ctx; this.W = ctx.world; this.maps = new WeakMap(); }
  map(c) { let m = this.maps.get(c); if (m) return m; this.maps.set(c, m = new Map()); for (let i = 0; i < c.length; i += 7) { const w = c[i + 2], d = c[i + 3], co = Math.abs(Math.cos(c[i + 4])), si = Math.abs(Math.sin(c[i + 4])), x = d ? w / 2 * co + d / 2 * si : w, z = d ? w / 2 * si + d / 2 * co : w; for (let a = Math.floor((c[i] - x) / 6); a <= Math.floor((c[i] + x) / 6); a++) for (let b = Math.floor((c[i + 1] - z) / 6); b <= Math.floor((c[i + 1] + z) / 6); b++) { const k = a * 65536 + b; let l = m.get(k); if (!l) m.set(k, l = []); l.push(i); } } return m; }
  tile(x, z) { const T = this.ctx.tiles; if (!T) return null; const W = this.W, n = T.nodes.get(`0:${W.x0 + Math.floor((x - W.x0) / 128) * 128}:${W.z0 + Math.floor((z - W.z0) / 128) * 128}`); return n?.p || null; }
  /** Colliders near a point. A wall may belong to the tile next door, so those are asked too when the point is close to the border. */
  *at(x, z, r) { const a0 = Math.floor((x - r) / 6), a1 = Math.floor((x + r) / 6), b0 = Math.floor((z - r) / 6), b1 = Math.floor((z + r) / 6), W = this.W, u = (x - W.x0) / 128 % 1, v = (z - W.z0) / 128 % 1, X = u < .12 ? -128 : u > .88 ? 128 : 0, Z = v < .12 ? -128 : v > .88 ? 128 : 0; for (let q = 0; q < 4; q++) { if (q & 1 && !X || q & 2 && !Z) continue; const c = this.tile(x + (q & 1 ? X : 0), z + (q & 2 ? Z : 0))?.cols; if (!c?.length) continue; const m = this.map(c); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (const i of m.get(a * 65536 + b) || []) yield [c, i]; } }
  /** Is a circle of radius r inside something? Steps and plinths lower than `low` do not count. */
  hit(x, z, r, low = .3) { const g = this.W.heightAt(x, z); for (const [c, i] of this.at(x, z, r)) { if (c[i + 5] > g + 1.4 || c[i + 6] < g + low) continue; const dx = x - c[i], dz = z - c[i + 1]; if (!c[i + 3]) { if (dx * dx + dz * dz < (c[i + 2] + r) ** 2) return true; continue; } const co = Math.cos(c[i + 4]), si = Math.sin(c[i + 4]); if (Math.abs(dx * co - dz * si) < c[i + 2] / 2 + r && Math.abs(dx * si + dz * co) < c[i + 3] / 2 + r) return true; } return false; }
  /** A tree to climb: { x, z, r }. */
  trunkNear(x, z, r) { let b = null, bd = r; for (const [c, i] of this.at(x, z, r)) { if (c[i + 3] || c[i + 2] < .14 || c[i + 2] > 2.4 || c[i + 6] - this.W.heightAt(x, z) < 3) continue; const d = Math.hypot(c[i] - x, c[i + 1] - z); if (d < bd) { bd = d; b = { x: c[i], z: c[i + 1], r: c[i + 2], d }; } } return b; }
  /** Top of a garden wall close by: { x, y, z, rot (along the wall), len, face }. */
  wallNear(x, z, r) { let b = null, bd = r; const g = this.W.heightAt(x, z); for (const [c, i] of this.at(x, z, r)) { const w = c[i + 2], d = c[i + 3], h = c[i + 6] - g; if (!d || Math.min(w, d) > .7 || Math.max(w, d) < 1.6 || h < .6 || h > 2.6) continue; const l = Math.hypot(c[i] - x, c[i + 1] - z); if (l < bd) { bd = l; const rot = c[i + 4] + (w > d ? 0 : Math.PI / 2), q = this.W.nearestRoad(c[i], c[i + 1], 14); b = { x: c[i], z: c[i + 1], y: c[i + 6] + .02, rot, len: Math.max(w, d), face: q ? Math.atan2(q.x - c[i], q.z - c[i + 1]) : rot }; } } return b; }
}
// ---------------------------------------------------------------- light from lamps: glare towards the eye, and a beam on the road that opens from the front wheel and fades with distance
class Glow {
  constructor(scene, cap) {
    this.cap = cap; this.n = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new Float32Array(cap * 12); this.b = new THREE.InstancedInterleavedBuffer(this.a, 12, 1).setUsage(THREE.DynamicDrawUsage); ['gA', 'gB', 'gC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.b, 4, i * 4)));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `attribute vec4 gA,gB,gC;varying vec2 vQ;varying vec3 vL;varying vec2 vG;
void main(){vQ=position.xy;vG=vec2(gB.x>5.?gA.w:0.,gB.z);vec3 w=gA.xyz;float a=gC.w;if(gB.x>5.){float y=gB.x-10.,l=(position.y*.5+.5)*gA.w,s=position.x*(gB.z+.35+l*.34);vec2 f=vec2(sin(y),cos(y));vQ=vec2(s,l);w.xz+=f*l+vec2(f.y,-f.x)*s;w.y+=gB.y*l/gA.w;vec3 e=cameraPosition-w;float d=length(e);w+=e/d*min(d*.3,.05+d*.012);}
else{vec3 e=normalize(cameraPosition-w);a*=smoothstep(-.05,.55,dot(normalize(e.xz),gB.yz));vec3 r=normalize(vec3(e.z,0.,-e.x)),u=cross(e,r);w+=(r*position.x+u*position.y)*gA.w+e*.12;}
float d=distance(w,cameraPosition);vL=gC.rgb*a*exp(-d*.0035);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `varying vec2 vQ;varying vec3 vL;varying vec2 vG;void main(){float r=length(vQ),k=1.-r,b;
if(vG.x>0.){float l=vQ.y/vG.x,w=.3+vQ.y*.3,p=(abs(vQ.x)-vG.y)/w,q=(abs(vQ.x)+vG.y)/w;b=(exp(-p*p*2.6)+exp(-q*q*2.6))*(vG.y>0.?.75:.5)*smoothstep(0.,.05,l)*(1.-l)*(1.-l)*(1.-.35*l)*smoothstep(1.,.8,abs(vQ.x)/(vG.y+.35+vQ.y*.34));}
else{if(r>1.)discard;b=k*k*k*1.6+smoothstep(.3,.12,r)*2.2;}gl_FragColor=vec4(vL*b,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); const o = this.mesh = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; o.name = 'life:glow'; scene.add(o);
  }
  add(x, y, z, size, mode, color, k, p = 0, q = 0) { if (this.n >= this.cap) return; const a = this.a, o = this.n++ * 12; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = size; a[o + 4] = mode; a[o + 5] = p; a[o + 6] = q; a[o + 8] = ((color >> 16) / 255) ** 2.2; a[o + 9] = ((color >> 8 & 255) / 255) ** 2.2; a[o + 10] = ((color & 255) / 255) ** 2.2; a[o + 11] = k; }
  end() { const n = this.n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, n * 12); this.b.needsUpdate = true; } this.n = 0; }
}
// ---------------------------------------------------------------- the models, one draw call each
function models(ctx, env) {
  const s = ctx.scene, lo = ctx.quality.level === 'low', c = [], crowd = (name, geo, mat, cap, o) => { const k = new Crowd(s, geo, mat, cap, { name, ...o }); c.push(k); return k; }, pm = personMat(), sm = scooterMat(), cm = carMat(), mm = A.monkeyMat(), flat = { shadow: false };
  const M = { all: c, person1: crowd('person', personGeometry(1), pm, ctx.quality.level === 'high' ? 20 : 12), person0: crowd('personFar', personGeometry(0), pm, 260), gear1: crowd('gear', gearGeometry(1), pm, 12), gear0: crowd('gearFar', gearGeometry(0), pm, 60), scooter: crowd('scooter', scooterGeometry(1), sm, 26), scooterFar: crowd('scooterFar', scooterGeometry(0), sm, 120),
    cars: CARS.map(k => crowd(k, carGeometry(k), cm, 10)), far: crowd('carFar', farCarGeometry(), cm, 40), things: crowd('things', thingGeometry(), sm, 40), monkey: crowd('monkey', A.monkeyGeometry(1), mm, 18), monkeyFar: crowd('monkeyFar', A.monkeyGeometry(0), mm, 120), dog: crowd('dog', A.dogGeometry(lo ? 0 : 1), A.dogMat(), 14), cat: crowd('cat', A.catGeometry(lo ? 0 : 1), A.catMat(), 8),
    heron: crowd('heron', A.heronGeometry(), A.birdMat(A.BPIV.heron), 130), hen: crowd('hen', A.henGeometry(), A.birdMat(A.BPIV.hen), 40), duck: crowd('duck', A.duckGeometry(), A.birdMat(A.BPIV.duck), 70), swallow: crowd('swallow', A.swallowGeometry(), A.birdMat(A.BPIV.swallow), 20, flat), butterfly: crowd('butterfly', A.butterflyGeometry(), A.birdMat(A.BPIV.butterfly), 16, flat), kite: crowd('kite', A.kiteGeometry(), A.kiteMat(), 12, flat), lights: new Glow(s, 700) };
  M.person = (x, y, z, yaw, pitch, roll, o, pose, mix, ph, look, d, gear = 0) => { const hi = d < env.view.person && M.person1.n < M.person1.cap, C = hi ? M.person1 : M.person0; C.paint(C.add(x, y, z, o.s, yaw, pitch, roll, o.bits | gear, pose, mix, ph, look), o.skin, o.top, o.bot, o.acc, o.hair, o.pat, o.hat, o.shoe); if (gear & GEAR) { const G = hi ? M.gear1 : M.gear0; G.paint(G.add(x, y, z, o.s, yaw, pitch, roll, gear & GEAR, pose, mix, ph, look), 0, 0, 0, o.acc); } };
  M.thing = (x, y, z, yaw, bit, paint) => M.things.paint(M.things.add(x, y, z, 1, yaw, 0, 0, bit, 0, 0, 0, 0), paint, 0xc9a24a, 0x7fae3a, 0xe8c840); M.glow = (...a) => M.lights.add(...a); M.begin = () => { VEIL.k = 0; for (const k of c) k.begin(); }; M.end = () => { for (const k of c) k.end(); M.lights.end(); }; return M;
}
export function create(ctx) {
  const W = ctx.world, cam = ctx.camera, temples = W.sites.filter(s => /temple|pura|dalem|saraswati/.test(s.id)), low = ctx.quality.level === 'low', solid = new Solid(ctx), out = { obstacles: [], stats: { ms: 0 } }; const most = low ? 15e4 : ctx.quality.level === 'high' ? 32e4 : 235e3; let bell = false, jump = true, lastHour = ctx.hour, talk = 0, tick = 0, ready = null, ax = 0, az = 1, half = 1;
  const env = { ctx, W, solid, rnd: rng(20), C: { x: 0, z: 0 }, cam: cam.position, hour: ctx.hour, night: 0, rain: 0, busy: 0, jump: true, riding: false, high: 0, reach: 1, /* how far things are drawn: shrinks on very full streets, see update */ view: low ? { person: 7, scooter: 16, car: 26, monkey: 7 } : ctx.quality.level === 'high' ? { person: 20, scooter: 45, car: 60, monkey: 18 } : { person: 13, scooter: 30, car: 42, monkey: 13 },
    dist: (x, z) => Math.hypot(x - cam.position.x, z - cam.position.z, env.high),
    /** Roughly inside the picture? r = size of the thing. Close things always count, because their shadow may show. */
    sees: (x, z, r, d) => { const dx = x - cam.position.x, dz = z - cam.position.z, l = d ?? Math.hypot(dx, dz); return l < 7 + r || Math.abs(dx * az - dz * ax) - r * 1.5 < (dx * ax + dz * az + r) * half; },
    /** Like sees, for drawing: also dissolves what would hide the bike. hw, hl = half width and length along fx, fz. */
    show: (x, z, r, d, hw = .3, hl = hw, fx = 0, fz = 1) => env.sees(x, z, r, d) && (VEIL.k = d < 13 + hl ? veil(x, z, hw, hl, fx, fz) : 0) < 15,
    blocked: (x, z, r, low) => W.buildingAt(x, z, r) >= 0 || solid.hit(x, z, r, low), solidReady: (x, z) => !!solid.tile(x, z), templeNear: (x, z, r) => temples.some(s => Math.abs(s.x - x) < r + s.w / 2 && Math.abs(s.z - z) < r + s.d / 2),
    near: (kind, x, z) => { if (talk > 0) return; talk = .5; ctx.emit('near', { kind, x, z, d: Math.hypot(x - ctx.player.pos.x, z - ctx.player.pos.z) }); } };
  /** 0 = solid, 15 = gone. Two reasons: right in front of the lens, or between the lens and the bike. Things beside the lens stay longer, as they are hardly in the picture. */
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, veil = (x, z, hw, hl, fx, fz) => {
    if (env.high > 0 || cam.position.y - W.heightAt(x, z) > 5.5) return 0; const cx = cam.position.x, cz = cam.position.z, dx = x - cx, dz = z - cz, al = Math.abs(ax * fx + az * fz), ac = Math.abs(ax * fz - az * fx), F = Math.max(0, Math.abs(dx * ax + dz * az) - al * hl - ac * hw), S = Math.max(0, Math.abs(dz * ax - dx * az) - ac * hl - al * hw), P = ctx.player.pos, bx = P.x - cx, bz = P.z - cz, D = Math.hypot(bx, bz), g = env.riding ? Math.min(1, Math.max(.28, (D - .5) / 2.4)) : .6;
    let k = 1 - smooth(1.95 * g, 2.75 * g, Math.hypot(F, S * 1.45)); if (env.riding && D > 1.4) { const ux = bx / D, uz = bz / D, a = Math.abs(ux * fx + uz * fz), c = Math.abs(ux * fz - uz * fx), s = dx * ux + dz * uz, e = a * hl + c * hw, t = Math.abs(dz * ux - dx * uz) - c * hl - a * hw, w = .12 + .38 * Math.min(1, Math.max(0, s) / D); if (s + e > 0) k = Math.max(k, (1 - smooth(w, w + .35, t)) * (1 - smooth(D - 1.15, D - .6, s - e))); } return Math.round(k * 15); };
  env.veil = veil; const M = models(ctx, env); env.walkers = new Walkers(env); env.traffic = new Traffic(env); env.wild = new Wild(env); env.market = new Market(env); ctx.on('bell', () => { bell = true; }); ctx.on('teleport', () => { jump = true; }); out.env = env; out.models = M;
  out.update = dt => {
    const t0 = performance.now(), p = cam.position, e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, P = ctx.player.pos, ride = ctx.mode !== 'intro' && ctx.mode !== 'loading' && !ctx.fixedCam; ax = -e[8] / l; az = -e[10] / l; half = Math.tan(Math.min(1.45, Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + .06)) / Math.max(.35, l); if (l < .35) half = 50;
    env.high = Math.max(0, p.y - W.heightAt(p.x, p.z) - 6); env.riding = ride; const f = ride ? 0 : Math.min(90, env.high * 1.2), x = ride ? P.x : p.x + ax * f, z = ride ? P.z : p.z + az * f; if (Math.hypot(x - env.C.x, z - env.C.z) > 55 || Math.abs(ctx.hour - lastHour) > .7) jump = true; env.C.x = x; env.C.z = z; lastHour = ctx.hour;
    const H = env.hour = ctx.hour, R = env.rain = ctx.rain || 0; env.night = U.uNight.value; env.busy = rush(H) * (1 - .35 * R); env.ceremony = (H > 7 && H < 11) || (H > 15 && H < 20); env.procession = ((H > 8.4 && H < 10.6) || (H > 15.9 && H < 18.1)) && R < .5; env.jump = jump; talk -= dt;
    // in still pictures the walls arrive after the first frame, so the places beside the road are looked at once more
    const now = env.solidReady(x, z); env.solidFresh = now && ready !== null && ready !== solid.tile(x, z) && ctx.shot; ready = now ? solid.tile(x, z) : false;
    if (env.high > 420) { M.begin(); M.end(); out.obstacles.length = 0; return; }
    env.walkers.proc.update(jump ? 0 : dt); /* first, so that nobody appears in the middle of the procession */
    env.traffic.update(dt, [...env.wild.blockers, ...env.walkers.cross, ...(env.walkers.proc.live ? env.walkers.proc.blockers : [])]); env.walkers.update(dt, bell); env.wild.update(dt, bell); env.market.update(dt, bell);
    M.begin(); env.traffic.draw(M); env.walkers.draw(M); env.wild.draw(M); env.market.draw(M); M.end(); const O = out.obstacles; O.length = 0; env.traffic.obstacles(O, P.x, P.z); env.walkers.obstacles(O, P.x, P.z); env.wild.obstacles(O, P.x, P.z); env.market.obstacles(O, P.x, P.z); jump = false; bell = false;
    const ms = performance.now() - t0; out.stats.ms += (ms - out.stats.ms) * .05; out.stats.max = Math.max(ms, (out.stats.max || 0) * .995); if (tick++ % 30 === 0) out.stats.tris = M.all.reduce((a, c) => a + c.n * c.tris, 0), out.stats.draws = M.all.filter(c => c.n).length, env.reach = Math.min(1, Math.max(.5, env.reach + (out.stats.tris > most ? -.06 : out.stats.tris < most * .86 ? .03 : 0)));
  };
  return out;
}
