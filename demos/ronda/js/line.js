// The open line. During a night they talk: to Post, to each other, past each other. One bubble at a time, over whoever speaks.
// Things that happen come first, chatter fills the quiet, and a conversation waits while a slip is open.
import { WATCH, FRIENDS, RIVALS } from './crew.js';
import { VOICE, TALK } from './voices.js';

const nameOf = id => WATCH.find(m => m.id === id)?.name || '';
const pairKey = (a, b) => [a, b].sort().join('+');
const has = (list, a, b) => list.some(p => p.includes(a) && p.includes(b));

export function createLine({ box, seat, inline = () => null, alone = () => true, tell, voice = () => {}, reduced }) {
  let queue = [], now = null, left = 0, quiet = 5, here = [], n = 1, spoken = new Set(), lastBy = {}, talks = 0, gone = [], night = null;
  const usedLines = new Map();
  const holdFor = t => Math.max(1.7, 0.95 + t.length * 0.05) * (reduced ? 1.3 : 1);
  function pick(id, kind) { // never the same line twice in a row
    // Payung has two voices: shut on lines 1, 3, 5 and open on 2, 4, 6
    const half = id === 'payung' && typeof kind === 'string' && !['alone', 'refuse', 'plea', 'pleaDown', 'last', 'stays', 'arrive', 'price'].includes(kind) ? (alone(id) ? 0 : 1) : -1;
    const v = VOICE[id]; if (!v) return '';
    const list = Array.isArray(kind) ? v[kind[0]]?.[kind[1]] : v[kind]; if (!list) return ''; if (typeof list === 'string') return list;
    const key = `${id}:${kind}`, was = usedLines.get(key) || []; const all = list.map((_, i) => i).filter(i => half < 0 || i % 2 === half); let fresh = all.filter(i => !was.includes(i)); if (!fresh.length) { fresh = all.filter(i => i !== was.at(-1)); was.length = 0; if (!fresh.length) fresh = all.length ? all : [0]; }
    const i = fresh[Math.floor(Math.random() * fresh.length)]; usedLines.set(key, [...was, i]); return list[i];
  }
  function show(item) {
    voice(item ? item.who : null, item?.text);
    const q = inline((item || now)?.who); now = item; if (!item) { box.hidden = true; if (q) q.hidden = true; document.querySelectorAll('.quip:not([hidden])').forEach(x => { x.hidden = true; }); return; }
    left = holdFor(item.text); if (q) { q.hidden = false; q.replaceChildren(); const b = document.createElement('b'); b.textContent = nameOf(item.who); q.append(b, ` ${item.text}`); box.hidden = true; tell(`${nameOf(item.who)}: ${item.text}`); return; } box.replaceChildren(); box.hidden = false; box.classList.toggle('chat', !!item.talk);
    const b = document.createElement('b'), t = document.createElement('span'); b.textContent = nameOf(item.who); t.textContent = item.text; box.append(b, t); place(item.who);
    if (!item.talk) tell(`${nameOf(item.who)}: ${item.text}`);
  }
  function place(id) {
    const s = seat(id); if (!s) return; const r = s.getBoundingClientRect(), w = Math.min(300, innerWidth - 20);
    box.style.maxWidth = `${w}px`; const bw = Math.min(w, box.offsetWidth || w), x = Math.max(10, Math.min(innerWidth - bw - 10, r.left + r.width / 2 - bw / 2));
    box.style.left = `${x}px`; box.style.bottom = `${Math.max(8, innerHeight - Math.min(r.top, s.parentNode.getBoundingClientRect().top + 14) - 6)}px`; box.style.setProperty('--tip', `${Math.max(16, Math.min(bw - 16, r.left + r.width / 2 - x))}px`);
  }
  const alive = id => here.includes(id) && !gone.includes(id);
  function nextTalk() {
    const bad = night ? night.calls.filter(c => c.status === 'missed' || (c.status === 'done' && c.outcome === 'bad')).length : 0, ok = night ? night.calls.filter(c => c.status === 'done' && c.outcome === 'ok').length : 0;
    const fits = TALK.filter(t => !spoken.has(t.id) && n >= t.min && n <= (t.max ?? 99) && t.who.every(alive) && t.who.every(id => night.crew.find(m => m.id === id)?.state !== 'down') && (!t.needs
      || ((!t.needs.gone || gone.includes(t.needs.gone)) && (!t.needs.hurt || night.crew.find(m => m.id === t.needs.hurt)?.hurt) && (!t.needs.late || night.t > night.length * 0.6) && (!t.needs.badNight || (bad >= 3 && bad > ok)) && (!t.needs.goodNight || (ok >= 5 && ok > bad * 3)))));
    if (!fits.length) return false;
    // what only fits right now, and what is nearly out of date, goes first
    const w = fits.map(t => (t.needs ? 4 : 1) * (t.max === n ? 2 : 1) * (t.min === n ? 1.6 : 1)); let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while (i < fits.length - 1 && (r -= w[i]) > 0) i++;
    spoken.add(fits[i].id); talks++; queue.push(...fits[i].lines.map(l => ({ ...l, talk: true }))); return true;
  }
  return {
    pick,
    knows: (a, b) => !!VOICE[a]?.with?.[b],
    // kind: a key of VOICE, or ['with', id]. live: may be heard while a slip or a result is open
    say(id, kind, { live = false, chance = 1 } = {}) {
      if (!id || gone.includes(id) || Math.random() > chance) return; const text = pick(id, kind); if (!text) return;
      const t = performance.now(); if (live && kind !== 'down' && lastBy.any && t - lastBy.any < 1400) return; lastBy.any = t;
      queue = queue.filter(q => q.talk && !live); if (now?.talk || live) show(null); queue.unshift({ who: id, text, live });
    },
    cut(all) { if (now && (all || !now.live)) show(null); queue = queue.filter(q => q.talk); },
    busy: () => !!now || queue.length > 0,
    tick(dt, { talk, n: k, night: N }) {
      n = k; night = N; if (!N) { if (now) show(null); return; }
      if (now) { left -= dt; if (left <= 0 || (!talk && !now.live)) { if (!talk && !now.live && now.talk) queue.unshift(now); const end = now.end; show(null); quiet = end ? 7 + Math.random() * 7 : 0.35; } return; }
      if (quiet > 0) { quiet -= dt; return; }
      const i = queue.findIndex(q => talk || q.live); if (i >= 0) { const [q] = queue.splice(i, 1); if (alive(q.who)) show(q); return; }
      if (talk && !N.over) { nextTalk(); quiet = queue.length ? 0 : 6; if (queue.length) { const last = queue.at(-1); last.end = true; } }
    },
    start({ save, crew }) { queue = []; show(null); quiet = 3.5; talks = 0; usedLines.clear(); spoken = new Set(save.told?.talk || []); here = crew.map(m => m.id); gone = WATCH.map(m => m.id).filter(id => save.crew[id]?.still);
      if (gone.length && !save.told?.grief) { // the first night without somebody, those who minded most say so
        const g = gone[0], f = FRIENDS.find(p => p.includes(g))?.find(x => x !== g), rest = here.filter(x => x !== f && x !== g).sort(() => Math.random() - 0.5);
        const who = [f, ...rest].filter(x => x && VOICE[x]?.grief?.[g]).slice(0, 3); queue.push(...who.map((x, i) => ({ who: x, text: pick(x, ['grief', g]), talk: true, end: i === who.length - 1 }))); save.told = { ...save.told, grief: true };
      }
    },
    clear() { queue = []; show(null); }, used: () => [...spoken],
    bond(save, N, a, b) { // 0 not yet, 1 to 3
      const jobs = (N?.bonds || save.bonds || {})[pairKey(a, b)] || 0; if (has(FRIENDS, a, b)) return jobs >= 6 ? 3 : jobs >= 3 ? 2 : 1; if (has(RIVALS, a, b)) return jobs >= 5 ? 1 : 0; return 0;
    },
    get said() { return talks; },
  };
}
