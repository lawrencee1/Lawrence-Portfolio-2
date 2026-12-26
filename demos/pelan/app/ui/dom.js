// Tiny helpers to build the page. Text always goes in as text, never as HTML.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) { for (const k of kids.flat(9)) if (k !== null && k !== undefined && k !== false) el.append(k.nodeType ? k : String(k)); }

const P = {
  tick: '<path d="M5 13l4.500 4.500L19.500 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  days: '<g fill="currentColor" stroke="none"><circle cx="6" cy="7" r="2.200"/><circle cx="12" cy="7" r="2.200"/><circle cx="18" cy="7" r="2.200"/><circle cx="6" cy="13" r="2.200"/><circle cx="12" cy="13" r="2.200"/></g><circle cx="18" cy="13" r="1.700"/><circle cx="6" cy="19" r="1.700"/>',
};
export function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i ' + cls); s.setAttribute('aria-hidden', 'true'); s.innerHTML = P[name] || '';
  return s;
}
export const btn = (label, onclick, cls = 'btn', props = {}) => h('button', { type: 'button', class: cls, onclick, ...props }, label);
export const plural = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

// A pop-up window. Resolves with the value given to close().
export function ask(build, { cls = '', dismiss = true, outside = dismiss } = {}) {
  return new Promise(done => {
    const back = document.activeElement, d = h('dialog', { class: 'card ' + cls }); let value;
    const close = v => { if (d.classList.contains('out')) return false; value = v; d.classList.add('out'); setTimeout(() => d.close(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160); return true; };
    add(d, [build(close)].flat()); d.append(h('div', { class: 'inbox', role: 'status' }));
    const title = d.querySelector('h2'); if (title) { title.tabIndex = -1; if (!d.querySelector('[autofocus]')) title.setAttribute('autofocus', ''); title.id = 'dlg' + Math.random().toString(36).slice(2, 7); d.setAttribute('aria-labelledby', title.id); }
    const text = d.querySelector(':scope > p'); if (text) { text.id = 'txt' + Math.random().toString(36).slice(2, 7); d.setAttribute('aria-describedby', text.id); }
    d.addEventListener('cancel', e => { e.preventDefault(); if (dismiss) close(); });
    d.addEventListener('click', e => { if (outside && e.target === d && performance.now() - opened > 400) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
    d.addEventListener('close', () => { d.remove(); if (back?.isConnected) back.focus({ preventScroll: true }); done(value); document.dispatchEvent(new Event('windowclosed')); });
    const opened = performance.now(); document.body.append(d); d.showModal();
  });
}
// A short message. With a window open it goes into that window, because everything behind it is hidden.
export function toast(text, { ms = 3400 } = {}) {
  const d = [...document.querySelectorAll('dialog[open]:not(.out)')].at(-1), box = d?.querySelector('.inbox') || document.getElementById('toasts'), t = h('div', { class: 'toast' }, text);
  box.replaceChildren(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
}
