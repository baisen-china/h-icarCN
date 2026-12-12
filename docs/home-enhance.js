/* 首页增强脚本
 * 0) 品牌文案：标题「井盖龙虎榜」→「沉默的井盖」，并在列表上方加一段话术
 * 1) 电脑端（>=768px）井盖列表两列显示，移动端保持一列
 * 2) 每个井盖卡片追加「💬 跟帖 N」和「查看详情 →」链接
 * 3) 图片走 wsrv.nl 代理缩至 800px/q75（Supabase Storage 变换参数在此项目无效）
 * 4) 详情页留言区加底部留白，避免「我要留言」浮层盖住最后一条
 * 通过拦截 Supabase 的 manholes 查询响应拿到当前列表 id 顺序（与 DOM 卡片一一对应，
 * 筛选/排序后同样准确），再单独统计 comments 表跟帖数。
 */
(function () {
  'use strict';

  // 兜底：App.vue 的 <script setup> 用了 onLaunch / onAppShow / onAppHide 等 App 级钩子却未 import。
  // HBuilderX 传统编译会自动注入这些全局钩子，Vite/CLI 编译不会，控制台会刷 ReferenceError。
  // 这里补同名全局空函数消除报错；这些回调本就未执行，页面行为保持不变。
  ['onLaunch', 'onAppShow', 'onAppHide', 'onExit', 'onLastPageBackPress'].forEach(function (n) {
    if (typeof window[n] === 'undefined') window[n] = function () {};
  });

  var SB = 'https://etxxigwpnhjjbebybdoz.supabase.co/rest/v1/';
  var KEY = 'sb_publishable_T1_-nzc4lAerAdUEY00ReA_LS38yxV-';
  var STYLE_ID = 'home-enhance-style';
  var IMG_PROXY = 'https://wsrv.nl/?w=800&q=75&output=jpg&url=';
  var items = [];        // 当前列表 id 顺序，与 DOM 卡片一致
  var commentMap = {};   // id -> 跟帖数
  var nativeMode = false; // 新编译产物已原生包含跟帖/详情/两列，此时只补话术块

  var css = [
    '@media (min-width: 768px){',
    '  .page > .list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}',
    '  .page > .list .card{margin-bottom:0;}',
    '}',
    // 桌面端友链卡片被拉宽后原生 12px/10px 显小，单独放大；移动端(<768px)保持原样。
    // 编译后样式带 [data-v-xxx] scoped 属性，用 !important 覆盖；克隆卡片同理。
    '@media (min-width: 768px){',
    '  .friend-heading{font-size:14px !important;}',
    '  .friend-link .friend-icon{font-size:30px !important;}',
    '  .friend-link .friend-title{font-size:15px !important;}',
    '  .friend-link .friend-sub{font-size:12px !important;}',
    '}',
    // 品牌块必须是块级元素。document.createElement('view') 造出的未知元素默认 display:inline，
    // 内部再有 flex 子元素时，inline 盒会被拆成多个 line box，每片都重复绘制圆角+渐变背景，
    // 于是页面左上角出现两块孤立的浅蓝碎片（标题区反而是纯白）。强制 block 后只画一整块。
    '.he-brand{display:block !important;margin:2px 2px 12px;padding:10px 18px;background:none;border:0;border-radius:0;overflow:visible;}',
    '.he-brand .he-brand-head{display:flex;align-items:baseline;justify-content:center;gap:14px;flex-wrap:wrap;}',
    '.he-brand .he-brand-title{font-size:30px !important;font-weight:800;letter-spacing:2px;color:#143a63;line-height:1.3;}',
    '.he-brand .he-brand-sub{font-size:18px !important;line-height:1.6;color:#64748b;}',
    '.he-poem{margin:2px 2px 12px;padding:8px 14px;background:linear-gradient(135deg,#f8fbff,#eef4ff);border:1px solid #e2ecfb;border-radius:12px;height:78px !important;max-height:78px !important;min-height:78px !important;overflow:hidden !important;position:relative;display:block !important;-webkit-mask-image:linear-gradient(to bottom,transparent,#000 18%,#000 82%,transparent);mask-image:linear-gradient(to bottom,transparent,#000 18%,#000 82%,transparent);}',
        // 关键：track 必须是块级元素。document.createElement('view') 造出的未知元素默认 display:inline，
    // 而不可替换的行内元素按 CSS 规范不接受 transform —— 数值在变但画面不动。
    // 平移距离用 --poem-cycle 变量（运行时按「一个循环」的真实高度测量）：诗写 2 遍，一个循环走 2 次诗文。
    // 动画挂在他 .he-anim 类上：等 --poem-cycle 量好后再加，避免首帧跳变。
    '.he-poem-track{display:block !important;will-change:transform;}',
    '.he-poem-track.he-anim{animation:he-poem-scroll 66s linear infinite;}',
    '.he-poem:hover .he-poem-track{animation-play-state:paused;}',
    '@keyframes he-poem-scroll{from{transform:translateY(0)}to{transform:translateY(var(--poem-cycle,-1196px))}}',
    '.he-poem-line{display:block;font-size:14px;line-height:26px;color:#334155;text-align:center;white-space:pre-wrap;}',
    '.he-poem-gap{color:transparent;}',
    // 分隔符：空行之间的「· · ·」，明确标出一遍诗的结束。
    // 纯空白行在诗框上下渐隐遮罩里会与「文字被淡出」混淆，纯靠留白分不出首尾。
    '.he-poem-sep{font-size:13px;letter-spacing:3px;color:#6d87a6 !important;}',
    /* 地图行重排：电脑端把地图+访客并入筛选行，移动端整行移到诗下方 */
    '.topbar.he-merged{display:none !important;}',
    '.filter.he-withbar{display:flex;align-items:center;gap:10px;}',
    '.filter.he-withbar .mapbtn{flex:0 0 auto;order:-1;}',
    '.filter.he-withbar .idbar{flex:0 0 auto;order:99;margin-left:auto;}',
    '.filter.he-withbar .mapbtn,.filter.he-withbar .idbar{white-space:nowrap;}',
    '.topbar.he-afterpoem{margin-top:2px;}',
    '.he-bar{display:flex;align-items:center;gap:14px;margin-top:6px;flex-wrap:wrap;}',
    '.he-comments{font-size:12px;color:#64748b;}',
    '.he-detail{font-size:12px;color:#2b7cf6;text-decoration:none;font-weight:700;}',
    '.he-detail:active{opacity:.6;}',
    /* 详情页留言区留白，避免 fixed 的「我要留言」按钮盖住最后一条 */
    '.comment-section{padding-bottom:100px !important;}',
    /* 详情页大图：桌面端限宽居中，高度受视口限制（具体尺寸由 fitDetailHero 按图片比例算好写入）。
       内部 div/img 保持 absolute + 100%，不改动定位，否则 uni-app 的图片加载逻辑会失效变灰。 */
    'uni-image.hero.he-fit{margin:0 auto !important;display:block !important;overflow:hidden !important;border-radius:10px !important;}',
    'uni-image.hero.he-fit > div:first-child,uni-image.hero.he-fit > img{width:100% !important;height:100% !important;object-fit:contain !important;background-size:100% 100% !important;}',
    /* 首页：品牌块顶替原生导航栏（「沉默的井盖」小标题原本所在的位置） */
    'body.he-home .uni-page-head{display:none !important;}',
    'body.he-home uni-page-wrapper{margin-top:0 !important;padding-top:0 !important;}',
    'body.he-home .he-brand{margin:14px 2px 8px !important;}'
  ].join('');

  // ---- 图片压缩：在数据层把 Supabase 原图 URL 改走 wsrv.nl 代理 ----
  // Supabase Storage 的 ?width=&quality= 变换在本项目未生效（实测返回原图），
  // 因此在 fetch/XHR 响应文本里直接替换 image_url，让组件拿到干净的小图地址。
  var IMG_RE = /https:\/\/etxxigwpnhjjbebybdoz\.supabase\.co\/storage\/v1\/object\/public\/manhole-images\/[^"\\]+/g;
  function rewriteImageUrls(text) {
    if (!text || text.indexOf('manhole-images') < 0) return text;
    return text.replace(IMG_RE, function (m) {
      return IMG_PROXY + encodeURIComponent(m);
    });
  }

  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  function headers() {
    return { 'apikey': KEY, 'Authorization': 'Bearer ' + KEY };
  }

  // ---- 拦截 Supabase 响应，拿到首页实际加载的井盖 id 顺序 ----
  function parseRows(text, url) {
    if (!text || text.charAt(0) !== '[') return;
    try {
      var rows = JSON.parse(text);
      if (!rows.length) return;
      // manholes 列表查询：带 id 和 province/city 字段
      if (url.indexOf('/manholes?') >= 0 && rows[0].id != null && rows[0].province != null) {
        items = rows.map(function (r) { return r.id; });
        decorate();
      }
    } catch (e) {}
  }

  function hookFetch() {
    if (!window.fetch) return;
    var orig = window.fetch;
    window.fetch = function () {
      var args = arguments;
      var url = String(args[0] && args[0].url || args[0] || '');
      return orig.apply(this, args).then(function (res) {
        if (url.indexOf('supabase') >= 0 && res.clone) {
          // 读取一次文本：既用于拿 id 顺序，也用于替换图片 URL
          return res.clone().text().then(function (t) {
            parseRows(t, url);
            var t2 = rewriteImageUrls(t);
            if (t2 === t || !window.Response) return res;
            // 用改写后的 body 造一个新 Response 还给业务层
            try {
              return new Response(t2, {
                status: res.status, statusText: res.statusText, headers: res.headers
              });
            } catch (e) { return res; }
          }).catch(function () { return res; });
        }
        return res;
      });
    };
  }

  function hookXHR() {
    if (!window.XMLHttpRequest) return;
    var origOpen = XMLHttpRequest.prototype.open;
    var origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (m, u) {
      this.__heUrl = String(u || '');
      return origOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
      var self = this;
      this.addEventListener('load', function () {
        if (self.__heUrl && self.__heUrl.indexOf('supabase') >= 0) {
          var t = self.responseText;
          parseRows(t, self.__heUrl);
          var t2 = rewriteImageUrls(t);
          if (t2 !== t) {
            try {
              Object.defineProperty(self, 'responseText', { value: t2, configurable: true });
              Object.defineProperty(self, 'response', { value: t2, configurable: true });
            } catch (e) {}
          }
        }
      });
      return origSend.apply(this, arguments);
    };
  }

  // ---- 统计跟帖数 ----
  function loadComments() {
    fetch(SB + 'comments?select=manhole_id&limit=1000', { headers: headers() })
      .then(function (r) { return r.json(); })
      .then(function (rows) {
        var m = {};
        (rows || []).forEach(function (c) {
          var id = c.manhole_id;
          if (id != null) m[id] = (m[id] || 0) + 1;
        });
        commentMap = m;
        refreshCounts();
      })
      .catch(function () {});
  }

  function refreshCounts() {
    if (nativeMode) return; // 原生数字已由编译后的代码渲染，勿用拦截顺序覆盖
    var bars = document.querySelectorAll('.he-bar');
    for (var i = 0; i < bars.length; i++) {
      var cm = bars[i].querySelector('.he-comments');
      var id = items[i];
      if (cm && id != null) cm.textContent = '💬 跟帖 ' + (commentMap[id] || 0);
    }
  }

  function decorate() {
    addStyle();
    var list = document.querySelector('.page > .list') || document.querySelector('.list');
    if (!list) return false;
    var cards = list.querySelectorAll('.card');
    if (!cards.length) return false;
    // 新产物卡片已原生带 .he-bar / 友链区，标记原生模式并跳过重复装饰
    if (list.querySelector('.he-bar')) nativeMode = true;
    if (nativeMode) return true;

    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.querySelector('.he-bar')) continue;
      var info = card.querySelector('.info');
      if (!info) continue;
      var bar = document.createElement('view');
      bar.className = 'he-bar';

      var cm = document.createElement('text');
      cm.className = 'he-comments';
      cm.textContent = '💬 跟帖 0';
      bar.appendChild(cm);

      var id = items[i];
      if (id != null) {
        var a = document.createElement('a');
        a.className = 'he-detail';
        a.href = '#/pages/detail/detail?id=' + id;
        a.textContent = '查看详情 →';
        a.addEventListener('click', function (e) { e.stopPropagation(); });
        bar.appendChild(a);
      }
      info.appendChild(bar);
    }
    refreshCounts();
    return true;
  }

  // ---- 品牌文案：改标题 + 品牌块顶替首页顶部导航栏 ----
  // 找到首页所在的 uni-page 容器（首页特征：内部有 .page）
  function findHomePage() {
    var p = document.querySelector('.page');
    while (p && p.tagName && p.tagName.toLowerCase() !== 'uni-page') p = p.parentElement;
    return p;
  }
  // 路由判定：只有首页隐藏原生导航栏，详情页/上传页保持原样
  function syncHomeMode() {
    var h = location.hash || '';
    var home = h === '' || h === '#/' || h.indexOf('#/pages/index/index') >= 0;
    if (home) document.body.classList.add('he-home');
    else document.body.classList.remove('he-home');
  }
  function applyBrand() {
    if (document.title.indexOf('井盖龙虎榜') >= 0) {
      document.title = document.title.replace(/井盖龙虎榜/g, '沉默的井盖');
    }
    var meta = document.querySelector('meta[name="description"]');
    if (meta && meta.content.indexOf('井盖龙虎榜') >= 0) {
      meta.content = meta.content.replace(/井盖龙虎榜/g, '沉默的井盖');
    }
    // 替换页面内所有可见的旧品牌文本（导航栏标题等）
    var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    var node;
    while ((node = walk.nextNode())) {
      if (node.nodeValue && node.nodeValue.indexOf('井盖龙虎榜') >= 0) {
        node.nodeValue = node.nodeValue.replace(/井盖龙虎榜/g, '沉默的井盖');
      }
    }
    // 列表/空状态上方插入品牌话术（只插一次）
    if (document.getElementById('he-brand')) return true;
    var anchor = document.querySelector('.page > .list') ||
                 document.querySelector('.list') ||
                 document.querySelector('.empty') ||
                 document.querySelector('.filter') ||
                 document.querySelector('.topbar') ||
                 document.getElementById('app');
    if (!anchor || !anchor.parentNode) return false;
    var brand = document.createElement('view');
    brand.id = 'he-brand';
    brand.className = 'he-brand';
    // 标题与副标题放在同一行，副标题字号小两号
    var head = document.createElement('view');
    head.className = 'he-brand-head';
    var h = document.createElement('text');
    h.className = 'he-brand-title';
    h.textContent = '沉默的井盖';
    var p = document.createElement('text');
    p.className = 'he-brand-sub';
    p.textContent = '每一块井盖，都是一座城市的年轮。';
    head.appendChild(h); head.appendChild(p);
    brand.appendChild(head);

    if (anchor.id === 'app') anchor.insertBefore(brand, anchor.firstChild);
    else anchor.parentNode.insertBefore(brand, anchor);
    // 优先放到首页 uni-page 顶部：顶替原生导航栏（原小标题所在处）
    var uniPage = findHomePage();
    if (uniPage) uniPage.insertBefore(brand, uniPage.firstChild);
    return true;
  }

  // 滚动诗：放到「🗺️ 地图」这一行（.topbar）下方，可见区域 3 行
  var POEM = [
    '它们不说话',
    '却记得你每一次来去匆匆的脚步',
    '它们沉默着',
    '托起大街小巷的车轮与行人',
    '它们期盼着',
    '哪怕你刹那间的一次回眸',
    '它们静静地',
    '守在自己方圆之地',
    '它们身上铸着年份',
    '有的比路过的人记事还早',
    '雨水刷过一遍，雪压过一遍',
    '字迹浅了，却一直没消失',
    '铸铁的、橡胶的、圆的、方的',
    '它们不挑自己被安放在哪里',
    '井底的黑归井底',
    '它们只管把朝天的那一面铺平',
    '后来有人蹲下来给它们拍照',
    '有人隔着屏幕',
    '认出了自己走了十年的那条街',
    '它们还是不说话',
    '只是终于被看见了'
  ];
  // 结尾空行数：分清「这一遍唱完」与「下一遍开始」
  var POEM_GAP = 2;
  // 末尾补几行做无缝接缝：只需够填满可视区（3 行），留一行余量
  var POEM_TAIL = 4;
  // 两段空白之间插一个淡色分隔符「· · ·」。
  // 纯空白行在诗框的上下渐隐遮罩里容易被误读成「没有内容」，
  // 有一个明确的符号，读者才能一眼看出「这里是一遍诗的结尾」。
  var POEM_SEP = 1;

  function applyPoem() {
    if (document.getElementById('he-poem')) return true;
    var topbar = document.querySelector('.topbar');
    if (!topbar || !topbar.parentNode) return false;
    var box = document.createElement('view');
    box.id = 'he-poem';
    box.className = 'he-poem';
    var track = document.createElement('view');
    track.className = 'he-poem-track';

    // 诗写两遍（复制 1 遍）：一个循环正好走 2 次诗文。
    // 每遍诗结尾补 2 行空行 + 1 行分隔符 —— 让读者能分清「这一遍唱完了」与「下一遍开始了」。
    for (var rep = 0; rep < 2; rep++) {
      for (var i = 0; i < POEM.length; i++) {
        var line = document.createElement('text');
        line.className = 'he-poem-line';
        line.textContent = POEM[i];
        track.appendChild(line);
      }
      // 结尾留白 + 分隔符：让读者能分清「这一遍唱完了」与「下一遍开始了」。
      // 布局为：留白 → 分隔符 → 留白。分隔符夹在两行空白中间，
      // 滚动时能清楚看到「诗停了 → 分隔符 → 诗又起」。
      for (var g = 0; g < POEM_GAP; g++) {
        if (g === Math.floor(POEM_GAP / 2)) {
          for (var sp = 0; sp < POEM_SEP; sp++) {
            var sep = document.createElement('text');
            sep.className = 'he-poem-line he-poem-sep';
            sep.textContent = '\u00b7 \u00b7 \u00b7';
            track.appendChild(sep);
          }
        }
        var gap = document.createElement('text');
        gap.className = 'he-poem-line he-poem-gap';
        gap.textContent = '\u00a0';
        track.appendChild(gap);
      }
    }

    // 无缝循环的关键：末尾补「开头几行」当接缝用。
    // CSS animation 走到终点会瞬间跳回起点，若终点帧与起点帧画面一致就看不出跳变。
    // 补的行数只需够填满可视区（3 行），多补一行留余量。
    for (var t = 0; t < POEM_TAIL; t++) {
      var tail = document.createElement('text');
      tail.className = 'he-poem-line';
      tail.textContent = POEM[t];
      track.appendChild(tail);
    }

    box.appendChild(track);
    // 插到地图行后面（紧跟 .topbar）
    topbar.parentNode.insertBefore(box, topbar.nextSibling);

    // 测量「一个循环」（2 遍诗 + 各自的留白与分隔符）的真实高度，交给 CSS 变量
    var cycleH = 0;
    var perCopy = POEM.length + POEM_GAP + POEM_SEP;
    for (var k = 0; k < perCopy * 2; k++) {
      var h = track.children[k].getBoundingClientRect().height;
      if (h > 0) cycleH += h;
    }
    if (cycleH > 0) track.style.setProperty('--poem-cycle', (-cycleH) + 'px');
    // 变量量好后再启动动画，避免首帧用 fallback 值导致跳变
    track.className += ' he-anim';
    return true;
  }

  // 滚动由 CSS animation 驱动（.he-poem-track 上的 he-poem-scroll）。
  // 此前用 rAF 改内联 transform 驱动，但 track 是 createElement('view') 造出的未知元素，
  // 默认 display:inline，而不可替换的行内元素按 CSS 规范不接受 transform —— 数值在涨画面不动。
  // 现已强制 display:block，CSS 动画正常工作。

  // 地图行重排：
  // 电脑端(>=768px)：把 .mapbtn 移到 .filter 开头、.idbar 移到 .filter 末尾，原 .topbar 隐藏
  // 移动端(<768px)：地图行整体移到诗下方，保持原结构
  var lastLayout = '';
  function arrangeTopbar() {
    var topbar = document.querySelector('.topbar');
    var filter = document.querySelector('.filter');
    var poem = document.getElementById('he-poem');
    if (!topbar || !filter || !poem) return;
    var mapbtn = topbar.querySelector('.mapbtn');
    var idbar = topbar.querySelector('.idbar');
    if (!mapbtn || !idbar) return;
    var desktop = window.innerWidth >= 768;
    var mode = desktop ? 'desktop' : 'mobile';
    if (mode === lastLayout) return;
    lastLayout = mode;

    if (desktop) {
      // 移动按钮/身份条进筛选行
      filter.insertBefore(mapbtn, filter.firstChild);
      filter.appendChild(idbar);
      filter.classList.add('he-withbar');
      topbar.classList.add('he-merged');
      topbar.classList.remove('he-afterpoem');
    } else {
      // 还原到 topbar，并把 topbar 移到诗下方
      topbar.insertBefore(mapbtn, topbar.firstChild);
      topbar.appendChild(idbar);
      filter.classList.remove('he-withbar');
      topbar.classList.remove('he-merged');
      topbar.classList.add('he-afterpoem');
      if (poem.nextSibling !== topbar) poem.parentNode.insertBefore(topbar, poem.nextSibling);
    }
  }

  // 详情页大图适配：按图片真实宽高比限制尺寸，避免桌面端铺满全屏。
  // uni-app 的 mode="widthFix" 会按屏幕宽度算出一个内联 height（如 1440px 宽→1080px 高），
  // 在桌面宽屏上这张小图被放大到铺满第一屏，信息全被挤下去。
  // 这里按 naturalWidth/Height 等比缩放，同时受「最大宽 820」和「视口高度约 72%」双约束——
  // 横图和竖图都不会变形，且一屏内能同时看到图片和文字信息。
  function fitDetailHero(force) {
    var hero = document.querySelector('uni-image.hero');
    if (!hero) return;
    if (!force && hero.classList.contains('he-fit')) return;
    var img = hero.querySelector('img');
    if (!img) return;
    var w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return; // 图片还没加载完，下次轮询再试
    var maxW = window.innerWidth >= 768 ? 820 : window.innerWidth;
    var maxH = Math.max(240, Math.round(window.innerHeight * 0.72));
    var scale = Math.min(maxW / w, maxH / h);
    var targetW = Math.round(w * scale);
    var targetH = Math.round(h * scale);
    hero.style.setProperty('width', targetW + 'px', 'important');
    hero.style.setProperty('height', targetH + 'px', 'important');
    hero.classList.add('he-fit');
  }

  // 品牌块始终置于首页顶部（顶替原生导航栏），幂等
  function repositionBrand() {
    var brand = document.getElementById('he-brand');
    if (!brand) return;
    var uniPage = findHomePage();
    if (uniPage && brand.parentNode !== uniPage) uniPage.insertBefore(brand, uniPage.firstChild);
  }

  function start() {
    hookFetch();
    hookXHR();
    addStyle();
    syncHomeMode();
    if (window.addEventListener) {
      window.addEventListener('hashchange', syncHomeMode);
    }
    var n = 0;
    var brandDone = false;
    var poemDone = false;
    var t = setInterval(function () {
      if (!brandDone && applyBrand()) brandDone = true;
      if (!poemDone && applyPoem()) poemDone = true;
      repositionBrand();
      arrangeTopbar();
      var done = decorate();
      if (done && !nativeMode) loadComments(); // 仅旧产物需要注入跟帖数
      if (done && brandDone && poemDone && ++n > 5) clearInterval(t); // 渲染完成后再观察几轮
      if (n > 150) clearInterval(t); // 最多等 15 秒
    }, 100);

    // 窗口尺寸变化时重新排布地图行（resize + 定时轮询双保险）
    if (window.addEventListener) {
      var rzTimer;
      window.addEventListener('resize', function () {
        clearTimeout(rzTimer);
        rzTimer = setTimeout(function () {
          arrangeTopbar();
          fitDetailHero(true); // 窗口变化时按新视口重算详情页大图
        }, 120);
      });
    }
    setInterval(arrangeTopbar, 1000);
    // 详情页大图适配：独立长期轮询（详情页无 brand/poem，主轮询会提前结束）
    fitDetailHero();
    setInterval(fitDetailHero, 300);

    // 筛选/排序后列表重渲染：补装饰
    setTimeout(function () {
      var list = document.querySelector('.page > .list') || document.querySelector('.list');
      if (!list || !window.MutationObserver) return;
      new MutationObserver(function () {
        var cards = list.querySelectorAll('.card');
        if (cards.length && !list.querySelector('.he-bar')) decorate();
      }).observe(list, { childList: true });
    }, 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
