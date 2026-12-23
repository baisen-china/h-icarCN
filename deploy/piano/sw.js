/* piano · 离线缓存 Service Worker
 * 策略：HTML 网络优先（代码改了立即生效，断网用缓存）；静态资源缓存优先（命中即零网络）。
 * 安装时预缓存核心文件 → 第一次访问后即使立刻断网也能完整使用。
 * 维护提示：若修改了静态资源或数据文件，请把 CACHE 版本号 +1 以强制更新缓存。
 */
var CACHE = 'piano-v6';
var CORE = [
  './', './index.html', './piano-app.js', './piano-audio.js', './piano-songs.js',
  './manifest.json', './icon-192.png', './icon-512.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('piano-') === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;   // 外链不接管

  // 页面/导航：网络优先，联网拿最新，断网用缓存
  if (req.mode === 'navigate' || url.pathname.charAt(url.pathname.length - 1) === '/' ||
      /\.html$/.test(url.pathname)) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy).catch(function () {}); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // 静态资源：缓存优先，命中即零网络
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy).catch(function () {}); });
        }
        return res;
      });
    })
  );
});
