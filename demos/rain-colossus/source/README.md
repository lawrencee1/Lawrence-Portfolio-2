# How the plates are made

Everything is procedural Python. No downloaded models, textures or photographs.

```bash
python3 -m venv venv && venv/bin/pip install bpy numpy scipy numba scikit-image opencv-python-headless pillow openexr
```

Run from this folder, with `mesh/`, `tex/`, `out/` and `cache/` created first. `pack.py` writes straight into
`../plates/`. Run one `pack.py` at a time: each run rewrites `meta.json`.

| Step | Command |
| --- | --- |
| Sculpt the head, hand and hat (signed-distance fields) | `head.py 0.014`, `hand.py 0.016` |
| Hoses, rope, railing, chains, monk, lantern | `parts.py pipes rope chains monkm lantern` |
| Facades and city | `facade.py`, `city.py` |
| Sky, clouds and moons (ray-marched) | `sky.py 1.0` |
| Colossus, one pass per light | `final.py col 1.5 -660,0,800,1280 110 col` |
| Lantern, pool reflection, city | `final.py lan 4 258,866,370,1058 220 lan`, `final.py refl 0.8 -150,-180,600,460 48 refl`, `final.py city 1.5 -660,560,1615,1280 40 city` |
| Water off the tongue: simulate, then render | `flipsim.py 0.019 46 56`, `water.py 0 56 1.4 36` |
| Denoise and pack | `pack.py sky colossus small city spill` |

