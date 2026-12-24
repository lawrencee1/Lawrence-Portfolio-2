# Iron Echo: module contract

A browser boxing game. A webcam tracks the player's body and their robot copies it live, 1:1.
Plain ES modules, **no build step, no CDN, no network calls**. Everything runs on the player's
device and the camera picture never leaves it.

## Originality (hard rule)
Everything is original: names, robot shapes, arena, story, UI, sound, music. Never reference,
imitate or name any film, game or toy robot. Setting: **the Breakwater League**, where retired
harbour machines box on a floating barge at night in a storm. Ring = barge deck roped with mooring
line between bollards; stands = stacked containers; light = crane floodlights, a lighthouse sweep,
signal lamps; sea, rain, wet steel all around.
Fighters (id, name): `halyard` "Halyard" (the player's: ex buoy tender, sea-green paint with cream
stripes, a ship's lantern for a head: stepped brass, vented flat cap, ONE amber ribbed lens, red and green side lights; rope-wrapped forearms, rubber
dock-fender gloves). `bollard` "Bollard" (squat cast iron, black and yellow chevrons, mushroom-cap
head, slow and heavy). `tern` "Tern" (tall, thin, white and signal red, semaphore-arm shoulders, swept
wedge head, fast). `dredge` "Mother Dredge" (final boss: huge, rust red, digger-bucket shoulders, a
pressure-gauge face, chains).
Copy: plain, short English, no em-dashes, no hype.

## Files and owners
| File | Role |
|---|---|
| `js/pose.js` (done, do not edit) | `makePose, copyPose, blendPose, slerpDir`: the BodyPose shape |
| `js/track/solver.js`, `js/track/filter.js` | landmarks to BodyPose: calibration, depth, filtering, prediction |
| `js/track/lift.js`, `js/track/lift-weights.js` | small learned network: how far each elbow and wrist is in front of the shoulder, and how far the chest is turned |
| `js/track/moves.js` | makes a small lean bigger and turns a pivot of the shoulders into a slip (camera players only) |
| `js/track/tracker.js`, `js/track/pose-worker.js`, `js/track/overlay.js` | webcam, inference worker, self-view overlay |
| `js/track/virtual.js` | keyboard and mouse BodyPose source |
| `js/robots/rig.js` | skeleton, applies a BodyPose, planted feet, hit reactions, volumes, falls |
| `js/robots/designs.js` | the four robots' meshes and materials |
| `js/stage/stage.js`, `js/stage/arena.js` | renderer, post effects, adaptive resolution, lights, the barge, sea, rain, crowd |
| `js/stage/fx.js`, `js/stage/camera.js`, `js/audio.js` | sparks and steam, camera rig, all sound (synthesised) |
| `js/fight/defence.js` | what the player does to not get hit: which gloves are up, is the head off its usual place |
| `js/fight/openings.js` | what a mistake leaves open and which punch belongs there; the tip between rounds |
| `js/fight/combat.js`, `js/fight/ai.js`, `js/fight/roster.js` | hits, damage, rounds, opponent brains |
| `index.html`, `styles.css`, `js/ui.js` | page, menus, HUD |
| `js/main.js` | integration (written last by the lead) |

Three.js r188 and the extras are one file: `vendor/three/three.bundle.min.js`. Import it by relative
path (`import * as THREE from '../../vendor/three/three.bundle.min.js'`). It also exports
EffectComposer, RenderPass, ShaderPass, UnrealBloomPass, SMAAPass, OutputPass, RoomEnvironment,
RoundedBoxGeometry, BufferGeometryUtils. It loads in Node too, so pure logic can be tested with `node --test`.

## Frames and units
World: metres, +Y up, deck surface at y = 0. The player's robot starts at z > 0 facing -Z; the opponent
at z < 0 facing +Z (group.rotation.y = PI). FACING FRAME of any fighter: +x own right, +y up, -z forward.
BodyPose directions are absolute in that frame (see `js/pose.js`), distances in human metres.
`t` is always `performance.now()` milliseconds; `dt` is seconds, already clamped to 0.05.
No allocations in per-frame code paths. No `Date.now`.

## Tracking
MediaPipe PoseLandmarker, already proven here in a module worker with
`{wasmLoaderPath, wasmBinaryPath}` (files in `vendor/mediapipe/`) and `pose_full.task` / `pose_lite.task`.
33 landmarks: 0 nose, 7/8 ears L/R, 11/12 shoulders, 13/14 elbows, 15/16 wrists, 17/18 pinky, 19/20 index,
21/22 thumb, 23/24 hips, 25/26 knees, 27/28 ankles, 31/32 toes (L first = the PERSON's left).
World landmarks: metres, origin mid-hip, +x image right, +y DOWN, z smaller = closer to the camera.
The person faces the camera, so **facing = (-x, -y, z)**. The robot is seen from behind, so the player's right
hand is the robot's right hand on the right of the screen. Never flip twice.
Raw frame message, worker to main:
`{type:'pose', t, inferMs, world: Float32Array(33*4) | null, image: Float32Array(33*4) | null}` with x,y,z,visibility per
landmark (image x,y are 0..1 of the unmirrored picture); `t` = capture time in main-thread performance.now().

```js
// solver.js
class PoseSolver {
  push(frame, aspect)           // one raw frame (above). aspect = video width / height
  sample(now, out)              // writes the filtered, latency-compensated BodyPose for time `now` into out, returns out
  beginCalibration()            // restarts: step 'wide' (arms straight out to the sides) then 'guard' (fists up), then 'done'
  get calibration()             // {step:'none'|'wide'|'guard'|'done', progress:0..1, hint:string}
  get status()                  // {tracking:boolean, quality:0..1, hint:string|null, legsVisible:boolean, ageMs}
  options = {smoothing:0..1 (default .35), predictMs:number (default 45)}
  exportCalibration() / importCalibration(obj)   // plain JSON for localStorage
}
// tracker.js
class Tracker {
  constructor({video, onFrame, onState})          // onFrame(frame, aspect); onState({state, message})
  async start({deviceId, model:'auto'|'full'|'lite'})  // states: 'loading'|'asking'|'running'|'error' (message is user-ready text)
  stop(); async listCameras(); get stats()        // {fps, inferMs, latencyMs, delegate, model}
}
// overlay.js
// lift.js, used inside the solver once calibration is done. Its weights were trained on drawn people, so the inputs are only angles and
// lengths in the player's own arm lengths, never pixels of a picture. It also gives where the fist goes in the next 40 and 80 ms; the solver shows that for an arm on its way out.
// moves.js
class Moves { clear(); apply(pose) }              // after every solver.sample(); safe to call several times for the same moment
drawOverlay(canvas, video, frame, {mirrored:true, quality})   // self-view with skeleton, called each time a frame lands
// virtual.js
class VirtualSource { constructor(el); update(dt); sample(now, out); dispose() }  // same sample() signature as the solver
```

## Robots
Bones are `THREE.Object3D`s made by the rig. Rest orientation of every bone = facing frame axes.
`root` (on the deck, moves with steps) > `pelvis` (origin pelvis centre) > `chest` (origin waist, grows +Y to `torsoLen`)
> `neck` > `head` (origin base of head, grows +Y). `chest` > `shoulderL/R` (origin shoulder joint, a pad carrier that follows part of
the arm lift) and `upperL/R` (origin shoulder joint, limb runs along local -Y for `upperArm`) > `foreL/R` (origin elbow, along -Y for
`foreArm`) > `gloveL/R` (origin wrist, along -Y; knuckles at -Y). `pelvis` > `thighL/R` (-Y for `thigh`) > `shinL/R` (-Y for `shin`)
> `footL/R` (origin ankle, sole at y = -ankleH, toes to -Z). Local -Z is the FRONT of every bone; elbows flex toward local -Z,
knees toward local +Z. L is the robot's own left = -X.
```js
// designs.js
export const DESIGNS = { halyard, bollard, tern, dredge }
// each: { id, name, dims, build(bones, dims) }
// dims in world metres of that robot: {hipW, shoulderW, shoulderY, torsoLen, neckLen, headR, upperArm, foreArm, gloveLen, gloveR,
//        thigh, shin, footLen, ankleH, armR, chestR}; overall heights: halyard 2.6, bollard 2.3, tern 2.85, dredge 3.2
// build() adds meshes to bones and returns { update(dt, state), setDamage(level0to1), dispose() }
//   state = {effort:0..1, hurt:0..1, powered:0..1, t}: drives lamp glow, vents, gauges, dangling parts
// rig.js
class Robot {
  constructor(design)           // .group (add to scene), .design, .bones, .scale = robot height / 1.75
  applyPose(pose, dt)           // limb bones end up parallel to the pose's directions; additive hit springs on top
  volumes                       // world space, refreshed by applyPose, objects reused:
                                // {head:{c,r}, chest:{c,r}, belly:{c,r}, fistL:{c,r,v,ext}, fistR:{...}, foreL:{a,b,r}, foreR:{a,b,r}}
                                // c,a,b,v are Vector3; v = fist velocity in m/s relative to the robot's own chest; ext = arm extension 0..1
  react(part, dir, strength)    // hit reaction: part 'head'|'chest'|'belly'|'arms', dir world Vector3, strength 0..1
  setDamage(level); setPower(level)
  fall(dir) ; rise(progress0to1) ; get down()     // knockdown: ragdoll-like authored fall, then rise as progress goes to 1
  dispose()
}
```

## Fight
Pure logic with no DOM and no rendering, testable in Node.
```js
// combat.js
class Fight {
  constructor({player:Robot, foe:Robot, foeId, roundSeconds=75, rounds=3, assist=1, practice=false, camera=false})
  update(dt, now, playerPose)   // runs the brain, moves both groups (spacing, facing), calls applyPose on both robots,
                                // resolves contacts. Returns an array of events (reused, emptied each call)
  state                         // {phase:'intro'|'fighting'|'down'|'rest'|'over', round, clock, count, riseProgress, combo,
                                //  player:{health,steam,guard}, foe:{health,steam,guard}, winner:null|'player'|'foe', score, stats}
  startRound(); useCamera(on)
}
// camera: true gives a player in front of a webcam rules their body can follow: longer warnings, opponents that aim at the place the
// player usually stands, a raised guard that stops every punch (state.player.wall, for steam and a little chip damage), and a dodge that
// beats a punch (state.player.evading: '' | 'left' | 'right' | 'down' | 'back'). Ducking does not beat an uppercut or a body shot.
// state.player.hands = [L, R]: which gloves are up. Keyboard fights keep the old rules.
// defence.js: class Defence { update(dt, robot, pose, busy); hands, wall, evading, evade, guard, clear() }  used by Fight, Mirror and the warm-up
// events: {type, ...}: 'swing' {who, hand, speed} | 'hit' {who, target, part, punch:'jab'|'cross'|'hook'|'uppercut'|'body', strength, point, dir, heavy}
//  | 'block' {who, target, strength, point, dir} | 'dodge' {who, how: 'left'|'right'|'down'|'back'|undefined} | 'telegraph' {who:'foe', punch, hand, ms} | 'down' {who} | 'count' {n} | 'up' {who}
//  | 'bell' {start} | 'round' {n} | 'over' {winner, how:'knockout'|'points'}      who = the attacker, 'player'|'foe'
//  | 'winded' {who}            // ran out of steam: guard is weak until it builds up again
//  | 'cancel' {hand}         // the opponent dropped the punch it was warning of: take the sign away
//  | 'hurt' {who, hurt, ms} | 'steady' {who}      // a fighter wobbles, and has recovered. hurt = who it is
//  | 'strain' {who} | 'read' {hand, punch} | 'slowed' {who}     // tired arms from blocking; the opponent expects your next punch; its legs are gone
// 'hit' also has tag: 'perfect' | 'counter' | 'caught' | 'early' | 'weak' | ... and 'block' has worn (the guard is up but out of steam)
// state.foe.gap = null | {side, hand:'L'|'R', target:'head'|'body', punch, why:'dodge'|'hurt'|'block'|'body'|'jab'|'high'|'tired', left:1..0}
//   sides and hands are the PLAYER's. ui.hud shows it as the amber strike sign.
// state.foe.look = '' | 'hurt' | 'tired' | 'open' | 'covering' | 'slowed'; state.player.hurt 0..1, state.player.worn; state.advice = {key, text} at rest
// The player's fists are read on the real clock, not the slowed one, and at 60 Hz or finer: main.js gives the fight two or three
// steps per picture on a slow screen. The `proven` rules in combat.js (life, hook, sweep, again) apply to the player only: they
// keep camera flicker and gloves carried round by a turning body from counting as punches.
// ai.js: class Brain { constructor(foeId, rng); update(dt, view, out) }  writes a BodyPose
// roster.js: export const ROSTER = [{id, name, title, line, stats:{power,speed,armour,reach,temper}, ...tuning}] in ladder order
```
Getting up after a knockdown: the player pumps both fists overhead, `riseProgress` grows with real movement.

## Stage
```js
class Stage { constructor(canvas); scene; camera; renderer; render(dt); resize(); setQuality('auto'|'low'|'medium'|'high'); get info() ;
              slowmo(scale, seconds); get timeScale() }
class Arena { constructor(stage); update(dt, t, {excitement:0..1}); flash(strength) }     // flash = lightning or flashbulbs
class Fx { constructor(scene); sparks(point, dir, strength); steam(point, dir, strength); shock(point, strength); oil(point, dir); update(dt); clear() }
class CameraRig { constructor(camera); mode = 'title'|'mirror'|'fight'|'down'|'victory'; update(dt, {player:Robot, foe:Robot|null}); impact(e); shake(amount); punchIn(amount); view = 'behind'|'first'; inside }   // `view` is read live and only counts in mode 'fight': 'first' looks out of the player's own robot. `inside` is true while it does; main.js passes it on as `fx.close`, which softens flashes near the lens. While inside, the rig calls the player robot's `lookOut(on)`, `shoulderAt(side, out)` and `drawArm(side, open, shift)`: they change what is drawn, never `volumes`.
// impact(e) takes a 'hit', 'block' or 'down' event and does both
class AudioEngine { async unlock(); play(name, {strength=1, pan=0}); music(name|null); set volume(v); set muted(b); update(dt, {excitement, danger}) }
// play names: 'jab','heavy','block','whoosh','servo','step','bell','count','fall','steam','thunder','horn','click','confirm','cheer','calibrated'
// music names: 'title','fight','final','rest'
```

## UI
```js
class UI {
  constructor(root, handlers)   // handlers: onCamera(), onKeyboard(), onMode('league'|'practice'|'mirror', foeId), onRecalibrate(), onSkipCalibration(),
                                //  onPause(), onResume(), onQuit(), onNext(), onRetry(), onSetting(key, value), onReady(), onPress()
  show(screen, data)            // 'title'|'loading'|'camera'|'calibrate'|'move'|'ladder'|'versus'|'fight'|'rest'|'result'|'pause'|'error'
  hud(state)                    // Fight.state plus names, every frame; only touches the DOM on change
  tracking({state, quality, fps, latencyMs, hint, legsVisible}); calibration({step, progress, hint})
  callout(text, kind)           // 'hit'|'heavy'|'block'|'dodge'|'warn'|'big'
  telegraph(hand, ms, punch)    // which side the punch comes from, what it is and what helps against it
  defence(d, flip)              // the two gloves, 'Guard up' and lit edges, every frame with the camera. d = state.player or a Defence
  telegraphOff(hand)            // the opponent dropped that punch
  guarded()                     // the guard has just stopped a punch: the sign jumps and the edges flash
  countdown(n)                  // big number on the current screen, 0 hides it
  tried(i)                      // ticks one of the five moves to try on the 'move' screen
  quiet()                       // clears every passing sign
  sceneReady()                  // the 3D picture is up
  settings                      // {quality, smoothing, volume, music, model, camera, assist, view}, saved in localStorage
  pip                           // <canvas> the overlay is drawn into
}
```

## Budgets
60 fps on an ordinary laptop while inference also uses the GPU: under 250 draw calls and 350k triangles in a fight,
one shadow-casting light, no per-frame garbage. Works at 1280x720 and up, readable at 390 px wide. Respect
`prefers-reduced-motion` (less shake, no flashes).

## Privacy
Nothing leaves the page: `pose-worker.js` refuses requests to other addresses (the MediaPipe library tries to report usage counts)
and the `Content-Security-Policy` in the repo's `vercel.json` says the same. After changing an inline script in `index.html`,
run `tests/page.test.mjs`: it prints the new hash for that header.
