import { h, icon, btn, plural } from './dom.js';
import { choices } from './quest.js';
import { strength, totals, areaSteps, addDays, weekday, planned, didSomething, questsOn } from '../state.js';
import { AREAS, FINDS, DAY_LETTERS } from '../content.js';

const nice = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
export function log(app) {
  const s = app.save, t = totals(s), sum = areaSteps(s), most = Math.max(1, ...Object.values(sum)), live = s.quests.filter(q => !q.gone);
  const back = (weekday(app.day) + 6) % 7, start = addDays(app.day, -back - 28), days = Array.from({ length: 35 }, (_, i) => addDays(start, i));
  return [
    h('header', { class: 'phead' }, h('div', null, h('h1', null, 'Your trail'), h('p', null, 'No streaks here. Only what you did.')), app.world && btn('Postcard', () => app.postcard(), 'btn soft', { 'data-key': 'postcard' })),
    h('dl', { class: 'sums' }, [[t.days, 'day with something done', 'days with something done'], [t.quests, 'quest done', 'quests done'], [t.focus, 'focus minute', 'focus minutes']].map(([n, a, b]) => h('div', null, h('dt', null, n === 1 ? a : b), h('dd', null, n.toLocaleString('en'))))),
    h('section', null, h('h2', null, 'Last five weeks'), h('div', { class: 'cal' }, [1, 2, 3, 4, 5, 6, 0].map(d => h('span', { class: 'dow', 'aria-hidden': 'true' }, DAY_LETTERS[d])), days.map(d => {
      const l = s.log[d], plan = questsOn(s, d).length, n = l ? Object.keys(l.q).length : 0, f = plan ? n / plan : 0, late = d > app.day;
      return h('span', { class: `day${late ? ' late' : ''}${d === app.day ? ' now' : ''}${didSomething(l) ? ' did' : ''}`, style: { '--f': n ? 0.62 + 0.38 * f : didSomething(l) ? 0.62 : 0 }, title: late || !n ? nice(d) : `${nice(d)}: ${n} done`, role: 'img', 'aria-label': late ? nice(d) : n ? `${nice(d)}, ${n} of ${plan} done` : `${nice(d)}, nothing noted` });
    }))),
    live.length > 0 && h('section', null, h('h2', null, 'Habit strength'), h('p', { class: 'fine' }, 'A rough guess at how automatic each quest feels, not a measurement. It grows each time you do it, tiny versions too. A missed day lowers it a little, a long break lowers it more, and it grows back.'),
      h('ul', { class: 'bars' }, live.map(q => { const x = Math.round(strength(s, q, app.day) * 100); return h('li', { class: 'a-' + q.area }, h('span', null, q.title), h('b', null, x + '%'), h('i', { style: { '--f': x / 100 } })); }))),
    h('section', null, h('h2', null, 'Where your steps went'), h('p', { class: 'fine' }, 'Steps from quests. Focus and bonus steps come on top.'), h('ul', { class: 'bars' }, Object.entries(AREAS).map(([k, a]) => h('li', { class: 'a-' + k }, h('span', null, icon(k), a.name), h('b', null, sum[k].toLocaleString('en')), h('i', { style: { '--f': sum[k] / most } }))))),
    h('section', null, h('h2', null, 'Pockets'), h('ul', { class: 'finds' }, Object.entries(FINDS).map(([k, name]) => { const n = s.finds[k] || 0; return h('li', { class: n ? '' : 'none' }, h('span', { class: 'pic' }, n ? app.picture('find:' + k) : '?'), h('small', null, n ? name + (n > 1 ? ` x${n}` : '') : 'Not yet')); }))),
    s.reviews.length > 0 && h('section', null, h('h2', null, 'Your notes'), h('ul', { class: 'said' }, s.reviews.slice().reverse().map(c => h('li', null, h('b', null, nice(c.day)), h('p', null, c.note || 'No note that week.'))))),
    h('section', { class: 'settings' }, h('h2', null, 'Settings'),
      h('label', { class: 'line' }, h('span', null, 'Snail name'), h('input', { type: 'text', maxlength: '14', value: s.name, onchange: e => { app.set('name', e.target.value); e.target.value = app.save.name; } })),
      h('label', { class: 'line' }, h('span', null, 'Sound'), h('input', { type: 'checkbox', class: 'switch', checked: s.sound, onchange: e => app.set('sound', e.target.checked) })),
      h('label', { class: 'line' }, h('span', null, 'Less motion'), h('input', { type: 'checkbox', class: 'switch', checked: s.calm, onchange: e => app.set('calm', e.target.checked) })),
      h('label', { class: 'line' }, h('span', null, 'A new day starts at'), h('select', { onchange: e => app.set('startHour', Number(e.target.value)) }, [0, 1, 2, 3, 4, 5, 6].map(n => h('option', { value: String(n), selected: n === s.startHour }, n ? `${n} am` : 'Midnight')))),
      h('p', { class: 'fine' }, 'Everything is saved in this browser only. Nothing is sent anywhere. Clearing your browser data clears the climb, so keep a copy if it matters.'),
      h('div', { class: 'row wrap' }, btn('Save a copy', () => app.exportSave(), 'btn soft'), btn('Load a copy', () => app.importSave(), 'btn soft'), btn('How it works', () => app.showIntro(), 'btn soft'), btn('Start over', () => app.reset(), 'btn quiet'))),
  ];
}
