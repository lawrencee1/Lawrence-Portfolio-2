// The page on top of the picture: counters, tips, cards, sticker book, shop. All words come from words.js.
import { PLANETS } from './planets.js';
import { COUNT } from './levels.js';
import { MAX_UP, TOOLS, UPGRADES, kitchenOpen, price } from './save.js';
import { say } from './words.js';

export const $ = (q) => document.querySelector(q);
const STAR = '<path d="m12 1.5 3.2 6.9 7.4.9-5.5 5.1 1.5 7.4L12 18.1l-6.6 3.7 1.5-7.4L1.4 9.3l7.4-.9z"/>';
const star = (on, i) => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" style="--i:${i}">${STAR}</svg>`;
export const stars = (n) => [0, 1, 2].map((i) => star(i < n, i)).join('');
const UMB = ['#ff5a5f', '#1f9fd8', '#ffc928', '#8d5bd6', '#23b26d'];
const ICON = {
  paws: '<path d="M12 11c3 0 6 4 6 7s-3 4-6 3c-3 1-6 0-6-3s3-7 6-7zM5 7a2.3 3 0 1 1 0 6 2.3 3 0 0 1 0-6zm14 0a2.3 3 0 1 1 0 6 2.3 3 0 0 1 0-6zM9 2a2.3 3.2 0 1 1 0 6.4A2.3 3.2 0 0 1 9 2zm6 0a2.3 3.2 0 1 1 0 6.4A2.3 3.2 0 0 1 15 2z"/>',
  bin: '<path d="M9 2h6v2h6v3H3V4h6zM4.5 8.5h15L18 22H6zM8 11l.6 8h1.5L9.7 11zm6.3 0-.4 8h1.5l.6-8z"/>',
  knife: '<path d="M2 20 14 7l3 3L6 22zM15 6l3-4c5 4 5 8 0 11z"/>',
  meatball: '<path d="M12 4a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM8 9c-2 1-3 3-2 5 1 1 2-1 4-1s3 2 5 1 1-4-1-5-4-1-6 0z" fill-rule="evenodd"/><path d="M3 2l4 3-2 2zM9 0l2 3H8z"/>',
  popcorn: '<path d="M7 9a3.5 3.5 0 1 1 2-6 3.6 3.6 0 0 1 6 0 3.5 3.5 0 1 1 2 6zM5 10h14l-2 12H7zm4 2 .6 8h1.2l-.4-8zm4.6 0-.4 8h1.2l.6-8z"/>',
  blender: '<path d="M6 2h12l-2 12H8zM7 15h10l2 7H5zm5 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM18 4h3v7l-3 1z"/>',
};

const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const words = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/** The little oval sticker every fruit wears. */
export function sticker(k) {
  const p = PLANETS[(k - 1) % PLANETS.length];
  return `<small>${words(say('planet'))} ${k}</small><b class="${Math.max(...say(p.id).split(' ').map((w) => w.length)) > 8 ? 'long' : ''}">${words(say(p.id))}</b><small>No. ${p.no}</small>`;
}
const dressSticker = (el, k) => { const p = PLANETS[(k - 1) % PLANETS.length]; el.style.setProperty('--c1', p.id === 'candy' || p.id === 'coco' ? p.ink : p.ink); el.innerHTML = sticker(k); };

let shoutT, tipT;
export const ui = {
  dressSticker,
  colors(p) { const r = document.documentElement.style; r.setProperty('--sky', p.sky); r.setProperty('--skyink', p.ink); },
  words() {
    $('#hint b').textContent = say('drag'); $('#toBook b').textContent = say('book'); $('#toKitchen b').textContent = say('kitchen');
    $('#next').textContent = say('next'); $('#book h2').textContent = say('book'); $('#stop h2').textContent = say('paused');
    $('#goOn').textContent = say('resume'); $('#redo').textContent = say('restart'); $('#toHome').textContent = say('back');
    $('#kitchen .close b').textContent = say('back'); $('#regrow').textContent = say('regrow'); $('#splat b').textContent = say('splat');
    $('#pause').setAttribute('aria-label', say('paused')); $('#book .close').setAttribute('aria-label', say('back'));
    $('#kitchen .prev').setAttribute('aria-label', '←'); $('#kitchen .nextp').setAttribute('aria-label', '→');
  },
  pips(n) { $('#pips b').textContent = n; },
  picks(total, got) {
    const el = $('#picks');
    if (el.childElementCount !== total) el.innerHTML = Array.from({ length: total }, (_, i) => `<svg viewBox="0 0 30 30" style="--c:${UMB[i % 5]}"><path d="M14 14h2v14h-2z"/><path d="M15 3C8 3 3 8 2 15c3-2 5-2 7 0 2-2 4-2 6 0 2-2 4-2 6 0 2-2 4-2 7 0C27 8 22 3 15 3z"/></svg>`).join('');
    [...el.children].forEach((c, i) => c.classList.toggle('got', i < got));
    el.setAttribute('aria-label', `${got} / ${total}`);
  },
  clock(s) { const el = $('#clock'); el.classList.toggle('on', s != null); if (s != null) { const t = Math.ceil(s); if (el.textContent !== String(t)) el.textContent = t; } },
  shout(text, low) { const el = $('#shout'); el.classList.toggle('low', !!low); el.classList.remove('on'); void el.offsetWidth; el.textContent = text; el.classList.add('on'); clearTimeout(shoutT); shoutT = setTimeout(() => { el.classList.remove('on'); el.textContent = ''; }, 1600); },
  tip(text, { red = false, ms = 4200 } = {}) { const el = $('#tip'); clearTimeout(tipT); if (!text) { el.classList.remove('on'); return; } el.textContent = text; el.classList.toggle('red', red); el.classList.add('on'); if (ms) tipT = setTimeout(() => el.classList.remove('on'), ms); },
  splat(color) { const el = $('#splat'); el.style.setProperty('--c', color); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 1060); },
  meter(v) { const el = $('#meter'); el.classList.toggle('on', v != null); if (v != null) el.firstElementChild.style.transform = `scaleX(${Math.max(0, v)})`; },
  stick(a, b) { const el = $('#stick'); el.classList.toggle('on', !!a); if (!a) return; el.style.transform = `translate(${a.x}px,${a.y}px)`; const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, m = Math.min(l, 34) / l; el.firstElementChild.style.transform = `translate(${dx * m}px,${dy * m}px)`; },

  home(s, k, first) {
    $('#home').classList.remove('off');
    $('#hud').style.opacity = first ? 0 : 1;
    $('#picks').style.visibility = $('#pause').style.visibility = 'hidden';
    const w = $('#where'); w.innerHTML = '<div class="sticker"></div>'; dressSticker(w.firstChild, k); w.hidden = first;
    $('#toBook').hidden = s.done < 1; $('#toKitchen').hidden = !kitchenOpen(s);
    $('#shop').hidden = s.done < 1;
    $('#shop').innerHTML = UPGRADES.map((u) => {
      const l = s.up[u], full = l >= MAX_UP, can = !full && s.pips >= price(l);
      return `<li><button type="button" data-up="${u}" class="${can ? 'can' : ''}">${icon(u)}<b>${words(say(u))}</b><span class="dots" aria-hidden="true">${Array.from({ length: MAX_UP }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span><span class="cost">${full ? words(say('max')) : price(l)}</span></button></li>`;
    }).join('');
  },
  /** During the smash only the pips count. */
  quiet() { $('#picks').style.visibility = $('#pause').style.visibility = 'hidden'; },
  homeOff() { $('#home').classList.add('off'); $('#hud').style.opacity = 1; $('#picks').style.visibility = $('#pause').style.visibility = 'visible'; },

  result(o) {
    const el = $('#result');
    dressSticker(el.querySelector('.sticker'), o.k);
    const p = PLANETS[(o.k - 1) % PLANETS.length];
    el.querySelector('.sticker').style.setProperty('--c1', p.ink);
    el.querySelector('h2').textContent = o.title;
    el.querySelector('.stars').innerHTML = stars(o.stars); el.querySelector('.stars').setAttribute('aria-label', `${o.stars} / 3`);
    el.querySelector('.won b').textContent = '+0';
    el.querySelector('.news').textContent = o.news || '';
    el.hidden = false;
    $('#next').focus({ preventScroll: true });
    let n = 0; const step = Math.max(1, Math.round(o.pips / 28));
    const run = () => { if (el.hidden) return; n = Math.min(o.pips, n + step); el.querySelector('.won b').textContent = `+${n}`; if (n < o.pips) requestAnimationFrame(run); };
    run();
  },
  book(s) {
    const el = $('#book');
    el.querySelector('.count').textContent = `${say('robbed')}: ${s.done}`;
    el.querySelector('ol').innerHTML = Array.from({ length: COUNT }, (_, i) => {
      const k = i + 1, p = PLANETS[i % PLANETS.length];
      if (k > s.done) return `<li>${k === s.done + 1 ? `<button type="button" data-level="${k}"><span class="none">${k}</span></button>` : `<div style="display:grid;justify-items:center"><span class="none">${k}</span></div>`}</li>`;
      return `<li><button type="button" data-level="${k}" aria-label="${words(say('planet'))} ${k}, ${words(say(p.id))}, ${s.stars[k] || 1}/3"><span class="sticker" style="--c1:${p.ink}">${sticker(k)}</span><span class="stars">${stars(s.stars[k] || 1)}</span></button></li>`;
    }).join('');
    el.hidden = false; el.scrollTop = 0;
  },
  kitchen(s, look, tool) {
    $('#kitchen').hidden = false;
    $('#kitchen header p b').textContent = say(look.id);
    $('#tools').setAttribute('aria-label', say('kitchen'));
    $('#tools').innerHTML = TOOLS.map(([t, need]) => { const ok = s.done >= need, name = say(t === 'knife' ? 'cut' : t); return `<button type="button" role="radio" data-tool="${t}" aria-checked="${t === tool}" ${ok ? '' : 'disabled'}>${icon(t)}<span>${ok ? words(name) : `${words(say('planet'))} ${need}`}</span></button>`; }).join('');
  },
};
