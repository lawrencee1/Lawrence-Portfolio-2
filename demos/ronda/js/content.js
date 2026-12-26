// Ronda: everything that is written by hand. Words, houses, nights and the kids who are still up.
// Pure data, no logic. The numbers that decide how a job goes live in rules.js.

export const FEARS = [
  { id: 'dark', name: 'The dark', short: 'Dark' },
  { id: 'crawl', name: 'Crawly things', short: 'Crawly' },
  { id: 'noise', name: 'Odd noises', short: 'Noises' },
  { id: 'stare', name: 'Being stared at', short: 'Stares' },
  { id: 'huge', name: 'Very big things', short: 'Big' },
];

// skills in FEARS order. They start at 0 to 5 and can be trained up to 8.
export const MONSTERS = [
  { id: 'gorden', name: 'Gorden', gloss: 'curtain', skills: [5, 0, 1, 1, 2], pace: 0.9,
    trick: { name: 'Muffle', text: 'If a job goes wrong, nobody who went with Gorden is shaken.' },
    line: 'Hangs about. Has more feet than a curtain needs.' },
  { id: 'remah', name: 'Remah', gloss: 'crumbs', skills: [1, 5, 1, 0, 0], pace: 1.2,
    trick: { name: 'Splits up', text: 'Remah can be out on two jobs at once. Both halves rest when one gets home.' },
    line: 'Several hundred of them, and they all agree.' },
  { id: 'kipas', name: 'Kipas', gloss: 'fan', skills: [0, 0, 5, 2, 1], pace: 1.0,
    trick: { name: 'White noise', text: 'While Kipas is out, waiting kids wait 30% longer.' },
    line: 'Shakes its head at everything. Means nothing by it.' },
  { id: 'potret', name: 'Potret', gloss: 'portrait', skills: [1, 0, 0, 5, 1], pace: 1.0,
    trick: { name: 'Reads faces', text: 'From the bench, Potret can tell you exactly what a kid needs. Then it has to rest.' },
    line: 'Nobody remembers whose uncle it is.' },
  { id: 'payung', name: 'Payung', gloss: 'umbrella', skills: [2, 0, 0, 1, 5], pace: 1.3,
    trick: { name: 'Catches the wind', text: 'Whoever goes with Payung travels as fast as Payung.' },
    line: 'Very shy, right up until it opens.' },
  { id: 'bantal', name: 'Bantal', gloss: 'pillow', skills: [3, 1, 2, 0, 0], pace: 0.8,
    trick: { name: 'Somewhere to lie down', text: 'Everyone who went with Bantal rests half as long. So does Bantal.' },
    line: 'Means to be frightening. Is mostly comfortable.' },
  { id: 'laci', name: 'Laci', gloss: 'drawers', skills: [1, 1, 2, 1, 2], pace: 0.7,
    trick: { name: 'Borrows', text: 'With a partner, Laci copies the partner\u2019s best skill.' },
    line: 'A bit of everything, none of it folded.' },
  { id: 'akar', name: 'Akar', gloss: 'pot plant', skills: [1, 4, 0, 0, 3], pace: 0.8,
    trick: { name: 'Straight on', text: 'Akar can be sent again while it is walking back, and skips its rest.' },
    line: 'Was watered once in March and has not stopped since.' },
];

// step: together they are a little better at everything they can do. bicker: a little worse.
export const PAIRS = [
  { a: 'gorden', b: 'kipas', kind: 'step', text: 'Kipas blows, Gorden billows. They have done this before.' },
  { a: 'gorden', b: 'potret', kind: 'step', text: 'They have shared a wall for years.' },
  { a: 'payung', b: 'akar', kind: 'step', text: 'Both of them cheer up when it rains.' },
  { a: 'laci', b: 'bantal', kind: 'step', text: 'Same bedroom, same bedtime.' },
  { a: 'remah', b: 'akar', kind: 'step', text: 'Remah lives in the saucer.' },
  { a: 'remah', b: 'kipas', kind: 'bicker', text: 'One breeze and Remah is all over the stairs.' },
  { a: 'remah', b: 'bantal', kind: 'bicker', text: 'Crumbs in the pillow. It has come up before.' },
  { a: 'gorden', b: 'payung', kind: 'bicker', text: 'They cannot agree on who opens first.' },
  { a: 'potret', b: 'laci', kind: 'bicker', text: 'Potret looks in the drawers. Laci minds.' },
  { a: 'kipas', b: 'akar', kind: 'bicker', text: 'Akar says the air is too dry. Kipas is the air.' },
];

// Four rows up the hill: h1-h4 lowest, h5-h8, h9-h11, h12-h14 at the top.
// travel: seconds one way for a monster of pace 1.
export const HOUSES = [
  { id: 'h1', name: '2 Pier Lane', travel: 5 },
  { id: 'h2', name: '5 Pier Lane', travel: 6 },
  { id: 'h3', name: '9 Ferry Bend', travel: 8 },
  { id: 'h4', name: '1 Net Shed Row', travel: 9.5 },
  { id: 'h5', name: '14 Mango Steps', travel: 7 },
  { id: 'h6', name: '17 Mango Steps', travel: 8.5 },
  { id: 'h7', name: '3 Clove Corner', travel: 10 },
  { id: 'h8', name: '8 Clove Corner', travel: 12 },
  { id: 'h9', name: '6 Water Tank Lane', travel: 11 },
  { id: 'h10', name: '11 Water Tank Lane', travel: 12 },
  { id: 'h11', name: '4 Frangipani Turn', travel: 14 },
  { id: 'h12', name: '21 Kite Stairs', travel: 13 },
  { id: 'h13', name: '22 Kite Stairs', travel: 14.5 },
  { id: 'h14', name: '1 Top of the Hill', travel: 15.5 },
];

// length: seconds in which calls come in. calls: how many. patience: seconds a kid waits, low to high.
// wave: how many come at about the same time. clash: how often two in a wave have the same fear.
// reach: the furthest house that calls. twos, threes: how many rooms fit two or three. twists: how many calls have one.
export const NIGHTS = [
  { n: 1, title: 'First watch', crew: ['gorden', 'remah', 'kipas', 'bantal'],
    tip: 'Read the marked words. They tell you what keeps the kid up.',
    length: 132, reach: 10, calls: 7, wave: [1, 1], clash: 0.2, patience: [42, 52], twos: 0, threes: 0, twists: 0 },
  { n: 2, title: 'Something on the stairs opens', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung'], newcomer: 'payung',
    tip: 'Some rooms fit two. What they can do adds up.',
    length: 160, reach: 12, calls: 9, wave: [1, 2], clash: 0.2, patience: [40, 50], twos: 2, threes: 0, twists: 0 },
  { n: 3, title: 'Somebody is looking', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret'], newcomer: 'potret',
    tip: 'Not sure about a clue? Potret can read the kid from the bench.',
    length: 175, reach: 14, calls: 12, wave: [1, 2], clash: 0.3, patience: [40, 50], twos: 3, threes: 0, twists: 0 },
  { n: 4, title: 'Two by two', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci'], newcomer: 'laci',
    tip: 'More rooms for two tonight. How a pair gets along matters as well.',
    length: 175, calls: 14, wave: [2, 3], clash: 0.5, patience: [40, 50], twos: 5, threes: 0, twists: 0 },
  { n: 5, title: 'The plant has moved', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci', 'akar'], newcomer: 'akar',
    tip: 'Some rooms fit three. Things may come up while they are in there.',
    length: 160, calls: 15, wave: [2, 3], clash: 0.7, patience: [38, 48], twos: 4, threes: 2, twists: 4 },
  { n: 6, title: 'Nobody on the bench', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci', 'akar'],
    tip: 'A decent pick now can beat a perfect one later.',
    length: 165, calls: 16, wave: [2, 4], clash: 0.8, patience: [37, 47], twos: 5, threes: 2, twists: 5 },
  { n: 7, title: 'Everyone is up', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci', 'akar'],
    tip: 'You will not get to all of them. Choose.',
    length: 170, calls: 17, wave: [3, 4], clash: 0.8, patience: [36, 46], twos: 6, threes: 3, twists: 6 },
];

// Night 8 and every night after it. Calls come closer together until `lives` kids are up for good.
export const LONG_NIGHT = {
  n: 8, title: 'The Long Night', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci', 'akar'],
  tip: 'It goes on until five kids are up for good.',
  length: 360, lives: 5, patience: [34, 46],
};

// One case per kid. need: how much of each fright it takes, 1 to 9. The player never sees these before the job is done.
// slots: how many monsters fit. min: first night it may appear. The clue never names a fear.
// *Marked* words: one for every need of 2 or more, in the same order as `need`. Needs of 1 are only in the plain words.
const c = (id, name, age, min, slots, need, clue, twist) => ({ id, kid: { name, age }, clue, need, min, slots, ...(twist ? { twist } : {}) });
const t = (text, ...options) => ({ text, options: options.map(([label, fear, need]) => ({ label, fear, need })) });

export const CALLS = [
  // ---- night 1: one of you
  c('sari', 'Sari', 4, 1, 1, { dark: 2, crawl: 3 }, 'Sleeps right beside the *switch*. Keeps both feet off the rug, because of *all the little legs*.'),
  c('wayan', 'Wayan', 5, 1, 1, { dark: 6 }, 'Hall light on, desk lamp on, *torch under the pillow*. Has asked if the moon can come any closer.'),
  c('bagas', 'Bagas', 8, 1, 1, { dark: 5, noise: 2 }, 'Knows it is nine steps from the *switch* to the bed. Loses count when the *pipes knock*.'),
  c('putu', 'Putu', 6, 1, 1, { noise: 5, dark: 1 }, 'Has asked the *humming fridge* what it meant by that. Would like the landing light left on.'),
  c('komang', 'Komang', 7, 1, 1, { crawl: 5, dark: 2 }, '*Shakes out both slippers*, then the pillow, then the slippers again. Does it by *torchlight*.'),
  c('anwar', 'Anwar', 8, 1, 1, { crawl: 5, noise: 2 }, 'Something *ran along the skirting board*. He tried to count its feet *by ear*, and ran out of numbers.'),
  c('kirana', 'Kirana', 7, 1, 1, { noise: 5, crawl: 1 }, 'Knows the *tap drips* in threes. Is sure something small is walking in time with it.'),
  c('rizki', 'Rizki', 9, 1, 1, { noise: 5, dark: 1 }, 'Keeps a list of everything *the roof has said* tonight. Writes it with the lamp on.'),
  c('gilang', 'Gilang', 7, 1, 1, { huge: 2, noise: 4 }, 'Has *measured the wardrobe* and moved his bed away from it. Says it *creaks* when it leans over.'),
  c('nanda', 'Nanda', 5, 1, 1, { crawl: 4, noise: 1, huge: 1 }, 'Heard a scratch. It was either very small with *a lot of feet*, or as tall as the house.'),
  c('ucok', 'Ucok', 10, 1, 1, { noise: 6 }, 'Sits up for every *gate, drain and pipe*. Has scored them all out of ten.'),
  c('amina', 'Amina', 5, 1, 1, { dark: 4, noise: 2 }, 'Says good night to the *lamp* and leaves it on. The *stairs said something* back.'),
  c('dimas', 'Dimas', 6, 1, 1, { dark: 4, crawl: 1, huge: 1 }, 'Has asked for a *brighter lamp*, a broom, and somebody taller.'),
  c('bimo', 'Bimo', 7, 1, 1, { noise: 2, dark: 4, huge: 1 }, 'Something outside is *snoring*. It must be very wide, he says, and it only starts once the *lamps are out*.'),
  c('tari', 'Tari', 6, 1, 1, { dark: 2, crawl: 3, noise: 1 }, 'Wants the *lamp on*, the rug *checked for legs*, and an explanation for that click.'),
  c('sinta', 'Sinta', 5, 1, 1, { dark: 3, noise: 3, crawl: 1 }, 'Would like the *lamp* left on until the *gate stops squeaking*, and the ant to go home.'),

  // ---- night 2: Payung arrives, and so does the size of things
  c('ketut', 'Ketut', 4, 2, 1, { huge: 6, dark: 1 }, 'Walks the long way round the *water tank*, with a torch. Has asked when it will stop growing.'),
  c('raka', 'Raka', 8, 2, 1, { huge: 6 }, 'Asked *how tall a ferry is* standing up. Then asked how wide his door is.'),
  c('linh', 'Linh', 6, 2, 1, { huge: 4, dark: 3 }, 'The mango tree has *got taller* since the *sun went down*. She would like it checked, with a lamp.'),
  c('yuda', 'Yuda', 7, 2, 1, { huge: 6, dark: 1 }, 'Thinks *the hill steps closer* once the street lamps go off. Has marked on the window where it was.'),
  c('wulan', 'Wulan', 5, 2, 1, { huge: 5, noise: 1 }, 'Something *as wide as the road* went past, humming. Her father says lorry. She has asked for a second opinion.'),
  c('ines', 'Ines', 9, 2, 1, { dark: 4, huge: 3 }, 'Perfectly fine until the *lamp goes off*. That, she says, is when the *wardrobe stands up* straight.'),
  c('hoang', 'Hoang', 10, 2, 1, { dark: 6, huge: 2 }, 'Walks to the *unlit end* of the hall on purpose, to ask *whoever fills it* to move over.'),
  c('citra', 'Citra', 6, 2, 1, { stare: 2, huge: 4 }, 'Has moved the teddy so it *faces the wall*. It is a *very large* teddy.'),
  c('tegar', 'Tegar', 8, 2, 1, { dark: 3, huge: 3, stare: 1 }, 'After *lights out* the coat stand is *taller*, and it knows he is awake.'),
  c('yuki', 'Yuki', 5, 2, 1, { dark: 5, stare: 2 }, 'Owns *four night lights*. The one shaped like an owl has been asked to *look the other way*.'),
  c('omar', 'Omar', 6, 2, 1, { crawl: 5, huge: 1 }, 'Found *one ant*. Would now like to know the size of the one in charge.'),
  c('laras', 'Laras', 7, 2, 1, { stare: 2, dark: 5 }, 'Has turned every poster to *face the wall*. Leaves the *lamp on* to make sure they stay that way.'),
  c('putri', 'Putri', 7, 2, 1, { crawl: 5, noise: 2 }, 'Says the geckos meet behind the clock. The *little feet* arrive, and then the *ticking stops*.'),
  c('aisha', 'Aisha', 8, 2, 1, { noise: 5, huge: 2 }, 'Somebody is *dragging furniture* across the roof. Judging by the sofa, they are *no ordinary size*.'),
  c('bagus', 'Bagus', 8, 2, 1, { dark: 4, crawl: 1, noise: 1 }, 'Has *a torch for each hand*, a broom for the ants, and a question about the gate.'),

  // ---- night 3: Potret, and everybody it reminds you of
  c('arif', 'Arif', 5, 3, 1, { stare: 6 }, 'Has *turned round the doll*, the clock and the calendar with the goat. Now lies facing them, to be sure.'),
  c('priya', 'Priya', 8, 3, 1, { stare: 4, huge: 2 }, 'The statue at the junction *turns its head* when she goes by. It is *four metres tall* and has a good view.'),
  c('bayu', 'Bayu', 9, 3, 1, { stare: 3, noise: 3 }, 'Checked the *keyhole for an eye*. There was no eye, but he *heard it* blink.'),
  c('zanele', 'Zanele', 10, 3, 1, { stare: 6 }, 'Has not *blinked at the portrait* in the hall since seven. Says she is winning.'),
  c('tomasz', 'Tomasz', 8, 3, 1, { stare: 4, dark: 2 }, 'Has asked his coat to stop *looking at him with the buttons*. It only does it after *lights out*.'),
  c('melati', 'Melati', 5, 3, 1, { dark: 4, crawl: 1, stare: 1 }, 'Under the bed there is *no light at all*, there are several legs, and they have seen her.'),
  c('mateo', 'Mateo', 8, 3, 1, { dark: 4, stare: 2 }, 'Runs past the *unlit bathroom* every time. Nods to the *mirror* on the way, in case it saw.'),
  // room for two, while the crew is still small
  c('mika', 'Mika', 6, 2, 2, { dark: 5, crawl: 6, noise: 1 }, 'Wants the door open, for *the light in the hall*. Also wants it shut, because of *the beetles*. The hinge squeaks both ways.'),
  c('anjani', 'Anjani', 7, 2, 2, { noise: 8, dark: 6 }, 'The shutters *rattle* on the hour. She counts them from behind a *torch*.'),
  c('jonas', 'Jonas', 8, 2, 2, { huge: 6, noise: 6 }, 'Something behind the hill is *taller than the hill*. It *hums* when the ferry comes in.'),
  c('leilani', 'Leilani', 6, 2, 2, { crawl: 5, noise: 4 }, 'Heard *tiny marching* in the wall and joined in. Stopped when it *knocked back*.'),
  c('enzo', 'Enzo', 9, 3, 2, { stare: 8, dark: 6 }, 'Says the moon *has not turned away* since eight. Shut the curtain on it, and could not find *his own hands*.'),
  c('dewa', 'Dewa', 7, 3, 2, { huge: 6, crawl: 6 }, 'A leg came round the water tower, *as long as the street*. He would like to know *how many more there are*.'),
  c('damar', 'Damar', 7, 3, 1, { noise: 2, stare: 2, huge: 2 }, 'A cow *breathed out* at his window, then *looked at him* for a while. It *took up the whole window*.'),
  c('noor', 'Noor', 6, 3, 1, { huge: 5, crawl: 1 }, 'Thinks the *banyan tree* has only sat down for a moment. Has counted eight knees.'),
  c('hana', 'Hana', 5, 3, 1, { huge: 4, stare: 2 }, 'The moon came up *much too wide* tonight. She says it *looked in* at her first.'),
  c('reza', 'Reza', 8, 3, 1, { crawl: 7 }, 'Has drawn a chalk line round his bed. Nobody with *more than four legs* may cross it.'),
  c('tuti', 'Tuti', 6, 3, 1, { noise: 4, stare: 3 }, 'The radio is switched off and *still talking*. Its little red light is *watching her*.'),

  // ---- night 4: some rooms fit two
  c('freya', 'Freya', 4, 4, 1, { noise: 7 }, 'Has thanked the *dripping tap* for stopping. It has not stopped.'),
  c('sekar', 'Sekar', 6, 4, 1, { noise: 4, huge: 2 }, 'Says the *pipes* sound like someone clearing their throat. Someone with a *very long throat*.'),
  c('nadia', 'Nadia', 7, 4, 1, { dark: 7 }, 'Has *hired fireflies*. Pays them in sugar water, and they are late.'),
  c('rangga', 'Rangga', 9, 4, 2, { dark: 9, crawl: 2 }, 'Shuts his eyes before anyone can *reach the switch*, so that it was his idea. Keeps his feet up, because of *the ants*.'),
  c('diego', 'Diego', 10, 4, 2, { dark: 6, huge: 7 }, 'Put his own *lamp out* to see if the *mountain* would come in. Says it is thinking about it.'),
  c('kadek', 'Kadek', 8, 4, 2, { dark: 3, noise: 3, huge: 6 }, 'When the *power goes out*, the house *breathes*. He says you can tell by the breath that it is *not a small house*.'),
  c('leila', 'Leila', 8, 4, 2, { crawl: 4, noise: 3, stare: 3 }, 'Something with *a lot of feet* went *pattering over the tin roof*. Then it stopped, because it had *noticed her*.'),
  c('intan', 'Intan', 10, 4, 2, { huge: 4, stare: 8 }, 'Asked the *lighthouse* to *look at somebody else* for once. It came round again.'),
  c('thabo', 'Thabo', 9, 4, 2, { dark: 4, crawl: 6 }, 'Feels along the wall for the *switch* and finds *the gecko*. They have both stopped apologising.'),
  c('joko', 'Joko', 7, 4, 2, { dark: 4, huge: 4, crawl: 4 }, 'His torch rolled behind the wardrobe and *went out*. Something *very long*, with *too many elbows*, passed it back.'),
  c('kofi', 'Kofi', 10, 4, 2, { huge: 7, stare: 5 }, 'Says the *harbour crane* bends down to *look in*. Has told it what time he goes to bed.'),
  c('emeka', 'Emeka', 10, 4, 2, { noise: 6, stare: 5 }, 'Reports a *hum from the cupboard*. It stops when he moves, so it must *have a view*.'),
  c('siti', 'Siti', 9, 4, 2, { crawl: 9, stare: 2 }, 'Stands the legs of her bed in four bowls of water, so *nothing can climb up*. Now and then a swimmer *looks back at her*.'),

  // ---- night 5: some rooms fit three, and things come up once you are in them
  c('lupe', 'Lupe', 8, 5, 1, { dark: 2, crawl: 5 }, 'Will only step on the white tiles, and only with the *lamp on*, ever since one of the others *grew legs*.',
    t('A real gecko is already on the wall, doing your job.', ['*Scuttle* along beside it', 'crawl', 5], ['Put the *lamp* out on it', 'dark', 4])),
  c('jun', 'Jun', 7, 5, 1, { huge: 8 }, 'Built a cushion fort with a very low door, so that it *cannot get more than a toe in*.',
    t('The fort has a password. Nobody told you.', ['Be *taller than the fort*', 'huge', 6], ['*Hum* until he looks out', 'noise', 5], ['*Watch* the door', 'stare', 5])),
  c('surya', 'Surya', 8, 5, 1, { crawl: 3, huge: 4 }, 'Caught a *beetle* in a jar. Let it go, thinking of *the size of its mother*.',
    t('The jar is back on the sill, and there is a beetle in it.', ['Be the mother, at *full height*', 'huge', 5], ['*Scurry*, low down', 'crawl', 5])),
  c('aroha', 'Aroha', 5, 5, 1, { dark: 6, crawl: 1 }, 'Sleeps in the *lit half* of the bed. The other half has legs.',
    t('She offers you the other half.', ['*Dim* the lamp a little', 'dark', 5], ['Put out *six or seven legs*', 'crawl', 4])),
  c('ravi', 'Ravi', 9, 5, 1, { noise: 3, stare: 4 }, 'The doll on the shelf *hums*. He does not mind the humming. He minds *the eyes*.',
    t('The doll starts humming before you have done anything.', ['*Hum* the second part', 'noise', 5], ['*Look back* at him from the shelf', 'stare', 5])),
  c('mei', 'Mei', 6, 5, 1, { dark: 2, noise: 3, stare: 2 }, '*Lights out*, then a *whisper*, then the feeling of *a small audience*.',
    t('She has set out chairs for the audience.', ['Take a seat and *look back*', 'stare', 4], ['*Whisper* from the back row', 'noise', 5])),
  c('zahra', 'Zahra', 6, 5, 1, { crawl: 5, stare: 1 }, 'Somebody with *feelers* lives in her left shoe. When she looks in, they look out.'),
  c('ayu', 'Ayu', 6, 5, 1, { crawl: 3, huge: 3, stare: 1 }, 'It has *eight legs* and lives over the bed. It has not blinked, and it was *smaller yesterday*.'),
  c('anouk', 'Anouk', 10, 5, 2, { crawl: 6, huge: 7 }, 'Found footprints on the stairs. *Six at a time*, each one *the size of a plate*.',
    t('She is dusting the footprints for clues.', ['Add one more, *wider*', 'huge', 8], ['Go along the banister *on forty small feet*', 'crawl', 7])),
  c('bram', 'Bram', 9, 5, 2, { dark: 7, noise: 6 }, 'Sits under the table with the *lamp off* and *knocks*, to see who knocks back.',
    t('He knocks. It is a rhythm, and he is waiting for the end of it.', ['*Knock* the ending', 'noise', 7], ['Say nothing and *dim* the room', 'dark', 7])),
  c('marisol', 'Marisol', 8, 5, 2, { stare: 6, crawl: 6 }, '*Eight eyes*, she says, and all of them on her. She has not asked about *the legs*.',
    t('She asks about the legs.', ['Show her *the legs*', 'crawl', 6], ['Keep it to *the eyes*', 'stare', 6])),
  c('pavel', 'Pavel', 10, 5, 2, { huge: 5, dark: 4, stare: 3 }, 'Swears the *bronze general* climbs down once the *lamps are off*, and has to bend to *see under his door*.'),
  c('butet', 'Butet', 10, 5, 2, { noise: 9, dark: 2 }, 'Has *replied to the wind* in full sentences. Leaves the *porch light* on, so that it can find its way back.',
    t('The wind drops at exactly the wrong moment.', ['*Howl* on its behalf', 'noise', 8], ['Cover the *lamp*', 'dark', 6])),
  c('dara', 'Dara', 8, 5, 3, { dark: 7, crawl: 5, noise: 5 }, 'Three cousins on one mattress. One wants the *lamp*, one has seen *a leg*, one keeps *hearing the gate*.'),
  c('fitri', 'Fitri', 9, 5, 3, { stare: 8, dark: 9, huge: 1 }, 'A sleepover, and a pile of coats. It is taller than it was, it has *turned to face them*, and nobody will go to *the switch*.',
    t('Somebody throws a sock at the coats.', ['Put the *lamp* out before it lands', 'dark', 8], ['*Look* at whoever threw it', 'stare', 8], ['Throw it back from *higher up*', 'huge', 7])),
  c('hadi', 'Hadi', 7, 5, 3, { crawl: 5, huge: 7, noise: 4 }, 'The cousins have a tent in the living room. Something with *feelers* is in it, something *the size of the tent* is not, and *the zip keeps going*.'),

  // ---- night 6
  c('tariq', 'Tariq', 10, 6, 1, { dark: 8 }, 'Took the *bulb out* himself. Is sitting up to see what happens.',
    t('He has the bulb in his hand and could change his mind.', ['Close the *last gap of light*', 'dark', 7], ['*Breathe out*, politely', 'noise', 6])),
  c('nikos', 'Nikos', 8, 6, 1, { noise: 6, crawl: 1 }, 'There is *tapping in the wall*. He has counted the taps and divided by legs.',
    t('He would like to check his sums with you.', ['*Tap out* the right answer', 'noise', 7], ['Let him count your *little feet*', 'crawl', 6])),
  c('lestari', 'Lestari', 9, 6, 2, { huge: 6, noise: 4, stare: 4 }, 'The parade puppets are in the hall, *heads against the ceiling*. One of them *creaked*, and now it *faces her door*.',
    t('A puppet falls over and takes the credit.', ['Stand up, *full height*', 'huge', 9], ['*Creak* again', 'noise', 8], ['*Peer* out from behind it', 'stare', 8])),
  c('oskar', 'Oskar', 9, 6, 2, { crawl: 7, noise: 6 }, 'Put his ear to the *termite mound* and asked it a question. Has been thinking about *what it said*.',
    t('He holds a glass to the wall and listens for you.', ['*Answer* him, slowly', 'noise', 8], ['*Swarm* out from under the glass', 'crawl', 9])),
  c('tala', 'Tala', 10, 6, 2, { huge: 9, stare: 3 }, 'Left a note on the roof for *whoever keeps sitting on it*. Would they please stop leaning over to *look in*.',
    t('There is a second note. It says thank you.', ['*Fill the roof* again, gently', 'huge', 9], ['*Look in* through the skylight', 'stare', 8])),
  c('wira', 'Wira', 9, 6, 2, { dark: 8, stare: 6 }, 'Lies awake under *three night lights*. Has drawn the curtain, in case the street is *looking in*.',
    t('He says, to nobody, that he knows you are there.', ['*Look* wherever he is looking', 'stare', 8], ['Put *one night light* out', 'dark', 9])),
  c('eka', 'Eka', 10, 6, 2, { dark: 6, huge: 8 }, 'The sea has *no lamps on it* and *no other side*. She has asked it to stay where it is.',
    t('The tide is in, and she is comparing you with it.', ['*Rise*', 'huge', 9], ['Take the *light* off the water', 'dark', 8])),
  c('ilham', 'Ilham', 5, 6, 1, { crawl: 5, dark: 2 }, 'Wears socks to bed so nothing can *march between his toes*. Leaves the *torch on*, pointing at the socks.',
    t('One sock is off.', ['*March* past it, all of you', 'crawl', 6], ['Borrow the *torch*', 'dark', 5])),
  c('elif', 'Elif', 6, 6, 1, { noise: 2, crawl: 6 }, 'Lay awake and *listened* to *one centipede* put on all of its shoes.'),
  c('murni', 'Murni', 10, 6, 2, { crawl: 7, huge: 7 }, 'Left out sugar for the *line of tiny guests* under the door. The bite marks start at *head height*.',
    t('The sugar is already gone.', ['Come back in *a long thin line*', 'crawl', 9], ['Lean in at *head height*', 'huge', 8])),
  c('nia', 'Nia', 7, 6, 1, { dark: 4, huge: 3, stare: 1 }, 'The goat next door is no trouble by day. Once the *lamps are out* it is up on the wall, *twice the goat*, looking down.'),
  c('galih', 'Galih', 10, 6, 2, { noise: 7, stare: 6 }, '*Knocked back* at the wall. It went quiet, and he could tell it was *looking*.'),
  c('pandu', 'Pandu', 9, 6, 1, { stare: 6, huge: 2 }, 'Asked the cat on the wardrobe to *look somewhere else*. It is *a lot of cat*, and he does not have one.'),
  c('ratih', 'Ratih', 10, 6, 3, { stare: 8, noise: 7, dark: 3, crawl: 1 }, 'Five friends, one earwig, one story. The *portrait turns its head*, *clears its throat*, and *the candle goes out*.',
    t('They have reached the part with the portrait.', ['*Look* up when they say so', 'stare', 9], ['*Cough* before the line', 'noise', 9])),
  c('made', 'Made', 9, 6, 3, { dark: 9, huge: 8, crawl: 1 }, 'The football team is staying over. The yard is *not lit*, it is *wider than it was*, and part of it has come in on small feet.'),
  c('tirta', 'Tirta', 8, 6, 3, { crawl: 8, noise: 6, stare: 4 }, 'Twins, and a cousin on the floor. The cousin reports *scuttling*, the twins report *chewing*, and all three feel *observed*.',
    t('The twins would like you to sort it out between you.', ['*Scuttle*, all together', 'crawl', 9], ['*Chew* louder', 'noise', 9])),

  // ---- night 7: everyone is up
  c('sanne', 'Sanne', 9, 7, 2, { huge: 5, crawl: 4, stare: 5 }, 'The octopus on the bathroom wall *takes up all the tiles*. It has *eight arms going* and is still *keeping an eye on her*.',
    t('She has drawn it a hat. You are standing where the hat goes.', ['Wear the hat, *taller*', 'huge', 9], ['Wave *all the little arms*', 'crawl', 8])),
  c('kiri', 'Kiri', 10, 7, 2, { dark: 6, noise: 8 }, 'Looks forward to *power cuts*. That is when the *walls get talkative*.',
    t('The power comes back on.', ['Put the *lights* out again', 'dark', 9], ['*Talk over* the fridge', 'noise', 9])),
  c('dewi', 'Dewi', 9, 7, 2, { noise: 7, crawl: 7 }, 'Lies on the floor to *listen* to *the woodworm*. Reports that they are nearly through.',
    t('She says shh and points at the floor.', ['*Munch* so she can hear it', 'noise', 9], ['Come up through the gap, *one leg after another*', 'crawl', 9])),
  c('ilse', 'Ilse', 10, 7, 2, { dark: 6, stare: 8 }, 'Put out the *lamp* to see if the painting would *stop looking*. Is fairly sure it leaned forward.',
    t('She asks for a second sitting.', ['Hold her *gaze*', 'stare', 9], ['Put the *lamp* out again', 'dark', 8])),
  c('fajar', 'Fajar', 8, 7, 2, { noise: 5, huge: 9 }, 'Heard the *ferry horn* and worked out the *size of the animal*.',
    t('The ferry sounds its horn again, closer.', ['*Call back*', 'noise', 8], ['Be the animal, *all of it*', 'huge', 9])),
  c('tomoko', 'Tomoko', 8, 7, 2, { noise: 5, dark: 5, crawl: 4 }, 'Says the *rustling* comes from the one corner the *lamp cannot reach*. It is *folding its legs*.',
    t('She slides a biscuit into the corner.', ['*Crunch* it', 'noise', 8], ['Send the plate back on *little legs*', 'crawl', 8])),
  c('gede', 'Gede', 10, 7, 2, { crawl: 9, noise: 4 }, 'Keeps a *snail hotel* under the bed. Wakes up at two to count the guests, and to ask *who rang*.',
    t('One guest is missing.', ['*Slide* in under the door', 'crawl', 9], ['*Knock* from an empty room', 'noise', 8])),
  c('uli', 'Uli', 8, 7, 2, { crawl: 7, stare: 6 }, 'Says the vines on the wallpaper have *grown feet*, and that two of the leaves *blink*.'),
  c('wahyu', 'Wahyu', 10, 7, 2, { huge: 8, stare: 6 }, 'Waved at the *mountain*. It has been *looking at him differently* since.',
    t('He waves at you.', ['*Look* at him, do not wave', 'stare', 8], ['Stand up *to the ceiling* and wave', 'huge', 9])),
  c('agus', 'Agus', 9, 7, 2, { stare: 9, dark: 3 }, 'Has *sewn an eyepatch* for every toy he owns, by *torchlight*. Now suspects the shirt buttons.',
    t('There is one eyepatch left, and he is holding it out.', ['*Look* at him over it', 'stare', 9], ['Take it, and *the lamp*', 'dark', 7])),
  c('solveig', 'Solveig', 7, 7, 1, { noise: 4, huge: 3, stare: 1 }, '*Thump, thump*, from upstairs, in *enormous shoes*. When she looked up, it stopped, and looked down.',
    t('Her own shoes are lined up by the door. They are quite small.', ['Step beside them, *five sizes up*', 'huge', 7], ['*Creak* one board', 'noise', 7])),
  c('rio', 'Rio', 9, 7, 1, { huge: 9 }, 'Sleeps at the very edge of the bed. Says it needs *the other nine tenths*.'),
  c('ocha', 'Ocha', 8, 7, 1, { stare: 9 }, 'Has made *tiny sunglasses for the goldfish*. It was the only way either of them could sleep.'),
  c('teguh', 'Teguh', 10, 7, 1, { crawl: 7, dark: 2 }, 'Runs a night school for *caterpillars*. Attendance is good. He would like *a lamp* for the back row.'),
  c('kinan', 'Kinan', 7, 7, 1, { noise: 6, stare: 3 }, 'Has written to the *frogs* about the second verse. They read it and *looked at her*.'),
  c('yohan', 'Yohan', 10, 7, 3, { huge: 8, noise: 7, dark: 4 }, 'Eight cousins on one veranda. The *mountain* *cleared its throat*, the *street lamps went*, and now nobody admits to being awake.',
    t('One cousin stands up to have a look.', ['Stand up as well, and *keep going up*', 'huge', 9], ['*Rumble*', 'noise', 9])),
  c('salma', 'Salma', 9, 7, 3, { crawl: 7, stare: 8, huge: 4 }, 'Somebody brought *their gecko* to the sleepover. It is out, everyone feels *its eye on them*, and it is said to have been *growing all evening*.',
    t('They have put a biscuit out for it.', ['Take the biscuit with *a lot of small feet*', 'crawl', 9], ['*Look* at the biscuit, then at them', 'stare', 9])),
  c('benny', 'Benny', 8, 7, 3, { dark: 7, stare: 6, noise: 5, crawl: 1 }, 'New year at Grandmother\u2019s, nine to a room. The *fuse has gone*, the *wall of faces* has not, one of them *sniffed*, and there is an ant.'),
  c('luh', 'Luh', 9, 7, 3, { crawl: 7, noise: 6, dark: 5, huge: 1 }, 'The camping trip was moved indoors. They kept the *beetles*, the *owl calls* and the *one-lantern rule*, and somebody\u2019s uncle is the bear.',
    t('The lantern goes round, and stops at you.', ['Blow out *the lantern*', 'dark', 9], ['Do *the owl*', 'noise', 9], ['Pass it on, *leg by leg*', 'crawl', 9])),
];

// {kid} is replaced with the kid's name. `by` holds lines for one monster, used about half the time.
export const RESULT = {
  sleep: [
    'Under the blanket in one go. Out before the feather lands.',
    '{kid} said oh, very quietly, and dived. Asleep.',
    'One gasp, one blanket, one snore.',
    '{kid} is a lump under the covers, breathing slowly.',
    'Blanket up, eyes shut, and that was that.',
    '{kid} hid so well that sleep found {kid} first.',
    'A small squeak, then nothing until morning.',
    'Gone under. One foot is still out, but asleep.',
  ],
  // the kid says boo back, and is up for good
  fail: [
    '{kid} said boo back. It was better than ours.',
    '{kid} said boo first. Nobody was ready for that.',
    'Boo, said {kid}, and turned the light on to see how it went.',
    '{kid} waited politely for the end, and then said boo.',
    'A boo from under the blanket. It was not one of ours.',
    '{kid} said boo, and then asked if everyone was all right.',
    '{kid} gave it six out of ten, and showed how it is done.',
    'Boo, said {kid}. Wide awake, and pleased about it.',
  ],
  giveup: [
    'Nobody came. {kid} has started a puzzle.',
    '{kid} got tired of waiting and is not tired at all now.',
    'Too late. {kid} is up and teaching the bear to count.',
    '{kid} has found the biscuits. That is that.',
  ],
  by: {
    gorden: {
      sleep: ['The curtain moved. There was no wind. {kid} did not wait to find out.', 'Eleven small bare feet under the hem. {kid} counted to four and went under.'],
      fail: ['{kid} looked behind the curtain, said boo, and then thanked it.'],
    },
    remah: {
      sleep: ['The biscuit left on its own. {kid} let it.', 'Something small went by, for about a minute. {kid} pulled up the blanket.'],
      fail: ['{kid} said boo, and Remah went in four hundred directions.'],
    },
    kipas: {
      sleep: ['Whirr, tick, whirr. {kid} was gone by the second tick.', 'Kipas turned its head, stopped, and turned it back. That did it.'],
      fail: ['{kid} said boo into the fan, to hear the wobble. It was a very good boo.'],
    },
    potret: {
      sleep: ['It looked at {kid}. {kid} looked at the blanket, from the inside.', 'The eyes moved. {kid} moved faster.'],
      fail: ['{kid} said boo. Potret blinked, which it does not do.'],
    },
    payung: {
      sleep: ['It opened. {kid} closed.', 'A click, a shadow, a blanket. Good night.'],
      fail: ['{kid} said boo, and Payung shut with a snap.'],
    },
    bantal: {
      sleep: ['{kid} leaned back, and the pillow leaned back too. Asleep on the spot.', 'The pillow said boo. {kid} fell asleep on it out of manners.'],
      fail: ['The pillow said boo. {kid} said it louder. There are feathers.'],
    },
    laci: {
      sleep: ['The third drawer opened by itself. {kid} decided to be asleep.', 'It put its tongue out. It was a sock. {kid} had seen enough.'],
      fail: ['{kid} said boo into the top drawer. It came out of the bottom one.'],
    },
    akar: {
      sleep: ['The plant was by the window. Then it was by the bed. {kid} was under it all.', 'One leaf, over the edge of the bed. {kid} went under like a stone.'],
      fail: ['{kid} said boo, and then watered it.'],
    },
  },
};
