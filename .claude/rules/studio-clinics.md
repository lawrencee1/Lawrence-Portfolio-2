---
paths:
  - "/studio.*"
  - "/clinics.html"
  - "/scripts/build/studio.html"
  - "/scripts/build/clinics.html"
  - "/assets/og-*.jpg"
---

## The pages of the site

All pages live in this repository and on the same Vercel project.

- **`/` (version 1)**: video-first. "I make videos for brands with no footage of their own",
  fixed prices per video. Files: `index.html` (generated from `scripts/build/template.html`),
  `styles.css`, `main.js`.
- **`/studio` (version 2)**: the whole-presence package: ideas, content, posting and a website
  the client can edit themselves, sold as monthly plans. Lighter, paper-first look.
- **`/clinics`**: version 2 written for dental and health clinics. Headline "More booked
  consults, without filming", the editor demo in the hero, a "Safe to post" section about
  Meta's health ad rules, and explainer samples. **This is the page to link in any message
  to a clinic.**
- `/studio` and `/clinics` share `studio.css` (loaded after `styles.css`) and `studio.js`.
  Build them with `python3 scripts/build/gen.py studio.html studio.html` and
  `python3 scripts/build/gen.py clinics.html clinics.html` (output file, then template name in
  `scripts/build/`). They share the plans, steps, questions and contact sections, so keep
  the two templates in step when one changes.
- Neither page is linked from the homepage; the owner sends each link to different prospects.
- Each page has its own sharing image (`assets/og-image.jpg`, `og-studio.jpg`, `og-clinics.jpg`,
  1200x630, a capture of that page's hero). Remake it when a hero headline changes, because
  it is what shows when the link is pasted into WhatsApp or a DM.
- Version 2 sells posting and websites as well as video. That is the owner's choice for these
  pages; version 1 keeps "sell video, not social media management".

### Version 2 rules (owner's copy, 25 Nov 2026)

- Plans, exactly as the owner wrote them: Content $650/month (8 pieces: 4 videos and 4
  designs), Content and Posting $1,150/month (12 pieces, posted on Instagram, TikTok and
  Facebook, a short report every month; "Recommended", shown first on phones), Whole Presence
  $1,850/month (plus a new website built in month one, the editor, updates on request).
  Website alone: one-time $1,400.
- Founding banner: "Founding clients: 20% off your first 3 months. Only 5 spots." Remove it
  when the owner says the spots are gone.
- Terms: USD, 3-month minimum then month to month, "Approve your first content plan or pay
  nothing", paid monthly in advance by card or Wise, 2 rounds of changes per batch, not
  included: replying to DMs and comments, ad spend, filming. Whole Presence: the website is
  the client's after 6 months; cancelling earlier means paying the rest of $1,400 minus $233
  per month already paid.
- **The website and its editor are a one-time price with no monthly maintenance fee.** Say so
  wherever the website is sold.
- The click-to-edit editor (`#ed`) is a front-end demo only and must keep its "This is a
  demo" note. The real editor is the owner's to build.
- Clinics page: no promised patient numbers, no before-and-after claims, no invented results.
  The "Safe to post" points must stay accurate to Meta's published Health and Wellness ad
  rules and keep the note that it is not legal or medical advice.
- The owner asked for a timeframe on the Wowtravels stat ("in 1 video"). Not added, because
  the before/after screenshots on the homepage show 417 and 591 posts. Add a timeframe only
  when the owner gives one that matches the evidence (months, or the one video with its view
  count).
