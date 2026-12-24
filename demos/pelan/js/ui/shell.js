import { h, icon, btn, plural } from './dom.js';
import { rings } from '../state.js';
import { ITEMS } from '../content.js';

let tab = 'shell';
const TABS = [['shell', 'Shells'], ['hat', 'Hats'], ['trail', 'Trails']];
export function shell(app) {
  const s = app.save, r = rings(s.total);
  return [
    h('header', { class: 'phead' }, h('div', null, h('h1', null, s.name), h('p', null, `Shell ring ${r.n}. ${plural(r.need - r.into, 'step')} to the next ring.`))),
    h('div', { class: 'tabs', role: 'group', 'aria-label': 'What to change' }, TABS.map(([k, name]) => btn(name, () => { tab = k; app.draw(); }, 'tab', { 'aria-pressed': String(tab === k), 'data-key': 'tab-' + k }))),
    h('ul', { class: 'shop' }, Object.entries(ITEMS).filter(([k]) => k.startsWith(tab + ':')).map(([k, it]) => {
      const own = s.own.includes(k), on = s.wear[tab] === k.split(':')[1], gift = it.gift && !own, poor = !own && !gift && s.dew < it.price;
      return h('li', null, btn([h('span', { class: 'pic' }, gift ? icon('lock') : app.picture(k)), h('b', null, it.name), h('small', null, on ? 'Wearing' : own ? 'Yours' : gift ? `Waits at ${it.gift.startsWith('The ') ? 't' + it.gift.slice(1) : it.gift}` : [icon('drop'), String(it.price), h('span', { class: 'sr' }, poor ? ' dew, not enough yet' : ' dew')])],
        () => app.item(k), `item${on ? ' on' : ''}${gift ? ' gift' : ''}${poor ? ' poor' : ''}`, { 'aria-pressed': String(on), 'data-key': 'item-' + k, disabled: !!gift }));
    })),
    h('p', { class: 'fine' }, 'You earn dew by playing. You cannot buy it.'),
  ];
}
