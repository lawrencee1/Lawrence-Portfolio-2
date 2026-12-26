---
paths:
  - "/demos/ronda/**"
---

## Dispatch game (`demos/ronda/`, "Ronda")

A night watch dispatch game: read a kid's clue, work out the fear, send the household monster whose fright is
just enough. Plain modules, no build step. Served from the portfolio project at `/demos/ronda/` (short link
`/ronda`), so it **redeploys on every push**. Not linked from the homepage.

- `demos/ronda/README.md` is the guide: files, rules, numbers, saving. Run `node --test demos/ronda/tests/*.test.mjs`
  after any change, and `node demos/ronda/tests/sim.mjs` after changing a number, a case or a night.
- Everything in it is original: name, monsters, town, words, sounds. The genre (dispatching from a map, matching
  monsters to fears) was the owner's idea after seeing other works. Never copy a name, character, art, text or layout
  from any film or game, and do not name one on the page or in the code.
- The monsters are household things kids mistake for monsters in the dark. A new one must be that too.
- Gentle: a fright is a "boo" and a dive under the blanket. Kids are never hurt, touched or mocked.
- Look: flat cut shapes in the fixed colours at the top of `style.css`. No outlines, gradients, blur or shadows.
- Privacy promise on the page: saves stay in the browser. No analytics, no CDN files, no outside requests.
- The clue is the game. Do not bring back exact percentages, and never let the dial or a message give away a hidden fear.
- Not tested yet on a real phone, in Safari or Firefox, or with a real screen reader, and nobody has checked the sound by ear. Say so if asked.
- `noindex` stays on until the owner decides otherwise. Use relative file paths in the page.
