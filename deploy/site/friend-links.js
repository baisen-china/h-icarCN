/* 工具拾遗增强脚本
 * 打赏入口与弹窗已下线：本脚本用 CSS 强制隐藏 .sale-row / .reward-mini / .reward-mask，
 * 源码 pages/index/index.vue 里的打赏代码也已删除，下次 HBuilderX 正式发行 H5 后会彻底消失。
 *
 * 作用：在 H5 首页底部工具拾遗区按「少儿学习 / 信息查询 / 工具 / 游戏」四类
 *       分组展示全部 18 个入口（每行三个）：
 *   少儿学习：少儿学诗词 / 全唐诗 / 宋词·花间集·南唐二主 / 幼儿加减法练习 / 汉字笔顺学习 / 少儿故事屋 / 钢琴练习 / 3D 世界地球仪 / 3D 太阳系 / 三字经全篇 / 百家姓 / 天干地支甲子 / 元素周期表 / 读书角
 *   信息查询：全国车牌号查询表 / 全国县级行政区查询 / 中华万年历 / 二十四节气
 *   工具：进销存系统
 *   游戏：码头枪战 / 雷霆空战
 *
 * 实现方式：
 *   uni-app 编译产物里的 .friend-grid 是静态节点（Vue 用 vnode.el 引用定位），
 *   直接删改它的子节点会在下次 patch 时错位。因此这里**保留原生节点不动**，
 *   只把它整体隐藏，再追加自己渲染的分组区块 —— Vue 完全不会碰我们的节点。
 *   卡片模板则 clone 自原生 .friend-link，以保留 scoped 样式（data-v-xxx）。
 */
(function () {
  'use strict';

  // 分类顺序即用户要求的顺序：少儿学习 → 信息查询 → 工具 → 游戏
  var GROUPS = [
    {
      key: 'kids',
      icon: '🧒',
      title: '少儿学习',
      tools: [
        { icon: '📖', title: '少儿学诗词', sub: '少儿读诗词 · 离线可用', href: '/tangshi/' },
        { icon: '📜', title: '全唐诗', sub: '57603 首 · 诵读 · 搜索', href: '/quantangshi/' },
        { icon: '🎼', title: '宋词·花间集·南唐二主', sub: '21591 首 · 诵读 · 搜索', href: '/songci/' },
        { icon: '🧮', title: '幼儿加减法练习', sub: '口算启蒙 · 小朋友专用', href: '/math/' },
        { icon: '✍️', title: '汉字笔顺学习', sub: '任意汉字 · 笔画动画', href: '/bishun/' },
        { icon: '🏠', title: '少儿故事屋', sub: '少儿课外阅读 · 蒙学经典', href: '/story/' },
        { icon: '🎹', title: '钢琴练习', sub: '初级 / 进阶 / 熟练 · 跟弹', href: '/piano/' },
        { icon: '🌍', title: '3D 世界地球仪', sub: '旋转地球 · 各国首都', href: '/earth/' },
        { icon: '☀️', title: '3D 太阳系', sub: '太阳系模拟 · 行星轨道', href: '/sun/' },
        { icon: '📜', title: '三字经全篇', sub: '传统蒙学 · 全文分段', href: '/sanzijing/' },
        { icon: '👨‍👩‍👧‍👦', title: '百家姓', sub: '504 姓 · 拼音 · 朗读 · 搜索', href: '/baijiaxing/' },
        { icon: '🗓️', title: '天干地支甲子', sub: '干支 · 六十甲子 · 十二生肖', href: '/ganzhi/' },
        { icon: '⚛️', title: '元素周期表', sub: '118 种元素 · 记忆小窍门', href: '/element/' },
        { icon: '📚', title: '读书角', sub: '44 本中英文经典 · 在线阅读', href: '/books/' }
      ]
    },
    {
      key: 'query',
      icon: '🔎',
      title: '信息查询',
      tools: [
        { icon: '🚗', title: '全国车牌号查询表', sub: '31 省 · 422 条代号', href: '/plates/' },
        { icon: '🏘️', title: '全国县级行政区查询', sub: '县级 + 乡镇级名录', href: '/areas/' },
        { icon: '📅', title: '中华万年历', sub: '农历节气 · 黄历宜忌', href: '/calendar/' },
        { icon: '🌾', title: '二十四节气', sub: '节气图鉴 · 按季划分', href: '/solar/' }
      ]
    },
    {
      key: 'tool',
      icon: '🧰',
      title: '工具',
      tools: [
        { icon: '📦', title: '进销存系统', sub: '本地部署 · 免费下载', href: '/jxc/' }
      ]
    },
    {
      key: 'game',
      icon: '🎮',
      title: '游戏',
      note: '作者游戏很菜，所以下列游戏都有不死模式。',
      tools: [
        { icon: '🎮', title: '码头枪战', sub: '网页小游戏', href: '/game/' },
        { icon: '⚡', title: '雷霆空战', sub: '雷电3 · 网页小游戏', href: '/leidian/' }
      ]
    }
  ];

  var STYLE_ID = 'friend-links-style';
  var css = [
    // 打赏功能已下线：无论编译产物里是否残留，都强制隐藏入口与弹窗
    '.sale-row,.reward-mini,.reward-mask{display:none!important}',
    '.fl-groups{margin:2px 0 0}',
    '.fl-group{margin:0 0 16px}',
    '.fl-group:last-child{margin-bottom:0}',
    '.fl-group-title{display:flex;align-items:center;flex-wrap:wrap;gap:5px;font-size:12px;font-weight:600;color:#94a3b8;margin:0 2px 8px;line-height:1.3}',
    '.fl-group-title .fl-group-ico{font-size:13px;flex:none;line-height:1}',
    '.fl-group-title .fl-group-note{font-size:10px;font-weight:400;color:#94a3b8;line-height:1.35}',
    '.fl-group-title .fl-group-count{margin-left:auto;font-size:10px;font-weight:400;color:#cbd5e1;white-space:nowrap}',
    '.fl-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
    '.fl-card{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:12px 5px;background:#fff;border-radius:12px;cursor:pointer;text-align:center;min-width:0}',
    '.fl-card:active{background:#f1f5f9}',
    '.fl-icon{font-size:24px;flex:none;line-height:1}',
    '.fl-title{font-size:12px;font-weight:700;color:#333;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.fl-sub{font-size:10px;color:#999;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '@media (min-width:768px){',
    '  .fl-group-title{font-size:14px}',
    '  .fl-group-title .fl-group-ico{font-size:15px}',
    '  .fl-group-title .fl-group-count{font-size:11px}',
    '  .fl-group-title .fl-group-note{font-size:11px}',
    '  .fl-icon{font-size:30px}',
    '  .fl-title{font-size:15px}',
    '  .fl-sub{font-size:12px}',
    '}'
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
  function makeCard(tool, template) {
    var card = template.cloneNode(true);
    var icon = card.querySelector('.friend-icon');
    var t = card.querySelector('.friend-title');
    var sub = card.querySelector('.friend-sub');
    if (icon) icon.textContent = tool.icon;
    if (t) t.textContent = tool.title;
    if (sub) sub.textContent = tool.sub;
    card.addEventListener('click', function () {
      window.open(tool.href, '_blank');
    });
    return card;
  }

  // 无原生模板时（极老产物）自己造一张卡片
  function buildPlainCard(tool) {
    var a = document.createElement('a');
    a.className = 'fl-card';
    a.href = tool.href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.style.textDecoration = 'none';
    var icon = document.createElement('span');
    icon.className = 'fl-icon';
    icon.textContent = tool.icon;
    var t = document.createElement('span');
    t.className = 'fl-title';
    t.textContent = tool.title;
    var sub = document.createElement('span');
    sub.className = 'fl-sub';
    sub.textContent = tool.sub;
    a.appendChild(icon); a.appendChild(t); a.appendChild(sub);
    return a;
  }

  function buildGroups(template) {
    var wrap = document.createElement('div');
    wrap.className = 'fl-groups';
    GROUPS.forEach(function (g) {
      var group = document.createElement('div');
      group.className = 'fl-group';

      var head = document.createElement('div');
      head.className = 'fl-group-title';
      var ico = document.createElement('span');
      ico.className = 'fl-group-ico';
      ico.textContent = g.icon;
      var name = document.createElement('span');
      name.textContent = g.title;
      var cnt = document.createElement('span');
      cnt.className = 'fl-group-count';
      cnt.textContent = g.tools.length + ' 个';
      head.appendChild(ico); head.appendChild(name);
      if (g.note) {
        var note = document.createElement('span');
        note.className = 'fl-group-note';
        note.textContent = g.note;
        head.appendChild(note);
      }
      head.appendChild(cnt);

      var grid = document.createElement('div');
      grid.className = 'fl-grid';
      g.tools.forEach(function (tool) {
        grid.appendChild(template ? makeCard(tool, template) : buildPlainCard(tool));
      });

      group.appendChild(head);
      group.appendChild(grid);
      wrap.appendChild(group);
    });
    return wrap;
  }

  var patched = false;

  // 线上跑的是旧 H5 编译产物，底部标题仍是「🔗 友情链接」。
  // 源码 pages/index/index.vue 已改成「🔗 工具拾遗」，这里同步把旧产物里的文案改掉，
  // 免得下次重编前一直挂着旧名。标题是静态文本，Vue 不会重新 patch，替换安全。
  function fixHeading() {
    var h = document.querySelector('.friend-heading');
    if (h && h.textContent.indexOf('友情链接') >= 0) {
      h.textContent = h.textContent.replace('友情链接', '工具拾遗');
    }
  }

  function tryInject() {
    if (patched) return true;
    // 已经注入过（无论是本脚本还是上一次注入的产物）
    if (document.querySelector('.fl-groups')) { fixHeading(); return true; }

    // 路径 1：新版产物有原生 .friend-section / .friend-grid
    var nativeGrid = document.querySelector('.friend-grid');
    if (nativeGrid) {
      addStyle();
      var template = nativeGrid.querySelector('.friend-link');
      var groups = buildGroups(template);
      var host = nativeGrid.closest ? nativeGrid.closest('.friend-section') : null;
      if (host) {
        // 隐藏原生网格（保留节点，避免 Vue patch 错位），在区块末尾追加分组
        nativeGrid.style.display = 'none';
        host.appendChild(groups);
      } else {
        nativeGrid.parentNode.insertBefore(groups, nativeGrid);
        nativeGrid.style.display = 'none';
      }
      fixHeading();
      patched = true;
      return true;
    }

    // 路径 2：旧版产物只有单个 .friend-link，整块替换
    var old = document.querySelector('.friend-link');
    if (old && old.parentNode) {
      addStyle();
      old.parentNode.replaceChild(buildGroups(null), old);
      fixHeading();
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
