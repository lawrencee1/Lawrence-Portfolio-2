// The ride: ties together input, physics, easy mode, the bike and rider models and the camera. Details live in src/rider/.
//   ctx.player.bike = 'onthel' | 'mtb' | 'lipat' | 'skuter'      ctx.player.outfit = 'santai' | 'gowes' | 'adat' | 'kebaya'      ctx.autoRide = true: easy mode
//   ctx.input = { steer -1..1 (right +), gas, brake, sprint, look }  events: bike, outfit, bell, bump (0..1), view, auto, reset, road
import { Walls } from './rider/walls.js';
import { Ride } from './rider/physics.js';
import { Auto } from './rider/auto.js';
import { Input, CONTROLS } from './rider/input.js';
import { Cam, VIEWS } from './rider/camera.js';
import { View } from './rider/view.js';
import { BIKES, BIKE_INFO } from './rider/bikes.js';
import { OUTFITS } from './rider/person.js';
export function create(ctx) {
  const p = ctx.player, Q = ctx.Q, walls = new Walls(ctx), ride = new Ride(ctx, walls), view = new View(ctx), cam = new Cam(ctx, walls), hand = { steer: 0, gas: 0, brake: 0, sprint: false, back: false }, inp = { ...hand }, zero = { steer: 0, gas: 0, brake: 0, sprint: false, back: false }; let auto = null, bike = null, outfit = null, road = null, spec, bellT = 0, held = 0, settle = 2;
  if (BIKES[Q.get('bike')]) p.bike = Q.get('bike'); p.outfit = OUTFITS.some(o => o.id === Q.get('outfit')) ? Q.get('outfit') : p.outfit || 'santai'; if (VIEWS.includes(Q.get('view'))) cam.view = Q.get('view'); if (Q.has('auto')) ctx.autoRide = true; ctx.autoRide = !!ctx.autoRide;
  const act = a => { if (a === 'bell') { if (bellT <= 0) { bellT = .22; ctx.emit('bell'); } } else if (a === 'camera') cam.cycle(); else if (a === 'reset') { if (ride.reset()) { auto?.stop(); cam.snap(); } } else if (a === 'auto') { ctx.autoRide = !ctx.autoRide; ctx.emit('auto', ctx.autoRide); } else if (a === 'outfit') p.outfit = OUTFITS[(OUTFITS.findIndex(o => o.id === p.outfit) + 1) % OUTFITS.length].id; };
  const input = new Input(ctx, act), look = input.look; ctx.input = { ...hand, look }; ctx.controls = CONTROLS;
  const dress = () => { if (p.bike !== bike || p.outfit !== outfit) { if (!BIKES[p.bike]) p.bike = 'onthel'; if (!OUTFITS.some(o => o.id === p.outfit)) p.outfit = 'santai'; const nb = p.bike !== bike, no = p.outfit !== outfit, first = !bike; bike = p.bike; outfit = p.outfit; spec = ride.spec = view.use(bike, outfit); if (!first) { if (nb) ctx.emit('bike', bike); if (no) ctx.emit('outfit', outfit); } } };
  const teleport = () => { ride.place(p.pos.x, p.pos.z, p.heading, p.speed || 0); held = ctx.shot ? p.speed || 0 : 0; auto?.stop(); if (ctx.shot && held) { view.foot = 0; } settle = 2; cam.snap(); fill(); };
  const fill = () => { p.pos.set(ride.x, ride.y, ride.z); p.heading = ride.h; p.speed = ride.v; p.kmh = Math.abs(ride.v) * 3.6; p.distance = ride.dist; p.road = ride.road; p.roadName = ctx.world.roadName(ride.road); p.onRoad = ride.onRoad; p.surface = ride.surface; p.grade = ride.slope; p.lean = ride.lean; p.cadence = view.cad || 0; p.pedalling = !spec?.motor && inp.gas > .05 && ride.v > .1; p.motor = spec?.motor ? ride.power : 0; p.braking = inp.brake > .1 && ride.v > .5; p.view = cam.view; p.turn = auto?.turn || null; if (ride.road !== road) { road = ride.road; ctx.emit('road', road); } };
  dress(); ride.place(p.pos.x, p.pos.z, p.heading, 0); fill(); ctx.on('teleport', teleport);
  ctx.on('mode', ({ mode, was }) => { if (mode === 'ride' && was !== 'pause' && was !== 'loading') { if (ctx.ui) cam.snap(); else cam.glide(); }   /* the interface has its own glide */ if (mode === 'map' || mode === 'intro') ride.v = 0; });
  return {
    bikes: BIKE_INFO, outfits: OUTFITS, views: VIEWS, ride, view, cam, act, setView(v) { while (VIEWS.includes(v) && cam.view !== v) cam.cycle(); }, get auto() { return auto; },
    update(dt) {
      dress(); bellT -= dt; input.sync(); const on = ctx.mode === 'ride'; if (settle > 0 && (on || ctx.shot)) { settle -= dt; if (ride.unwall()) cam.snap(); }   /* the walls around a new place arrive a moment later */
      if (ctx.shot) { // still pictures: hold the pose; wheels and legs keep turning when a speed was given
        Object.assign(inp, zero); ride.v = held; inp.gas = held > 0 ? 1 : 0; ride._look(); ride._ground(dt || .016); ride.dist += held * dt; ride.slope = ride.grade; ride.bumpT = 0; ride.wob = 0;
      } else if (on) {
        input.read(dt, hand); if (ctx.autoRide) { auto ||= new Auto(ctx, walls); Object.assign(inp, zero); auto.drive(dt, ride, spec, inp, hand); } else { if (auto?.plan) auto.stop(); Object.assign(inp, hand); inp.limit = 1; if (hand.back) { inp.brake = ride.v > .05 ? hand.brake : 0; } } ride.step(dt, inp, spec);
      } else { Object.assign(inp, zero); if (ctx.mode !== 'photo') { ride.k *= .9; ride.lean *= .9; } }
      const live = on || ctx.shot; Object.assign(ctx.input, { steer: inp.steer, gas: inp.gas, brake: inp.brake, sprint: inp.sprint }); if (ctx.mode !== 'photo' && ctx.mode !== 'pause') view.update(dt, ride, { gas: inp.gas, sprint: inp.sprint, brake: inp.brake, first: live && cam.view === 'first' && !ctx.fixedCam, calm: cam.still.matches, moving: on }); if (ctx.mode === 'photo' && view.rig.on.head.visible === false) { view.rig.on.head.visible = true; if (view.rig.on.hat) view.rig.on.hat.visible = true; }
      fill(); if ((on || ctx.mode === 'pause') && !ctx.fixedCam) cam.update(dt, ride, view, look); else look.dx = look.dy = look.zoom = 0;
    },
  };
}
