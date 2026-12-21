/* ============================================================================
 * 网站访问埋点 · 公共脚本（v2 · 多维度）
 * ----------------------------------------------------------------------------
 * 原理：
 *   1. 页面打开 → 生成一条访问记录（页面、渠道、设备类型、设备ID、本地日期）写入 localStorage 队列；
 *   2. 联网时把队列批量 POST 到 Supabase REST（page_visits 表，anon 仅可 insert）；
 *   3. 离线/失败 → 记录留在队列，下次打开任意页面（或网络恢复）时自动补传；
 *   4. 上报成功的记录从队列移除，失败保留并限次重试，避免无限堆积。
 *
 * 采集维度：
 *   page        页面标识（home / tangshi / areas ...）
 *   channel     来源渠道：direct 直接访问 / search 搜索引擎 / social 社交与分享
 *                          / wechat 微信内置浏览器 / internal 站内跳转 / other 其他外链
 *   ref_host    来源域名；站内跳转时记录来源模块名
 *   device_type 设备类型：mobile / tablet / desktop
 *   device_id   设备标识（去重用）
 *   visit_date  本地日期（北京时间口径）
 *
 * 容错：若数据库尚未添加 channel/ref_host/device_type 列，POST 会因列不存在而失败。
 *       此时自动降级为「只发基础字段」继续上报，数据不丢；1 小时后再自动尝试完整字段，
 *       因此加完列后无需改代码即可自动恢复完整维度。
 *
 * PV = 每次打开一条记录；UV = 后台按 device_id 去重（跨页面只算一次）。
 * 关键：先用缓存秒开的页面（SW）也能埋点——脚本随 HTML 一起加载，与网络无关。
 * ============================================================================ */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://etxxigwpnhjjbebybdoz.supabase.co';
  var ANON_KEY = 'sb_publishable_T1_-nzc4lAerAdUEY00ReA_LS38yxV-';
  var TABLE = 'page_visits';
  var QKEY = 'site_visit_queue';        // localStorage 队列
  var DKEY = 'site_visit_device';       // 设备 ID
  var MKEY = 'site_visit_minimal_until';// 降级窗口截止时间（表未加列时生效）
  var MAX_QUEUE = 200;                  // 队列上限，防止异常堆积
  var MAX_RETRY = 8;                    // 单条最多重试次数，超过丢弃
  var FLUSH_DELAY = 1200;               // 页面加载后延迟上报，不阻塞首屏
  var MINIMAL_WINDOW = 60 * 60 * 1000;  // 降级窗口 1 小时

  // ---------- 基础工具 ----------
  function getPage() {
    var path = (location.pathname || '/').replace(/\/+$/, '');
    var parts = path.split('/').filter(Boolean);
    // /tangshi/index.html → tangshi；/tangshi/ → tangshi；根 → home
    var name = parts.length ? parts[parts.length - 1] : 'home';
    if (name === 'index.html' || name === 'index.htm') {
      name = parts.length > 1 ? parts[parts.length - 2] : 'home';
    }
    if (!name) name = 'home';
    // 只保留安全字符
    return name.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || 'home';
  }

  function localDate() {
    var d = new Date();
    var y = d.getFullYear();
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var day = ('0' + d.getDate()).slice(-2);
    return y + '-' + m + '-' + day;
  }

  function getDeviceId() {
    try {
      var v = localStorage.getItem(DKEY);
      if (v) return v;
      v = 'd_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
      v = v.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 64);
      localStorage.setItem(DKEY, v);
      return v;
    } catch (e) {
      return 'd_anon_' + Math.random().toString(36).slice(2, 12);
    }
  }

  // ---------- 维度采集 ----------
  function pageNameFromPath(pathname) {
    var parts = (pathname || '/').replace(/\/+$/, '').split('/').filter(Boolean);
    var name = parts.length ? parts[parts.length - 1] : 'home';
    if (name === 'index.html' || name === 'index.htm') {
      name = parts.length > 1 ? parts[parts.length - 2] : 'home';
    }
    return (name || 'home').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || 'home';
  }

  function pickChannel(ref) {
    var ua = navigator.userAgent || '';
    var inWechat = /MicroMessenger/i.test(ua);
    if (!ref) {
      return { channel: inWechat ? 'wechat' : 'direct', host: '' };
    }
    var u;
    try { u = new URL(ref); } catch (e) { return { channel: 'other', host: '' }; }
    var host = (u.hostname || '').toLowerCase();
    var here = (location.hostname || '').toLowerCase();

    // 站内跳转：记录来源模块，便于分析模块间流向
    if (here && host === here) {
      return { channel: 'internal', host: pageNameFromPath(u.pathname) };
    }
    // 搜索引擎
    if (/(bing|google|baidu|sogou|so\.com|sm\.cn|duckduckgo|yandex|yahoo|naver|ecosia|brave|quark|360so|haosou)/i.test(host)) {
      return { channel: 'search', host: host };
    }
    // 社交 / 分享平台
    if (/(weixin|wechat|qq\.com|weibo|douyin|toutiao|xiaohongshu|zhihu|bilibili|kuaishou|douban|zhuanlan|wechaty|t\.me|telegram|x\.com|twitter|facebook|instagram)/i.test(host)) {
      return { channel: 'social', host: host };
    }
    // 微信内置浏览器（referrer 常为空，靠 UA 识别）
    if (inWechat) return { channel: 'wechat', host: host };
    return { channel: 'other', host: host };
  }

  function pickDeviceType() {
    var ua = navigator.userAgent || '';
    var touch = (navigator.maxTouchPoints || 0) > 0 || ('ontouchstart' in window);
    var isTablet = /iPad|Silk|PlayBook|Android(?!.*Mobile)|Tablet/i.test(ua) ||
                   (/Macintosh/i.test(ua) && touch);
    if (isTablet) return 'tablet';
    if (/Mobi|iPhone|iPod|Android|Windows Phone|BlackBerry|Opera Mini|IEMobile/i.test(ua)) return 'mobile';
    return 'desktop';
  }

  // ---------- 队列读写 ----------
  function readQueue() {
    try {
      var raw = localStorage.getItem(QKEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function writeQueue(arr) {
    try { localStorage.setItem(QKEY, JSON.stringify(arr.slice(-MAX_QUEUE))); } catch (e) {}
  }

  function minimalUntil() {
    try { return parseInt(localStorage.getItem(MKEY) || '0', 10) || 0; }
    catch (e) { return 0; }
  }

  function setMinimal() {
    try { localStorage.setItem(MKEY, String(Date.now() + MINIMAL_WINDOW)); } catch (e) {}
  }

  function clearMinimal() {
    try { localStorage.removeItem(MKEY); } catch (e) {}
  }

  // ---------- 入队：每次页面加载记一条 ----------
  function enqueue() {
    var src = pickChannel(document.referrer || '');
    var rec = {
      rid: Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8), // 去重 id
      page: getPage(),
      device_id: getDeviceId(),
      visit_date: localDate(),
      channel: src.channel,
      ref_host: src.host,
      device_type: pickDeviceType(),
      retries: 0
    };
    var q = readQueue();
    q.push(rec);
    writeQueue(q);
  }

  // ---------- 上报：批量 POST 到 Supabase REST ----------
  function buildPayload(r, minimal) {
    var base = {
      page: String(r.page || 'home').slice(0, 64),
      device_id: String(r.device_id || 'd_anon').slice(0, 64),
      visit_date: r.visit_date || localDate()
    };
    if (!minimal) {
      base.channel = String(r.channel || '').slice(0, 32);
      base.ref_host = String(r.ref_host || '').slice(0, 64);
      base.device_type = String(r.device_type || '').slice(0, 16);
    }
    return base;
  }

  function flush() {
    var q = readQueue();
    if (!q.length) return;
    // 只取带 rid 的新记录（兼容旧格式）
    var pending = q.filter(function (r) { return r && r.rid && (r.retries || 0) < MAX_RETRY; });
    if (!pending.length) { writeQueue([]); return; }

    // 降级模式：数据库还没有新列时，只发基础字段，保证数据不丢
    var minimal = Date.now() < minimalUntil();
    var payload = pending.map(function (r) { return buildPayload(r, minimal); });

    var doneRids = {};
    pending.forEach(function (r) { doneRids[r.rid] = true; });

    try {
      fetch(SUPABASE_URL + '/rest/v1/' + TABLE, {
        method: 'POST',
        headers: {
          'apikey': ANON_KEY,
          'Authorization': 'Bearer ' + ANON_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify(payload),
        keepalive: true
      }).then(function (res) {
        if (res.ok) {
          // 成功：从队列移除已上报记录（保留失败/超限的）
          // 仅当以完整字段上报成功时，才说明新列已就绪 → 恢复完整维度模式
          // （降级模式下基础字段必然成功，不能据此清除标记，否则会陷入 降级→清除→再失败 循环）
          if (!minimal) clearMinimal();
          var rest = readQueue().filter(function (r) {
            if (!r || !r.rid || !doneRids[r.rid]) return true;   // 非本批次，保留
            return (r.retries || 0) >= MAX_RETRY;                // 超限的丢弃
          });
          writeQueue(rest);
        } else {
          // 列不存在 → 降级；其他错误 → 重试
          if (!minimal) {
            res.text().then(function (txt) {
              if (/PGRST204|undefined column|does not exist|not found in the schema/i.test(txt || '')) {
                setMinimal();
              }
            }).catch(function () {});
          }
          markRetry(pending);
        }
      }).catch(function () {
        markRetry(pending);
      });
    } catch (e) {
      markRetry(pending);
    }
  }

  function markRetry(pending) {
    var ridSet = {};
    pending.forEach(function (r) { ridSet[r.rid] = true; });
    var q = readQueue().map(function (r) {
      if (r && r.rid && ridSet[r.rid]) r.retries = (r.retries || 0) + 1;
      return r;
    });
    // 丢弃超限的
    writeQueue(q.filter(function (r) { return !r || !r.rid || (r.retries || 0) < MAX_RETRY; }));
  }

  // ---------- 启动 ----------
  enqueue();
  // 联网检测：优先用 online 事件补传；否则延迟兜底上报
  if (navigator.onLine !== false) {
    setTimeout(flush, FLUSH_DELAY);
  }
  window.addEventListener('online', function () { setTimeout(flush, 300); });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) flush();   // 切回页面时尝试补传
  });
})();
