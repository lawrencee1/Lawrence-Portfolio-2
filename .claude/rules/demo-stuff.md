---
paths:
  - "/demos/too-much-stuff/**"
---

## Scooter game (`demos/too-much-stuff/`, "Too Much Stuff")

A test ride for a YouTube Playables game, chosen by the owner from a list of pitches on 26 December 2026. They rejected Juicy Heist because it
only mixed their three example games and had no real progression. So here: **growing is the game**, and each big thing must change how you ride.
Served at `/demos/too-much-stuff/` (short link `/stuff`), **redeploys on every push**, not linked from the homepage, `noindex`.

- What the owner said about the first version (26 December 2026): the wobble was fun but took too long to get there, the road was too easy, and
  there was no reason to play again because one ride showed everything. The second version answers that. Keep it that way: tall within ten
  seconds, a tower that tips ends the ride, lost things wait on the road, something always almost unlocked, not everything shown at once.
- What the owner said about the second version (26 December 2026): balancing is the fun part; it was unclear where to be to collect things and one
  side of the road left the picture; tall towers could not clear the water; bright colours painted on the road distract; more and crazier power-up
  objects that keep tall towers standing. So: only quiet white paint on the road, both sides always in view, and every big thing has a clear job.
- What the owner said about the third version (26 December 2026, on their own phone, with a tower of about 45 things): swinging and balancing is the
  core, improve on that. You should have to go to the far left or right to get things. Remove anything on the screen about what to pick, it is
  confusing while balancing. Show the PR, like their screenshot of the whole tower. Make it possible to go up into space. "Improve and remove as
  you'd like to keep it addicting." So: no choice cards, no lane paint, no build-or-ride-on fork, no stopping. Height is the only number.
  Before adding anything to the screen, ask whether somebody who is balancing could still ignore it.
- **Balancing must be playable, not only watched.** Riding under a leaning tower has to save it. An earlier version punished exactly that and nobody
  noticed, because the test drivers never tried it. The tests now compare hands that help with hands that hold still: helping must win clearly.
- Tips should come about every ten seconds, take more than a second to fall, and about four in five should be saved by the test drivers.
- It is a test of the loop until the owner says it is fun. Do not build the YouTube upload before that.
- `README.md` is the guide. After changing rules or the road run the tests and `tests/driver.mjs`: a normal first ride should last about a
  minute, skill must matter, and never steering must do worse than steering.
- The look is hand-painted food stall banners (spanduk) and truck art: white cloth, fat outlined letters, loud colours, dark outlines.
- Bali is the setting, with respect: no temples, offerings or ceremonies as jokes. Nobody and no animal gets hurt; people float down on parachutes.
- Everything is original. YouTube's rules in `demo-juicy.md` apply here too.
- Not tested yet on a real phone or inside YouTube. The Indonesian words were not read by a native speaker.
