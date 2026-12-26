---
paths:
  - "/demos/murai/**"
---

## Goal game (`demos/murai/`, "Murai")

Six final goals shown as lives inside the leaves of a tree, each with money and 16 small steps. Plain modules, no build step.
Served from the portfolio project at `/demos/murai/` (short link `/murai`), so it **redeploys on every push**. Not linked from the homepage.

- `demos/murai/README.md` is the guide. Run `node --test demos/murai/tests/*.test.mjs` after any change.
- **Owner's decisions (26 Dec 2026), after rejecting a first version:** show the final destination with money and possibilities, not a
  list of skills. The player never writes anything; the page tells them what to do. No soft skills, no tin, no notes, no
  extras. When in doubt, take something away. The first version (1,057 skills, tin, scout) is in git at `a64130b`.
- The page is public and must read as made for anyone who edits video or builds websites. Never say who it was made for or why.
- Money: always a range with a source, or a plain sum ("2 films at $1,500"). Never a promise. The six price pages could not be opened
  from a cloud session, only read through search on 26 December 2026. Refresh them twice a year.
- Messages to copy must stay true for the person who sends them: samples are called samples, AI work is called AI work.
- No streaks, points, countdowns or guilt. It is a game and no treatment: no health words.
- No analytics, no CDN files, no outside requests. Links open other sites in a new tab.
- Never change a goal `id`: saves point to it.
- Not tested yet on a real phone or with a real screen reader. Say so if asked.
- `noindex` stays on until the owner decides otherwise. Use relative file paths. `og.jpg` is a picture of the game: remake it if the look changes.
