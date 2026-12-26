---
paths:
  - "/demos/ronda/**"
---

## Dispatch game (`demos/ronda/`, "Ronda")

A night watch dispatch game: a kid's fear gets loose in the house, and the player chooses which household monsters go in.
Plain modules, no build step. Served from the portfolio project at `/demos/ronda/` (short link `/ronda`), so it
**redeploys on every push**. Not linked from the homepage.

- `demos/ronda/README.md` is the guide and `CORE.md` the exact rules. Run `node --test demos/ronda/tests/*.test.mjs` after any
  change, and `node demos/ronda/tests/sim.mjs` after changing a number, a call or a night.
- **The owner's order (26 December 2026):** first the core as close as possible to how the dispatch game they know works, then improve
  it and make it ours. They called the lighter version boring and too safe. Do not soften it: injuries last all night, a failed house
  stays black, one monster is lost for good.
- Only the systems follow another game. Everything in it is original: names, monsters, calls, lines, town, art, sound. Never copy or
  name a character, power, call, line, layout or look from any film or game, on the page or in the code.
- Read the notes at the top of `js/voices.js` before writing a line for a monster. The calls are dread, love and dry humour. Kids are
  frightened, never injured, touched or mocked.
- What a job needs stays hidden until it is opened (Potret may show one number). Never show a chance before sending.
- Look: flat cut shapes in the fixed colours at the top of `style.css`. No outlines, gradients, blur or shadows.
- Privacy promise on the page: saves stay in the browser. No analytics, no CDN files, no outside requests.
- Not tested yet on a real phone, in Safari or Firefox, or with a real screen reader, and nobody has checked the sound by ear. Say so if asked.
- `noindex` stays on until the owner decides otherwise. Use relative file paths in the page.
