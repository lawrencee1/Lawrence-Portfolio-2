---
paths:
  - "/demos/pelan/**"
---

## Habit game (`demos/pelan/`, "Pelan")

A habit and focus game: real-life quests move a snail up a 3D mountain. Plain modules, no build step,
vendored three.js. Served from the portfolio project at `/demos/pelan/` (short link `/pelan`), so it
**redeploys on every push**. It is not linked from the homepage.

- `demos/pelan/README.md` is the guide: files, rules, saving. Run `node --test demos/pelan/tests/*.test.mjs` after any change.
- Everything in it is original: name, snail, creatures, words, sounds. The genre (habits as a game) was the owner's
  idea after seeing another habit app. Never copy a name, character, art, text or layout from that app or any other.
- Nothing is taken from the player: no streaks to lose, no guilt, no countdown offers, no paid items. Keep it that way
  unless the owner decides otherwise.
- Privacy promise on the page: saves stay in the browser and nothing is sent. No analytics, no CDN files, no outside requests.
- The three research notes in the introduction link to their sources. Do not add a claim without one, and do not say
  Pelan itself is proven. It is a game, not treatment.
- Never break old saves: see "Saving" in the README.
- Not tested yet on a real phone, with a real screen reader, or by a psychologist. Say so if asked.
- The three research links could not be opened from the build session, only checked through search. Keep the wording cautious.
- `noindex` stays on until the owner decides to make it public for search. Use relative file paths in the page.
- `og.jpg` and the icons are pictures of the game itself. Remake them if the snail changes.
