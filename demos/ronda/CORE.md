# Ronda: the core, second build

The systems below follow how a good dispatch game works, as closely as we can. Everything else is ours: names,
characters, calls, words, art, town, sounds. Never borrow a character, line, call, layout or look from another game or film.

## Premise
Night on the hill. When a kid is frightened enough, the fear gets loose in the house: a thing with weight, that shuts doors and
does not leave by itself. The watch goes in to face it. The watch are household things that woke up one night and never went back to
sleep: a curtain, a fan, a portrait. They are tired, proud, funny and not always kind to each other. If one is broken too
often or let go, it goes still: an ordinary curtain, for good. The player is **Post**, the voice at the watch post. Post never speaks.
Tone: a real night shift. Dry, tense, warm underneath. Spooky with teeth, for a teen or adult player. Kids are frightened and
in trouble, never injured, never mocked. No gore. Failing a kid must sting: the fear stays, and that kid calls again, worse.

## Abilities, in this order round the chart
`ABILITIES = ['might','nerve','speed','wits','comfort']`. Might: hold, shove, carry, block. Nerve: face it, stand still, go in first.
Speed: get there, catch, slip past. Wits: find, work out, trick. Comfort: calm, coax, talk round, keep company. Scale 0 to 10.

## The watch: start values [might, nerve, speed, wits, comfort]
| id | gloss | start | first power (known from the start of its second night) | second power (taught) |
| --- | --- | --- | --- | --- |
| gorden | curtain | 2 4 1 2 2 | Takes the fall: if the job goes wrong, only Gorden is hurt | Heavy cloth: +2 might beside somebody hurt |
| remah | crumbs | 1 2 4 3 1 | Many: +1 in everything if a place is left empty | Quick home: back in half the time |
| kipas | fan | 3 1 4 1 2 | Cannot stop: may be sent again without its rest; if that job goes wrong it goes down at once | Finds a lower setting: half the rest |
| potret | portrait | 1 3 1 5 1 | Seen it before: from the bench, one exact need shows on every slip | Stares it down: +2 for the team in a choice |
| payung | umbrella | shut 1 1 4 4 1, open 4 4 1 1 1 | Only in company: shut when it goes alone, open when somebody goes with it | Its own idea: you pick the shape |
| bantal | pillow | 1 2 1 2 5 | Somewhere to lie down: a hurt partner is mended if the job works | Stuffing: the first hurt of a night does not count |
| laci | drawers | 4 2 1 2 2 | Holds it shut: if a job with Laci goes wrong, the call stays open once more, for 25 s. Once a night | Bottom drawer: brings a second bandage |
| akar | pot plant | 4 3 1 1 2 | Takes root: every 40 s on the bench add 1 to might and nerve for its next job, up to 3 | Grows back: a hurt mends after 90 s on the bench |
Friends (start in step): gorden and kipas, potret and laci, payung and remah, bantal and akar.
Rivals: gorden and payung, remah and bantal, kipas and akar, potret and kipas.

## A call
`{id, house:'h1'..'h14', caller:{name, who}, title, said, todo:[1 or 2 lines], need:[5], slots 1..4, wait, work, min, max?, limit?, mark?, choice?, about?, after?, when?}`
- `said`: what the caller says down the line, 1 to 3 short sentences. `todo`: what the job asks, with 1 to 4 *marked* verbs that hint
  at the abilities. The player never sees `need`, only these words.
- `limit: {ability, max, text}`: goes wrong at once if the team is above it. The slip shows it. `mark: {ability, min, text}`: double experience if it works.
- `choice: {text, options:[{label, ability, need, ok, bad} , ... , {label, who:'bantal', ok}]}`: comes up halfway. **No luck**: it works if
  the team has that much, else it goes wrong. An option with `who` appears only when that monster is there, and always works.
- `about: 'potret'`: a call that touches one monster's own past. `after: {ok:'callId', bad:'callId'}`: a later call it leads to.
  `when: {call:'sari1', was:'ok'|'bad'|'missed'}`: only appears if that happened, on this or an earlier night.
- `wait` 22 to 60 s. `work` 8 to 20 s.

## Odds
Team = sum of abilities, at most 10 each. Both team and need are five-cornered shapes, corners at 72 degrees in the order above.
Chance = area of overlap / area of need, plus 5, 10 or 15 points for the level of a pair that is in step. Neighbouring abilities help each other because it is area.
What the player is told after the job is that number. Behind it: from 76% up it simply works, until that has saved the player three
times in a night, then the true odds. From 1 to 14% counts as 15%. The chance is **not** shown before sending.
Opening a finished job shows the need over the team, and a firefly bounces around inside the need and stops: inside the overlap it worked.

## What it costs
- Opening a slip, a result or a choice stops the clock. Otherwise it runs, and calls overlap on purpose.
- States: bench, out, busy, back, resting (10 s), down, still. Travel is shorter for a faster team (slowest member counts).
- **Goes wrong**: everybody who went is hurt: -1 in all abilities for the rest of the night. Hurt again: **down**, out for the night.
  Down on two nights running, or down in the last two nights: a scar, -1 in its best ability for good.
- From night 3 one **bandage** a night mends one hurt. From night 5 one **bell** a night gets one that is down back up, hurt.
- **Rivals** sent together before they have done 2 jobs that worked: 40% that one lets the other down, and the weaker one's abilities do not count. Friends never do.
- Bond: every job that works together adds one. Friends start at level 1, level 2 at 3 jobs, 3 at 6. Rivals become a pair in step at 5.
- Experience: needs added up / 4, rounded, to each who went, nothing if it went wrong. Rank n to n+1 takes 6 + 4n. Each rank is a point. Cap 10.
- **Missed** (nobody sent in time): counts against the night, and most missed kids call again, worse.
- **The cut**: after night 3 there is oil for seven. Of the two with the least experience, the player lets one go, for good. Its friend refuses every call the next night until somebody else has been sent first, and never takes a rival's place after that.
- After nights 2, 4 and 6: teach one of two offered monsters its second power. The other offer is gone.
- Every night ends in a review: worked, went wrong, missed, by name, a grade A to E, and who did best. A or B: one extra point for anybody.
- Nights: 1: gorden remah kipas bantal payung, 8 calls. 2: + potret, 10. 3: + laci akar, 12. 4: 13. 5: 14. 6: 15. 7: 16. About 200 to 300 s of clock each. Night 8: endless, ends at five gone wrong or missed.

## Files
`js/rules.js`, `js/state.js`, `tests/` rules owner. `js/calls.js` calls writer. `js/voices.js` voices writer. `js/crew.js` (the tables above, shared) lead.
`js/art/monsters.js` artist. Everything else lead. Old files `js/content.js` and `js/art/shadow.js` go away at the end.
