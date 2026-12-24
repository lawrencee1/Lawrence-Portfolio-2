---
paths:
  - "/demos/dentist/**"
---

## Demo clinic site (`demos/dentist/`)

A separate made-up dental clinic website ("Teduh Dental Studio") that shows clinics what
their own site could look like. Plain `index.html` + `styles.css` + `main.js`, no build step,
its own look (teal and cream, Fraunces + DM Sans), not the batik design. It is deployed as
its own Vercel project, `teduh-dental-demo` (https://teduh-dental-demo.vercel.app), which
sits on a different Vercel account from the portfolio and is **not** linked to GitHub.

- `/tour` (`tour.html`, `tour.css`, `tour.js`) is a swipe-through 3D tour: front door,
  reception, smile menu, treatment room, results wall, booking. The isometric rooms are drawn
  by the small kit at the top of `tour.js` (original artwork; do not copy reference images).
  The before and after smiles are illustrations and must stay labelled as such.
- It does not redeploy on push. Its build step downloads `index.html`, `styles.css`,
  `main.js`, `favicon.svg` and the three tour files from `demos/dentist/` on `main`, so after pushing a change,
  redeploy that project (Vercel dashboard "Redeploy", or the Vercel connector). A new file
  must also be added to the download list in the project's `build.sh`.
- Use relative file paths in the page (`styles.css`, not `/styles.css`).

- Everything on it is fictional and must stay labelled: the top strip and footer say it is a
  demo, reviews and ratings say "sample", the address, phone and email are samples, and the
  booking form sends nothing and says so. Keep `noindex`.
- Never use a real clinic's name, photos, reviews or contact details on it.
