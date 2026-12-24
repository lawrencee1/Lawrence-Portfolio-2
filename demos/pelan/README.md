# Pelan

A habit and focus game. You do small things in real life, a snail climbs a mountain. "Pelan" is Indonesian for "slow".
The characters, world, words, sounds and code were made for this game. (A snail on a mountain is an old idea: Kobayashi Issa has a haiku about one.) Plain ES modules, no build step.

## Run it

```bash
python3 -m http.server 8000        # from the repo root, then open /demos/pelan/
node --test demos/pelan/tests/*.test.mjs
```

`/demos/pelan/?dev` puts `pelan.app` and `pelan.G` on the window. `dev.html` shows the 3D world alone: call
`shot({ steps: 2000, mode: 'climb', hour: 18 })` in the console. Neither `dev.html` nor `tests/` is deployed.

## Where things are

| File | What it does |
| --- | --- |
| `js/content.js` | Prices, stops, sizes, creatures and other numbers and world text. Screen text sits in `js/ui/` and `js/main.js` |
| `js/state.js` | The rules. Pure functions, no page and no clock, covered by the tests |
| `js/main.js` | Joins rules, world and screens. The only file that uses storage |
| `js/ui/` | The five screens, the forms, the introduction, small page helpers |
| `js/world/` | The 3D world: `mountain.js` (path and ground), `props.js` (plants, creatures, gates, clouds), `snail.js`, `sky.js`, `world.js` (camera and frame loop), `finds.js` (pocket items) |
| `js/audio.js` | Sounds, made note by note |
| `js/shells.js` | Shell colours, shared by the 3D view and the plain fallback |
| `sw.js` | Opens the game offline. **Add every new file to its list** (a test checks this) |

## The rules in short

- A quest has a cue ("After I..."), a size, chosen days and a tiny version. Small, medium and big give 15, 22 and 30 steps. The tiny version gives 60% of that and counts the same for the habit. The first quest of a day gives 15 extra, and so does finishing them all: showing up matters more than size.
- Steps, dew and items are never taken away. After missed days the snail naps, and the first quest back gives double steps.
- Habit strength: each time done closes 4.44% of the gap to 100%, so 66 in a row reach 95%. A missed planned day costs 1.5% of what is there.
- Focus: one step a minute, five extra for finishing. Time comes from the clock. After time away the player says whether they were on it.
- The mountain is 6,600 steps, six regions, 25 stops. Each gate offers two paths with a small rule for that region.
- Dew comes only from playing. There is nothing to pay for.
- Once a week the player can look back and change quests that did not fit.

## Saving

One JSON object in `localStorage` (`pelan.save.v1`), checked by `readSave` when it loads. If the shape changes, raise
`VERSION` and convert old saves there, so nobody loses a climb.
