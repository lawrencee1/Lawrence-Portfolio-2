---
paths:
  - "/demos/iron-echo/**"
  - "/vercel.json"
---

## Webcam boxing game (`demos/iron-echo/`, "Iron Echo")

A browser boxing game: the webcam reads the player's body and their robot copies it live. Also
plays with keyboard and mouse. Plain modules, no build step. Unlike the other demos it is part of
this site: https://lawrencenathan.vercel.app/demos/iron-echo/ (not linked from the portfolio,
`noindex`), so it **redeploys on every push to `main`**.

- Read `demos/iron-echo/CONTRACT.md` first (parts, axes, events) and `README.md` (how to run).
  Run `node --test demos/iron-echo/tests/*.test.mjs` after any change.
- Everything in it is original. Never add names, robot shapes, lines, logos or music from a film,
  game or toy.
- Privacy promise on the page: the camera picture stays on the player's device and nothing is sent
  anywhere. Keep it true: no analytics, no CDN files, no outside requests. `vercel.json` enforces
  it with a Content-Security-Policy for this folder only. If an inline script in its `index.html`
  changes, the page test prints the new hash to put there.
- `vercel.json` blocks the camera on every other page and allows it for this folder only.
- Tracking was tuned on rendered 3D people and a photo, not on real players. Do not claim an
  accuracy figure for real people. The arm depth comes from a small network
  (`js/track/lift-weights.js`) trained on those rendered people.
- A webcam fight uses its own rules (`camera: true` in `js/fight/combat.js`): a raised guard stops
  every punch and a real dodge beats one. The owner asked for this after the first real test, so keep
  the guard dependable and its signs clear. Fights open in first person; the View button or V switches.
- Bundled code: three.js (MIT), MediaPipe Tasks Vision and its pose models (Apache 2.0), two fonts
  (OFL). Licence files sit beside them in `vendor/`.
