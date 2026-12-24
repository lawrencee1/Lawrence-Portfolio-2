import { h, icon, btn, plural } from './dom.js';
import { regionAt, nextStop, pathHere } from '../state.js';
import { STOPS, REGIONS, PATHS, MOUNTAIN } from '../content.js';

export const reached = (s, stop) => !!s.stops[`${s.mountain}:${stop.id}`];
export function climb(app) {
  const s = app.save, r = regionAt(s.steps), n = nextStop(s), p = pathHere(s), seen = STOPS.filter(x => x.kind !== 'gate' && Object.keys(s.stops).some(k => k.endsWith(':' + x.id))).reverse();
  return [
    h('header', { class: 'phead' }, h('div', null, h('h1', null, s.mountain > 1 ? `Mountain ${s.mountain}` : 'The climb'), h('p', null, `${s.steps.toLocaleString('en')} of ${MOUNTAIN.toLocaleString('en')} steps`))),
    h('ol', { class: 'regions' }, REGIONS.map((x, i) => { const end = REGIONS[i + 1]?.at ?? MOUNTAIN, f = Math.min(1, Math.max(0, (s.steps - x.at) / (end - x.at))); return h('li', { class: `r-${x.id}${i === r.index ? ' here' : f >= 1 ? ' past' : ''}`, 'aria-current': i === r.index ? 'step' : null }, h('i', { style: { '--f': f } }), h('b', null, x.name), h('span', null, f >= 1 ? 'Walked' : f > 0 || i === r.index ? x.line : plural(x.at - s.steps, 'step') + ' away')); })),
    p && h('p', { class: 'note' }, h('b', null, PATHS[p].name + '. '), PATHS[p].rule),
    app.world && h('div', { class: 'row' }, btn([icon('left'), 'Turn left'], () => app.turn(1), 'btn soft', { 'data-key': 'left' }), btn([icon('right'), 'Turn right'], () => app.turn(-1), 'btn soft', { 'data-key': 'right' })),
    n ? h('p', { class: 'fine' }, `Next stop in ${plural(n.at - s.steps, 'step')}.${app.world ? ' You can also drag the mountain.' : ''}`) : btn('Start the next mountain', () => app.nextMountain(), 'btn main wide', { 'data-key': 'next' }),
    seen.length > 0 && h('section', null, h('h2', null, 'Stops so far'), h('ul', { class: 'stops' }, seen.map(x => h('li', null, btn([h('b', null, x.name), x.kind === 'friend' && h('span', null, `“${x.text}”`)], () => app.stop(x, 0, false), 'stoprow', { 'data-key': 'stop-' + x.id }))))),
  ];
}
