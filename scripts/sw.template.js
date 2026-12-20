/* Service Worker «تخته مجازی هوشمند» — پس از بارگذاری اولیه، برنامه بدون اینترنت اجرا می‌شود.
   این فایل در زمان build تکمیل و به‌صورت dist/sw.js ساخته می‌شود. */
const VERSION = '__VERSION__';
const PRECACHE = 'swb-precache-' + VERSION;
const RUNTIME = 'swb-runtime-v1'; // فایل‌هایی مثل هستهٔ تبدیل ویدئو که بعد از اولین استفاده نگه داشته می‌شوند
const FILES = __FILES__;
const abs = (p) => new URL(p, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PRECACHE);
    await Promise.all(FILES.map(async (f) => {
      const res = await fetch(abs(f), { cache: 'reload' });
      if (!res.ok) throw new Error('precache failed: ' + f);
      await cache.put(abs(f), res);
    }));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('swb-precache-') && k !== PRECACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => { if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => (await caches.match(abs('index.html'))) || fetch(req))());
    return;
  }
  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.type === 'basic' && res.status === 200 && !req.headers.has('range')) {
      const copy = res.clone();
      caches.open(RUNTIME).then((c) => c.put(req, copy)).catch(() => undefined);
    }
    return res;
  })());
});
