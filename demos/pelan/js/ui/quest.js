// Making and changing a quest.
import { h, btn, ask, icon } from './dom.js';
import { AREAS, SIZES, CUES, IDEAS, DAY_LETTERS, DAY_NAMES } from '../content.js';

export const field = (label, input, hint) => h('label', { class: 'field' }, h('span', { class: 'lab' }, label), input, hint && h('small', null, hint));
export function choices(name, options, value, onpick, cls = '') { // radio buttons that look like pebbles
  return h('div', { class: 'choices ' + cls, role: 'radiogroup', 'aria-label': name }, options.map(([v, label, sub, ic]) => h('label', { class: 'choice' },
    h('input', { type: 'radio', name: name.replace(/\W/g, ''), value: String(v), checked: v === value, onchange: () => onpick(v) }), h('span', null, ic && icon(ic), h('b', null, label), sub && h('small', null, sub)))));
}

export function questForm(q, { cues = true } = {}) {
  const v = { title: '', after: '', tiny: '', area: 'mind', size: 's', days: [0, 1, 2, 3, 4, 5, 6], ...q };
  const title = h('input', { type: 'text', maxlength: '48', value: v.title, placeholder: 'Read 10 pages', autocomplete: 'off', required: true, oninput: e => { v.title = e.target.value; e.target.removeAttribute('aria-invalid'); wrong.textContent = ''; } });
  const errId = 'err' + Math.random().toString(36).slice(2, 7), wrong = h('small', { class: 'wrong', id: errId, role: 'alert' }); title.setAttribute('aria-describedby', errId);
  const after = h('input', { type: 'text', maxlength: '40', value: v.after, placeholder: 'I get into bed', autocomplete: 'off', oninput: e => { v.after = e.target.value; } });
  const tiny = h('input', { type: 'text', maxlength: '48', value: v.tiny, placeholder: 'Read one page', autocomplete: 'off', oninput: e => { v.tiny = e.target.value; } });
  const oneDay = h('small', { role: 'status' });
  const el = h('div', { class: 'form' },
    h('div', { class: 'field' }, field('What will you do?', title), wrong),
    h('div', { class: 'field' }, field('After what?', h('span', { class: 'prefix' }, h('span', { 'aria-hidden': 'true' }, 'After'), after), 'Hook it to something you already do.'),
      cues && h('div', { class: 'chips' }, CUES.map(c => btn(c, () => { after.value = v.after = c; }, 'chip')))),
    field('The tiny version', tiny, 'For bad days. Make it really small. It still counts.'),
    h('div', { class: 'field' }, h('span', { class: 'lab' }, 'How big is it?'), choices('Size', Object.entries(SIZES).map(([k, s]) => [k, s.name, s.hint]), v.size, x => { v.size = x; }, 'three')),
    h('div', { class: 'field' }, h('span', { class: 'lab' }, 'What is it for?'), choices('Area', Object.entries(AREAS).map(([k, a]) => [k, a.name, null, k]), v.area, x => { v.area = x; }, 'four')),
    h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Which days?'), h('div', { class: 'days', role: 'group', 'aria-label': 'Days' }, [1, 2, 3, 4, 5, 6, 0].map(d => h('label', null, h('input', { type: 'checkbox', checked: v.days.includes(d), 'aria-label': DAY_NAMES[d], onchange: e => { v.days = e.target.checked ? [...new Set([...v.days, d])] : v.days.filter(x => x !== d); if (!v.days.length) { v.days = [d]; e.target.checked = true; oneDay.textContent = 'A quest needs at least one day.'; } else oneDay.textContent = ''; } }), h('span', { 'aria-hidden': 'true' }, DAY_LETTERS[d])))), oneDay));
  return { el, draft: () => ({ ...v }), value: () => { if (!v.title.trim()) { title.setAttribute('aria-invalid', 'true'); wrong.textContent = 'Write what you will do.'; title.focus(); return null; } return v; } };
}

export function editQuestDialog(app, quest, heading) {
  return ask(close => {
    const f = questForm(quest || {});
    return [
      h('header', { class: 'cardtop' }, h('h2', null, heading || (quest?.id ? 'Change this quest' : 'A new quest')), btn(icon('close'), () => close(), 'round', { 'aria-label': 'Close' })),
      !quest && h('details', { class: 'ideas' }, h('summary', null, 'Show me ideas'), h('div', { class: 'chips' }, IDEAS.map(i => btn(i.title, () => { if (close()) setTimeout(() => editQuestDialog(app, i).then(app.afterEdit), 200); }, 'chip')))),
      f.el,
      h('footer', { class: 'row' },
        quest?.id && btn('Stop this quest', () => close({ stop: true, id: quest.id }), 'btn quiet'),
        btn(quest?.id ? 'Save' : 'Add quest', () => { const v = f.value(); if (v) close({ save: v, id: quest?.id }); }, 'btn main')),
    ];
  }, { cls: 'tall', outside: false });
}
