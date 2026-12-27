// The garage: put on a skin, choose a vehicle, look at your things and their stars. The real vehicle stands above it and changes at once.
import { FIRST, UNLOCKS, opened, poolFor } from './stuff.js';
import { SKINS, STARS, progress, starsOf, value } from './rewards.js';
import { called, goal, say, skin as named } from './words.js';

const $ = (q) => document.querySelector(q), CARS = ['scooter', 'cart', 'pickup'], tap = (el, fn) => el.addEventListener('click', fn);
export const cars = (s) => CARS.filter((c) => c === 'scooter' || opened(s.pop).includes(c));
/** Which one you ride: the one you chose, or else the newest. */
export const carOf = (s) => { const own = cars(s); return own.includes(s.car) ? s.car : own[own.length - 1]; };
export const stars = (n) => `<em class="st">${'★'.repeat(n)}<s>${'★'.repeat(3 - n)}</s></em>`;

let tab = 'skins', art = {};
/** s(): the save now. wear(skin), drive(car), close(): what the buttons do. icons(ids): pictures of vehicles. */
export function garage({ s, pics, icons, wear, drive, close }) {
  const el = $('#garage'), grid = el.querySelector('.grid'), pic = (k) => (art[k] ? `<img src="${art[k]}" alt="">` : '<i class="wait"></i>');
  const draw = () => {
    const S = s(), car = carOf(S); el.dataset.tab = tab; el.querySelectorAll('nav [data-tab]').forEach((b) => { b.textContent = say(b.dataset.tab); b.setAttribute('aria-pressed', b.dataset.tab === tab); });
    el.querySelector('.cars').innerHTML = tab === 'skins' && cars(S).length > 1 ? cars(S).map((c) => `<button type="button" data-car="${c}" aria-pressed="${c === car}">${c === 'scooter' ? say('scooter') : called(c)[0]}</button>`).join('') : '';
    if (tab === 'skins') grid.innerHTML = SKINS.map((k) => { const own = S.skins.includes(k.id), p = progress(S, k); return `<button type="button" class="${own ? 'own' : 'shut'}${S.fresh.includes(k.id) ? ' new' : ''}" ${own ? `data-skin="${k.id}" aria-pressed="${S.skin === k.id}"` : 'disabled'}>${pic(`${car} ${k.id}`)}<b>${named(k.id)}</b>${own ? '' : `<span>${goal(k)}</span><u><i style="width:${Math.round(p * 100)}%"></i></u><small>${k.what === 'tall' ? value(S, k.what).toFixed(0) : k.what === 'far' ? '' : value(S, k.what)}${k.what === 'far' ? '' : ` / ${k.to}`}</small>`}</button>`; }).join('');
    else { const own = poolFor(S.pop), all = [...FIRST, ...UNLOCKS.map(([, id]) => id)].filter((id) => !CARS.includes(id)); grid.innerHTML = all.map((id) => { const n = S.care[id] || 0, st = starsOf(n), next = STARS[st]; if (!own.includes(id)) return `<div class="shut"><img class="dark" src="${pics()[id] || ''}" alt=""><p><b>?</b><span>${UNLOCKS.find(([, i]) => i === id)[0]} ${say('people')}</span></p></div>`; const [a, b] = called(id); return `<div><img src="${pics()[id] || ''}" alt=""><p><b>${a}</b>${stars(st)}<span>${b}</span>${next ? `<small>${say('grabit')} ${next - n}×</small>` : `<small>${say('full')}</small>`}</p></div>`; }).join(''); }
  };
  const paint = () => { const car = carOf(s()), miss = SKINS.map((k) => `${car} ${k.id}`).filter((k) => !art[k]); if (tab === 'skins' && miss.length) setTimeout(() => { if (el.hidden) return; Object.assign(art, icons(miss)); draw(); }, 60); };
  if (!el.dataset.ready) {
    el.dataset.ready = '1'; el.querySelectorAll('nav [data-tab]').forEach((b) => tap(b, () => { tab = b.dataset.tab; draw(); grid.scrollTop = 0; paint(); }));
    tap(el.querySelector('.go'), () => close()); tap(el, (e) => { const b = e.target.closest('[data-skin], [data-car]'); if (!b) return; const at = grid.scrollTop; if (b.dataset.skin) wear(b.dataset.skin); else drive(b.dataset.car); draw(); grid.scrollTop = at; paint(); });
  }
  el.querySelector('.go').textContent = say('ride'); el.hidden = false; tab = 'skins'; draw(); grid.scrollTop = 0; paint(); const on = grid.querySelector('[aria-pressed=true]'); if (on) grid.scrollTop = Math.max(0, on.offsetTop - grid.offsetTop - 40);      // only the list scrolls, never the page
}
