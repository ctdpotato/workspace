const CACHE_NAME = 'workstation-v6';
const ASSETS = ['./manifest.json', './icon-192.png', './icon-512.png'];

// 安装时只缓存静态图标，不缓存页面和数据
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

// 激活时清理所有旧缓存，并让已打开的页面重新加载
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names => Promise.all(
      names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))
    )).then(() => self.clients.matchAll({type:'window'})).then(clients => {
      clients.forEach(c => { try { c.navigate(c.url); } catch (e) {} });
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const path = url.pathname;

  // 页面（.html / 目录）和数据（.json / sync）永远直连网络，禁止任何缓存
  if (path.endsWith('.html') || path.endsWith('/') || path.endsWith('.json') || path.includes('/sync/') || url.hostname === 'raw.githubusercontent.com') {
    event.respondWith(
      fetch(new Request(event.request.url, {cache: 'no-store', credentials: 'same-origin'}))
        .catch(() => new Response('Offline', {status: 503, headers: {'Content-Type': 'text/plain;charset=utf-8'}}))
    );
    return;
  }

  // 其他静态资源（图标等）：网络优先
  event.respondWith(
    fetch(event.request).then(resp => {
      const clone = resp.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
      return resp;
    }).catch(() => caches.match(event.request))
  );
});
