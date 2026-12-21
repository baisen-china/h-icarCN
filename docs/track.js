/* ============================================================================
 * 网站访问埋点 · 公共脚本
 * ----------------------------------------------------------------------------
 * 原理：
 *   1. 页面打开 → 生成一条访问记录（页面标识、设备ID、本地日期）写入 localStorage 队列；
 *   2. 联网时把队列批量 POST 到 Supabase REST（page_visits 表，anon 仅可 insert）；
 *   3. 离线/失败 → 记录留在队列，下次打开任意页面（或网络恢复）时自动补传；
 *   4. 上报成功的记录从队列移除，失败保留并限次重试，避免无限堆积。
 * PV = 每次打开一条记录；UV = 后台按 device_id + visit_date + page 去重。
 * 关键：先用缓存秒开的页面（SW）也能埋点——脚本随 HTML 一起加载，与网络无关。
 * ============================================================================ */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://etxxigwpnhjjbebybdoz.supabase.co';
  var ANON_KEY = 'sb_publishable_T1_-nzc4lAerAdUEY00ReA_LS38yxV-';
  var TABLE = 'page_visits';
  var QKEY = 'site_visit_queue';       // localStorage 队列
  var DKEY = 'site_visit_device';      // 设备 ID
  var MAX_QUEUE = 200;                 // 队列上限，防止异常堆积
  var MAX_RETRY = 8;                   // 单条最多重试次数，超过丢弃
  var FLUSH_DELAY = 1200;              // 页面加载后延迟上报，不阻塞首屏

  // ---------- 工具 ----------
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

  // ---------- 入队：每次页面加载记一条 ----------
  function enqueue() {
    var rec = {
      rid: Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8), // 去重 id
      page: getPage(),
      device_id: getDeviceId(),
      visit_date: localDate(),
      retries: 0
    };
    var q = readQueue();
    q.push(rec);
    writeQueue(q);
  }

  // ---------- 上报：批量 POST 到 Supabase REST ----------
  function flush() {
    var q = readQueue();
    if (!q.length) return;
    // 只取带 rid 的新记录（兼容旧格式）
    var pending = q.filter(function (r) { return r && r.rid && (r.retries || 0) < MAX_RETRY; });
    if (!pending.length) { writeQueue([]); return; }

    var payload = pending.map(function (r) {
      return {
        page: String(r.page || 'home').slice(0, 64),
        device_id: String(r.device_id || 'd_anon').slice(0, 64),
        visit_date: r.visit_date || localDate()
      };
    });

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
          var rest = readQueue().filter(function (r) {
            if (!r || !r.rid || !doneRids[r.rid]) return true;   // 非本批次，保留
            return (r.retries || 0) >= MAX_RETRY;                // 超限的丢弃
          });
          writeQueue(rest);
        } else {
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
