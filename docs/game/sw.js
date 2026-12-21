/* 码头枪战 · 离线缓存 Service Worker
 * 策略：全部资源 Cache First（3.5MB 单文件游戏，命中即零网络、可离线游玩）。
 * 版本更新：浏览器每次打开自动检查本文件（仅几 KB），内容没变 → 直接用本地缓存的
 *   游戏（零下载）；内容变了 → 安装新 SW、清旧缓存、重新下载游戏。
 * 维护提示：只要修改了 index.html（游戏代码/玩法），必须把下面的 CACHE 版本号 +1
 *   （如 game-v1 → game-v2），否则老用户不会拉到新版本。
 * 跨域字体（fonts.googleapis.com）不接管，离线时自动回退到系统字体，不影响游戏。
 */
var CACHE = 'game-v1';
var ASSETS = ['./', './index.html'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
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

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;                            // 命中缓存：零网络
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
