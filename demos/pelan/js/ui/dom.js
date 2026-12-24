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
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M14.500 5L8 12l6.500 7"/>',
  dots: '<g fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.900"/><circle cx="12" cy="12" r="1.900"/><circle cx="18.500" cy="12" r="1.900"/></g>',
  today: '<path d="M4.500 13.500c-.8-5 3-9 7.700-9 4.900 0 8 3.600 7.500 8.300-.4 4.200-3.600 6.900-8 6.700-4-.1-6.600-2.200-7.200-6z"/><path d="M8.800 12.300l2.500 2.500 4.300-4.900"/>',
  focus: '<path d="M7 17.500a4 4 0 0 1-.4-8 5.500 5.500 0 0 1 10.600-1 4.300 4.300 0 0 1 .3 8.500"/><path d="M9 21h6M10.500 17.500h4"/>',
  climb: '<path d="M2.800 19.500L9.300 6.300c.4-.8 1.400-.8 1.800 0l3 6 1.500-2.400c.4-.7 1.300-.7 1.700 0l4 9.600z"/><path d="M7.500 10l2.600 1.900 2.400-2.200"/>',
  shell: '<path d="M12.300 12.300c.3-1.300-1.700-1.700-2.300-.3-.8 2 1.200 4 3.300 3.500 3-.6 4-4.200 2.300-6.700C13.300 5.400 8 5.700 5.900 9.400c-2.300 4.200.2 9.700 5.200 10.500 2.600.4 6.600-.4 9.900-.4"/>',
  log: '<path d="M6 4h11.500A1.500 1.500 0 0 1 19 5.500V20H7.500A2.500 2.500 0 0 1 5 17.500V5a1 1 0 0 1 1-1z"/><path d="M5.200 16.800c.5-.8 1.300-1.300 2.300-1.300H19M9 8.300h6"/>',
  body: '<path d="M3.500 17.500V9.200c1.600 1.300 3.300 1.200 4.700-.7l3.300 4.300c2 1.200 4.600 1.200 7 2 1.300.5 2 1.300 2 2.700z"/><path d="M11.500 12.800l1.500-1.300M14 13.700l1.300-1.200"/>',
  mind: '<path d="M19.500 14.300A8 8 0 1 1 10 4.300a6.400 6.400 0 0 0 9.500 10z"/>',
  craft: '<path d="M4.500 19.500l1-4.300L16 4.700a1.800 1.800 0 0 1 2.500 0l.8.8a1.800 1.800 0 0 1 0 2.500L8.800 18.500z"/><path d="M14 6.800l3.200 3.200"/>',
  people: '<path d="M4 6.500A1.500 1.500 0 0 1 5.500 5h13A1.500 1.500 0 0 1 20 6.500v8a1.500 1.500 0 0 1-1.500 1.500H11l-4.500 3.500V16h-1A1.500 1.500 0 0 1 4 14.500z"/><path d="M9 9.700h.01M12 9.700h.01M15 9.700h.01" stroke-width="2.600"/>',
  sun: '<circle cx="12" cy="12" r="4.200"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>',
  shade: '<path d="M5 19c-1-8 4-14 14-14 .5 9.500-4.500 15-12 14"/><path d="M5 20.500C7 15 10 12 14 10"/>',
  stream: '<path d="M3 8.500c3-3 6 3 9 0s6 3 9 0M3 15.500c3-3 6 3 9 0s6 3 9 0"/>',
  ridge: '<path d="M3 18.500l5-8.500 3.500 4.500L16 6l5 12.500z"/>',
  meadow: '<circle cx="12" cy="8.500" r="2"/><path d="M12 6.500c-1.500-4 1.500-4 0 0M14 8.500c4-1.500 4 1.500 0 0M10 8.500c-4-1.500-4 1.500 0 0M12 10.500V20M12 16c2 0 4-1 4.500-3"/>',
  drop: '<path d="M12 3.500c3.600 4.300 5.700 7.400 5.700 10.300A5.600 5.600 0 0 1 12 19.700a5.600 5.600 0 0 1-5.700-5.900C6.300 10.900 8.400 7.800 12 3.500z" fill="currentColor"/>',
  wind: '<path d="M3 9.500h10.500a2.700 2.700 0 1 0-2.600-3.400M3 14h14.500a2.700 2.700 0 1 1-2.600 3.400M3 18h6"/>',
  lock: '<rect x="5.500" y="11" width="13" height="8.500" rx="2.500"/><path d="M8.500 11V8.500a3.500 3.500 0 0 1 7 0V11"/>',
  left: '<path d="M9 6.500L4.500 11 9 15.500"/><path d="M5 11h8.500a5.500 5.500 0 0 1 5.500 5.500V18"/>',
  right: '<path d="M15 6.500l4.500 4.500-4.500 4.500"/><path d="M19 11h-8.500A5.500 5.500 0 0 0 5 16.500V18"/>',
  up: '<path d="M6 14.500l6-6 6 6"/>',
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
    add(d, [build(close)].flat());
    const title = d.querySelector('h2'); if (title) { title.tabIndex = -1; if (!d.querySelector('[autofocus]')) title.setAttribute('autofocus', ''); title.id = 'dlg' + Math.random().toString(36).slice(2, 7); d.setAttribute('aria-labelledby', title.id); }
    d.addEventListener('cancel', e => { e.preventDefault(); if (dismiss) close(); });
    d.addEventListener('click', e => { if (outside && e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
    d.addEventListener('close', () => { d.remove(); if (back?.isConnected) back.focus({ preventScroll: true }); done(value); document.dispatchEvent(new Event('windowclosed')); });
    document.body.append(d); d.showModal();
  });
}
export function toast(text, { kind = '', art = null, ms = 3200 } = {}) {
  const box = document.getElementById('toasts'), t = h('div', { class: 'toast ' + kind }, art, h('span', null, text));
  box.append(t); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
}
