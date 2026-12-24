// The scrolling introduction, and the first minutes: name, quests, one breath.
import { h, icon, btn } from './dom.js';
import { questForm, choices } from './quest.js';
import { IDEAS, AREAS } from '../content.js';
import { cleanText } from '../state.js';

const LINKS = {
  misses: 'https://www.bps.org.uk/research-digest/how-form-habit',
  plans: 'https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f',
  games: 'https://www.jmir.org/2022/1/e26779',
};
const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

export function intro(app, { back = false } = {}) {
  const go = () => app.begin();
  const cta = label => btn(back ? 'Back to the climb' : label, go, 'btn main big');
  const part = (cls, ...kids) => h('section', { class: 'part ' + cls }, h('div', { class: 'words' }, ...kids));
  const el = h('div', { class: 'intro', tabindex: '-1' },
    h('header', { class: 'top' }, h('b', { class: 'logo' }, 'Pelan'), back && btn(icon('close'), go, 'round', { 'aria-label': 'Close' })),
    part('hero', h('h1', null, 'Good habits at snail speed.'), h('p', { class: 'lead' }, 'Do a small thing in real life. A small snail climbs a big mountain.'), h('div', { class: 'row' }, cta('Start climbing'), h('span', { class: 'fine' }, 'Free. No account.')), h('p', { class: 'scroll', 'aria-hidden': 'true' }, 'Scroll to climb')),
    part('', h('h2', null, 'Real life is the controller.'), h('p', null, 'Choose one to three things you want to do more often. Walk, read, call a friend. Tick one off and you earn steps. Steps move the snail. That is the heart of it.')),
    part('', h('h2', null, 'Bad day? Try the tiny one.'), h('p', null, 'Give each quest a tiny version. One page. One sip. Three breaths. It moves the snail and it counts for the habit. Some days, nothing is fine too.')),
    part('', h('h2', null, 'Miss a day, keep your climb.'), h('p', null, 'There is no streak to break. The snail tucks in and naps, and your steps stay where they are. When you come back, your first quest gives double steps.')),
    part('', h('h2', null, 'Focus lifts the fog.'), h('p', null, 'Set a timer and stay with one thing. The fog thins out as the minutes pass, and every minute moves the snail.')),
    part('', h('h2', null, 'You choose the way.'), h('p', null, 'The path splits, and each side has its own rule. Meet a beetle who rolls one ball at a time. Find a key that fits nothing. Collect dew and spend it on a very good hat.')),
    part('why', h('h2', null, 'Why it is built like this'), h('ul', { class: 'reasons' },
      h('li', null, h('b', null, 'One miss is fine.'), h('p', null, 'In a study of 96 people, missing one day made little difference. Missing many did. A habit took about 66 days on average, with estimates from 18 to 254. ', out(LINKS.misses, 'BPS Research Digest'))),
      h('li', null, h('b', null, 'Plans work better with a cue.'), h('p', null, 'Across 94 tests, people who planned "when this happens, I will do that" reached their goals more often. So a quest can start with "After". ', out(LINKS.plans, 'Gollwitzer and Sheeran, 2006'))),
      h('li', null, h('b', null, 'Game parts help a bit.'), h('p', null, 'A review of 16 trials looked at adding points, levels and other game parts to exercise programmes. People moved a bit more, and the effect got weaker after the programme ended. A push, not magic. ', out(LINKS.games, 'JMIR, 2022')))),
      h('p', { class: 'fine' }, 'Pelan itself has not been tested in a study. It is a game, not treatment.')),
    part('end', h('h2', null, 'It is a tall mountain. Good.'), h('p', null, 'Three quests a day, one of each size, take you to the top in about ten weeks. Pelan means slow in Indonesian, so take longer if you like. Your climb is saved on this device and nowhere else.'), cta('Start climbing'), h('p', { class: 'fine credit' }, 'A demo by ', h('a', { href: '../../' }, 'Lawrence Nathan'), '. Kobayashi Issa sent a snail up a mountain first, in a haiku.')));
  el.addEventListener('scroll', () => app.world?.tour(el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)), { passive: true });
  return el;
}

export function welcome(app) {
  const pick = { name: 'Siput', shell: 'cobalt', quests: [] }, box = h('div', { class: 'steps' });
  const show = (n, ...kids) => { box.replaceChildren(h('p', { class: 'count' }, `${n} of 3`), ...kids.filter(Boolean)); box.closest('.panel')?.scrollTo(0, 0); app.fit(); const t = box.querySelector('h1'); t.tabIndex = -1; t.focus({ preventScroll: true }); };

  const one = () => {
    const name = h('input', { type: 'text', maxlength: '14', value: pick.name, autocomplete: 'off', oninput: e => { pick.name = e.target.value; } });
    show(1, h('h1', null, 'This is your snail'), h('p', null, 'What is it called? Siput is Indonesian for snail. Keep it or choose your own.'), h('label', { class: 'field' }, h('span', { class: 'lab' }, 'Name'), name),
      h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Shell'), choices('Shell colour', [['cobalt', 'Cobalt'], ['ember', 'Ember'], ['plum', 'Plum']], pick.shell, v => { pick.shell = v; app.world?.dress({ shell: v }); app.world?.cheer(); }, 'three dots')),
      btn('Next', () => { pick.name = cleanText(pick.name, 14) || 'Siput'; two(); }, 'btn main wide'));
  };

  const two = () => {
    const list = h('ul', { class: 'picks' }), next = btn('Next', () => three(0), 'btn main wide');
    const draw = () => {
      const at = document.activeElement?.dataset?.title;
      const full = pick.quests.length >= 3;
      list.replaceChildren(...IDEAS.map(i => { const on = pick.quests.some(q => q.idea === i.title); return h('li', null, btn([icon(i.area), h('span', null, i.title), on && icon('tick')], () => { pick.quests = on ? pick.quests.filter(q => q.idea !== i.title) : [...pick.quests, { ...i, idea: i.title }]; draw(); }, `pick a-${i.area}${on ? ' on' : ''}`, { 'aria-pressed': String(on), disabled: full && !on, 'data-title': i.title })); }),
        ...pick.quests.filter(q => q.own).map(q => h('li', null, btn([icon(q.area), h('span', null, q.title || 'My own'), icon('tick')], () => { pick.quests = pick.quests.filter(x => x !== q); draw(); }, `pick a-${q.area} on`, { 'aria-pressed': 'true' }))),
        h('li', null, btn([icon('plus'), h('span', null, 'My own')], () => { pick.quests.push({ own: true, title: '', area: 'mind', size: 's' }); draw(); }, 'pick own', { disabled: full, 'data-title': 'own' })));
      if (at) [...list.querySelectorAll('button')].find(b => b.dataset.title === at)?.focus({ preventScroll: true });
      next.disabled = !pick.quests.length; next.textContent = pick.quests.length ? `Next (${pick.quests.length} picked)` : 'Pick at least one';
    };
    draw();
    show(2, h('h1', null, 'What do you want to do more often?'), h('p', null, 'Pick one to three. Fewer is easier. You can add more later.'), list, next, btn('Back', one, 'link'));
  };

  const three = i => {
    const q = pick.quests[i], f = questForm(q), last = i === pick.quests.length - 1;
    show(3, h('h1', null, q.title || 'Your own quest'), h('p', null, pick.quests.length > 1 ? `Quest ${i + 1} of ${pick.quests.length}. When does it happen, and what is the tiny version?` : 'When does it happen, and what is the tiny version?'), f.el,
      btn(last ? 'Start the climb' : 'Next quest', () => { const v = f.value(); if (!v) return; pick.quests[i] = { ...v, own: q.own, idea: q.idea }; last ? app.finishWelcome(pick) : three(i + 1); }, 'btn main wide'), btn('Back', () => { pick.quests[i] = { ...q, ...(f.value() || {}) }; i ? three(i - 1) : two(); }, 'link'));
  };
  setTimeout(one);
  return box;
}
