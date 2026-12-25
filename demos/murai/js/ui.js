// Small page helpers: building elements, icons, dialogs, short sounds.
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div')
  if (cls.length) el.className = cls.join(' ')
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k === 'style') el.style.cssText = v
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...kids.flat(3).filter(k => k != null && k !== false && k !== ''))
  return el
}
const PATHS = {
  twig: 'M4 19C9 17 15 10 20 4M11 13.500L8 9M14 10.500L19 11',
  tree: 'M12 21V11M12 15L7 11M12 13L16 9M12 3C7 3 4 6 4 9.500S7 15 9 15M12 3C17 3 20 6 20 9.500S17 15 15 15',
  tin: 'M5 10V20H19V10M4 6.500L20 5V9L4 10ZM12 12.500L13 14.500L15 15L13 15.700L12 17.700L11 15.700L9 15L11 14.500Z',
  egg: 'M12 3.500C15.500 3.500 18.500 9 18.500 13.500S15.500 20.500 12 20.500S5.500 18 5.500 13.500S8.500 3.500 12 3.500ZM8.500 13L10.500 11L12.500 13L15 10.800',
  search: 'M10.500 4A6.500 6.500 0 1 0 10.500 17A6.500 6.500 0 1 0 10.500 4M15.500 15.500L20.500 20.500',
}
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path')
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[name]); s.append(p); return s
}

/** A dialog that gives back the value of the button pressed, and what was typed. */
export function ask({ title, body = [], buttons, wide }) {
  return new Promise(resolve => {
    const from = document.activeElement
    const d = h(wide ? 'dialog.wide' : 'dialog', { 'aria-labelledby': 'dt' }, h('form', { method: 'dialog' }, h('h2', { id: 'dt' }, title), body, h('.row', {}, buttons.map(([value, text, kind], i) => h('button.' + (kind || (i ? 'plain' : 'main')), { value, formNoValidate: !value }, text)))))
    d.addEventListener('close', () => { const data = Object.fromEntries(new FormData(d.firstChild)); d.remove(); if (from?.isConnected) from.focus(); resolve({ value: d.returnValue, data }) })
    // Close only on a press that both starts and ends outside, and not on the second half of a double click.
    const born = performance.now(), outside = e => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom }
    let started = false
    d.addEventListener('pointerdown', e => { started = e.target === d && outside(e) })
    d.addEventListener('click', e => { if (started && e.target === d && outside(e) && performance.now() - born > 400) d.close('') })
    document.body.append(d); d.returnValue = ''; d.showModal()
    const field = d.querySelector('input:not([type=radio])'), start = field || (d.querySelector('textarea, [type=radio]') ? d.querySelector('h2') : d.querySelector('button.main')); if (start?.tagName === 'H2') start.tabIndex = -1; start?.focus({ preventScroll: true })
  })
}
export function toast(text, action) {
  const box = document.getElementById('toasts'), el = h('p.toast', {}, h('span', {}, text), action && h('button', { onclick: () => { action[1](); el.remove() } }, action[0]))
  while (box.children.length > 1) box.firstChild.remove()
  box.append(el); setTimeout(() => el.remove(), action ? 9000 : 5200)
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true } catch {
    const t = h('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; (document.querySelector('dialog[open]') || document.body).append(t); t.select(); let ok = false; try { ok = document.execCommand('copy') } catch { /* no clipboard here */ } t.remove(); return ok
  }
}

// ---- sounds, made on the spot ----
let ac = null
function out() { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac }
const env = (g, t, peak, len) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len) }
function note(f, at, len, type = 'sine', peak = .12) { const a = out(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); env(g, t, peak, len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .05); return o }
function burst(f, at, len, q = 6, peak = .22) {
  const a = out(), t = a.currentTime + at, b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const s = a.createBufferSource(), p = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; env(g, t, peak, len); s.connect(p).connect(g).connect(a.destination); s.start(t)
}
export const SOUND = {
  chatter() { for (let i = 0; i < 6; i++) burst(2300 + (i % 2) * 420, i * .062, .05, 3.5, .3) }, // the rattle a magpie makes
  knock() { note(310, 0, .09, 'triangle', .3); burst(900, 0, .05, 2, .22); note(240, .07, .07, 'triangle', .12) },
  tin() { note(1960, 0, .5, 'sine', .05); note(2940, .02, .4, 'sine', .035); burst(3200, 0, .04, 5, .12) },
  round() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * .11, .5, 'triangle', .11)) },
  bell() { note(784, 0, 1.4, 'sine', .14); note(1176, .02, 1.1, 'sine', .06); note(784, .5, 1.4, 'sine', .1) },
}
