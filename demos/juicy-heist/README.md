# Juicy Heist

A game for YouTube Playables. A raccoon burglar sneaks across tiny fruit planets, pulls out the cocktail picks that hold them
together, runs back to a flying teacup, and then the player smashes the planet to bits. One finger for everything.
Plain ES modules, no build step, vendored three.js. All art, sound and music are made in code, so there are no picture or audio files.

Play: https://lawrencenathan.vercel.app/juicy . Why it is built this way: [NOTES.md](NOTES.md)

## Rules of the game

- Drag to walk. Let go and the raccoon ducks under his bin.
- Yellow light (mustard bottles, pepper mills) is fooled by the bin until the bin gives out. Red light (ketchup bottles) never is.
- Walk into a guard that has not seen you to bonk it into space. Pepper mills cannot be bonked.
- Splat? You come back to the last pick you pulled. Nothing you collected is lost.
- Last pick out: the planet cracks and a countdown starts. Late is still a win, with one star less.
- Three stars: no splats and out in time. Pips buy quicker paws, a tougher bin and a bigger knife. No ads, no paid items.
- 40 planets, then the same planets again with quicker guards.

## Files

| File | What it does |
| --- | --- |
| `js/rules.js`, `js/ball.js` | The heist as pure rules, and walking maths on a ball. Tested without a screen |
| `js/levels.js`, `js/seeds.js`, `js/planets.js` | Levels 1 to 8 by hand, 9 to 40 from proven dice rolls, and the ten planets' colours |
| `js/main.js` | Loading, the order of things, finger and keys |
| `js/view/` | `stage.js` camera, lights and scene, `planet.js` the fruit and its pieces, `smash.js` the smash, `actors.js` the models |
| `js/platform.js` | The only file that talks to YouTube (`ytgame`) |
| `js/web.js` | Stand-in for ordinary web pages (saving in the browser). Never uploaded to YouTube |
| `js/words.js`, `js/sound.js`, `js/save.js`, `js/ui.js` | Text in six languages, sound, saving and upgrades, the page |
| `upload/` | What goes to YouTube: the zip, three thumbnails, and `LISTING.md` with the steps and the text to paste |

## Check and pack

```bash
python3 -m http.server 8000                       # from the repo root, then open /demos/juicy-heist/
node --test demos/juicy-heist/tests/*.test.mjs    # rules, saves, words, a bot that plays ten levels
node demos/juicy-heist/tools/solve.mjs            # the bot plays all 40 levels (add --rounds for the later rounds)
node demos/juicy-heist/tools/pack.mjs             # makes upload/juicy-heist-youtube.zip
```

`?dev` puts `juicy` on the window (`juicy.land(12)`, `juicy.openKitchen(3)`, `juicy.S` is the save). `?lang=id` changes the language.
Changed a level, a guard's speed or a light? Run `solve.mjs`. If a level fails, `solve.mjs --pick` finds new dice rolls (over a minute).

## YouTube's rules, and where they are kept

Google's pages: [integration](https://developers.google.com/youtube/gaming/playables/certification/requirements_integration),
[design](https://developers.google.com/youtube/gaming/playables/certification/requirements_design),
[size and speed](https://developers.google.com/youtube/gaming/playables/certification/requirements_stability),
[privacy](https://developers.google.com/youtube/gaming/playables/certification/requirements_privacydata).
Loading, saving, sound and pausing are in `js/platform.js` and at the end of `js/main.js`. `vercel.json` serves the page with YouTube's
own security policy, so anything YouTube would block also breaks here first. `tests/pack.test.mjs` checks what a script can check.

## Saving

One short JSON text (`js/save.js`), through YouTube's cloud save or the browser. `read()` checks every value.
Never rename a field: old saves must keep working. YouTube's best score is the number of planets robbed, as shown in the sticker book.
