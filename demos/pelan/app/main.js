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
const you = t => t.replace(/[’‘]/g, "'").replace(/\bI'm\b/g, "you're").replace(/\bI've\b/g, "you've").replace(/\bI am\b/g, 'you are').replace(/\bI\b/g, 'you').replace(/\bmy\b/gi, 'your').replace(/\bme\b/gi, 'you');
const lower = t => (/^[A-ZÄÖÜ][A-ZÄÖÜ0-9]/.test(t) || /^I\b/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), upper = t => t.charAt(0).toUpperCase() + t.slice(1);
// "I pour my coffee" becomes "After I pour my coffee". Anything else is shown as it was typed.
const personal = t => /^(after\s+)?(I|my|we)\b/i.test(t), cue = x => (!x.after ? 'Any time today' : /^(I|my|we)\b/i.test(x.after) ? `After ${x.after}` : upper(x.after));
const later = x => (x.after && personal(x.after) ? ', ' + lower(you(cue(x))) : '');

const app = {
  save: null, world: null, day: '', pick: null, news: null, fresh: [],

  keep() { if (!store.set(KEY, JSON.stringify(this.save)) && !this.warned) { this.warned = true; toast('This browser is not letting Pelan save. Your garden will be gone when you close the page.', { ms: 8000 }); } },
  get calm() { return this.save.calm || reduce.matches; },
  get list() { return G.byDay(G.active(this.save)); },

  // ---- drawing ----
  draw() {
    const today = G.dayKey(Date.now()); if (this.day && today !== this.day && !this.turning) { this.turning = true; this.open(); this.turning = false; return; } // a new day always starts with a visit
    const was = document.activeElement, key = was?.dataset?.key, inside = !was || was === document.body || root.contains(was);
    this.day = today; document.documentElement.dataset.calm = String(this.calm);
    const body = !this.list.length ? this.choose() : this.today();
    root.replaceChildren(h('main', { class: 'now' }, ...body.flat().filter(Boolean)), this.save.habits.length > 0 && btn(icon('days'), () => this.look(), 'corner', { 'aria-label': 'Your days and settings', title: 'Your days and settings', 'data-key': 'look' }) || '');
    const head = root.querySelector('h1'), line = root.querySelector('.now > .cue'); if (head && line) { line.id = 'line'; head.setAttribute('aria-describedby', 'line'); } // the heading gets the focus, so the line beside it is read too
    if (inside && !document.querySelector('dialog')) { const next = key && root.querySelector(`[data-key="${CSS.escape(key)}"]`), t = root.querySelector('h1'); if (next) next.focus({ preventScroll: true }); else if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
    this.steady = performance.now() + 420; this.scene(); // see the click guard in boot()
  },
  scene() {
    const w = this.world; if (!w) return; w.calm = this.calm;
    w.plant(G.garden(this.save), G.visitors(this.save), this.fresh.splice(0)); w.wake(!!this.news || !this.rest); this.fit();
  },
  fit() { const p = root.querySelector('.now')?.getBoundingClientRect(); if (!this.world || !p) return; this.world.setInsets(innerHeight <= 520 && innerWidth > innerHeight ? { top: 10, bottom: 10, right: innerWidth - p.left } : { top: 20, bottom: Math.min(innerHeight * 0.72, innerHeight - p.top), right: 0 }); },

  // ---- the first time: one question ----
  choose() {
    this.rest = false;
    return [h('h1', null, 'What is one small thing you want to do most days?'), h('div', { class: 'ideas' }, HABITS.map(x => btn(x.title, () => this.begin(x), 'idea')), btn('My own', () => this.form(null), 'idea own'))];
  },
  begin(x) { if (!G.addHabit(this.save, x, Date.now())) return; G.visit(this.save, Date.now()); this.keep(); sound.tap(); this.world?.wake(true); this.draw(); },

  // ---- every day ----
  today() {
    const s = this.save, now = Date.now(), list = this.list, left = list.filter(x => !G.isDone(s, x.id, this.day)), due = left.filter(x => G.isTime(x, now)), some = left.length < list.length;
    this.rest = false;
    if (this.news) return this.after(list, left);
    if (!left.length) return this.done(list);
    const x = left.find(x => x.id === this.pick) || due[0] || (some ? null : left[0]);
    if (!x) return this.pause(left[0]);
    return [
      G.wasAway(s, this.day) && !some && h('p', { class: 'hello' }, 'Good to see you. Everything is still here.'),
      h('p', { class: 'cue' }, cue(x)), h('h1', null, x.title),
      btn('Did it', () => this.tick(x, 'full'), 'btn main big', { 'data-key': 'did' }),
      x.tiny && btn(`Tiny version: ${lower(x.tiny)}`, () => this.tick(x, 'tiny'), 'btn soft', { 'data-key': 'tiny' }),
      G.total(s) === 0 && btn('Change this', () => this.form(x), 'link', { 'data-key': 'change' }),
      list.length > 1 && this.pills(list, x),
    ];
  },
  // More than one habit: small names below. Done ones are only shown, undo has its own link.
  pills(list, now) { return h('div', { class: 'pills' }, list.map(x => (G.isDone(this.save, x.id, this.day) ? h('span', { class: 'pill ok' }, icon('tick'), h('span', null, x.title), h('span', { class: 'sr' }, ', done')) : btn(x.title, () => { clearTimeout(this.later); this.pick = x.id; this.news = null; this.draw(); }, 'pill', { 'aria-pressed': String(x === now), 'data-key': 'pill-' + x.id })))); },
  // Two seconds of seeing it grow, then the next one or the end.
  after(list, left) { const n = this.news; return [h('h1', null, n.gift ? 'Welcome back.' : 'Lovely.'), h('p', { class: 'cue' }, n.visitor ? n.visitor.text : n.gift ? 'Two things grew today.' : 'Something new is growing.'), left.length > 0 && this.pills(list, null)]; },
  // The rest of today belongs to a later moment, so nothing is asked now.
  pause(next) { this.rest = true; return [h('h1', null, "That's it for now."), h('p', { class: 'cue' }, `${next.title} comes${later(next) ? ' ' + later(next).slice(2) : ' later today'}.`), h('div', { class: 'row links' }, btn('Did it already', () => { this.pick = next.id; this.draw(); }, 'link', { 'data-key': 'already' }), btn('Undo', () => this.undo(), 'link', { 'data-key': 'undo' }))]; },
  done(list) {
    this.rest = true;
    const s = this.save, x = s.habits.find(x => x.id === (this.last || G.latest(s, this.day))) || list[0], n = G.count(s, x.id), y = G.addDays(this.day, -1), one = list.length === 1;
    const late = list.find(x => x.from <= y && !G.isDone(s, x.id, y) && (x.from === y || G.isDone(s, x.id, G.addDays(y, -1)))); // only when yesterday alone is missing
    const auto = G.askAuto(n) && s.seen.auto !== n, install = !auto && !s.seen.install && !alone && (apple ? n >= 1 : n >= 2) && n < 5;
    return [h('h1', null, 'Done for today.'), h('p', { class: 'cue' }, `${!one ? plural(G.total(s), 'plant') + ' so far' : n === 1 ? 'Day one' : plural(n, 'day') + ' so far'}. See you tomorrow${later(list[0])}.`),
      auto && h('div', { class: 'ask' }, h('p', null, `${x.title}: does it happen almost by itself now?`), h('div', { class: 'row' }, btn('Not yet', () => this.auto(n, false), 'btn soft'), btn('Yes', () => this.auto(n, true), 'btn soft'))),
      install && h('div', { class: 'ask' }, h('p', null, 'Want it one tap away tomorrow?'), h('div', { class: 'row' }, btn('No', () => { s.seen.install = true; this.keep(); this.draw(); }, 'btn soft'), btn('Show me how', () => this.install(), 'btn soft'))),
      h('div', { class: 'row links' }, late && btn('Forgot to tick yesterday?', () => this.fill(late, y), 'link', { 'data-key': 'late' }), btn('Undo', () => this.undo(), 'link', { 'data-key': 'undo' }))];
  },

  tick(x, how) {
    const out = G.tick(this.save, x.id, how, this.day); if (!out) { this.draw(); return; }
    this.keep(); how === 'tiny' ? sound.tiny() : sound.tick(); if (out.gift || out.visitor) sound.find(); navigator.vibrate?.(12);
    this.pick = null; this.last = x.id; this.undoDay = this.day; this.news = out; this.fresh = [out.at, ...(out.gift ? [out.at + 1] : [])]; this.draw(); this.world?.cheer();
    clearTimeout(this.later); this.later = setTimeout(() => { this.news = null; this.draw(); }, out.visitor || out.gift ? 3800 : 2600);
  },
  // Takes back the last tick, whichever habit and day it was for.
  undo() { clearTimeout(this.later); this.news = null; const day = this.undoDay || this.day, id = this.undoDay ? this.last : G.latest(this.save, this.day); if (id && G.untick(this.save, id, day)) { this.keep(); sound.undo(); } this.pick = day === this.day ? id : null; this.last = this.undoDay = null; this.draw(); },
  fill(x, day) { const out = G.tick(this.save, x.id, 'full', day); if (out) { this.last = x.id; this.undoDay = day; this.keep(); sound.tiny(); this.fresh = [out.at]; toast(out.visitor ? `Added to yesterday. ${out.visitor.text}` : 'Added to yesterday.'); } this.draw(); },
  auto(n, yes) { this.save.seen.auto = n; this.keep(); this.draw(); toast(!yes ? 'That is normal. It often takes two months or more.' : this.list.length < MOST ? 'Then it is yours now. If you ever want another habit, tap the corner button.' : 'Then it is yours now.', { ms: 5200 }); },

  // ---- changing a habit ----
  async form(x) {
    const v = { title: '', after: '', tiny: '', ...x };
    const input = (k, max, hint, more = {}) => h('input', { type: 'text', maxlength: String(max), value: v[k], placeholder: hint, autocomplete: 'off', enterkeyhint: 'done', oninput: e => { v[k] = e.target.value; e.target.removeAttribute('aria-invalid'); wrong.textContent = ''; }, ...more });
    const wrong = h('small', { class: 'wrong', id: 'wrong', role: 'alert' }), title = input('title', 48, 'Read 10 pages', { 'aria-describedby': 'wrong' }), after = input('after', 40, 'I pour my coffee');
    const got = await ask(close => [h('header', { class: 'cardtop' }, h('h2', null, x ? 'Change this habit' : 'Your habit'), btn(icon('close'), () => close(), 'round', { 'aria-label': 'Close' })),
      h('form', { class: 'form', onsubmit: e => { e.preventDefault(); if (!v.title.trim()) { title.setAttribute('aria-invalid', 'true'); wrong.textContent = 'Write what you want to do.'; title.focus(); return; } close({ save: v }); } },
        h('label', { class: 'field' }, h('span', { class: 'lab' }, 'What?'), title, wrong),
        h('div', { class: 'field' }, h('label', { class: 'field' }, h('span', { class: 'lab' }, 'After what?'), after), h('div', { class: 'chips' }, CUES.map(c => btn(c, () => { after.value = v.after = c; }, 'chip')))),
        h('label', { class: 'field' }, h('span', { class: 'lab' }, 'A tiny version for bad days (if you like)'), input('tiny', 48, 'Read one page')),
        h('div', { class: 'row' }, x?.id && btn('Stop this habit', () => close({ stop: true }), 'btn quiet'), h('button', { type: 'submit', class: 'btn main' }, 'Save')))], { outside: false });
    if (!got) return;
    if (got.stop) { const ok = await ask(close => [h('h2', null, 'Stop this habit?'), h('p', null, 'It leaves your screen. What it grew stays in the garden.'), h('div', { class: 'row' }, btn('Stop it', () => close(true), 'btn danger'), btn('Keep it', () => close(), 'btn main', { autofocus: true }))]); if (!ok) return; G.stopHabit(this.save, x.id, Date.now()); }
    else if (x?.id) G.editHabit(this.save, x.id, got.save); else { G.addHabit(this.save, got.save, Date.now()); G.visit(this.save, Date.now()); }
    this.keep(); this.news = null; this.draw();
  },

  // ---- the one other window ----
  async look() {
    const s = () => this.save, start = G.addDays(this.day, -((G.weekday(this.day) + 6) % 7) - 21), days = Array.from({ length: 28 }, (_, i) => G.addDays(start, i)); let shut; const grids = [];
    const nice = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
    const grid = x => {
      const box = h('div', { class: 'grid', role: 'group', 'aria-label': `${x.title}, last four weeks` }), n = h('b'), weeks = days.filter((k, i) => days[i - (i % 7) + 6] >= x.from); // no empty weeks from before it began
      const draw = () => { n.textContent = plural(G.count(s(), x.id), 'day'); box.replaceChildren(...['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(l => h('span', { class: 'dow', 'aria-hidden': 'true' }, l)), ...weeks.map(k => {
        const on = G.isDone(s(), x.id, k); if (k > this.day || (k < x.from && !on)) return h('span', { class: 'dot none', 'aria-hidden': 'true' });
        return G.diffDays(k, this.day) < 7 ? h('button', { type: 'button', class: `dot${on ? ' on' : ''}${k === this.day ? ' today' : ''}`, 'data-k': k, 'aria-pressed': String(on), 'aria-label': nice(k), title: nice(k), onclick: () => { G.isDone(s(), x.id, k) ? G.untick(s(), x.id, k) : G.tick(s(), x.id, 'full', k); this.last = this.undoDay = null; this.keep(); sound.tap(); draw(); box.querySelector(`[data-k="${k}"]`).focus(); this.changed = true; } }) : h('span', { class: `dot${on ? ' on' : ''}`, role: 'img', 'aria-label': `${nice(k)}${on ? ', done' : ''}` });
      })); }; draw(); grids.push(draw);
      return h('section', { class: 'habit' }, h('div', { class: 'cardtop' }, h('h3', null, x.title), btn('Change', () => { this.next = () => this.form(x); shut(); }, 'link', { 'aria-label': `Change ${x.title}` })), h('p', { class: 'fine' }, n, ' so far. Forgot one? Tap it.'), box); };
    const check = (label, k) => h('label', { class: 'line' }, h('span', null, label), h('input', { type: 'checkbox', class: 'switch', checked: s()[k], onchange: e => { s()[k] = e.target.checked; this.keep(); if (k === 'sound') { sound.set(s().sound); if (s().sound) sound.tick(); } else { document.documentElement.dataset.calm = String(this.calm); if (this.world) this.world.calm = this.calm; } } }));
    this.changed = false; this.next = null;
    this.refresh = () => grids.forEach(f => f());
    await ask(close => { shut = this.shut = close; return [h('header', { class: 'cardtop' }, h('h2', null, 'Your days'), btn(icon('close'), () => close(), 'round', { 'aria-label': 'Close' })),
      this.list.length ? this.list.map(grid) : h('p', null, `No habit right now. Your garden keeps its ${plural(G.total(s()), 'plant')}.`),
      this.list.length < MOST && btn(this.list.length ? 'Add another habit' : 'Choose a habit', () => { this.next = this.list.length ? () => this.form(null) : null; close(); }, 'btn soft'), this.list.length === 1 && G.total(s()) < 14 && h('p', { class: 'fine' }, 'One is easier to start with. A second can wait until this one feels normal.'),
      h('details', null, h('summary', null, 'Settings'), check('Sound', 'sound'), check('Less motion', 'calm'),
        this.list.length > 0 && h('div', { class: 'part' }, h('h3', null, 'A nudge, if you want one'), h('p', null, 'A daily event in your phone calendar, for three weeks. Then it stops, so your own routine can take over.'), btn('Add to calendar', () => this.nudge(), 'btn soft')),
        !alone && h('div', { class: 'part' }, h('h3', null, 'One tap away'), btn('Put Pelan on my home screen', () => this.install(), 'btn soft')),
        h('div', { class: 'part' }, h('h3', null, 'Your data'), h('p', null, 'Everything stays in this browser. Nothing is sent anywhere. If you clear your browser, or do not open Pelan for a while on an iPhone, it can be lost. Save a copy now and then.'), h('div', { class: 'row wrap' }, btn('Save a copy', () => this.copy(), 'btn soft'), btn('Load a copy', () => this.load(close), 'btn soft'), btn('Start over', () => this.reset(close), 'btn quiet')))),
      h('details', null, h('summary', null, 'Why it is this simple'), ...WHY()), h('p', { class: 'fine' }, 'A demo by ', h('a', { href: '../../' }, 'Lawrence Nathan'))]; }, { cls: 'tall' });
    this.refresh = this.shut = null;
    if (this.changed) { this.news = null; this.draw(); } const next = this.next; this.next = null; if (next) next();
  },
  // Three weeks of calendar events, one per habit, at the time its cue suggests. No server, and it ends by itself.
  nudge() {
    const pad = n => String(n).padStart(2, '0'), d = new Date(); d.setDate(d.getDate() + 1); const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`, stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    const fold = l => l.match(/.{1,36}/gsu).join('\r\n '), esc = t => t.replace(/([\\;,])/g, '\\$1');
    const one = (x, i) => { const text = esc(personal(x.after) ? `${upper(you(cue(x)))}: ${lower(x.title)}` : x.title); return ['BEGIN:VEVENT', `UID:pelan-${Date.now()}-${i}@pelan`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${G.when(x)[2].replace(':', '')}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY;COUNT=21', `SUMMARY:${text}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${text}`, 'END:VALARM', 'END:VEVENT']; };
    this.file(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pelan//EN', ...this.list.flatMap(one), 'END:VCALENDAR', ''].map(l => (l ? fold(l) : l)).join('\r\n'), 'pelan.ics', 'text/calendar'); toast('Open the file to add it. You can change the time in your calendar.', { ms: 6000 });
  },
  file(text, name, type) { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  copy() { this.file(JSON.stringify(this.save), `pelan-${this.day}.json`, 'application/json'); toast('Copy saved to your downloads.'); },
  load(close) {
    const f = h('input', { type: 'file', accept: 'application/json,.json' });
    f.onchange = async () => { const got = G.readSave(await f.files[0]?.text(), Date.now()); if (!got) { toast('That file is not a Pelan save.'); return; }
      if (!await ask(end => [h('h2', null, 'Load this garden?'), h('p', null, `It has ${plural(G.total(got), 'plant')}. It replaces what is here now.`), h('div', { class: 'row' }, btn('Cancel', () => end(), 'btn soft'), btn('Load it', () => end(true), 'btn main'))])) return;
      this.save = got; sound.set(got.sound); this.keep(); this.changed = true; close(); };
    f.click();
  },
  async reset(close) { if (!await ask(end => [h('h2', null, 'Start over?'), h('p', null, 'This deletes your habits and the whole garden from this browser. You cannot undo this.'), h('div', { class: 'row' }, btn('Delete everything', () => end(true), 'btn danger'), btn('Keep it', () => end(), 'btn main', { autofocus: true }))])) return; for (const k of [KEY, FIRST, KEY + '.old']) store.del(k); this.save = G.newSave(Date.now()); sound.set(true); this.changed = true; close(); },
  async install() {
    this.save.seen.install = true; if (this.list.length) this.keep();
    if (this.prompt) { const p = this.prompt; this.prompt = null; p.prompt(); await p.userChoice.catch(() => {}); if (!document.querySelector('dialog')) this.draw(); return; }
    await ask(close => [h('h2', null, 'One tap away'), h('p', null, apple ? 'In Safari, tap the Share button, then "Add to Home Screen". Pelan starts a new garden there, so the first days are the best moment. Later you can save a copy here and load it there.' : 'Open your browser menu and choose "Add to Home screen" or "Install". Put it where your most used app sits now.'), h('div', { class: 'row' }, btn('Got it', () => close(), 'btn main', { autofocus: true }))]);
    if (!document.querySelector('dialog')) this.draw();
  },
  second() { const d = new Date(), hh = d.getHours() + d.getMinutes() / 60; document.documentElement.dataset.night = String(hh >= 19 || hh < 5.5); if (this.day && G.dayKey(Date.now()) === this.day) return; if (this.shut) { this.changed = true; this.shut(); } else if (!document.querySelector('dialog')) this.open(); },
  // A new day, or the page coming back: the visit itself counts.
  open() { clearTimeout(this.later); this.news = null; this.pick = this.last = this.undoDay = null; if (this.list.length && G.visit(this.save, Date.now())) { this.keep(); this.fresh = [this.save.next - 1]; } this.draw(); },
};

// The newest garden, or the climb from the first Pelan turned into one. The first save stays where it is, untouched.
function read() {
  const now = Date.now(), raw = store.get(KEY), s = raw && G.readSave(raw, now); if (s) return s;
  const say = (text, wait) => setTimeout(() => toast(text, { ms: 8000 }), wait), old = store.get(FIRST), was = old && G.readSave(old, now);
  if (raw) { store.set(KEY + '.old', raw); say('Your garden could not be read. A copy is kept in this browser.', 500); }
  if (was && was.habits.length) { store.set(KEY, JSON.stringify(was)); if (!raw) say('Pelan is much simpler now. Every day you did before is a plant here.', 900); return was; }
  return G.newSave(now);
}

function listen() {
  // The second tap of a double tap must not press something on the screen that has just appeared.
  root.addEventListener('click', e => { if (performance.now() < (app.steady || 0)) { e.stopPropagation(); e.preventDefault(); } }, true);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); app.prompt = e; });
  document.addEventListener('visibilitychange', () => { const on = document.visibilityState === 'visible'; if (app.world) { app.world.running = on; app.world.last = 0; app.world.touch(); } if (on) app.second(); });
  // The same garden open in another tab: always follow the newest save.
  addEventListener('storage', e => {
    if (e.key !== KEY && e.key !== null) return; const s = e.newValue ? G.readSave(e.newValue, Date.now()) : G.newSave(Date.now()); if (!s) return;
    app.save = s; sound.set(s.sound); app.news = null; clearTimeout(app.later);
    if (document.querySelector('dialog')) { app.stale = app.changed = true; app.refresh?.(); } else app.draw();
  });
  document.addEventListener('windowclosed', () => { if (app.stale && !document.querySelector('dialog')) { app.stale = false; app.draw(); } });
  addEventListener('resize', () => app.fit()); reduce.addEventListener?.('change', () => app.draw());
  setInterval(() => app.second(), 1000);
}

async function boot() {
  app.save = read(); sound.set(app.save.sound); app.second(); window.ready = true; listen();
  if (/[?&]dev\b/.test(location.search)) window.pelan = { app, G };
  await Promise.race([document.fonts.load('20px "Bagel Fat One"').catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  try {
    const { Scene } = await import('./world/scene.js'); app.world = await Scene.open($('view'), { calm: app.calm }); app.world.start(); app.scene(); $('view').classList.add('on');
    if (!window.missing) try { sessionStorage.removeItem('pelan.tries'); } catch { /* nothing was counted */ }
  } catch (e) {
    if (/import|module|fetch/i.test(e?.message) && window.tryAgain?.()) return;
    console.warn('The 3D view could not start.', e); app.world = null; document.documentElement.classList.add('flat');
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
