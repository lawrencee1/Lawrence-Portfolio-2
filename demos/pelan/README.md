# Pelan

One small habit a day. You pick something, open Pelan, tap "Did it", and a plant grows in a snail's garden. That is all.
"Pelan" is Indonesian for "slow". The snail, creatures, words, sounds and code were made for this app. No build step.

The first Pelan was a climb with steps, currency, a shop, paths and a timer. The owner found it too much, and an audit
counted 26 systems around one tick. It is in the history at commit `45ac7fa`. **Before adding anything, ask whether it helps
someone do the habit. If not, leave it out.**

## Run it

```bash
python3 -m http.server 8000        # from the repo root, then open /demos/pelan/
node --test demos/pelan/tests/*.test.mjs
```

`?dev` puts `pelan.app` and `pelan.G` on the window. `dev.html` shows the garden alone: `shot({ days: 40, hour: 18 })`.

## Files

| File | What it does |
| --- | --- |
| `app/state.js` | The rules. Pure functions, covered by the tests |
| `app/main.js` | The one screen, the "Your days" window, storage |
| `app/content.js` | Habit ideas, cues, and who moves into the garden when |
| `app/ui/why.js` | The reasons shown to people, each with a source |
| `app/world/` | `scene.js` (garden and camera), `plants.js`, `snail.js`, `sky.js`, `kit.js` |
| `sw.js` | Opens the app offline. **Add every new file to its list** (a test checks this) |

## The rules

- A visit grows a tuft of grass, once a day. A habit done grows a plant. The tiny version counts the same.
- Nothing is taken away: no streaks, no counts of missed days. The first tick after a gap grows one extra plant.
- Three habits at most, one shown at a time, in the order of the day. An evening habit is not asked for in the morning.
- The last seven days can be corrected in "Your days".
- A day starts at 4 am. Every thing that grows keeps its place for good (`at`, a number given once).
- At 30, 44, 58... days it asks once whether the habit happens almost by itself.

## Saving

`localStorage` key `pelan.save.v2`, checked and repaired by `readSave`. A save from the first Pelan (`pelan.save.v1`) is
converted once and left untouched. If the shape changes, raise `VERSION` and convert old saves there.

The code lives in `app/` and not `js/`, so a browser that still keeps files of the first version can never mix the two.

## What the design rests on

Five research agents looked at habit studies, game elements, app retention, reviews and the old version (26 December 2026).
They could only read search summaries, not the papers. Short version: tie the habit to an existing routine, repeat it, keep
it easy, soften misses, reward coming back, and drop points and shops. "Simpler is better" itself is the owner's judgement;
no study was found that tests it.
