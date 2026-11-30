/* 友情链接增强脚本
 * 作用：在 H5 首页底部把旧的单个「3D 地球」入口扩展为三个入口：
 *   3D 世界地球仪 / 全国车牌号查询表 / 码头枪战
 * 说明：源码 pages/index/index.vue 已同步改为三入口；本脚本用于当前已发行的
 *       旧版 H5 产物，待下次 HBuilderX 重新发行（新产物自带三入口）后可移除。
 *       若检测到页面已包含新入口，则自动跳过，不会重复注入。
 */
(function () {
  'use strict';

  var LINKS = [
    { icon: '🌍', title: '3D 世界地球仪', sub: '旋转地球，探索各国首都与人文历史', href: '/earth/' },
    { icon: '🚗', title: '全国车牌号查询表', sub: '31 个省份 · 420 条发牌机关代号', href: '/plates/' },
    { icon: '🎮', title: '码头枪战', sub: '网页小游戏 · 手机电脑都能玩', href: '/game/' }
  ];

  var STYLE_ID = 'friend-links-style';
  var css = [
    '.fl-section{margin:12px 0 0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}',
    '.fl-heading{font-size:12px;color:#94a3b8;margin:0 2px 8px}',
    '.fl-card{display:flex;align-items:center;gap:10px;margin-bottom:8px;padding:10px 12px;background:#fff;border-radius:12px;cursor:pointer}',
    '.fl-card:active{background:#f1f5f9}',
    '.fl-icon{font-size:22px;flex:none;line-height:1}',
    '.fl-info{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}',
    '.fl-title{font-size:13px;font-weight:700;color:#333;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.fl-sub{font-size:11px;color:#999;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.fl-arrow{font-size:20px;color:#ccc;line-height:1;flex:none}'
  ].join('');

  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  function build() {
    var sec = document.createElement('div');
    sec.className = 'fl-section';
    var h = document.createElement('div');
    h.className = 'fl-heading';
    h.textContent = '🔗 友情链接';
    sec.appendChild(h);
    LINKS.forEach(function (l) {
      var a = document.createElement('a');
      a.className = 'fl-card';
      a.href = l.href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.style.textDecoration = 'none';
      var icon = document.createElement('span');
      icon.className = 'fl-icon';
      icon.textContent = l.icon;
      var info = document.createElement('span');
      info.className = 'fl-info';
      var t = document.createElement('span');
      t.className = 'fl-title';
      t.textContent = l.title;
      var sub = document.createElement('span');
      sub.className = 'fl-sub';
      sub.textContent = l.sub;
      info.appendChild(t); info.appendChild(sub);
      var arrow = document.createElement('span');
      arrow.className = 'fl-arrow';
      arrow.textContent = '›';
      a.appendChild(icon); a.appendChild(info); a.appendChild(arrow);
      sec.appendChild(a);
    });
    return sec;
  }

  function tryInject() {
    // 已含新入口（新版产物自带）则不重复注入
    if (document.querySelector('.fl-section') ||
        (document.body && document.body.textContent.indexOf('全国车牌号查询表') >= 0)) {
      return true;
    }
    var old = document.querySelector('.friend-link');
    if (!old || !old.parentNode) return false;
    addStyle();
    old.parentNode.replaceChild(build(), old);
    return true;
  }

  function start() {
    if (tryInject()) return;
    var n = 0;
    var timer = setInterval(function () {
      if (tryInject() || ++n > 100) clearInterval(timer); // 最多等 10 秒
    }, 100);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
