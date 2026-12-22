/* ============================================================
 * 双声部教学曲库 · 右手旋律 + 简易左手伴奏
 * 音符格式 [起始拍, 时值(拍), MIDI]；"-" 表示休止
 * 均为公版旋律或简化教学编排，节奏规整化便于跟弹判分
 * ============================================================ */
(function () {
  'use strict';

  var LET = { C:0, 'C#':1, D:2, 'D#':3, E:4, F:5, 'F#':6, G:7, 'G#':8, A:9, 'A#':10, B:11 };
  var NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  var SOLF = ['do','re','mi','fa','sol','la','si'];
  var DEG = [0,0,1,1,2,3,3,4,4,5,5,6]; // 半音 -> 自然音级，用于唱名
  var JIANPU = { 0:'1',2:'2',4:'3',5:'4',7:'5',9:'6',11:'7',1:'#1',3:'#2',6:'#4',8:'#5',10:'#6' };

  function toMidi(name) {
    var m = /^([A-G]#?)(-?\d)$/.exec(name);
    if (!m) throw new Error('bad note: ' + name);
    return LET[m[1]] + (parseInt(m[2], 10) + 1) * 12;
  }
  function seq(atBeat, spec) {
    var out = [], t = atBeat;
    String(spec).trim().split(/[\s,]+/).forEach(function (tk) {
      if (!tk || tk === '|') return;
      var parts = tk.split(':'), d = parts[1] ? parseFloat(parts[1]) : 1;
      if (!parts[0]) return;
      if (parts[0] !== '-') out.push([t, d, toMidi(parts[0])]);
      t += d;
    });
    return { notes: out, end: t };
  }
  function track() {
    var res = [];
    for (var i = 0; i < arguments.length; i++) res = res.concat(arguments[i].notes || arguments[i]);
    return res.sort(function (a, b) { return a[0] - b[0] || a[2] - b[2]; });
  }

  var SONGS = [];

  /* ── Ⅰ · 认键与手指准备 ── */
  SONGS.push({
    id:'scale-c', name:'C 大调音阶', origin:'两个八度 · 跟弹认键', tier:1, bpm:84, beatsPerBar:4, key:'C',
    rh: track(seq(0, 'C4 D4 E4 F4 G4 A4 B4 C5'), seq(8, 'C5 B4 A4 G4 F4 E4 D4 C4:2')),
    lh: track(seq(0, 'C3:4 G3:4'), seq(8, 'C3:4 G2:4 G2:2'))
  });
  SONGS.push({
    id:'arp-c', name:'主和弦分解', origin:'C–F–G7–C · 琶音预备', tier:1, bpm:76, beatsPerBar:4, key:'C',
    rh: track(seq(0,'C4 E4 G4 E4'), seq(4,'C4 E4 G4 C5'), seq(8,'B3 D4 F4 A4'), seq(12,'G3 B3 D4 F4')),
    lh: track(seq(0,'C3:2 E3:2'), seq(4,'C3:2 G3:2'), seq(8,'F3:2 A3:2'), seq(12,'G2:2 B2:2'))
  });
  SONGS.push({
    id:'twinkle', name:'小星星', origin:'法国民谣 · 莫扎特 KV265', tier:1, bpm:96, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 C4 G4 G4 | A4 A4 G4:2'), seq(8,'F4 F4 E4 E4 | D4 D4 C4:2'),
      seq(16,'G4 G4 F4 F4 | E4 E4 D4:2'), seq(24,'G4 G4 F4 F4 | E4 E4 D4:2'),
      seq(32,'C4 C4 G4 G4 | A4 A4 G4:2'), seq(40,'F4 F4 E4 E4 | D4 D4 C4:2')),
    lh: track(
      seq(0,'C3:2 E3:2 | A2:2 G2:2'), seq(8,'F2:2 A2:2 | G2:2 E2:2'),
      seq(16,'E2:2 G2:2 | C3:2 B2:2'), seq(24,'E2:2 G2:2 | C3:2 B2:2'),
      seq(32,'C3:2 E3:2 | A2:2 G2:2'), seq(40,'F2:2 A2:2 | G2:2 E2:2'))
  });
  SONGS.push({
    id:'mary', name:'玛丽有只小羔羊', origin:'美国童谣 · 节奏规整版', tier:1, bpm:92, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4 D4 C4 D4'), seq(4,'E4 E4 E4:2'), seq(8,'D4 D4 D4:2'), seq(12,'E4 G4 G4:2'),
      seq(16,'E4 D4 C4 D4'), seq(20,'E4 E4 E4 E4'), seq(24,'E4 D4 D4 E4'), seq(28,'D4:2 C4:2 - -')),
    lh: track(
      seq(0,'C3:2 E3:2'), seq(4,'C3:2 G3:2'), seq(8,'B2:2 G2:2'), seq(12,'C3:2 E3:2'),
      seq(16,'C3:2 E3:2'), seq(20,'C3:2 G3:2'), seq(24,'B2:2 C3:2'), seq(28,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'twotigers', name:'两只老虎', origin:'法国民谣 · 音域集中', tier:1, bpm:104, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 D4 E4 C4'), seq(4,'C4 D4 E4 C4'), seq(8,'E4 F4 G4:2'), seq(12,'E4 F4 G4:2'),
      seq(16,'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4'), seq(22,'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4'),
      seq(28,'C4 G3 C4:2'), seq(32,'C4 G3 C4:2')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'C3:2 G3:2'), seq(8,'C3:2 G3:2'), seq(12,'C3:2 G3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'C3:2 G3:2'), seq(24,'C3:2 G3:2'), seq(28,'G2:2 C3:2'), seq(32,'G2:2 C3:2'))
  });

  /* ── Ⅱ · 入门旋律 ── */
  SONGS.push({
    id:'ode', name:'欢乐颂', origin:'贝多芬《第九交响曲》主题', tier:2, bpm:100, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4 E4 F4 G4'), seq(4,'G4 F4 E4 D4'), seq(8,'C4 C4 D4 E4'), seq(12,'E4:1.5 D4:0.5 D4:2'),
      seq(16,'E4 E4 F4 G4'), seq(20,'G4 F4 E4 D4'), seq(24,'C4 C4 D4 E4'), seq(28,'D4:1.5 C4:0.5 C4:2')),
    lh: track(
      seq(0,'C3:2 E3:2'), seq(4,'G2:2 B2:2'), seq(8,'C3:2 E3:2'), seq(12,'G2:2 G2:2'),
      seq(16,'C3:2 E3:2'), seq(20,'G2:2 B2:2'), seq(24,'C3:2 E3:2'), seq(28,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'birthday', name:'生日快乐', origin:'Mildred Hill（公版） · 3/4', tier:2, bpm:96, beatsPerBar:3, key:'C',
    rh: track(
      seq(0,'G4:0.5 G4:0.5 A4 G4'), seq(3,'C5:1.5 B4:1.5'),
      seq(6,'G4:0.5 G4:0.5 A4 G4'), seq(9,'D5:1.5 C5:1.5'),
      seq(12,'G4:0.5 G4:0.5 G5 E5'), seq(15,'C5 B4 A4'),
      seq(18,'F5:0.5 F5:0.5 E5 C5'), seq(21,'D5:1.5 C5:1.5')),
    lh: track(
      seq(0,'C3:3'), seq(3,'G2:3'), seq(6,'C3:3'), seq(9,'G2:3'),
      seq(12,'C3:3'), seq(15,'F2:3'), seq(18,'C3:3'), seq(21,'G2:1.5 C3:1.5'))
  });
  SONGS.push({
    id:'jingle', name:'铃儿响叮当', origin:'美国民歌 · James Lord Pierpont', tier:2, bpm:116, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4 E4 E4:2'), seq(4,'E4 E4 E4:2'), seq(8,'E4 G4 C4 D4'), seq(12,'E4:4'),
      seq(16,'F4 F4 F4 F4'), seq(20,'F4 E4 E4 E4'), seq(24,'E4 D4 D4 E4'), seq(28,'D4:2 G4:2')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'C3:2 G3:2'), seq(8,'C3:2 G3:2'), seq(12,'C3:2 G3:2'),
      seq(16,'F2:2 C3:2'), seq(20,'C3:2 G3:2'), seq(24,'G2:2 D3:2'), seq(28,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'laputa', name:'天空之城', origin:'教学简化旋律片段 · 3/4', tier:2, bpm:84, beatsPerBar:3, key:'A小',
    rh: track(
      seq(0,'A4 B4 C5:1.5 B4:0.5'), seq(3,'C5 E5 B4:2'),
      seq(6,'A4 B4 C5:1.5 B4:0.5'), seq(9,'C5 F5 E5:2'),
      seq(12,'A4 B4 C5:1.5 B4:0.5'), seq(15,'C5 E5 B4:2'),
      seq(18,'A4 B4 C5:1.5 B4:0.5'), seq(21,'C5 D5 E5:2')),
    lh: track(
      seq(0,'A2:3'), seq(3,'E3:3'), seq(6,'F2:3'), seq(9,'C3:3'),
      seq(12,'D3:3'), seq(15,'A2:3'), seq(18,'D3:3'), seq(21,'E3:3'))
  });

  /* ── Ⅲ · 熟练曲目 ── */
  SONGS.push({
    id:'elise', name:'致爱丽丝', origin:'贝多芬 WoO 59 主题 · 3/8 简化', tier:3, bpm:112, beatsPerBar:3, key:'A小',
    rh: track(
      seq(0,'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5'),
      seq(3,'D5:0.5 C5:0.5 A4:0.5 - - -'),
      seq(6,'C4:0.5 E4:0.5 A4:0.5 B4:1.5 -:0.5'),
      seq(9,'-:0.5 E4:0.5 G#4:0.5 B4:1.5 -:0.5'),
      seq(12,'C4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5'),
      seq(15,'B4:0.5 D5:0.5 C5:0.5 A4:1.5 -:0.5')),
    lh: track(seq(6,'A2:1 E3 A3'), seq(9,'E2:1 B2 E3'), seq(12,'A2:1 E3 A3'), seq(15,'E2:1 B2 E3'))
  });
  SONGS.push({
    id:'canon', name:'卡农', origin:'帕赫贝尔 D 大调 · 主题下行线', tier:3, bpm:72, beatsPerBar:4, key:'D',
    rh: track(
      seq(0,'A5:2 F#5:2'), seq(4,'G5:2 D5:2'), seq(8,'E5:2 C#5:2'), seq(12,'D5:2 A4:2'),
      seq(16,'B4:2 G4:2'), seq(20,'A4:2 E4:2'), seq(24,'F#4:2 D4:2'), seq(28,'E4:2 -:2')),
    lh: track(
      seq(0,'D3:2 A3:2'), seq(4,'A2:2 E3:2'), seq(8,'B2:2 F#3:2'), seq(12,'F#2:2 C#3:2'),
      seq(16,'G2:2 D3:2'), seq(20,'D3:2 A3:2'), seq(24,'G2:2 D3:2'), seq(28,'A2:2 E3:2'))
  });

  /* ── Ⅳ · 经典钢琴曲（公版主题简化编排） ── */
  SONGS.push({
    id:'moonlight', name:'月光奏鸣曲', origin:'经典钢琴 · 贝多芬 Op.27 No.2 第一乐章主题', cat:'经典钢琴曲', tier:3, bpm:66, beatsPerBar:3, key:'C#小',
    rh: track(
      seq(0,'G#4:3'), seq(3,'G#4:0.5 A4:0.5 B4:0.5 C#5:0.5 D#5:0.5 C#5:0.5'),
      seq(6,'B4:0.5 A4:0.5 G#4:0.5 F#4:0.5 E4:0.5 D#4:0.5'), seq(9,'C#4:3'),
      seq(12,'G#4:0.5 B4:0.5 E5:0.5 D#5:0.5 C#5:0.5 B4:0.5'), seq(15,'A4:3'),
      seq(18,'G#4:0.5 C#5:0.5 E5:0.5 D#5:0.5 C#5:0.5 B4:0.5'), seq(21,'A4:3')),
    lh: track(
      seq(0,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(3,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(6,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(9,'G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333'),
      seq(12,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(15,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(18,'F#2:0.333 C#3:0.333 F#3:0.333 F#2:0.333 C#3:0.333 F#3:0.333 F#2:0.333 C#3:0.333 F#3:0.333'),
      seq(21,'G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333'))
  });
  SONGS.push({
    id:'turkish', name:'土耳其进行曲', origin:'经典钢琴 · 莫扎特 K.331 主题', cat:'经典钢琴曲', tier:3, bpm:112, beatsPerBar:2, key:'A小',
    rh: track(
      seq(0,'B4:0.5 A4:0.5 G#4 A4'), seq(2,'C5:2'),
      seq(4,'B4:0.5 A4:0.5 G#4 A4'), seq(6,'E5:2'),
      seq(8,'D5:0.5 C5:0.5 B4 C5'), seq(10,'A4:2'),
      seq(12,'C#5:0.5 D5:0.5 E5:0.5 D5:0.5 C#5 D5'), seq(14,'E5:2'),
      seq(16,'B4:0.5 A4:0.5 G#4 A4'), seq(18,'C5:2'),
      seq(20,'B4:0.5 A4:0.5 G#4 A4'), seq(22,'E5:2')),
    lh: track(
      seq(0,'A2:0.5 E3:0.5 A2:2'), seq(4,'A2:0.5 E3:0.5 A2:2'),
      seq(8,'F2:0.5 C3:0.5 F2:2'), seq(12,'E2:0.5 B2:0.5 E3:2'),
      seq(16,'A2:0.5 E3:0.5 A2:2'), seq(20,'A2:0.5 E3:0.5 A2:2'))
  });
  SONGS.push({
    id:'air-g', name:'G 弦上的咏叹调', origin:'经典钢琴 · 巴赫 BWV 1068 主题', cat:'经典钢琴曲', tier:3, bpm:70, beatsPerBar:4, key:'D',
    rh: track(
      seq(0,'D4:2 - F#4:0.5 E4:0.5'), seq(4,'D4:2 - -'),
      seq(8,'B3:2 - D4:0.5 C#4:0.5'), seq(12,'B3:2 - -'),
      seq(16,'G4:2 - F#4:0.5 E4:0.5'), seq(20,'D4:2 - -'),
      seq(24,'A4:2 - G4:0.5 F#4:0.5'), seq(28,'E4:4')),
    lh: track(
      seq(0,'D3:4'), seq(4,'A2:4'), seq(8,'B2:4'), seq(12,'G2:4'),
      seq(16,'G2:4'), seq(20,'D3:4'), seq(24,'A2:4'), seq(28,'D3:4'))
  });
  SONGS.push({
    id:'swanlake', name:'天鹅湖', origin:'经典钢琴 · 柴可夫斯基 主题', cat:'经典钢琴曲', tier:3, bpm:84, beatsPerBar:4, key:'B小',
    rh: track(
      seq(0,'F#4:2 - B4:0.5 A4:0.5'), seq(4,'G4:2 - F#4:0.5 E4:0.5'),
      seq(8,'D4:2 - C#4:0.5 D4:0.5'), seq(12,'B3:2 - -'),
      seq(16,'F#4:2 - B4:0.5 A4:0.5'), seq(20,'G4:2 - F#4:0.5 E4:0.5'),
      seq(24,'D4:2 - E4:0.5 F#4:0.5'), seq(28,'B4:4')),
    lh: track(
      seq(0,'B2:4'), seq(4,'G2:4'), seq(8,'E2:4'), seq(12,'B2:4'),
      seq(16,'B2:4'), seq(20,'G2:4'), seq(24,'D3:4'), seq(28,'B2:4'))
  });
  SONGS.push({
    id:'gymnopadie', name:'裸体舞曲 No.1', origin:'经典钢琴 · 萨蒂 Gymnopédie', cat:'经典钢琴曲', tier:3, bpm:68, beatsPerBar:3, key:'D',
    rh: track(
      seq(0,'F#5:1.5 - E5:0.5'), seq(3,'D5:2 -'),
      seq(6,'B4:1.5 - A4:0.5'), seq(9,'G4:2 -'),
      seq(12,'F#4:1.5 - E4:0.5'), seq(15,'D4:2 -'),
      seq(18,'E4:1.5 - F#4:0.5'), seq(21,'D4:3')),
    lh: track(
      seq(0,'D3:1 A3 D4'), seq(3,'D3:1 A3 D4'),
      seq(6,'G2:1 D3 G3'), seq(9,'G2:1 D3 G3'),
      seq(12,'A2:1 E3 A3'), seq(15,'A2:1 E3 A3'),
      seq(18,'D3:1 A3 D4'), seq(21,'D3:1 A3 D4'))
  });

  /* ── Ⅴ · 流行音乐（教学简化改编 · 主旋律片段） ── */
  SONGS.push({
    id:'qingtian', name:'晴天', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:2, bpm:92, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4 G4 A4 G4'), seq(4,'E4 D4 C4 D4'),
      seq(8,'E4 G4 A4 G4'), seq(12,'E4 D4 E4:2'),
      seq(16,'F4 A4 C5 A4'), seq(20,'G4 E4 D4 C4'),
      seq(24,'D4 F4 E4 D4'), seq(28,'C4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'F2:2 C3:2'), seq(20,'C3:2 G3:2'), seq(24,'D3:2 A3:2'), seq(28,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'daoxiang', name:'稻香', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:2, bpm:100, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'G4 G4 G4 E4'), seq(4,'D4 C4 D4:2'),
      seq(8,'E4 E4 E4 D4'), seq(12,'C4 D4 E4:2'),
      seq(16,'G4 G4 A4 G4'), seq(20,'E4 D4 C4 D4'),
      seq(24,'E4 G4 E4 D4'), seq(28,'C4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'G2:2 D3:2'), seq(8,'A2:2 E3:2'), seq(12,'F2:2 C3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'F2:2 C3:2'), seq(24,'G2:2 D3:2'), seq(28,'C3:2 G3:2'))
  });
  SONGS.push({
    id:'pingfan', name:'平凡之路', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:2, bpm:84, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 C4 C4 D4'), seq(4,'E4 G4 E4:2'),
      seq(8,'D4 D4 D4 C4'), seq(12,'A3 C4 D4:2'),
      seq(16,'E4 E4 G4 A4'), seq(20,'G4 E4 D4:2'),
      seq(24,'C4 D4 E4 G4'), seq(28,'E4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'A2:2 E3:2'), seq(24,'F2:2 C3:2'), seq(28,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'qifeng', name:'起风了', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:3, bpm:88, beatsPerBar:4, key:'A小',
    rh: track(
      seq(0,'E4 D4 C4 D4'), seq(4,'E4 G4 E4:2'),
      seq(8,'D4 C4 A3 C4'), seq(12,'D4 E4 D4:2'),
      seq(16,'E4 G4 A4 G4'), seq(20,'E4 D4 C4:2'),
      seq(24,'D4 E4 G4 E4'), seq(28,'D4:4')),
    lh: track(
      seq(0,'A2:2 E3:2'), seq(4,'F2:2 C3:2'), seq(8,'C3:2 G3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'A2:2 E3:2'), seq(20,'F2:2 C3:2'), seq(24,'D3:2 A3:2'), seq(28,'E3:2 A3:2'))
  });
  SONGS.push({
    id:'yede', name:'夜的钢琴曲五', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:3, bpm:72, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E5 D5 C5 G4'), seq(4,'A4 G4 E4 G4'),
      seq(8,'F4 E4 D4 C4'), seq(12,'D4 E4 C4:2'),
      seq(16,'E5 D5 C5 G4'), seq(20,'A4 G4 E4 G4'),
      seq(24,'F4 G4 A4 G4'), seq(28,'E4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'A2:2 E3:2'), seq(24,'F2:2 C3:2'), seq(28,'G2:2 C3:2'))
  });

  // 既有曲目补齐分类标签
  SONGS.forEach(function (s) {
    if (s.cat) return;
    s.cat = /^(scale-c|arp-c|twinkle|mary|twotigers)$/.test(s.id) ? '基础练习 · 童谣' :
            /^(ode|birthday|jingle|laputa)$/.test(s.id) ? '入门旋律' : '经典钢琴曲';
  });

  SONGS.forEach(function (s) {
    var maxT = 0;
    s.rh.concat(s.lh || []).forEach(function (n) { maxT = Math.max(maxT, n[0] + n[1]); });
    s.beats = Math.ceil(maxT);
    s.bars = Math.ceil(s.beats / s.beatsPerBar);
    s.rhNotes = s.rh.map(function (n) { return { beat:n[0], dur:n[1], midi:n[2], hand:0 }; });
    s.lhNotes = (s.lh || []).map(function (n) { return { beat:n[0], dur:n[1], midi:n[2], hand:1 }; });
    s.all = s.rhNotes.concat(s.lhNotes).sort(function (a, b) { return a.beat - b.beat || a.midi - b.midi; });
    var pitches = s.all.map(function (n) { return n.midi; });
    s.minMidi = Math.min.apply(null, pitches);
    s.maxMidi = Math.max.apply(null, pitches);
  });

  function noteName(midi) {
    return NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
  }
  function solfege(midi) { return SOLF[DEG[((midi % 12) + 12) % 12]]; }
  function jianpu(midi) {
    var pc = ((midi % 12) + 12) % 12;
    var base = JIANPU[pc] || String(pc);
    var oct = Math.floor(midi / 12) - 5; // C4=60 -> 0
    if (oct > 0) base += new Array(oct + 1).join('·');
    else if (oct < 0) base = new Array(-oct + 1).join('·') + base;
    return base;
  }

  window.PianoSongs = {
    songs: SONGS,
    noteName: noteName,
    solfege: solfege,
    jianpu: jianpu,
    toMidi: toMidi
  };
})();
