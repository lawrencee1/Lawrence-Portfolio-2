# Too Much Stuff (test ride)

You ride a scooter. At every stop someone adds one more thing, until you carry a whole village. This is the first test: one ride
of about three minutes, made to find out whether it is fun. Meant for YouTube Playables if it is. Plain ES modules, three.js in `vendor/`,
everything else drawn and sounded in code.

Play: https://lawrencenathan.vercel.app/stuff

## How it plays

- Drag to steer. Steering makes the tower sway; steering into the lean saves it.
- People throw things on as you pass. At a stop you choose: ride past the person on the left or on the right.
- Big things change how you ride: `js/stuff.js` lists them, `js/rules.js` says what they do.
- A fall only ever takes the top of the tower, and the first sack never falls. Behind? People throw two things at once.
- The end is a beach where everything comes down and a village grows, with as many houses as the people you carried need.
- The next ride is mirrored and has other people at the stops (`remix` in `js/route.js`).

## Files

| File | What it does |
| --- | --- |
| `js/rules.js` | The ride without a screen: steering, sway, road, what each thing does. `TUNE` holds the feel |
| `js/route.js`, `js/stuff.js`, `js/words.js` | The road, the things, the words (English and Indonesian) |
| `js/view/` | `kit.js` shapes, outlines and the bending world, `models.js` everything you see, `world.js` road and sky, `show.js` camera, tower and village |
| `js/main.js`, `js/sound.js` | Finger, messages, saving, and music that gains a player for every two things |
| `js/platform.js`, `js/web.js` | YouTube, and the stand-in for ordinary pages |
| `tests/driver.mjs` | A test driver. Run it to see how careful, normal and clumsy players do |

```bash
node --test demos/too-much-stuff/tests/*.test.mjs
node demos/too-much-stuff/tests/driver.mjs
```

`?dev` puts `tms` on the window, `?lang=id` changes the language.
