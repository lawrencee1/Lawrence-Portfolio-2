# Putting Too Much Stuff on YouTube

Rules checked on Google's own pages on 26 December 2026. YouTube Playables is **by invitation only** for now, so there are two cases.

## First: has your channel been let in?

Open the [Playables Developer Portal](https://www.youtube.com/playables_portal) signed in to YouTube as a manager of your channel.

- **You see "Add a new game":** go on with the four steps below.
- **You do not get in:** fill in the
  [interest form](https://docs.google.com/forms/d/e/1FAIpQLSdvdQ0lgIq2369aemj1O6w8R8FwGn9O5ARRGODDDUbVINCRJQ/viewform)
  and give this link to the game: https://lawrencenathan.vercel.app/stuff. Then wait for YouTube's answer.

## The four steps in the portal

1. **Details.** Upload `too-much-stuff-youtube.zip` and choose `index.html` as the entry point. Add the three thumbnails and the text below.
   Look at the ad settings: all ads are on by default, and the one before the game cannot be turned off. This game shows none of its own.
2. **Test.** Scan the QR code with your phone and play in the YouTube app. Try sound on and off, leaving and coming back, and turning the phone.
   YouTube asks for a test on a computer, in a phone browser, on Android and on iPhone. The test links are private: do not share them.
3. **Age rating.** Fill in the questions yourself, with your own email address. What is in the game: cartoon crashes, things fall over, people
   float down on parachutes, nobody is hurt. No blood, no weapons aimed at anybody, no gambling, no chat, no purchases.
4. **Review & publish.** Send it in. YouTube emails you when the review is done. Then you press Publish.

## Text to paste

- **Title:** Too Much Stuff
- **Genre:** Action (or Arcade, if the list has it)
- **Short description:** Everyone adds one more thing to your scooter. Balance the pile, save it when it tips, and see how high you can go.
- **Long description:** You ride a little scooter across an island, and at every stop somebody hands you one more thing: a sofa with a granny, a
  bathtub, a sumo wrestler, a giant snake that wraps around it all. The pile sways and leans. Ride under it before it tips! Build villages, win
  back what you dropped, and stack your tower past the clouds and up to the moon. The things you carry often earn stars and grow stronger, and good
  riding earns new skins for your scooter: tiger, batik, lava, dragon, gold and more.
- **Language:** English. The game itself also speaks Indonesian.
- **Search words:** balance, stacking, tower, scooter, funny, physics, one finger, island

## Files in this folder

| File | What it is |
| --- | --- |
| `too-much-stuff-youtube.zip` | The game. Make it again with `node tools/pack.mjs` after every change |
| `thumb-16x9.png`, `thumb-1x1.png`, `thumb-5x7.png` | Thumbnails, real pictures from the game without text or logos, as YouTube asks |
