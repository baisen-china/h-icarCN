/* ============================================================
 * 钢琴学习 · 主逻辑
 * 初级认键 / 进阶跟弹 / 熟练视谱 · 真五线谱 + 瀑布流 + 曲线对比
 * ============================================================ */
(function () {
  'use strict';

  var Songs = window.PianoSongs;
  var Audio = window.PianoAudio;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var SHARP = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  var DI = [0,0,1,1,2,3,3,4,4,5,5,6];
  var IS_SHARP = [0,1,0,1,0,0,1,0,1,0,1,0];
  var STORE = 'piano_studio_v2';

  var DEF = {
    theme: 'light', mode: 'basic', timbre: 'grand', volume: 80, reverb: 22,
    win: 340, wrongSound: 'real', range: 'three', rangeTouched: false, base: 60, label: 'both',
    advTempo: 100, proTempo: 100, advKeyHint: true, advMetro: false, advDemo: false,
    proHint: true, proMetro: false, proDemo: false, lh: false, songIdx: 2,
    // 选曲：默认「全部」，四个分类常驻可见
    songCat: 'all',
    // 判定延迟补偿（ms）：蓝牙耳机等设备声音偏晚时，把判定窗口整体前移
    latency: 0,
    // 预备拍（吸气拍）：开始前先给一小节节拍器，孩子才接得上
    countIn: true,
    // 延音踏板按模式记忆：初级默认关，进阶 / 熟练默认开
    pedalBasic: false, pedalAdvanced: true, pedalProficient: true,
    // 延音配置版本：v1 的档位逻辑有缺陷，升级时统一重置为严格默认值
    pedalCfgV: 2
  };
  var CFG = {};
  try { CFG = Object.assign({}, DEF, JSON.parse(localStorage.getItem(STORE) || '{}')); }
  catch (e) { CFG = Object.assign({}, DEF); }
  // 旧版本写入的延音档位不可信（曾被「开始即关」「失焦重置」污染），统一回到严格默认
  if (CFG.pedalCfgV !== 2) {
    CFG.pedalBasic = false; CFG.pedalAdvanced = true; CFG.pedalProficient = true;
    CFG.pedalCfgV = 2;
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(CFG)); } catch (e) {} }

  var RANGES = {
    one:   [60, 72],
    two:   [60, 84],
    three: [48, 84],
    full:  [21, 108]
  };
  var SHORTCUT = {
    36:'z',38:'x',40:'c',41:'v',43:'b',45:'n',47:'m',
    48:'a',50:'s',52:'d',53:'f',55:'g',57:'h',59:'j',
    60:'q',62:'w',64:'e',65:'r',67:'t',69:'y',71:'u',72:'i',
    49:'1',51:'2',54:'3',56:'4',58:'5',
    61:'6',63:'7',66:'8',68:'9',70:'0',
    73:'-',75:'=',78:'[',80:']'
  };
  var REV = {};
  Object.keys(SHORTCUT).forEach(function (k) { REV[SHORTCUT[k]] = +k; });

  function isBlack(m) { return [1,3,6,8,10].indexOf(((m % 12) + 12) % 12) >= 0; }
  function pcOf(m) { return ((m % 12) + 12) % 12; }
  function nameOf(m) { return SHARP[pcOf(m)] + (Math.floor(m / 12) - 1); }
  function dia(m) { return (Math.floor(m / 12) - 1) * 7 + DI[pcOf(m)]; }
  function fmtMs(v) { return (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)) + 'ms'; }
  function isWide() {
    var ua = navigator.userAgent || '';
    if (/iphone|ipod|mobile/i.test(ua) && !/ipad|tablet/i.test(ua)) return false;
    if (/ipad|tablet/i.test(ua)) return true;
    return window.innerWidth >= 768;
  }
  function isCoarse() { return !!(window.matchMedia && matchMedia('(pointer:coarse)').matches); }
  // 电脑端（非触屏、宽屏）可完整铺开 88 键，无需横向滚动
  function isDesktopFull() { return !isCoarse() && isWide() && window.innerWidth >= 1024; }
  function isMobile() {
    var ua = navigator.userAgent || '';
    return /iphone|ipod|mobile/i.test(ua) && !/ipad|tablet/i.test(ua);
  }
  function isLandscape() { return window.innerWidth > window.innerHeight; }
  function labelText(m, mode, black) {
    mode = mode || CFG.label;
    if (mode === 'off') return '';
    var n = nameOf(m), oct = n.slice(-1), pc = n.slice(0, -1);
    if (mode === 'solf') return Songs.solfege(m);
    if (mode === 'jianpu') return Songs.jianpu(m);
    if (mode === 'name') return pc + '<t class="oct">' + oct + '</t>';
    return black ? pc + '<t class="oct">' + oct + '</t>' : pc + '<t class="oct">' + oct + '</t><br>' + Songs.solfege(m);
  }

  // ---------- 键盘几何 ----------
  var kbGeom = { whiteW: 40, total: 0, lo: 48, hi: 84, layout: [], map: {} };
  function buildKeyboard(el, from, to, labelMode) {
    var whites = [], blacks = [], m;
    for (m = from; m <= to; m++) (isBlack(m) ? blacks : whites).push(m);
    var coarse = isCoarse();
    var minW = coarse ? 32 : 26;
    var avail = el.parentElement ? el.parentElement.clientWidth : 800;
    // 电脑端 88 键自动等比压缩，一屏完整显示；触屏/窄屏保持可点按最小宽度并允许横向滚动
    var wW = isDesktopFull() ? Math.floor(avail / whites.length) : Math.max(avail / whites.length, minW);
    var total = Math.round(wW * whites.length);
    var bW = wW * 0.62;
    // 键变窄时逐级简化标注，避免文字重叠
    var lab = function (n, black) {
      if (labelMode === 'off') return '';
      var pc = nameOf(n).slice(0, -1);
      if (wW < 20) return black ? '' : pc;
      if (wW < 28) return black ? pc : labelText(n, 'name', false);
      return labelText(n, labelMode, black);
    };
    var sc = function (n) { return wW < 28 ? '' : (SHORTCUT[n] || ''); };
    var html = '', layout = [], map = {};

    whites.forEach(function (n, i) {
      var x = i * wW, pct = (x + wW / 2) / total * 100;
      html += '<div class="key white' + (n % 12 === 0 ? ' c-note' : '') + '" data-midi="' + n +
        '" style="left:' + x.toFixed(1) + 'px;width:' + wW.toFixed(1) + 'px">' +
        '<div><div class="nm">' + lab(n, false) + '</div><div class="sc">' + sc(n) + '</div></div>' +
        '<span class="mark"></span></div>';
      layout.push({ midi:n, x:x, w:wW, pct:pct, black:false }); map[n] = true;
    });
    blacks.forEach(function (n) {
      var wi = whites.indexOf(n - 1);
      if (wi < 0) return;
      var x = (wi + 1) * wW - bW / 2, pct = (wi + 1) * wW / total * 100;
      html += '<div class="key black' + (n % 12 === 1 ? ' c-note' : '') + '" data-midi="' + n +
        '" style="left:' + x.toFixed(1) + 'px;width:' + bW.toFixed(1) + 'px">' +
        '<div><div class="nm">' + lab(n, true) + '</div><div class="sc">' + sc(n) + '</div></div>' +
        '<span class="mark"></span></div>';
      layout.push({ midi:n, x:x, w:bW, pct:pct, black:true }); map[n] = true;
    });
    el.innerHTML = html;
    el.style.minWidth = total + 'px';
    el.style.width = total + 'px';
    el.classList.toggle('no-label', labelMode === 'off');
    el.classList.toggle('compact-key', wW < 28);
    if (el.id === 'kbBasic' || el.id === 'kbAdv' || el.id === 'kbPro') {
      kbGeom = { whiteW:wW, total:total, lo:from, hi:to, layout:layout, map:map, el:el };
      updateScrollHint(el);
      centreKey(60);
    }
    return kbGeom;
  }
  function updateScrollHint(el) {
    var shell = el && el.closest ? el.closest('.kb-shell') : null;
    if (!shell) return;
    var wrap = el.parentElement;
    shell.classList.toggle('scrollable', wrap.scrollWidth > wrap.clientWidth + 4);
  }
  function centreKey(midi) {
    if (!kbGeom.el) return;
    var wrap = kbGeom.el.parentElement;
    var k = kbGeom.layout.find(function (x) { return x.midi === midi; }) ||
            kbGeom.layout.find(function (x) { return x.midi === midi - 1; }) ||
            kbGeom.layout.find(function (x) { return x.midi === midi + 1; });
    if (!k) return;
    wrap.scrollLeft = Math.max(0, k.x + k.w / 2 - wrap.clientWidth / 2);
  }

  function basicRange() {
    var base = CFG.base, r = CFG.range;
    if (r === 'full') return [21, 108];
    var span = r === 'one' ? 12 : r === 'two' ? 24 : 36;
    return [base, Math.min(108, base + span)];
  }
  function songRange(song) {
    // 电脑端完整铺开 88 键，三种模式键盘一致；其余设备曲目超界时切 88 键并滚动查看
    if (isDesktopFull()) return [21, 108];
    if (isWide() && (song.minMidi < 48 || song.maxMidi > 84)) return [21, 108];
    return [48, 84];
  }
  function rebuildKeyboards() {
    var r = basicRange();
    buildKeyboard($('#kbBasic'), r[0], r[1], CFG.label);
    var sr = songRange(Songs.songs[CFG.songIdx]);
    buildKeyboard($('#kbAdv'), sr[0], sr[1], 'both');
    buildKeyboard($('#kbPro'), sr[0], sr[1], 'both');
    $('#kbRangeInfo').innerHTML = '当前音域 <b>' + nameOf(r[0]) + ' – ' + nameOf(r[1]) +
      '</b>（' + (r[1] - r[0] + 1) + ' 键' + (isDesktopFull() && r[0] === 21 ? ' · 全键铺开' : '') + '）';
    $('#kbTipInfo').innerHTML = !isWide() ? '手机端：多点触控 / 滑奏 / 横屏全屏' :
      '鼠标点按 · 滑奏 · 电脑键盘 <kbd>Z</kbd>~<kbd>U</kbd> · <kbd>空格</kbd> 延音';
    if (!isWide()) {
      $('#basicMeta').innerHTML = '按下任意琴键开始<br><b>手机端支持多点触控与滑动连奏</b>';
    }
  }

  // ---------- 视觉标记 ----------
  function findKey(midi) {
    var el = $('#fsKbWrap .key[data-midi="' + midi + '"]');
    if (el) return el;
    var all = $$('.key[data-midi="' + midi + '"]');
    for (var i = 0; i < all.length; i++) if (all[i].offsetParent !== null) return all[i];
    return null;
  }
  function markKey(midi, type) {
    var key = findKey(midi);
    if (!key) return;
    var mark = key.querySelector('.mark');
    if (!mark) return;
    mark.textContent = type === 'ok' ? '√' : '×';
    mark.className = 'mark ' + type;
    setTimeout(function () { mark.textContent = ''; mark.className = 'mark'; }, 750);
  }
  function hintKey(midi, auto) {
    var key = findKey(midi);
    if (!key) return;
    key.classList.remove('hint-key', 'hint-auto');
    void key.offsetWidth;
    key.classList.add(auto ? 'hint-auto' : 'hint-key');
    if (auto) {
      key.classList.add('pressed');
      setTimeout(function () { key.classList.remove('pressed', 'hint-auto'); }, 340);
    } else {
      setTimeout(function () { key.classList.remove('hint-key'); }, 1500);
    }
  }
  function clearHints() { $$('.key.hint-key, .key.hint-auto').forEach(function (k) { k.classList.remove('hint-key', 'hint-auto'); }); }

  // ---------- 输入 ----------
  var pointerMap = {};
  function press(midi, keyEl, fromMidi) {
    var fsNote = $('#fsNote');
    if (fsNote) fsNote.textContent = nameOf(midi);
    if (keyEl && !fromMidi) keyEl.classList.add('pressed');
    if (ses && ses.run) {
      var res = fromMidi ? '' : judge(midi, (performance.now() - ses.t0) / 1000);
      if (!(CFG.wrongSound === 'mute' && res === 'bad')) Audio.noteOn(midi);
    } else {
      Audio.noteOn(midi);
      if (CFG.mode === 'basic') showBasicNote(midi);
    }
  }
  function release(midi) {
    Audio.noteOff(midi);
    var key = findKey(midi);
    if (key) key.classList.remove('pressed');
  }
  document.addEventListener('pointerdown', function (e) {
    var key = e.target.closest ? e.target.closest('.key') : null;
    if (!key) return;
    var midi = +key.getAttribute('data-midi');
    press(midi, key);
    pointerMap[e.pointerId] = midi;
    e.preventDefault();
  });
  function pointerEnd(e) {
    var midi = pointerMap[e.pointerId];
    if (midi != null) { release(midi); delete pointerMap[e.pointerId]; }
  }
  document.addEventListener('pointerup', pointerEnd);
  document.addEventListener('pointercancel', pointerEnd);
  document.addEventListener('pointermove', function (e) {
    if (pointerMap[e.pointerId] == null) return;
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var key = el && el.closest ? el.closest('.key') : null;
    if (!key) return;
    var midi = +key.getAttribute('data-midi');
    if (midi !== pointerMap[e.pointerId]) {
      release(pointerMap[e.pointerId]);
      press(midi, key);
      pointerMap[e.pointerId] = midi;
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space') {
      e.preventDefault();
      // 空格为「临时」延音：按下临时开启，松开恢复当前模式的延音状态（不写入记忆）
      if (!spaceHeld) { spaceHeld = true; spaceWas = pedalState; setPedal(true); }
      return;
    }
    var midi = REV[e.key.toLowerCase()];
    if (midi == null) return;
    press(midi, findKey(midi));
    e.preventDefault();
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'Space') {
      if (spaceHeld) { spaceHeld = false; setPedal(spaceWas); }
      return;
    }
    var midi = REV[e.key.toLowerCase()];
    if (midi != null) release(midi);
  });
  Audio.onMidi(function (type, midi, vel) {
    if (type === 'on') press(midi, findKey(midi), true);
    else release(midi);
  });
  // ---------- 延音踏板 ----------
  // 规则（严格）：
  //   1. 默认档位按模式固定：初级关 / 进阶开 / 熟练开
  //   2. 只有用户主动切换延音开关（点按钮或踩外接踏板）才记录到当前模式
  //   3. 换曲、开始 / 停止 / 重来、失焦都不得改变档位
  //   4. 切换模式时恢复该模式记住的值
  var PEDAL_DEFAULT = { basic: false, advanced: true, proficient: true };
  var PEDAL_MODE_CN = { basic: '初级', advanced: '进阶', proficient: '熟练' };
  var spaceHeld = false, spaceWas = false;
  var pedalState = false;          // 实际踏板状态（与音频引擎保持一致）
  function pedalKey(mode) {
    var m = mode || CFG.mode || 'basic';
    return 'pedal' + m.charAt(0).toUpperCase() + m.slice(1);
  }
  // 取某模式记住的档位；没有记录时回落到严格默认值
  function pedalRemembered(mode) {
    var m = mode || CFG.mode || 'basic';
    var k = pedalKey(m);
    if (typeof CFG[k] !== 'boolean') CFG[k] = !!PEDAL_DEFAULT[m];
    return CFG[k];
  }
  function paintPedalBtn(on) {
    var b = $('#pedalBtn');
    if (!b) return;
    b.classList.toggle('on', on);
    b.textContent = on ? '🦶 延音：开' : '🦶 延音：关';
    b.title = '延音踏板 · 当前「' + (PEDAL_MODE_CN[CFG.mode] || CFG.mode) + '」档位：' +
      (on ? '开' : '关') + '（空格键为临时延音，松手恢复）';
  }
  // 设置实际踏板状态；persist=true 表示这是用户主动改动，需要记到当前模式
  function setPedal(on, persist) {
    on = !!on;
    pedalState = on;
    if (on) Audio.pedalOn(); else Audio.pedalOff();
    paintPedalBtn(on);
    if (persist) { CFG[pedalKey()] = on; save(); }
  }
  // 外接踏板 / MIDI 踏板：状态与界面不一致时才同步，避免与按钮操作互相回灌
  Audio.onPedal(function (on) { if (!!on !== pedalState) setPedal(on, true); });
  // 失焦 / 切后台时只释放发声，延音档位保持不变（allOff 不再清踏板）
  window.addEventListener('blur', function () { Audio.allOff(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) Audio.allOff();
  });

  // ---------- 初级：迷你五线谱与历史 ----------
  var history = [];
  function staffBase() {
    var top = 14, ls = 10, s = '';
    for (var i = 0; i < 5; i++) s += '<line x1="8" y1="' + (top + i * ls) + '" x2="332" y2="' + (top + i * ls) + '" style="stroke:var(--sub);opacity:.42" stroke-width="1.2"/>';
    s += '<text x="12" y="66" font-size="38" style="fill:var(--accent);font-family:Segoe UI Symbol,Apple Symbols,serif">𝄞</text>';
    return s;
  }
  function miniStaffBuild() {
    var svg = $('#miniScore');
    svg.innerHTML = staffBase() + '<text x="220" y="90" text-anchor="middle" font-size="11" style="fill:var(--sub)">按下琴键，查看五线谱位置</text>';
  }
  function miniStaffShow(midi) {
    var svg = $('#miniScore');
    if (!svg) return;
    var top = 14, ls = 10, bot = 54, cx = 220;
    var di = dia(midi), y = bot - (di - 30) * (ls / 2);
    var inView = y > 4 && y < 78;
    var cy = clamp(y, 8, 76);
    var s = staffBase();
    // 加线
      for (var d = 28; d >= di; d -= 2) { var ly = bot - (d - 30) * (ls / 2); if (ly > 3 && ly < 80) s += '<line x1="' + (cx - 11) + '" y1="' + ly + '" x2="' + (cx + 11) + '" y2="' + ly + '" style="stroke:var(--ink)" stroke-width="1"/>'; }
      for (var d2 = 40; d2 <= di; d2 += 2) { var ly2 = bot - (d2 - 30) * (ls / 2); if (ly2 > 3 && ly2 < 80) s += '<line x1="' + (cx - 11) + '" y1="' + ly2 + '" x2="' + (cx + 11) + '" y2="' + ly2 + '" style="stroke:var(--ink)" stroke-width="1"/>'; }
      var stemUp = y > 34;
      s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="5.6" ry="4.2" transform="rotate(-16 ' + cx + ' ' + cy + ')" style="fill:var(--accent)" opacity="' + (inView ? 1 : .55) + '"/>';
      s += '<line x1="' + (stemUp ? cx + 5 : cx - 5) + '" y1="' + cy + '" x2="' + (stemUp ? cx + 5 : cx - 5) + '" y2="' + (stemUp ? cy - 24 : cy + 24) + '" style="stroke:var(--accent)" stroke-width="1.5" opacity="' + (inView ? 1 : .55) + '"/>';
      if (IS_SHARP[pcOf(midi)]) s += '<text x="' + (cx - 18) + '" y="' + (cy + 4) + '" font-size="13" style="fill:var(--ink)">♯</text>';
      s += '<text x="' + cx + '" y="90" text-anchor="middle" font-size="11" font-weight="700" style="fill:var(--accent)">' + nameOf(midi) + ' · ' + Songs.solfege(midi) + '</text>';
    svg.innerHTML = s;
    $('#miniStaff').querySelector('.ms-hint').style.display = 'none';
    svg.style.display = 'block';
  }
  function showBasicNote(midi) {
    var el = $('#basicNote');
    el.textContent = nameOf(midi).replace('#', '♯');
    el.classList.add('pulse');
    setTimeout(function () { el.classList.remove('pulse'); }, 120);
    $('#basicMeta').innerHTML = '唱名 <b>' + Songs.solfege(midi) + '</b> · 简谱 <b>' + Songs.jianpu(midi) +
      '</b> · 第 <b>' + (Math.floor(midi / 12) - 1) + '</b> 八度<br>MIDI <b>' + midi + '</b> · <b>' +
      Audio.midiToFreq(midi).toFixed(1) + ' Hz</b>';
    miniStaffShow(midi);
    history.unshift(midi);
    if (history.length > 8) history.pop();
    var html = '';
    history.forEach(function (m) {
      html += '<span' + (IS_SHARP[pcOf(m)] ? ' class="acc"' : '') + '><b>' + nameOf(m).replace('#', '♯') +
        '</b><i>' + Songs.solfege(m) + '</i></span>';
    });
    for (var k = history.length; k < 8; k++) html += '<span class="ph"></span>';
    $('#hist').innerHTML = html;
  }

  // ---------- 演奏会话 ----------
  var ses = null;
  function Session(song, mode) {
    this.song = song;
    this.mode = mode;
    this.tempo = mode === 'advanced' ? CFG.advTempo : CFG.proTempo;
    this.ms = 60000 / (song.bpm * this.tempo / 100);
    this.winSec = (CFG.win / 1000) * (mode === 'proficient' ? 1.5 : 1);
    this.notes = song.rhNotes.map(function (n) {
      return { beat:n.beat, dur:n.dur, midi:n.midi, state:'', delta:0, hitAt:null };
    });
    this.lh = song.lhNotes.map(function (n) { return { beat:n.beat, dur:n.dur, midi:n.midi, played:false }; });
    this.log = [];
    // 预备拍：正式第 1 拍之前先给一小节节拍器；关闭时沿用 1.8s 静默准备
    this.countIn = CFG.countIn ? song.beatsPerBar : 0;
    this.countBeat = -1e9;
    this.started = false;
    this.paused = false;
    this.pauseAt = 0;
    this.t0 = performance.now() + (this.countIn ? 300 : 1800) + this.countIn * this.ms;
    this.run = true;
    this.lastBeat = -1;
    this.s = { hit:0, bad:0, skip:0, combo:0, maxCombo:0, sumAbs:0 };
  }
  // 拍位换算：暂停期间冻结在暂停点，恢复后（t0 已整体后移）继续接上
  Session.prototype.beat = function (now) {
    var t = this.paused ? this.pauseAt : now;
    return (t - this.t0) / this.ms;
  };
  Session.prototype.doneAt = function () { return this.t0 + (this.song.beats + 1.5) * this.ms; };

  // ---------- 判定 ----------
  // 两段式匹配：
  //   1) 先在判定窗内找「音高相同」的待判音符（取最近的一个）→ 命中
  //   2) 找不到音高匹配时，才把窗内最近的「音高不同」目标判为弹错
  //   3) 窗内没有任何目标 → 游离音，只记入曲线，不计命中/错音
  // 相比「先按时间取最近目标再比音高」，这样一次误弹不会剥夺正确音符的命中机会，
  // 弹对时也总能被判为命中；游离音入曲线后，重合度不再被系统性高估。
  function judge(midi, nowSec) {
    if (!ses || !ses.run || ses.paused) return '';
    var latMs = CFG.latency || 0;                        // 判定延迟补偿（正值 = 设备偏晚）
    var beat = (nowSec * 1000 - latMs) / ses.ms;
    var winBeat = ses.winSec / (ses.ms / 1000);
    var hit = null, hd = 1e9, bad = null, bd = 1e9;
    ses.notes.forEach(function (n) {
      if (n.state) return;
      var d = Math.abs(n.beat - beat);
      if (d > winBeat) return;
      if (n.midi === midi) { if (d < hd) { hd = d; hit = n; } }
      else if (d < bd) { bd = d; bad = n; }
    });
    if (hit) {
      var dh = (beat - hit.beat) * ses.ms;
      hit.hitAt = nowSec; hit.state = 'hit'; hit.delta = dh;
      ses.s.hit++; ses.s.combo++; ses.s.maxCombo = Math.max(ses.s.maxCombo, ses.s.combo);
      ses.s.sumAbs += Math.abs(dh);
      ses.log.push({ beat:beat, time:nowSec, midi:midi, kind:'hit' });
      markKey(midi, 'ok');
      setStatus(ses.mode === 'advanced' ? $('#advStatus') : $('#proStatus'), '√ 正确 ' + fmtMs(dh), 'ok');
      updateHud();
      return 'hit';
    }
    if (bad) {
      var db = (beat - bad.beat) * ses.ms;
      bad.hitAt = nowSec; bad.state = 'bad'; bad.delta = db;
      ses.s.bad++; ses.s.combo = 0;
      ses.log.push({ beat:beat, time:nowSec, midi:midi, kind:'bad' });
      markKey(midi, 'bad');
      hintKey(bad.midi, true); // 自动按下高亮正确键
      setStatus(ses.mode === 'advanced' ? $('#advStatus') : $('#proStatus'), '× 弹错了，已高亮正确键', 'bad');
      updateHud();
      return 'bad';
    }
    // 游离音：远离所有目标的乱弹，如实记入曲线（灰色标记）
    ses.log.push({ beat:beat, time:nowSec, midi:midi, kind:'stray' });
    return '';
  }
  function setStatus(el, text, cls) {
    if (!el) return;
    el.textContent = text;
    el.className = 'status-badge' + (cls ? ' ' + cls : '');
  }
  function updateHud() {
    if (!ses) return;
    var st = ses.s, p = ses.mode === 'advanced' ? 'adv' : 'pro';
    var attempts = st.hit + st.bad;
    $('#' + p + 'Hit').textContent = st.hit;
    $('#' + p + 'Bad').textContent = st.bad;
    $('#' + p + 'Skip').textContent = st.skip;
    if (p === 'adv') $('#advCombo').textContent = st.combo;
    $('#' + p + 'Acc').textContent = attempts ? Math.round(st.hit / attempts * 100) + '%' : '—';
    $('#' + p + 'Dev').textContent = st.hit ? Math.round(st.sumAbs / st.hit) + 'ms' : '—';
    if (p === 'pro') {
      var b = Math.max(0, Math.floor(ses.beat(performance.now())));
      $('#proPos').textContent = (Math.floor(b / ses.song.beatsPerBar) + 1) + ' / ' + (b % ses.song.beatsPerBar + 1);
    }
  }
  function overlap(s) {
    var total = s.song.rhNotes.length || 1, w = 0;
    s.notes.forEach(function (n) {
      if (n.state === 'hit') w += clamp(1 - Math.abs(n.delta) / (CFG.win * 2.2), .3, 1);
    });
    var time = w / total, prec = s.s.hit / Math.max(1, s.s.hit + s.s.bad);
    return Math.round((time * .74 + prec * .26) * 100);
  }

  // ---------- 瀑布流 Canvas ----------
  function sizeCanvas(c) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = c.clientWidth || 600, h = c.clientHeight || 210;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g:g, w:w, h:h };
  }
  function cssVar(name) { return getComputedStyle(document.body).getPropertyValue(name).trim(); }
  function pct2px(pct, kb, w) {
    if (!kb || !kb.total) return w / 2;
    var r = kb.el.parentElement;
    var vis = r ? r.clientWidth : w;
    var scroll = r ? r.scrollLeft : 0;
    var scale = Math.max(vis / Math.max(kb.total, vis), 1);
    return (pct / 100 * kb.total - scroll) * scale;
  }
  function fall() {
    if (!ses || ses.mode !== 'advanced') return;
    var o = sizeCanvas($('#waterfall')), g = o.g, W = o.w, H = o.h;
    var beat = ses.beat(performance.now());
    var bg = cssVar('--card') || '#fffdf8';
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var line = H - 16, look = 4.5, unit = (H - 30) / look;
    var kb = kbGeom, song = ses.song;

    // 小节线 / 拍线
    for (var b = Math.floor(beat) - 1; b < beat + look; b++) {
      if (b < 0) continue;
      var y = line - (b - beat) * unit;
      var bar = b % song.beatsPerBar === 0;
      g.strokeStyle = bar ? (cssVar('--accent') + '55') : (cssVar('--line') || '#e8dcc4');
      g.lineWidth = bar ? 1.6 : 1;
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      if (bar) {
        g.fillStyle = cssVar('--sub') || '#8b7a63'; g.font = '10px system-ui,sans-serif';
        g.fillText('第 ' + (b / song.beatsPerBar + 1) + ' 小节', 8, y - 4);
      }
    }
    // 白键导引线 & C 音列
    kb.layout.forEach(function (k) {
      if (k.black) return;
      var x = pct2px(k.pct + (kb.whiteW / 2) / kb.total * 100, kb, W);
      var isC = k.midi % 12 === 0;
      g.strokeStyle = isC ? (cssVar('--accent') + '55') : (cssVar('--line') + '80');
      g.lineWidth = isC ? 1.4 : 1;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, line); g.stroke();
    });

    var pctMap = {};
    kb.layout.forEach(function (k) { pctMap[k.midi] = k.pct; });
    function drawNote(n, hand) {
      var pct = pctMap[n.midi];
      if (pct == null) return;
      var y2 = line - (n.beat - beat) * unit;
      var h2 = Math.max(n.dur * unit, 14), top = y2 - h2;
      if (y2 < -20 || top > H + 20) return;
      var x = pct2px(pct, kb, W);
      var bw = Math.max(kb.whiteW * .8, 14) * (hand ? .6 : 1);
      var col = hand ? '#7b8a96' : (n.state === 'hit' ? cssVar('--ok') :
        n.state === 'bad' ? cssVar('--bad') : n.state === 'skip' ? '#aaa08c' : cssVar('--accent'));
      g.globalAlpha = n.state === 'skip' ? .45 : 1;
      g.fillStyle = col;
      g.beginPath(); g.roundRect ? g.roundRect(x - bw / 2, top, bw, h2, 5) : g.rect(x - bw / 2, top, bw, h2);
      g.fill(); g.globalAlpha = 1;
      if (n.state === 'hit') { g.fillStyle = '#fff'; g.font = '700 12px system-ui,sans-serif'; g.fillText('√', x - 4, top + 13); }
      else if (n.state === 'bad') { g.fillStyle = '#fff'; g.font = '700 11px system-ui,sans-serif'; g.fillText('×', x - 3, top + 13); }
      if (!n.state && Math.abs(n.beat - beat) * ses.ms < CFG.win * 1.4) {
        g.strokeStyle = cssVar('--ink'); g.lineWidth = 2;
        g.beginPath(); g.roundRect ? g.roundRect(x - bw / 2 - 2, top - 2, bw + 4, h2 + 4, 6) : g.rect(x - bw / 2 - 2, top - 2, bw + 4, h2 + 4);
        g.stroke();
      }
    }
    ses.lh.forEach(function (n) { if (CFG.lh) drawNote({ beat:n.beat, dur:n.dur, midi:n.midi, state:'' }, true); });
    ses.notes.forEach(function (n) { drawNote(n, false); });
    // 判定线
    g.fillStyle = (cssVar('--accent') + '33'); g.fillRect(0, line - 10, W, 18);
    g.strokeStyle = cssVar('--accent'); g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(0, line); g.lineTo(W, line); g.stroke();
    if (beat < -.2) {
      g.fillStyle = cssVar('--ink'); g.font = '600 15px system-ui,sans-serif'; g.textAlign = 'center';
      g.fillText('准备…', W / 2, H / 2); g.textAlign = 'left';
    }
  }

  // ---------- 五线谱 Canvas（大谱表） ----------
  var SC = { pxPerBeat: 62, x0: 86, treTop: 40, basTop: 132, ls: 9 };
  function staffWidth(song) { return Math.ceil(SC.x0 + song.beats * SC.pxPerBeat + 60); }
  function staffY(midi, clef) {
    var ref = clef === 'treble' ? dia(71) : dia(50); // B4=高音谱表中线, D3=低音谱表中线
    var base = clef === 'treble' ? SC.treTop + 2 * SC.ls : SC.basTop + 2 * SC.ls;
    return base - (dia(midi) - ref) * (SC.ls / 2);
  }
  function previewSession() {
    var song = Songs.songs[CFG.songIdx];
    return { song: song, mode: 'proficient',
      notes: song.rhNotes.map(function (n) { return { beat:n.beat, dur:n.dur, midi:n.midi, state:'' }; }),
      lh: song.lhNotes, beat: function () { return -1; } };
  }
  function drawStaff() {
    var s = ses && ses.mode === 'proficient' ? ses : previewSession();
    var c = $('#scoreCanvas'), W = staffWidth(s.song), H = 192;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.style.width = W + 'px'; c.style.height = H + 'px';
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var ink = cssVar('--ink'), sub = cssVar('--sub'), lineCol = cssVar('--line'), acc = cssVar('--accent');
    g.fillStyle = cssVar('--card'); g.fillRect(0, 0, W, H);

    // 两组五线
    [SC.treTop, SC.basTop].forEach(function (top) {
      for (var i = 0; i < 5; i++) {
        g.strokeStyle = lineCol; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, top + i * SC.ls); g.lineTo(W, top + i * SC.ls); g.stroke();
      }
    });
    // 连谱表括号 & 谱号
    g.strokeStyle = ink; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(SC.x0 - 24, SC.treTop); g.lineTo(SC.x0 - 24, SC.basTop + 4 * SC.ls); g.stroke();
    g.beginPath(); g.moveTo(SC.x0 - 30, SC.treTop + 2); g.lineTo(SC.x0 - 18, SC.treTop + 2);
    g.moveTo(SC.x0 - 30, SC.basTop + 4 * SC.ls - 2); g.lineTo(SC.x0 - 18, SC.basTop + 4 * SC.ls - 2); g.stroke();
    g.fillStyle = acc; g.font = '38px serif';
    g.fillText('𝄞', 40, SC.treTop + 4 * SC.ls + 6);
    g.fillText('𝄢', 44, SC.basTop + 4 * SC.ls + 2);
    // 拍号
    g.fillStyle = ink; g.font = '700 12px serif';
    g.fillText(String(s.song.beatsPerBar), SC.x0 - 16, SC.treTop + 2 * SC.ls - 3);
    g.fillText('4', SC.x0 - 16, SC.treTop + 4 * SC.ls - 3);
    g.fillText(String(s.song.beatsPerBar), SC.x0 - 16, SC.basTop + 2 * SC.ls - 3);
    g.fillText('4', SC.x0 - 16, SC.basTop + 4 * SC.ls - 3);

    // 小节线与小节号
    var bpb = s.song.beatsPerBar;
    for (var b = 0; b <= s.song.beats; b += bpb) {
      var x = SC.x0 + b * SC.pxPerBeat;
      g.strokeStyle = ink; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, SC.treTop); g.lineTo(x, SC.basTop + 4 * SC.ls); g.stroke();
      g.fillStyle = sub; g.font = '10px system-ui,sans-serif';
      g.fillText(String(b / bpb + 1), x + 3, 14);
    }
    // 音符
    function noteGlyph(n, hand, idx) {
      if (hand && !CFG.lh) return;
      var clef = hand ? 'bass' : 'treble';
      var y = staffY(n.midi, clef);
      var x = SC.x0 + n.beat * SC.pxPerBeat + 8;
      var state = hand ? '' : s.notes[idx].state;
      var col = state === 'hit' ? cssVar('--ok') : state === 'bad' ? cssVar('--bad') :
        state === 'skip' ? sub : ink;
      // 加线
      var top = clef === 'treble' ? SC.treTop : SC.basTop;
      g.strokeStyle = lineCol; g.lineWidth = 1;
      for (var ly = top; ly >= y + SC.ls * .6; ly -= SC.ls * 2) {
        g.beginPath(); g.moveTo(x - 9, ly); g.lineTo(x + 9, ly); g.stroke();
      }
      for (var ly2 = top + 4 * SC.ls; ly2 <= y - SC.ls * .6; ly2 += SC.ls * 2) {
        g.beginPath(); g.moveTo(x - 9, ly2); g.lineTo(x + 9, ly2); g.stroke();
      }
      // 升降号
      if (IS_SHARP[pcOf(n.midi)]) {
        g.fillStyle = col; g.font = '13px serif'; g.fillText('♯', x - 15, y + 4);
      }
      // 符头 + 符干
      g.fillStyle = col;
      g.beginPath(); g.ellipse(x, y, 5.2, 3.9, -0.28, 0, Math.PI * 2); g.fill();
      g.strokeStyle = col; g.lineWidth = 1.4;
      var up = y > (top + 2 * SC.ls);
      g.beginPath(); g.moveTo(x + (up ? 4.5 : -4.5), y);
      g.lineTo(x + (up ? 4.5 : -4.5), up ? y - 23 : y + 23); g.stroke();
      if (state === 'hit') { g.fillStyle = cssVar('--ok'); g.font = '700 10px system-ui,sans-serif'; g.fillText('√', x - 3, y - 26); }
      else if (state === 'bad') { g.fillStyle = cssVar('--bad'); g.font = '700 10px system-ui,sans-serif'; g.fillText('×', x - 3, y - 26); }
    }
    if (CFG.lh) s.lh.forEach(function (n, i) { noteGlyph(n, true, i); });
    s.notes.forEach(function (n, i) { noteGlyph(n, false, i); });
    // 播放头（仅开始后显示）
    var beat = s.beat(performance.now());
    if (beat >= 0) {
      var px = SC.x0 + beat * SC.pxPerBeat;
      g.strokeStyle = cssVar('--bad'); g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(px, 4); g.lineTo(px, H - 4); g.stroke();
      g.fillStyle = cssVar('--bad'); g.beginPath(); g.arc(px, 8, 3.5, 0, 6.284); g.fill();
      var sc = $('#scoreScroll');
      if (sc && Math.abs(px - sc.scrollLeft - sc.clientWidth * .35) > sc.clientWidth * .35) {
        sc.scrollLeft = Math.max(0, px - sc.clientWidth * .35);
      }
    }
  }

  // ---------- 曲线对比 ----------
  function drawCurve(canvas, s, song) {
    if (!canvas || !s) return;
    var o = sizeCanvas(canvas), g = o.g, W = o.w, H = o.h;
    var padL = 42, padR = 12, padT = 12, padB = 22;
    g.fillStyle = cssVar('--card') || '#fffdf8'; g.fillRect(0, 0, W, H);
    var mel = song.rhNotes;
    var pmin = 1e9, pmax = -1e9;
    mel.forEach(function (n) { pmin = Math.min(pmin, n.midi); pmax = Math.max(pmax, n.midi); });
    // 游离音不参与折线与音域计算，单独用灰点标出
    var played = s.log.filter(function (l) { return l.kind !== 'stray'; });
    var strays = s.log.filter(function (l) { return l.kind === 'stray'; });
    played.forEach(function (l) { pmin = Math.min(pmin, l.midi); pmax = Math.max(pmax, l.midi); });
    pmin -= 2; pmax += 2;
    var T = song.beats;
    var iw = Math.max(W - padL - padR, 20), ih = Math.max(H - padT - padB, 60);
    function X(b) { return padL + clamp(b / T, 0, 1) * iw; }
    function Y(p) { return padT + (1 - (p - pmin) / Math.max(pmax - pmin, 1)) * ih; }
    function atMel(b) {
      var f = null;
      for (var i = 0; i < mel.length; i++) if (mel[i].beat <= b) f = mel[i];
      return f ? f.midi : null;
    }
    function atPlay(b) {
      var f = null;
      for (var i = 0; i < played.length; i++) if (played[i].beat <= b) f = played[i];
      return f ? f.midi : null;
    }
    g.font = '9px ui-monospace,Consolas,monospace';
    var tstep = Math.max(1, Math.round(T / 8));
    for (var b = 0; b <= T; b += tstep) {
      g.strokeStyle = cssVar('--line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(X(b), padT); g.lineTo(X(b), padT + ih); g.stroke();
      g.fillStyle = cssVar('--sub'); g.fillText(String(b) + '拍', X(b) + 2, H - 6);
    }
    for (var c = Math.ceil(pmin / 12) * 12; c <= pmax; c += 12) {
      g.strokeStyle = (cssVar('--accent') + '55'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(padL, Y(c)); g.lineTo(padL + iw, Y(c)); g.stroke();
      g.fillStyle = cssVar('--accent'); g.fillText('C' + (c / 12 - 1), 3, Y(c) + 3);
    }
    // 偏差带
    var N = 140;
    for (var i = 0; i < N; i++) {
      var bt = i / N * T, tp = atMel(bt), ap = atPlay(bt);
      if (tp == null || ap == null) continue;
      var y1 = Y(tp), y2 = Y(ap);
      g.fillStyle = Math.abs(tp - ap) <= 1 ? 'rgba(46,158,91,.22)' : 'rgba(207,74,58,.16)';
      g.fillRect(X(bt), Math.min(y1, y2), Math.max(iw / N, 1) * .98, Math.abs(y2 - y1) || 1);
    }
    function poly(pts, color, w, dash) {
      g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []);
      g.beginPath(); pts.forEach(function (p, i) { if (i === 0) g.moveTo(X(p.beat), Y(p.midi)); else g.lineTo(X(p.beat), Y(p.midi)); });
      g.stroke(); g.setLineDash([]);
    }
    poly(mel.map(function (n) { return { beat:n.beat, midi:n.midi }; }), cssVar('--ink'), 2.4, null);
    poly(played.map(function (l) { return { beat:l.beat, midi:l.midi }; }), cssVar('--bad'), 2, [5, 3]);
    // 游离音：灰色小点，表示与乐谱无关的额外弹奏
    strays.forEach(function (l) {
      g.fillStyle = 'rgba(140,125,105,.75)';
      g.beginPath(); g.arc(X(l.beat), Y(l.midi), 2.4, 0, 6.284); g.fill();
    });
    s.notes.forEach(function (n) {
      if (n.state !== 'hit') return;
      g.fillStyle = cssVar('--ok'); g.beginPath(); g.arc(X(n.beat), Y(n.midi), 3, 0, 6.284); g.fill();
    });
    // 播放头
    var cb = s.run ? clamp(s.beat(performance.now()), 0, T) : null;
    if (cb != null) {
      g.strokeStyle = cssVar('--accent'); g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(X(cb), padT - 4); g.lineTo(X(cb), padT + ih + 4); g.stroke();
    }
    g.fillStyle = cssVar('--sub'); g.font = '500 9px system-ui,sans-serif';
    g.save(); g.translate(10, padT + ih / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center';
    g.fillText('音高 ↑', 0, 0); g.restore();
  }

  // ---------- 游戏循环 ----------
  function startGame(mode) {
    stopGame();
    var song = Songs.songs[CFG.songIdx];
    var sr = songRange(song);
    buildKeyboard(mode === 'advanced' ? $('#kbAdv') : $('#kbPro'), sr[0], sr[1], 'both');
    centreKey(clamp(Math.round((song.minMidi + song.maxMidi) / 2), sr[0], sr[1]));
    ses = new Session(song, mode);
    CFG.mode = mode; save();
    $('#chartCard').classList.remove('show');
    $('#report').classList.remove('show');
    setStatus(mode === 'advanced' ? $('#advStatus') : $('#proStatus'), '准备…');
    updateCtrlButtons();
    if (mode === 'advanced') {
      $('#advBadge').textContent = '准备…';
      updateHud();
    } else {
      $('#scoreScroll').scrollLeft = 0;
      drawStaff();
      updateHud();
    }
    requestAnimationFrame(loop);
  }
  function stopGame() {
    if (ses) ses.run = false;
    cancelAnimationFrame(state.raf);
    Audio.allOff();
    // 注意：这里不碰延音。停止 / 重来 / 换曲都不应改变用户设定的延音档位
    clearHints();
    updateCtrlButtons();
  }
  function updateCtrlButtons() {
    var running = !!(ses && ses.run);
    var paused = !!(ses && ses.paused);
    $('#advStart').disabled = running; $('#proStart').disabled = running;
    $('#advStop').disabled = !running; $('#proStop').disabled = !running;
    var ap = $('#advPause'), pp = $('#proPause');
    if (ap) { ap.disabled = !running; ap.textContent = paused ? '▶ 继续' : '⏸ 暂停'; }
    if (pp) { pp.disabled = !running; pp.textContent = paused ? '▶ 继续' : '⏸ 暂停'; }
  }
  // 暂停 / 继续：暂停期间拍位整体后移，不会把未弹的音符误判成漏弹
  function pauseGame() {
    if (!ses || !ses.run || ses.paused) return;
    ses.paused = true;
    ses.pauseAt = performance.now();
    Audio.allOff();
    setStatus(ses.mode === 'advanced' ? $('#advStatus') : $('#proStatus'), '已暂停');
    updateCtrlButtons();
  }
  function resumeGame() {
    if (!ses || !ses.run || !ses.paused) return;
    ses.t0 += performance.now() - ses.pauseAt;
    ses.paused = false;
    setStatus(ses.mode === 'advanced' ? $('#advStatus') : $('#proStatus'), '弹奏中…');
    updateCtrlButtons();
  }
  function togglePause() { if (ses && ses.paused) resumeGame(); else pauseGame(); }
  function stopSession(mode, label) {
    stopGame();
    ses = null;
    setStatus(mode === 'advanced' ? $('#advStatus') : $('#proStatus'), label);
    updateHud();
    updateCtrlButtons();
  }
  // 重来：清零成绩与判定标记，回到准备态（不自动开始）
  function resetSession(mode) {
    stopSession(mode, '准备');
    $('#chartCard').classList.remove('show');
    $('#report').classList.remove('show');
    $$('.key .mark').forEach(function (m) { m.textContent = ''; m.className = 'mark'; });
    var p = mode === 'advanced' ? 'adv' : 'pro';
    ['Hit', 'Bad', 'Skip'].forEach(function (k) { $('#' + p + k).textContent = '0'; });
    ['Acc', 'Dev'].forEach(function (k) { $('#' + p + k).textContent = '—'; });
    if (p === 'adv') { $('#advCombo').textContent = '0'; $('#advBadge').textContent = '等待开始'; }
    else $('#scoreScroll').scrollLeft = 0;
    var c = mode === 'advanced' ? $('#waterfall') : $('#scoreCanvas');
    if (c) {
      var g = c.getContext('2d');
      g.fillStyle = cssVar('--card') || '#fffdf8';
      g.fillRect(0, 0, c.width, c.height);
    }
  }
  function loop() {
    if (!ses || !ses.run) return;
    var now = performance.now(), beat = ses.beat(now);
    var sec = (now - ses.t0) / 1000;
    var statusEl = ses.mode === 'advanced' ? $('#advStatus') : $('#proStatus');

    // 暂停：画面与判定全部冻结（拍位在恢复时整体后移，音符不会被误判漏弹）
    if (ses.paused) { state.raf = requestAnimationFrame(loop); return; }

    // 预备拍（吸气拍）：正式开弹前先给一小节节拍器，孩子才接得上
    if (ses.countIn > 0 && beat < 0) {
      var ci = Math.ceil(beat);
      if (ci > ses.countBeat) {
        ses.countBeat = ci;
        Audio.click(ci % ses.song.beatsPerBar === 0);
        setStatus(statusEl, '预备 ' + (ses.countIn + ci + 1) + ' / ' + ses.countIn);
      }
    } else if (beat >= 0 && !ses.started) {
      ses.started = true;
      setStatus(statusEl, '弹奏中…');
    }
    // 节拍器
    if (beat >= 0 && beat < ses.song.beats && Math.floor(beat) > ses.lastBeat) {
      ses.lastBeat = Math.floor(beat);
      var metroOn = ses.mode === 'advanced' ? CFG.advMetro : CFG.proMetro;
      if (metroOn) Audio.click(beat % ses.song.beatsPerBar === 0);
    }
    // 左手伴奏自动发声
    if (CFG.lh) {
      ses.lh.forEach(function (n) {
        if (!n.played && beat >= n.beat && beat < n.beat + .5) {
          n.played = true; Audio.demo(n.midi, .55);
        }
      });
    }
    // 示范声（进阶 / 熟练均可开，默认关，不抢用户实际按键的声音）
    var demoOn = ses.mode === 'advanced' ? CFG.advDemo : CFG.proDemo;
    if (demoOn) {
      ses.notes.forEach(function (n) {
        if (!n.demoed && beat >= n.beat && beat < n.beat + .5) { n.demoed = true; Audio.demo(n.midi, .45); }
      });
    }
    // 熟练模式：自动按键提示
    if (ses.mode === 'proficient' && CFG.proHint) {
      var nxt = ses.notes.find(function (n) { return !n.state && n.beat >= beat - .1 && n.beat <= beat + .9; });
      if (nxt) hintKey(nxt.midi, true);
    }
    // 超时漏弹
    var winBeat = ses.winSec / (ses.ms / 1000);
    ses.notes.forEach(function (n) {
      if (!n.state && beat > n.beat + winBeat) { n.state = 'skip'; ses.s.skip++; ses.s.combo = 0; updateHud(); }
    });
    if (ses.mode === 'advanced') {
      fall();
      var cur = ses.notes.find(function (n) { return !n.state && Math.abs(n.beat - beat) <= winBeat; });
      $('#advBadge').textContent = beat < 0 ? '准备…' : (cur ? '下一个：' + Songs.noteName(cur.midi) + ' · ' + Songs.jianpu(cur.midi) : '继续');
      if (cur && CFG.advKeyHint) hintKey(cur.midi, true);
    } else {
      drawStaff();
    }
    updateHud();
    if (now > ses.doneAt()) { endGame(); return; }
    state.raf = requestAnimationFrame(loop);
  }
  function endGame() {
    var s = ses, mode = s.mode;
    stopGame();
    var st = s.s, total = s.song.rhNotes.length;
    var acc = total ? Math.round(st.hit / total * 100) : 0;
    var ovl = overlap(s);
    setStatus(mode === 'advanced' ? $('#advStatus') : $('#proStatus'), '完成', 'ok');
    drawCurve($('#mainChart'), s, s.song);
    $('#matchRate').textContent = ovl + '%（命中 ' + st.hit + '/' + total + '）';
    $('#chartCard').classList.add('show');
    // 成绩单
    $('#rpTitle').textContent = '《' + s.song.name + '》演奏报告';
    $('#rpAcc').textContent = acc + '%';
    $('#rpOvl').textContent = ovl + '%';
    $('#rpHit').textContent = st.hit;
    $('#rpBad').textContent = st.bad;
    $('#rpSkip').textContent = st.skip;
    $('#rpDev').textContent = st.hit ? Math.round(st.sumAbs / st.hit) + 'ms' : '—';
    $('#rpGrade').textContent = ovl >= 95 ? '🏆 评级 S · 行云流水' : ovl >= 85 ? '⭐ 评级 A · 弹得很稳' :
      ovl >= 70 ? '👍 评级 B · 再练会更顺' : ovl >= 50 ? '💪 评级 C · 继续加油' : '🌱 评级 D · 慢慢来，先跟弹练熟';
    $('#report').classList.add('show');
    drawCurve($('#rpChart'), s, s.song);
  }
  var state = { raf: 0 };

  // ---------- 曲目选择：类型 chip + 曲目 chip 同一容器横排 ----------
  // 说明：目前每类曲目不多，先用横排 chip（类型在前、曲目紧随），省纵向空间；
  //       以后「经典钢琴曲 / 流行音乐」条目变多，再把这里换成「类型 + 曲目」下拉。
  var CATS = (function () {
    var out = [], seen = {};
    Songs.songs.forEach(function (s) { if (!seen[s.cat]) { seen[s.cat] = 1; out.push(s.cat); } });
    return out;
  })();

  function renderSongButtons() {
    var cur = Songs.songs[CFG.songIdx] || Songs.songs[0];
    var sel = CFG.songCat || 'all';
    if (sel !== 'all' && CATS.indexOf(sel) < 0) sel = 'all';
    CFG.songCat = sel;

    // ---------- 类型行：四个分类 + 「全部」始终可见 ----------
    var th = '<span class="sg-tag">类型</span>';
    th += '<button class="chip cat-chip' + (sel === 'all' ? ' cat-on' : '') + '" data-cat="all">全部<i>' +
      Songs.songs.length + '</i></button>';
    CATS.forEach(function (c) {
      var n = Songs.songs.filter(function (s) { return s.cat === c; }).length;
      th += '<button class="chip cat-chip' + (sel === c ? ' cat-on' : '') + '" data-cat="' + c + '">' + c +
        '<i>' + n + '</i></button>';
    });

    // ---------- 曲目行：选中的分类（全部 → 按分类分组列出全部） ----------
    var ih = '', last = '';
    Songs.songs.forEach(function (s, i) {
      if (sel !== 'all') {
        if (s.cat !== sel) return;
      } else if (s.cat !== last) {
        ih += '<div class="cat-sep">' + s.cat + '</div>'; last = s.cat;
      }
      var star = '★'.repeat(s.tier);
      ih += '<button class="chip' + (i === CFG.songIdx ? ' on' : '') + '" data-i="' + i + '">' +
        s.name + '<span class="tier">' + star + '</span></button>';
    });

    var html = '<div class="song-types">' + th + '</div>' +
      '<div class="song-scroll"><div class="song-items">' + ih + '</div></div>';
    $('#songSeg').innerHTML = html;
    $('#songSeg2').innerHTML = html;
    // 内容超出时给滚动区加渐隐提示
    ['#songSeg', '#songSeg2'].forEach(function (sel) {
      var sc = $(sel + ' .song-scroll'), it = $(sel + ' .song-items');
      if (sc && it) sc.classList.toggle('more', it.scrollHeight > it.clientHeight + 2);
    });
    var s = cur;
    var info = s.origin + ' · ' + s.bpm + ' BPM · ' + s.beatsPerBar + '/4 · 右手 ' +
      s.rhNotes.length + ' 音' + (s.lhNotes.length ? ' + 左手 ' + s.lhNotes.length + ' 音' : '') +
      ' · 曲库共 ' + Songs.songs.length + ' 首 / ' + CATS.length + ' 类';
    var i1 = $('#songInfo'), i2 = $('#songInfo2');
    if (i1) i1.textContent = info;
    if (i2) i2.textContent = info;
    drawStaff();
  }

  function applySong(idx) {
    if (idx == null || isNaN(idx) || idx < 0 || idx >= Songs.songs.length) return;
    resetSession('advanced');
    resetSession('proficient');
    CFG.songIdx = idx; save();
    renderSongButtons();
    rebuildKeyboards();
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.chip') : null;
    if (!b) return;
    if (b.hasAttribute('data-cat')) {
      var cat = b.getAttribute('data-cat');
      CFG.songCat = cat; save();
      var cur = Songs.songs[CFG.songIdx] || Songs.songs[0];
      if (cat !== 'all' && cur.cat !== cat) {
        // 换分类：自动切到该分类第一首
        var list = Songs.songs.filter(function (s) { return s.cat === cat; });
        if (list.length) { applySong(Songs.songs.indexOf(list[0])); return; }
      }
      renderSongButtons();
      return;
    }
    if (b.hasAttribute('data-i')) applySong(+b.getAttribute('data-i'));
  });

  // ---------- 模式切换 ----------
  function switchMode(mode) {
    closeFullscreen();
    stopGame();
    CFG.mode = mode; save();
    $$('.mode').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === mode); });
    $$('.panel').forEach(function (p) { p.classList.toggle('active', p.id === 'panel-' + mode); });
    $('#chartCard').classList.remove('show');
    // 延音按模式切换：初级默认关，进阶 / 熟练默认开；
    // 用户手动改过的档位会按模式各自记住，这里恢复当前模式记住的值
    setPedal(pedalRemembered(mode));
    if (mode === 'basic') {
      $('#basicNote').textContent = '—';
      $('#basicMeta').innerHTML = '按下任意琴键开始<br><b>电脑键盘：Z~M 低音 · A~J 中音 · Q~U 高音</b>';
    }
    if (mode === 'proficient') drawStaff();
  }
  $$('.mode').forEach(function (b) { b.addEventListener('click', function () { switchMode(b.dataset.mode); }); });

  function toast(text, kind) {
    var t = $('#toast');
    t.textContent = text; t.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.className = 'toast'; }, 2600);
  }

  // ---------- 基础工具栏 ----------
  $('#themeBtn').addEventListener('click', function () {
    CFG.theme = document.body.classList.contains('dark') ? 'light' : 'dark';
    applyTheme(); save();
    if ($('#chartCard').classList.contains('show')) drawCurve($('#mainChart'), ses, ses.song);
  });
  function applyTheme() {
    document.body.classList.toggle('dark', CFG.theme === 'dark');
    $('#themeBtn').textContent = CFG.theme === 'dark' ? '☀️ 日间' : '🌙 夜间';
  }
  var fsOrigin = null, fsNext = null, fsScoreEl = null, fsScoreOrigin = null, fsScoreNext = null;
  function scoreElForMode() {
    if (CFG.mode === 'advanced') return $('.wf-wrap');
    if (CFG.mode === 'proficient') return $('#scoreScroll');
    return $('#miniStaff');
  }
  function openFullscreen() {
    if (!isMobile() || !isLandscape()) return;
    var overlay = $('#fsOverlay');
    fsScoreEl = scoreElForMode();
    if (!fsScoreEl) return;
    fsScoreOrigin = fsScoreEl.parentNode; fsScoreNext = fsScoreEl.nextSibling;
    $('#fsScoreWrap').appendChild(fsScoreEl);
    var w = $('.panel.active .kb-wrap');
    if (!w) return;
    fsOrigin = w.parentNode; fsNext = w.nextSibling;
    $('#fsKbWrap').appendChild(w);
    overlay.style.display = 'flex';
    document.body.classList.add('kb-fullscreen');
    $('#fsBtn').textContent = '↩ 退出全屏';
    rebuildKeyboards();
    if (ses && ses.run && ses.mode === 'advanced') fall(); else drawStaff();
  }
  function closeFullscreen() {
    var overlay = $('#fsOverlay');
    if (overlay.style.display !== 'flex') return;
    var w = $('#fsKbWrap').firstChild;
    if (w && fsOrigin) {
      if (fsNext) fsOrigin.insertBefore(w, fsNext); else fsOrigin.appendChild(w);
    }
    if (fsScoreEl && fsScoreOrigin) {
      if (fsScoreNext) fsScoreOrigin.insertBefore(fsScoreEl, fsScoreNext);
      else fsScoreOrigin.appendChild(fsScoreEl);
    }
    overlay.style.display = 'none';
    document.body.classList.remove('kb-fullscreen');
    $('#fsBtn').textContent = '⛶ 全屏';
    rebuildKeyboards();
    if (ses && ses.run && ses.mode === 'advanced') fall(); else drawStaff();
  }
  $('#fsBtn').addEventListener('click', function () {
    if ($('#fsOverlay').style.display === 'flex') closeFullscreen(); else openFullscreen();
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#exitFs')) closeFullscreen();
  });
  $('#pedalBtn').addEventListener('click', function () { setPedal(!pedalState, true); this.blur(); });

  // ---------- 初级设置 ----------
  $('#rangeSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-range]');
    if (!b || b.classList.contains('lock')) return;
    CFG.range = b.dataset.range; CFG.rangeTouched = true; save(); syncUI(); rebuildKeyboards();
  });
  $('#baseSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-base]');
    if (!b) return;
    CFG.base = +b.dataset.base; save(); syncUI(); rebuildKeyboards();
  });
  $('#labelSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-label]');
    if (!b) return;
    CFG.label = b.dataset.label; save(); syncUI(); rebuildKeyboards();
  });
  $('#soundToggle').addEventListener('click', function () {
    var on = !Audio.getSound(); Audio.setSound(on);
    this.classList.toggle('on', on);
    this.textContent = on ? '🔊 声音：开' : '🔇 声音：关';
  });
  $('#clearMark').addEventListener('click', function () {
    $$('.key .mark').forEach(function (m) { m.textContent = ''; m.className = 'mark'; });
    clearHints();
  });
  $$('#kbBasic, #kbAdv, #kbPro, #fsKbWrap').forEach(function (el) {
    el.addEventListener('scroll', function () { updateScrollHint(el); }, true);
  });

  // ---------- 进阶 / 熟练控制 ----------
  function bindCheck(id, key, fn) {
    var el = $(id);
    el.checked = !!CFG[key];
    el.addEventListener('change', function () { CFG[key] = el.checked; save(); if (fn) fn(); });
  }
  bindCheck('#advKeyHint', 'advKeyHint');
  bindCheck('#advMetro', 'advMetro');
  bindCheck('#advDemo', 'advDemo');
  bindCheck('#proHint', 'proHint');
  bindCheck('#proMetro', 'proMetro');
  bindCheck('#proDemo', 'proDemo');
  bindCheck('#advLh', 'lh', function () { $('#proLh').checked = CFG.lh; });
  bindCheck('#proLh', 'lh', function () { $('#advLh').checked = CFG.lh; });
  function bindTempo(id, valId, key) {
    var el = $(id);
    el.value = CFG[key]; $(valId).textContent = CFG[key] + '%';
    el.addEventListener('input', function () {
      CFG[key] = +el.value; $(valId).textContent = CFG[key] + '%'; save();
      if (ses && ses.mode === (key === 'advTempo' ? 'advanced' : 'proficient')) ses.tempo = CFG[key], ses.ms = 60000 / (ses.song.bpm * CFG[key] / 100);
    });
  }
  bindTempo('#advTempo', '#advTempoVal', 'advTempo');
  bindTempo('#proTempo', '#proTempoVal', 'proTempo');
  $('#advStart').addEventListener('click', function () { if (!(ses && ses.run)) startGame('advanced'); });
  $('#advStop').addEventListener('click', function () { stopSession('advanced', '已停止'); });
  $('#advRetry').addEventListener('click', function () { resetSession('advanced'); });
  $('#advPause').addEventListener('click', togglePause);
  $('#proStart').addEventListener('click', function () { if (!(ses && ses.run)) startGame('proficient'); });
  $('#proStop').addEventListener('click', function () { stopSession('proficient', '已停止'); });
  $('#proRetry').addEventListener('click', function () { resetSession('proficient'); });
  $('#proPause').addEventListener('click', togglePause);

  // ---------- 设置抽屉 ----------
  var drawer = $('#drawer');
  $('#gearBtn').addEventListener('click', function () { drawer.classList.add('show'); });
  $('#drawerClose').addEventListener('click', function () { drawer.classList.remove('show'); });
  drawer.addEventListener('click', function (e) { if (e.target === drawer) drawer.classList.remove('show'); });
  $('#timbreSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-timbre]'); if (!b) return;
    CFG.timbre = b.dataset.timbre; Audio.setTimbre(CFG.timbre); save(); syncUI();
  });
  $('#wrongSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-wrong]'); if (!b) return;
    CFG.wrongSound = b.dataset.wrong; save(); syncUI();
  });
  $('#volume').addEventListener('input', function () {
    CFG.volume = +this.value; Audio.setVolume(CFG.volume); save(); syncUI();
  });
  $('#reverb').addEventListener('input', function () {
    CFG.reverb = +this.value; Audio.setReverb(CFG.reverb); save(); syncUI();
  });
  $('#judgeWin').addEventListener('input', function () {
    CFG.win = +this.value; save(); syncUI();
  });
  $('#judgeLat').addEventListener('input', function () {
    CFG.latency = +this.value; save(); syncUI();
  });
  $('#countIn').addEventListener('change', function () {
    CFG.countIn = this.checked; save();
  });
  $('#midiBtn').addEventListener('click', function () {
    Audio.connectMidi().then(function (r) {
      if (!r.ok) {
        $('#midiState').textContent = r.reason === 'unsupported' ? '当前浏览器不支持 Web MIDI（建议 Chrome / Edge）' : '未授权或连接失败';
        return;
      }
      $('#midiState').textContent = r.count ? ('已连接 ' + r.count + ' 台：' + r.names.join('、')) : '已授权，但未检测到设备';
    });
  });
  $('#resetBtn').addEventListener('click', function () {
    CFG = Object.assign({}, DEF); save(); applyAllCfg(); rebuildKeyboards(); toast('已恢复默认设置', 'ok');
  });
  // 结算弹窗
  function closeReport() { $('#report').classList.remove('show'); }
  $('#rpClose').addEventListener('click', closeReport);
  $('#rpDone').addEventListener('click', closeReport);
  $('#report').addEventListener('click', function (e) { if (e.target === this) closeReport(); });
  $('#rpAgain').addEventListener('click', function () { closeReport(); startGame(CFG.mode === 'advanced' ? 'advanced' : 'proficient'); });

  // ---------- 配置同步 ----------
  function syncUI() {
    $$('#rangeSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.range === CFG.range); });
    $$('#baseSeg button').forEach(function (b) { b.classList.toggle('on', +b.dataset.base === CFG.base); });
    $$('#labelSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.label === CFG.label); });
    $$('#timbreSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.timbre === CFG.timbre); });
    $$('#wrongSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.wrong === CFG.wrongSound); });
    $('#volume').value = CFG.volume; $('#volVal').textContent = CFG.volume + '%';
    $('#reverb').value = CFG.reverb; $('#rvVal').textContent = CFG.reverb + '%';
    $('#judgeWin').value = CFG.win; $('#winVal').textContent = CFG.win + 'ms';
    $('#judgeLat').value = CFG.latency || 0;
    $('#latVal').textContent = (CFG.latency > 0 ? '+' : '') + (CFG.latency || 0) + 'ms';
    if ($('#countIn')) $('#countIn').checked = !!CFG.countIn;
  }
  function applyAllCfg() {
    applyTheme();
    Audio.setTimbre(CFG.timbre); Audio.setVolume(CFG.volume); Audio.setReverb(CFG.reverb);
    $('#advTempo').value = CFG.advTempo; $('#advTempoVal').textContent = CFG.advTempo + '%';
    $('#proTempo').value = CFG.proTempo; $('#proTempoVal').textContent = CFG.proTempo + '%';
    $('#advKeyHint').checked = CFG.advKeyHint; $('#advMetro').checked = CFG.advMetro; $('#advDemo').checked = CFG.advDemo;
    $('#proHint').checked = CFG.proHint; $('#proMetro').checked = CFG.proMetro;
    $('#proDemo').checked = CFG.proDemo; $('#advLh').checked = CFG.lh; $('#proLh').checked = CFG.lh;
    syncUI();
  }
  function applyDevicePolicy() {
    // 88 键开放给桌面端与平板电脑；电脑端默认铺开 88 键，手机端隐藏该选项
    var btn = $('#rangeSeg button[data-range="full"]');
    if (isWide()) btn.classList.remove('lock');
    else {
      btn.classList.add('lock');
      if (CFG.range === 'full') CFG.range = 'three';
    }
    if (isDesktopFull() && !CFG.rangeTouched) CFG.range = 'full';
    // 全屏仅移动端横屏提供；旋转到竖屏时自动退出
    var fsOk = isMobile() && isLandscape();
    $('#fsBtn').style.display = fsOk ? '' : 'none';
    if (!fsOk && $('#fsOverlay').style.display === 'flex') closeFullscreen();
    fit();
  }
  function fit() {
    var h = window.innerHeight, w = window.innerWidth, k;
    if (h <= 520 && w > h) k = clamp(h * .30, 88, 130);
    else if (w < 820 || (window.matchMedia && matchMedia('(pointer:coarse)').matches)) k = clamp(h * .24, 130, 210);
    else k = clamp(h * .22, 150, 220);
    document.documentElement.style.setProperty('--kbh', Math.round(k) + 'px');
  }
  window.addEventListener('resize', function () {
    applyDevicePolicy();
    rebuildKeyboards();
    if (ses && ses.run) {
      if (ses.mode === 'advanced') fall(); else drawStaff();
      if ($('#chartCard').classList.contains('show')) drawCurve($('#mainChart'), ses, ses.song);
    }
  });

  // ---------- 离线缓存（Service Worker） ----------
  // HTML 网络优先、静态资源缓存优先；安装时预缓存核心文件，首次访问后即可离线使用
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        // 发现新版本时给出提示（skipWaiting 已让新版本立即接管，刷新即可用上）
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              toast('已更新到新版本，刷新页面生效');
            }
          });
        });
      }).catch(function () {});
    });
  }

  // ---------- 调试钩子（仅 ?debug=1 时开放，供自动化测试与排查使用） ----------
  if (/[?&]debug=1/.test(location.search)) {
    window.__piano = {
      get ses() { return ses; },
      cfg: function () { return CFG; },
      judge: judge,
      audio: Audio,
      start: startGame,
      stop: stopGame
    };
  }

  // ---------- 初始化 ----------
  function init() {
    applyDevicePolicy();
    applyAllCfg();
    miniStaffBuild();
    var ph = '<span class="ph"></span>';
    $('#hist').innerHTML = ph.repeat(8);
    renderSongButtons();
    rebuildKeyboards();
    switchMode(CFG.mode);
    $('#audioStatus').textContent = Audio.supported ? '🔊 Web Audio 已就绪（离线可用）' : '⚠️ 当前浏览器不支持 Web Audio';
    document.addEventListener('pointerdown', function once() {
      Audio.resume();
      if (Audio.failed()) {
        $('#audioStatus').textContent = '⚠️ 音频初始化失败：请检查浏览器是否被禁止播放声音，或改用 Chrome / Edge';
      }
      document.removeEventListener('pointerdown', once);
    });
  }
  init();
})();
