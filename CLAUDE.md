# Lawrence Portfolio — working rules for Claude

Static one-page portfolio (`index.html` + `styles.css` + `main.js`, no build step on Vercel).
`index.html` is **generated**: edit `scripts/build/template.html` (page structure and copy) or
`scripts/build/gen.py` (the drawn artwork: map, medallion, vines, closing scene), then run
`python3 scripts/build/gen.py index.html` from the repo root and commit the result. Also: `404.html`,
`robots.txt`, `sitemap.xml`, `site.webmanifest`, icons, `assets/og-image.jpg` (1200x630
sharing preview), and `vercel.json` (caching + security headers). The contact section has a
"quick brief" helper that builds a quote message to paste into a DM or email.
Deployed by Vercel (account: lawrenceenathan-1429s-projects, project: `lawrenceportfoliosmm`)
on every push to `main`.

- Public address: https://lawrencenathan.vercel.app (canonical, used in meta tags, sitemap)
- The original address, lawrenceportfoliosmm.vercel.app, returns "not found" (checked 24 Dec 2026).
  Do not link to it.
- GitHub: https://github.com/lawrencee1/Lawrence-Portfolio-2

## Autonomy (the owner's standing instruction)

The owner asked Claude to **implement changes and fixes directly, without asking for their
opinion, until they say otherwise.** So:

1. Make the change, commit, and **push straight to `main`** (no branches or pull requests needed).
2. **Verify it yourself** with `scripts/check-deploy.sh` (see below). Do not ask the owner to check.
3. If the deploy fails or the page looks broken, **fix it and push again** until it's working.
4. When content is missing, use clearly marked `[Placeholder]` text instead of stopping to ask.
5. At the end, report briefly: what changed, the live link, and screenshots.

Still ask first before anything that's hard to undo or outside this site: deleting the
repository or Vercel project, changing domains, adding paid services, or publishing
personal details (email, phone, address) that the owner hasn't provided for the site.

## Verifying a deploy

```bash
scripts/check-deploy.sh
```

It waits for Vercel's GitHub status on the latest commit (success / failure), confirms the
live site responds, and saves desktop + phone screenshots to `/tmp/deploy-check/`.
Look at the screenshots before reporting done.

If Vercel reports a failure, read the build logs through the Vercel API
(`api.vercel.com`; a token for the Lawrence account is injected by the session's network
proxy when configured): list deployments with
`GET /v6/deployments?projectId=lawrenceportfoliosmm&limit=5`, then
`GET /v3/deployments/<id>/events`.

## Save tokens

Page-specific rules live in `.claude/rules/` and load by themselves when a matching file is
opened. If you are about to change something without opening it first (a `sed` edit, copy for a
page, a question about a demo), read its rule file first:

| Working on | Rule file |
| --- | --- |
| `/` homepage look, motion, work media | `.claude/rules/batik-style.md` |
| `/studio`, `/clinics`: plans, prices, terms, sharing images | `.claude/rules/studio-clinics.md` |
| Teduh Dental demo, https://teduh-dental-demo.vercel.app | `.claude/rules/demo-dentist.md` |
| Sore Spot, https://sore-spot.vercel.app | `.claude/rules/demo-body.md` |
| Iron Echo game, `/demos/iron-echo/` | `.claude/rules/demo-iron-echo.md` |
| Keliling, the Bali bike ride, `/demos/bali/` (short link `/bali`) | `.claude/rules/demo-bali.md` |
| Pelan, the one-tap habit app, `/demos/pelan/` (short link `/pelan`) | `.claude/rules/demo-pelan.md` |
| Murai, the goal game, `/demos/murai/` (short link `/murai`) | `.claude/rules/demo-murai.md` |
| Ronda, the night watch dispatch game, `/demos/ronda/` (short link `/ronda`) | `.claude/rules/demo-ronda.md` |
| Too Much Stuff, the scooter test ride, `/demos/too-much-stuff/` (short link `/stuff`) | `.claude/rules/demo-stuff.md` |
| Juicy Heist, the YouTube Playables game, `/demos/juicy-heist/` (short link `/juicy`) | `.claude/rules/demo-juicy.md` |

- Do not read whole: root `index.html`, `studio.html`, `clinics.html` (generated; read the
  template in `scripts/build/` instead), anything in a `vendor/` folder, and
  `demos/iron-echo/tests/solver.film.json`.
- Find the part, then read only those lines:
  `grep -nE '<(section|header|footer|dialog)' scripts/build/template.html` lists the page
  sections, and `grep -n '/\* ====' styles.css` lists the style sections.
- Iron Echo is about 1 MB of code. Start from its `CONTRACT.md`, then open only the part you need.
- Put new page-specific rules in the matching rule file, not here. Only rules that apply to every
  task belong in this file.

## Brand rules (owner's decisions, follow strictly)

This repository is **public**. Keep private details out of it: no legal names, no other
businesses or websites of the owner, no client contact names, no internal file paths.
Those live with the owner, not here.

- Positioning: **"I make videos for brands with no footage of their own."** Support line:
  "Animated maps, motion graphics and licensed footage, so you don't need to film anything."
  Animated maps are the signature method. Sell video, not social media management.
- Audience: travel, hospitality and property brands, plus **health and wellness** (clinics,
  dental practices, gyms, wellness studios), which the owner is now targeting. The Work
  section opens on the "Health and wellness" tab for that reason.
- Identity: the site shows **only "Lawrence Nathan"**. Never add another name, and never link
  to or mention any other business or website.
- Claims: never invent metrics, results, testimonials or quotes. The only result that may be
  claimed is Wowtravels growing from **2.1K to 12.9K followers** (never 15K, never the word
  "organic"). Wording: "I made the map videos for a travel account that grew from 2.1K to 12.9K."
  For every other client use **"Designed and edited for"** with no result claims.
- Offers and prices (USD, fixed, shown on the site): Map Reel $150 (3 for $400), 15 to 30 s,
  48 hour delivery. Also: Property Launch Reel $300 to $600, Ad Variant Pack $200 to $350,
  Venue Loop $100 to $200. The Map Reel leads; the others are "also available". Never show an
  hourly rate.
- Contact shown on the site: WhatsApp +62 896-0619-7040, lawrencee.nathan@gmail.com and
  Instagram **@rawwaesthetic** (confirmed by the owner).
- Copy: English, short and clear, **no em-dashes**, no hype.
- Clients on the site: logo strip (Wowtravels as text, logos for Kilo Pererenan, Bella, Lava
  Lounge, Health Hub Bali, Biohacking Bali, nuHuman RAW, Luxe Concierge, Poppy Advertising and
  the Snow Show). Work tabs:
  - Health and wellness: nuHuman RAW body-data overlays, Biohacking Bali conference explainer,
    and the "One Plate, One Family" nutrition explainer. That last one is a **concept piece**:
    always label it as a sample, never as client work, and never claim nutrition-campaign
    experience or name any organisation with it.
  - Events: Nuanu Snow Show trailer, digital poster, speaker reel.
  - Venues: three Lava Lounge animated flyers.
  - 3D and design: the 3D mascot and 3D promo (the owner's own studio pieces) and the Luxe
    Concierge social designs.
  - Films and reels: two pieces for private clients shown **without names or logos** (a villa
    party film cut to venue and performance shots only, and a barbershop reel).
- Prices on the site are the owner's. Do not add or change a price without the owner saying so.
  Anything outside the four offers is "send a brief, fixed quote before I start".
- Domain: not purchased yet. Free option is lawrencenathan.vercel.app.
  Don't buy or change domains without asking.

## Earlier designs (restore points)

The owner may ask to go back. Restore a design with
`git checkout <commit> -- index.html styles.css`, then commit and push. Designs 1 to 3 keep
their script inside `index.html` and don't use `main.js`, so it can stay in place.
The batik design itself is commit `f6f3725` (restore `index.html`, `styles.css`, `main.js`).
- Design 1 "simple portfolio": commit `ff50591`
- Design 2 "notebook letter": commit `4bfa360`
- Design 3 "The Edit" (dark video-editor look): commit `fad1422`
- Batik design before real clients, prices and contact were added: commit `f60a3f1`
