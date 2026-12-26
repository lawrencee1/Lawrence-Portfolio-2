// Ronda: everything that is written by hand. Words, houses, nights and the kids who are still up.
// Pure data, no logic. The numbers that decide a fright live in rules.js.

export const FEARS = [
  { id: 'dark', name: 'The dark', short: 'Dark' },
  { id: 'crawl', name: 'Crawly things', short: 'Crawly' },
  { id: 'noise', name: 'Odd noises', short: 'Noises' },
  { id: 'stare', name: 'Being stared at', short: 'Stares' },
  { id: 'huge', name: 'Very big things', short: 'Big' },
];

// skills are 0 to 5 in FEARS order
export const MONSTERS = [
  { id: 'gorden', name: 'Gorden', gloss: 'curtain', skills: [4, 0, 1, 1, 2], pace: 0.9,
    trick: { name: 'Muffle', text: 'If the kid wails, Gorden keeps it indoors. Nobody next door wakes up.' },
    line: 'Hangs about. Has more feet than a curtain needs.' },
  { id: 'remah', name: 'Remah', gloss: 'crumbs', skills: [1, 4, 1, 0, 0], pace: 1.2,
    trick: { name: 'Splits up', text: 'Remah can be out on two jobs at once, and neither half is more tired for it.' },
    line: 'Several hundred of them, and they all agree.' },
  { id: 'kipas', name: 'Kipas', gloss: 'fan', skills: [0, 0, 4, 2, 1], pace: 1.0,
    trick: { name: 'White noise', text: 'While Kipas is out, waiting kids wait 30% longer.' },
    line: 'Shakes its head at everything. Means nothing by it.' },
  { id: 'potret', name: 'Potret', gloss: 'portrait', skills: [1, 0, 0, 4, 1], pace: 1.0,
    trick: { name: 'Reads faces', text: 'From the bench, for one candle, Potret fills in the gaps on a slip.' },
    line: 'Nobody remembers whose uncle it is.' },
  { id: 'payung', name: 'Payung', gloss: 'umbrella', skills: [2, 0, 0, 1, 5], pace: 1.3,
    trick: { name: 'Half open', text: 'You choose when you send it: half open for half the fright, or all the way.' },
    line: 'Very shy, right up until it opens.' },
  { id: 'bantal', name: 'Bantal', gloss: 'pillow', skills: [2, 1, 1, 0, 0], pace: 0.8,
    trick: { name: 'Soft landing', text: 'If the fright is only a little too much, Bantal catches it. It counts as just enough.' },
    line: 'Means to be frightening. Is mostly comfortable.' },
  { id: 'laci', name: 'Laci', gloss: 'drawers', skills: [1, 1, 2, 1, 2], pace: 0.7,
    trick: { name: 'Borrows', text: 'With a partner, Laci copies the partner\u2019s best skill for the job.' },
    line: 'A bit of everything, none of it folded.' },
  { id: 'akar', name: 'Akar', gloss: 'pot plant', skills: [1, 3, 0, 0, 3], pace: 0.8,
    trick: { name: 'Straight on', text: 'Akar can be sent again while it is walking back, on the same candle.' },
    line: 'Was watered once in March and has not stopped since.' },
];

// step: they work well together, the fright lands closer to where you aimed. bicker: it does not.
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
// travel: seconds one way for a monster of pace 1. next: who hears a wail.
export const HOUSES = [
  { id: 'h1', name: '2 Pier Lane', travel: 5, next: ['h2', 'h5'] },
  { id: 'h2', name: '5 Pier Lane', travel: 6, next: ['h1', 'h3', 'h6'] },
  { id: 'h3', name: '9 Ferry Bend', travel: 8, next: ['h2', 'h4', 'h7'] },
  { id: 'h4', name: '1 Net Shed Row', travel: 9.5, next: ['h3', 'h8'] },
  { id: 'h5', name: '14 Mango Steps', travel: 7, next: ['h6', 'h1', 'h9'] },
  { id: 'h6', name: '17 Mango Steps', travel: 8.5, next: ['h5', 'h7', 'h2'] },
  { id: 'h7', name: '3 Clove Corner', travel: 10, next: ['h6', 'h8', 'h3', 'h10'] },
  { id: 'h8', name: '8 Clove Corner', travel: 12, next: ['h7', 'h4', 'h11'] },
  { id: 'h9', name: '6 Water Tank Lane', travel: 11, next: ['h10', 'h5', 'h12'] },
  { id: 'h10', name: '11 Water Tank Lane', travel: 12, next: ['h9', 'h11', 'h7', 'h13'] },
  { id: 'h11', name: '4 Frangipani Turn', travel: 14, next: ['h10', 'h8', 'h14'] },
  { id: 'h12', name: '21 Kite Stairs', travel: 13, next: ['h13', 'h9'] },
  { id: 'h13', name: '22 Kite Stairs', travel: 14.5, next: ['h12', 'h14', 'h10'] },
  { id: 'h14', name: '1 Top of the Hill', travel: 15.5, next: ['h13', 'h11'] },
];

// length: seconds in which calls come in. calls: how many. patience: seconds a kid waits, low to high.
// reach: the furthest house that calls. hidden: share of slips with a gap. twos: how many rooms fit two. twists: how many calls have one.
export const NIGHTS = [
  { n: 1, title: 'First watch', crew: ['gorden', 'remah', 'kipas', 'bantal'],
    tip: 'Strong is not the same as right. A jumpy kid needs less than you think.',
    length: 118, reach: 10, calls: 7, patience: [38, 48], hidden: 0, twos: 0, twists: 0 },
  { n: 2, title: 'Something on the stairs opens', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung'], newcomer: 'payung',
    tip: 'Payung is a lot. Half open is often plenty.',
    length: 135, reach: 12, calls: 9, patience: [34, 44], hidden: 0.34, twos: 0, twists: 0 },
  { n: 3, title: 'Gaps in the slip', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret'], newcomer: 'potret',
    tip: 'Some slips have a gap. The clue fills it in. So does Potret, for a candle.',
    length: 165, reach: 14, calls: 11, patience: [32, 42], hidden: 0.4, twos: 0, twists: 0 },
  { n: 4, title: 'Room for two', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci'], newcomer: 'laci',
    tip: 'Some rooms fit two. A pair in step is steady. A pair that bickers is not.',
    length: 170, calls: 14, patience: [30, 38], hidden: 0.4, twos: 5, twists: 0 },
  { n: 5, title: 'The plant has moved', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci', 'akar'], newcomer: 'akar',
    tip: 'Things come up once you are in the room. Pick what your team is good at.',
    length: 175, calls: 16, patience: [28, 36], hidden: 0.45, twos: 5, twists: 5 },
  { n: 6, title: 'Nobody on the bench', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci', 'akar'],
    tip: 'Tired monsters miss. Let the candles relight before you need them.',
    length: 180, calls: 17, patience: [26, 34], hidden: 0.5, twos: 6, twists: 6 },
  { n: 7, title: 'Everyone is up', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci', 'akar'],
    tip: 'You will not get to all of them. Choose.',
    length: 190, calls: 20, patience: [22, 29], hidden: 0.55, twos: 8, twists: 8 },
];

// Night 8 and every night after it. Calls come closer together until `lives` kids are up for good.
export const LONG_NIGHT = {
  n: 8, title: 'The Long Night', crew: ['gorden', 'remah', 'kipas', 'bantal', 'payung', 'potret', 'laci', 'akar'],
  tip: 'It goes on until five kids are up for good.',
  length: 360, lives: 5, patience: [30, 40], hidden: 0.5,
};

// One case per kid. fears add up to 3. nerve: 1 jumpy, 2 steady, 3 fearless. min: first night it may appear.
// The clue never names the fear. It only says what the kid does about it.
const c = (id, name, age, min, nerve, slots, fears, clue, twist) =>
  ({ id, kid: { name, age }, clue, fears, nerve, min, slots, ...(twist ? { twist } : {}) });
const t = (text, ...options) => ({ text, options: options.map(([label, fear, need]) => ({ label, fear, need })) });

export const CALLS = [
  // ---- night 1: one fits, the slip says everything
  c('sari', 'Sari', 4, 1, 1, 1, { dark: 2, crawl: 1 }, 'Sleeps right beside the switch. Keeps both feet off the rug, because of who walks there.'),
  c('wayan', 'Wayan', 5, 1, 1, 1, { dark: 3 }, 'Hall light on, desk lamp on, torch under the pillow. Has asked if the moon can come any closer.'),
  c('bagas', 'Bagas', 8, 1, 2, 1, { dark: 2, noise: 1 }, 'Knows it is nine steps from the switch to the bed. Loses count when the pipes knock.'),
  c('putu', 'Putu', 6, 1, 1, 1, { noise: 2, dark: 1 }, 'Has asked the fridge what it meant by that. Would like the landing light left on.'),
  c('komang', 'Komang', 7, 1, 2, 1, { crawl: 2, dark: 1 }, 'Shakes out both slippers, then the pillow, then the slippers again. Does it by torchlight.'),
  c('anwar', 'Anwar', 8, 1, 2, 1, { crawl: 2, noise: 1 }, 'Something ran along the skirting board. He tried to count the feet by ear, and ran out of numbers.'),
  c('kirana', 'Kirana', 7, 1, 2, 1, { noise: 2, crawl: 1 }, 'Knows the tap drips in threes. Is sure something small is walking in time with it.'),
  c('rizki', 'Rizki', 9, 1, 2, 1, { noise: 2, dark: 1 }, 'Keeps a list of everything the roof has said tonight. Writes it with the lamp on.'),
  c('gilang', 'Gilang', 7, 1, 1, 1, { huge: 2, noise: 1 }, 'Has measured the wardrobe and moved his bed away from it. Says it creaks when it leans over.'),
  c('nanda', 'Nanda', 5, 1, 1, 1, { crawl: 1, noise: 1, huge: 1 }, 'Heard a scratch. It was either very small with a lot of feet, or as tall as the house.'),
  c('ucok', 'Ucok', 10, 1, 3, 1, { noise: 3 }, 'Sits up for every gate, gecko and pipe. Has scored them all out of ten.'),
  c('amina', 'Amina', 5, 1, 1, 1, { dark: 2, noise: 1 }, 'Says good night to the lamp and leaves it on. The stairs said something back.'),
  c('dimas', 'Dimas', 6, 1, 1, 1, { dark: 1, crawl: 1, huge: 1 }, 'Has asked for a lamp, a broom, and somebody taller.'),
  c('bimo', 'Bimo', 7, 1, 1, 1, { dark: 1, noise: 1, huge: 1 }, 'Something outside is snoring. It must be very wide, he says, and it only starts once the lamps are out.'),

  // ---- night 2: Payung arrives, and so does the size of things
  c('ketut', 'Ketut', 4, 2, 1, 1, { huge: 3 }, 'Walks the long way round the water tank. Has asked when it will stop growing.'),
  c('raka', 'Raka', 8, 2, 2, 1, { huge: 3 }, 'Asked how tall a ferry is standing up. Then asked how wide his door is.'),
  c('linh', 'Linh', 6, 2, 2, 1, { huge: 2, dark: 1 }, 'The mango tree has got taller since the sun went down. She would like it checked, with a lamp.'),
  c('yuda', 'Yuda', 7, 2, 2, 1, { huge: 2, dark: 1 }, 'Thinks the hill steps closer once the street lamps go off. Has marked on the window where it was.'),
  c('wulan', 'Wulan', 5, 2, 1, 1, { huge: 2, noise: 1 }, 'Something as wide as the road went past, humming. Her father says lorry. She has asked for a second opinion.'),
  c('ines', 'Ines', 9, 2, 2, 1, { dark: 2, huge: 1 }, 'Perfectly fine until the lamp goes off. That, she says, is when the wardrobe stands up straight.'),
  c('hoang', 'Hoang', 10, 2, 3, 1, { dark: 2, huge: 1 }, 'Walks to the unlit end of the hall on purpose, to ask whoever fills it to move over.'),
  c('citra', 'Citra', 6, 2, 1, 1, { stare: 2, huge: 1 }, 'Has moved the teddy so it faces the wall. It is a very large teddy.'),
  c('tegar', 'Tegar', 8, 2, 2, 1, { dark: 1, stare: 1, huge: 1 }, 'After lights out the coat stand is taller, and it knows he is awake.'),
  c('yuki', 'Yuki', 5, 2, 1, 1, { dark: 2, stare: 1 }, 'Owns four night lights. The one shaped like an owl has been asked to look the other way.'),
  c('omar', 'Omar', 6, 2, 1, 1, { crawl: 2, huge: 1 }, 'Found one ant. Would now like to know the size of the one in charge.'),
  c('laras', 'Laras', 7, 2, 1, 1, { stare: 2, dark: 1 }, 'Has turned every poster to face the wall. Leaves the lamp on to make sure they stay that way.'),

  // ---- night 3: gaps in the slip, and Potret
  c('arif', 'Arif', 5, 3, 1, 1, { stare: 3 }, 'Has turned round the doll, the clock and the calendar with the goat. Now lies facing them, to be sure.'),
  c('priya', 'Priya', 8, 3, 2, 1, { stare: 2, huge: 1 }, 'The statue at the junction turns its head when she goes by. It is four metres tall and has a good view.'),
  c('bayu', 'Bayu', 9, 3, 2, 1, { stare: 2, noise: 1 }, 'Checked the keyhole for an eye. There was no eye, but he heard it blink.'),
  c('zanele', 'Zanele', 10, 3, 3, 1, { stare: 3 }, 'Has not blinked at the portrait in the hall since seven. Says she is winning.'),
  c('ayu', 'Ayu', 6, 3, 1, 1, { crawl: 1, stare: 1, huge: 1 }, 'It has eight legs and lives over the bed. It has not blinked, and it was smaller yesterday.'),
  c('tomasz', 'Tomasz', 8, 3, 2, 1, { stare: 2, dark: 1 }, 'Has asked his coat to stop it with the buttons. They only do it after lights out.'),
  c('melati', 'Melati', 5, 3, 1, 1, { dark: 1, crawl: 1, stare: 1 }, 'Under the bed there is no light, there are several legs, and they have seen her.'),
  c('tari', 'Tari', 6, 3, 1, 1, { dark: 1, crawl: 1, noise: 1 }, 'Wants the lamp on, the rug checked for legs, and an explanation for that click.'),
  c('mateo', 'Mateo', 8, 3, 2, 1, { dark: 2, stare: 1 }, 'Runs past the unlit bathroom every time. Nods to the mirror on the way, in case it saw.'),
  c('damar', 'Damar', 7, 3, 1, 1, { noise: 1, stare: 1, huge: 1 }, 'A cow breathed out at his window, then looked at him for a while. It took up the whole window.'),
  c('noor', 'Noor', 6, 3, 1, 1, { huge: 2, crawl: 1 }, 'Thinks the banyan tree has only sat down for a moment. Has counted eight knees.'),
  c('hana', 'Hana', 5, 3, 1, 1, { huge: 2, stare: 1 }, 'The moon came up much too wide tonight. She says it looked in at her first.'),

  // ---- night 4: some rooms fit two
  c('freya', 'Freya', 4, 4, 1, 1, { noise: 3 }, 'Has thanked the tap for stopping. It has not stopped.'),
  c('sekar', 'Sekar', 6, 4, 1, 1, { noise: 2, huge: 1 }, 'Says the pipes sound like someone clearing their throat. Someone with a very long throat.'),
  c('rangga', 'Rangga', 9, 4, 2, 2, { dark: 3 }, 'Shuts his eyes before anyone can reach the switch, so that it was his idea.'),
  c('diego', 'Diego', 10, 4, 3, 2, { dark: 2, huge: 1 }, 'Put his own lamp out to see if the mountain would come in. Says it is thinking about it.'),
  c('kadek', 'Kadek', 8, 4, 2, 2, { dark: 1, noise: 1, huge: 1 }, 'When the power goes out, the house breathes. He says you can tell by the breath that it is not a small house.'),
  c('leila', 'Leila', 8, 4, 2, 2, { crawl: 1, noise: 1, stare: 1 }, 'Something with a lot of feet tiptoed over the tin roof. Then it stopped, because it had noticed her.'),
  c('intan', 'Intan', 10, 4, 3, 2, { stare: 2, huge: 1 }, 'Asked the lighthouse to look at somebody else for once. It came round again.'),
  c('thabo', 'Thabo', 9, 4, 3, 2, { crawl: 2, dark: 1 }, 'Feels along the wall for the switch and finds the gecko. They have both stopped apologising.'),
  c('joko', 'Joko', 7, 4, 2, 2, { dark: 1, crawl: 1, huge: 1 }, 'His torch rolled behind the wardrobe and went out. Something very long, with too many elbows, passed it back.'),
  c('kofi', 'Kofi', 10, 4, 3, 2, { huge: 2, stare: 1 }, 'Says the harbour crane bends down to look in. Has told it what time he goes to bed.'),
  c('emeka', 'Emeka', 10, 4, 3, 2, { noise: 2, stare: 1 }, 'Reports a hum from the cupboard. It stops when he moves, so it must have a view.'),
  c('siti', 'Siti', 9, 4, 3, 2, { crawl: 3 }, 'Stands the legs of her bed in four bowls of water, so nothing can climb up. Checks the bowls for swimmers.'),

  // ---- night 5: things come up once you are in the room
  c('lupe', 'Lupe', 8, 5, 2, 1, { crawl: 2, dark: 1 }, 'Will only step on the white tiles, and only with the lamp on, ever since one of the others moved.',
    t('A real gecko is already on the wall, doing your job.', ['Join in on the wall', 'crawl', 3], ['Put the lamp out on it', 'dark', 2])),
  c('jun', 'Jun', 7, 5, 2, 1, { huge: 3 }, 'Built a cushion fort with a very low door, so that it cannot get more than a toe in.',
    t('The fort has a password. Nobody told you.', ['Lean over the top', 'huge', 3], ['Hum until he looks out', 'noise', 2], ['Wait at the door and watch it', 'stare', 2])),
  c('surya', 'Surya', 8, 5, 2, 1, { crawl: 2, huge: 1 }, 'Caught a beetle in a jar. Let it go, thinking of what its mother might look like.',
    t('The jar is back on the sill, and there is a beetle in it.', ['Be the mother', 'huge', 2], ['Rustle, low down', 'crawl', 3])),
  c('aroha', 'Aroha', 5, 5, 1, 1, { dark: 2, crawl: 1 }, 'Sleeps in the lit half of the bed. The other half has legs.',
    t('She offers you the other half.', ['Accept, slowly', 'crawl', 1], ['Dim the lamp a little', 'dark', 2])),
  c('ravi', 'Ravi', 9, 5, 2, 1, { stare: 2, noise: 1 }, 'The doll on the shelf hums. He does not mind the humming. He minds the eyes.',
    t('The doll starts humming before you have done anything.', ['Hum the second part', 'noise', 2], ['Look at him from the shelf', 'stare', 3])),
  c('mei', 'Mei', 6, 5, 1, 1, { dark: 1, noise: 1, stare: 1 }, 'Lights out, then a whisper, then the feeling of a small audience.',
    t('She has set out chairs for the audience.', ['Take a seat and look back', 'stare', 1], ['Whisper from the back row', 'noise', 1])),
  c('zahra', 'Zahra', 6, 5, 1, 1, { crawl: 2, stare: 1 }, 'Somebody small lives in her left shoe. When she looks in, they look out.'),
  c('anouk', 'Anouk', 10, 5, 3, 2, { huge: 2, crawl: 1 }, 'Found footprints on the stairs. Six at a time, each one the size of a plate.',
    t('She is dusting the footprints for clues.', ['Add one more, wider', 'huge', 4], ['Run a few along the banister', 'crawl', 3])),
  c('bram', 'Bram', 9, 5, 3, 2, { dark: 2, noise: 1 }, 'Sits under the table with the lamp off and knocks, to see who knocks back.',
    t('He knocks. It is a rhythm, and he is waiting for the end of it.', ['Finish it', 'noise', 3], ['Say nothing and get darker', 'dark', 4])),
  c('marisol', 'Marisol', 8, 5, 2, 2, { stare: 2, crawl: 1 }, 'Eight eyes, she says, and all of them on her. She has not asked about the legs.',
    t('She asks about the legs.', ['Show her the legs', 'crawl', 2], ['Keep it to the eyes', 'stare', 4])),
  c('pavel', 'Pavel', 10, 5, 3, 2, { dark: 1, stare: 1, huge: 1 }, 'Swears the bronze general climbs down once the lamps are off, and has to bend to see under his door.'),
  c('butet', 'Butet', 10, 5, 3, 2, { noise: 3 }, 'Has replied to the wind in full sentences. Is waiting for it to finish its turn.',
    t('The wind drops at exactly the wrong moment.', ['Fill in for the wind', 'noise', 4], ['Draw the curtain over', 'dark', 3])),

  // ---- night 6
  c('tariq', 'Tariq', 10, 6, 3, 1, { dark: 3 }, 'Took the bulb out himself. Is sitting up to see what happens.',
    t('He has the bulb in his hand and could change his mind.', ['Close the last gap of light', 'dark', 4], ['Breathe out, politely', 'noise', 1])),
  c('nikos', 'Nikos', 8, 6, 2, 1, { noise: 2, crawl: 1 }, 'There is tapping in the wall. He has counted the taps and divided by legs.',
    t('He would like to check his sums with you.', ['Tap out the right answer', 'noise', 3], ['Let him count your feet', 'crawl', 2])),
  c('lestari', 'Lestari', 9, 6, 2, 2, { noise: 1, stare: 1, huge: 1 }, 'The parade puppets are being kept in the hall, heads against the ceiling. One of them creaked, and now it faces her door.',
    t('A puppet falls over and takes the credit.', ['Stand up where it stood', 'huge', 3], ['Creak', 'noise', 3], ['Look out from behind it', 'stare', 3])),
  c('oskar', 'Oskar', 9, 6, 3, 2, { crawl: 2, noise: 1 }, 'Put his ear to the termite mound and asked it a question. Has been thinking about the answer.',
    t('He holds a glass to the wall and listens for you.', ['Scratch the reply', 'noise', 2], ['Come out from under the glass', 'crawl', 4])),
  c('tala', 'Tala', 10, 6, 3, 2, { huge: 3 }, 'Left a note on the roof asking who keeps sitting on it.',
    t('There is a second note. It says please.', ['Sit down again, gently', 'huge', 4], ['Look in through the skylight', 'stare', 3])),
  c('wira', 'Wira', 9, 6, 3, 2, { dark: 2, stare: 1 }, 'Lies awake under three night lights. Has drawn the curtain, in case the street is curious.',
    t('He says, to nobody, that he knows you are there.', ['Let him be right', 'stare', 3], ['Let him wonder, with less light', 'dark', 4])),
  c('eka', 'Eka', 10, 6, 3, 2, { huge: 2, dark: 1 }, 'The sea has no lamps on it and no other side. She has asked it to stay where it is.',
    t('The tide is in, and she is comparing you with it.', ['Rise', 'huge', 4], ['Take the light off the water', 'dark', 3])),
  c('ilham', 'Ilham', 5, 6, 1, 1, { crawl: 2, dark: 1 }, 'Wears socks to bed so nothing can march between his toes. Leaves the torch on, pointing at the socks.',
    t('One sock is off.', ['March past it once', 'crawl', 2], ['Borrow the torch', 'dark', 1])),
  c('elif', 'Elif', 6, 6, 1, 1, { crawl: 2, noise: 1 }, 'Lay awake and heard one centipede put on all of its shoes.'),
  c('murni', 'Murni', 10, 6, 3, 2, { crawl: 2, huge: 1 }, 'Left out sugar for whoever has been chewing the door frame. The chewing starts at head height.',
    t('The sugar is already gone.', ['Come back for more', 'crawl', 4], ['Lean in at head height', 'huge', 3])),
  c('nia', 'Nia', 7, 6, 2, 1, { dark: 1, stare: 1, huge: 1 }, 'The goat next door is no trouble by day. At night it is up on the wall, twice the goat, looking down.'),
  c('galih', 'Galih', 10, 6, 3, 2, { noise: 2, stare: 1 }, 'Knocked back at the wall. It went quiet, and he could tell it was looking.'),

  // ---- night 7: everyone is up
  c('sanne', 'Sanne', 9, 7, 2, 2, { crawl: 1, stare: 1, huge: 1 }, 'The octopus on the bathroom wall takes up all the tiles. It has eight arms going and is still keeping an eye on her.',
    t('She has drawn it a hat. You are standing where the hat goes.', ['Wear the hat, taller', 'huge', 3], ['Wave all the arms', 'crawl', 3])),
  c('kiri', 'Kiri', 10, 7, 3, 2, { noise: 2, dark: 1 }, 'Looks forward to power cuts. That is when the walls get talkative.',
    t('The power comes back on.', ['Take it out again', 'dark', 3], ['Talk over the fridge', 'noise', 4])),
  c('dewi', 'Dewi', 9, 7, 3, 2, { noise: 2, crawl: 1 }, 'Lies on the floor to listen to the woodworm. Reports that they are nearly through.',
    t('She says shh and points at the floor.', ['Chew, quietly', 'noise', 3], ['Come up through the gap', 'crawl', 3])),
  c('ilse', 'Ilse', 10, 7, 3, 2, { stare: 2, dark: 1 }, 'Put out the lamp to see if the painting would lose interest. Is fairly sure it leaned forward.',
    t('She asks for a second sitting.', ['Hold the pose', 'stare', 4], ['Put the lamp out again', 'dark', 3])),
  c('fajar', 'Fajar', 8, 7, 2, 2, { huge: 2, noise: 1 }, 'Heard the ferry horn and worked out the size of the animal.',
    t('The ferry sounds its horn again, closer.', ['Answer it', 'noise', 2], ['Be the animal', 'huge', 3])),
  c('tomoko', 'Tomoko', 8, 7, 2, 2, { dark: 1, crawl: 1, noise: 1 }, 'Says the rustling comes from the one corner the lamp cannot reach. It is folding its legs.',
    t('She slides a biscuit into the corner.', ['Eat it, audibly', 'noise', 2], ['Send the plate back on legs', 'crawl', 3])),
  c('gede', 'Gede', 10, 7, 3, 2, { crawl: 3 }, 'Keeps a snail hotel under the bed. Wakes up at two to count the guests.',
    t('One guest is missing.', ['Check in', 'crawl', 4], ['Knock from an empty room', 'noise', 2])),
  c('uli', 'Uli', 8, 7, 2, 2, { crawl: 2, stare: 1 }, 'Says the vines on the wallpaper have grown feet, and that two of the leaves blink.'),
  c('wahyu', 'Wahyu', 10, 7, 3, 2, { stare: 2, huge: 1 }, 'Waved at the mountain. It has been looking at him differently since.',
    t('He waves at you.', ['Do not wave back', 'stare', 4], ['Wave with everything you have', 'huge', 3])),
  c('agus', 'Agus', 9, 7, 2, 2, { stare: 3 }, 'Has sewn an eyepatch for every toy he owns. Now suspects the shirt buttons.',
    t('There is one eyepatch left, and he is holding it out.', ['Look at him over it', 'stare', 3], ['Take it, and the lamp', 'dark', 3])),
  c('solveig', 'Solveig', 7, 7, 1, 1, { huge: 1, noise: 1, stare: 1 }, 'Thump, thump, from upstairs, in enormous shoes. When she looked up, it stopped, and looked down.',
    t('Her own shoes are lined up by the door. They are quite small.', ['Step beside them', 'huge', 1], ['Creak one board', 'noise', 1])),
];

// {kid} is replaced with the kid's name. `by` holds lines for one monster, used about half the time.
export const RESULT = {
  sleep: [
    'Under the blanket in one go. Out before the feather lands.',
    '{kid} said oh, very quietly, and dived. Asleep.',
    'One gasp, one blanket, one snore.',
    'Just enough. {kid} is a lump under the covers, breathing slowly.',
    'Blanket up, eyes shut, and that was that.',
    '{kid} hid so well that sleep found {kid} first.',
    'A small squeak, then nothing until morning.',
    'Gone under. One foot is still out, but asleep.',
  ],
  giggle: [
    '{kid} laughed and asked for it again.',
    'Not enough. {kid} offered some notes.',
    '{kid} clapped. This is not the effect you wanted.',
    'A giggle, then a question about how it was done.',
    '{kid} says hello. Politely, and wide awake.',
    'That got a six out of ten.',
  ],
  wail: [
    'Too much. {kid} can be heard at the pier.',
    'A very long, very round wail. The dogs have joined in.',
    '{kid} went off like a kettle.',
    'Far too much. The whole house has its lights on.',
    '{kid} held the note for nine seconds. It was quite a good note.',
    'A wail with a second wail inside it.',
  ],
  // Gorden was there, so the wail stayed indoors
  muffled: [
    'Too much, but Gorden folded the wail up and kept it indoors.',
    'A big wail, in a lot of curtain. The street heard nothing.',
  ],
  // Bantal was there, so a little too much still counts
  soft: [
    'A little too much. Bantal got underneath it in time.',
    'It nearly was a wail. It landed on Bantal and turned into a yawn.',
  ],
  giveup: [
    'Nobody came. {kid} has started a puzzle.',
    '{kid} got tired of waiting and is not tired at all now.',
    'Too late. {kid} is up and teaching the bear to count.',
    '{kid} has found the biscuits. That is that.',
  ],
  woken: [
    'That woke {kid} next door.',
    '{kid}, next door, would like to know what that was.',
    'And now {kid} is up as well.',
  ],
  by: {
    gorden: {
      sleep: ['The curtain moved. There was no wind. {kid} did not wait to find out.', 'Eleven small bare feet under the hem. {kid} counted to four and went under.'],
      giggle: ['{kid} looked behind the curtain, and then thanked it.'],
      wail: ['Gorden fell off the rail. It was a lot of curtain at once.'],
    },
    remah: {
      sleep: ['The biscuit left on its own. {kid} let it.', 'Something small went by, for about a minute. {kid} pulled up the blanket.'],
      giggle: ['{kid} followed the crumbs to see where they lived.'],
      wail: ['They came out of the sock. All of them.'],
    },
    kipas: {
      sleep: ['Whirr, tick, whirr. {kid} was gone by the second tick.', 'Kipas turned its head, stopped, and turned it back. That did it.'],
      giggle: ['{kid} sang into the fan to hear the wobble.'],
      wail: ['Kipas went to speed three. Speed three was not needed.'],
    },
    potret: {
      sleep: ['It looked at {kid}. {kid} looked at the blanket, from the inside.', 'The eyes moved. {kid} moved faster.'],
      giggle: ['{kid} drew it a moustache. It already had one.'],
      wail: ['Potret raised one eyebrow too many.'],
    },
    payung: {
      sleep: ['It opened. {kid} closed.', 'A click, a shadow, a blanket. Good night.'],
      giggle: ['{kid} asked if it was going to rain.'],
      wail: ['FWUMP. That was the whole ceiling.'],
    },
    bantal: {
      sleep: ['{kid} leaned back, and the pillow leaned back too. Asleep on the spot.', 'The pillow said boo. {kid} fell asleep on it out of manners.'],
      giggle: ['{kid} fluffed it.'],
      wail: ['The pillow sneezed. Feathers everywhere.'],
    },
    laci: {
      sleep: ['The third drawer opened by itself. {kid} decided to be asleep.', 'It put its tongue out. It was a sock. {kid} had seen enough.'],
      giggle: ['{kid} put away some socks.'],
      wail: ['All the drawers at once, in order of size.'],
    },
    akar: {
      sleep: ['The plant was by the window. Then it was by the bed. {kid} was under it all.', 'One leaf, over the edge of the bed. {kid} went under like a stone.'],
      giggle: ['{kid} watered it.'],
      wail: ['It unfolded, and there was more of it than pot.'],
    },
  },
};
