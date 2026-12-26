# Too Much Stuff

You ride a scooter. Everybody adds one more thing to it. How far can you carry it all before it tips over?
A test of the main loop for a YouTube Playables game. Plain ES modules, three.js in `vendor/`, everything else drawn and sounded in code.

Play: https://lawrencenathan.vercel.app/stuff

## How it plays

- Drag to steer. Steering makes the tower sway; steering into the lean saves it. Close calls make somebody jump on.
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
| `js/rules.js` | The ride without a screen: steering, sway, crashes, piles, forks, what each thing does. `TUNE` and `pace` hold the feel |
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
