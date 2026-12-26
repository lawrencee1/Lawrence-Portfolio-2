# Murai

Six lives you can reach from video editing and websites, and the way there. The page shows the final goal first (the life, the
money, the place), then walks you to it in 16 small steps. A magpie is already living each life in the pictures.
Plain ES modules, no build step, no libraries. Everything is drawn in code except `og.jpg` and the icon.

## Run it

```bash
python3 -m http.server 8000        # from the repo root, then open /demos/murai/
node --test demos/murai/tests/*.test.mjs
```

`/demos/murai/?dev` puts `murai` on the window (`murai.S.done.director = 10; murai.go('road')`). `dev-places.html` shows the six
pictures side by side. Neither it nor `tests/` is deployed.

## Three screens

1. **The tree.** Six leaves. Each leaf is a window on a life, with its name and what people ask for that work.
2. **One life.** The picture close up, the money with its source, three lines about what it is like, one button.
3. **The branch.** One step, the words to copy, the page to open, one button. The life stays in sight at the end of the branch,
   the sun rises as the bird gets closer, and a lantern lights after every four steps.

## Where things are

| File | What it does |
| --- | --- |
| `data/goals.json` | The six goals: money, life, four stops of four steps, and all the words to copy |
| `js/places.js` | The six pictures. Everything important sits inside 260 by 220 around 0,0 |
| `js/scene.js` | The tree, the branch and the flight between them |
| `js/bird.js`, `js/kit.js` | The magpie, colours and number helpers |
| `js/state.js` | The rules. Pure functions, covered by the tests |
| `js/main.js` | The three screens, and the only file that uses storage |
| `js/ui.js` | Page helpers, dialogs, sounds |

A step is `{"q","h","m","day","open","copy","yes","ask"}`: the task, how, minutes (`day`: that many each day), `[button, address]`,
words to copy, another text for the Done button when somebody else decides, and how many messages go out in a day. A goal also has
`first` (what one steady client really pays, said on arrival) and `next` (the step where client 2 starts). A test keeps steps short.

## Why it works like this

- The goal and the next step always share one screen. Only dreaming about a goal tends to lower effort (Oettingen and Mayer 2002);
  seeing the goal next to what comes next, with a plan, helps (Wang and others 2021).
- The player never types. Prompts and messages are written for them, with `[gaps]` in gold.
- One step at a time, 5 to 30 minutes, the first ones easiest. The end is always visible and the count goes down.
- Nothing is lost by stopping or by changing branch. Clients that were found stay counted.
- It never claims more than happened: money is celebrated only after somebody paid, and arriving means one steady client.
- Asking for work has no end date, so that step has "Sent today": the bird hops, and that is enough for a day.

## Saving

One JSON object in `localStorage` (`murai.goal.v2`), checked by `readSave`. If the shape changes, raise `VERSION` and convert old saves.
