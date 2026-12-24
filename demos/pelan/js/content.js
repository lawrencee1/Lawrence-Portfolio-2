// The numbers of the game and the words of its world. No logic in here.

export const MOUNTAIN = 6600; // steps from the gate to the top

// `at` is the step where a region starts. Early regions are shorter, so the first weeks move fast.
export const REGIONS = [
  { id: 'moss', name: 'Moss Garden', at: 0, line: 'Soft ground. A good place to start.' },
  { id: 'caps', name: 'Mushroom Steps', at: 500, line: 'Big caps, small stairs.' },
  { id: 'terrace', name: 'The Terraces', at: 1300, line: 'Water on every level.' },
  { id: 'bamboo', name: 'Whistling Bamboo', at: 2400, line: 'It hums when the wind comes.' },
  { id: 'cloud', name: 'Cloud Ridge', at: 3700, line: 'You can hear the valley from here.' },
  { id: 'crater', name: 'Old Crater', at: 5200, line: 'Warm stones, big sky.' },
];

// A path is a small rule for one region. The player picks one of two at each gate.
export const PATHS = {
  sun: { name: 'Sunny side', rule: 'Every quest gives 3 extra dew.' },
  shade: { name: 'Shady side', rule: 'Finds turn up twice as often.' },
  stream: { name: 'Along the stream', rule: 'Tiny versions give full steps.' },
  ridge: { name: 'Over the rocks', rule: 'Focus time gives 1.5 times the steps.' },
  meadow: { name: 'Through the meadow', rule: 'Finish every quest today for 30 extra steps, not 15.' },
};

export const STOPS = [
  { at: 40, id: 'wetstone', kind: 'dew', name: 'Wet Stone', dew: 20, text: 'A flat stone, still wet from the night. You lick up some dew.' },
  { at: 120, id: 'gembol', kind: 'friend', name: 'Gembol, a beetle', text: 'I roll one ball at a time. People ask what the secret is. That is the secret.' },
  { at: 250, id: 'fern', kind: 'item', name: 'Fern Arch', item: 'hat:leaf', text: 'A seed lands on your shell and sprouts. It looks good, actually.' },
  { at: 380, id: 'button', kind: 'find', name: 'Under the root', find: 'button', text: 'Something round and shiny, half in the mud.' },
  { at: 500, id: 'gate-caps', kind: 'gate', name: 'Mushroom Steps', paths: ['sun', 'stream'] },
  { at: 700, id: 'lampu', kind: 'friend', name: 'Lampu, a moth', text: 'I used to fly at every light I saw. Now I pick one in the morning. I bump into far fewer things.' },
  { at: 900, id: 'spots', kind: 'item', name: 'The Painted Cap', item: 'shell:spots', text: 'Spores land on your shell and leave neat round dots.' },
  { at: 1100, id: 'thimble', kind: 'find', name: 'Between two caps', find: 'thimble', text: 'A tiny metal bucket. Who loses a bucket up here?' },
  { at: 1300, id: 'gate-terrace', kind: 'gate', name: 'The Terraces', paths: ['ridge', 'shade'] },
  { at: 1600, id: 'kodok', kind: 'friend', name: 'Kodok, a frog', text: 'I missed yesterday. Slept right through it. The pond was still here this morning, so I got in.' },
  { at: 1900, id: 'caping', kind: 'item', name: 'The Field Hut', item: 'hat:caping', text: 'A woven sun hat hangs by the door, snail-sized. The note says "take it".' },
  { at: 2200, id: 'feather', kind: 'find', name: 'By the water gate', find: 'feather', text: 'Blue on one side, white on the other.' },
  { at: 2400, id: 'gate-bamboo', kind: 'gate', name: 'Whistling Bamboo', paths: ['stream', 'meadow'] },
  { at: 2700, id: 'jangkrik', kind: 'friend', name: 'Krik, a cricket', text: 'I practise after the sun goes down. Not at eight. Not when I feel ready. After the sun goes down.' },
  { at: 3050, id: 'gold', kind: 'item', name: 'Hollow Stem', item: 'trail:gold', text: 'You crawl through golden pollen. Your trail will never be the same.' },
  { at: 3400, id: 'whistle', kind: 'find', name: 'In a broken stem', find: 'whistle', text: 'The wind made it. It plays one note.' },
  { at: 3700, id: 'gate-cloud', kind: 'gate', name: 'Cloud Ridge', paths: ['shade', 'sun'] },
  { at: 4100, id: 'awan', kind: 'friend', name: 'Awan, a small cloud', text: 'I am not in the way. I am passing. Some of the things in your way are like me.' },
  { at: 4500, id: 'lantern', kind: 'item', name: 'The Night Post', item: 'hat:lantern', text: 'Someone left a paper lantern for whoever came next. That is you.' },
  { at: 4900, id: 'star', kind: 'find', name: 'On the bare rock', find: 'star', text: 'Still a little warm.' },
  { at: 5200, id: 'gate-crater', kind: 'gate', name: 'Old Crater', paths: ['ridge', 'meadow'] },
  { at: 5600, id: 'tua', kind: 'friend', name: 'Tua, a tortoise', text: 'You are the first one all year who did not try to overtake me. Walk with me a bit.' },
  { at: 6000, id: 'night', kind: 'item', name: 'The Mirror Pool', item: 'shell:night', text: 'You look in and see the sky on your back. When you move, it moves with you.' },
  { at: 6300, id: 'shellbit', kind: 'find', name: 'Near the edge', find: 'fossil', text: 'A snail made of stone. Somebody else got this far.' },
  { at: 6600, id: 'summit', kind: 'summit', name: 'The Top', item: 'shell:sunrise', dew: 200, text: 'There is nothing up here but wind and a very good view. You carried a house up a mountain.' },
];

export const FINDS = {
  button: 'Brass button', thimble: 'Tin thimble', feather: 'Two-colour feather', whistle: 'Wind whistle',
  star: 'Warm star', fossil: 'Stone snail', acorn: 'Acorn cup', marble: 'Glass marble', key: 'Small key',
  ticket: 'Old bus ticket', seed: 'Winged seed', bead: 'Blue bead',
};
// Finds that can turn up on any quest (the rest wait at a stop).
export const LOOSE_FINDS = ['acorn', 'marble', 'key', 'ticket', 'seed', 'bead'];

export const ITEMS = {
  'shell:cobalt': { name: 'Cobalt', price: 0 },
  'shell:ember': { name: 'Ember', price: 0 },
  'shell:plum': { name: 'Plum', price: 0 },
  'shell:spots': { name: 'Spots', gift: 'The Painted Cap' },
  'shell:stripe': { name: 'Candy stripe', price: 120 },
  'shell:melon': { name: 'Watermelon', price: 180 },
  'shell:petal': { name: 'Four petals', price: 260 },
  'shell:terrazzo': { name: 'Terrazzo', price: 340 },
  'shell:night': { name: 'Night sky', gift: 'The Mirror Pool' },
  'shell:sunrise': { name: 'Sunrise', gift: 'The Top' },
  'hat:none': { name: 'No hat', price: 0 },
  'hat:leaf': { name: 'Sprout', gift: 'Fern Arch' },
  'hat:flower': { name: 'Flower', price: 80 },
  'hat:cap': { name: 'Mushroom cap', price: 150 },
  'hat:caping': { name: 'Sun hat', gift: 'The Field Hut' },
  'hat:party': { name: 'Party hat', price: 200 },
  'hat:lantern': { name: 'Lantern', gift: 'The Night Post' },
  'trail:silver': { name: 'Silver', price: 0 },
  'trail:mint': { name: 'Mint', price: 90 },
  'trail:rose': { name: 'Rose', price: 140 },
  'trail:gold': { name: 'Gold', gift: 'Hollow Stem' },
  'trail:rainbow': { name: 'Rainbow', price: 420 },
};

export const AREAS = {
  body: { name: 'Body' }, mind: { name: 'Mind' }, craft: { name: 'Craft' }, people: { name: 'People' },
};

export const SIZES = {
  s: { name: 'Small', hint: 'Under 10 minutes', steps: 15, dew: 4 },
  m: { name: 'Medium', hint: '10 to 30 minutes', steps: 22, dew: 7 },
  l: { name: 'Big', hint: 'Over 30 minutes', steps: 30, dew: 11 },
};

// Showing up matters more than size: the first quest of a day and a finished day both pay extra.
export const FIRST = 15, WHOLE = 15;

export const IDEAS = [
  { title: 'Walk outside', tiny: 'Step out of the door', area: 'body', size: 'm', after: 'I finish lunch' },
  { title: 'Stretch', tiny: 'Reach up once', area: 'body', size: 's', after: 'I get out of bed' },
  { title: 'Work out', tiny: 'Do 5 squats', area: 'body', size: 'l', after: 'I get home' },
  { title: 'Drink a glass of water', tiny: 'Take one sip', area: 'body', size: 's', after: 'I brush my teeth' },
  { title: 'Read 10 pages', tiny: 'Read one page', area: 'mind', size: 'm', after: 'I get into bed' },
  { title: 'Sit quietly for 5 minutes', tiny: 'Take 3 slow breaths', area: 'mind', size: 's', after: 'I pour my coffee' },
  { title: 'Write three lines', tiny: 'Write one word', area: 'mind', size: 's', after: 'I finish dinner' },
  { title: 'Keep my phone out of bed', tiny: 'Put it across the room', area: 'mind', size: 's', after: 'I brush my teeth' },
  { title: 'Practise a skill', tiny: 'Open it for 2 minutes', area: 'craft', size: 'm', after: 'I finish dinner' },
  { title: 'Work on my project', tiny: 'Write the next step down', area: 'craft', size: 'l', after: 'I pour my coffee' },
  { title: 'Tidy one spot', tiny: 'Put away one thing', area: 'craft', size: 's', after: 'I get home' },
  { title: 'Message a friend', tiny: 'Send one emoji', area: 'people', size: 's', after: 'I finish lunch' },
  { title: 'Eat with someone', tiny: 'Ask someone to join', area: 'people', size: 'm', after: 'I finish work' },
];

export const CUES = ['I get out of bed', 'I brush my teeth', 'I pour my coffee', 'I finish lunch', 'I finish work', 'I get home', 'I finish dinner', 'I get into bed'];

export const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const FOCUS_LENGTHS = [5, 10, 15, 25, 45];
