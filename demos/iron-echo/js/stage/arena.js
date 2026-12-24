// The Breakwater League barge, at night, in a storm. Builds the parts and runs the weather.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { calm } from './stage.js';
import { makeUniforms } from './arena-kit.js';
import { buildRing } from './arena-ring.js';
import { buildStands } from './arena-stands.js';
import { buildSky, Glows, LIGHTHOUSE } from './arena-sky.js';

const { clamp, damp, smoothstep } = THREE.MathUtils, ease = (cur, to, rate, dt) => damp(cur, to, rate, dt);
const AMOUNT = { low: { crowd: .6, rain: .35, splash: .4 }, medium: { crowd: .85, rain: .65, splash: .75 }, high: { crowd: 1, rain: 1, splash: 1 } };
const SWEEP = 10.5;                                                                // seconds for one turn of the lighthouse

export class Arena {
  constructor(stage) {
    this.stage = stage; const L = stage.lights, U = this.uniforms = makeUniforms();
    const lamps = [{ pos: L.rimL.position, rgb: [.20, .33, .37], r: 2.7 }, { pos: L.rimR.position, rgb: [.42, .25, .10], r: 2.7 }, { pos: L.key.position, rgb: [.11, .085, .052], r: 3.1 }];
    U.lampPos = { value: [L.rimL.position, L.rimR.position, L.key.position, LIGHTHOUSE] };
    U.lampCol = { value: [new THREE.Vector3(.55, .92, 1), new THREE.Vector3(1.1, .62, .22), new THREE.Vector3(1, .80, .52), new THREE.Vector3()] };
    U.bolt = { value: new THREE.Vector4() }; U.wind = { value: new THREE.Vector3(1.6, 0, .9) }; U.fog.value = stage.scene.fog.color; U.fogK.value = stage.scene.fog.density;

    const glows = new Glows(); this.group = new THREE.Group(); this.group.name = 'arena';
    this.ring = buildRing(U, glows); this.stands = buildStands(U, glows); this.sky = buildSky(U, glows, lamps);
    this.lantern = glows.fx.length / 2; glows.add(LIGHTHOUSE.x, LIGHTHOUSE.y - .8, LIGHTHOUSE.z, [.75, .95, 1], 3, 16); this.lights = glows.build(U);
    this.sky.world.add(this.stands.group, this.lights);                             // the ring stays level: the whole harbour rocks around it instead
    this.group.add(this.ring.group, this.sky.world, this.sky.near); stage.scene.add(this.group);

    this.time = 0; this.excite = 0; this.cheer = 0; this._f = { age: 9, power: 0, seed: 0 }; this._bulbs = 0; this._next = 7; this._sweep = 0; this._base = L.sky.position.clone(); this._tint = new THREE.Color(0xbfe2ff);
    this._feet = [];
    /** Set to (delaySeconds, strength) => ... to hear about lightning in time for the thunder. */
    this.onThunder = null; this.autoLightning = true;
    stage.on('quality', t => this._amount(t)).on('before', (r, cam) => this.ring.mirror.render(r, stage.scene, cam)); this._amount(stage.tier);
  }

  _amount(tier) {
    const k = AMOUNT[tier] || AMOUNT.high, set = (m, f) => { m.geometry.instanceCount = Math.round(m.userData.full * f); };
    for (const m of this.stands.crowd.people) set(m, k.crowd); set(this.stands.crowd.lamps, k.crowd); set(this.stands.crowd.flags, k.crowd); set(this.sky.rain, k.rain); set(this.sky.splashes, k.splash);
    this.ring.mirror.enabled = tier === 'high'; this.ring.V.rainy.value = tier === 'low' ? 0 : 1;
  }

  /** Give the deck the two robot groups: soft contact shade under each, and on 'high' their mirror image in the wet steel. */
  follow(...groups) { this._feet = groups.filter(Boolean).slice(0, 2); this.ring.mirror.watch(this._feet); this.ring.V.feet.value.forEach((f, i) => { f.w = this._feet[i] ? 1 : 0; }); }

  /** Something heavy hits the deck: water jumps in the puddles, the ropes shake. strength 0..1 */
  impact(point, strength) { this.uniforms.impact.value.set(point.x, point.z, 0, clamp(strength, 0, 1.5)); }

  /** strength 0..1. Under 0.5 it is a burst of camera flashes in the stands, from there up a lightning strike; pass 'sky' or 'bulbs' to choose. */
  flash(strength = 1, kind = strength < .5 ? 'bulbs' : 'sky') {
    const f = this._f, soft = calm(); if (kind === 'bulbs') { this._bulbs = Math.max(this._bulbs, soft ? 0 : clamp(strength * 2, 0, 1)); return; }
    if (f.age < 1) return;                                                         // never more than three flashes in a second, whatever happens in the ring
    f.age = 0; f.power = clamp(strength, 0, 1.5) * (soft ? .12 : 1); f.soft = soft; f.seed = Math.random();
    const az = (Math.random() - .5) * 1.9 - .15, u = this.uniforms; u.flashDir.value.set(Math.sin(az), .34, -Math.cos(az)).normalize(); u.bolt.value.set(az, f.seed, 0, 0); f.bolt = !soft && strength > .55;
  }

  update(dt, t, { excitement = 0 } = {}) {
    const U = this.uniforms, L = this.stage.lights, cam = this.stage.camera, f = this._f; this.time += dt; const s = this.time;
    this.excite = ease(this.excite, clamp(excitement, 0, 1), excitement > this.excite ? 5 : .9, dt);      // quick to roar, slow to settle
    U.time.value = s; U.excite.value = this.excite; this._bulbs = Math.max(0, this._bulbs - dt * 1.6); U.pops.value = calm() ? 0 : Math.min(1, smoothstep(this.excite, .45, .9) * .5 + this._bulbs); U.impact.value.z += dt; U.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / (cam.zoom * Math.max(1, this.stage.viewHeight));

    // the lighthouse: two beams, a pulse of cold light over the ring whenever one passes
    this._sweep = (s / SWEEP * Math.PI * 2) % (Math.PI * 2); this.sky.beam.rotation.y = this._sweep;
    const pass = Math.abs(Math.cos(this._sweep)) ** 90, lantern = this.lights.geometry.attributes.iCol; U.sweep.value.set(Math.sin(this._sweep), 0, Math.cos(this._sweep));
    const glare = 2.2 + 13 * pass; if (Math.abs(glare - this._glare) > .05 || this._glare === undefined) { this._glare = glare; lantern.setXYZ(this.lantern, .75 * glare, .95 * glare, glare); lantern.needsUpdate = true; }
    U.lampCol.value[3].setScalar(.5 + 5 * pass);

    // lightning
    if (this.autoLightning && !calm() && s > this._next) { this._next = s + 9 + Math.random() * 14; const p = .3 + Math.random() * .5; this.flash(p, 'sky'); this.onThunder?.(1.2 + Math.random() * 2.2, p); }
    f.age += dt; let k = 0;
    if (f.age < 1.4) k = f.soft ? smoothstep(f.age, 0, .3) * (1 - smoothstep(f.age, .3, 1.4)) : Math.exp(-f.age * 16) + .75 * Math.exp(-Math.abs(f.age - .15) * 30) + .18 * Math.exp(-f.age * 3.2);
    k *= f.power; U.flash.value = k; U.bolt.value.w = f.bolt ? Math.min(1.4, k * 1.5) : 0;
    const sky = L.sky; if (k > .02) sky.position.copy(U.flashDir.value).multiplyScalar(30).setY(22); else sky.position.set(LIGHTHOUSE.x, 9, LIGHTHOUSE.z * .3);
    sky.intensity = k * 3.4 + pass * 1.5 + (k > .02 ? 0 : this._bulbs * this._bulbs * .5);

    const sway = calm() ? .25 : 1, w = this.sky.world; w.rotation.z = (Math.sin(s * .51) * .0062 + Math.sin(s * .93 + 1) * .0028) * sway; w.rotation.x = (Math.sin(s * .43 + 2) * .0045 + Math.sin(s * .81) * .002) * sway; w.position.y = Math.sin(s * .6 + .7) * .05 * sway;
    for (let i = 0; i < this._feet.length; i++) { const p = this._feet[i].position, v = this.ring.V.feet.value[i]; v.x = p.x; v.y = p.z; v.z = .85; v.w = clamp(1 - p.y, 0, 1); }
  }

  dispose() { this.stage.scene.remove(this.group); this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.ring.mirror.rt.dispose(); }
}
