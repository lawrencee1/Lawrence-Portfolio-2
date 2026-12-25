# Murai

A game for people who keep finding new things to learn. Every leaf on one big tree is a skill. You carry one skill at a
time and do small real-life tasks. Each finished task is a twig that a magpie adds to the nest. New ideas wait in a tin.
Plain ES modules, no build step, no libraries. Drawn in code, so there are no picture files except `og.jpg` and the icon.

## Run it

```bash
python3 -m http.server 8000        # from the repo root, then open /demos/murai/
node --test demos/murai/tests/*.test.mjs
```

`/demos/murai/?dev` puts `murai` on the window (`murai.S` is the save, `murai.go('tree')`, `murai.showLeaf('english')`).
`dev-scene.html` shows the picture alone, `dev-bird.html` the bird's poses. Neither they nor `tests/` are deployed.

## Where things are

| File | What it does |
| --- | --- |
| `data/skills.json` | The tree: 18 limbs, families, skills. One skill per line |
| `data/ladders.json` | Ten written tasks for each of the 47 main skills |
| `data/plain.json` | General tasks for all other skills, by type, and the second round (`deeper`) |
| `data/evidence.json` | What the job market research found, with sources. `asOf` is the date it was checked |
| `js/content.js` | The suggestions behind "Help me pick one", the notes and their sources |
| `js/state.js` | The rules. Pure functions, covered by the tests |
| `js/main.js` | Screens, and the only file that uses storage |
| `js/scout.js` | The scout: Wikipedia lookup, and ten tasks from an AI |
| `js/scene.js`, `js/layout.js`, `js/bird.js`, `js/kit.js` | The picture: camera, tree and nest, where leaves go, the magpie, colours |
| `js/ui.js` | Page helpers, dialogs, sounds |

## A skill

`{"id","n","d","t","w","k","a"}`: name, one line on what you can do with it, how it is practised (`t`, picks the general
tasks), how much paid work it brings a freelance video and web editor (`w` 0 to 3), how close it is to that work (`k` 0 to 3),
and who does the making (`a`: `you`, `both`, `ai`). `w`, `k` and `a` are judgement, and the page says so.
`"safe": true` marks skills that can hurt somebody or need a licence: they only ever get reading, watching and asking tasks.
Never change an `id`: saves point to it. Everyday words and tool names people search for go in `ALIASES` in `js/content.js`.

## The rules in short

- One main skill, and one small soft skill alongside if wanted. Ten twigs are a round, and a round is an egg.
- Nothing is ever taken away. No streaks, no points, no timers that punish. A skill can be put down at any twig.
- The tin has no date and no number on it, and it is never a prize. That is on purpose: see the notes on the page.
- Twigs 1 to 5 count what is there, 6 to 10 count what is left. There is no progress bar for the whole tree.
- At most three suggestions at once, three times.

## The scout

For skills that are not on the tree. It looks the words up on Wikipedia (free, no key, called from the browser), grows a leaf on
the "New growth" limb and lists what lives next to it. Ten tasks then come from one of:

1. the small AI inside Chrome 148 and later, when the computer can run it (`LanguageModel`, checked with `availability()`),
2. the player's own AI chat: copy the question, paste the answer (`readTasks` takes JSON or a numbered list),
3. the general tasks, if neither is used.

There is no server and no paid key. A live AI that works for everyone would need both.

## Saving

One JSON object in `localStorage` (`murai.save.v1`), checked by `readSave` when it loads. If the shape changes, raise
`VERSION` and convert old saves there, so nobody loses a nest.
