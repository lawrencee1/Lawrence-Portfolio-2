import { h, icon, btn, plural } from './dom.js';
import { choices } from './quest.js';
import { focusLeft, questsOn, pathHere } from '../state.js';
import { FOCUS_LENGTHS } from '../content.js';
import { sound } from '../audio.js';

const pick = { minutes: 15, quest: null };
export const clock = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function focus(app) {
  const s = app.save, f = s.focus;
  if (!f) {
    const open = questsOn(s, app.day).filter(q => !s.log[app.day]?.q[q.id]);
    if (!open.some(q => q.id === pick.quest)) pick.quest = null;
    const gain = m => Math.round((m + 5) * (pathHere(s) === 'ridge' ? 1.5 : 1));
    const start = btn('', () => app.startFocus(pick.minutes, pick.quest), 'btn main wide', { 'data-key': 'start' });
    const label = () => { start.textContent = `Walk into the fog for ${plural(pick.minutes, 'minute')}`; };
    label();
    return [
      h('header', { class: 'phead' }, h('div', null, h('h1', null, 'Focus'), h('p', null, 'Fog sits on the path. Stay with one thing and it lifts.'))),
      h('div', { class: 'field' }, h('span', { class: 'lab' }, 'How long?'), choices('Minutes', FOCUS_LENGTHS.map(m => [m, String(m), `+${gain(m)} steps`]), pick.minutes, m => { pick.minutes = m; label(); }, 'five')),
      open.length > 0 && h('div', { class: 'field' }, h('span', { class: 'lab' }, 'On what?'), choices('Quest', [...open.map(q => [q.id, q.title]), [null, 'Something else']], pick.quest, q => { pick.quest = q; }, 'stack')),
      start,
      h('p', { class: 'fine' }, 'Put the phone face down if you like. The clock keeps going.'),
    ];
  }
  const q = s.quests.find(q => q.id === f.questId), time = h('div', { class: 'time', role: 'timer', 'aria-label': 'Time left' }, clock(focusLeft(f, Date.now())));
  app.timeEl = time;
  return [
    h('div', { class: 'running' }, h('p', { class: 'on' }, q ? q.title : 'One thing'), time, h('p', { class: 'fine' }, f.pausedAt ? 'Paused. The fog waits.' : 'The fog lifts as you go.'),
      h('div', { class: 'row' }, btn(f.pausedAt ? 'Carry on' : 'Pause', () => app.pauseFocus(), 'btn soft', { 'data-key': 'pause' }), btn('Stop here', () => app.stopFocus(), 'btn quiet', { 'data-key': 'stop' }),
        s.sound && btn(icon('wind'), e => { sound.wind(!sound.windOn); e.currentTarget.setAttribute('aria-pressed', String(sound.windOn)); }, 'round', { 'aria-label': 'Wind sound', 'aria-pressed': String(sound.windOn), title: 'Wind sound' }))),
  ];
}
