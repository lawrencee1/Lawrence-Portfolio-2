# Always raining, wide

A 20 second horizontal loop made from the finished vertical clip. The statue, figure, lantern, water and palm are the clip's own
footage, held steady and cut out (`fg.py`). Only what is behind them is new.

- **City:** `cityA.py` (the original blocks), `cityB.py` (more to the right), `extras.py` (screens, signs, wheel, bridge), rendered by `wcity.py`.
- **Sky:** `wsky.py`. **Layers:** `wpack.py`.
- **Movement:** `live.py` and `page/js/live.js`. `bg.js` records the background, `comp.py` puts the clip in front, `sound.py` makes the rain track.

Set `CLIP` to the path of the vertical clip. The scripts expect the modules one folder up beside them.
