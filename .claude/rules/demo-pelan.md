---
paths:
  - "/demos/pelan/**"
---

## Habit app (`demos/pelan/`, "Pelan")

One screen: pick a small habit, open Pelan, tap once, a plant grows in a snail's garden. Plain modules, no build step,
vendored three.js. Served at `/demos/pelan/` (short link `/pelan`), so it **redeploys on every push**. Not linked from the homepage.

- **Keep it simple. This is the owner's main rule:** "purely habits, and for me to get used to opening it". The first version had a
  map, currency, shop, levels and a timer, and the owner found it "too daunting, too much". Do not bring any of that back, and do not
  add screens, menus, pop-ups or rewards without the owner asking.
- `demos/pelan/README.md` is the guide. Run `node --test demos/pelan/tests/*.test.mjs` after any change.
- Everything in it is original. The owner has seen another habit app with gorillas and an island. Never copy a name, character, art,
  text, currency or layout from it or any other.
- No streaks, no guilt, no counts of missed days, nothing for sale.
- Saves stay in the browser and nothing is sent: no analytics, no CDN files, no outside requests. Never break old saves (see the README).
- The reasons in `app/ui/why.js` each link to a source. They were checked through search summaries only. Do not add a claim without a
  source, and do not say Pelan is proven. It is not treatment.
- Not tested yet on a real phone or with a real screen reader. Say so if asked.
- `noindex` stays on until the owner decides. Use relative file paths. `og.jpg` and the icons are pictures of the app itself.
