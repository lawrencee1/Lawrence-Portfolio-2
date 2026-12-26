// Lets Pelan open without a connection. Asks the network first, so updates arrive at once, but does not wait long for it.
const CACHE = 'pelan-2', SLOW = 3000; let skip = 0;
const FILES = ['./', 'style.css', 'app.webmanifest', 'favicon.svg', 'icon-192.png', 'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/fonts/bagel-fat-one.woff2', 'vendor/fonts/atkinson-next.woff2',
  'js/audio.js',
  'js/content.js',
  'js/main.js',
  'js/state.js',
  'js/ui/dom.js',
  'js/ui/why.js',
  'js/world/kit.js',
  'js/world/plants.js',
  'js/world/scene.js',
  'js/world/sky.js',
  'js/world/snail.js',
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('pelan-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), key = url.origin + url.pathname;
  if (e.request.method !== 'GET' || !key.startsWith(self.registration.scope)) return;
  let done = false;
  const net = fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); } return r; }).finally(() => { done = true; });
  // A dead connection should not leave a blank page: after three seconds the saved copy opens instead.
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(old => (!old ? net : Promise.race([net.then(r => (r.ok ? r : old)), new Promise(r => setTimeout(r, Date.now() < skip ? 0 : SLOW)).then(() => { if (!done) skip = Date.now() + 15000; return old; })]).catch(() => old))));
});
