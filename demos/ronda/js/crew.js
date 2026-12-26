// The watch, the hill and the nights. Shared by the rules, the calls and the page. No logic here.
export const ABILITIES = [
  { id: 'might', name: 'Might', hint: 'hold, shove, carry, block' },
  { id: 'nerve', name: 'Nerve', hint: 'face it, stand still, go in first' },
  { id: 'speed', name: 'Speed', hint: 'get there, catch, slip past' },
  { id: 'wits', name: 'Wits', hint: 'find, work out, trick' },
  { id: 'comfort', name: 'Comfort', hint: 'calm, coax, keep company' },
];
const m = (id, name, gloss, start, one, two, more = {}) => ({ id, name, gloss, start, powers: [{ name: one[0], text: one[1] }, { name: two[0], text: two[1] }], ...more });
export const WATCH = [
  m('gorden', 'Gorden', 'curtain', [2, 4, 1, 2, 2], ['Takes the fall', 'If the job goes wrong, only Gorden is hurt.'], ['Heavy cloth', '+2 might beside somebody who is hurt.'], { still: 'a curtain' }),
  m('remah', 'Remah', 'crumbs', [1, 2, 4, 3, 1], ['Many', '+1 in everything if a place is left empty.'], ['Quick home', 'Walks back in half the time.'], { still: 'a tea cosy and three crumbs' }),
  m('kipas', 'Kipas', 'fan', [3, 1, 4, 1, 2], ['Cannot stop', 'You may send it out again without its rest. If that job goes wrong, it goes down at once.'], ['Finds a lower setting', 'Rested in half the time.'], { still: 'a fan' }),
  m('potret', 'Potret', 'portrait', [1, 3, 1, 5, 1], ['Seen it before', 'While on the bench, one exact need shows on every slip.'], ['Stares it down', '+2 for the team when something comes up.'], { still: 'a picture of nobody' }),
  m('payung', 'Payung', 'umbrella', [1, 1, 4, 4, 1], ['Only in company', 'Shut when it goes alone: quick and clever. Open when somebody goes with it: big and brave.'], ['Its own idea', 'You pick the shape.'], { open: [4, 4, 1, 1, 1] , still: 'an umbrella' }),
  m('bantal', 'Bantal', 'pillow', [1, 2, 1, 2, 5], ['Somewhere to lie down', 'Somebody hurt who goes with Bantal is mended if the job works.'], ['Stuffing', 'The first hurt of a night does not count.'], { still: 'a pillow' }),
  m('laci', 'Laci', 'drawers', [4, 2, 1, 2, 2], ['Holds it shut', 'If a job with Laci goes wrong, the call stays open once more, for 25 seconds. Once a night.'], ['Bottom drawer', 'Brings a second bandage.'], { still: 'a chest of drawers' }),
  m('akar', 'Akar', 'pot plant', [4, 3, 1, 1, 2], ['Takes root', 'Every 40 seconds on the bench add 1 to might and nerve for its next job, up to 3.'], ['Grows back', 'A hurt mends after 90 seconds on the bench.'], { still: 'a pot plant' }),
];
export const FRIENDS = [['gorden', 'kipas'], ['potret', 'laci'], ['payung', 'remah'], ['bantal', 'akar']];
export const RIVALS = [['gorden', 'payung'], ['remah', 'bantal'], ['kipas', 'akar'], ['potret', 'kipas']];
// travel: seconds one way for a team of speed 4
export const HOUSES = [
  ['h1', '2 Pier Lane', 5], ['h2', '5 Pier Lane', 6], ['h3', '9 Ferry Bend', 8], ['h4', '1 Net Shed Row', 9.5],
  ['h5', '14 Mango Steps', 7], ['h6', '17 Mango Steps', 8], ['h7', '3 Clove Corner', 10], ['h8', '8 Clove Corner', 12],
  ['h9', '6 Water Tank Lane', 10.5], ['h10', '11 Water Tank Lane', 12], ['h11', '4 Frangipani Turn', 13.5],
  ['h12', '21 Kite Stairs', 13], ['h13', '22 Kite Stairs', 14.5], ['h14', '1 Top of the Hill', 15.5],
].map(([id, name, travel]) => ({ id, name, travel }));
const five = ['gorden', 'remah', 'kipas', 'bantal', 'payung'], six = [...five, 'potret'], all = [...six, 'laci', 'akar'];
export const NIGHTS = [
  { n: 1, title: 'First watch', crew: five, calls: 8, length: 200 },
  { n: 2, title: 'The one in the frame', crew: six, calls: 10, length: 220, teach: true },
  { n: 3, title: 'Oil for seven', crew: all, calls: 12, length: 240, cut: true },
  { n: 4, title: 'An empty hook', crew: all, calls: 13, length: 250, teach: true },
  { n: 5, title: 'Everybody at once', crew: all, calls: 14, length: 260 },
  { n: 6, title: 'The hill goes quiet', crew: all, calls: 15, length: 270, teach: true },
  { n: 7, title: 'Until the light comes', crew: all, calls: 16, length: 290 },
];
export const LONG_NIGHT = { n: 8, title: 'The Long Night', crew: all, lives: 5 };
