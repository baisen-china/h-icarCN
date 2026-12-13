/* 雷霆空战 · BGM 本地缓存 Service Worker
 * 策略：mp3 音频 Cache First（首次后台缓存，以后零网络、可离线播放）；
 *       HTML Network First（密令/玩法改了能立即生效，绝不缓存旧页面）。
 * 维护提示：若替换了任意 bgm*.mp3，请把 CACHE 版本号 +1 以强制刷新音频缓存。
 */
var CACHE = 'leidian-v1';
var MP3S = [
  './bgm.mp3',
  './bgm2.mp3',
  './bgm3.mp3',
  './bgm4.mp3',
  './bgm5.mp3',
  './bgm_boss.mp3'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // 后台逐个缓存音频，单个失败不影响整体安装；不阻塞页面
      return Promise.all(MP3S.map(function (u) {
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

  // 页面/导航：网络优先，联网拿最新，断网用缓存（防止缓存旧密令/旧玩法）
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

  // mp3：缓存优先，命中即零网络（<audio> 的 Range 请求直接用完整响应回放）
  if (/\.mp3(\?|$)/i.test(url.pathname + url.search)) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && (res.status === 200 || res.status === 206)) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        });
      })
    );
    return;
  }

  // 其他同源静态资源：缓存优先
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
