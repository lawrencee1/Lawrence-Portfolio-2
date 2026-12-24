---
paths:
  - "/demos/rain-colossus/**"
---

## Always raining (`demos/rain-colossus/`)

A live WebGL 2 scene, no libraries and no build step: a bronze colossus over a harbour city in
endless rain. Recreated from an artwork by **IJIN.ARTZ**. Keep that credit on the page, and do not
present the composition as the owner's original or as client work.

- `plates/` are path-traced images (Blender Cycles), one per light source, so the page can relight
  the scene live. `plates/meta.json` holds their positions. `w_` files are for wide screens, `p_` for phones.
- `js/shaders.js` is the picture, `js/main.js` the simulations and controls, `js/sound.js` the
  synthesised rain and thunder. All positions are in pixels of the 630 x 1280 reference picture.
- Live in the page: the pool in the palm (2D wave equation), rivulets, drips, rain, splashes, the
  lantern pendulum, fog. Baked: the spill off the tongue, from the FLIP solver in `source/flipsim.py`.
- The rain never stops: the slider's lowest setting is still rain. Lightning stays off with reduced motion.
- `noindex` stays on until the owner decides to make it public for search.
- To change the sculpture, city or sky, see `source/README.md`. Do not read `plates/` whole.
