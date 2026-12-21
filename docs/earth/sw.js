/* 3D 地球仪 · 本地缓存 Service Worker
 * 策略：静态资源 Cache First（零网络、可离线），HTML Network First（页面代码改了能立即生效）。
 * 首次访问后台预缓存；以后打开静态资源全部走本地 Cache Storage。
 * 维护提示：若修改了 app.js / 图片 / data 数据，请把 CACHE 版本号 +1 以强制更新缓存。
 */
var CACHE = 'earth-v3';
var ASSETS = [
  './',
  './index.html',
  './app.js',
  './img/earth.jpg',
  './data/world-topo.js',
  './data/country-info.js',
  './data/capitals.js',
  './data/continent-colors.js',
  './data/country-stories.js',
  './data/country-stories-en.js',
  './data/i18n.js',
  './data/plates.json',
  './site/friend-links.js',
  './site/home-enhance.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // 逐个缓存，单个资源失败不影响整体安装
      return Promise.all(ASSETS.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE;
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
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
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
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
