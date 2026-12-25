---
paths:
  - "/demos/murai/**"
---

## Skill game (`demos/murai/`, "Murai")

One tree where every leaf is a skill, a magpie, a nest and a tin for shiny new ideas. Plain modules, no build step. Served from
the portfolio project at `/demos/murai/` (short link `/murai`), so it **redeploys on every push**. Not linked from the homepage.

- `demos/murai/README.md` is the guide: files, skill format, rules, scout. Run `node --test demos/murai/tests/*.test.mjs` after any change.
- The page is public and must read as made for any freelance creative. Never say who it was made for or why.
- "Soft skills" is the trunk and the biggest box. "Building" (architecture and trades) rests at the bottom by default: owner's wish.
- Nothing is taken from the player: no streaks, points, guilt or countdowns. The tin never gets a number, a date or an alarm.
- It is a game and no treatment. No health words (attention disorders, dopamine and so on) anywhere in the copy.
- Job market lines live in `data/evidence.json` with a source each and were checked through search on 25 December 2026, not
  opened directly. Refresh them every few months, change `asOf` and the date in `js/main.js`, and never add a number without a source.
- Do not call murai the Indonesian word for magpie: it mostly means the magpie-robin. Murai is the bird's name.
- The only outside request is the scout's Wikipedia lookup. No analytics, no CDN files. A paid AI needs the owner's yes first.
- Not tested yet on a real phone, with a real screen reader, with Chrome's own AI or with the live Wikipedia (both only with
  stand-ins: Wikipedia answers 429 to cloud sessions, so do not hammer it). Say so if asked.
- Upwork and the World Economic Forum refuse automated reading (403), so their figures can only be opened by a person.
- `noindex` stays on until the owner decides otherwise. Use relative file paths in the page.
