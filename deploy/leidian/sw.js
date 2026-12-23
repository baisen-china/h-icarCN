/* 雷霆空战 · BGM 本地缓存 Service Worker
 * 策略：mp3 音频 Cache First（播放到哪首缓存哪首，以后零网络、可离线播放）；
 *       HTML Network First（密令/玩法改了能立即生效，绝不缓存旧页面）。
 * 维护提示：若替换了任意 bgm*.mp3，请把 CACHE 版本号 +1 以强制刷新音频缓存。
 * v2：修复 Range 请求返回完整 200 导致音频不可寻址、206 被误写入缓存、
 *     install 一次性拉 19MB 抢首关带宽；版本号随 bgm3 换曲 +1。
 */
var CACHE = 'leidian-v3';
var MP3_RE = /\.mp3(\?|$)/i;

// 解析 Range: bytes=start-end（end 可省略），返回 {start,end} 或 null
function parseRange(header, size){
  if(!header) return null;
  var m = /bytes=(\d*)-(\d*)/.exec(header);
  if(!m) return null;
  var start = m[1] ? parseInt(m[1], 10) : 0;
  var end = m[2] ? parseInt(m[2], 10) : (size - 1);
  if(isNaN(start)) start = 0;
  if(isNaN(end) || end >= size) end = size - 1;
  if(start > end) return null;
  return { start: start, end: end };
}

// 命中完整缓存后，按浏览器 <audio> 的 Range 请求切出 206，保证可寻址/可循环/可 seek
function withRange(full, req){
  var range = req.headers.get && req.headers.get('range');
  if(!range) return full;
  return full.arrayBuffer().then(function(buf){
    var r = parseRange(range, buf.byteLength);
    if(!r) return full;
    var slice = buf.slice(r.start, r.end + 1);
    return new Response(slice, {
      status: 206,
      statusText: 'Partial Content',
      headers: {
        'Content-Type': full.headers.get('Content-Type') || 'audio/mpeg',
        'Content-Range': 'bytes ' + r.start + '-' + r.end + '/' + buf.byteLength,
        'Content-Length': String(slice.byteLength),
        'Accept-Ranges': 'bytes'
      }
    });
  });
}

self.addEventListener('install', function (e) {
  // 不在安装时批量拉 6 首（约 19MB）抢首关带宽；改为播放到哪首缓存哪首
  e.waitUntil(self.skipWaiting());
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

  // mp3：缓存优先。缓存里只放「完整 200」，Range 请求由 withRange 现场切 206 返回。
  if (MP3_RE.test(url.pathname + url.search)) {
    e.respondWith(
      caches.match(url.href, { ignoreSearch: true }).then(function (hit) {
        if (hit) return withRange(hit, req);
        // 未命中：用干净的 URL（不带 Range）取完整文件；只缓存 200，206 绝不写入
        return fetch(url.href).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) {
              c.put(url.href, copy).catch(function () {});
            });
            return withRange(res, req);
          }
          return res;   // 非 200 原样返回，不缓存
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
          caches.open(CACHE).then(function (c) { c.put(req, copy).catch(function () {}); });
        }
        return res;
      });
    })
  );
});
