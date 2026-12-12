/* 工具拾遗增强脚本
 * 作用：在 H5 首页底部工具拾遗区补齐入口（每行三个）：
 *   3D 世界地球仪 / 车牌号查询 / 码头枪战 / 中华万年历 / 二十四节气 / 进销存系统
 *   雷霆空战 / 少儿学诗词 / 幼儿加减法练习 / 读书角 / 3D 太阳系 / 汉字笔顺学习
 * 兼容两种产物：
 *   1) 新版产物自带 .friend-section/.friend-grid（原生若干入口）→ 只补缺失的卡片，
 *      复用原生 class 与 window.open 行为，不整块替换，避免丢失原生入口。
 *   2) 旧版产物只有单个 .friend-link → 整块替换为完整的九宫格。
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
    { icon: '📖', title: '少儿学诗词', sub: '少儿读诗词 · 离线可用', href: '/tangshi/' },
    { icon: '🧮', title: '幼儿加减法练习', sub: '口算启蒙 · 小朋友专用', href: '/math/' },
    { icon: '📚', title: '读书角', sub: '44 本中英文经典 · 在线阅读', href: '/books/' },
    { icon: '☀️', title: '3D 太阳系', sub: '太阳系模拟 · 行星轨道', href: '/sun/' },
    { icon: '✍️', title: '汉字笔顺学习', sub: '任意汉字 · 笔画动画', href: '/bishun/' }
  ];
  // 用于识别原生入口标题的关键词（原生标题可能是「车牌号查询」而非全称）
  var MATCH_KEY = [
    '地球', '车牌', '枪战', '万年历', '节气', '进销存',
    '雷霆', '诗词', '加减法', '读书角', '太阳系', '笔顺'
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

  // 克隆一个原生卡片作为模板再改文字：uni-app 编译后的 CSS 带 scoped 属性
  // （.friend-link[data-v-xxx]），直接 createElement 的卡片没有该属性会掉样式，
  // cloneNode 能完整保留 scoped 属性、结构与样式，仅替换文本并绑定点击。
  function makeNativeCard(l, template) {
    var card = template.cloneNode(true);
    var icon = card.querySelector('.friend-icon');
    var t = card.querySelector('.friend-title');
    var sub = card.querySelector('.friend-sub');
    if (icon) icon.textContent = l.icon;
    if (t) t.textContent = l.title;
    if (sub) sub.textContent = l.sub;
    card.addEventListener('click', function () {
      window.open(l.href, '_blank');
    });
    return card;
  }

  // 新版产物：往原生 .friend-grid 补缺失入口
  function patchNative(grid) {
    var existing = grid.querySelectorAll('.friend-link');
    if (!existing.length) return false;
    var template = existing[0]; // 克隆第一个原生卡片作模板
    var text = '';
    for (var i = 0; i < existing.length; i++) text += (existing[i].textContent || '') + '|';
    var added = 0;
    LINKS.forEach(function (l, idx) {
      var key = MATCH_KEY[idx];
      if (!key || text.indexOf(key) >= 0) return; // 原生已有该入口
      grid.appendChild(makeNativeCard(l, template));
      text += key + '|';
      added++;
    });
    return added > 0;
  }

  // 旧版产物：整块替换为完整九宫格
  function buildFull() {
    var sec = document.createElement('div');
    sec.className = 'fl-section';
    var h = document.createElement('div');
    h.className = 'fl-heading';
    h.textContent = '🔗 工具拾遗';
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

  var patched = false;
  function tryInject() {
    if (patched) return true;
    // 已经有我们补过的卡片，视为完成
    if (document.querySelector('.fl-section')) return true;

    // 路径 1：新版产物有原生网格，补齐缺失入口
    var grid = document.querySelector('.friend-grid');
    if (grid) {
      addStyle();
      patchNative(grid);
      patched = true;
      return true;
    }

    // 路径 2：旧版产物只有单个 .friend-link，整块替换
    var old = document.querySelector('.friend-link');
    if (old && old.parentNode) {
      addStyle();
      old.parentNode.replaceChild(buildFull(), old);
      patched = true;
      return true;
    }
    return false;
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
