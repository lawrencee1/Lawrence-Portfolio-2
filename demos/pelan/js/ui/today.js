import { h, icon, btn, plural } from './dom.js';
import { questsOn, planned, addDays, napDays, openGate, reviewDue, regionAt, nextStop, reward } from '../state.js';
import { DAY_NAMES, MOUNTAIN } from '../content.js';
import { weekday } from '../state.js';

const TRAIL = 'M-10 30 C 40 14, 80 44, 130 28 S 220 12, 270 30 S 360 44, 420 26 S 500 16, 560 30';

export function questCard(app, q, day) {
  const s = app.save, got = s.log[day]?.q[q.id], pay = got || reward(s, q, 'full', day);
  const card = h('li', { class: `quest a-${q.area}${got ? ' done' : ''}`, 'data-id': q.id });
  const tick = btn(icon('tick'), () => (got ? app.undo(q.id) : app.complete(q.id, 'full', card)), 'ticker', { 'aria-pressed': String(!!got), 'aria-label': `${q.title}, done`, 'data-key': 'tick-' + q.id });
  const slime = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  slime.setAttribute('viewBox', '0 0 550 60'); slime.setAttribute('preserveAspectRatio', 'none'); slime.setAttribute('class', 'slime'); slime.setAttribute('aria-hidden', 'true'); slime.innerHTML = `<path pathLength="1" d="${TRAIL}"/>`;
  card.append(slime, tick, h('div', { class: 'what' }, h('h2', { class: 'qname' }, q.title), h('p', null, got ? (got.how === 'tiny' ? 'Tiny version done. That counts.' : 'Done.') : q.after ? `After ${q.after}` : 'Any time today'),
    !got && q.tiny && btn([h('span', null, 'Tiny: '), q.tiny], () => app.complete(q.id, 'tiny', card), 'tiny', { 'aria-label': `Tiny: ${q.tiny}. Mark as done`, 'data-key': 'tiny-' + q.id })),
    h('div', { class: 'side' }, h('span', { class: 'pay' }, `+${pay.steps}`, h('small', null, 'steps')), btn(icon('dots'), () => app.edit(q), 'round small', { 'aria-label': `Change ${q.title}`, 'data-key': 'edit-' + q.id })));
  return card;
}

// The next day a quest is planned, in words.
export function nextDay(q, day) { for (let i = 1; i <= 7; i++) { const d = addDays(day, i); if (planned(q, d)) return i === 1 ? 'Tomorrow' : DAY_NAMES[weekday(d)]; } return ''; }

export function today(app) {
  const s = app.save, day = app.day, list = questsOn(s, day), left = list.filter(q => !s.log[day]?.q[q.id]), nap = napDays(s, day), gate = openGate(s);
  const done = list.length - left.length, other = s.quests.filter(q => !q.gone && !list.includes(q));
  // Cards keep their places after a tick, so the next tap lands where it was aimed. They sort again when the screen opens.
  if (!app.placed) app.placed = [...left, ...list.filter(q => !left.includes(q))].map(q => q.id);
  const at = q => { const i = app.placed.indexOf(q.id); return i < 0 ? 999 : i; }, order = [...list].sort((a, b) => at(a) - at(b));
  return [
    h('header', { class: 'phead' }, h('div', null, h('h1', null, DAY_NAMES[weekday(day)]), h('p', null, !list.length ? 'Nothing planned. Rest counts too.' : left.length ? `${done} of ${list.length} done` : 'All done. The rest of the day is yours.')),
      btn([icon('plus'), 'Quest'], () => app.edit(null), 'btn soft', { 'data-key': 'add' })),
    nap > 0 && list.length > 0 && h('div', { class: 'note nap' }, h('b', null, `${s.name} had a nap.`), h('span', null, ' Your steps and dew are safe. The first quest today gives double steps.')),
    s.focus && btn([h('b', null, 'Focus is running.'), h('span', null, 'Go back to the timer')], () => app.go('focus'), 'note go', { 'data-key': 'torun' }),
    s.steps >= MOUNTAIN && btn([h('b', null, 'You are at the top.'), h('span', null, 'Start the next mountain when you like')], () => app.nextMountain(), 'note go', { 'data-key': 'next' }),
    gate && btn([h('b', null, 'The path splits here.'), h('span', null, 'Choose a path for ' + gate.name)], () => app.gate(gate), 'note go', { 'data-key': 'gate' }),
    reviewDue(s, day) && btn([h('b', null, 'Time to look back.'), h('span', null, 'Your week in two minutes. You get 25 dew.')], () => app.review(), 'note go look', { 'data-key': 'review' }),
    h('ul', { class: 'quests' }, order.map(q => questCard(app, q, day))),
    left.length > 0 && btn('Stuck? Give me one tiny thing', () => app.stuck(), 'link', { 'data-key': 'stuck' }),
    other.length > 0 && h('details', { class: 'other' }, h('summary', { 'data-key': 'other' }, `Not today (${other.length})`), h('ul', null, other.map(q => h('li', null, h('span', null, h('b', null, q.title), h('small', null, nextDay(q, day))), btn(icon('dots'), () => app.edit(q), 'round', { 'aria-label': `Change ${q.title}`, 'data-key': 'edit-' + q.id }))))),
    !list.length && !s.quests.some(q => !q.gone) && btn('Add a quest', () => app.edit(null), 'btn main wide'),
  ];
}

export function hud(app) {
  const s = app.save, r = regionAt(s.steps), n = nextStop(s), prev = r.at, pct = Math.round((s.steps - prev) / (r.end - prev) * 100);
  return [
    h('div', { class: 'place' }, h('b', null, n ? r.name : 'The Top'), h('div', { class: 'bar', role: 'progressbar', 'aria-label': `Way through ${r.name}`, 'aria-valuenow': String(pct), 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i', { style: { width: pct + '%' } })),
      h('span', null, n ? `${plural(n.at - s.steps, 'step')} to the next stop` : 'You are at the top')),
    h('div', { class: 'dew', title: 'Dew' }, icon('drop'), h('b', null, s.dew.toLocaleString('en')), h('span', { class: 'sr' }, ' dew')),
  ];
}
