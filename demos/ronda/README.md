# Ronda

A dispatch game for the browser. It is past bedtime, some kids are still up, and the night watch are the household
things kids mistake for monsters in the dark. Read the clue, work out the fear, build a team, and see if its shadow covers it.

Open `/demos/ronda/` (short link `/ronda`). Plain ES modules, no build step, no outside requests.

## The loop
1. A call: a kid's clue with a few marked hint words. How much of each fear there is stays hidden.
2. One to three places. Skills add up to one five-fingered shadow on the wall, one finger per fear.
3. The team walks there, is busy, and the job becomes ready. Now and then something comes up and only the ability you choose is tested.
4. Open the job: the need stands up in red behind the shadow and a moth settles somewhere on the red. Covered means asleep.
   The drawing is to scale, so the share of red that is covered is the real chance. `open()` in `rules.js` decides, the page only shows it.
5. Everybody walks back and rests. A job that goes wrong leaves them shaken, twice sends them under the bench.
6. Kids asleep teach the team. Points are spent at once, in the middle of a night or after it.

## Files
| file | what |
| --- | --- |
| `js/content.js` | every word and case: fears, monsters, pairs, houses, nights, kids, result lines |
| `js/rules.js` | shadow, coverage and how a night runs. Pure and seeded. All tuned numbers are in `TUNE` |
| `js/state.js` | the save (`ronda.v1` in localStorage), levels, which night is open |
| `js/main.js` | the page: clock, bench, slips, choices, results, training, sheets, keys |
| `js/icons.js` | the five fear signs and the buttons |
| `js/art/` | drawings: `monsters.js`, `town*.js`, `room.js`, `shadow.js` (the wall and the moth) |
| `js/audio.js` | all sound, made with WebAudio |
| `tests/` | `node --test demos/ronda/tests/*.test.mjs`, and `sim.mjs` for the difficulty of every night |
| `CONTRACT.md` | the brief the look was built from: colours, creatures, what each drawing module offers. Its rules section is out of date |
| `dev-*.html` | contact sheets for the drawings and sounds |

## Changing things
- **A new kid**: add a line to `CALLS`. Mark one hint per need of 2 or more with asterisks, in the order of `need`. Never name the fear.
- **Difficulty**: change `TUNE`, a row in `NIGHTS` or a `need`, then run `tests/sim.mjs` and compare the four players it prints.
- **What the player may know**: the clue, the shadow, and the need only after Potret has read it or the job is opened. No message may
  give it away sooner. The share covered is shown when a job is opened, never before.
- **Saves**: `mend()` in `state.js` keeps whatever makes sense from an old save. Never change `KEY` without a way to carry it over.
- **Trying things**: `?test` in the address puts `ronda` on `window` (`ronda.speed = 6`, `ronda.showIntro(5)`).
