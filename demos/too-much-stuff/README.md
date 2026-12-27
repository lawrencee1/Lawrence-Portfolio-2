# Too Much Stuff

You ride a scooter. Everybody adds one more thing to it. How far can you carry it all before it tips over?
A test of the main loop for a YouTube Playables game. Plain ES modules, three.js in `vendor/`, everything else drawn and sounded in code.

Play: https://lawrencenathan.vercel.app/stuff

## How it plays

- Drag to steer. The whole tower leans like a broom on your hand (`B` in `js/rules.js`). Inside the tipping point it comes back by itself.
  Past it, it goes over slowly, time slows down and an arrow shows the way: **ride under it and you save it.** The later the save, the more
  people jump on (1, 2 or 5). Every caught thing shoves the tower, so there is always something to balance.
- **You grab things at the edge of the road** (`REACH`), on either side. People stand there in lines, often with a pothole between them, so greed
  means swerving. Most dangers wait on the side you have just gone out to (`here` in `js/route.js`).
- **At every stop you choose between help and something bigger or wilder** (`WILD` in `js/stuff.js`). The cards name both and say what they do. In
  the middle of the road both stay grey and you get nothing.
- **Each thing has its own job.** Only Granny, the bathtub, the hens, the UFO, the monkey, the black hole and the elephant keep the tower up.
- **Who helps against the road works once and then rests** (`REST` in `js/rules.js`): it slumps and a Z floats over it. Balloons float over three
  holes and are gone. So potholes, walls and traffic stay dangerous. A real crash costs about one thing in seven, and at least two or three.
- **Why you come back** (`js/rewards.js`), without any clock. The more you carry a thing, the more stars it gets (3, 9, 22 times): it grows, holds
  better and rests shorter. Playing well earns skins, each for one clear goal; the newest goes on by itself and the end card always shows the one
  you are closest to. The garage (`js/garage.js`, paint in `js/view/skins.js`) is where you choose a skin and a vehicle and look at your things.
- On the very first ride the tower hangs and waits until you have found out how to save it (`lesson`).
- The water: hold still while you fly and a tower of any height lands safely. Land while leaning and the lean gets a shove.
- A crash knocks things off the top and shakes the rest. **If the tower tips over, the ride is over.**
- **What you lost lies where you fell.** Reach it on your next ride and it all jumps back on. Up to three piles wait on the road.
- After every 340 metres a new place begins, with a choice. Left: build a village here, people aboard times the number of the place.
  Right: ride on for more, and risk it all.
- People on your island open new things to carry and new vehicles (`UNLOCKS` in `js/stuff.js`). Your villages stand beside the road
  on later rides, and the people there throw you extra things.
- Six places with their own dangers: home, rice fields, town, coast, mountain, night city. Then round again, faster.

## Files

| File | What it does |
| --- | --- |
| `js/rules.js` | The ride without a screen: steering, the lean, crashes, piles, forks, what each thing does. `TUNE` and `pace` hold the feel |
| `js/route.js` | Rolls a new road for every ride. `D` lists the dangers, `MENU` which place has which |
| `js/stuff.js`, `js/words.js` | The things, vehicles and unlocks; the words (English and Indonesian) |
| `js/save.js`, `js/card.js` | What stays between rides; the card with the island map |
| `js/view/` | `kit.js` shapes, outlines and the bending world, `models.js` everything you see, `world.js` road, sky and rain, `show.js` camera, tower, crash and village |
| `js/main.js`, `js/sound.js` | Finger, messages, the order of things, and music that gains a player for every two things |
| `js/platform.js`, `js/web.js` | YouTube, and the stand-in for ordinary pages |
| `tests/driver.mjs` | A test driver. Shows how far careful, normal and clumsy players get, and what twelve rides in a row look like |

```bash
node --test demos/too-much-stuff/tests/*.test.mjs
node demos/too-much-stuff/tests/driver.mjs
```

`?dev` puts `tms` on the window, `?lang=id` changes the language. Old saves must keep working (`read` in `js/save.js`).

## For YouTube

`node tools/pack.mjs` writes `upload/too-much-stuff-youtube.zip` and checks YouTube's rules. `upload/LISTING.md` has the steps and the text to paste.
From about 20 metres up the sky turns into space (`heaven` in `js/view/show.js`, `uUp` in `js/view/world.js`): only a picture, the rules do not know
about it. The game photographs the tower while it stands (`snap`, `photo`); the best one is the PR photo on the card.
