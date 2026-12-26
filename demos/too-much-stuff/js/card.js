// The card between two rides: your tower as a picture, how high it got, and what opens next. Nothing else.
import { UNLOCKS, opened } from './stuff.js';
import { called, say } from './words.js';

const $ = (q) => document.querySelector(q), img = (pics, id, cls = '') => (pics[id] ? `<img class="${cls}" src="${pics[id]}" alt="">` : '');

/** r: what happened. before and s: the save before and after. */
export function showCard({ r, before, s, pics, metres, unlock }) {
  const el = $('#card'), fresh_ = opened(s.pop).slice(opened(before.pop).length), pile = r.crash && s.piles.includes(r.crash) ? r.crash : null, gap = before.tall - r.tall, set = (q, h) => { el.querySelector(q).innerHTML = h; };
  el.className = r.best ? 'good' : 'bad';
  el.querySelector('h2').textContent = r.best ? say('newpr') : gap < before.tall * 0.15 ? say('close') : say('tipped');
  // the poster: always the tower to beat
  const pic = s.pic || r.pic, mine = r.best || !s.pic; el.querySelector('figure').hidden = !pic; if (pic) { set('figure', `<img src="${pic}" alt=""><figcaption>${mine && !r.best ? '' : `${say('pr')} `}${metres(mine ? r.tall : s.tall)} m</figcaption>`); }
  set('.now', `<b>${metres(r.tall)}</b> m`); set('.what', pile && fresh_.length < 2 ? `<span class="heap">${pile.ids.slice(-5).map((id) => img(pics, id)).join('')}</span><i>${`${say('yours')} ${pile.ids.length} ${say('waiting')}`.trim()}</i>` : '');
  const bar = el.querySelector('.bar'), nxt = UNLOCKS.find(([n]) => n > s.pop), i = nxt ? UNLOCKS.indexOf(nxt) : UNLOCKS.length, low = i ? UNLOCKS[i - 1][0] : 0, fill = el.querySelector('.bar u'), was = nxt ? Math.max(0, (before.pop - low) / (nxt[0] - low)) : 1;
  bar.querySelector('.pic').innerHTML = nxt ? img(pics, nxt[1]) : ''; bar.querySelector('span').textContent = nxt ? `+${s.won} ${say('visitors')}` : say('all'); bar.querySelector('small').textContent = nxt ? `${called(nxt[1])[0]}: ${nxt[0] - s.pop} ${say('more')}` : '';
  fill.style.transition = 'none'; fill.style.transform = `scaleX(${fresh_.length ? 0 : was})`; void fill.offsetWidth; fill.style.transition = ''; setTimeout(() => { fill.style.transform = `scaleX(${nxt ? (s.pop - low) / (nxt[0] - low) : 1})`; }, 300);
  const news = el.querySelector('.fresh'); news.innerHTML = fresh_.slice(0, 2).map((id) => { const [a, b] = called(id); return `<div>${img(pics, id)}<p><small>${say('isnew')}</small><b>${a}</b><span>${b}</span></p></div>`; }).join(''); news.hidden = !fresh_.length; if (fresh_.length) setTimeout(unlock, 550);
  $('#again').textContent = say('again'); el.hidden = false; el.scrollTop = 0; $('#again').focus({ preventScroll: true });
}
