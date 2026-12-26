// The reasons, in plain words. Every claim links to its source. Do not add one without a link.
import { h } from './dom.js';
const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
export const WHY = () => [
  h('p', null, h('b', null, 'Tied to your routine. '), 'In a trial with 192 people, a cue from daily life worked as well as a set time. Repeating it mattered most. ', out('https://pubmed.ncbi.nlm.nih.gov/33405284/', 'Keller, 2021')),
  h('p', null, h('b', null, 'No streaks. '), 'Seeing a broken streak makes people less likely to carry on. ', out('https://www.insead.edu/faculty-research/publications/journal-articles/or-track-how-broken-streaks-affect-consumer', 'Silverman, 2023')),
  h('p', null, h('b', null, 'One miss is fine. '), 'In a study of 96 people, missing one day made little difference. Missing many did. ', out('https://www.bps.org.uk/research-digest/how-form-habit', 'BPS Research Digest')),
  h('p', null, h('b', null, 'A little extra for coming back. '), 'Of 54 ideas tried with about 61,000 gym members, a small bonus for returning after a miss did best. ', out('https://www.hks.harvard.edu/publications/megastudies-improve-impact-applied-behavioural-science', 'Milkman, 2021')),
  h('p', null, h('b', null, 'No points or shop. '), 'Rewards people expect for each task can weaken their own reasons for doing it. ', out('https://pubmed.ncbi.nlm.nih.gov/10589297/', 'Deci, 1999')),
  h('p', null, h('b', null, 'It takes a while. '), 'Often two months or more, and it differs a lot between people. ', out('https://pubmed.ncbi.nlm.nih.gov/39685110/', 'Singh, 2024')),
  h('p', { class: 'fine' }, 'Pelan itself has not been tested in a study. It is a small game, not treatment.'),
];
