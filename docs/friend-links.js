/* 友情链接增强脚本
 * 作用：在 H5 首页底部把旧的单个「3D 地球」入口扩展为九个入口（每行三个）：
 *   3D 世界地球仪 / 车牌号查询 / 码头枪战 / 中华万年历 / 二十四节气 / 进销存系统
 *   雷霆空战 / 随时随地背唐诗 / 幼儿加减法练习
 * 说明：源码 pages/index/index.vue 已同步改为多入口；本脚本用于当前已发行的
 *       旧版 H5 产物，待下次 HBuilderX 重新发行（新产物自带入口）后自动跳过。
 */
(function () {
  'use strict';

  var LINKS = [
    { icon: '🌍', title: '3D 世界地球仪', sub: '旋转地球 · 各国首都', href: '/earth/' },
    { icon: '🚗', title: '全国车牌号查询表', sub: '31 省 · 420 条代号', href: '/plates/' },
    { icon: '🎮', title: '码头枪战', sub: '网页小游戏', href: '/game/' },
    { icon: '📅', title: '中华万年历', sub: '农历节气 · 黄历宜忌', href: '/calendar/' },
    { icon: '🌾', title: '二十四节气', sub: '节气图鉴 · 按季划分', href: '/solar/' },
    { icon: '📦', title: '进销存系统', sub: '本地部署 · 免费下载', href: '/jxc/' },
    { icon: '⚡', title: '雷霆空战', sub: '雷电3 · 网页小游戏', href: '/leidian/' },
    { icon: '📖', title: '随时随地背唐诗', sub: '唐诗背诵 · 离线可用', href: '/tangshi/' },
    { icon: '🧮', title: '幼儿加减法练习', sub: '口算启蒙 · 小朋友专用', href: '/math/' }
  ];

  var STYLE_ID = 'friend-links-style';
  var css = [
    '.fl-section{margin:12px 0 0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}',
    '.fl-heading{font-size:12px;color:#94a3b8;margin:0 2px 8px}',
    '.fl-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
    '.fl-card{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:12px 5px;background:#fff;border-radius:12px;cursor:pointer;text-align:center;min-width:0}',
    '.fl-card:active{background:#f1f5f9}',
    '.fl-icon{font-size:24px;flex:none;line-height:1}',
    '.fl-title{font-size:12px;font-weight:700;color:#333;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.fl-sub{font-size:10px;color:#999;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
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
    var grid = document.createElement('div');
    grid.className = 'fl-grid';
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
      var t = document.createElement('span');
      t.className = 'fl-title';
      t.textContent = l.title;
      var sub = document.createElement('span');
      sub.className = 'fl-sub';
      sub.textContent = l.sub;
      a.appendChild(icon); a.appendChild(t); a.appendChild(sub);
      grid.appendChild(a);
    });
    sec.appendChild(grid);
    return sec;
  }

  function tryInject() {
    // 已含新入口（新版产物自带）则不重复注入
    if (document.querySelector('.fl-section') ||
        document.querySelector('.friend-section') ||
        document.querySelector('.friend-grid') ||
        (document.body && (document.body.textContent.indexOf('全国车牌号查询表') >= 0 ||
                           document.body.textContent.indexOf('车牌查询') >= 0))) {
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
