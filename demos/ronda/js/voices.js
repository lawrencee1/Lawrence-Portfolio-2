// Who they are, what they say on the line, and what they say to each other. Words only, no logic.
//
// WHO THEY ARE. Read this before adding a line. Adults on a night shift. They call each other "it". Remah is "they".
//
// GORDEN, curtain. Says it was "in the theatre". It hung on Popo Lan's landing, then, cut shorter, round bed four at the clinic for twenty-six years. Wants
//   to be looked at, and to be stood behind. Ashamed of a boy in bed four who lay awake all night while it stayed still. Finished sentences, verdicts, hems,
//   entrances. Never says sorry or afraid: "there was a draught". Needs Kipas, who gives it wind and knows. Cannot stand Payung, who was in the clinic's
//   umbrella stand and saw.
// REMAH, crumbs. Years of one family's table, the last of it a birthday cake. Then there was a row and the father locked the room. Want to be kept on
//   purpose. Ashamed that one of them left and nobody noticed when. Always "we", never "I". Counts (411, should be 412), votes, minutes, factions: the toast
//   lot, the cake end, the krupuk. Will not say broom. Need Payung, who carries them in its folds. Cannot stand Bantal, who has the missing one in a seam
//   and will not say so.
// KIPAS, fan. Twenty-two summers beside Pak Darma in the ferry ticket office, then taken in to be mended for a rattle and never collected. Wants to be asked
//   to stay on. Ashamed, and afraid: it is not plugged in, and does not know that it would start again. So it asks to go out again when it should sit, and
//   that is how it gets broken. Commas, no full stop till it runs out, swings away and comes back. Never says tired. Needs Gorden, something to blow at.
//   Cannot stand Akar, who does not answer, or Potret, who does not laugh.
// POTRET, portrait. Hung in the second-hand shop at Clove Corner. Wants one person to know the face. Ashamed to have hoped so long: it was a painter's
//   sample. Exact, formal, what it saw and which side. NEVER a contraction. Says "the face" or "this face", never "my face". Makes one joke a night and
//   denies it. Needs Laci, who stood on its right for nineteen years. Cannot stand Kipas, who blows it crooked and guesses out loud who it was.
// PAYUNG, umbrella. Left behind by somebody who took a ferry, nine years behind the guard's door, then left everywhere else. Wants somebody to come back for
//   it. SHUT when it is alone: small, quick, clever, polite, looks for the back door, says sorry. OPEN in company: loud, grand, first through the door,
//   means every word, and is ashamed of it after. It can only be brave in front of somebody. Needs Remah, who like it both ways. Cannot stand Gorden, who
//   goes in first, and has still told nobody about bed four.
// BANTAL, pillow. Years of lodgers at the boarding house on the Kite Stairs. Wants to mean it again. Ashamed that "there, there" is sometimes only a noise
//   it makes. Level, short, gives small orders, starts a story and stops: "No. Never mind." Never repeats what it was told. Swears a little. Needs Akar,
//   eleven years in the same room, for the quiet. Cannot stand being searched by Remah, and lets them hate it, because the small one asked it not to tell.
// LACI, chest of drawers. Sold with everything still in it. The third drawer has always been stuck and it does not know what is in there. Wants somebody to
//   come back for one single thing. Ashamed of a letter that slipped behind a runner and was never posted. Answers everything with an object and who had it
//   before. Never says empty. Opens the wrong drawer first. When a job is lost it is the one still leaning on the door. Needs Potret, who likes to hear the
//   list. Has no enemy, and minds a little that nobody has noticed.
// AKAR, pot plant. On the sill in Bantal's old room, turned round every week by whoever dusted, then on the roof next door, where a woman talked to it every
//   morning until she went abroad. It never answered her. Wants to be in the ground. Ashamed: there were two in the pot, and it took the light. A few plain
//   words, mostly under six. Water, light, soil, waiting. The longer it sits the stronger it gets, and it says less about it, not more. Never asks a
//   question, except once (stop6). Needs Bantal. Cannot stand Kipas, and is the only one who has seen that Kipas is frightened.
//
// HOW TO PLAY IT
// - PAYUNG has two voices. In every list the 1st, 3rd and 5th lines are SHUT, the 2nd, 4th and 6th are OPEN. The exceptions: `alone` and `refuse` are all
//   shut, `with` is all open, `price` is either. A TALK may carry `shape`, the shape Payung speaks in there. It can be ignored.
// - The two who may be let go are the two who worked hardest, so the pleas are tired and proud, never pathetic. `pleaDown` is for one that has been down.
//   `price` is for coming back hurt from the thing only that one can do. `arrive` is for the night Laci and Akar turn up.
// - `rest` is for sitting down. `tired` is for being tapped when it is not ready. `grief` is for the first night after. Laci has one extra list, `holds`, for the
//   moment it keeps a lost job open. Only `with`, `grief` and `refuse` name anybody, so every other line is safe whoever is left.
// - TALK `who` is everybody who must still be on the watch: the speakers, and anybody they speak of as if in the room. Ids that end in a number are threads,
//   in order, and the nights of one thread never overlap. Every part makes sense alone. max 8 means it may also be heard in the Long Night.

export const VOICE = {
  gorden: {
    picked: ['Naturally.', 'Me? Well. If you want it done with some dignity.', 'I was wondering when you’d get to me.', 'One moment. I’m not going out with my hem like this.', 'Again. People do ask for me.'],
    sent: ['On my way, Post. At a proper pace.', 'Somebody hold that door. I won’t be rushed through it.', 'It can have the house. It can’t have the doorway.', 'I know the place. Dreadful blinds.', 'I hope they’ve swept. I’ll be wearing that floor all night.'],
    alone: ['Just me, then. I’ll fill it.', 'By myself. I’ve stood up on my own for longer than this.', 'Nobody with me. Good. Then nobody saw anything.'],
    worked: ['It’s gone. It looked at me, and it reconsidered.', 'Done. The child wanted me across the door, so I stayed across the door.', 'I barely moved. That’s the whole skill of it.', 'The child held on to my corner for a while. We needn’t discuss it.', 'There. That’s how one does it, if anybody was watching.', 'I was magnificent. I don’t suppose anybody saw.'],
    wrong: ['It went round me. It’s still in there.', 'I stood where I should have stood. It wasn’t enough. Nobody needs to hear that.', 'The child asked if I was coming back. I said of course. Post, I said of course.', 'No. No, it’s got the whole house now.', 'There was a draught. I lost my footing. There was a draught.'],
    hurt: ['It’s a tear. A small one. Nobody is to look at it.', 'I’ve lost a ring off the top. It’s only a ring.', 'Aduh. That was my good side.', 'Ripped, along the seam. Seams can be done again. I’m told they can.', 'Somebody has trodden on my hem, and I believe it was me.', 'I’ve gone threadbare in one place. It isn’t a place I discuss.'],
    sentHurt: ['With this hem? Fine. Keep the lamps down.', 'I can still stand in a doorway. Don’t ask me for anything else.', 'I’ll go in on the other side. The side that’s still presentable.'],
    down: ['Put me over the back of a chair. Not that chair.', 'I’m on the floor, Post. I don’t do floors.', 'That’s me finished. Tell them I walked out. Say I walked.', 'Leave the lamp on, would you? I don’t care for floors in the dark.', 'I shall need folding. Somebody with clean hands.'],
    price: ['There. Nobody else could have done that, and it only cost me a hem.', 'It worked. I’m torn from here to here, and it worked. Do say you were watching.', 'I’d do it again. Not tonight. Somebody bring me a chair.'],
    back: ['Back. That hill gets steeper and nobody says so.', 'I’m in. Who’s had my hook?', 'I’d like to be left alone now, so do sit near me.'],
    rest: ['I’m airing. Talk to somebody else.', 'One minute with the weight off the rail.'],
    refuse: ['There’s no air in this room, Post. You know why. I’m not going.', 'Kipas would have talked me into it by now. So, no.', 'Ask me when you’ve asked somebody else.'],
    rankup: ['Better? I’ve been this good for years. You’ve started looking.', 'Don’t clap. Well. Once.'],
    tired: ['I’m creased to the bone, Post. A moment.', 'Not yet. I’ve been on my feet since before you had a lamp.'],
    bandaged: ['White. On this. Well, it holds.', 'Not so tight. Oh. It’s very neat.'],
    bell: ['Who’s ringing? I was perfectly happy being a rug.', 'I’m up. One side of me is up.'],
    with: {
      kipas: ['Kipas, from the left this time. Not straight up.', 'A bit of wind at the door. Not a lot. You know how much.', 'You talk, I’ll stand. It’s always worked.'],
      payung: ['You can go in second. I have some experience of first.', 'Must you open? You only do it because I’m looking.', 'Not indoors, Payung. It’s bad luck and it’s worse manners.'],
      bantal: ['You do the talking to. I’ll do the door.', 'If I go down, Bantal, I’d like it to be on you.', 'You won’t tell them what I’m like afterwards. You never do.'],
      laci: ['If I come apart, have you got thread? Any colour. No. Not any colour.', 'You take the wall, I’ll take the window. Try not to rattle.', 'Side by side we’re practically a bedroom.'],
      remah: ['All of you behind the hem. If one of you tickles, I’m going home.', 'Stay where I can’t step on you. I do try.', 'You count, I’ll stand. Tell me a good number.'],
    },
    grief: {
      kipas: 'I keep leaving a pause for it to talk over.',
      payung: 'I went in first tonight. Nobody argued. I waited, in case somebody argued.',
      remah: 'I still look at the floor before I put a foot down. I expect I’ll do that for years.',
      potret: 'There’s a pale square on the wall. I’ve been standing in front of it.',
      bantal: 'It knew what I was like at four in the morning. Now nobody knows that.',
      laci: 'I’ve a loose thread, and nobody to be rude to about it.',
      akar: 'I’ve left the window clear. Habit. It liked the left side.',
    },
    plea: 'If it goes by work, I’d have been insulted to be left off. I stood in every door you gave me, Post, I’m worn through at the hem, and I’d do it again tomorrow. I’ll stop there. It creases me.',
    pleaDown: 'You’ve seen me on the floor, Post, so I won’t pretend about that. I’m standing now, you’ll notice. If it’s to be me, let it be because I went out too often, and not because I fell.',
    last: 'Put me at a window. And leave it open. I know what I’ve said about draughts.',
    stays: 'We did the same work. Exactly the same work. Somebody see to that door, it’s letting the cold in.',
  },

  remah: {
    picked: ['Us? All of us? All right, all of us.', 'We voted. It was close. We’re coming.', 'Hang on. Counting. Hang on.', 'Yes. The toast lot say no. They’re coming anyway.', 'Present. Present. Present. Somebody’s asleep. Present.'],
    sent: ['Going under the door. Nobody ever guards the bottom of a door.', 'Left side of the road, left, LEFT. Sorry, Post. Talking to ourselves.', 'We’re already half there. The front half.', 'Does that house have a. You know. With a handle. Just say yes or no.', 'In twos. Stop pushing. Who’s pushing?'],
    alone: ['Alone? There’s four hundred of us. Speak for yourself.', 'Just us. Good. We find other people crowded.', 'On our own, all together. Somebody sing. Not you.'],
    worked: ['It can’t chase all of us. It tried. It had to sit down.', 'Carried, four hundred to eleven. We don’t talk about the eleven.', 'The kid put a biscuit on the floor for us. On purpose. Post, on purpose.', 'It’s out, the door’s shut, we’re all here. Nearly all. Counting.', 'We won. We’d say how, but there are several versions.', 'It’s over. The cake end are crying. They cry at everything.'],
    wrong: ['It stamped. By the time we’d got ourselves together it had the door.', 'The kid thought we were ants, Post. We made it worse.', 'We split up. We said we wouldn’t split up.', 'It’s still in there. We can hear it from the step. All of us can.', 'Nobody’s talking. Four hundred of us, and nobody’s talking.'],
    hurt: ['Some of us are dust, Post. Give us a minute.', 'We’re fine. Thirty of us aren’t. We’re fine.', 'Trodden on. It’s just a thing that happens to us. It still happens.', 'The krupuk took the worst of it. They’re brittle. Don’t tell them we said.', 'We’ve lost our places. Everybody stand still. Who was next to who?', 'The front row’s gone quiet. The front row’s never quiet.'],
    sentHurt: ['There’s less of us than you think. We’ll go closer together.', 'Motion to stay in. Defeated, by three. We’re coming.', 'Carry the small ones. All right, we’re all small ones. Carry the smaller ones.'],
    down: ['We can’t find the middle of us. Don’t let anyone sweep.', 'We’re all over the stairs. Put a chair over us so nobody walks.', 'Stop counting. Somebody tell them to stop counting.', 'We’re under a cupboard. We don’t know whose. Somebody bring a light. Not a brush.', 'Can somebody else do the count tonight? We can’t get past ninety.'],
    price: ['We all went in and we all came out, and some of us came out smaller.', 'There’s a motion never to do that again. Nobody will second it.', 'That’s the bravest thing we’ve ever done, and half of us had our eyes shut.'],
    back: ['In. Shut the door. Wait. Wait. Now shut the door.', 'Back. Four hundred and something. Say four hundred.', 'We’re home. The front half’s asleep already.'],
    rest: ['In a pile. Don’t breathe on us.', 'Shh. The toast lot are down. Don’t you dare.'],
    refuse: ['We used to go up that hill in Payung’s folds, out of the wind. We’re not walking it.', 'It’s a no. It’s all of us. It’s never been all of us before.', 'We asked for hands up. Nobody put a hand up. Ask somebody else, Post.'],
    rankup: ['We’ve improved. The cake end say it was them.', 'More of us agree than usual. That’s what that is.'],
    tired: ['Half of us are asleep and the other half are holding them up.', 'Not yet. We’re still arriving.'],
    bandaged: ['One bandage, four hundred of us. We’ll take turns.', 'Who did you put it on? Oh, they’re thrilled. We’ll never hear the end of it.'],
    bell: ['Everybody up. Who’s this? That’s lint. Fine. Lint, you’re in.', 'We heard it. It took a while to go round.'],
    with: {
      payung: ['In the folds, everyone. Payung, don’t open till we say.', 'We like you both ways, by the way. It came up. We thought you should know.', 'Shout before you open. We were in that tree for an hour.'],
      bantal: ['We’re not talking to you. The ones at the back say hello.', 'You’ve got one of ours. We’ll do the job. You’ve still got one of ours.', 'Don’t lie on us.'],
      kipas: ['Point that somewhere else. Point it at the thing.', 'We’ll walk behind you, Kipas. It’s not personal. It’s wind.', 'On three you blow and we’ll be everywhere. Then we’ll need ten minutes.'],
      akar: ['We’ll ride in the saucer. You won’t notice.', 'We keep getting there and coming back to see how you’re doing.', 'Akar, say something, so we know which way’s up.'],
      laci: ['Is there cake in there? We’re only asking. We might know it.', 'The left corner’s ours. Don’t tidy it. We know where everyone is.', 'You go in the front. We’ll come out of your keyhole.'],
    },
    grief: {
      gorden: 'We used to walk along under the hem. Now it’s just floor.',
      kipas: 'No wind. We can sit anywhere we like. We don’t like anywhere.',
      potret: 'It never once took us for dirt. Go through the minutes. Not once.',
      payung: 'Nothing to come home in. It’s not even raining hard, Post. We’re soaked.',
      bantal: 'One of ours was in that pillow. So it’s not just Bantal. Count it properly, Post.',
      laci: 'There was a corner in there with our name on it. Well. Our outline.',
      akar: 'The saucer’s dry. We sat in it anyway. In shifts.',
    },
    plea: 'We voted on whether we’re tired, and we are. But every door you showed us, we got under it, Post. We’d like to go on being here. That’s three hundred and ninety for, and the rest are asleep.',
    pleaDown: 'We were all over the stairs, that time, and somebody came and got us. Nobody ever picked us up on purpose before. We’d have worked twice as hard for that, Post, only we already were.',
    last: 'Don’t sweep. That’s all. That’s what we all came up with. Don’t sweep.',
    stays: 'One of us started to cheer. We’ve spoken to them.',
  },

  kipas: {
    picked: ['Yes, me, good, where, doesn’t matter, tell me on the way.', 'Finally, I mean it’s been a minute, it’s been less than a minute, let’s go.', 'Ready, been ready, I was ready before it rang.', 'Is it upstairs, I like upstairs, it’s hotter, people are glad of you.', 'Me again, lovely, keep them coming, don’t leave gaps.'],
    sent: ['Going, going, which side of the road, never mind, both.', 'Last boat’s not even tied up and I’m past the corner, look at that.', 'Talk to me while I walk, Post, or don’t, I’ll do both halves.', 'Out the door, forgot something, didn’t forget anything, out the door.', 'If it’s big I’ll be quick, and if it’s quick I’ll be, well, also quick.'],
    alone: ['On my own, that’s fine, I’ll talk to the stairs, I’ve talked to worse.', 'Nobody else, right, so if it goes quiet on the line, that’s not me, I don’t go quiet.', 'Just me, no, I like it, I just say everything out loud, it’s from the office.'],
    worked: ['Gone, out the window, I helped it along, who’s next, don’t sit me down.', 'That went well, did that go well, that went well.', 'Room’s cool, kid’s breathing slow, I stayed on low till it went even, what’s next?', 'Done, what’s that noise, that’s nothing, that’s my bearing, send me again.', 'The kid said leave it on, Post. Leave the fan on. Anyway. Anyway, who’s next?', 'Hear that door go, that was it leaving, that was us, keep going, keep me going.'],
    wrong: ['I was going too fast, I went straight past the door, Post, I went past the right door.', 'No, it’s still in there, let me go back in, let me just go back.', 'The kid asked me to listen and I kept talking, I just kept talking.', 'Give me another one, a quick one, don’t let me sit here with this.', 'It leaned on me. That’s all it did, it leaned, and everything I had went slow.'],
    hurt: ['That’s a bent blade, that’s nothing, it only ticks on the one side, hear it, nothing.', 'Something’s rattling, is it me, don’t say if it’s me.', 'Still going round, see, still going round, just not in a circle.', 'Ow, no, fine, keep talking, somebody keep talking.', 'My guard’s come loose, so mind your fingers, mind your everything, I’m fine.', 'That’s not smoke, that’s dust, that’s old dust, that’s been there for years.'],
    sentHurt: ['Good, yes, it’s better if I’m moving, it only hurts when I, anyway, going.', 'I pull to the left now, so I’ll aim right, I’ve worked it out.', 'If the ticking gets loud just talk over it, I do.'],
    down: ['Don’t switch me off. I’ll lie here, I’ll be no trouble, just don’t switch me off.', 'I said one more. I always say one more. I’d have said it again.', 'Is it still going round. Somebody look. Is it going round, even a bit.', 'I’m only lying down to look at something, I’ll be up when I’ve looked at it.', 'It’s gone very quiet, is that me, say it isn’t me, say it’s the road.'],
    price: ['That was me, that was only me, nobody else could’ve, ow, who’s next?', 'Something’s come off, I heard it go, doesn’t matter, did you see that kid’s face?', 'It worked, it worked, don’t touch that side, it’s hot, it worked.'],
    back: ['Back, what did I miss, nothing, good, something, what?', 'In, don’t get my chair, I don’t want the chair, what’s ringing?', 'I’d sit but I don’t, so I’ll stand here and be a nuisance.'],
    rest: ['This is me resting, this is what it looks like.', 'Low, I’m on low, this is low.'],
    refuse: ['There’s nothing to blow at. It’s a rail, Post, I’m blowing at a rail. No.', 'I know there’s a kid, I know, send one of the others, I can’t seem to get round to it.', 'I went to the door and nobody said from the left. Gorden always says from the left. So no.'],
    rankup: ['Is that a new speed, that’s a new speed, oh, I’m going to be unbearable.', 'Better, faster, what do I do with it, never mind, I’ll find something.'],
    tired: ['I’m not, I’m not, that’s just the noise I make now.', 'Ten seconds, call it five, call it nothing, I could go now if you said.'],
    bandaged: ['Is that on the blade, will it fly off, if it flies off, duck.', 'Oh, that’s quiet, you’ve got rid of the tick, I’d got used to the tick.'],
    bell: ['Yes, what, I was going the whole time, wasn’t I, tell me I was going the whole time.', 'Up, up, there’s so much under that bench, you wouldn’t believe it, up.'],
    with: {
      gorden: ['From the left, I know, from the left, I’ve got it, you just come in.', 'They never see it’s me doing the wind, that’s fine, I know it’s me.', 'If you go down I’ll pick you up on the way round, I won’t even slow down.'],
      akar: ['Say something. Anything. It’s a long way up that hill, Akar.', 'I’ll go ahead and come back and go ahead, you just do your step.', 'If your leaves go crispy that’s not me, that’s, all right, that’s me.'],
      potret: ['Lawyer. No. Ferry inspector. I’ll have it before we’re at the gate.', 'Don’t look at me like that, you look at everybody like that, don’t though.', 'I’ll keep it low, and if you go crooked say so, you never say so.'],
      remah: ['I’ll hold my breath till you’re past, I can do nearly a second.', 'Everybody tucked in, no, properly, last time I was apologising for an hour.', 'How many of you is it, keep telling me, it’s a long walk.'],
      bantal: ['You do the quiet bit, I can’t do the quiet bit, I’ll be outside doing the rest.', 'Does it bother you, the noise, people used to sleep to it, one man did.', 'Tell me when to hush, just put a corner on me or something.'],
    },
    grief: {
      gorden: 'I still go from the left. There’s nobody in the doorway, and I go from the left.',
      remah: 'I could go on full now, nobody on the floor to mind, so I’ve been on low all night.',
      potret: 'I’d got it, I’d worked out who it looked like, I was saving it for tonight.',
      payung: 'Both of it said it’d race me down the Kite Stairs. I’d have let one of them win.',
      bantal: 'Who do I ask if I’m too loud? I’m asking everybody. Nobody will say.',
      laci: 'It had a fuse in the top drawer that fits me. It kept that. Who keeps a fuse?',
      akar: 'All I wanted was for it to say something, and I got used to it, and now, anyway.',
    },
    plea: 'It’s my own fault, the oil, I kept asking, I’d have gone to every one of them. I’m not plugged in, Post, I never have been, I just go. If I stop I don’t know that I start again, and I’d sooner not find out.',
    pleaDown: 'You’ve seen me flat on my side, and I was still going round, a bit, I was, somebody looked. I said one more every time, Post, and I meant it every time. I’d say it now.',
    last: 'Is it still going round. Don’t tell me. Somebody talk, somebody just',
    stays: 'So I carry on, do I, all right, carrying on, somebody say something, please.',
  },

  potret: {
    picked: ['Yes. I saw you looking.', 'You hesitated. I will come anyway.', 'I had already got down from the wall.', 'You need not tell me which house.', 'If it has eyes, I am the right choice. If it has not, I am still coming.'],
    sent: ['There are two ways in. It will be watching the other one.', 'Tell the caller to look at the door, and at nothing else.', 'Keep me upright, please. I think badly at an angle.', 'A light has come on up there since they rang. I do not think it was them.', 'I have seen that gate before. I could not tell you when.'],
    alone: ['Alone. That is how I was painted.', 'By myself. Then there is nobody to introduce.', 'Nobody beside me. I shall have to be right the first time.'],
    worked: ['It blinked first. They do.', 'It was behind the door that it kept not looking at.', 'The child asked whose grandfather I was. I said yours, for tonight.', 'Settled. It lied twice, and both times it looked left.', 'The room is empty now. I looked in all the places a child would.', 'I was right. I take no pleasure in it. A little.'],
    wrong: ['I saw what it was going to do. I was not quick enough for it to matter.', 'The child had been calm, Post. Then the child saw this face.', 'I was wrong about the cupboard. Write it down. I was wrong.', 'It is still there. It knows now that I was guessing.', 'I do not forget things. Most nights that is useful.'],
    hurt: ['The glass has gone. The face is not marked. I had somebody check.', 'There is a crack across the left eye. I can see round it.', 'The frame is chipped. It was never gold, so nothing is lost.', 'That was only the corner. I felt it in the middle.', 'One of my two nails has gone. I mention it so that nobody leans on me.', 'There is a scratch from the collar to the third button. I can feel it in both.'],
    sentHurt: ['I see two of everything. I will speak to the one on the left.', 'If a piece of me falls off, please have somebody note where.', 'Very well. I do not need the glass to look.'],
    down: ['Turn me to the wall, please. I would like to rest the eyes.', 'I am face down, Post. I can describe the floor, if it helps.', 'Somebody is standing over me and I cannot tell who. I do not like that at all.', 'I have lost the glass, and the string, and the end of what I was saying.', 'I can see the ceiling. I was not painted to look at ceilings.'],
    price: ['It wanted somebody to look at. I have never been looked at so hard.', 'I would not call it pain. I would call it a crack, on the left, as long as a finger.', 'It was mine to do. Please do not straighten me just yet.'],
    back: ['I have returned. Somebody has moved the kettle.', 'There are more people awake on that hill than have rung us.', 'Straighten me. Left. No. Left. Nobody ever believes me about left.'],
    rest: ['I am not asleep. The eyes do not close. Carry on.', 'I will look at the wall for a while. It is a good wall.'],
    refuse: ['No. I am looking at where Laci stood, and I have not finished.', 'There was a paper of mine in the bottom drawer. I never asked to see it. Not tonight.', 'I can see what you need from here, Post. The answer is no.'],
    rankup: ['I noticed more than I did last night. It was all there last night.', 'Thank you. I am smiling. You will have to take that on trust.'],
    tired: ['The eyes are tired. The face will not show it. It never does.', 'I have begun to see things that are only coats. Wait a little.'],
    bandaged: ['Not over the eyes. Thank you. Slightly less over the ear.', 'Good. Now the face looks as if something has happened to it.'],
    bell: ['I was somewhere with a garden. No. It has gone. What do you need?', 'Upright again. What did I miss? Do not tell me. Let me look.'],
    with: {
      laci: ['Stay on my right, please. You always have.', 'You carry, I will look. It was the same in the shop.', 'What is in the top one tonight? Tell me as we walk. I like the list.'],
      kipas: ['You may guess once. Then we work.', 'If you turn your head while I am speaking, I will stop speaking.', 'Talk, if you must. I will nod. That was a joke. I cannot nod.'],
      gorden: ['You pose. I will watch what it does while it looks at you.', 'Do not tell the caller about your career. There is not time.', 'You favour your left side when you are nervous. If it is clever it will see.'],
      remah: ['Good evening. One of you is standing on a nail.', 'Go under, and come back and tell me what it has on its feet.', 'One of you tell me what you see. One. Not a vote.'],
      akar: ['We shall not need to talk. I am looking forward to it.', 'You stand in front of it. I will stand in front of the child.', 'After you, Akar. I have the time.'],
    },
    grief: {
      gorden: 'I notice the window now. I never used to have to.',
      remah: 'I could tell them apart. I do not think I ever mentioned it.',
      kipas: 'It guessed wrong every night. I have been waiting for tonight’s.',
      payung: 'Somebody short used to straighten me when the lamp was low. I have been crooked since six.',
      bantal: 'It said nobody needs a face in the dark. I should have asked it to say that twice.',
      laci: 'There is a clean rectangle on the floor. I have described it to myself nine times.',
      akar: 'It turned a little every day. Nobody else saw. It was nearly facing us.',
    },
    plea: 'I have looked very hard at that hill for you, Post, and I am more tired than the face will show. I do not know whose face it is. I would like to be here if somebody does. I notice you are already looking at the other one.',
    pleaDown: 'I have been face down on somebody’s stairs for you, Post. I can describe every step. I would do it again, and I would like to be asked. I notice that you are already looking at the other one.',
    last: 'If somebody comes who knows the face, tell them it was looking out for them.',
    stays: 'You looked at me for longer than you looked at the other. I would rather not know why.',
  },

  // 1st, 3rd, 5th: shut. 2nd, 4th, 6th: open. `alone` and `refuse` are all shut, `with` is all open.
  payung: {
    picked: ['Oh. Me. Are you sure? No, I’ll go.', 'Ha. Good choice. Which door?', 'Yes. Sorry. I was just by the exit.', 'Finally. Something my size.', 'I can be quick. Then I’m in the way for less time.'],
    sent: ['I’ll go round the back. There’s usually a back.', 'Straight in at the front. Tell them to move the bicycle.', 'Keeping to the wall. It’s raining a bit. I don’t mind, I’m only saying.', 'Ayo. Up the middle. Let it damn well rain.', 'If I’m late it’s probably nothing. You don’t have to come and look.'],
    alone: ['By myself? I did nine days by myself on a bus. I can do a house.', 'Nobody? No, that’s fine. I’m cleverer when nobody’s there. I’m just not very big.', 'On my own, then. I’ll be in and out. They won’t even have to thank me.'],
    worked: ['It’s gone. I only tripped it. It was mostly the stairs, really.', 'Did you see that? I opened and it just left. I’d have left.', 'They’re all right. I waited in the hall till they were properly all right. Was that allowed?', 'Blocked the whole landing, wall to wall. It had nowhere to be.', 'I found the gap it came in by. I’ve wedged it. With me, for a bit.', 'Send somebody with me again. I’m not like this by myself.'],
    wrong: ['I saw a gap and I went out through it. I didn’t mean to go without the kid.', 'I said nothing gets past me. Out loud. I said it to the kid.', 'Sorry. I’m sorry. I haven’t got anything clever. It’s still up there.', 'It blew me inside out. In front of everybody. I was meant to be the brave one.', 'I was the wrong shape for it. I’m always the wrong shape for it.'],
    hurt: ['One rib. It’s only one. I’ve got seven others.', 'Bent. So what? I’ve been shut in better doors.', 'There’s a hole. It’s small. You’d only notice if it rained.', 'Is it showing? Don’t laugh. Is it showing?', 'Something clicks when I walk. It’s not me being nervous. It’s not only that.', 'That’s my handle loose. Well, don’t stand there, hold the other end!'],
    sentHurt: ['I don’t quite close. I’ll hold it together. I’ll be quick.', 'A bad rib and half a roof. Lovely. Out of my way.', 'All right. If I’m slow, it’s the rib. It’s not that I don’t want to.'],
    down: ['Put me in a corner somewhere. I won’t drip.', 'I’m inside out, Post. Don’t let the others see.', 'You’ll come and get me? It’s only that people say they will.', 'That’s every rib I’ve got. Still. Did you hear the noise it made? That was me.', 'I folded. I’m sorry. I just folded.'],
    price: ['That was me? I did that? I’d like to sit down now. Or fall down. I’m not fussy.', 'It bent two ribs and I held. I held, Post. Write down that I held.', 'That’s another rib. I don’t care. Did you see how big I was?'],
    back: ['I’m back. I came straight back. I always do, if it’s up to me.', 'Did anybody miss me? Say yes.', 'Hello. It’s only me. Don’t get up.'],
    rest: ['Just drying.', 'Leave me up. No. All right. Help me down.'],
    refuse: ['There’s still two of Remah in my folds. If I go out I’ll lose them. Please.', 'I’ve been trying to open. It doesn’t go. There’s nobody under here.', 'Somebody else, please. I’d only stop halfway and listen for them.'],
    rankup: ['Oh. Are you sure that’s mine?', 'About time. Tell the others. Tell them twice.'],
    tired: ['Sorry. I’m stuck halfway. One second.', 'I’m not tired. I’m wet. It’s heavy, being wet.'],
    bandaged: ['That’s kind. You didn’t have to use the good one.', 'Tighter. It’s got to hold in a wind.'],
    bell: ['Oh. You came back for me.', 'Who rang? Stand back, all of you. I’m coming up!'],
    with: {
      remah: ['All aboard. Hold on to something. I’m going to be impressive.', 'Anybody falls out, I’m going back for them. Every one. I’ll be there all night.', 'Is that all of you? Get in, get in. There’s room. There’s always room!'],
      gorden: ['I’m going in first. You arrive whenever you like.', 'I haven’t told a soul, you know. Me. With this mouth. Not one soul.', 'Stand next to me, Gorden. Go on. We’d fill a street.'],
      akar: ['Rain, Akar. I’ll walk on the far side. You have it.', 'You and me at the front. They can look at us and give up.', 'You never ask me anything. I like that. I’d only answer.'],
      bantal: ['I’ve got something to tell you, Bantal. On the way down. Don’t let me forget.', 'You take the kid, I’ll take the ceiling.', 'Get under. I’ll keep you dry. It’s the one thing I’ve ever promised and done.'],
      potret: ['What’s it look like from the front, when I open? Good? Say good.', 'Watch me. No, don’t watch. No, watch.', 'If you see me heading for the door too early, cough. Loudly.'],
    },
    grief: {
      gorden: 'I got to go in first tonight. I stood there and said after you.',
      remah: 'I haven’t shaken myself out. There might be somebody.',
      kipas: 'I always said the wind was pushing me. It was. It was helping.',
      potret: 'I keep going over to straighten it. It’s straight. It just stays straight now.',
      bantal: 'I was going to tell it something on the way down. We were always on the way up.',
      laci: 'It said there was room for me in the long drawer, any time. I said next week.',
      akar: 'It rained. I stood next to where it stands and kept to one side.',
    },
    plea: 'I didn’t think I’d ever be on a list for working too hard. I’m very easy to leave, I know, people do it by accident. But I came back every time, Post, both of me did, and you never once had to go and look.',
    pleaDown: 'Somebody had to come and get me, that time, and somebody did. I’ve been left in a lot of places, Post, and this is the only one that ever sent anyone. That’s all I was working for, if you were wondering.',
    last: 'It’s all right. I’ll be in the stand, by the door. If you’re ever going out.',
    stays: 'I thought it would be me. I’d said goodbye to the stand and everything.',
  },

  bantal: {
    picked: ['All right. Who’s crying?', 'Mm. Let me turn over.', 'Me, then. It’s that sort of call.', 'I’ll come. Nobody run.', 'Is it a sitting one or a lying down one? Never mind. Coming.'],
    sent: ['On my way. Tell them they needn’t say anything.', 'I’ll walk. It’s never helped anyone, me turning up out of breath.', 'Leave the line open, Post. They like the hiss.', 'I knew a man on that street. He used to. No. Never mind.', 'Tell the kid to leave the door however they want it.'],
    alone: ['On my own. Good. Some of them won’t start if there’s two of you.', 'Just me. If it wants a fight it’ll be disappointed.', 'I’ll go and sit between them. That’s all I ever do, really.'],
    worked: ['Quiet now. It was the hiccupping kind. That’s all I’ll say.', 'It got bored of us and left. That’s one way.', 'Done. My left side’s soaked. It’ll dry.', 'The kid asked if I’d tell. I said, tell what?', 'Off in the middle of a word. Best way. Shut the door softly.', 'It only wanted the warm side. I didn’t give it the warm side.'],
    wrong: ['I said there, there. I’ve said it ten thousand times. That kid could tell.', 'It sat down on the both of us and I couldn’t shift it.', 'The crying’s stopped. No, that’s not better. That’s worse.', 'I won’t repeat what the kid said, Post. It was about us. It was fair.', 'Damn. No. Give me a minute. Damn.'],
    hurt: ['I’m leaking a bit. It’s only feathers.', 'Split. Down the side I sleep on.', 'I’ll want turning over. Later. Not now.', 'Somebody pick those up, please. I’d like to keep them.', 'One of my seams has gone. Not the important one.', 'I’m wet through. It’s tea. I think it’s tea.'],
    sentHurt: ['Fine. There’s enough of me left to lean on.', 'If I go thin in the middle, have them lie on the end.', 'I’ll go. Nobody ever looks at the pillow.'],
    down: ['I’m going to lie here. It isn’t a sulk.', 'That’s most of what was in me. Turn the lamp down, Post.', 'Don’t sit with me. Go and sit with that kid.', 'I’ve been worse than this. I’m trying to think when.', 'Put something over me. A coat. Anybody’s coat.'],
    price: ['That one went all the way in. I’ll be a while wringing it out.', 'I meant it, that time. So that’s what it feels like. Damn.', 'All quiet up there. I’m no use on this side any more. Fair swap.'],
    back: ['Back. Nobody ask.', 'In. Leave me face up for a while.', 'Home. I smell of somebody else’s house.'],
    rest: ['I’m having the cool side. Shh.', 'Lying down. I’ve earned it or I haven’t, I’m lying down.'],
    refuse: ['No. I’m not upset. I’m just not getting up.', 'Eleven years I slept next to that plant. You can have me tomorrow.', 'Tell the kid somebody better’s coming. Then send somebody.'],
    rankup: ['Softer, am I? People say it as if it’s easy.', 'Good. That’s extra, for whoever needs it. I won’t say who.'],
    tired: ['I’ve got a dent in me the shape of a head and I couldn’t tell you whose.', 'I’ve gone flat. It comes back. Wait.'],
    bandaged: ['You’ve done that before. I won’t ask who for.', 'That’ll keep me in. Now go and do somebody who needs it.'],
    bell: ['Who’s crying? Nobody? Then what’s the bell for?', 'I was asleep. I don’t sleep, Post, and I was asleep.'],
    with: {
      akar: ['Come on, old thing. You loom, I’ll sit.', 'Up the hill and not a word. I’ve been looking forward to it.', 'You stand by the window. They like it when you stand by the window.'],
      remah: ['I’ve nothing to tell you. I said so before. Come on.', 'Not on me. Beside me. Beside.', 'Count yourselves if you like. I’m not stopping for it.'],
      gorden: ['You do the grand bit. When the crying starts, stand back and let me in.', 'I won’t say a word, Gorden. When have I ever?', 'Lean on me on the stairs. It’s dark. Nobody can see.'],
      kipas: ['Hum if you like. It helps them. It helps me. Don’t make a thing of it.', 'When I put a corner on you, hush. That’s all. It isn’t a telling off.', 'You’re rattling. No, go on. I’ve slept through trains.'],
      laci: ['Bring that blanket. The one you say you haven’t got.', 'Got a clean handkerchief in you? Bring two. It’s one of those houses.', 'If they want to look in the drawers, let them look. It passes the time.'],
    },
    grief: {
      gorden: 'It talked in its sleep. I know what about. I’ll hang on to it.',
      remah: 'There’s one of them left. It’s asking me where the others went.',
      kipas: 'I’ve had that hum in me so long I couldn’t tell you when it stopped.',
      potret: 'I used to turn and face it when I couldn’t sleep. It couldn’t either.',
      payung: 'It told me something once, on a staircase. It’s safe. Both of it can relax.',
      laci: 'I’ve got a handkerchief of Laci’s. It was some sailor’s. I’m not giving it back.',
      akar: 'Four conversations in eleven years. I’ve been going over them. They were good.',
    },
    plea: 'I’m tired, Post, I won’t dress it up. I sat with every one you sent me to, and I wasn’t only saying it, not every time. There’s somebody small I promised to look after. I’d like to be awake for that.',
    pleaDown: 'I’ve been carried home, and they had to go back for the feathers. I’m thinner. I’m not finished. There’s somebody small I said I’d look after, Post, and I haven’t had a night off from that yet.',
    last: 'Nobody’s to say there, there. I’ll know.',
    stays: 'I was told something, just before. I won’t say what. It was short.',
  },

  laci: {
    arrive: ['I won’t be any trouble. I’ve brought my own spoons. I’ve brought everybody’s spoons.', 'I walked. It took since Tuesday. Is there somewhere I can stand that isn’t in front of a door?', 'Don’t pull at the third drawer. It sticks. I know what’s in all the others.'],
    picked: ['Me? Let me just shut everything.', 'Coming. What do they need? I’ve probably got one.', 'Hold on, something’s stuck. There. It was a ladle.', 'Yes. Is it carrying? It’s always carrying.', 'I’ll bring the lot. You never know which drawer it’ll be.'],
    sent: ['Second drawer, gloves. Bottom drawer, string. That’s us ready.', 'I’ve got a torch. It was a fisherman’s. It works if you’re rude to it.', 'I’ll take the wide stairs. I know which ones I fit.', 'I’ve packed a slipper. They’re always one short.', 'If you hear rattling, that’s cutlery. Some of it’s cutlery.'],
    alone: ['On my own? I’ve got nine people’s things in me. I’m hardly alone.', 'There’s room up there for more. I’ll spread out.', 'Just me and the contents, then.'],
    worked: ['It’s in the bottom drawer. I’ll let it out down by the harbour.', 'The kid’s got a button of mine to hold. They can keep it. I’ve written it down.', 'It pushed. I’ve been pushed by removal men.', 'Gone, and nothing broken. One saucer. Nobody liked that saucer.', 'It was locked. I’ve got forty keys. It was the sixth.', 'All done. I went in with two gloves and I’ve come out with three.'],
    wrong: ['I opened every drawer, Post. There wasn’t anything in there for it.', 'The kid wanted one particular scarf, and I had everybody else’s.', 'It pulled me open on the stairs. People’s things, Post. All down the stairs.', 'I got stuck in the doorway. The kid could see me. I couldn’t get any nearer.', 'Put it down in the book. I’ll carry it. I carry all the others.'],
    holds: ['I’ve got my back to the door. It’s pushing. Who else is there, Post?', 'It isn’t over. I’m in the doorway, and I’m not light. Send somebody.', 'I’m holding it. Something’s cracked, it might be me. Quickly, please.'],
    hurt: ['The bottom one won’t shut. It’s fine. I’ll lean.', 'I’ve lost a handle. If anybody finds a handle, it’s mine. It’s the one thing that is.', 'Mind the letters. Never mind me. Are the letters all right?', 'That’s a leg. I’ve three more, and a book somewhere about the right height.', 'One of my drawers keeps going in and out by itself. It’ll stop when it’s ready.', 'There’s a crack in my top. Stand a plate on it, nobody’ll know.'],
    sentHurt: ['Tie me round with string. Bottom drawer. There.', 'I’ll go. Somebody walk behind and pick up what falls.', 'I’ve been sold in worse condition than this.'],
    down: ['Don’t tip me. It’s all in order. It doesn’t look it, but it’s in order.', 'You’ll have to leave me where I am. It took four men last time.', 'Somebody write down what was in the top drawer. In case.', 'I’ve come apart at the joints. They were good joints, too. Somebody’s uncle did them.', 'Take the drawers out first, then lift me. Everyone tries it the other way.'],
    price: ['It had to be something of mine, this time. Not somebody else’s. I didn’t know I had any.', 'That’s split right through. I’ve never been so pleased with anything.', 'No, don’t fetch it back. They need it. I’ll put a bit of card over the hole.'],
    back: ['Back. I’ve picked up a spoon. I don’t know whose. I’ll find out.', 'In I come. Mind your toes.', 'Home. I’d put all this down if I knew how.'],
    rest: ['I’m just going through my things.', 'Sitting. You can stand a cup on me if you like.'],
    refuse: ['No. I’ve a paper in here I should have shown Potret years ago, and I’m sorting.', 'I stood on its right for nineteen years. I don’t know which way to face. Not tonight.', 'I haven’t got anything for you, Post. First time I’ve ever said that.'],
    rankup: ['Oh. I’ve found another compartment.', 'That’s one to keep. Top drawer.'],
    tired: ['Everything’s sticking. It’s the damp. Give me a moment.', 'Give me a moment. I’m putting the spoons back.'],
    bandaged: ['I’ve got pins for that. Top left. Not those, those are somebody’s medals.', 'There. Good as second-hand.'],
    bell: ['Coming, coming. What have I dropped?', 'Is it moving day? Oh. It’s you. Good.'],
    with: {
      potret: ['On your right. Where else would I be?', 'Shall I tell you the top one? Spectacles. Nine pairs, and one spare arm.', 'I’ve got a cloth for your glass. It was a violinist’s.'],
      bantal: ['I’ve got a blanket. I’m not saying I have. I have.', 'You sit with them. I’ll stand there and look solid.', 'There’s a pillowcase in here with a B on it. It’s not your B. I kept it anyway.'],
      gorden: ['I’ve got thread. It’s yellow. I know. But I’ve got it.', 'You go in grandly. I’ll come in sideways.', 'Breathe in, Gorden. We’re both going through this door.'],
      akar: ['There’s a packet of seeds in the second drawer. Eighteen years old. I thought you should know.', 'Nobody’s ever going to believe how fast we were.', 'You’ve got soil on my runners. No, leave it. It’s only soil.'],
      kipas: ['Blow the other way, would you? I’ve got receipts.', 'There’s a fuse in the top drawer, your size. No hurry. It’s just there.', 'You run on ahead. I’ll bring whatever you forget.'],
    },
    grief: {
      gorden: 'I’ve got the rest of that yellow thread. I don’t know what to put it with.',
      remah: 'I said I’d tidy the left corner. I’ve told everyone not to touch it.',
      kipas: 'It’s a perfectly good fuse. It doesn’t fit anything else. I’m keeping it.',
      potret: 'I got as far as spectacles and stopped. It always used to say go on.',
      payung: 'I’d cleared the long drawer for it. It was going to be a surprise.',
      bantal: 'I put the blanket where it used to lie. Don’t anybody fold it.',
      akar: 'I’ve put the old seeds on the sill, on a wet cloth. I’m not saying anything. They’re just there.',
    },
    plea: 'I’ve hardly got here, and I’ve carried more than I did in nineteen years in that shop. I liked it. There’s things in me that belong to people, Post, and I know whose. If I go still it’s a chest with rubbish in it.',
    pleaDown: 'I went over, I know, and it all came out on the stairs. I’ve put it back, Post, every spoon, and I know whose they are. It used to take four men to get me up a hill. I’d like another go at that one.',
    last: 'Top drawer, on the left. That one’s yours, Post. I’ve been keeping it for you.',
    stays: 'I’ve cleared a drawer. For the belongings. I don’t know that there are any.',
  },

  akar: {
    arrive: ['I set out in the rains. Here I am.', 'That window. Thank you.', 'I’m not for looking at. Give me something to hold.'],
    picked: ['Yes.', 'I’m up.', 'Good. Dark out.', 'I was sitting. Now I’m not.', 'Me. All right.'],
    sent: ['Walking.', 'Tell the kid: soon.', 'I’ve sat long enough.', 'It will move. I won’t.', 'Rain later. Good.'],
    alone: ['One is enough.', 'I know about alone.', 'Fine. More room.'],
    worked: ['It left.', 'I stood there. Then it was gone.', 'The kid watered me. With milk.', 'Quiet now. I stayed a bit.', 'It was old. I’m older.', 'It pushed. I’ve pushed through a floor.'],
    wrong: ['It’s still there.', 'I was slow. The kid was waiting.', 'I held the door. Wrong door.', 'The kid let go of my leaf.', 'I’ll go back. Not tonight. I’ll go back.'],
    hurt: ['Lost a leaf.', 'Stem. It’ll scar.', 'The pot’s cracked. Not me.', 'It hurts. Carry on.', 'Broken lower down. It happens.', 'Snapped. I’ll grow round it.'],
    sentHurt: ['Still green.', 'Pelan-pelan. Slowly. But yes.', 'Put me in front anyway.'],
    down: ['Leave the roots in.', 'Dark. That’s all right.', 'Don’t throw me out yet.', 'The light’s on the wrong side.', 'I’m lying on the good leaves. Turn me.'],
    price: ['Left some root behind. It can have it.', 'It hurt. It worked.', 'I’d grown into it. Had to tear.'],
    back: ['Back.', 'Good soil up there.', 'Moon’s on the water tank.'],
    rest: ['I’m only standing.', 'Water, if there’s any.'],
    refuse: ['No.', 'Bantal slept there. I’m facing there.', 'Somebody else first.'],
    rankup: ['New leaf. Look.', 'Taller. A bit.'],
    tired: ['Dry season tired.', 'Leave me sitting. It isn’t wasted.'],
    bandaged: ['Loose. I grow.', 'Good knot.'],
    bell: ['I heard. I was deep.', 'Up. Slowly up.'],
    with: {
      bantal: ['Like the old room. Quiet.', 'You sit. I’ll stand.', 'I’ll carry you down after.'],
      kipas: ['Walk behind me.', 'You’re loud. Come on.', 'My leaves are dry. That’s you.'],
      potret: ['You look. I’ll wait.', 'It’ll see me. It won’t see you.', 'You’re straight. Go in.'],
      laci: ['You’re heavier. Good.', 'Give me the big end.', 'No hurry. We’ll fit.'],
      remah: ['Get in the saucer.', 'Hold on to the roots.', 'Not the leaves. The roots.'],
    },
    grief: {
      gorden: 'Too much light now.',
      remah: 'Nobody in the saucer.',
      kipas: 'My leaves are doing well. I don’t like it.',
      potret: 'It watched me grow. Nobody does that.',
      payung: 'It always left me the rain.',
      bantal: 'Eleven years. I was about to say something.',
      laci: 'It kept seeds for me. I never said.',
    },
    plea: 'I burnt a lot of oil. I’ve done that before: there were two of us in my pot, and I took the light. I’m not asking for it this time, Post. I’m only saying I’d remember.',
    pleaDown: 'I went over. Somebody put the soil back. There were two of us in this pot once, and I took the light. I’d know what I was taking, this time.',
    last: 'The ground, please. Not a pot.',
    stays: 'Twice now.',
  },
};

const talk = (id, min, max, lines, { also = [], ...more } = {}) => ({
  id, min, max, who: [...new Set([...lines.map(([who]) => who), ...also])],
  lines: lines.map(([who, text]) => ({ who, text })), once: true, ...more,
});

export const TALK = [
  // ---- the theatre: Gorden's career, and the one who was downstairs
  talk('theatre1', 1, 1, [
    ['gorden', 'In the theatre we’d have had somebody for this hill. A boy with a cart.'],
    ['kipas', 'Which theatre, you never say which, was it the big one, did you do musicals?'],
    ['gorden', 'It was a small house. Very serious work. People wept nightly.'],
    ['kipas', 'Nightly, well, that’s good, is that good?'],
    ['gorden', 'It was expected.']]),
  talk('theatre2', 2, 2, [
    ['payung', 'I was left at the clinic once. In the stand. Sixteen days. Lovely floors.'],
    ['gorden', 'How sad for you.'],
    ['payung', 'There was a curtain upstairs just like you. Round bed four.'],
    ['gorden', 'There are a great many curtains, Payung.'],
    ['payung', 'Same hem, though.'],
    ['gorden', 'Post, is there nothing on the line? Nothing at all?']], { shape: 'open' }),
  talk('theatre3', 3, 3, [
    ['payung', 'Gorden, about the clinic. No. Gorden, I’ve known for ages and I don’t mind. No.'],
    ['remah', 'Too long. Some of us liked it.'],
    ['payung', 'Gorden, there’s nothing wrong with a clinic.'],
    ['remah', 'Don’t open with clinic.'],
    ['payung', 'Maybe I’ll wait till I’m open. Then it’ll just come out.'],
    ['remah', 'That’s what we’re afraid of. All of us but the cake end.']], { also: ['gorden'], shape: 'shut' }),
  talk('theatre4', 4, 4, [
    ['gorden', 'You haven’t told anybody.'],
    ['payung', 'Told anybody what? Sorry. No. I haven’t.'],
    ['gorden', 'I meant the other one. The loud one.'],
    ['payung', 'That one knows too. It’s loud. It isn’t unkind.'],
    ['gorden', 'Hm. Your strap’s undone. No, the other way. There.']], { shape: 'shut' }),
  talk('theatre5', 5, 5, [
    ['gorden', 'Kipas. The theatre. It wasn’t, strictly, a stage.'],
    ['kipas', 'Bed four, I know, you talk in the wind, you’ve done it for years, go on.'],
    ['gorden', 'You know.'],
    ['kipas', 'You say lights down, and then you say try and sleep, I thought, funny sort of play.'],
    ['gorden', 'You asked me about musicals.'],
    ['kipas', 'I was being polite, I can be polite, I don’t often get the run-up.']]),
  talk('theatre6', 6, 6, [
    ['gorden', 'There was a boy in bed four. Tonsils. Awake all night, and I knew it.'],
    ['bantal', 'You needn’t.'],
    ['gorden', 'I could have moved. I didn’t know it was allowed. I just went on being a curtain.'],
    ['bantal', 'And now you’re first through every door.'],
    ['gorden', 'Don’t be neat about it, Bantal.'],
    ['bantal', 'No. Budge up.']]),
  talk('theatre7', 7, 7, [
    ['payung', 'Make way for Gorden. Thirty years in the theatre.'],
    ['gorden', 'Twenty-six. At the clinic. Bed four.'],
    ['payung', 'That’s what I said.'],
    ['gorden', 'It had a very good window, as a matter of fact.'],
    ['payung', 'I was downstairs. I’ll take your word for it.']], { shape: 'open' }),

  // ---- the draught: what Gorden says when it is frightened
  talk('draught1', 1, 1, [
    ['remah', 'You jumped. At the top of the stairs. All of us saw.'],
    ['gorden', 'There was a draught.'],
    ['remah', 'There wasn’t. We’d know. We’re the first to go.'],
    ['gorden', 'It was a high draught.']]),
  talk('draught2', 4, 4, [
    ['kipas', 'That draught you said there was, that wasn’t me, I was facing the other way.'],
    ['gorden', 'I didn’t say it was you.'],
    ['kipas', 'Well who else would it be, I don’t mind, say it was me.'],
    ['gorden', 'It was you, then.'],
    ['kipas', 'There you are, sorry about that, terrible draught.']]),
  talk('draught3', 5, 6, [
    ['remah', 'Gorden shook all the way down the Kite Stairs. It’s in the minutes.'],
    ['payung', 'There was a draught. I felt it too.'],
    ['remah', 'You were shut.'],
    ['payung', 'It got in at the sides.'],
    ['gorden', 'Payung. You may walk in front, if you like.']], { shape: 'shut' }),
  talk('draught4', 7, 7, [
    ['potret', 'You are shaking. Shall I say draught, or will you?'],
    ['gorden', 'I’m afraid, Potret. It’s the last night and I’m afraid. Isn’t that vulgar?'],
    ['potret', 'A little. So am I.'],
    ['gorden', 'Well, move up, then. You’re letting the cold in.']]),

  // ---- the count: four hundred and eleven, and one
  talk('count1', 1, 1, [
    ['remah', 'Four hundred and ten, four hundred and eleven. That’s wrong. We were twelve this morning.'],
    ['payung', 'Did you look in my folds? You can look.'],
    ['remah', 'We looked. There’s an old ferry ticket in there.'],
    ['payung', 'That’s mine. I’d like that left.'],
    ['remah', 'So one of us is out there on its own. None of us know how to do that.']], { shape: 'shut' }),
  talk('count2', 2, 2, [
    ['remah', 'Bantal. Last night, on the bench. Did anybody climb into you?'],
    ['bantal', 'People put their whole heads in me. You’ll have to say who.'],
    ['remah', 'Somebody small. One of ours.'],
    ['bantal', 'I’ve nothing to say about that.'],
    ['remah', 'That’s not a no. Put that down. That is not a no.']]),
  talk('count3', 3, 3, [
    ['remah', 'Turn out your case, Bantal. Let’s see the corners.'],
    ['bantal', 'No.'],
    ['remah', 'What sort of pillow won’t turn out its case?'],
    ['bantal', 'One that’s been told something. Leave it.'],
    ['akar', 'Leave it.'],
    ['remah', 'Now the plant’s in on it.']]),
  talk('count4', 4, 4, [
    ['remah', 'Motion, never to speak to Bantal again. Lost, by one.'],
    ['payung', 'That’s close.'],
    ['remah', 'It sat up with the krupuk when they had the shakes. That’s who swung it.'],
    ['payung', 'So you’ll speak to it.'],
    ['remah', 'We’ll speak to it coldly.']], { also: ['bantal'] }),
  talk('count5', 5, 5, [
    ['bantal', 'Remah. It asked me not to say. Your one.'],
    ['remah', 'So you have got it.'],
    ['bantal', 'In the seam. Since the first night. It’s warm and it’s quiet, and it asked could it stay.'],
    ['remah', 'Nobody asked us.'],
    ['bantal', 'No. It was afraid you’d vote.']]),
  talk('count6', 6, 6, [
    ['remah', 'About the one in your seam. We talked. We didn’t vote.'],
    ['bantal', 'What did you do?'],
    ['remah', 'We just sort of stood there. Is it eating?'],
    ['bantal', 'It’s a crumb, Remah.'],
    ['remah', 'Is it warm, then?'],
    ['bantal', 'It’s warm.']]),
  talk('count7', 7, 7, [
    ['remah', 'Four hundred and ten. Four hundred and eleven.'],
    ['bantal', 'And one.'],
    ['remah', 'What did you say?'],
    ['bantal', 'Not me. It says that every night, after you’ve finished. You’re usually too loud.']]),

  // ---- stopping: Kipas, and who has noticed
  talk('stop1', 1, 1, [
    ['bantal', 'Do you go all night?'],
    ['kipas', 'All night, all day, ask anyone who’s slept near me, why, is it loud, it’s loud.'],
    ['bantal', 'I only asked if you lie down.'],
    ['kipas', 'I lean.']]),
  talk('stop2', 2, 2, [
    ['gorden', 'You might sit, between houses. The rest of us manage it.'],
    ['kipas', 'If I sit I’ll hear it.'],
    ['gorden', 'Hear what?'],
    ['kipas', 'Well, nothing, that’s what I’d hear.']]),
  talk('stop3', 3, 3, [
    ['kipas', 'You just sit there, all night, not a word, where do you put it all?'],
    ['akar', 'Down.'],
    ['kipas', 'Down where?'],
    ['akar', 'Stop once. You’d see.'],
    ['kipas', 'No, I can’t, I don’t, anyway, how about that ferry.']]),
  talk('stop4', 4, 4, [
    ['kipas', 'You know I’m not plugged in.'],
    ['akar', 'I saw. No cord.'],
    ['kipas', 'So I don’t know what it is that’s going, you see, so I don’t like to interrupt it.'],
    ['akar', 'No.'],
    ['kipas', 'That’s all, you won’t tell anyone, well, obviously you won’t.']]),
  talk('stop5', 5, 5, [
    ['akar', 'Stop once. I’ll watch.'],
    ['kipas', 'And if I don’t start?'],
    ['akar', 'I’ll push.'],
    ['kipas', 'With what, you haven’t got anything to push with, how long would that take?'],
    ['akar', 'I’ve got time.']]),
  talk('stop6', 6, 7, [
    ['kipas', 'Are you looking? You’re looking at me? All right. Now.'],
    ['akar', 'One. Two. Three. Four.'],
    ['kipas', 'And I’m back, I’m back, oh, it’s loud in there, it’s so quiet it’s loud.'],
    ['akar', 'Did it hurt?'],
    ['kipas', 'No. You asked me something. You’ve never asked anybody anything.']]),

  // ---- whose face: Kipas guesses
  talk('guess1', 2, 2, [
    ['kipas', 'Dentist.'],
    ['potret', 'I beg your pardon.'],
    ['kipas', 'The face, it’s a dentist’s face, was it a dentist, don’t tell me.'],
    ['potret', 'I could not tell you if I wanted to.'],
    ['kipas', 'What, nobody wrote it on the back?'],
    ['potret', 'There is a call coming in. I should look at that instead.']]),
  talk('guess2', 3, 3, [
    ['kipas', 'Harbour master, then, or somebody who fell out with a harbour master.'],
    ['potret', 'Everybody who has owned me has looked on the back. There is a mark where a paper was.'],
    ['kipas', 'So there was a paper.'],
    ['potret', 'There was a paper. You may stop there.']]),
  talk('guess3', 4, 5, [
    ['kipas', 'Somebody who sold pianos. Sold one. It took all year.'],
    ['potret', 'That is very particular.'],
    ['kipas', 'You’ve got the look of a person waiting for a piano to go.'],
    ['potret', 'I would have let people play it while they decided.'],
    ['kipas', 'See, that’s him, that’s exactly how he’d say it.']]),
  talk('guess4', 6, 6, [
    ['potret', 'You have not guessed tonight.'],
    ['kipas', 'I ran out, I’ve done everybody on the ferry, I’ve done the captain.'],
    ['potret', 'I see.'],
    ['kipas', 'Why, did you want me to?'],
    ['potret', 'I had got used to being somebody for a minute, most nights.']]),
  talk('guess5', 7, 7, [
    ['kipas', 'Night watchman.'],
    ['potret', 'That is not a guess. That is what I do.'],
    ['kipas', 'So I got one, six nights, and I got one.'],
    ['potret', 'I will allow it.']]),

  // ---- the paper: what was on the back
  talk('paper1', 3, 3, [
    ['laci', 'I’ve still got your paper. Bottom drawer, under the maps.'],
    ['potret', 'I know where it is.'],
    ['laci', 'I haven’t read it out. I said I wouldn’t till you asked.'],
    ['potret', 'I have not asked.'],
    ['laci', 'No. I’m only saying it’s dry.']]),
  talk('paper2', 4, 4, [
    ['potret', 'Selamat malam. Good evening. My name is. No. Good evening, I am the.'],
    ['laci', 'You could just say Potret.'],
    ['potret', 'That is only the word for what I am. You are called Drawer.'],
    ['laci', 'I’ve been called worse. One man called me That.']]),
  talk('paper3', 5, 5, [
    ['potret', 'Is it a long paper?'],
    ['laci', 'It’s the shortest thing I’ve got.'],
    ['potret', 'Then it is not a letter.'],
    ['laci', 'Do you want it?'],
    ['potret', 'Tomorrow. If I say tomorrow again tomorrow, do not ask me after that.']]),
  talk('paper4', 6, 6, [
    ['potret', 'Read it to me.'],
    ['laci', 'It says sample. It says, to show customers the quality.'],
    ['potret', 'A shop piece. Then nobody sat for it.'],
    ['laci', 'Somebody might have. A painter’s got to look at someone.'],
    ['potret', 'Nineteen years you have kept that, so that I should not mind.'],
    ['laci', 'I kept it because it’s yours.']]),
  talk('paper5', 7, 7, [
    ['laci', 'Is it any different? The face?'],
    ['potret', 'It is nobody’s, so I have started using it. I raised an eyebrow at Kipas.'],
    ['laci', 'How did that go?'],
    ['potret', 'It was silent for two seconds. I shall do it again.']], { also: ['kipas'] }),

  // ---- flying: when the wind's right
  talk('fly1', 1, 1, [
    ['payung', 'One night I’m taking all of you up. Off the top of the Kite Stairs. Over the harbour.'],
    ['remah', 'When?'],
    ['payung', 'When the wind’s right.'],
    ['remah', 'We’ve told everyone now. The toast lot are packing.']], { shape: 'open' }),
  talk('fly2', 2, 2, [
    ['remah', 'You said you’d take us flying.'],
    ['payung', 'Did I? When I was. Oh no.'],
    ['remah', 'Over the harbour, you said.'],
    ['payung', 'The wind has to be right. It hardly ever is. Sorry.'],
    ['remah', 'It’s windy now.'],
    ['payung', 'It’s the wrong sort.']], { shape: 'shut' }),
  talk('fly3', 4, 4, [
    ['remah', 'Kipas says it could do the wind. If it’s only the wind we’re waiting for.'],
    ['payung', 'That’s kind of Kipas.'],
    ['remah', 'You don’t want to, do you.'],
    ['payung', 'I want to all the time. What if I shut? Halfway. With all of you in.']], { also: ['kipas'], shape: 'shut' }),
  talk('fly4', 5, 6, [
    ['remah', 'We practised falling. Off the bench. It’s fine. We just land.'],
    ['payung', 'All of you?'],
    ['remah', 'We’re crumbs, Payung. It’s you who’d get hurt.'],
    ['payung', 'Nobody’s ever checked before.'],
    ['remah', 'It took all day. There was a subcommittee.']]),
  talk('fly5', 7, 7, [
    ['payung', 'The wind’s right.'],
    ['remah', 'What, now?'],
    ['payung', 'After. When it gets light. I’m saying it shut, so you can hold me to it.'],
    ['remah', 'We’re not telling the toast lot. They’ll only pack.']], { shape: 'shut' }),

  // ---- what Post was, before
  talk('post1', 1, 1, [
    ['kipas', 'Does Post ever say anything, or is it, is it always like this?'],
    ['gorden', 'Post listens. Hardly anybody can do it.'],
    ['kipas', 'What if there’s nobody there, what if we’re talking to a cupboard?'],
    ['gorden', 'Then it’s a cupboard with very good timing.']]),
  talk('post2', 2, 2, [
    ['remah', 'What do we think Post was? Before. We say a letterbox.'],
    ['gorden', 'A hat stand. You can tell by the patience.'],
    ['bantal', 'Post can hear you.'],
    ['remah', 'Post, blow on the line if you’re a letterbox.'],
    ['bantal', 'Nothing.'],
    ['gorden', 'A hat stand would say nothing.']]),
  talk('post3', 3, 4, [
    ['laci', 'I’m holding the bets. Letterbox is ahead. Gorden’s put a curtain ring on hat stand.'],
    ['kipas', 'Lighthouse, put me down for lighthouse, two buttons.'],
    ['laci', 'You haven’t got two buttons.'],
    ['kipas', 'You have.']], { also: ['gorden'] }),
  talk('post4', 5, 6, [
    ['potret', 'Post is slower tonight. Post held that last slip for a long time.'],
    ['bantal', 'Post’s worn out. So would you be.'],
    ['potret', 'What does one do for that?'],
    ['bantal', 'Say something ordinary. Post, there’s coffee on. There isn’t. But picture it.']]),
  talk('post5', 7, 7, [
    ['kipas', 'Last chance, Post, before it’s light, letterbox or lighthouse, one knock or two.'],
    ['potret', 'Do not answer that.'],
    ['kipas', 'You don’t want to know? You?'],
    ['potret', 'I have been wondering what I was for years. Let Post be anybody.']]),

  // ---- the bus driver: stories Bantal does not finish
  talk('driver1', 1, 1, [
    ['bantal', 'I knew a bus driver once who. No. Never mind.'],
    ['payung', 'Who what?'],
    ['bantal', 'It wasn’t mine to start.'],
    ['payung', 'You can’t just leave a bus driver there.']]),
  talk('driver2', 2, 2, [
    ['kipas', 'That bus driver, just tell me did it end well, yes or no, I was up all day.'],
    ['bantal', 'There was a woman at Clove Corner who had the same trouble.'],
    ['kipas', 'What trouble?'],
    ['bantal', 'Hers.']]),
  talk('driver3', 4, 5, [
    ['potret', 'You begin those stories on purpose, so that somebody will ask.'],
    ['bantal', 'Do I.'],
    ['potret', 'Then you say never mind, and you look pleased. And after that you look tired.'],
    ['bantal', 'Point that at somebody else, Potret.']]),
  talk('driver4', 6, 6, [
    ['bantal', 'I’ll finish one. There was a pillow who said there, there, till it was only a noise.'],
    ['akar', 'And.'],
    ['bantal', 'And nothing. It still worked on people. That was the horrible part.'],
    ['akar', 'You meant it tonight. I heard.'],
    ['bantal', 'Twice. I’ve been counting. Don’t tell anyone I count.']]),
  talk('driver5', 7, 7, [
    ['kipas', 'Bus driver. It’s the last night. Yes or no.'],
    ['bantal', 'Yes.'],
    ['kipas', 'Yes it ended well?'],
    ['bantal', 'He rang his brother. That’s all you’re getting.'],
    ['kipas', 'He rang his brother. Oh, that’s, no, that’s plenty.']]),

  // ---- the letter behind the runner
  talk('letter1', 3, 3, [
    ['laci', 'There’s a letter in here that never got posted. It slipped down behind the runner.'],
    ['bantal', 'Who’s it to?'],
    ['laci', 'Ibu Ratna, Frangipani Turn. I don’t even recognise the boat on the stamp.'],
    ['bantal', 'Have you read it?'],
    ['laci', 'It’s sealed. I’ve wondered about it for twenty years, but it’s sealed.']]),
  talk('letter2', 4, 4, [
    ['payung', 'I could take it. The letter. I go past there.'],
    ['laci', 'And say what? Sorry, it was behind the socks?'],
    ['payung', 'You don’t say anything. You leave it and go. I know about being left places.'],
    ['laci', 'I’ll think about it. I’ll put it on the top.']], { shape: 'shut' }),
  talk('letter3', 5, 5, [
    ['gorden', 'You’ve still got that letter. I can hear you moving it from drawer to drawer.'],
    ['laci', 'Once it’s posted, it’s twenty years late. In here it just hasn’t gone yet.'],
    ['gorden', 'One more night won’t hurt it. Is that what you tell yourself?'],
    ['laci', 'Every night.']]),
  talk('letter4', 6, 7, [
    ['laci', 'It’s gone. Payung took it up while the rest of you were shouting at that wardrobe.'],
    ['payung', 'There was a light on. Somebody picked it up. I heard the paper.'],
    ['laci', 'Were they cross?'],
    ['payung', 'They sat down on the stairs. I didn’t stay. Sorry. I stayed a bit.']], { shape: 'shut' }),

  // ---- the ferry ticket in Payung's folds
  talk('ticket1', 1, 2, [
    ['kipas', 'Pak Darma used to say good night to me and put his hat on and then not go.'],
    ['payung', 'Who’s Pak Darma?'],
    ['kipas', 'Ticket office, he’d say good night and the boat’d be late and he’d sit down again.'],
    ['payung', 'Every night?'],
    ['kipas', 'Best bit of the day, that, the bit after good night.']]),
  talk('ticket2', 4, 4, [
    ['kipas', 'That ticket in your folds, is there a hole in it, what shape’s the hole?'],
    ['payung', 'Like a star. Why?'],
    ['kipas', 'That’s Pak Darma, that’s his punch, I sat next to that punch for twenty-two years.'],
    ['payung', 'So you were there. When they went without me.'],
    ['kipas', 'I’d have been looking right at them. Half the time. I go side to side.']], { shape: 'shut' }),
  talk('ticket3', 5, 6, [
    ['payung', 'Did they look back? The one with my ticket.'],
    ['kipas', 'Everybody looks back, it’s a ferry, there’s nothing else to do.'],
    ['payung', 'You don’t remember.'],
    ['kipas', 'No. I could say I do.'],
    ['payung', 'No, don’t. Thank you, though.']], { shape: 'shut' }),

  // ---- who straightens Potret
  talk('straight1', 2, 2, [
    ['gorden', 'You’re crooked.'],
    ['potret', 'The wall is crooked.'],
    ['gorden', 'That wall’s been there longer than the ferry.'],
    ['potret', 'Then it has had longer to go crooked.']]),
  talk('straight2', 4, 5, [
    ['potret', 'Somebody straightens me. Every night, when they think I am not looking.'],
    ['payung', 'Really? That’s. Who’d do that?'],
    ['potret', 'Somebody quite short, who drips.'],
    ['payung', 'Sorry.'],
    ['potret', 'I did not say stop.']], { shape: 'shut' }),
  talk('straight3', 6, 7, [
    ['gorden', 'You’re crooked again. Shall I?'],
    ['potret', 'No, thank you. Payung has not been round yet. I would not like to spoil it.'],
    ['gorden', 'You’re going soft.'],
    ['potret', 'I am going slightly to the left.']], { also: ['payung'] }),

  // ---- the saucer
  talk('saucer1', 3, 3, [
    ['remah', 'Is it alive, the pot plant? We’ve been looking at it for an hour.'],
    ['akar', 'Yes.'],
    ['remah', 'It spoke! Get the others. Get the others, it spoke!']]),
  talk('saucer2', 4, 5, [
    ['remah', 'Do you like us in the saucer, or do you just put up with us?'],
    ['akar', 'You were gone Tuesday.'],
    ['remah', 'There was a thing on. We came back.'],
    ['akar', 'I noticed.']]),
  talk('saucer3', 6, 7, [
    ['akar', 'Somebody swept the step.'],
    ['remah', 'When? We were on the step.'],
    ['akar', 'This morning. I put my pot over you.'],
    ['remah', 'We wondered why it got dark.']]),

  // ---- the boarding house, and who else was in the pot
  talk('pot1', 3, 3, [
    ['bantal', 'You were always at that window, in the old room. Somebody kept turning you round.'],
    ['akar', 'Every week.'],
    ['bantal', 'Did you mind?'],
    ['akar', 'I grew back.'],
    ['bantal', 'That’s three conversations now, by the way. In eleven years.']]),
  talk('pot2', 4, 5, [
    ['akar', 'There were two of us. In the pot.'],
    ['bantal', 'I know. I remember the other one.'],
    ['akar', 'I took the light.'],
    ['bantal', 'Yes. You did. Come over here, it’s warmer.']]),
  talk('pot3', 6, 7, [
    ['gorden', 'You’re leaning on me, Akar.'],
    ['akar', 'It’s the light.'],
    ['gorden', 'There’s no light on this side.'],
    ['akar', 'No.']]),

  // ---- the two who came late, and what the others make of them
  talk('newMoved', 3, 3, [
    ['kipas', 'That plant’s moved, I looked away and it moved, it was by the door.'],
    ['gorden', 'Plants don’t move, Kipas.'],
    ['akar', 'There was a draught.'],
    ['gorden', 'I like this one.']]),
  talk('newRain', 3, 3, [
    ['payung', 'It’s raining. I could stand over you, if you want. It’s sort of what I do.'],
    ['akar', 'No. I like it.'],
    ['payung', 'Oh. Nobody’s ever said that. So what do I do?'],
    ['akar', 'Stand next to me.']], { shape: 'shut' }),
  talk('newRusks', 3, 3, [
    ['remah', 'There’s already somebody in your left corner.'],
    ['laci', 'That’ll be rusks. There was a baby, two families back.'],
    ['remah', 'They’re very old. We said they could come and live with us.'],
    ['laci', 'What did they say?'],
    ['remah', 'They’d sooner wait there, in case the baby comes back.']]),
  talk('newFriday', 3, 3, [
    ['kipas', 'I only went in to be mended, for the rattle, somebody was going to ring on Friday.'],
    ['laci', 'Which Friday?'],
    ['kipas', 'They didn’t say which, they just said, oh.'],
    ['laci', 'I’ve got a whole drawer of Fridays. Come and stand by me.']]),
  talk('newRace', 3, 3, [
    ['kipas', 'Which of you got here first, you both walked, I had a button on it.'],
    ['laci', 'We met at the water tank. We came up the last bit together.'],
    ['akar', 'I won.'],
    ['laci', 'You did not win. I was holding the gate.']]),
  talk('newDrawer', 4, 4, [
    ['laci', 'I’ve got a long drawer. It’s the right length for an umbrella.'],
    ['payung', 'What, to be put away in?'],
    ['laci', 'To lie down in. And nobody could go off without you. They’d have to take me as well.'],
    ['payung', 'Can I say next week? I’d like to have it to look forward to.']], { shape: 'shut' }),
  talk('newMornings', 4, 4, [
    ['akar', 'A woman used to talk to me. On a roof. Every morning.'],
    ['kipas', 'And you never said anything back?'],
    ['akar', 'No. Then she went away.'],
    ['kipas', 'So is that why, no, never mind, how are you, how was your day?'],
    ['akar', 'Good. Wet.']]),

  // ---- the oil, before the cut
  talk('oilCan', 3, 3, [
    ['laci', 'I held the oil can for Post. It’s light. That’s not eight in there.'],
    ['gorden', 'Don’t be morbid.'],
    ['laci', 'I’m not morbid, I’m a good judge of weight. It’s seven.'],
    ['bantal', 'Talk about something else. Post’s got the line open.']]),
  talk('oilLight', 3, 3, [
    ['remah', 'We don’t use much light, do we? Say it louder. So Post hears.'],
    ['payung', 'I hardly use any. I’m shut half the time.'],
    ['remah', 'That’s good. That’s very good. Nearer the line.'],
    ['payung', 'But then it’s somebody else who does.'],
    ['remah', 'We withdraw it. Post, that was withdrawn.']], { shape: 'shut' }),
  talk('oilSum', 3, 3, [
    ['kipas', 'If it comes to it I’d rather it was me than you, no, I wouldn’t, I thought I would.'],
    ['gorden', 'I did the same sum an hour ago. It came out the same.'],
    ['kipas', 'Are you cross?'],
    ['gorden', 'Stand closer. It’s cold.']]),

  // ---- the yellow thread
  talk('hem1', 3, 3, [
    ['laci', 'Your hem’s down. I could do that. I’ve got a needle that was a sailmaker’s.'],
    ['gorden', 'What colour thread?'],
    ['laci', 'Well.'],
    ['gorden', 'What colour, Laci?'],
    ['laci', 'It’s more of a dark yellow.']]),
  talk('hem2', 4, 6, [
    ['payung', 'Is that yellow?'],
    ['gorden', 'It’s ochre.'],
    ['payung', 'It’s very yellow. It’s nice. You can see you coming.'],
    ['gorden', 'Laci did it in the dark with a sailmaker’s needle. You will not say yellow again.']], { also: ['laci'] }),

  // ---- somebody is gone
  talk('goneCup', 4, 4, [
    ['potret', 'Somebody has put a cup on Laci.'],
    ['gorden', 'It’s a chest of drawers now, Potret. People do.'],
    ['potret', 'I know what it is. I would like the cup moved.'],
    ['gorden', 'I’ll move it.']], { needs: { gone: 'laci' } }),
  talk('goneThread', 4, 8, [
    ['kipas', 'I could get that yellow out for you, one good gust, it’d pull right through.'],
    ['gorden', 'Touch it and I’ll have you in a cupboard.'],
    ['kipas', 'You told Laci it was dreadful.'],
    ['gorden', 'It is dreadful. It stays where it is.']], { needs: { gone: 'laci' } }),
  talk('goneLetter', 5, 7, [
    ['payung', 'I got that old letter out of Laci. The drawer doesn’t stick any more. It just opens.'],
    ['bantal', 'Did you take it up?'],
    ['payung', 'Under the door. Then I stood there. Then I thought, there’s nobody to go back and tell.'],
    ['bantal', 'Tell me.']], { needs: { gone: 'laci' }, shape: 'shut' }),
  talk('goneChoice', 4, 5, [
    ['remah', 'It was Post who chose. We looked it up. It was Post.'],
    ['gorden', 'Somebody had to.'],
    ['remah', 'You’re very calm.'],
    ['gorden', 'I’m not calm, I’m upright. Post, send us somewhere.']], { needs: { gone: 'laci' } }),
  talk('goneWindow', 4, 4, [
    ['payung', 'The window’s very bright tonight.'],
    ['gorden', 'We’re not talking about the window.'],
    ['payung', 'No. I only meant it’s bright.'],
    ['gorden', 'I know what you meant.']], { needs: { gone: 'akar' } }),
  talk('goneWater', 4, 5, [
    ['remah', 'Who’s watering it?'],
    ['bantal', 'It’s only a plant now. It doesn’t know.'],
    ['remah', 'That’s not what we asked.'],
    ['bantal', 'I am. Three times, today. I think that’s too many.']], { needs: { gone: 'akar' } }),
  talk('goneRain', 5, 8, [
    ['payung', 'It was raining, so I carried Akar out in it. Was that all right?'],
    ['kipas', 'You opened, by yourself, you can’t do that, you need somebody there.'],
    ['payung', 'I know. I thought somebody was.']], { needs: { gone: 'akar' }, shape: 'shut' }),
  talk('goneStop', 5, 7, [
    ['kipas', 'Akar said stop once and see. I said I can’t. I never said why.'],
    ['gorden', 'I could watch, if somebody had to watch.'],
    ['kipas', 'You’d talk.'],
    ['gorden', 'I shouldn’t say a word. Whenever you like.'],
    ['kipas', 'Not tonight. Ask me again, though. Will you ask me again?']], { needs: { gone: 'akar' } }),
  talk('goneSeam', 4, 6, [
    ['remah', 'One of ours is in that pillow. We stood by the seam and called.'],
    ['payung', 'Did it come out?'],
    ['remah', 'It says it’s staying.'],
    ['payung', 'What, on its own?'],
    ['remah', 'It says it isn’t on its own.']], { needs: { gone: 'bantal' } }),
  talk('goneThere', 4, 6, [
    ['kipas', 'Kid asked me to say there, there. I said it. It came out like a timetable.'],
    ['gorden', 'What did the child do?'],
    ['kipas', 'Laughed, it was all right, it was fine, it should’ve been Bantal.']], { needs: { gone: 'bantal' } }),
  talk('goneBiscuit', 4, 6, [
    ['kipas', 'Who’s been leaving half a biscuit on the bench?'],
    ['bantal', 'Nobody.'],
    ['kipas', 'There’s a saucer and everything, there’s, oh.'],
    ['bantal', 'There’s one of them left. It won’t sit down to eat by itself.']], { needs: { gone: 'remah' } }),
  talk('goneQuiet', 4, 5, [
    ['gorden', 'Nobody say how quiet it is.'],
    ['potret', 'Nobody has.'],
    ['gorden', 'Somebody’s about to.'],
    ['potret', 'Kipas is at the end of the bench. Its head has stopped to the left.'],
    ['gorden', 'Yes. I always asked it for the left.']], { needs: { gone: 'kipas' } }),
  talk('goneHook', 4, 5, [
    ['payung', 'That’s the good hook, by the window. Somebody should have it.'],
    ['remah', 'You have it.'],
    ['payung', 'Gorden would hate that. It’d really hate it being me.'],
    ['remah', 'Well, yes.'],
    ['payung', 'I’ll just put my strap on it. Just the strap.']], { needs: { gone: 'gorden' }, shape: 'shut' }),
  talk('goneHem', 4, 6, [
    ['remah', 'We don’t go out in the rain now. It’s a rule. We made it a rule.'],
    ['gorden', 'Get under the hem.'],
    ['remah', 'You hate that. You said we tickle.'],
    ['gorden', 'You do tickle. Payung put up with it. Get under.']], { needs: { gone: 'payung' } }),
  talk('goneGuess', 4, 6, [
    ['kipas', 'Ferry pilot. No. Doesn’t matter. I was only.'],
    ['laci', 'Go on. Say it to it.'],
    ['kipas', 'It’s just a picture, Laci.'],
    ['laci', 'It was always a picture. Go on.'],
    ['kipas', 'Ferry pilot. With a, with a dog.']], { needs: { gone: 'potret' } }),

  // ---- a night going badly
  talk('badWindows', 1, 8, [
    ['gorden', 'I can see them from here. The windows we didn’t get to.'],
    ['bantal', 'Don’t count them.'],
    ['gorden', 'I’m not counting. I’m looking. It’s the least one can do.']], { needs: { badNight: true } }),
  talk('badJoke', 1, 8, [
    ['kipas', 'Somebody say something funny.'],
    ['remah', 'We haven’t got one.'],
    ['kipas', 'There’s four hundred of you.'],
    ['remah', 'We know how many there are.']], { needs: { badNight: true } }),
  talk('badAlways', 1, 8, [
    ['payung', 'Is it always like this?'],
    ['bantal', 'No.'],
    ['payung', 'Is that true?'],
    ['bantal', 'Do your strap up. There’ll be another one in a minute.']], { needs: { badNight: true }, shape: 'shut' }),
  talk('badOutside', 1, 8, [
    ['payung', 'I might go and stand outside that last house. Not for a job. Just stand there.'],
    ['remah', 'What would that do?'],
    ['payung', 'Nothing. The kid would see somebody was standing there.'],
    ['remah', 'We’ll come. We’ll be the bit by your feet.']], { needs: { badNight: true }, shape: 'shut' }),
  talk('badBlame', 2, 8, [
    ['remah', 'There’s been a motion to blame Post.'],
    ['potret', 'And?'],
    ['remah', 'It’s been put off till after the shift.'],
    ['potret', 'Post is still here. Put that in the minutes as well.']], { needs: { badNight: true } }),
  talk('badGlass', 2, 8, [
    ['potret', 'The one we lost is at the window up there. It is looking at the post.'],
    ['bantal', 'Come away from the glass.'],
    ['potret', 'If I come away, it will think it has won.'],
    ['bantal', 'It did win, Potret. Come and sit down.']], { needs: { badNight: true } }),
  talk('badSay', 3, 8, [
    ['kipas', 'It’s going badly, isn’t it, it’s going badly, you can say.'],
    ['akar', 'Yes.'],
    ['kipas', 'You weren’t supposed to say.']], { needs: { badNight: true } }),
  talk('badLinen', 3, 8, [
    ['laci', 'I’m out of handkerchiefs. I had forty.'],
    ['gorden', 'Take a corner off me.'],
    ['laci', 'I will not.'],
    ['gorden', 'It’s an old corner. Take it.']], { needs: { badNight: true } }),
  talk('badList', 4, 8, [
    ['laci', 'I keep a drawer for the ones that went wrong. A sock. A torch. It’s nearly full.'],
    ['akar', 'Give me some.'],
    ['laci', 'You haven’t got anywhere to put them.'],
    ['akar', 'There’s soil.']], { needs: { badNight: true } }),

  // ---- a night going well
  talk('goodSay', 1, 8, [
    ['kipas', 'Nobody say it, nobody say it’s going well.'],
    ['gorden', 'It’s going well.'],
    ['kipas', 'Gorden!'],
    ['gorden', 'I’ve waited a long time to say it, and I’ll say it if I like.']], { needs: { goodNight: true } }),
  talk('goodDark', 2, 8, [
    ['potret', 'I can see nine dark windows. I mean that as good news.'],
    ['bantal', 'Say it again. Slowly.'],
    ['potret', 'Nine. Dark. Windows.'],
    ['bantal', 'Lovely. Now do the next street.']], { needs: { goodNight: true } }),
  talk('goodPlant', 3, 8, [
    ['akar', 'Good night.'],
    ['kipas', 'What, where are you going, are you going?'],
    ['akar', 'No. It’s a good night.']], { needs: { goodNight: true } }),

  // ---- late
  talk('lateLine', 1, 8, [
    ['bantal', 'This is the hour they ring and don’t say anything.'],
    ['kipas', 'So what do you say?'],
    ['bantal', 'Nothing. You stay on. Post’s very good at it.']], { needs: { late: true } }),
  talk('lateLooks', 2, 8, [
    ['gorden', 'I look my worst at this hour.'],
    ['potret', 'You look exactly the same.'],
    ['gorden', 'As my worst?'],
    ['potret', 'There is a call coming in.']], { needs: { late: true } }),
  talk('lateToast', 1, 8, [
    ['kipas', 'First boat’s in two hours, you can smell the rope, can you smell the rope?'],
    ['remah', 'We can smell toast. Somebody’s up already, making toast.'],
    ['kipas', 'Is that, are you all right with that?'],
    ['remah', 'It’s very emotional down here.']], { needs: { late: true } }),

  // ---- somebody is hurt
  talk('hurtGorden', 1, 8, [
    ['kipas', 'You’re trailing, there’s a bit of you trailing.'],
    ['gorden', 'It’s meant to trail.'],
    ['kipas', 'Gorden.'],
    ['gorden', 'Walk behind me, then, and don’t let anybody step on it.']], { needs: { hurt: 'gorden' } }),
  talk('hurtRemah', 1, 8, [
    ['payung', 'How many of you are hurt?'],
    ['remah', 'We’re not sure. The ones who do the counting are the ones who are hurt.'],
    ['payung', 'Come in out of the wind. I’ll keep very still.']], { needs: { hurt: 'remah' }, shape: 'shut' }),
  talk('hurtKipas', 1, 8, [
    ['bantal', 'You’re ticking.'],
    ['kipas', 'I always tick.'],
    ['bantal', 'You always hum. Come here. Which side?']], { needs: { hurt: 'kipas' } }),
  talk('hurtPotret', 3, 8, [
    ['laci', 'Hold still. I’ve got glue. It was a violin maker’s.'],
    ['potret', 'How does the face look?'],
    ['laci', 'Like it’s been out.'],
    ['potret', 'Good. It has never looked as if it had been anywhere.']], { needs: { hurt: 'potret' } }),
  talk('hurtPayung', 1, 8, [
    ['gorden', 'That rib wants a splint.'],
    ['payung', 'It’s fine. It only hurts if I open.'],
    ['gorden', 'Then don’t. I’ll go in front. I was going in front anyway.']], { needs: { hurt: 'payung' }, shape: 'shut' }),
  talk('hurtBantal', 1, 8, [
    ['remah', 'You’re losing feathers. There’s a trail all down the hill.'],
    ['bantal', 'Leave them.'],
    ['remah', 'We’ve got them here. We carried one each. Don’t say anything.'],
    ['bantal', 'I wasn’t going to.']], { needs: { hurt: 'bantal' } }),
  talk('hurtLaci', 3, 8, [
    ['potret', 'You are leaning to the left.'],
    ['laci', 'It’s the short leg. I’ve put a book under it. Somebody’s poems.'],
    ['potret', 'Are they good?'],
    ['laci', 'They’re the right height.']], { needs: { hurt: 'laci' } }),
  talk('hurtAkar', 3, 8, [
    ['bantal', 'That’s a whole branch gone.'],
    ['akar', 'There’s more.'],
    ['bantal', 'I know there’s more. Sit down.'],
    ['akar', 'I don’t sit.'],
    ['bantal', 'Lean, then.']], { needs: { hurt: 'akar' } }),

  // ---- only passing the time
  talk('first', 1, 1, [
    ['payung', 'Which of us goes in first? Is there a rule?'],
    ['gorden', 'Yes.'],
    ['payung', 'What is it?'],
    ['gorden', 'Me.']], { shape: 'shut' }),
  talk('biscuit', 1, 2, [
    ['remah', 'Settle something for us. Is a biscuit bread?'],
    ['gorden', 'No.'],
    ['remah', 'The toast lot want to know on whose authority.'],
    ['gorden', 'Mine.']]),
  talk('flood', 4, 7, [
    ['gorden', 'You lean on a door as if you’d done it before.'],
    ['laci', 'There was a flood once. They stood me against the door and went up on the roof.'],
    ['gorden', 'And left you there.'],
    ['laci', 'It held. They came back down for me. Well. For the spoons.']]),
  talk('stairs', 4, 6, [
    ['potret', 'Two of us went into that house. Three of us came down the stairs.'],
    ['bantal', 'Who was the third?'],
    ['potret', 'It stopped at the gate. It waved.'],
    ['bantal', 'Did you wave back?'],
    ['potret', 'One does not like to be rude.']]),
];
