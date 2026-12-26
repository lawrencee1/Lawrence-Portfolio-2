# Too Much Stuff

You ride a scooter. Everybody adds one more thing to it. How far can you carry it all before it tips over?
A test of the main loop for a YouTube Playables game. Plain ES modules, three.js in `vendor/`, everything else drawn and sounded in code.

Play: https://lawrencenathan.vercel.app/stuff

## How it plays

One goal: **build it higher than last time before it tips over.** Height is the score, the record (PR) and the money.

- Drag to steer. The whole tower leans like a broom on your hand (`B` in `js/rules.js`). Inside the tipping point it comes back by itself.
  Past it, it goes over slowly, time slows down: **ride under it and you save it.** Only new ground under the lean counts, so shaking your
  finger does nothing. The later the save, the more people and things fly on.
- **You grab things at the very edge of the road** (`REACH`). People stand there in lines, bigger things stand left and right. Each catch pushes
  the tower back towards the middle, so greed fights balance. Nothing on the screen explains this and nothing should have to.
- **Things get bigger the higher you are** (`growth`), so a tower can reach the clouds (42 m), space (100 m), the moon (240 m) and further. It is
  drawn smaller than it is (`drawn`), so the road stays in view. A taller tower swings slower and heavier.
- Your record hangs in the sky as a dashed line. The game takes a picture of the tower while it stands; the best one is the poster on the card.
- Lost things lie where you fell, up to three piles. They all come back at one size: a boost, not a jackpot.
- Every metre brings a visitor. Visitors open new things (`UNLOCKS` in `js/stuff.js`). So every ride pays, and a taller one pays more.
- On the first ride the tower hangs and waits until you have found out how to save it (`lesson`).
- The water: hold still while you fly and a tower of any height lands safely.
- Six places with their own dangers, then round again. The further from home, the faster it tips.

## Files

| File | What it does |
| --- | --- |
| `js/rules.js` | The ride without a screen: steering, the lean, crashes, piles, what each thing does. `TUNE` and `pace` hold the feel |
| `js/route.js` | Rolls a new road for every ride. `D` lists the dangers, `MENU` which place has which |
| `js/stuff.js`, `js/words.js` | The things, vehicles and unlocks; the words (English and Indonesian) |
| `js/save.js`, `js/card.js` | What stays between rides; the card with the poster of your best tower |
| `js/view/` | `kit.js` shapes, outlines and the bending world, `models.js` everything you see, `world.js` road, sky and rain, `show.js` camera, tower, crash, the way up to space, the record line and the photo |
| `js/main.js`, `js/sound.js` | Finger, messages, the order of things, and music that gains a player for every two things |
| `js/platform.js`, `js/web.js` | YouTube, and the stand-in for ordinary pages |
| `tests/driver.mjs` | A test driver. Shows how far careful, normal and clumsy players get, and what twelve rides in a row look like |

```bash
node --test demos/too-much-stuff/tests/*.test.mjs
node demos/too-much-stuff/tests/driver.mjs
```

`?dev` puts `tms` on the window, `?lang=id` changes the language. Old saves must keep working (`read` in `js/save.js`).
