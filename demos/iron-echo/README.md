# Iron Echo

A boxing game for the browser. Your webcam sees you move and your robot moves with you. Three opponents, a practice mode and a mirror. It also plays with keyboard and mouse.

Plain HTML, CSS and JavaScript modules. No build step, no server code, no accounts.

## Run it

Browsers only give a page the camera on `https` or on `localhost`, so use any static web server:

```bash
cd demos/iron-echo
python3 -m http.server 8000
# open http://localhost:8000/
```

Opening `index.html` as a file does not work. Use a current Chrome, Edge, Firefox or Safari on a computer with a webcam. Chrome and Edge follow you fastest.

## Play

Stand about 2 metres back with light in front of you, so your head, hands and hips are in the picture. After "Play with webcam" you never need to touch the computer:

- Raise one hand to move the pointer. Hold it on a button to press it.
- Setup asks for two poses, arms out and fists up. If one does not work it goes on by itself.
- **Block:** both fists up by your face. The two gloves on the screen light up and it says "Guard up". While it is lit, every punch lands on your gloves.
- **Dodge:** turn your shoulders, lean, or duck. The sign names what it saw. Then hit back while the opponent is open.
- **Punch:** straight out, round the side for a hook, or dip and drive up for an uppercut. Heavy punches cost steam. A guard brings it back.
- You do not need gloves. In tests with drawn people, red gloves were read no better than bare hands.
- Knocked down? Pump both fists overhead.
- Walk away and the fight waits. Come back and it carries on.

Keyboard and mouse:

| Keys | What they do |
| --- | --- |
| Click, right click | Left and right punch. Hold for a hook, with Shift for an uppercut |
| J K, N M, U I | Straight, hook, uppercut (left, right) |
| Mouse, arrow keys | Lean, slip and duck |
| W A S D | Step |
| Space | Block |
| R | Get up after a knockdown |
| V | Switch the view in a fight: behind your robot, or first person |
| Esc | Pause |
| F | Full screen |
| M | Sound on or off (in a keyboard fight M is a hook, so use the sound button) |

## How the tracking works

1. `js/track/tracker.js` opens the camera and hands each frame to a worker (`pose-worker.js`), which runs the MediaPipe pose model and returns 33 body points. It picks the accurate or the fast model to suit the computer.
2. `js/track/solver.js` turns the points into joint directions, scaled to the arm length it measured in setup. It smooths them when you hold still, lets fast moves through and looks a little ahead to hide the delay.
3. `js/track/lift.js` is a small network that tells how far each fist is in front of the body, which a flat picture does not show. It also guesses where the fist will be a moment later, so a fast punch does not trail behind. It was trained on drawn 3D people, not on recordings of real ones. `js/track/moves.js` turns a pivot of the shoulders into a slip.
4. `js/robots/rig.js` puts that pose on the robot. `js/fight/` works out contacts, damage and what the opponent does.
5. `js/main.js` ties it together. `js/ui.js` holds the screens and `js/stage/` the picture. `CONTRACT.md` describes the parts and their axes.

The first visit downloads about 23 MB of tracking files. They start loading on the title screen, unless the browser asks to save data.

## Tests

```bash
node --test tests/*.test.mjs
```

These need Node only. The pages in `tests/` show one part each in the browser: `ui.html` (every screen, for example `ui.html#rest`), `tracker.html`, `rig.html`, `designs.html`, `arena.html`, `fight.html` and `feel.html`.

`?debug` on the game shows the tracking delay in the camera picture and puts the main objects on `window`. `await step(60)` then moves the game on by exactly one second.

## Privacy

The camera picture is read on your own device and is never recorded or sent. The page loads its own files and nothing from other sites. Settings, setup measurements and progress are kept in the browser's local storage.

## Licences of the bundled files

- three.js: MIT, `vendor/three/LICENSE.txt`
- MediaPipe Tasks Vision and the pose models: Apache 2.0, `vendor/mediapipe/LICENSE.txt`
- Big Shoulders Stencil and Cabin fonts: SIL Open Font License 1.1, licence files in `vendor/fonts/`

The robots, arena, sounds, music, logo and names were made for this game.
