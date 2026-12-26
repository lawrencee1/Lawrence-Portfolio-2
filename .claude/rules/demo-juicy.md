---
paths:
  - "/demos/juicy-heist/**"
---

## YouTube Playables game (`demos/juicy-heist/`, "Juicy Heist")

A raccoon robs tiny fruit planets, then the player smashes them. Made for YouTube Playables: the same files run on the site
(`/demos/juicy-heist/`, short link `/juicy`) and in the YouTube upload. It **redeploys on every push**. Not linked from the homepage.

- `README.md` is the guide, `NOTES.md` the research on popular Playables. Run `node --test demos/juicy-heist/tests/*.test.mjs` after
  any change, `tools/solve.mjs` after a change to levels, guards or lights, and always `tools/pack.mjs` last: the zip in `upload/` is committed.
- YouTube's rules decide: the SDK script stays the first script, no other outside address, no `localStorage` outside `js/web.js`,
  no page-visibility code, sound only through `platform.audioOn()`, no links out, no share buttons, no ads or paid items of our own,
  no `preventDefault` on Esc, no quit button, no X or mute icon near the top right corner, `gameReady` only after the loading picture is gone,
  no logos or words in the thumbnails. Checked on Google's pages on 26 December 2026; look again before an upload.
- Everything is original: name, raccoon, bottles, levels, sounds. The three games in the notes gave ideas for the genre only. Never copy
  their names, characters, art or levels.
- `vercel.json` gives this page YouTube's own security policy and lets it be framed, because YouTube's test tool opens it in a frame.
- `noindex` stays on until the owner decides otherwise. Use relative file paths.
- Not tested yet on a real phone, inside YouTube, or in YouTube's own test tool. The translations were not read by native speakers.
- Publishing needs the owner: developer access to Playables is by application. Steps and listing text are in `upload/LISTING.md`.
  Never submit anything for them.
