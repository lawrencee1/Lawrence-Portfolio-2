# Ronda

A dispatch game for the browser. Some nights a kid is so afraid that the fear gets out and stands in the room. You are Post, the
voice at the watch post, and you choose who goes in: household things that woke up one night and never went back to sleep.

Open `/demos/ronda/` (short link `/ronda`). Plain ES modules, no build step, no outside requests.

`CORE.md` is the exact spec of the rules. The systems follow how a good dispatch game works. Characters, calls, words, art, town and
sound are Ronda's own, and have to stay that way.

## The loop
1. The drum knocks. A call has a voice, what has to be done with a few *marked* words, and one to four places. The need stays hidden.
2. Whoever goes adds up to one five-cornered shape. Friends get better together, rivals may let each other down.
3. They walk, are inside for a while, and sometimes need an answer. That is pass or fail on what the team has. No luck.
4. Opening the job lays the need over the team. The share covered is the chance. A firefly stops somewhere in the red.
5. Wrong means hurt until morning, hurt twice means down. The fear stays, the window stays black, and most of those kids call again.
6. After night 3 one of two monsters is let go for good. It sits on the bench as an ordinary thing from then on.

## Files
| file | what |
| --- | --- |
| `js/crew.js` | abilities, the eight monsters and their powers, friends, rivals, houses, nights |
| `js/calls.js` | the 119 calls. Families keep calling, and `when` and `after` make it depend on what happened |
| `js/voices.js` | who they are (read the top before adding a line), what they say, and 112 conversations |
| `js/rules.js`, `js/state.js` | the rules and the save (`ronda.v2`). Pure, seeded, tested. Difficulty: `TUNE.ask` and `TUNE.room` |
| `js/line.js` | who talks when, and what gets interrupted |
| `js/main.js` | the page |
| `js/art/` | `monsters.js`, `town*.js`, `room.js`, `lantern.js` (the chart), `fear.js` (what got out) |
| `js/audio.js` | all sound, made with WebAudio |
| `tests/` | `node --test demos/ronda/tests/*.test.mjs`, and `sim.mjs` for the difficulty of every night |
| `CONTRACT.md` | only for the look and the drawing modules. Its rules are from the first build |

`?test` in the address puts `ronda` on `window` (`ronda.speed = 8`, `ronda.save.next = 5; ronda.showIntro(5)`).
