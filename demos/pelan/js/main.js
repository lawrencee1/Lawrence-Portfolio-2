// Ties the rules, the world and the screens together. The only file that touches storage.
import * as G from './state.js';
import { PATHS, STOPS, ITEMS, FINDS, REGIONS } from './content.js';
import { sound } from './audio.js';
import { SHELLS as shellPaint } from './shells.js';
import { h, icon, btn, ask, toast, plural } from './ui/dom.js';
import { today, hud, nextDay } from './ui/today.js';
import { focus, clock } from './ui/focus.js';
import { climb, reached } from './ui/climb.js';
import { shell } from './ui/shell.js';
import { log } from './ui/log.js';
import { editQuestDialog, choices } from './ui/quest.js';
import { intro, welcome } from './ui/welcome.js';

const KEY = 'pelan.save.v1', SEEN = 'pelan.focus.seen';
const TABS = [['today', 'Today'], ['focus', 'Focus'], ['climb', 'Climb'], ['shell', 'Shell'], ['log', 'Log']];
const $ = id => document.getElementById(id), root = $('app'), wait = ms => new Promise(r => setTimeout(r, ms));
const reduce = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 900px)');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { /* nothing to remove */ } } };

const app = {
  save: G.readSave(store.get(KEY), Date.now()) || G.newSave(Date.now()), world: null, tab: 'today', view: '', day: '', line: Promise.resolve(), pics: new Map(),

  // ---- saving ----
  keep() { if (!store.set(KEY, JSON.stringify(this.save)) && !this.warned) { this.warned = true; toast('This browser is not letting Pelan save. Your climb will be gone when you close the page.', { ms: 8000 }); } },
  get calm() { return this.save.calm || reduce.matches; },

  // ---- drawing ----
  go(tab) { if (this.tab === tab && this.view === 'app') { this.panel.scrollTo({ top: 0, behavior: 'smooth' }); return; } this.tab = tab; sound.tap(); this.draw(true); },
  draw(fresh = false) {
    this.day = G.dayKey(Date.now(), this.save.startHour);
    if (this.view !== 'app') { this.view = 'app'; this.build(); fresh = true; }
    const was = document.activeElement, key = was?.dataset?.key, inside = fresh || was === document.body || this.panel.contains(was), byKeys = !!was?.matches?.(':focus-visible'), top = this.panel.scrollTop, open = { today, focus, climb, shell, log }[this.tab];
    this.timeEl = null; if (fresh) this.placed = null;
    this.body.replaceChildren(...open(this).flat().filter(Boolean)); this.hud.replaceChildren(...hud(this));
    root.dataset.tab = this.tab; root.dataset.running = String(!!this.save.focus && this.tab === 'focus');
    for (const b of this.nav.children) { b.setAttribute('aria-current', b.dataset.tab === this.tab ? 'page' : 'false'); }
    this.panel.scrollTop = fresh ? 0 : top;
    // Redrawing must not throw the keyboard or a screen reader back to the top of the page.
    if (!document.querySelector('dialog') && !this.nav.contains(was)) {
      const next = key && this.panel.querySelector(`[data-key="${CSS.escape(key)}"]`), title = this.panel.querySelector('h1');
      if (next) next.focus({ preventScroll: !byKeys }); else if (inside && title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    }
    this.stage(); this.fit();
  },
  build() {
    this.body = h('div', { class: 'body' }); this.panel = h('main', { class: 'panel', tabindex: '0', 'aria-label': 'Pelan' }, this.body); this.hud = h('div', { class: 'hud' });
    this.nav = h('nav', { class: 'nav', 'aria-label': 'Screens' }, TABS.map(([k, name]) => btn([icon(k), h('span', null, name)], () => this.go(k), '', { 'data-tab': k, 'data-key': 'nav-' + k })));
    root.replaceChildren(this.hud, this.panel, this.nav); root.className = 'app'; new ResizeObserver(() => this.fit()).observe(this.panel);
  },
  stage() { // what the 3D scene should show for this screen
    const w = this.world, s = this.save; if (!w) return;
    w.setMode(this.view === 'intro' ? 'tour' : this.view === 'welcome' ? 'shell' : s.focus && this.tab !== 'climb' && this.tab !== 'shell' ? 'focus' : { log: 'climb', focus: 'today' }[this.tab] || this.tab);
    w.setRings(G.rings(s.total).n); w.focusOn = s.focus && !s.focus.pausedAt ? 0.75 : 0; w.calm = this.calm; document.documentElement.dataset.calm = String(this.calm);
    w.sleep(this.view === 'app' && !s.focus && !s.log[this.day]?.focus && G.napDays(s, this.day) > 0 && G.questsOn(s, this.day).length > 0);
    $('pins').hidden = this.view !== 'app' || this.tab !== 'climb'; this.mist();
  },
  mist() {
    const f = this.save.focus; if (!this.world) return;
    if (!f) return this.world.setMist(this.view === 'app' && this.tab === 'focus' ? 0.42 : 0);
    this.world.setMist(this.tab === 'climb' || this.tab === 'shell' ? 0 : 0.05 + 0.6 * G.focusLeft(f, Date.now()) / (f.minutes * 6e4));
  },
  fit() { // tells the scene which part of the window is covered
    if (!this.world) return;
    if (this.view === 'intro') return this.world.setInsets(wide.matches ? { left: innerWidth * 0.42, right: 0, top: innerHeight * 0.24, bottom: 0 } : { left: 0, right: 0, top: 50, bottom: innerHeight * 0.44 });
    const p = root.querySelector('.panel')?.getBoundingClientRect(); if (!p) return;
    this.world.setInsets(wide.matches ? { left: 0, right: innerWidth - p.left, top: 0, bottom: 0 } : { left: 0, right: 0, top: this.tab === 'log' ? 8 : 64, bottom: Math.min(innerHeight - 150, innerHeight - p.top) });
  },

  // Pictures of shells, extras and finds are drawn once and kept.
  picture(id) {
    const [kind, name] = id.split(':');
    if (kind === 'trail') return h('span', { class: 'swatch t-' + name });
    if (name === 'none' || !this.world || this.world.lost) return h('span', { class: `swatch s-${name} k-${kind}`, style: kind === 'shell' ? { '--a': shellPaint[name]?.[0], '--b': shellPaint[name]?.[1] } : {} });
    if (!this.pics.has(id)) this.pics.set(id, this.world.picture(kind, name).toDataURL());
    return h('img', { src: this.pics.get(id), alt: '', width: '96', height: '96', draggable: 'false' });
  },

  // ---- quests ----
  // The save changes at once. The show follows, and shows wait for each other.
  complete(id, how, card) {
    const s = this.save, ev = G.complete(s, id, how, Date.now()); if (!ev.length) { this.draw(); return; }
    this.keep();
    const main = ev[0]; how === 'tiny' ? sound.tiny() : sound.tick(Math.max(0, Object.keys(s.log[this.day]?.q || {}).length - 1)); navigator.vibrate?.(12);
    if (main.woke) { sound.wake(); this.world?.sleep(false); }
    this.world?.crawl(s.steps); this.world?.cheer(); this.float(`+${main.steps}`); card?.classList.add('going');
    clearTimeout(this.later); this.later = setTimeout(() => this.draw(), this.calm ? 120 : 900);
    this.queue(async () => { await wait(this.calm ? 120 : 900); await this.play(ev); });
  },
  queue(show) { this.line = this.line.then(show).catch(e => console.error(e)); return this.line; },
  undo(id) { if (!G.undo(this.save, id, Date.now())) { this.draw(); return; } this.keep(); sound.undo(); this.world?.crawl(this.save.steps); this.draw(); },
  float(text) { const p = this.world?.snailPin(1.1); if (!p) return; const f = h('b', { class: 'float', style: { left: p.x + 'px', top: p.y + 'px' }, 'aria-hidden': 'true' }, text); document.body.append(f); setTimeout(() => f.remove(), 1500); },

  // Shows what happened, one thing at a time.
  async play(events) {
    const said = [], opens = events.some(e => e.type === 'stop'), lines = [], say = (text, o) => (opens ? said.push(text) : o.art ? toast(text, o) : lines.push(text)); // a window hides messages, so they move into it
    for (const e of events) {
      if (e.type === 'quest') say(e.woke ? `${this.save.name} is awake. +${e.steps} steps for coming back` : `+${e.steps} steps${e.first ? ' with the first-of-the-day bonus' : ''}, +${e.dew} dew`, { kind: e.woke ? 'good' : '' });
      if (e.type === 'find') { sound.find(); say(`Found on the path: ${FINDS[e.find]}`, { kind: 'good', art: this.picture('find:' + e.find), ms: 4200 }); }
      if (e.type === 'full') { sound.full(); say(`All quests done today. +${e.steps} steps`, { kind: 'good' }); this.world?.cheer(); }
      if (e.type === 'ring') { this.world?.setRings(e.n); say(`Ring ${e.n}. The shell grew a little.`, { kind: 'good' }); }
    }
    if (lines.length) toast(lines.join('\n'), { kind: lines.length > 1 ? 'good' : '', ms: 2600 + lines.length * 700 });
    for (const e of events) if (e.type === 'stop') { await wait(this.calm ? 0 : 500); sound.stop(); await this.stop(e.stop, e.dew, true, said.splice(0), e.had); }
    this.draw();
  },
  async stop(x, dew, isNew, said = [], had = false) {
    if (x.kind === 'gate') return isNew ? this.gate(x, said) : undefined;
    const also = said.length > 0 && h('ul', { class: 'also' }, said.map(t => h('li', null, t)));
    const art = x.item ? this.picture(x.item) : x.find ? this.picture('find:' + x.find) : x.kind === 'friend' && this.world ? this.picture('friend:' + x.id) : null, gift = isNew && x.item && !had && x.kind !== 'summit';
    const v = await ask(close => [
      art && h('div', { class: 'bigpic' + (x.kind === 'friend' ? ' who' : '') }, art), gift && h('p', { class: 'where' }, x.name), h('h2', null, gift ? ITEMS[x.item].name : x.name), h('p', { class: x.kind === 'friend' ? 'speech' : '' }, x.kind === 'friend' ? `“${x.text}”` : x.text),
      isNew && ((x.item && !gift && !had) || x.find || dew > 0) && h('p', { class: 'gain' }, [x.item && !gift && !had && ITEMS[x.item].name, x.find && FINDS[x.find], dew > 0 && `${dew} dew`].filter(Boolean).join(' and ')), also,
      h('div', { class: 'row' }, x.kind === 'summit' && isNew && this.world && btn('Make a postcard', () => close('card'), 'btn soft'), btn(isNew ? 'Keep going' : 'Close', () => close(), gift ? 'btn soft' : 'btn main', { autofocus: !gift }), gift && btn('Put it on', () => close('wear'), 'btn main', { autofocus: true })),
    ], { cls: 'stop' });
    if (v === 'wear') { G.wear(this.save, x.item); this.keep(); this.world?.dress(this.save.wear); this.world?.cheer(); }
    if (v === 'card') await this.postcard();
  },
  async gate(x, said = []) {
    const region = x.id.slice(5), name = REGIONS.find(r => r.id === region);
    const v = await ask(close => [h('h2', null, x.name), h('p', null, `${name.line} The path splits here. Which way?`), h('div', { class: 'ways' }, x.paths.map(p => btn([h('i', null, icon(p)), h('b', null, PATHS[p].name), h('span', null, PATHS[p].rule)], () => close(p), 'way p-' + p))), h('p', { class: 'fine' }, 'Your choice lasts until the next gate or the top.'), btn('Decide later', () => close(), 'link'), said.length > 0 && h('ul', { class: 'also' }, said.map(t => h('li', null, t)))], { cls: 'stop' });
    if (v) { G.choosePath(this.save, region, v); this.keep(); sound.find(); toast(`Path chosen: ${PATHS[v].name}`); this.draw(); }
  },
  async edit(q) { this.afterEdit(await editQuestDialog(this, q)); },
  async afterEdit(v) {
    if (!v) return;
    const now = Date.now(), s = app.save;
    if (v.stop) {
      const q = s.quests.find(q => q.id === v.id); if (!q) return;
      const ok = await ask(close => [h('h2', null, 'Stop this quest?'), h('p', null, `"${q.title}" leaves your list. Everything you did stays in your log.`), h('div', { class: 'row' }, btn('Stop it', () => close(true), 'btn danger'), btn('Keep it', () => close(), 'btn main', { autofocus: true }))], { cls: 'stop' });
      if (!ok) return; G.dropQuest(app.save, v.id, now);
    } else {
      const q = v.id ? G.editQuest(s, v.id, v.save, now) : G.addQuest(s, v.save, now);
      if (q && !G.planned(q, app.day)) toast(`Saved. See you ${nextDay(q, app.day) === 'Tomorrow' ? 'tomorrow' : 'on ' + nextDay(q, app.day)}.`);
    }
    app.keep(); app.draw();
  },
  // For the moments when starting is the hard part.
  async stuck() {
    const s = this.save, left = G.questsOn(s, this.day).filter(q => !s.log[this.day]?.q[q.id]); let i = Math.floor(Math.random() * left.length);
    const pick = await ask(close => {
      const what = h('p', { class: 'just' }), draw = () => { what.textContent = left[i].tiny || left[i].title; }; draw();
      return [h('header', { class: 'cardtop' }, h('h2', null, 'Just this.'), btn(icon('close'), () => close(), 'round', { 'aria-label': 'Close' })), what, h('p', { class: 'fine' }, 'That is the whole job. You can stop right after.'), h('div', { class: 'row' }, left.length > 1 && btn('Another one', () => { i = (i + 1) % left.length; draw(); }, 'btn soft'), btn('Did it', () => close(left[i].id), 'btn main'))];
    }, { cls: 'stop' });
    if (pick) { const q = this.save.quests.find(q => q.id === pick); if (q) this.complete(pick, q.tiny ? 'tiny' : 'full', this.panel.querySelector(`.quest[data-id="${pick}"]`)); }
  },

  // ---- the weekly look back ----
  async review() {
    const s = this.save, plan = G.reviewReport(s, this.day), todo = {}, sizes = ['s', 'm', 'l'];
    plan.filter(p => p.hint === 'shrink').sort((a, b) => a.did / a.plan - b.did / b.plan).slice(2).forEach(p => { p.hint = 'keep'; }); // two suggestions at most
    const v = await ask(close => {
      const note = h('textarea', { rows: '2', maxlength: '240', placeholder: 'Mornings worked. Evenings did not.' });
      return [h('header', { class: 'cardtop' }, h('h2', null, 'Look back'), btn(icon('close'), () => close(), 'round', { 'aria-label': 'Close' })), h('p', null, 'Your last seven days. Change what did not fit.'),
        h('ul', { class: 'looklist' }, plan.map(({ q, plan: n, did, hint, days }) => {
          todo[q.id] = 'keep';
          return h('li', { class: 'a-' + q.area }, h('b', null, q.title), h('span', null, n ? `${did} of ${plural(n, 'day')}` : 'Not planned yet'), h('span', { class: 'dots7', 'aria-hidden': 'true' }, days.map(d => h('i', { class: d }))),
            hint !== 'keep' && h('small', null, hint === 'shrink' ? 'This may be too big for now.' : 'You did every one. Want it bigger? Keeping it is fine too.'),
            choices(`What to do with ${q.title} ${q.id}`, [['keep', 'Keep'], ['shrink', 'Smaller'], ['grow', 'Bigger'], ['stop', 'Stop']], 'keep', x => { todo[q.id] = x; }, 'four slim'));
        })), h('label', { class: 'field' }, h('span', { class: 'lab' }, 'What helped, or got in the way?'), note), h('div', { class: 'stickrow' }, btn('Done (+25 dew)', () => close({ note: note.value }), 'btn main wide'))];
    }, { cls: 'tall', outside: false });
    if (!v) return;
    G.finishReview(this.save, v.note, Date.now()); this.keep();
    for (const { q } of plan) { // a change of size needs new words too, so the quest opens for editing
      const live = this.save.quests.find(x => x.id === q.id); if (!live || live.gone) continue; const at = sizes.indexOf(live.size), what = todo[q.id];
      if (what === 'stop') { G.dropQuest(this.save, q.id, Date.now()); this.keep(); }
      if (what === 'shrink') await this.afterEdit(await editQuestDialog(this, { ...live, ...(at ? { size: sizes[at - 1] } : live.tiny ? { title: live.tiny, tiny: '' } : {}) }, 'Make it smaller'));
      if (what === 'grow') await this.afterEdit(await editQuestDialog(this, { ...live, size: sizes[Math.min(2, at + 1)] }, 'Make it bigger'));
    }
    sound.full(); this.draw(); toast('New week, same snail. +25 dew', { kind: 'good' });
  },

  // ---- shell ----
  item(k) {
    const s = this.save;
    if (!s.own.includes(k)) { if (!G.buy(s, k)) { toast(`You need ${(ITEMS[k].price - s.dew).toLocaleString('en')} more dew.`); return; } sound.find(); } else sound.tap();
    G.wear(s, k); this.keep(); this.world?.dress(s.wear); this.world?.cheer(); this.draw();
  },

  // ---- focus ----
  startFocus(minutes, quest) { G.startFocus(this.save, minutes, quest, Date.now()); this.keep(); store.set(SEEN, Date.now()); sound.bell(); this.awake(true); this.draw(true); },
  pauseFocus() { const f = this.save.focus; if (!f) return; f.pausedAt ? G.resumeFocus(this.save, Date.now()) : G.pauseFocus(this.save, Date.now()); store.set(SEEN, Date.now()); this.keep(); this.awake(!f.pausedAt); this.draw(); },
  stopFocus() { this.endFocus(); },
  endFocus() {
    const s = this.save, ev = G.endFocus(s, Date.now()), e = ev[0]; if (!e) return;
    this.keep(); this.quiet(); this.draw(true);
    if (!e.minutes) { toast('Less than a minute, so no steps this time.'); return; }
    this.world?.crawl(s.steps); this.world?.cheer(); sound.bell(); navigator.vibrate?.([30, 60, 30]);
    this.queue(async () => {
      const q = this.save.quests.find(q => q.id === e.questId && !q.gone && !this.save.log[this.day]?.q[q.id]);
      const tick = await ask(close => [h('h2', null, e.done ? 'The fog is gone.' : 'Good stretch.'), h('p', null, `${plural(e.minutes, 'minute')} on one thing. That gave ${s.name} ${plural(e.steps, 'step')} and you ${e.dew} dew.`), h('div', { class: 'row' }, q && btn(`Tick off "${q.title}"`, () => close(true), 'btn soft'), btn('Done', () => close(), 'btn main'))], { cls: 'stop' });
      await this.play(ev.slice(1));
      if (tick) { this.tab = 'today'; this.draw(true); this.complete(q.id, 'full', this.panel.querySelector(`.quest[data-id="${q.id}"]`)); }
    });
  },
  quiet() { this.awake(false); sound.wind(false); document.title = this.title; this.rang = false; }, // after a session, however it ended
  // Coming back after being away: the player knows best what happened. SEEN stands still until the answer,
  // so a second absence while the question is open counts too.
  async back() {
    const f = this.save.focus, seen = Number(store.get(SEEN)) || Date.now();
    if (this.asking) return;
    if (!f || f.pausedAt || Date.now() - seen < 45e3) { store.set(SEEN, Date.now()); return; }
    this.asking = true;
    const drift = await ask(close => [h('h2', null, 'Welcome back.'), h('p', null, `You were away from this page for ${plural(Math.max(1, Math.round((Date.now() - seen) / 6e4)), 'minute')}. Were you still on your task?`), h('div', { class: 'row' }, btn('Not really', () => close(true), 'btn soft'), btn('Yes', () => close(false), 'btn main'))], { cls: 'stop', dismiss: false });
    if (this.save.focus?.start === f.start && drift) { G.driftFocus(this.save, Date.now() - seen); toast('OK. Those minutes are not counted.'); this.keep(); }
    store.set(SEEN, Date.now()); this.asking = false; this.draw(); this.second();
  },
  async awake(on) { try { if (on && document.visibilityState === 'visible') this.lock = await navigator.wakeLock?.request('screen'); else { await this.lock?.release(); this.lock = null; } } catch { /* the screen may sleep, the clock still runs */ } },
  second() {
    const f = this.save.focus, now = Date.now(), here = document.visibilityState === 'visible';
    if (this.hadFocus && !f) this.quiet();
    this.hadFocus = !!f;
    if (f && !this.asking && here && !f.pausedAt && now - (Number(store.get(SEEN)) || now) > 45e3) this.back(); // the device slept with the page open
    if (f && !this.asking) {
      const left = G.focusLeft(f, now); if (here && now - (Number(store.get(SEEN)) || 0) > 9e3) store.set(SEEN, now);
      if (this.timeEl) this.timeEl.textContent = clock(left);
      document.title = left > 0 ? `${clock(left)} | Pelan` : 'Time is up | Pelan'; this.mist();
      if (left <= 0) { if (here) this.endFocus(); else if (!this.rang) { this.rang = true; sound.bell(); } }
    }
    if (this.view === 'app' && G.dayKey(now, this.save.startHour) !== this.day && !document.querySelector('dialog')) this.draw();
    document.documentElement.dataset.night = String(this.hour() >= 19 || this.hour() < 5.5);
  },
  hour() { const d = new Date(); return d.getHours() + d.getMinutes() / 60; },

  // ---- log ----
  set(k, v) { const s = this.save; if (k === 'name') v = G.cleanText(v, 14) || s.name; if (k === 'startHour') G.setStartHour(s, v, Date.now()); else s[k] = v; this.keep(); if (k === 'sound') { sound.set(v); if (v) sound.tick(2); } this.stage(); this.hud.replaceChildren(...hud(this)); },
  exportSave() { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(this.save)], { type: 'application/json' })), download: `pelan-${this.day}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Copy saved to your downloads.'); },
  importSave() {
    const f = h('input', { type: 'file', accept: 'application/json,.json' });
    f.onchange = async () => {
      const got = G.readSave(await f.files[0]?.text(), Date.now()); if (!got) { toast('That file is not a Pelan save.'); return; }
      const ok = await ask(close => [h('h2', null, 'Load this climb?'), h('p', null, `${got.name} is at ${got.steps.toLocaleString('en')} steps on mountain ${got.mountain}. It replaces what is here now.`), h('div', { class: 'row' }, btn('Cancel', () => close(), 'btn soft'), btn('Load it', () => close(true), 'btn main'))], { cls: 'stop' });
      if (!ok) return;
      const old = this.save; got.ready = true; this.save = got;
      try { this.sync(true); this.draw(true); this.keep(); } catch (e) { console.error(e); this.save = old; this.sync(true); this.draw(true); toast('That file is damaged. Nothing was changed.'); }
    };
    f.click();
  },
  async reset() { const ok = await ask(close => [h('h2', null, 'Start over?'), h('p', null, `This deletes ${this.save.name}, every quest and the whole climb from this browser. You cannot undo this.`), h('div', { class: 'row' }, btn('Delete everything', () => close(true), 'btn danger'), btn('Keep it', () => close(), 'btn main'))], { cls: 'stop' }); if (ok) { store.del(KEY); this.save = G.newSave(Date.now()); this.sync(true); this.showIntro(false); } },
  async nextMountain() { if (!G.nextMountain(this.save)) return; this.keep(); this.sync(true); this.tab = 'today'; this.draw(true); toast('A new mountain. Same snail, same shell.', { kind: 'good' }); },
  async postcard() {
    if (!this.world) return;
    const s = this.save, t = G.totals(s), W = 1080, H = 1350, c = this.world.capture(W, H), g = c.getContext('2d'); await document.fonts.ready;
    const shade = g.createLinearGradient(0, H * 0.7, 0, H); shade.addColorStop(0, 'rgba(18,24,58,0)'); shade.addColorStop(1, 'rgba(18,24,58,.78)'); g.fillStyle = shade; g.fillRect(0, H * 0.7, W, H * 0.3);
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.font = '84px "Bagel Fat One"'; g.fillText(G.regionAt(s.steps).name, 64, H - 150, W - 128); g.font = '600 36px "Atkinson Next"'; g.fillText(`${s.name}, ${s.steps.toLocaleString('en')} steps up. ${plural(t.days, 'day')} of small things.`, 66, H - 86, W - 132); g.font = '40px "Bagel Fat One"'; g.textAlign = 'right'; g.fillText('Pelan', W - 60, 92);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)), url = URL.createObjectURL(blob), file = new File([blob], `pelan-${this.day}.jpg`, { type: 'image/jpeg' });
    await ask(close => [h('h2', null, 'Postcard'), h('img', { class: 'postcard', src: url, alt: `${s.name} the snail in ${G.regionAt(s.steps).name}` }), h('div', { class: 'row' }, navigator.canShare?.({ files: [file] }) && btn('Share', () => navigator.share({ files: [file] }).catch(() => {}), 'btn soft'), h('a', { class: 'btn main', href: url, download: file.name }, 'Save picture'), btn('Close', () => close(), 'btn quiet'))], { cls: 'stop' });
    URL.revokeObjectURL(url);
  },

  // ---- first run ----
  showIntro(back = this.save.ready) { this.view = 'intro'; root.className = 'introview'; root.dataset.tab = ''; const el = intro(this, { back }); root.replaceChildren(el); this.world?.tour(0); this.stage(); this.fit(); el.focus({ preventScroll: true }); },
  begin() {
    const kept = G.readSave(store.get(KEY), Date.now()); if (kept?.ready) this.save = kept; // another tab may have moved on
    if (this.save.ready) { this.tab = 'today'; this.world?.place(this.save.steps); this.draw(true); return; }
    this.view = 'welcome'; root.className = 'app welcome'; this.world?.place(0); this.panel = h('main', { class: 'panel' }, h('div', { class: 'body' }, welcome(this))); root.replaceChildren(this.panel); this.stage(); this.fit();
  },
  async finishWelcome({ name, shell: id, quests }) {
    if (G.readSave(store.get(KEY), Date.now())?.ready) { this.begin(); toast('You already started in another tab. Here is that climb.'); return; }
    const s = this.save, now = Date.now(); s.name = name; s.wear.shell = id; this.world?.dress(s.wear); s.created = now; for (const q of quests) G.addQuest(s, q, now); s.ready = true; this.keep(); this.tab = 'today'; this.draw(true); this.world?.cheer();
    await wait(500); await this.breath();
  },
  // The first reward comes from doing one real thing, right now.
  async breath() {
    const ok = await ask(close => {
      const ring = h('div', { class: 'breath' }, h('i'), h('span', { role: 'status' }, 'Ready?')), word = ring.querySelector('span'), go = btn('Start', async () => {
        if (ring.classList.contains('go')) return; go.setAttribute('aria-disabled', 'true'); ring.classList.add('go'); for (const [t, ms] of [['Breathe in', 4000], ['And out', 6000]]) { word.textContent = t; ring.dataset.now = t; await wait(ms); }
        word.textContent = 'Good.'; sound.tiny(); await wait(700); close(true);
      }, 'btn main');
      return [h('h2', null, 'One small thing, now'), h('p', null, `Take one slow breath with ${this.save.name}. Ten seconds.`), ring, h('div', { class: 'row' }, btn('Skip', () => close(), 'btn quiet'), go)];
    }, { cls: 'stop', outside: false });
    if (!ok) return;
    const ev = G.gift(this.save, 40, Date.now()); this.keep(); this.world?.crawl(this.save.steps); this.world?.cheer(); this.float('+40'); toast('+40 steps to get you started', { kind: 'good' }); this.draw(); await this.play(ev);
  },

  sync(jump) { const w = this.world, s = this.save; sound.set(s.sound); if (!w) return; w.dress(s.wear); w.setRings(G.rings(s.total).n); jump ? w.place(s.steps) : w.crawl(s.steps); },
  turn(way) { if (this.world) { this.world.touch(); this.world.spin += way * 0.7; this.world.spinV = 0; } },
  // Pins on the mountain are a shortcut for touch and mouse. The Climb screen lists the same stops as buttons.
  pins() {
    const box = $('pins'), w = this.world, s = this.save; if (box.hidden) return;
    if (box.dataset.for !== `${s.mountain}:${s.steps}:${s.name}`) {
      box.dataset.for = `${s.mountain}:${s.steps}:${s.name}`; const n = G.nextStop(s);
      box.replaceChildren(...STOPS.filter(x => (reached(s, x) && x.kind !== 'gate') || x === n).map(x => reached(s, x) ? btn('', () => this.stop(x, 0, false), 'pin', { tabindex: '-1', 'data-id': x.id, 'aria-label': x.name, title: x.name }) : h('span', { class: 'pin next', 'data-id': x.id }, '?')), h('span', { class: 'you' }, s.name));
    }
    for (const p of box.children) { const at = p.dataset.id ? w.pin(p.dataset.id, 1.5) : w.snailPin(1.7); p.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`; p.classList.toggle('off', !at.front); }
  },
};

// Something in the save could not be shown. Offer the file and a fresh start instead of a blank page.
function rescue(e) {
  console.error(e); $('veil')?.remove(); root.className = 'app welcome'; const raw = store.get(KEY) || '';
  root.replaceChildren(h('main', { class: 'panel' }, h('div', { class: 'body' }, h('h1', null, 'The snail is stuck'), h('p', null, 'Pelan could not read your saved climb. Save the file first, then start over.'),
    h('a', { class: 'btn soft', href: URL.createObjectURL(new Blob([raw], { type: 'application/json' })), download: 'pelan-damaged.json' }, 'Save the file'), btn('Start over', () => { store.set(KEY + '.old', raw); store.del(KEY); location.reload(); }, 'btn main'))));
}

async function boot() {
  app.title = document.title; app.hadFocus = !!app.save.focus; sound.set(app.save.sound);
  document.documentElement.dataset.night = String(app.hour() >= 19 || app.hour() < 5.5);
  const raw = store.get(KEY);
  if (raw && !G.readSave(raw, Date.now())) { store.set(KEY + '.old', raw); toast('Your saved climb could not be read. A copy is kept in this browser.', { ms: 9000 }); }
  if (app.save.focus) app.tab = 'focus'; // straight back to a running timer
  try { if (app.save.ready) app.draw(true); else app.showIntro(); } catch (e) { rescue(e); return; }
  await document.fonts.load('20px "Bagel Fat One"').catch(() => {});
  try {
    const { World } = await import('./world/index.js');
    app.world = await World.open($('view'), { calm: app.calm }); app.world.onrestore = () => { app.pics.clear(); if (app.view === 'app') app.draw(); }; app.sync(true); app.world.onframe = () => app.pins(); app.stage(); app.fit(); app.world.jump = true; app.world.start();
    try { sessionStorage.removeItem('pelan.tries'); } catch { /* nothing was counted */ }
  } catch (e) {
    // A lost file is worth another try, unless someone is in the middle of something. No 3D on this device is not.
    if (/import|module|fetch/i.test(e?.message) && app.view !== 'welcome' && !document.querySelector('dialog') && window.tryAgain?.()) return;
    console.warn('The 3D view could not start.', e); app.world = null; document.documentElement.classList.add('flat'); }
  root.querySelector('.intro')?.dispatchEvent(new Event('scroll')); if (app.view === 'app') app.draw();
  if (app.save.focus && !app.save.focus.pausedAt) app.awake(true);
  requestAnimationFrame(() => requestAnimationFrame(() => { $('veil').classList.add('out'); setTimeout(() => $('veil').remove(), 700); }));
  app.back(); setInterval(() => app.second(), 1000); app.second();
  document.addEventListener('visibilitychange', () => { const on = document.visibilityState === 'visible'; if (app.world) { app.world.running = on; app.world.last = 0; } if (on) { app.back(); app.second(); if (app.save.focus && !app.save.focus.pausedAt) app.awake(true); } else if (app.save.focus) store.set(SEEN, Date.now()); });
  // The same climb open in another tab: always follow the newest save.
  addEventListener('storage', e => {
    if (e.key !== KEY && e.key !== null) return;
    const s = G.readSave(e.newValue, Date.now());
    if (!s?.ready) { if (e.newValue === null && app.save.ready) { app.save = G.newSave(Date.now()); document.querySelectorAll('dialog').forEach(d => d.close()); app.sync(true); app.showIntro(false); } return; }
    app.save = s; app.sync(); if (app.view === 'welcome') app.begin(); else if (app.view === 'app') { if (document.querySelector('dialog')) app.stale = true; else app.draw(); }
  });
  document.addEventListener('windowclosed', () => { if (app.stale && app.view === 'app') { app.stale = false; app.draw(); } });
  addEventListener('resize', () => app.fit()); reduce.addEventListener?.('change', () => app.stage());
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (/[?&]dev\b/.test(location.search)) window.pelan = { app, G };
}
boot();
