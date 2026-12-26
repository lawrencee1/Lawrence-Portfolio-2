// One screen: your habit, one tap, done. The only file that touches storage.
import * as G from './state.js';
import { HABITS, CUES, MOST } from './content.js';
import { sound } from './audio.js';
import { h, icon, btn, ask, toast, plural } from './ui/dom.js';
import { WHY } from './ui/why.js';

const KEY = 'pelan.save.v2', FIRST = 'pelan.save.v1', $ = id => document.getElementById(id), root = $('app');
const reduce = matchMedia('(prefers-reduced-motion: reduce)'), alone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { /* nothing there */ } } };
// "I pour my coffee" said back to the person: "you pour your coffee".
const you = t => t.replace(/\bI'm\b/g, "you're").replace(/\bI am\b/g, 'you are').replace(/\bI\b/g, 'you').replace(/\bmy\b/gi, 'your').replace(/\bme\b/gi, 'you');
const lower = t => t.charAt(0).toLowerCase() + t.slice(1);

const app = {
  save: null, world: null, day: '', pick: null, news: null, fresh: [],

  keep() { if (!store.set(KEY, JSON.stringify(this.save)) && !this.warned) { this.warned = true; toast('This browser is not letting Pelan save. Your garden will be gone when you close the page.', { ms: 8000 }); } },
  get calm() { return this.save.calm || reduce.matches; },
  get list() { return G.active(this.save); },

  // ---- drawing ----
  draw() {
    const was = document.activeElement, key = was?.dataset?.key, inside = !was || was === document.body || root.contains(was);
    this.day = G.dayKey(Date.now()); document.documentElement.dataset.calm = String(this.calm);
    const body = !this.list.length ? this.choose() : this.today();
    root.replaceChildren(h('main', { class: 'now' }, ...body.flat().filter(Boolean)), this.list.length > 0 && btn(icon('days'), () => this.look(), 'corner', { 'aria-label': 'Your days and settings', title: 'Your days and settings', 'data-key': 'look' }) || '');
    if (inside && !document.querySelector('dialog')) { const next = key && root.querySelector(`[data-key="${CSS.escape(key)}"]`), t = root.querySelector('h1'); if (next) next.focus({ preventScroll: true }); else if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
    this.scene();
  },
  scene() {
    const w = this.world; if (!w) return; w.calm = this.calm;
    w.plant(G.garden(this.save), G.visitors(this.save), this.fresh.splice(0)); w.wake(!G.doneAll(this.save, this.day) || !!this.news); this.fit();
  },
  fit() { const p = root.querySelector('.now')?.getBoundingClientRect(); if (this.world && p) this.world.setInsets({ top: 20, bottom: Math.min(innerHeight * 0.72, innerHeight - p.top) }); },

  // ---- the first time: one question ----
  choose() {
    return [h('h1', null, 'What is one small thing you want to do most days?'),
      h('div', { class: 'ideas' }, HABITS.map(x => btn(x.title, () => this.begin(x), 'idea')), btn('Something else', () => this.form(null), 'idea own')),
      apple && !alone && btn('On an iPhone? Add Pelan to your home screen first', () => this.install(), 'link')];
  },
  begin(x) { if (!G.addHabit(this.save, x, Date.now())) return; G.visit(this.save, Date.now()); this.keep(); sound.tap(); this.world?.wake(true); this.draw(); },

  // ---- every day ----
  today() {
    const s = this.save, list = this.list, left = list.filter(x => !G.isDone(s, x.id, this.day));
    if (this.news) return this.after(list, left);
    if (!left.length) return this.done(list);
    const x = left.find(x => x.id === this.pick) || left[0], back = G.wasAway(s, this.day) && left.length === list.length;
    return [
      back && h('p', { class: 'hello' }, 'Good to see you. Everything is still here.'),
      h('p', { class: 'cue' }, x.after ? `After ${x.after}` : 'Any time today'), h('h1', null, x.title),
      btn('Did it', () => this.tick(x, 'full'), 'btn main big', { 'data-key': 'did' }),
      x.tiny && btn(`Tiny version: ${lower(x.tiny)}`, () => this.tick(x, 'tiny'), 'btn soft', { 'data-key': 'tiny' }),
      G.total(s) === 0 && btn('Change this', () => this.form(x), 'link', { 'data-key': 'change' }),
      list.length > 1 && this.pills(list, x),
    ];
  },
  pills(list, now) { return h('div', { class: 'pills' }, list.map(x => { const ok = G.isDone(this.save, x.id, this.day); return btn([ok && icon('tick'), h('span', null, x.title)], () => { if (ok) this.undo(x); else { this.pick = x.id; this.news = null; this.draw(); } }, `pill${ok ? ' ok' : ''}`, { 'aria-pressed': String(x === now), 'aria-label': ok ? `${x.title}, done. Undo` : x.title, 'data-key': 'pill-' + x.id }); })); },
  // Two seconds of seeing it grow, then the next one or the end.
  after(list, left) { const n = this.news; return [h('h1', null, n.gift ? 'Welcome back.' : 'Lovely.'), h('p', { class: 'cue' }, n.visitor ? n.visitor.text : n.gift ? 'Two things grew today.' : 'Something new is growing.'), left.length > 0 && this.pills(list, null)]; },
  done(list) {
    const s = this.save, x = list.find(x => x.id === this.pick) || list[0], n = G.count(s, x.id), y = G.addDays(this.day, -1), late = list.find(x => x.from <= y && !G.isDone(s, x.id, y));
    const next = list[0].after ? `See you tomorrow, after ${you(list[0].after)}.` : 'See you tomorrow.';
    const auto = G.askAuto(n) && s.seen.auto !== n;
    return [h('h1', null, 'Done for today.'), h('p', { class: 'cue' }, `${list.length > 1 ? plural(G.total(s), 'plant') + ' in the garden' : n === 1 ? 'Day one' : plural(n, 'day') + ' so far'}. ${next}`),
      auto && h('div', { class: 'ask' }, h('p', null, `Do you ${lower(you(x.title))} almost without thinking now?`), h('div', { class: 'row' }, btn('Not yet', () => this.auto(n, false), 'btn soft'), btn('Yes', () => this.auto(n, true), 'btn soft'))),
      !auto && !s.seen.install && !alone && !apple && n < 4 && h('div', { class: 'ask' }, h('p', null, 'Want it one tap away tomorrow?'), h('div', { class: 'row' }, btn('No', () => { s.seen.install = true; this.keep(); this.draw(); }, 'btn soft'), btn('Show me how', () => this.install(), 'btn soft'))),
      h('div', { class: 'row links' }, late && btn('Did it yesterday too?', () => this.fill(late, y), 'link', { 'data-key': 'late' }), btn('Undo', () => this.undo(x), 'link', { 'data-key': 'undo' }))];
  },

  tick(x, how) {
    const out = G.tick(this.save, x.id, how, this.day); if (!out) { this.draw(); return; }
    this.pick = null; this.keep(); how === 'tiny' ? sound.tiny() : sound.tick(); if (out.gift || out.visitor) sound.find(); navigator.vibrate?.(12);
    this.news = out; this.fresh = [out.at, ...(out.gift ? [out.at + 1] : [])]; this.last = x.id; this.draw(); this.world?.cheer();
    clearTimeout(this.later); this.later = setTimeout(() => { this.news = null; this.pick = G.doneAll(this.save, this.day) ? this.last : null; this.draw(); }, out.visitor || out.gift ? 3600 : 2300);
  },
  undo(x) { clearTimeout(this.later); this.news = null; if (G.untick(this.save, x.id, this.day)) { this.keep(); sound.undo(); } this.pick = x.id; this.draw(); },
  fill(x, day) { const out = G.tick(this.save, x.id, 'full', day); if (out) { this.keep(); sound.tiny(); this.fresh = [out.at]; toast('Added to yesterday.'); } this.draw(); },
  auto(n, yes) { this.save.seen.auto = n; this.keep(); this.draw(); toast(yes ? 'Then it is yours now. If you want a second habit, tap the corner button.' : 'That is normal. It often takes two months or more.', { ms: 5200 }); },

  // ---- changing a habit ----
  async form(x) {
    const v = { title: '', after: '', tiny: '', ...x };
    const input = (k, max, hint, more = {}) => h('input', { type: 'text', maxlength: String(max), value: v[k], placeholder: hint, autocomplete: 'off', oninput: e => { v[k] = e.target.value; e.target.removeAttribute('aria-invalid'); wrong.textContent = ''; }, ...more });
    const wrong = h('small', { class: 'wrong', id: 'wrong', role: 'alert' }), title = input('title', 48, 'Read 10 pages', { 'aria-describedby': 'wrong' }), after = input('after', 40, 'I pour my coffee');
    const got = await ask(close => [h('header', { class: 'cardtop' }, h('h2', null, x ? 'Change this habit' : 'Your habit'), btn(icon('close'), () => close(), 'round', { 'aria-label': 'Close' })),
      h('label', { class: 'field' }, h('span', { class: 'lab' }, 'What?'), title, wrong),
      h('div', { class: 'field' }, h('label', { class: 'field' }, h('span', { class: 'lab' }, 'After what?'), after), h('div', { class: 'chips' }, CUES.map(c => btn(c, () => { after.value = v.after = c; }, 'chip')))),
      h('label', { class: 'field' }, h('span', { class: 'lab' }, 'A tiny version, for bad days'), input('tiny', 48, 'Read one page')),
      h('div', { class: 'row' }, x?.id && btn('Stop this habit', () => close({ stop: true }), 'btn quiet'), btn('Save', () => { if (!v.title.trim()) { title.setAttribute('aria-invalid', 'true'); wrong.textContent = 'Write what you want to do.'; title.focus(); return; } close({ save: v }); }, 'btn main'))], { outside: false });
    if (!got) return;
    if (got.stop) { const ok = await ask(close => [h('h2', null, 'Stop this habit?'), h('p', null, 'It leaves your screen. What it grew stays in the garden.'), h('div', { class: 'row' }, btn('Stop it', () => close(true), 'btn danger'), btn('Keep it', () => close(), 'btn main', { autofocus: true }))]); if (!ok) return; G.stopHabit(this.save, x.id, Date.now()); }
    else if (x?.id) G.editHabit(this.save, x.id, got.save); else { G.addHabit(this.save, got.save, Date.now()); G.visit(this.save, Date.now()); }
    this.keep(); this.news = null; this.draw();
  },

  // ---- the one other window ----
  async look() {
    const s = this.save, start = G.addDays(this.day, -((G.weekday(this.day) + 6) % 7) - 21), days = Array.from({ length: 28 }, (_, i) => G.addDays(start, i));
    const nice = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
    const grid = x => { const box = h('div', { class: 'grid' }), draw = () => { n.textContent = plural(G.count(s, x.id), 'day'); box.replaceChildren(...days.map(k => { const on = G.isDone(s, x.id, k), late = k > this.day, edit = !late && G.diffDays(k, this.day) < 7;
      return edit ? h('button', { type: 'button', class: `dot${on ? ' on' : ''}${k === this.day ? ' today' : ''}`, 'data-k': k, 'aria-pressed': String(on), 'aria-label': nice(k), title: nice(k), onclick: () => { on ? G.untick(s, x.id, k) : G.tick(s, x.id, 'full', k); this.keep(); sound.tap(); draw(); box.querySelector(`[data-k="${k}"]`).focus(); this.changed = true; } }) : h('span', { class: `dot old${on ? ' on' : ''}${late ? ' late' : ''}`, role: 'img', 'aria-label': `${nice(k)}${late ? '' : on ? ', done' : ''}` }); })); }, n = h('b'); draw();
      return h('section', { class: 'habit' }, h('div', { class: 'cardtop' }, h('h3', null, x.title), btn('Change', () => { this.after$ = () => this.form(x); shut(); }, 'link')), h('p', { class: 'fine' }, n, ' in total. Tap a day in the last week to fix it.'), box); };
    let shut; const check = (label, k) => h('label', { class: 'line' }, h('span', null, label), h('input', { type: 'checkbox', class: 'switch', checked: s[k], onchange: e => { s[k] = e.target.checked; this.keep(); if (k === 'sound') { sound.set(s.sound); if (s.sound) sound.tick(); } else this.draw(); } })), more = (title, ...kids) => h('details', null, h('summary', null, title), ...kids), time = h('input', { type: 'time', value: '08:00', 'aria-label': 'Time' });
    this.changed = false; this.after$ = null;
    await ask(close => { shut = close; return [h('header', { class: 'cardtop' }, h('h2', null, 'Your days'), btn(icon('close'), () => close(), 'round', { 'aria-label': 'Close' })), ...this.list.map(grid),
      this.list.length < MOST && btn('Add another habit', () => { this.after$ = () => this.form(null); close(); }, 'btn soft'), this.list.length === 1 && G.total(s) < 14 && h('p', { class: 'fine' }, 'One is easier to start with. A second can wait until this one feels normal.'),
      more('A nudge, if you want one', h('p', null, 'This puts a daily event in your phone calendar for three weeks. Then it stops, so your own routine can take over.'), h('div', { class: 'row' }, time, btn('Add to calendar', () => this.nudge(time.value), 'btn soft'))),
      !alone && more('Put Pelan on your home screen', h('p', null, 'So tomorrow it is one tap away.'), btn('Show me how', () => this.install(), 'btn soft')),
      more('Sound and motion', check('Sound', 'sound'), check('Less motion', 'calm')),
      more('Your data', h('p', null, 'Everything stays in this browser. Nothing is sent anywhere. If you clear your browser, or do not open Pelan for a while on an iPhone, it can be lost. Save a copy now and then.'), h('div', { class: 'row wrap' }, btn('Save a copy', () => this.copy(), 'btn soft'), btn('Load a copy', () => this.load(close), 'btn soft'), btn('Start over', () => this.reset(close), 'btn quiet'))),
      more('Why it is this simple', ...WHY()), h('p', { class: 'fine' }, 'A demo by ', h('a', { href: '../../' }, 'Lawrence Nathan'))]; }, { cls: 'tall' });
    if (this.changed) { this.news = null; this.draw(); } const next = this.after$; this.after$ = null; if (next) next();
  },
  // Three weeks of calendar events. No server, and it ends by itself.
  nudge(time) {
    const x = this.list[0], [hh, mm] = (time || '08:00').split(':'), d = new Date(), pad = n => String(n).padStart(2, '0'); d.setDate(d.getDate() + 1);
    const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`, esc = t => t.replace(/([\\;,])/g, '\\$1'), text = esc(`${x.after ? `After ${you(x.after)}: ` : ''}${lower(x.title)}`);
    this.file(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pelan//EN', 'BEGIN:VEVENT', `UID:pelan-${Date.now()}@pelan`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${day}T${hh}${mm}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY;COUNT=21', `SUMMARY:${text}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${text}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'), 'pelan.ics', 'text/calendar'); toast('Open the file to add it to your calendar.', { ms: 5000 });
  },
  file(text, name, type) { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  copy() { this.file(JSON.stringify(this.save), `pelan-${this.day}.json`, 'application/json'); toast('Copy saved to your downloads.'); },
  load(close) {
    const f = h('input', { type: 'file', accept: 'application/json,.json' });
    f.onchange = async () => { const got = G.readSave(await f.files[0]?.text(), Date.now()); if (!got) { toast('That file is not a Pelan save.'); return; }
      if (!await ask(end => [h('h2', null, 'Load this garden?'), h('p', null, `It has ${plural(G.total(got), 'plant')}. It replaces what is here now.`), h('div', { class: 'row' }, btn('Cancel', () => end(), 'btn soft'), btn('Load it', () => end(true), 'btn main'))])) return;
      this.save = got; this.keep(); this.changed = true; close(); };
    f.click();
  },
  async reset(close) { if (!await ask(end => [h('h2', null, 'Start over?'), h('p', null, 'This deletes your habits and the whole garden from this browser. You cannot undo this.'), h('div', { class: 'row' }, btn('Delete everything', () => end(true), 'btn danger'), btn('Keep it', () => end(), 'btn main', { autofocus: true }))])) return; store.del(KEY); store.del(FIRST); this.save = G.newSave(Date.now()); this.changed = true; close(); },
  async install() {
    this.save.seen.install = true; if (this.list.length) this.keep();
    if (this.prompt) { const p = this.prompt; this.prompt = null; p.prompt(); await p.userChoice.catch(() => {}); if (!document.querySelector('dialog')) this.draw(); return; }
    await ask(close => [h('h2', null, 'One tap away'), h('p', null, apple ? 'In Safari, tap the Share button, then "Add to Home Screen". Pelan keeps a separate garden there, so do this before you start, or save a copy here and load it there.' : 'Open your browser menu and choose "Add to Home screen" or "Install". Put it where your most used app sits now.'), h('div', { class: 'row' }, btn('Got it', () => close(), 'btn main', { autofocus: true }))]);
    if (!document.querySelector('dialog')) this.draw();
  },
  second() { const d = new Date(), hh = d.getHours() + d.getMinutes() / 60; document.documentElement.dataset.night = String(hh >= 19 || hh < 5.5); if (G.dayKey(Date.now()) !== this.day && !document.querySelector('dialog')) this.open(); },
  // A new day, or the page coming back: the visit itself counts.
  open() { this.news = null; this.pick = null; if (this.list.length && G.visit(this.save, Date.now())) { this.keep(); this.fresh = [this.save.next - 1]; } this.draw(); },
};

function read() {
  const raw = store.get(KEY), s = raw && G.readSave(raw, Date.now()); if (s) return s;
  if (raw) { store.set(KEY + '.old', raw); setTimeout(() => toast('Your garden could not be read. A copy is kept in this browser.', { ms: 9000 }), 500); }
  const old = store.get(FIRST), was = !raw && old && G.readSave(old, Date.now()); // the first Pelan stays where it is, untouched
  if (was && was.habits.length) { setTimeout(() => toast('Pelan is much simpler now. Every day you did before is a plant here.', { ms: 7000 }), 900); return was; }
  return G.newSave(Date.now());
}

async function boot() {
  app.save = read(); sound.set(app.save.sound); app.second();
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); app.prompt = e; });
  await document.fonts.load('20px "Bagel Fat One"').catch(() => {});
  try {
    const { Scene } = await import('./world/scene.js'); app.world = await Scene.open($('view'), { calm: app.calm }); app.world.start(); app.scene();
    try { sessionStorage.removeItem('pelan.tries'); } catch { /* nothing was counted */ }
  } catch (e) {
    if (/import|module|fetch/i.test(e?.message) && app.list.length && !document.querySelector('dialog') && window.tryAgain?.()) return;
    console.warn('The 3D view could not start.', e); app.world = null; document.documentElement.classList.add('flat');
  }
  setInterval(() => app.second(), 1000);
  document.addEventListener('visibilitychange', () => { const on = document.visibilityState === 'visible'; if (app.world) { app.world.running = on; app.world.last = 0; app.world.touch(); } if (on) app.second(); });
  addEventListener('storage', e => { if (e.key !== KEY && e.key !== null) return; const s = e.newValue ? G.readSave(e.newValue, Date.now()) : G.newSave(Date.now()); if (s) { app.save = s; app.news = null; if (document.querySelector('dialog')) app.changed = true; else app.draw(); } });
  addEventListener('resize', () => app.fit()); reduce.addEventListener?.('change', () => app.draw());
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (/[?&]dev\b/.test(location.search)) window.pelan = { app, G };
}
boot();
