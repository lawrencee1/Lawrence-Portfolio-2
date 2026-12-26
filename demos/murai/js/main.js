// Joins the rules, the picture and the three screens. The only file that uses storage.
import * as R from './state.js'
import { createScene } from './scene.js'
import { h, ask, toast, copy, SOUND } from './ui.js'

const KEY = 'murai.goal.v2', $ = id => document.getElementById(id), now = () => Date.now(), panel = $('panel'), tags = $('tags')
let goals, S, scene, view = 'tree', looking = null, won = 0, savedOK = true, note = ''
const goalOf = id => goals.find(g => g.id === id), current = () => goalOf(S.goal), ids = () => goals.map(g => g.id)
const sound = k => { if (S.sound) try { SOUND[k]() } catch { /* no audio here */ } }
function load() { try { const raw = localStorage.getItem(KEY); return raw && R.readSave(raw, ids(), now()) } catch { return null } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); savedOK = true } catch { if (savedOK) toast('This browser is not letting Murai save, so your place on the branch will be lost when you close the page.'); savedOK = false } }

const link = (url, text, cls = '') => h('a' + cls, { href: url, target: '_blank', rel: 'noopener noreferrer' }, text, h('span.sr', {}, ' (opens a new tab)'))
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`

function draw(focus = true) {
  panel.replaceChildren({ tree: viewTree, life: viewLife, road: viewRoad }[view]()); panel.scrollTop = 0; panel.dataset.view = view
  const marks = Object.fromEntries(goals.filter(g => R.count(S, g.id)).map(g => [g.id, R.count(S, g.id)]))
  scene.show(view, { goal: view === 'tree' ? null : view === 'life' ? looking : S.goal, count: R.count(S), of: R.STEPS, marks }); tags.hidden = view !== 'tree'; placeTags()
  if (focus) { const el = panel.querySelector('h1'); el.tabIndex = -1; el.focus({ preventScroll: true }) }
  document.title = view === 'road' ? `${plural(R.STEPS - R.count(S), 'step')} to ${current().name} | Murai` : 'Murai | Where do you want to end up?'
}
let deep = false // whether the phone's Back button has somewhere to go inside the page
function go(v, id) {
  view = v; if (id) looking = id; if (v !== 'road') won = 0; $('toasts').replaceChildren(); draw()
  if (v !== 'tree' && !deep) { deep = true; history.pushState({ murai: 1 }, '') } else if (v === 'tree' && deep) { deep = false; history.back() }
}
addEventListener('popstate', () => { if (!deep || !goals) return; deep = false; if (view !== 'tree') { view = 'tree'; won = 0; draw() } })

// ---- 1. the tree ----
function viewTree() {
  return h('section', {}, h('h1.hero', {}, 'Where do you want to end up?'), h('p.lead', {}, 'You can edit video and build websites. Six lives start there. Step into one.'),
    h('.goals', {}, goals.map(g => { const n = R.count(S, g.id), on = S.goal === g.id && n > 0; return h('button.goal' + (on ? '.on' : ''), { onclick: () => on && n < R.STEPS ? go('road') : go('life', g.id), onpointerenter: () => { scene.hover = g.id }, onpointerleave: () => { scene.hover = null }, onfocus: () => { scene.hover = g.id }, onblur: () => { scene.hover = null } },
      h('b', {}, g.name), h('span', {}, n >= R.STEPS ? 'You are here' : on ? `You are on your way, ${plural(R.STEPS - n, 'step')} to go` : `$3,000 a month is ${g.money.month}`)) })), foot())
}
const foot = () => h('p.foot', {}, h('button.link', { onclick: about }, 'About the money and this page'))

// ---- 2. one life ----
function viewLife() {
  const g = goalOf(looking), n = R.count(S, g.id), here = n >= R.STEPS
  return h('section', {}, h('button.link.back', { onclick: () => go('tree') }, 'All six'), h('h1.hero', {}, here ? 'You are here.' : g.name), h('p.lead', {}, g.line),
    h('.money', {}, h('strong', {}, '$3,000 a month'), h('span', {}, `is ${g.money.month}. `), h('small', {}, `Freelancers ask ${g.money.price} ${g.money.per}. `, link(g.money.url, g.money.src))),
    h('ul.life', {}, g.life.map(x => h('li', {}, x))),
    here ? h('.row', {}, h('button.main', { onclick: () => { R.start(S, g.id, now()); R.again(S); save(); go('road') } }, 'Find the next client'), h('button.plain', { onclick: () => go('tree') }, 'Pick another leaf'))
      : [h('p.small', {}, n ? `You are ${plural(n, 'step')} in. ${R.STEPS - n} to go.` : `16 small steps. The first one takes ${plural(g.stops[0].steps[0].m, 'minute')}, and I tell you exactly what to do.`), foot(), h('.stay', {}, h('button.main.wide', { onclick: () => begin(g) }, n ? 'Keep going' : 'Take me there'))], here && foot())
}
async function begin(g) {
  const other = R.busyWith(S, g.id)
  if (other) {
    const o = goalOf(other), a = await ask({ title: `You are on your way to ${o.name}`, body: h('p', {}, `${plural(R.count(S), 'step')} done, ${R.STEPS - R.count(S)} to go. This leaf will still be here when you arrive.`), buttons: [['stay', 'Stay on my branch'], ['go', 'Change branch', 'plain']] })
    if (a.value === 'stay') return go('road'); if (a.value !== 'go') return
  }
  R.start(S, g.id, now()); save(); sound('chatter'); go('road')
}

// ---- 3. the branch: one step, and the place it leads to ----
function viewRoad() {
  const g = current(), n = R.count(S)
  if (won) return viewLantern(g)
  const s = R.stepOf(g, n), left = R.STEPS - n
  return h('section', {}, h('p.to', {}, h('button.link', { onclick: () => go('life', g.id) }, g.name), h('span', {}, `${left} to go`)),
    note && h('p.hello', {}, note), h('h1', {}, s.q), h('p.how', {}, s.h),
    s.copy && h('.words', {}, h('p', {}, ...s.copy.split(/(\[[^\]]+\])/).map(x => x.startsWith('[') ? h('mark', {}, x.slice(1, -1)) : x)), h('.row', {}, h('button.plain', { onclick: async e => { const b = e.currentTarget, ok = await copy(s.copy); b.textContent = ok ? 'Copied' : 'Select it by hand'; setTimeout(() => { b.textContent = 'Copy the words' }, 2200) } }, 'Copy the words'), s.open && link(s.open[1], s.open[0], '.button.plain'))),
    s.open && !s.copy && link(s.open[1], s.open[0], '.button.plain'),
    h('p.small', {}, `About ${plural(s.m, 'minute')}. ${s.left === 1 ? `This one lights the lantern: ${s.stopName.toLowerCase()}.` : `${s.left} steps to the next lantern: ${s.stopName.toLowerCase()}.`}`),
    h('p.foot', {}, n > 0 && h('button.link', { onclick: () => { R.back(S); save(); draw() } }, 'Go one step back'), h('button.link', { onclick: () => go('tree') }, 'All six')),
    h('.stay', {}, h('button.main.wide', { onclick: done }, s.yes || 'Done')))
}
function done() {
  if (scene.flying) return
  const r = R.advance(S, now()); if (!r) return
  note = ''; save(); sound(r.stop ? 'round' : 'knock'); won = r.stop; draw()
  if (r.end) setTimeout(() => { if (view === 'road' && R.arrived(S)) go('life', S.goal) }, scene.still ? 300 : 2300)
}
function viewLantern(g) {
  const p = g.stops[won - 1], next = g.stops[won]
  if (!next) return h('section', {}, h('p.to', {}, g.name), h('h1.hero', {}, 'Look up.'), h('p.lead', {}, p.won))
  return h('section', {}, h('p.to', {}, h('span', {}, g.name), h('span', {}, `Lantern ${won} of ${R.STOPS}`)), h('h1.hero', {}, p.won), h('p.lead', {}, `Next: ${next.name.toLowerCase()}. Four steps.`),
    h('button.main.wide', { onclick: () => { won = 0; draw() } }, 'Show me the next step'), h('p.small', {}, 'Or stop here for today. The bird keeps your place.'))
}

// ---- about ----
async function about() {
  const p = (...x) => h('p', {}, ...x)
  const a = await ask({ wide: true, title: 'About the money and this page', body: [
    p('The prices are what freelancers ask for, from guides written in 2026. Most of those guides are by companies that sell this work. I found them through search in December 2026. They are not a promise: it depends on where you live, how good the work gets and how many people you write to.'),
    h('ul', {}, goals.map(g => h('li', {}, `${g.name}: ${g.money.price} ${g.money.per}. `, link(g.money.url, g.money.src)))),
    p('Why the life and the next step share one screen: people who only dream about a goal tend to do less for it. In one study, graduates who daydreamed most about the perfect job sent fewer applications and got fewer offers. ', link('https://www.psy.uni-hamburg.de/arbeitsbereiche/paedagogische-psychologie-und-motivation/personen/oettingen-gabriele/dokumente/oettingen-mayer-2002.pdf', 'Oettingen and Mayer, 2002'), '. Seeing the goal and what stands in front of it, with a plan, helped across 21 studies. ', link('https://www.frontiersin.org/articles/10.3389/fpsyg.2021.565202/full', 'Wang and others, 2021')),
    p('Your place is saved in this browser only. Nothing is sent anywhere. The buttons open other companies’ sites, and their free plans can change.'),
    p('Letters: Truculenta by Omnibus-Type and Commissioner by Kostas Bartsokas, SIL Open Font License.')],
  buttons: [['', 'Close', 'main'], ['sound', S.sound ? 'Turn sound off' : 'Turn sound on', 'plain'], ['over', 'Start over', 'link']] })
  if (a.value === 'sound') { S.sound = !S.sound; save(); sound('chatter'); toast(S.sound ? 'Sound is on.' : 'Sound is off.') }
  if (a.value === 'over') { const b = await ask({ title: 'Start over?', body: p('The bird flies back to the start of every branch.'), buttons: [['', 'Keep my place'], ['yes', 'Start over', 'plain']] }); if (b.value === 'yes') { S = R.fresh(now()); note = ''; save(); go('tree') } }
}

// ---- names on the picture ----
function placeTags() { if (!tags.hidden) [...tags.children].forEach((el, i) => { const [x, y] = scene.toScreen(...scene.spot(i)); el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)` }) }

async function boot() {
  goals = await fetch('data/goals.json').then(r => { if (!r.ok) throw new Error('goals'); return r.json() })
  S = load() || R.fresh(now())
  scene = createScene($('view'), { goals, onGoal: id => S.goal === id && R.count(S) > 0 && !R.arrived(S) ? go('road') : go('life', id), onHover: id => { for (const el of tags.children) el.classList.toggle('lit', el.dataset.id === id) } })
  tags.replaceChildren(...goals.map(g => h('span.tag', { 'data-id': g.id }, g.name, h('small', {}, `$3,000 is ${g.money.month.replace(/ at .*/, '')}`)))); new ResizeObserver(placeTags).observe($('scene'))
  await document.fonts?.load("750 24px Truculenta").catch(() => {})
  if (S.goal && R.count(S) > 0 && !R.arrived(S)) { view = 'road'; if (now() - S.at > 36 * 36e5) note = `Welcome back. You are ${plural(R.count(S), 'step')} closer than when you started.`; deep = true; history.pushState({ murai: 1 }, '') }
  draw(false); try { sessionStorage.removeItem('murai.tries') } catch { /* private window */ }
  $('veil').classList.add('out'); setTimeout(() => $('veil').remove(), 700)
  addEventListener('storage', e => { if (e.key === KEY && e.newValue) { const s = R.readSave(e.newValue, ids(), now()); if (s) { S = s; won = 0; if (view === 'road' && !S.goal) view = 'tree'; draw(false) } } })
  if (new URLSearchParams(location.search).has('dev')) window.murai = { get S() { return S }, set S(v) { S = v; save(); draw() }, R, scene, go, goals }
}
boot().catch(e => { console.error(e); window.lost() })
