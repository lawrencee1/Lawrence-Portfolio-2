# Four conquerors, one Gold Hill

Source for a 3D video: Sun Tzu, Genghis Khan, Alexander the Great and Napoleon, each played by a
separate AI with one core order, fight over a gold hill until one is left.

This folder is not part of the portfolio site.

- `game/`: the match. `rules.md` is what every ruler was given, `engine.py` and `referee.py` run it,
  `match.json` is the full log (orders, letters, diaries, battles, yearly state). Winner: Sun Tzu, year 13.
- `game/match_voided_ending.json`: the same match with a wrong ending in year 10. The engine used a
  collapse rule that was missing from `rules.md`. The rule was removed and `resume.py` played on.
- `scenes/`: the 3D scenes, built in Python for Blender. Needs `pip install bpy==5.2.6 pillow numpy`.
  One image: `python -W ignore scenes.py s01 1920 1080 22 outdir` (scenes s01 to s17).
- `storyline/`: script and storyboard page. `python build.py` writes `index.html`; it expects the
  images as `img/s01.jpg` to `img/s17.jpg` (1600x900).
