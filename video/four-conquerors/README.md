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

## The moving version

- `scenes/anim.py`: the animation engine (king rigs, lip sync from the voice timing, crowds, horses, cannon, snow).
- `scenes/plan.py`: every shot, tied to a moment in the recorded voices. `setA.py` (scenes 1 to 6),
  `setB.py` (7 to 12) and `setC.py` (13 to 17) hold the movement.
- `edit/`: `cut.py` finishes the shots, `text.py` writes subtitles, scores and standings, `mix.py` mixes the sound, and
  `fit.py` fits outside narration recordings (n01.wav to n17.wav) to the picture.
- `WORKDIR` in these files stands for the working folder that holds the sound files and rendered frames.
  Those are too large for the repository.
- New narration later: `./swap.sh folder out.mp4` fits the recordings, retimes the subtitles, remixes the sound and
  joins the video again. No scene has to be rendered again, because the narrator is never on screen.
