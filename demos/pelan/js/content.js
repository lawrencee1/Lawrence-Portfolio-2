// The words people choose from. Everything can be replaced with their own.
export const HABITS = [
  { title: 'Walk outside', tiny: 'Step out of the door', after: 'I finish lunch' },
  { title: 'Read 10 pages', tiny: 'Read one page', after: 'I get into bed' },
  { title: 'Stretch', tiny: 'Reach up once', after: 'I get out of bed' },
  { title: 'Drink water', tiny: 'Take one sip', after: 'I brush my teeth' },
];
export const CUES = ['I get out of bed', 'I pour my coffee', 'I finish lunch', 'I get home', 'I get into bed'];
// Roughly when a cue comes: [words in it, the hour it starts to make sense, the time for a calendar nudge].
export const WHEN = [
  [/out of bed|wake|brush|teeth|coffee|\btea\b|breakfast|morning|shower/i, 4, '08:00'], [/lunch|noon|midday/i, 11, '12:30'], [/work|home|school|office/i, 15, '18:00'],
  [/dinner|supper/i, 17, '19:30'], [/\bbed\b|sleep|night|evening/i, 19, '22:00'],
];
export const MOST = 3; // habits at once

// Now and then somebody moves into the garden. Not announced before, nothing to collect.
export const VISITORS = [
  { at: 7, id: 'gembol', text: 'A beetle moved in.' },
  { at: 18, id: 'lampu', text: 'A moth likes it here.' },
  { at: 32, id: 'kodok', text: 'There is a frog in the ferns.' },
  { at: 48, id: 'jangkrik', text: 'A cricket has started to practise.' },
  { at: 66, id: 'tua', text: 'A tortoise came to stay.' },
  { at: 90, id: 'awan', text: 'A small cloud stops by now.' },
];
