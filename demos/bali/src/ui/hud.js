// What you see while riding: round map, street name, speed, four buttons, and the card when you find something. Bottom corners stay empty for the touch controls.
import { sym } from './art.js'; import { stamp, tilt } from './stamp.js'; import { MiniMap } from './minimap.js'; import { areaAt } from '../content/areas.js'; import { $, $$, el, clock, km } from './dom.js';
export const TIMES = [['dawn', 'Dawn', 6.1], ['morning', 'Morning', 8.5], ['noon', 'Midday', 12.2], ['golden', 'Golden hour', 17.4], ['night', 'Night', 20.5]];
export const timeName = h => { h = ((h % 24) + 24) % 24; return h < 5.2 || h >= 18.9 ? 'night' : h < 7 ? 'dawn' : h < 10.8 ? 'morning' : h < 16 ? 'noon' : 'golden'; };
const LABEL = { night: 'Night', dawn: 'Dawn', morning: 'Morning', noon: 'Midday', golden: 'Golden hour' };
export class Hud {
  constructor(ui) {
    this.ui = ui; const ctx = this.ctx = ui.ctx, touch = ctx.phone; this.t = 0; this.queue = []; this.road = this.area = null;
    this.root = el(`<div class="hud" hidden>
      <div class="nav"><button class="mini" data-a="map" aria-label="Open the map"><canvas></canvas></button><div class="plates"><div class="leaf plate" role="status"><b></b><span></span></div><div class="leaf odo"><span><b data-v>0</b> km/h</span><span data-d>0 m</span></div></div></div>
      <div class="seals"><button class="seal" data-a="sky" aria-expanded="false" aria-label="Time of day and rain"></button><button class="seal" data-a="passport" aria-label="Passport">${sym('book')}<i></i></button><button class="seal" data-a="photo" aria-label="Photo mode">${sym('camera')}</button><button class="seal" data-a="menu" aria-label="Menu and pause">${sym('menu')}</button></div>
      <div class="skybox paper" hidden><p class="sky-now"><b></b><span></span></p><div class="arc" role="group" aria-label="Time of day">${TIMES.map(([k, n], i) => `<button data-a="time" data-i="${i}" aria-label="${n}" title="${n}">${sym(k)}</button>`).join('')}</div><label class="sw"><input type="checkbox" data-k="rain"><span>Rain</span></label><label class="sw"><input type="checkbox" data-k="day"><span>Let the day pass</span></label></div>
      <div class="cards" aria-live="polite"></div><p class="tip leaf" hidden></p></div>`);
    ui.root.append(this.root); const r = this.root; this.mini = new MiniMap(ctx, ui.art, ui.finds, $('.mini canvas', r)); this.plate = $('.plate', r); this.sky = $('.skybox', r); this.card = $('.cards', r); this.tipEl = $('.tip', r); void touch;
    r.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (e.detail) b.blur(); if (a === 'map' || a === 'photo') ctx.setMode(a); else if (a === 'passport' || a === 'menu') ui.book.open(a); else if (a === 'sky') this.toggleSky(); else if (a === 'time') { ctx.hour = TIMES[b.dataset.i][2]; ctx.emit('hour', ctx.hour); this.paintSky(); } else if (a === 'gotx') this.hideCard(); });
    this.sky.addEventListener('change', e => { const k = e.target.dataset.k; if (k === 'rain') ctx.rain = e.target.checked ? .75 : 0; else ui.set('day', e.target.checked); if (e.target.matches(':not(:focus-visible)')) e.target.blur(); this.paintSky(); });
    ctx.on('found', id => { this.queue.push(id); this.count(); this.nextCard(); }); this.count(); this.paintSky();
  }
  count() { $('[data-a=passport] i', this.root).textContent = this.ui.finds.count || ''; $('[data-a=passport]', this.root).setAttribute('aria-label', `Passport, ${this.ui.finds.count} of ${this.ui.finds.total} stamps`); }
  toggleSky(on = this.sky.hidden) { this.sky.hidden = !on; $('[data-a=sky]', this.root).setAttribute('aria-expanded', on); this.paintSky(); if (on && !this.ctx.phone) $('.arc [aria-pressed=true]', this.sky)?.focus({ preventScroll: true }); }
  paintSky() { const h = this.ctx.hour, n = timeName(h), b = $('[data-a=sky]', this.root); if (b.dataset.n !== n) { b.dataset.n = n; b.innerHTML = sym(n); } $('.sky-now b', this.sky).textContent = LABEL[n]; $('.sky-now span', this.sky).textContent = clock(h); let best = 0, d = 99; TIMES.forEach(([, , v], i) => { const q = Math.abs(((h - v + 36) % 24) - 12); if (q < d) { d = q; best = i; } }); $$('.arc button', this.sky).forEach((q, i) => q.setAttribute('aria-pressed', i === best)); $('[data-k=rain]', this.sky).checked = this.ctx.rain > .1; $('[data-k=day]', this.sky).checked = !!this.ui.opt.day; }
  /** A short message. While a stamp card is open it waits until the card has closed, so that they never cover each other. */
  tip(text, ms = 7000) { if (text && this.showing) { this.later = [text, ms]; return; } clearTimeout(this.tipT); this.tipEl.innerHTML = text; this.tipEl.hidden = !text; if (text) this.tipT = setTimeout(() => this.tipEl.hidden = true, ms); }
  nextCard() {
    if (this.showing || !this.queue.length) return; const f = this.ui.finds.byId[this.queue.shift()], first = this.ui.finds.count === 1; this.showing = f; const words = f.text.join(' ').split(' ').length; this.tip('');
    this.card.innerHTML = `<article class="card paper"><div class="thump">${stamp(f, true, tilt(f.id))}</div><h3>${f.name}</h3><p class="local">${f.local}</p><p>${f.text.join(' ')}</p>${first ? `<p class="first">Your first stamp. ${this.ctx.phone ? 'It is in your passport now.' : 'Press J to open your passport.'}</p>` : ''}<button class="x" data-a="gotx" aria-label="Close this card">${sym('close')}</button><i class="fuse"></i></article>`;
    const c = this.card.firstElementChild, ms = Math.max(9000, words * 330); c.style.setProperty('--ms', ms + 'ms'); $('.fuse', c).addEventListener('animationend', () => this.hideCard()); if (this.ui.calm) this.cardT = setTimeout(() => this.hideCard(), ms);
  }
  hideCard() { clearTimeout(this.cardT); const c = this.card.firstElementChild; if (!c || c.classList.contains('bye')) return; c.classList.add('bye'); setTimeout(() => { c.remove(); this.showing = null; this.nextCard(); if (!this.showing && this.later) { const l = this.later; this.later = null; this.tip(...l); } }, this.ui.calm ? 0 : 260); }
  update(dt) {
    this.mini.update(dt); if ((this.t += dt) < .2) return; this.t = 0; const p = this.ctx.player, W = this.ctx.world, v = $('[data-v]', this.root), sp = String(Math.round(Math.abs(p.speed) * 3.6)); if (v.textContent !== sp) v.textContent = sp; const d = km(this.ui.finds.s.dist), D = $('[data-d]', this.root); if (D.textContent !== d) D.textContent = d;
    const r = W.nearestRoad(p.pos.x, p.pos.z, 7), name = p.roadName || (r ? W.roadName(r.e) : ''), area = areaAt(p.pos.x, p.pos.z), road = name || (r ? (r.e.cls >= 8 && r.e.cls !== 12 ? 'Footpath' : 'Small lane') : 'Off the road'); p.area = area;
    if (road !== this.road || area !== this.area) { const big = road !== this.road; if (big) { if (this.wait !== road) { this.wait = road; this.since = 0; return; } if ((this.since += .2) < .6 && this.road) return; } this.road = road; this.area = area; $('b', this.plate).textContent = road; $('span', this.plate).textContent = area; if (big) { this.plate.classList.remove('new'); void this.plate.offsetWidth; this.plate.classList.add('new'); } }
    if ((this.k = (this.k || 0) + 1) % 10 === 0) this.paintSky();
  }
}
