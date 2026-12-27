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
  core, improve on that. Go to the far left or right to get things. What to pick was confusing while balancing. Show the PR, like their
  screenshot of the whole tower. Make it possible to go up into space.
- The fourth version (commit `240a670`: edge pickups, no cards, height as the only number, towers up to space, PR line and photo) was
  **rejected**: too easy, and the names of the things were gone. "I still like the previous version better." So the third version is back
  (`fd349d0`, plus a save file that reads both). **Keep the cards with names and what each thing does. Do not make saving easier:** the fourth
  version had a stronger rescue (`save` 3.4 instead of 2.6), slower falls and slower swings for tall towers, and that is what made it easy.
- What the owner said about the third version with the PR photo and the space sky (26 December 2026): the power-ups let you ignore potholes, walls and
  the other trials; many power-ups do the same (snake, octopus, UFO all just keep the tower up); it should still make you go left and right.
  So: every object has one job of its own, helpers against the road rest after each use, dangers wait where you are, things are handed out at the
  edges. **Before adding an object, name the job nobody else has.** A test makes sure that ignoring the road costs you, even with everything open.
- An agent played this version from pictures while the game kept its own log: going to the edges was fun and the cards were always readable; the
  bathtub made the tower stand still, resting helpers were not noticed (the Z came after that), potholes could hide behind the tower. All three
  were changed after that ride. The branch in a pothole is what people really do in Indonesia.
- On 27 December 2026 the owner asked for reasons to come back: upgrades, skins or power, by playing more or playing better. So: stars for playing
  more, skins for playing better. No streaks, countdowns, boxes or coins. A reward must never make the road harmless (there is a test).
- **Look at what the browser really shows, not only at screenshots of a part.** The sliding garage hid the whole game on common phone sizes.
- **Measure every vehicle, not only the scooter.** In the third version the first scare came after 8 seconds on the scooter but after 75 to 90 on the
  truck, which is what the owner was riding. That is why it felt too easy. A test now checks the first scare on all of them.
- Two agents played the third version from pictures (26 December 2026, small sample, no ride ended in a fall): saving was understood from "Get
  under it!" and the arrow, the names helped, and the start (up to about 9 m) felt too easy. The start was not changed: ask the owner first.
- Change one thing at a time on top of what the owner likes, and say what changed. The PR photo and the sky up to space can be taken from
  `240a670` (`photo`, `record`, `heaven` in `js/view/show.js`, the sky shader in `js/view/world.js`) without touching the rules.
- Test drivers do not feel difficulty: they crashed sooner in the version the owner found too easy. Before a big change goes live, let somebody
  play it from pictures and compare it with the version before, without telling them which is which.
- **Balancing must be playable, not only watched.** Riding under a leaning tower has to save it. An earlier version punished exactly that and nobody
  noticed, because the test drivers never tried it. The tests now compare hands that help with hands that hold still: helping must win clearly.
- Tips should come about every ten seconds, take more than a second to fall, and about four in five should be saved by the test drivers.
- On 26 December 2026 the owner said yes to adding only the PR photo and the sky up to space to the third version, and asked for the YouTube
  upload. The package is in `upload/` (`node tools/pack.mjs` after every change). Only the owner can upload it: Playables is by invitation, and
  the portal needs their sign-in, their email address for the age rating, and their answers.
- `README.md` is the guide. After changing rules or the road run the tests and `tests/driver.mjs`: a normal first ride should last about a
  minute, skill must matter, and never steering must do worse than steering.
- The look is hand-painted food stall banners (spanduk) and truck art: white cloth, fat outlined letters, loud colours, dark outlines.
- Bali is the setting, with respect: no temples, offerings or ceremonies as jokes. Nobody and no animal gets hurt; people float down on parachutes.
- Everything is original. YouTube's rules in `demo-juicy.md` apply here too.
- Not tested yet on a real phone or inside YouTube. The Indonesian words were not read by a native speaker.
