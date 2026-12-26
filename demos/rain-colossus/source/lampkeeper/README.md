# The Lampkeeper: a 20 second horizontal loop

An original scene. The Lampkeeper sits on the open palm of a bronze giant, beside a pool of rain, with a harbour city behind.

- **Character:** `face.py`, `head_test.py`, `hair.py`, `pose.py`, `coat.py` (the raincoat is draped by a cloth simulation).
- **Set:** `giant.py`, `stage.py`, `city_wide.py`. The palm and lantern come from the scripts one folder up.
- **Render:** `plates.py` renders one layer per light, `prep.py` denoises, `patch.py` drops in the high-quality figure.
- **Motion:** `fx.py` and `film.py`. Every moving thing repeats exactly after 20 seconds. `sound.py` makes the rain track.

The body starts from the open MakeHuman base mesh (npm package `makehuman-data`, unpacked to `makehuman-data/`, or set `MHDATA`).
It is not included here: check its licence before sharing the mesh itself.
