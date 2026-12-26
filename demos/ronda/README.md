# Ronda

A dispatch game for the browser. It is past bedtime, some kids are still up, and the night watch are the household
things kids mistake for monsters in the dark. Read the clue, work out the fear, send the one whose fright is just enough.

Open `/demos/ronda/` (short link `/ronda`). Plain ES modules, no build step, no outside requests.

## Files
| file | what |
| --- | --- |
| `js/content.js` | every word and case: fears, monsters, pairs, houses, nights, kids, result lines |
| `js/rules.js` | how a fright is worked out and how a night runs. Pure and seeded. All tuned numbers are in `TUNE` |
| `js/state.js` | the save (`ronda.v1` in localStorage), practice, which night is open |
| `js/main.js` | the page: clock, bench, slips, dial, twists, bedroom cards, sheets, keys |
| `js/icons.js` | the five fear signs and the buttons |
| `js/art/` | drawings: `monsters.js`, `town*.js`, `room.js` |
| `js/audio.js` | all sound, made with WebAudio |
| `tests/` | `node --test demos/ronda/tests/*.test.mjs`, and `sim.mjs` for the difficulty of every night |
| `CONTRACT.md` | the brief the game was built from: look, colours and what each module offers. Where it differs, this file is right |
| `dev-*.html` | contact sheets for the drawings and sounds |

## Rules in short
- A call has fears that add up to 3. Team skill per fear is the best member plus half of the other, at most 5.
- Fright = weight times skill, 0 to 100. The yellow band depends on the kid's nerve. Under it is a giggle, over it a wail.
- A giggle gives one more try. A wail wakes the house next door, unless Gorden muffles it.
- When a slip has a gap, the player taps the fear the clue points to. The dial then follows that guess, right or wrong. The page
  never shows exact percentages: a playtest found they did the thinking and left the clue with nothing to do.
- Each job burns a candle, which makes the next fright less exact. Sitting on the bench relights them.
- The ring is the time left to send somebody. Once a team sets off, the kid waits for them.
- Kids from earlier nights stay away while there is anybody new (`met` in the save).
- The clock stops while a slip is open. The next night always opens, whatever the score.

## Changing things
- **A new kid**: add a line to `CALLS`. The clue must let a careful reader find the fear without naming it.
- **Difficulty**: change `TUNE` or a row in `NIGHTS`, then run `tests/sim.mjs` and compare the four players it prints.
- **Saves**: `mend()` in `state.js` keeps whatever makes sense from an old save. Never change `KEY` without a way to carry it over.
- **Trying things**: `?test` in the address puts `ronda` on `window` (`ronda.speed = 7`, `ronda.showIntro(5)`).
