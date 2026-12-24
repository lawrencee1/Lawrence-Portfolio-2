---
paths:
  - "/index.html"
  - "/404.html"
  - "/styles.css"
  - "/main.js"
  - "/studio.css"
  - "/scripts/build/**"
  - "/assets/work/**"
  - "/assets/logos/**"
---

## Style notes — current design: "Wastra" (batik)

- Concept: the site is made of **layered batik cloth and cut paper**, inspired by Javanese
  batik and shadow-puppet (wayang) staging. All artwork is original SVG drawn for this site;
  never copy reference images the owner shares.
- Motifs (shared SVG patterns/symbols at the top of the page): kawung, truntum, parang,
  mega mendung clouds, cecek dots, tumpal triangle borders, and the gunungan figure.
- Palette: sogan black `--ink`, `--maroon`, `--gold` / `--gold-lt`, `--paper`, `--indigo`,
  `--sage`, `--brown`. Dark and paper sections alternate, joined by scalloped `.edge` borders.
- Fonts: Cormorant Garamond (display, italic for accents), Jost (body and labels).
- Sections and their signature animation:
  - Opening curtain (`.kelir`): two cloths part, a gunungan draws itself. Kept short
    (opens after about 1 second), plays once per browser tab (`sessionStorage`), and is
    skipped by any click/scroll/key and by reduced motion.
  - Hero: headline (words rise in), portrait in a pointed arch, rotating halo, flickering
    lamp glow, gold dust canvas with a wax-dot pointer trail, two gunungan that rise and sway.
    The headline, pitch and buttons must show at once on every page: never hide them behind
    an animation. Phones (760px and under) get no opening curtain.
  - Clients (maroon band): slow logo ribbon under the label "Designed and edited for".
  - Maps (paper): Bali drawn as batik; route draws on scroll, pins bloom, compass turns,
    vines grow in the corner (`[data-grow]`, `--g`).
  - Proof (ink): Wowtravels before/after screenshots and two map videos.
  - Work (ink): tabs (`.tab[data-tab]`) switch between rods (`.rod-wrap[data-rod]`), one rod
    of cloths visible at a time; cloths sway with scroll speed (`--sway`) and each carries a
    real video or image tile. Without JavaScript every rod shows with its title.
  - Phones get a floating WhatsApp button (`.fab`) between the hero and the contact form.
  - Prices (paper): Map Reel card, then "also available" rows that fill with maroon on hover.
  - Process (maroon, pinned 250vh): a medallion is drawn, coloured, then "revealed"
    (`--draw`, `--fill`, `--rev`).
  - About (ink): waterfall photo in an arch.
  - Contact: closing diorama (sun, volcano, temple gate, palms, frangipani, birds) with the
    title in a cartouche, then the quote brief form on paper.
- Photos in `assets/` (portrait, waterfall, laugh) as .webp + .jpg fallback.
- Work media in `assets/work/`: for each video `name.jpg` (poster), `name-loop.mp4` (silent
  8 s preview, 360 px wide, loaded and played only while on screen) and `name.mp4` (full cut
  with sound, 480 px wide, opened in the `<dialog id="viewer">`). Every tile image needs alt
  text. The tile image is the cover; the script copies it to the video's `poster` only when the
  tile comes on screen (a `poster` attribute in the markup downloads every cover at once).
  Keep new videos this small:
  the whole folder is about 27 MB. Logos in `assets/logos/` are tinted cream on transparent.
- Copy stays **simple and short**.
- Selling comes first: every section must help a visitor understand the offer, see proof,
  or get in touch. Don't add decoration that slows that down (no custom cursor, no long
  intro, no extra pinned sections).
- The public page shows no "[placeholder]" text.
  Still missing from the owner: a property launch example, a real map reel made for a
  hotel, villa or clinic, client testimonials, and a decision on health-specific pricing.
- Every animation must respect `prefers-reduced-motion` (see the block at the end of
  `styles.css`) and the page must work at phone width (390px) with no sideways scrolling.
- Never commit secrets or tokens. The repository is public.
