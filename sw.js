const CACHE_NAME = 'zijiang-pwa-v266';
const APP_SHELL = ['./index.html', './cloud.js?v=266', './manifest.webmanifest', './icons/icon-master.svg', './icons/apple-touch-icon.png', './icons/icon-192.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('zijiang-pwa-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    /* v218 广场提速:index 内嵌平行字间图片约1.6MB,不再每次打开联网重下。
       有缓存先秒开,后台拉新版存好,下次打开即新版;无缓存才等网络。 */
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match('./index.html', {ignoreSearch:true});
      const network = fetch(request).then(response => {
        if (response.ok) cache.put('./index.html', response.clone());
        return response;
      }).catch(() => null);
      if (cached && !url.searchParams.has('v')) { event.waitUntil(network); return cached; } /* 带 ?v= 的版本链接永远拉最新 */
      return (await network) || Response.error();
    })());
    return;
  }
  if (/\.js$/.test(url.pathname) && url.searchParams.has('v')) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
      return response;
    })));
    return;
  }
  if (/\.(?:js|html|webmanifest)$/.test(url.pathname)) {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
      return response;
    }).catch(() => caches.match(request)));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
    return response;
  })));
});
