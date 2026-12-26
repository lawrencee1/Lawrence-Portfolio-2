# Ronda: build contract

**Ronda** (Indonesian: the neighbourhood night watch) is a dispatch game for the browser.
It is past bedtime and some kids in a hillside town are still up. The night watch are the household
things kids mistake for monsters in the dark: a curtain, a fan, an umbrella. Send the one whose
fright fits that kid's fear. **Just enough** fright and the kid dives under the blanket and falls
asleep. Too little and they giggle and stay up. Too much and they wail and wake the house next door.

No story, no cutscenes. One night is about 3 minutes. Seven nights, then an endless Long Night.

## Hard rules
- Everything is original: names, creatures, shapes, words, town, sounds. Do not borrow a character,
  prop, layout, palette or line from any film, show or other game. In particular: no isometric city
  map, no row of portrait cards, no five-sided stat radar, no closet doors, no scream collecting,
  no fur-with-horns, no single-eyed ball creature.
- Gentle. Kids are never hurt, touched, mocked or in danger. A fright is a "boo" and a dive under the blanket.
- Copy: English, short, dry and warm. No em-dashes, no hype, no exclamation marks except a monster's own noise.
  Indonesian names get a one-word gloss. No brand names, no real people.
- Plain ES modules, no build step, no dependencies, no outside requests. Relative paths. Works in Node 20 for pure modules.
- Every animation has a still version when `reduced` is true.
- Edit only the files you own. Do not commit, push or touch git. Do not start servers on port 8123 (the lead uses it).

## Look: a three-ink screen print of a bright blue night
Flat cut shapes, like a lino cut or a screen-printed picture book. **No outlines, no gradients, no blur, no glow
filters, no drop shadows.** Shapes meet edge to edge. Detail is knocked out in a lighter or darker ink. Curves are
slightly uneven, as if cut with a knife. The night is a saturated cobalt, not black. Tokens (use only these):

| token | hex | use |
| --- | --- | --- |
| ink | #141a4f | darkest, pupils, text |
| night2 | #1b2880 | dark hills, shade |
| night | #2436a8 | sky, main night |
| far | #4c63cf | distance, mid shade |
| haze | #9fb2f0 | light shade, mist |
| moon | #fbf1cf | moon, paper white, eyes, teeth |
| slip | #ffd3cf | pink carbon paper, UI slips |
| rose | #ff9fa6 | cheeks, tongues, warm light shade |
| lamp | #ffc21a | lit windows, lamplight |
| roof | #e8472b | roofs, main accent |
| roof2 | #b32f2a | roof shade |
| leaf | #127a55 | plants |
| leaf2 | #0c5a4a | plant shade |

Fonts: Londrina Solid (names, headings, buttons), Gantari (text).

## Fears (the five abilities)
`FEARS = ['dark','crawl','noise','stare','huge']`: the dark, crawly things, odd noises, being stared at, very big things.

## The watch (8)
Skills 0 to 5 in FEARS order. `pace` 1 is normal, higher is faster.

| id | name (gloss) | skills | pace | trick |
| --- | --- | --- | --- | --- |
| gorden | Gorden (curtain) | 4 0 1 1 2 | 0.9 | Muffle: a wail at its job stays indoors, no neighbour wakes |
| remah | Remah (crumbs) | 1 4 1 0 0 | 1.2 | Splits up: can be out on two jobs at once |
| kipas | Kipas (fan) | 0 0 4 2 1 | 1.0 | White noise: while it is out, waiting kids wait 30% longer |
| potret | Potret (portrait) | 1 0 0 4 1 | 1.0 | Reads faces: from the bench, spend 1 candle to show every hidden fear on a call |
| payung | Payung (umbrella) | 2 0 0 1 5 | 1.3 | Half open: you choose half or full fright when you send it |
| bantal | Bantal (pillow) | 2 1 1 0 0 | 0.8 | Soft landing: a wail that is only a little too much counts as just enough |
| laci | Laci (drawers) | 1 1 2 1 2 | 0.7 | Borrows: takes its partner's best skill for the job |
| akar | Akar (pot plant) | 1 3 0 0 3 | 0.8 | Straight on: can be sent again from the road, without going back to the post |

What they look like (all standing household things that got up; each silhouette must read at 48 px):
- **gorden**: a floor-length roof-red curtain on a crooked rail, too many small bare feet under the hem, two moon eyes in a gap between the folds.
- **remah**: a marching heap of biscuit crumbs and ants under a tilted tea cosy, no fixed shape, several small eyes at different heights.
- **kipas**: a standing fan with a wide round cage face, blades as a spinning grin, three splayed bird toes as a base, cable for a tail. Turns its head side to side.
- **potret**: a stern painted portrait in a heavy carved frame, on two short legs, arms akimbo; only the eyes move, and they follow you.
- **payung**: a closed umbrella on one hooked leg, thin and shy; opens into something enormous with rib-fingers.
- **bantal**: a plump striped pillow with button eyes, a stitched mouth, stubby feet, two corners as ears, a leaking feather.
- **laci**: a squat chest of drawers on lion feet, each drawer a mouth or an arm, a sock for a tongue.
- **akar**: a cracked terracotta pot with a tangle of root legs and big split leaves for hands and hair.

## Numbers (starting values, the rules owner tunes them)
- A call has `fears` (weights that add up to 3), `known` (which of them the slip shows), `nerve` 1 to 3, `patience` seconds.
- Team skill per fear = best + half of each other member's, capped at 5. Fright = sum(weight x team skill) / 3 x 20, so 0 to 100.
- Just-enough band by nerve: 1 jumpy 30-55, 2 steady 45-72, 3 fearless 62-90. Under it is a giggle, over it a wail.
- Spread around the fright: 8, plus 4 per candle already burnt, minus 3 for a pair in step, plus 5 for a pair that bickers.
- Each monster has 3 candles. A job burns 1. Resting on the bench relights 1 every 14 s. At 0 it cannot go.
- A giggle keeps the kid up (the call reopens once with less patience, then they are simply up). A wail puts nobody
  to sleep and, unless muffled, starts a call next door. Patience running out: that kid stays up.
- Night score = asleep / kids seen. Three moons at 85%, two at 65%, one at 40%. The next night always opens.
- Just-enough jobs earn practice. After a night, spend practice on +1 to a skill (max 5) or a 4th candle.

## Files and owners

### Rules owner: `js/rules.js`, `js/content.js`, `js/state.js`, `tests/*.test.mjs`, `tests/sim.mjs`
Pure, no DOM, deterministic from a seed.
```js
// content.js
export const FEARS        // [{id,name,short}]  name: 'The dark', short: 'Dark'
export const MONSTERS     // [{id,name,gloss,skills:[5],pace,trick:{name,text},line}]  line: one dry sentence about it
export const PAIRS        // [{a,b,kind:'step'|'bicker',text}]
export const HOUSES       // 14: [{id:'h1'..'h14', name:'14 Mango Steps', travel: seconds one way at pace 1 (4..13), next:[neighbour ids]}]
export const NIGHTS       // 7: [{n,title,crew:[ids],newcomer?,tip,...schedule parameters}]
export const CALLS        // 60+ hand-written cases: {id,kid:{name,age},clue,fears:{dark:2,noise:1},nerve,min (first night it may appear),slots:1|2,twist?}
// clue: one or two short sentences that let a careful reader work out the fears WITHOUT naming them.
// twist (about 1 in 3): {text, options:[{label, fear, need}]} 2 or 3 options, decided on arrival.
// asleepLines/giggleLines/wailLines: short result lines, some per monster: RESULT = {sleep:[..],giggle:[..],wail:[..],by:{gorden:{sleep:[..]}}}

// rules.js
export function forecast({call, team:[{id,skills,burnt}], half, seen}) // -> {lo,hi,mid,band:[a,b],chance:{giggle,sleep,wail},unknown:number}
// forecast only uses what the player can know: hidden fears widen lo..hi. `seen` = array of fears revealed.
export function createNight({n, crew:[{id,skills,candles}], seed}) // -> night
night.t, night.length, night.over         // seconds; over when time is up AND every open call is settled
night.calls   // live calls [{id,houseId,case,seen:[fears],known,band,status:'waiting'|'coming'|'twist'|'done',left01,team,half,reopened}]
night.crew    // [{id,name,skills,candles,max,relight01,places:[{callId,houseId,phase:'out'|'there'|'back',t01}],free:boolean}]
night.step(dt)                      // -> events
night.canSend(callId, ids)          // -> {ok, why}   why is a short sentence for the player
night.send(callId, ids, {half})     // -> events
night.read(callId)                  // potret's trick -> events, {ok,why} via canRead(callId)
night.choose(callId, optionIndex)   // answer a twist
night.optionOdds(callId, i)         // -> 'likely'|'even'|'unlikely'
night.score()                       // -> {asleep,up,wails,seen,share,moons,practice}
// events: {type:'call'|'left'|'arrive'|'twist'|'result'|'giveup'|'back'|'woken'|'over', callId, houseId, team, outcome:'sleep'|'giggle'|'wail', fright, band, line}
// createNight({n:8,...}) is the endless Long Night: it gets busier until 5 kids are up, then it is over.

// state.js  (storage is injected so tests can fake it; never throws; survives broken or old saves)
export function loadSave(storage) / saveSave(storage, save) / freshSave()
export function crewFor(save, n) / applyNight(save, n, score) / spend(save, monsterId, 'dark'|...|'candle') -> {ok,why,save}
```
While a twist waits for an answer the lead pauses the clock, so do not time it out.

### Monster artist: `js/art/monsters.js`, `dev-monsters.html`
```js
export function createMonster(id, {reduced}) // -> {el: SVGSVGElement viewBox "0 0 200 200", feet at y=192, centred on x=100, facing right,
//   pose(name): 'sit' (on a bench: bottom at y=192, relaxed), 'idle', 'walk', 'boo' (its big fright), 'half' (payung only), 'tired', 'asleep',
//   flip(bool) face left, lookAt(dx,dy) -1..1 pupils follow, destroy()}
```
Poses move with CSS animation or WAAPI, no per-frame JS from outside. Up to 14 copies may be on screen, so keep each under 60 nodes.
`payung` in `boo` may fill the whole viewBox. IDs inside SVG must be unique per copy.

### Town artist: `js/art/town.js`, `dev-town.html`
A hillside town seen straight on, like a stage set: terraces, crooked stairs, tin and tile roofs, laundry, water tanks, palms and
frangipani, a small pier at the bottom. The watch post (an open bamboo hut on stilts with a wooden slit drum) sits low and to one side.
Stairs and lanes link the post to every house, and the monsters walk them. The sky tells the time: stepped flat bands that change from
late evening through deep night to first light, while the moon crosses.
```js
export function createTown(host, {houses /* HOUSES */, reduced, onPick(houseId)}) // -> {
//   setLayout('wide'|'tall')   // wide: viewBox 1600x900 for desktop. tall: 900x1000 for phones held upright. Same 14 houses, both hand-placed.
//   setTime(t01), 
//   setHouse(houseId, {state:'dark'|'waiting'|'coming'|'there'|'asleep'|'up'|'woken', left01, picked:boolean})
//     // waiting: window lit in lamp yellow, kid's silhouette moving, a speech-slip marker with a patience ring that empties, big enough to tap (44 px min on a 390 px wide phone)
//   walker(key, monsterEl) -> {place(houseId, t01, back:boolean), remove()}  // t01 0 at the post, 1 at the door; walks the lanes, flips by direction
//   anchor(houseId) -> {x,y} client pixels of the window, knock() // the drum shakes, destroy() }
```
Houses are real `<button>`-like targets: role=button, tabindex=0, aria-label set through setHouse's optional `label`, Enter and Space work,
visible focus. Only waiting/twist houses are focusable. The scene must leave the lowest 12% calm: the bench sits over it.

### Room and sound artist: `js/art/room.js`, `js/audio.js`, `dev-room.html`
```js
export function createRoom(host, {houseId, kidSeed, reduced}) // -> {
//   el (SVG viewBox 0 0 480 270, a kid's bedroom seen straight on at night, varied by houseId: bed, window, shelf, toys, rug, mosquito net),
//   kid('up'|'peek'|'shiver'|'asleep'|'giggle'|'wail'), // kid in or on the bed; wail is loud and funny, not sad. asleep: tucked in, breathing
//   enter(monsterEl, slot 0|1|2), // places a monster's svg on the floor on the right side, sized to the room
//   light('lamp'|'dark'|'torch'), destroy() }
// kids vary by kidSeed: hair, skin, pyjamas, a night cap or a bun. Drawn in the same flat cut shapes and the same tokens (skin tones: #8a4b2f #b56a42 #d9935f #f0bd8c allowed here).

export function createAudio() // -> {unlock(), mute(bool), muted, night(on), t(t01), play(name), boo(monsterId)}
// WebAudio synthesis only, no files. play: 'knock' (wooden slit drum, the call signal: tok-tok, tok-tok-tok), 'pick','send','door','sleep','giggle','wail','relight','twist','moon','over'.
// night(on): soft crickets, a far gecko now and then, and a slow original bed of plucked bamboo-like notes. Quiet. Never harsh.
```

### Lead: `index.html`, `style.css`, `js/main.js`, everything else
The bench (the crew sitting along the bottom edge as themselves), the pink slips, the fright dial, twists, results, practice, saving, help.
