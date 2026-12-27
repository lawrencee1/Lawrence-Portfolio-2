// The card between two rides: what happened, your island, and what opens next.
import { UNLOCKS, opened } from './stuff.js';
import { LEG } from './route.js';
import { called, goal, place, say, skin } from './words.js';
import { nearest, progress, risen, starsOf } from './rewards.js';
import { carOf, stars } from './garage.js';

const $ = (q) => document.querySelector(q);
// the road across the island, drawn once; six places sit on it
const SPOT = [[38, 128], [92, 96], [150, 122], [208, 92], [176, 46], [262, 40]];
const ROAD = 'M38 128 C60 104 70 98 92 96 S130 126 150 122 S200 116 208 92 S186 60 176 46 S232 22 262 40';
const HOUSE = (x, y, c) => `<path d="M${x - 6} ${y}v-7l6-6 6 6v7z" fill="${c}" stroke="#1b2f9e" stroke-width="1.8" stroke-linejoin="round"/>`;
const COLS = ['#ff2e7e', '#ffd21f', '#35b8f0', '#ff8a1f', '#a06be8', '#17a84a'];

export function island(s, now = null) {
  const homes = SPOT.map(([x, y], i) => { const p = s.towns[i], n = p ? Math.min(7, 1 + Math.floor(p / 9)) : 0; let h = ''; for (let k = 0; k < n; k++) h += HOUSE(x - 11 + (k % 4) * 9 + (k > 3 ? 4 : 0), y - 5 - (k > 3 ? 0 : 7), COLS[(k + i) % 6]); if (!n) h = `<circle cx="${x}" cy="${y}" r="${i ? 6 : 7}" fill="${i ? '#fffdf2' : '#ffd21f'}" stroke="#1b2f9e" stroke-width="2" ${i ? 'stroke-dasharray="3 2.5"' : ''}/>`; return `<g ${now === i ? 'class="now"' : ''}>${h}<text x="${x}" y="${y + 15}">${place(i)}</text>${p ? `<text class="n" x="${x}" y="${y + 25}">${p}</text>` : ''}</g>`; }).join('');
  return `<svg viewBox="0 0 300 160" aria-hidden="true"><path d="M20 104C8 66 60 58 96 44S150 6 214 10s86 22 74 58-34 40-48 62-54 24-96 22-112 12-124-48z" fill="#8fd93f" stroke="#fff6e0" stroke-width="7"/><path d="M150 72c8-22 14-30 20-30s12 8 22 30z" fill="#7f6fb0" opacity=".55"/><path d="${ROAD}" fill="none" stroke="#fffdf2" stroke-width="7" stroke-linecap="round"/><path id="way" d="${ROAD}" fill="none" stroke="#1b2f9e" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"/>${homes}<g id="marks"></g></svg>`;
}
/** Put piles and your furthest point on the drawn road. */
function marks(s) {
  const way = $('#way'); if (!way?.getTotalLength) return; const len = way.getTotalLength(), stops = SPOT.map(([x, y]) => { let b = 0, d = 1e9; for (let i = 0; i <= 200; i++) { const p = way.getPointAtLength((len * i) / 200), q = (p.x - x) ** 2 + (p.y - y) ** 2; if (q < d) { d = q; b = (len * i) / 200; } } return b; });
  const at = (z) => { const f = Math.min(5, z / LEG), i = Math.min(4, Math.floor(f)); return way.getPointAtLength(stops[i] + (stops[i + 1] - stops[i]) * (f - i)); };
  let h = ''; if (s.best > 60) { const p = at(s.best); h += `<path d="M${p.x} ${p.y}v-17l11 4-11 4" fill="#ffd21f" stroke="#1b2f9e" stroke-width="1.8" stroke-linejoin="round"/>`; }
  for (const q of s.piles) { const p = at(q.z); h += `<g class="pile" style="transform-origin:${p.x}px ${p.y}px"><rect x="${p.x - 7}" y="${p.y - 7}" width="14" height="8" rx="2" fill="#ff2e7e" stroke="#1b2f9e" stroke-width="1.8"/><rect x="${p.x - 5}" y="${p.y - 14}" width="10" height="7" rx="1.5" fill="#fff6e0" stroke="#1b2f9e" stroke-width="1.8"/><path d="M${p.x - 3} ${p.y - 14}l3-5 3 5z" fill="#ea2a2a" stroke="#1b2f9e" stroke-width="1.6" stroke-linejoin="round"/></g>`; }
  $('#marks').innerHTML = h;
}
const img = (pics, id, cls = '') => (pics[id] ? `<img class="${cls}" src="${pics[id]}" alt="">` : '');

/** r: what happened. before and s: the save before and after. */
export function showCard({ r, before, s, pics, tick, unlock, art }) {
  const el = $('#card'), new_ = opened(s.pop).slice(opened(before.pop).length), pile = s.piles[s.piles.length - 1], mine = r.crash && s.piles.includes(r.crash) ? r.crash : pile;
  el.className = r.settled ? 'good' : 'bad';
  el.querySelector('h2').textContent = r.settled ? say(before.towns[r.settled % 6] ? 'grew' : 'village') : say('tipped');
  el.querySelector('.what').innerHTML = r.settled ? `<b class="big">+<span>0</span></b> <i>${r.folk} ${say('people')} × ${r.settled}</i>` : mine ? `<span class="heap">${mine.ids.slice(-6).map((id) => img(pics, id)).join('')}</span><i>${`${say('yours')} ${mine.ids.length} ${say('waiting')} ${say('at')} ${mine.z} m`.trim()}</i>` : `<i>${say('lost')}</i>`;
  // your tallest tower ever, as a photo beside the map
  const pic = s.pic || r.pic, now = r.record || !s.pic, fig = el.querySelector('figure'); fig.hidden = !pic; fig.className = r.record ? 'new' : ''; if (pic) fig.innerHTML = `<img src="${pic}" alt=""><figcaption>${r.record ? `<b>${say('newpr')}</b> ` : now ? '' : `${say('pr')} `}${(now ? r.tall : s.tall).toFixed(1)} m</figcaption>`;
  el.querySelector('.map').innerHTML = island(s, r.settled ? r.settled % 6 : null); marks(s);
  const bar = el.querySelector('.bar'), nxt = UNLOCKS.find(([n]) => n > s.pop), i = nxt ? UNLOCKS.indexOf(nxt) : UNLOCKS.length, low = i ? UNLOCKS[i - 1][0] : 0, fill = el.querySelector('.bar u'), was = nxt ? Math.max(0, (before.pop - low) / (nxt[0] - low)) : 1;
  bar.querySelector('.pic').innerHTML = nxt ? img(pics, nxt[1], 'dark') : ''; bar.querySelector('span').innerHTML = nxt ? `<b>${s.pop}</b> ${say('people')}. ${say('next')}: ${nxt[0] - s.pop} ${say('more')}` : `<b>${s.pop}</b> ${say('people')}. ${say('all')}`; fill.style.transition = 'none'; fill.style.transform = `scaleX(${new_.length ? 0 : was})`; void fill.offsetWidth; fill.style.transition = ''; setTimeout(() => { fill.style.transform = `scaleX(${nxt ? (s.pop - low) / (nxt[0] - low) : 1})`; }, 350);
  // the skin you are closest to
  const near = nearest(s), g = el.querySelector('.goal'), skins = s.skins.filter((k) => !before.skins.includes(k)), up = risen(before.care, s.care), car = carOf(s), need = [...skins, near?.id].filter(Boolean).map((k) => `${car} ${k}`); let look = {};
  g.hidden = !near; if (near) { g.querySelector('span').innerHTML = `<b>${skin(near.id)}</b>: ${goal(near)}`; const u = g.querySelector('u'), p0 = progress(before, near); u.style.transition = 'none'; u.style.transform = `scaleX(${p0})`; void u.offsetWidth; u.style.transition = ''; setTimeout(() => { u.style.transform = `scaleX(${progress(s, near)})`; }, 500); }
  // everything new, the best first
  const news = [...skins.map((k) => ({ key: `${car} ${k}`, tag: say('newskin'), a: skin(k), b: say('puton') })), ...new_.map((id) => ({ pic: pics[id], tag: say('isnew'), a: called(id)[0], b: called(id)[1] })), ...up.map((id) => ({ pic: pics[id], tag: stars(starsOf(s.care[id])), a: called(id)[0], b: say('stronger') }))].slice(0, 6);
  const fresh = el.querySelector('.fresh'); fresh.innerHTML = news.map((q) => `<div>${q.key ? `<img data-key="${q.key}" alt="">` : `<img src="${q.pic || ''}" alt="">`}<p><small>${q.tag}</small><b>${q.a}</b><span>${q.b}</span></p></div>`).join(''); fresh.hidden = !news.length; fresh.classList.toggle('many', news.length > 1); el.classList.toggle('news', !!news.length); if (news.length) setTimeout(unlock, 750);
  setTimeout(() => { if (el.hidden) return; look = art(need); el.querySelectorAll('.fresh [data-key]').forEach((i) => { i.src = look[i.dataset.key] || ''; }); g.querySelector('.pic').innerHTML = near && look[`${car} ${near.id}`] ? `<img src="${look[`${car} ${near.id}`]}" alt="">` : ''; }, 120);
  $('#again').textContent = s.piles.length ? say('back') : say('ride'); el.hidden = false; el.scrollTop = 0; $('#again').focus({ preventScroll: true });
  if (r.settled) { const n = el.querySelector('.big span'); let v = 0; const go = () => { if (el.hidden) return; v = Math.min(s.won, v + Math.max(1, s.won / 26)); n.textContent = Math.round(v); tick(); if (v < s.won) setTimeout(go, 38); }; setTimeout(go, 300); }
}
