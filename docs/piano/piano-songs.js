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
      // 第 4 段为「指法」（1=拇指 … 5=小指），留空则由指法推算模块自动给出
      var fin = parts[2] ? parseInt(parts[2], 10) : 0;
      if (parts[0] !== '-') out.push([t, d, toMidi(parts[0]), fin]);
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
    id:'scale-c', name:'C 大调音阶', origin:'两个八度上下行 + 主三/四/五和弦分解', tier:1, bpm:84, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 D4 E4 F4 G4 A4 B4 C5'), seq(8,'C5 B4 A4 G4 F4 E4 D4 C4'),
      seq(16,'E4 G4 C5 E5 C5 G4 E4 C4'), seq(24,'F4 A4 C5 F5 C5 A4 F4 C4'),
      seq(32,'G4 B4 D5 G5 D5 B4 G4 D4')),
    lh: track(
      seq(0,'C3:4 G3:4'), seq(8,'C3:4 G2:4'),
      seq(16,'C3:4 F3:4'), seq(24,'C3:4 G3:4'), seq(32,'G2:4 C3:4'))
  });
  SONGS.push({
    id:'arp-c', name:'主和弦分解', origin:'C–F–G7–Am–Dm–G–C 十六小节循环', tier:1, bpm:76, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 E4 G4 E4'), seq(4,'C4 E4 G4 C5'), seq(8,'B3 D4 F4 A4'), seq(12,'G3 B3 D4 F4'),
      seq(16,'A3 C4 E4 A4'), seq(20,'D4 F4 A4 D5'), seq(24,'G3 B3 D4 G4'), seq(28,'C4 E4 G4 C5'),
      seq(32,'C4 E4 G4 E4'), seq(36,'C4 E4 G4 C5'), seq(40,'B3 D4 F4 A4'), seq(44,'G3 B3 D4 F4'),
      seq(48,'A3 C4 E4 A4'), seq(52,'D4 F4 A4 D5'), seq(56,'G3 B3 D4 G4'), seq(60,'C4 E4 G4 C5')),
    lh: track(
      seq(0,'C3:2 E3:2'), seq(4,'C3:2 G3:2'), seq(8,'F3:2 A3:2'), seq(12,'G2:2 B2:2'),
      seq(16,'A2:2 E3:2'), seq(20,'D3:2 F#3:2'), seq(24,'G2:2 B2:2'), seq(28,'C3:2 E3:2'),
      seq(32,'C3:2 E3:2'), seq(36,'C3:2 G3:2'), seq(40,'F3:2 A3:2'), seq(44,'G2:2 B2:2'),
      seq(48,'A2:2 E3:2'), seq(52,'D3:2 F#3:2'), seq(56,'G2:2 B2:2'), seq(60,'C3:2 E3:2'))
  });
  SONGS.push({
    id:'twinkle', name:'小星星', origin:'法国民谣 · 莫扎特 KV265 · 完整五段', tier:1, bpm:96, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 C4 G4 G4 | A4 A4 G4:2'), seq(8,'F4 F4 E4 E4 | D4 D4 C4:2'),
      seq(16,'G4 G4 F4 F4 | E4 E4 D4:2'), seq(24,'G4 G4 F4 F4 | E4 E4 D4:2'),
      seq(32,'C4 C4 G4 G4 | A4 A4 G4:2'), seq(40,'F4 F4 E4 E4 | D4 D4 C4:2'),
      seq(48,'G4 G4 F4 F4 | E4 E4 D4:2'),
      seq(56,'C4 C4 G4 G4 | A4 A4 G4:2'),
      seq(64,'C4 C4 G4 G4 | A4 A4 G4:2'),
      seq(72,'G4 G4 F4 F4 | E4 E4 D4:2')),
    lh: track(
      seq(0,'C3:2 E3:2 | A2:2 G2:2'), seq(8,'F2:2 A2:2 | G2:2 E2:2'),
      seq(16,'E2:2 G2:2 | C3:2 B2:2'), seq(24,'E2:2 G2:2 | C3:2 B2:2'),
      seq(32,'C3:2 E3:2 | A2:2 G2:2'), seq(40,'F2:2 A2:2 | G2:2 E2:2'),
      seq(48,'E2:2 G2:2 | C3:2 B2:2'),
      seq(56,'C3:2 E3:2 | A2:2 G2:2'),
      seq(64,'C3:2 E3:2 | A2:2 G2:2'),
      seq(72,'E2:2 G2:2 | C3:2 B2:2'))
  });
  SONGS.push({
    id:'mary', name:'玛丽有只小羔羊', origin:'美国童谣 · 三段完整歌词', tier:1, bpm:92, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4 D4 C4 D4'), seq(4,'E4 E4 E4:2'), seq(8,'D4 D4 D4:2'), seq(12,'E4 G4 G4:2'),
      seq(16,'E4 D4 C4 D4'), seq(20,'E4 E4 E4 E4'), seq(24,'E4 D4 D4 E4'), seq(28,'D4:2 C4:2 - -'),
      seq(32,'E4 D4 C4 D4'), seq(36,'E4 E4 E4 E4'), seq(40,'E4 D4 D4 E4'), seq(44,'D4:2 C4:2 - -'),
      seq(48,'E4 E4 E4:2'), seq(52,'D4 D4 D4:2'), seq(56,'E4 G4 G4:2'), seq(60,'C4:4')),
    lh: track(
      seq(0,'C3:2 E3:2'), seq(4,'C3:2 G3:2'), seq(8,'B2:2 G2:2'), seq(12,'C3:2 E3:2'),
      seq(16,'C3:2 E3:2'), seq(20,'C3:2 G3:2'), seq(24,'B2:2 C3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'C3:2 E3:2'), seq(36,'C3:2 G3:2'), seq(40,'B2:2 C3:2'), seq(44,'G2:2 C3:2'),
      seq(48,'C3:2 E3:2'), seq(52,'C3:2 G3:2'), seq(56,'C3:2 E3:2'), seq(60,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'twotigers', name:'两只老虎', origin:'法国民谣 · 四段完整（含法国国歌尾）', tier:1, bpm:104, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 D4 E4 C4'), seq(4,'C4 D4 E4 C4'), seq(8,'E4 F4 G4:2'), seq(12,'E4 F4 G4:2'),
      seq(16,'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4'), seq(22,'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4'),
      seq(28,'C4 G3 C4:2'), seq(32,'C4 G3 C4:2'),
      seq(36,'C4 D4 E4 C4'), seq(40,'C4 D4 E4 C4'), seq(44,'E4 F4 G4:2'), seq(48,'E4 F4 G4:2'),
      seq(52,'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4'), seq(58,'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4'),
      seq(64,'C4 G3 C4:2'), seq(68,'C4 G3 C4:2'),
      seq(72,'G4:2 G4 A4'), seq(76,'F4:2 F4 G4'),
      seq(80,'E4:2 E4 F4'), seq(84,'D4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'C3:2 G3:2'), seq(8,'C3:2 G3:2'), seq(12,'C3:2 G3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'C3:2 G3:2'), seq(24,'C3:2 G3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'G2:2 C3:2'),
      seq(36,'C3:2 G3:2'), seq(40,'C3:2 G3:2'), seq(44,'C3:2 G3:2'), seq(48,'C3:2 G3:2'),
      seq(52,'C3:2 G3:2'), seq(56,'C3:2 G3:2'), seq(60,'C3:2 G3:2'), seq(64,'G2:2 C3:2'),
      seq(68,'G2:2 C3:2'),
      seq(72,'C3:4'), seq(76,'G2:4'), seq(80,'C3:4'), seq(84,'C3:4'))
  });

  /* ── Ⅵ · 少儿民谣补充（江南童谣 / 校园合唱） ── */
  SONGS.push({
    id:'moli', name:'茉莉花', origin:'江苏民歌 · 江南童谣', cat:'基础练习 · 童谣', tier:2, bpm:88, beatsPerBar:4, key:'D',
    rh: track(
      seq(0,'F#4 F#4 A4 B4'), seq(4,'A4 F#4 A4:2'),
      seq(8,'A4 F#4 A4 B4'), seq(12,'A4 F#4 A4:2'),
      seq(16,'B4 A4 B4:2'), seq(20,'D5:2 A4 F#4'),
      seq(24,'A4 F#4 A4 B4'), seq(28,'A4 F#4 A4:2'),
      seq(32,'F#4 F#4 A4 B4'), seq(36,'A4 F#4 A4:2'),
      seq(40,'A4 F#4 A4 B4'), seq(44,'A4 F#4 A4:2'),
      seq(48,'B4 A4 B4:2'), seq(52,'D5:2 A4 F#4'),
      seq(56,'A4 F#4 A4 B4'), seq(60,'A4 F#4 A4:2')),
    lh: track(
      seq(0,'D3:2 A3:2'), seq(4,'D3:2 A3:2'), seq(8,'D3:2 A3:2'), seq(12,'D3:2 A3:2'),
      seq(16,'G3:2 D3:2'), seq(20,'G3:2 D3:2'), seq(24,'D3:2 A3:2'), seq(28,'D3:2 A3:2'),
      seq(32,'D3:2 A3:2'), seq(36,'D3:2 A3:2'), seq(40,'D3:2 A3:2'), seq(44,'D3:2 A3:2'),
      seq(48,'G3:2 D3:2'), seq(52,'G3:2 D3:2'), seq(56,'D3:2 A3:2'), seq(60,'D3:2 A3:2'))
  });
  SONGS.push({
    id:'songbie', name:'送别', origin:'李叔同词 · 校园经典', cat:'基础练习 · 童谣', tier:2, bpm:72, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'G4 E4 G4 C5'), seq(4,'C5:2 A4:2'),
      seq(8,'G4 E4 G4 D5'), seq(12,'D5:2 G4:2'),
      seq(16,'G4 E4 G4 C5'), seq(20,'C5:2 A4:2'),
      seq(24,'G4 E4 D4 C4'), seq(28,'C4:4'),
      seq(32,'G4 E4 G4 C5'), seq(36,'C5:2 A4:2'),
      seq(40,'G4 E4 G4 D5'), seq(44,'D5:2 G4:2'),
      seq(48,'G4 E4 G4 C5'), seq(52,'C5:2 A4:2'),
      seq(56,'G4 E4 D4 C4'), seq(60,'C4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'C3:2 E3:2'), seq(8,'G3:2 C3:2'), seq(12,'D3:2 G2:2'),
      seq(16,'C3:2 G3:2'), seq(20,'C3:2 E3:2'), seq(24,'G2:2 C3:2'), seq(28,'C3:4'),
      seq(32,'C3:2 G3:2'), seq(36,'C3:2 E3:2'), seq(40,'G3:2 C3:2'), seq(44,'D3:2 G2:2'),
      seq(48,'C3:2 G3:2'), seq(52,'C3:2 E3:2'), seq(56,'G2:2 C3:2'), seq(60,'C3:4'))
  });
  SONGS.push({
    id:'huaxiao', name:'划小船', origin:'江南童谣 · 校园合唱', cat:'基础练习 · 童谣', tier:1, bpm:92, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'G4 E4 G4 E4'), seq(4,'G4 E4 C4:2'),
      seq(8,'D4 F4 E4 D4'), seq(12,'C4:2 D4 E4'),
      seq(16,'G4 E4 G4 E4'), seq(20,'G4 E4 C4:2'),
      seq(24,'D4 F4 G4 E4'), seq(28,'C4:4'),
      seq(32,'G4 E4 G4 E4'), seq(36,'G4 E4 C4:2'),
      seq(40,'D4 F4 E4 D4'), seq(44,'C4:2 D4 E4'),
      seq(48,'G4 E4 G4 E4'), seq(52,'G4 E4 C4:2'),
      seq(56,'D4 F4 G4 E4'), seq(60,'C4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'C3:2 E3:2'), seq(8,'D3:2 A2:2'), seq(12,'G2:2 C3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'C3:2 E3:2'), seq(24,'D3:2 G2:2'), seq(28,'C3:4'),
      seq(32,'C3:2 G3:2'), seq(36,'C3:2 E3:2'), seq(40,'D3:2 A2:2'), seq(44,'G2:2 C3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'C3:2 E3:2'), seq(56,'D3:2 G2:2'), seq(60,'C3:4'))
  });

  /* ── Ⅱ · 入门旋律 ── */
  SONGS.push({
    id:'ode', name:'欢乐颂', origin:'贝多芬《第九交响曲》主题 · A-B 完整两遍', tier:2, bpm:100, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4 E4 F4 G4'), seq(4,'G4 F4 E4 D4'), seq(8,'C4 C4 D4 E4'), seq(12,'E4:1.5 D4:0.5 D4:2'),
      seq(16,'E4 E4 F4 G4'), seq(20,'G4 F4 E4 D4'), seq(24,'C4 C4 D4 E4'), seq(28,'D4:1.5 C4:0.5 C4:2'),
      seq(32,'E4 E4 F4 G4'), seq(36,'G4 F4 E4 D4'), seq(40,'C4 C4 D4 E4'), seq(44,'E4:1.5 D4:0.5 D4:2'),
      seq(48,'E4 E4 F4 G4'), seq(52,'G4 F4 E4 D4'), seq(56,'C4 C4 D4 E4'), seq(60,'D4:1.5 C4:0.5 C4:2')),
    lh: track(
      seq(0,'C3:2 E3:2'), seq(4,'G2:2 B2:2'), seq(8,'C3:2 E3:2'), seq(12,'G2:2 G2:2'),
      seq(16,'C3:2 E3:2'), seq(20,'G2:2 B2:2'), seq(24,'C3:2 E3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'C3:2 E3:2'), seq(36,'G2:2 B2:2'), seq(40,'C3:2 E3:2'), seq(44,'G2:2 G2:2'),
      seq(48,'C3:2 E3:2'), seq(52,'G2:2 B2:2'), seq(56,'C3:2 E3:2'), seq(60,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'birthday', name:'生日快乐', origin:'Mildred Hill（公版）· 3/4 两段完整', tier:2, bpm:96, beatsPerBar:3, key:'C',
    rh: track(
      seq(0,'G4:0.5 G4:0.5 A4 G4'), seq(3,'C5:1.5 B4:1.5'),
      seq(6,'G4:0.5 G4:0.5 A4 G4'), seq(9,'D5:1.5 C5:1.5'),
      seq(12,'G4:0.5 G4:0.5 G5 E5'), seq(15,'C5 B4 A4'),
      seq(18,'F5:0.5 F5:0.5 E5 C5'), seq(21,'D5:1.5 C5:1.5'),
      seq(24,'G4:0.5 G4:0.5 A4 G4'), seq(27,'C5:1.5 B4:1.5'),
      seq(30,'G4:0.5 G4:0.5 A4 G4'), seq(33,'D5:1.5 C5:1.5'),
      seq(36,'G4:0.5 G4:0.5 G5 E5'), seq(39,'C5 B4 A4'),
      seq(42,'F5:0.5 F5:0.5 E5 C5'), seq(45,'D5:1.5 C5:1.5')),
    lh: track(
      seq(0,'C3:3'), seq(3,'G2:3'), seq(6,'C3:3'), seq(9,'G2:3'),
      seq(12,'C3:3'), seq(15,'F2:3'), seq(18,'C3:3'), seq(21,'G2:1.5 C3:1.5'),
      seq(24,'C3:3'), seq(27,'G2:3'), seq(30,'C3:3'), seq(33,'G2:3'),
      seq(36,'C3:3'), seq(39,'F2:3'), seq(42,'C3:3'), seq(45,'G2:1.5 C3:1.5'))
  });
  SONGS.push({
    id:'jingle', name:'铃儿响叮当', origin:'美国民歌 · James Lord Pierpont · 四段', tier:2, bpm:116, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4 E4 E4:2'), seq(4,'E4 E4 E4:2'), seq(8,'E4 G4 C4 D4'), seq(12,'E4:4'),
      seq(16,'F4 F4 F4 F4'), seq(20,'F4 E4 E4 E4'), seq(24,'E4 D4 D4 E4'), seq(28,'D4:2 G4:2'),
      seq(32,'E4 E4 E4:2'), seq(36,'E4 E4 E4:2'), seq(40,'E4 G4 C4 D4'), seq(44,'E4:4'),
      seq(48,'F4 F4 F4 F4'), seq(52,'F4 E4 E4 E4'), seq(56,'E4 D4 D4 E4'), seq(60,'D4:2 G4:2')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'C3:2 G3:2'), seq(8,'C3:2 G3:2'), seq(12,'C3:2 G3:2'),
      seq(16,'F2:2 C3:2'), seq(20,'C3:2 G3:2'), seq(24,'G2:2 D3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'C3:2 G3:2'), seq(36,'C3:2 G3:2'), seq(40,'C3:2 G3:2'), seq(44,'C3:2 G3:2'),
      seq(48,'F2:2 C3:2'), seq(52,'C3:2 G3:2'), seq(56,'G2:2 D3:2'), seq(60,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'laputa', name:'天空之城', origin:'教学简化改编 · 4/4 主歌 + 副歌', tier:2, bpm:84, beatsPerBar:4, key:'A小',
    rh: track(
      seq(0,'A4 B4 C5:1.5 B4:0.5'), seq(4,'C5 E5 B4:2'),
      seq(8,'A4 B4 C5:1.5 B4:0.5'), seq(12,'C5 F5 E5:2'),
      seq(16,'A4 B4 C5:1.5 B4:0.5'), seq(20,'C5 E5 B4:2'),
      seq(24,'A4 B4 C5:1.5 B4:0.5'), seq(28,'C5 D5 E5:2'),
      seq(32,'E5:1.5 D5:0.5 -'), seq(36,'C5:2 -'),
      seq(40,'B4:1.5 A4:0.5 -'), seq(44,'G4:2 -'),
      seq(48,'A4 B4 C5:1.5 B4:0.5'), seq(52,'C5 E5 B4:2'),
      seq(56,'A4 B4 C5:1.5 B4:0.5'), seq(60,'C5 D5 E5:2')),
    lh: track(
      seq(0,'A2:4'), seq(4,'E3:4'), seq(8,'F2:4'), seq(12,'C3:4'),
      seq(16,'D3:4'), seq(20,'A2:4'), seq(24,'D3:4'), seq(28,'E3:4'),
      seq(32,'A2:4'), seq(36,'E3:4'), seq(40,'A2:4'), seq(44,'E3:4'),
      seq(48,'A2:4'), seq(52,'E3:4'), seq(56,'F2:4'), seq(60,'C3:4'))
  });

  /* ── Ⅲ · 熟练曲目 ── */
  SONGS.push({
    id:'elise', name:'致爱丽丝', origin:'贝多芬 WoO 59 主题 · 3/8 A段完整 + 再现', tier:3, bpm:112, beatsPerBar:3, key:'A小',
    rh: track(
      seq(0,'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5'),
      seq(3,'D5:0.5 C5:0.5 A4:0.5 -:1.5'),
      seq(6,'C4:0.5 E4:0.5 A4:0.5 B4:1.5'),
      seq(9,'-:0.5 E4:0.5 G#4:0.5 B4:1.5'),
      seq(12,'C4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5'),
      seq(15,'B4:0.5 D5:0.5 C5:0.5 A4:1.5'),
      seq(18,'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5'),
      seq(21,'D5:0.5 C5:0.5 A4:0.5 -:1.5'),
      seq(24,'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5'),
      seq(27,'D5:0.5 C5:0.5 A4:0.5 -:1.5'),
      seq(30,'C4:0.5 E4:0.5 A4:0.5 B4:1.5'),
      seq(33,'-:0.5 E4:0.5 G#4:0.5 B4:1.5'),
      seq(36,'C4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5'),
      seq(39,'B4:0.5 D5:0.5 C5:0.5 A4:1.5'),
      seq(42,'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5'),
      seq(45,'D5:0.5 C5:0.5 A4:0.5 -:1.5'),
      seq(48,'A4:1.5 C#4:1.5')),
    lh: track(
      seq(6,'A2:1 E3 A3'), seq(9,'E2:1 B2 E3'), seq(12,'A2:1 E3 A3'), seq(15,'E2:1 B2 E3'),
      seq(30,'A2:1 E3 A3'), seq(33,'E2:1 B2 E3'), seq(36,'A2:1 E3 A3'), seq(39,'E2:1 B2 E3'),
      seq(48,'A2:3'))
  });
  SONGS.push({
    id:'canon', name:'卡农', origin:'帕赫贝尔 D 大调 · 主题 + 再现 + 尾声', tier:3, bpm:72, beatsPerBar:4, key:'D',
    rh: track(
      seq(0,'A5:2 F#5:2'), seq(4,'G5:2 D5:2'), seq(8,'E5:2 C#5:2'), seq(12,'D5:2 A4:2'),
      seq(16,'B4:2 G4:2'), seq(20,'A4:2 E4:2'), seq(24,'F#4:2 D4:2'), seq(28,'E4:2 -:2'),
      seq(32,'A5:2 F#5:2'), seq(36,'G5:2 D5:2'), seq(40,'E5:2 C#5:2'), seq(44,'D5:2 A4:2'),
      seq(48,'B4:2 G4:2'), seq(52,'A4:2 E4:2'), seq(56,'F#4:2 D4:2'), seq(60,'E4:2 -:2'),
      seq(64,'D5:2 F#5:2'), seq(68,'A5:2 D5:2'), seq(72,'C#5:2 A4:2'), seq(76,'D5:2 F#5:2'),
      seq(80,'E5:2 C#5:2'), seq(84,'D5:2 A4:2'),
      seq(88,'D4:2 F#4:2'), seq(92,'A4:4')),
    lh: track(
      seq(0,'D3:2 A3:2'), seq(4,'A2:2 E3:2'), seq(8,'B2:2 F#3:2'), seq(12,'F#2:2 C#3:2'),
      seq(16,'G2:2 D3:2'), seq(20,'D3:2 A3:2'), seq(24,'G2:2 D3:2'), seq(28,'A2:2 E3:2'),
      seq(32,'D3:2 A3:2'), seq(36,'A2:2 E3:2'), seq(40,'B2:2 F#3:2'), seq(44,'F#2:2 C#3:2'),
      seq(48,'G2:2 D3:2'), seq(52,'D3:2 A3:2'), seq(56,'G2:2 D3:2'), seq(60,'A2:2 E3:2'),
      seq(64,'D3:4'), seq(68,'D3:4'), seq(72,'A2:4'), seq(76,'D3:4'), seq(80,'B2:4'), seq(84,'A2:4'),
      seq(88,'D3:4'), seq(92,'D3:4'))
  });

  /* ── Ⅳ · 经典钢琴曲（公版主题简化编排） ── */
  SONGS.push({
    id:'moonlight', name:'月光奏鸣曲', origin:'经典钢琴 · 贝多芬 Op.27 No.2 第一乐章主题', cat:'经典钢琴曲', tier:3, bpm:66, beatsPerBar:3, key:'C#小',
    rh: track(
      seq(0,'G#4:3'), seq(3,'G#4:0.5 A4:0.5 B4:0.5 C#5:0.5 D#5:0.5 C#5:0.5'),
      seq(6,'B4:0.5 A4:0.5 G#4:0.5 F#4:0.5 E4:0.5 D#4:0.5'), seq(9,'C#4:3'),
      seq(12,'G#4:0.5 B4:0.5 E5:0.5 D#5:0.5 C#5:0.5 B4:0.5'), seq(15,'A4:3'),
      seq(18,'G#4:0.5 C#5:0.5 E5:0.5 D#5:0.5 C#5:0.5 B4:0.5'), seq(21,'A4:3'),
      seq(24,'G#4:3'), seq(27,'G#4:0.5 A4:0.5 B4:0.5 C#5:0.5 D#5:0.5 C#5:0.5'),
      seq(30,'B4:0.5 A4:0.5 G#4:0.5 F#4:0.5 E4:0.5 D#4:0.5'), seq(33,'C#4:3'),
      seq(36,'G#4:0.5 B4:0.5 E5:0.5 D#5:0.5 C#5:0.5 B4:0.5'), seq(39,'A4:3'),
      seq(42,'G#4:0.5 C#5:0.5 E5:0.5 D#5:0.5 C#5:0.5 B4:0.5'), seq(45,'A4:3'),
      seq(48,'G#4:3'), seq(51,'G#4:0.5 A4:0.5 B4:0.5 C#5:0.5 D#5:0.5 C#5:0.5'),
      seq(54,'B4:0.5 A4:0.5 G#4:0.5 F#4:0.5 E4:0.5 D#4:0.5'), seq(57,'C#4:3'),
      seq(60,'G#4:0.5 B4:0.5 E5:0.5 D#5:0.5 C#5:0.5 B4:0.5'), seq(63,'A4:3'),
      seq(66,'G#4:0.5 C#5:0.5 E5:0.5 D#5:0.5 C#5:0.5 B4:0.5'), seq(69,'A4:3'),
      seq(72,'C#5:3'), seq(75,'G#4:3')),
    lh: track(
      seq(0,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(3,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(6,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(9,'G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333'),
      seq(12,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(15,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(18,'F#2:0.333 C#3:0.333 F#3:0.333 F#2:0.333 C#3:0.333 F#3:0.333 F#2:0.333 C#3:0.333 F#3:0.333'),
      seq(21,'G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333'),
      seq(24,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(27,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(30,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(33,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(36,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(39,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(42,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(45,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(48,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(51,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(54,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(57,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(60,'F#2:0.333 C#3:0.333 F#3:0.333 F#2:0.333 C#3:0.333 F#3:0.333 F#2:0.333 C#3:0.333 F#3:0.333'),
      seq(63,'G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333 G#2:0.333 D#3:0.333 G#3:0.333'),
      seq(66,'C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333 C#3:0.333 G#3:0.333 C#4:0.333'),
      seq(69,'A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333 A2:0.333 E3:0.333 A3:0.333'),
      seq(72,'C#3:1.5 G#3:1.5'), seq(75,'C#3:1.5 G#3:1.5'))
  });
  SONGS.push({
    id:'turkish', name:'土耳其进行曲', origin:'经典钢琴 · 莫扎特 K.331 主题 · 完整 16 小节', cat:'经典钢琴曲', tier:3, bpm:112, beatsPerBar:2, key:'A小',
    rh: track(
      seq(0,'B4:0.5 A4:0.5 G#4:0.5 A4:0.5'), seq(2,'C5:2'),
      seq(4,'B4:0.5 A4:0.5 G#4:0.5 A4:0.5'), seq(6,'E5:2'),
      seq(8,'D5:0.5 C5:0.5 B4:0.5 C5:0.5'), seq(10,'A4:2'),
      seq(12,'C#5:0.5 D5:0.5 E5:0.5 D5:0.5'), seq(14,'C#5:0.5 D5:0.5 E5:1'),
      seq(16,'B4:0.5 A4:0.5 G#4:0.5 A4:0.5'), seq(18,'C5:2'),
      seq(20,'B4:0.5 A4:0.5 G#4:0.5 A4:0.5'), seq(22,'E5:2'),
      seq(24,'D5:0.5 C5:0.5 B4:0.5 C5:0.5'), seq(26,'A4:2'),
      seq(28,'C#5:0.5 D5:0.5 E5:0.5 D5:0.5'), seq(30,'C#5:0.5 D5:0.5 E5:1'),
      seq(32,'A4:2 C#5:2'), seq(36,'E5:2'), seq(38,'A4:2')),
    lh: track(
      seq(0,'A2:1.5 E3:0.5'), seq(2,'A2:2'),
      seq(4,'A2:1.5 E3:0.5'), seq(6,'A2:2'),
      seq(8,'F2:1.5 C3:0.5'), seq(10,'F2:2'),
      seq(12,'E2:1.5 B2:0.5'), seq(14,'E3:2'),
      seq(16,'A2:1.5 E3:0.5'), seq(18,'A2:2'),
      seq(20,'A2:1.5 E3:0.5'), seq(22,'A2:2'),
      seq(24,'F2:1.5 C3:0.5'), seq(26,'F2:2'),
      seq(28,'E2:1.5 B2:0.5'), seq(30,'E3:2'),
      seq(32,'A2:2'), seq(34,'A2:2'), seq(36,'E3:2'), seq(38,'A2:2'))
  });
  SONGS.push({
    id:'air-g', name:'G 弦上的咏叹调', origin:'经典钢琴 · 巴赫 BWV 1068 主题', cat:'经典钢琴曲', tier:3, bpm:70, beatsPerBar:4, key:'D',
    rh: track(
      seq(0,'D4:2 - F#4:0.5 E4:0.5'), seq(4,'D4:2 - -'),
      seq(8,'B3:2 - D4:0.5 C#4:0.5'), seq(12,'B3:2 - -'),
      seq(16,'G4:2 - F#4:0.5 E4:0.5'), seq(20,'D4:2 - -'),
      seq(24,'A4:2 - G4:0.5 F#4:0.5'), seq(28,'E4:4'),
      seq(32,'A4:2 - G4:0.5 F#4:0.5'), seq(36,'E4:2 - D4:0.5 C#4:0.5'),
      seq(40,'B3:2 - D4:0.5 E4:0.5'), seq(44,'F#4:2 - E4:0.5 D4:0.5'),
      seq(48,'G3:2 - F#3:0.5 E3:0.5'), seq(52,'D3:2 A3:2'),
      seq(56,'D4:2 - F#4:0.5 E4:0.5'), seq(60,'D4:4'),
      seq(64,'A4:4'), seq(68,'D5:4')),
    lh: track(
      seq(0,'D3:4'), seq(4,'A2:4'), seq(8,'B2:4'), seq(12,'G2:4'),
      seq(16,'G2:4'), seq(20,'D3:4'), seq(24,'A2:4'), seq(28,'D3:4'),
      seq(32,'A2:4'), seq(36,'E2:4'), seq(40,'B2:4'), seq(44,'G2:4'),
      seq(48,'G2:4'), seq(52,'D3:4'), seq(56,'D3:4'), seq(60,'D3:4'),
      seq(64,'A2:4'), seq(68,'D3:4'))
  });
  SONGS.push({
    id:'swanlake', name:'天鹅湖', origin:'经典钢琴 · 柴可夫斯基 主题 + 场景音乐', cat:'经典钢琴曲', tier:3, bpm:84, beatsPerBar:4, key:'B小',
    rh: track(
      seq(0,'F#4:2 - B4:0.5 A4:0.5'), seq(4,'G4:2 - F#4:0.5 E4:0.5'),
      seq(8,'D4:2 - C#4:0.5 D4:0.5'), seq(12,'B3:2 - -'),
      seq(16,'F#4:2 - B4:0.5 A4:0.5'), seq(20,'G4:2 - F#4:0.5 E4:0.5'),
      seq(24,'D4:2 - E4:0.5 F#4:0.5'), seq(28,'B4:4'),
      seq(32,'F#4:2 A4:2'), seq(36,'D5:4'),
      seq(40,'C#5:2 E5:2'), seq(44,'A4:4'),
      seq(48,'F#4:2 - B4:0.5 A4:0.5'), seq(52,'G4:2 - F#4:0.5 E4:0.5'),
      seq(56,'D4:2 - C#4:0.5 D4:0.5'), seq(60,'B3:2 - -'),
      seq(64,'F#4:2 - B4:0.5 A4:0.5'), seq(68,'G4:2 - F#4:0.5 E4:0.5'),
      seq(72,'D4:2 - E4:0.5 F#4:0.5'), seq(76,'B4:4'),
      seq(80,'F#4:2 - B4:0.5 A4:0.5'), seq(84,'G4:2 - F#4:0.5 E4:0.5'),
      seq(88,'D4:2 - C#4:0.5 D4:0.5'), seq(92,'B3:2 - -'),
      seq(96,'D5:2 F#5:2'), seq(100,'B4:4')),
    lh: track(
      seq(0,'B2:4'), seq(4,'G2:4'), seq(8,'E2:4'), seq(12,'B2:4'),
      seq(16,'B2:4'), seq(20,'G2:4'), seq(24,'D3:4'), seq(28,'B2:4'),
      seq(32,'D3:4'), seq(36,'A2:4'), seq(40,'A2:4'), seq(44,'E3:4'),
      seq(48,'B2:4'), seq(52,'G2:4'), seq(56,'E2:4'), seq(60,'B2:4'),
      seq(64,'B2:4'), seq(68,'G2:4'), seq(72,'D3:4'), seq(76,'B2:4'),
      seq(80,'B2:4'), seq(84,'G2:4'), seq(88,'E2:4'), seq(92,'B2:4'),
      seq(96,'B2:4'), seq(100,'B2:4'))
  });
  SONGS.push({
    id:'gymnopadie', name:'裸体舞曲 No.1', origin:'经典钢琴 · 萨蒂 Gymnopédie · A段 + 中段 + 再现', cat:'经典钢琴曲', tier:3, bpm:68, beatsPerBar:3, key:'D',
    rh: track(
      seq(0,'F#5:1.5 - E5:0.5'), seq(3,'D5:2 -'),
      seq(6,'B4:1.5 - A4:0.5'), seq(9,'G4:2 -'),
      seq(12,'F#4:1.5 - E4:0.5'), seq(15,'D4:2 -'),
      seq(18,'E4:1.5 - F#4:0.5'), seq(21,'D4:3'),
      seq(24,'A4:1.5 -:0.5'), seq(27,'C5:2 -'),
      seq(30,'B4:1.5 -:0.5'), seq(33,'D5:2 -'),
      seq(36,'C5:1.5 -:0.5'), seq(39,'F5:2 -'),
      seq(42,'E5:1.5 -:0.5'), seq(45,'D5:2 -'),
      seq(48,'F#5:1.5 - E5:0.5'), seq(51,'D5:2 -'),
      seq(54,'B4:1.5 - A4:0.5'), seq(57,'G4:2 -'),
      seq(60,'F#4:1.5 - E4:0.5'), seq(63,'D4:2 -'),
      seq(66,'E4:1.5 - F#4:0.5'), seq(69,'D4:3'),
      seq(72,'D4:3')),
    lh: track(
      seq(0,'D3:1 A3 D4'), seq(3,'D3:1 A3 D4'),
      seq(6,'G2:1 D3 G3'), seq(9,'G2:1 D3 G3'),
      seq(12,'A2:1 E3 A3'), seq(15,'A2:1 E3 A3'),
      seq(18,'D3:1 A3 D4'), seq(21,'D3:1 A3 D4'),
      seq(24,'D3:1 A3 D4'), seq(27,'G2:1 D3 G3'),
      seq(30,'A2:1 E3 A3'), seq(33,'D3:1 A3 D4'),
      seq(36,'D3:1 A3 D4'), seq(39,'G2:1 D3 G3'),
      seq(42,'A2:1 E3 A3'), seq(45,'D3:1 A3 D4'),
      seq(48,'D3:1 A3 D4'), seq(51,'D3:1 A3 D4'),
      seq(54,'G2:1 D3 G3'), seq(57,'G2:1 D3 G3'),
      seq(60,'A2:1 E3 A3'), seq(63,'A2:1 E3 A3'),
      seq(66,'D3:1 A3 D4'), seq(69,'D3:1 A3 D4'),
      seq(72,'D3:3'))
  });

  /* ── Ⅴ · 流行音乐（教学简化改编 · 主旋律片段） ── */
  SONGS.push({
    id:'qingtian', name:'晴天', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:2, bpm:92, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4 G4 A4 G4'), seq(4,'E4 D4 C4 D4'),
      seq(8,'E4 G4 A4 G4'), seq(12,'E4 D4 E4:2'),
      seq(16,'F4 A4 C5 A4'), seq(20,'G4 E4 D4 C4'),
      seq(24,'D4 F4 E4 D4'), seq(28,'C4:4'),
      seq(32,'D4 F4 A4 G4'), seq(36,'F4 E4 D4 E4'),
      seq(40,'D4 F4 A4 G4'), seq(44,'F4 E4 D4:2'),
      seq(48,'G4 B4 D5 C5'), seq(52,'B4 G4 A4 G4'),
      seq(56,'A4 F4 D4 C4'), seq(60,'D4:4'),
      seq(64,'E4 G4 A4 G4'), seq(68,'E4 D4 C4 D4'),
      seq(72,'E4 G4 A4 G4'), seq(76,'E4 D4 E4:2'),
      seq(80,'F4 A4 C5 A4'), seq(84,'G4 E4 D4 C4'),
      seq(88,'D4 F4 E4 D4'), seq(92,'C4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'F2:2 C3:2'), seq(20,'C3:2 G3:2'), seq(24,'D3:2 A3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'D3:2 A3:2'), seq(36,'D3:2 A3:2'), seq(40,'D3:2 A3:2'), seq(44,'D3:2 A3:2'),
      seq(48,'G2:2 D3:2'), seq(52,'G2:2 D3:2'), seq(56,'D3:2 A3:2'), seq(60,'D3:2 A3:2'),
      seq(64,'C3:2 G3:2'), seq(68,'A2:2 E3:2'), seq(72,'F2:2 C3:2'), seq(76,'G2:2 D3:2'),
      seq(80,'F2:2 C3:2'), seq(84,'C3:2 G3:2'), seq(88,'D3:2 A3:2'), seq(92,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'daoxiang', name:'稻香', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:2, bpm:100, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'G4 G4 G4 E4'), seq(4,'D4 C4 D4:2'),
      seq(8,'E4 E4 E4 D4'), seq(12,'C4 D4 E4:2'),
      seq(16,'G4 G4 A4 G4'), seq(20,'E4 D4 C4 D4'),
      seq(24,'E4 G4 E4 D4'), seq(28,'C4:4'),
      seq(32,'A4 A4 G4 E4'), seq(36,'F4 E4 D4:2'),
      seq(40,'E4 E4 F4 E4'), seq(44,'D4 C4 D4:2'),
      seq(48,'G4 G4 A4 B4'), seq(52,'A4 G4 E4 D4'),
      seq(56,'F4 A4 G4 E4'), seq(60,'C4:4'),
      seq(64,'G4 G4 G4 E4'), seq(68,'D4 C4 D4:2'),
      seq(72,'E4 E4 E4 D4'), seq(76,'C4 D4 E4:2'),
      seq(80,'G4 G4 A4 G4'), seq(84,'E4 D4 C4 D4'),
      seq(88,'E4 G4 E4 D4'), seq(92,'C4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'G2:2 D3:2'), seq(8,'A2:2 E3:2'), seq(12,'F2:2 C3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'F2:2 C3:2'), seq(24,'G2:2 D3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'F2:2 C3:2'), seq(36,'C3:2 G3:2'), seq(40,'A2:2 E3:2'), seq(44,'F2:2 C3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'C3:2 G3:2'), seq(56,'F2:2 C3:2'), seq(60,'G2:2 C3:2'),
      seq(64,'C3:2 G3:2'), seq(68,'G2:2 D3:2'), seq(72,'A2:2 E3:2'), seq(76,'F2:2 C3:2'),
      seq(80,'C3:2 G3:2'), seq(84,'F2:2 C3:2'), seq(88,'G2:2 D3:2'), seq(92,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'pingfan', name:'平凡之路', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:2, bpm:84, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 C4 C4 D4'), seq(4,'E4 G4 E4:2'),
      seq(8,'D4 D4 D4 C4'), seq(12,'A3 C4 D4:2'),
      seq(16,'E4 E4 G4 A4'), seq(20,'G4 E4 D4:2'),
      seq(24,'C4 D4 E4 G4'), seq(28,'E4:4'),
      seq(32,'G4 A4 B4 C5'), seq(36,'B4 A4 G4:2'),
      seq(40,'A4 B4 C5 D5'), seq(44,'C5 B4 A4:2'),
      seq(48,'G4 A4 B4 C5'), seq(52,'D5 C5 B4 A4'),
      seq(56,'G4 E4 D4 C4'), seq(60,'D4:4'),
      seq(64,'C4 C4 C4 D4'), seq(68,'E4 G4 E4:2'),
      seq(72,'D4 D4 D4 C4'), seq(76,'A3 C4 D4:2'),
      seq(80,'E4 E4 G4 A4'), seq(84,'G4 E4 D4:2'),
      seq(88,'C4 D4 E4 G4'), seq(92,'E4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'A2:2 E3:2'), seq(20,'C3:2 G3:2'), seq(24,'F2:2 C3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'C3:2 G3:2'), seq(36,'A2:2 E3:2'), seq(40,'F2:2 C3:2'), seq(44,'G2:2 D3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'A2:2 E3:2'), seq(56,'F2:2 C3:2'), seq(60,'G2:2 C3:2'),
      seq(64,'C3:2 G3:2'), seq(68,'A2:2 E3:2'), seq(72,'F2:2 C3:2'), seq(76,'G2:2 D3:2'),
      seq(80,'C3:2 G3:2'), seq(84,'A2:2 E3:2'), seq(88,'F2:2 C3:2'), seq(92,'G2:2 D3:2'))
  });
  SONGS.push({
    id:'qifeng', name:'起风了', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:3, bpm:88, beatsPerBar:4, key:'A小',
    rh: track(
      seq(0,'E4 D4 C4 D4'), seq(4,'E4 G4 E4:2'),
      seq(8,'D4 C4 A3 C4'), seq(12,'D4 E4 D4:2'),
      seq(16,'E4 G4 A4 G4'), seq(20,'E4 D4 C4:2'),
      seq(24,'D4 E4 G4 E4'), seq(28,'D4:4'),
      seq(32,'A4 B4 C5 B4'), seq(36,'A4 G4 A4:2'),
      seq(40,'G4 A4 B4 A4'), seq(44,'G4 E4 G4:2'),
      seq(48,'A4 C5 B4 A4'), seq(52,'G4 E4 D4 E4'),
      seq(56,'D4 E4 G4 A4'), seq(60,'A4:4'),
      seq(64,'E4 D4 C4 D4'), seq(68,'E4 G4 E4:2'),
      seq(72,'D4 C4 A3 C4'), seq(76,'D4 E4 D4:2'),
      seq(80,'E4 G4 A4 G4'), seq(84,'E4 D4 C4:2'),
      seq(88,'D4 E4 G4 E4'), seq(92,'D4:4')),
    lh: track(
      seq(0,'A2:2 E3:2'), seq(4,'F2:2 C3:2'), seq(8,'C3:2 G3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'A2:2 E3:2'), seq(20,'F2:2 C3:2'), seq(24,'D3:2 A3:2'), seq(28,'E3:2 A3:2'),
      seq(32,'A2:2 E3:2'), seq(36,'A2:2 E3:2'), seq(40,'C3:2 G3:2'), seq(44,'E3:2 A3:2'),
      seq(48,'A2:2 E3:2'), seq(52,'F2:2 C3:2'), seq(56,'D3:2 A3:2'), seq(60,'E3:2 A3:2'),
      seq(64,'A2:2 E3:2'), seq(68,'F2:2 C3:2'), seq(72,'C3:2 G3:2'), seq(76,'G2:2 D3:2'),
      seq(80,'A2:2 E3:2'), seq(84,'F2:2 C3:2'), seq(88,'D3:2 A3:2'), seq(92,'E3:2 A3:2'))
  });
  SONGS.push({
    id:'yede', name:'夜的钢琴曲五', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:3, bpm:72, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E5 D5 C5 G4'), seq(4,'A4 G4 E4 G4'),
      seq(8,'F4 E4 D4 C4'), seq(12,'D4 E4 C4:2'),
      seq(16,'E5 D5 C5 G4'), seq(20,'A4 G4 E4 G4'),
      seq(24,'F4 G4 A4 G4'), seq(28,'E4:4'),
      seq(32,'C5 B4 A4 G4'), seq(36,'F4 G4 A4 B4'),
      seq(40,'C5:2 A4:2'), seq(44,'G4 E4 G4:2'),
      seq(48,'F4 G4 A4 G4'), seq(52,'E4 G4 E4:2'),
      seq(56,'D4 E4 F4 G4'), seq(60,'C4:4'),
      seq(64,'E5 D5 C5 G4'), seq(68,'A4 G4 E4 G4'),
      seq(72,'F4 E4 D4 C4'), seq(76,'D4 E4 C4:2'),
      seq(80,'E5 D5 C5 G4'), seq(84,'A4 G4 E4 G4'),
      seq(88,'F4 G4 A4 G4'), seq(92,'E4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'A2:2 E3:2'), seq(24,'F2:2 C3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'C3:2 G3:2'), seq(36,'F2:2 C3:2'), seq(40,'C3:2 G3:2'), seq(44,'G2:2 D3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'A2:2 E3:2'), seq(56,'F2:2 C3:2'), seq(60,'G2:2 C3:2'),
      seq(64,'C3:2 G3:2'), seq(68,'A2:2 E3:2'), seq(72,'F2:2 C3:2'), seq(76,'G2:2 D3:2'),
      seq(80,'C3:2 G3:2'), seq(84,'A2:2 E3:2'), seq(88,'F2:2 C3:2'), seq(92,'G2:2 C3:2'))
  });

  /* ── Ⅳ 补充 · 贝多芬经典主题（公版简化编排） ── */
  SONGS.push({
    id:'pathetique2', name:'悲怆奏鸣曲·如歌慢板', origin:'经典钢琴 · 贝多芬 Op.13 第二乐章主题', cat:'经典钢琴曲', tier:3, bpm:60, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E5:2 D5:2'), seq(4,'G5:3 F5:1'),
      seq(8,'E5:1 G5:1 C5:1 D5:1'), seq(12,'G5:3 G5:1'),
      seq(16,'F4:2 E4:1 D4:1'), seq(20,'C4:1 B3:1 A3:2'),
      seq(24,'A3:2 D5:1 E5:1'), seq(28,'G5:2 C5:2'),
      seq(32,'F5:2 E5:0.5 D5:0.5 C5:0.5 B3:0.5'), seq(36,'D5:2 C5:0.5 C5:0.5 E5:0.5 G5:0.5'),
      seq(40,'E5:2 D5:2'), seq(44,'G5:3 F5:1'),
      seq(48,'E5:1 G5:1 C5:1 D5:1'), seq(52,'G5:4')),
    lh: track(
      seq(0,'C3:1 G3:1 C4:1 E4:1'), seq(4,'F2:1 C3:1 F3:1 A3:1'),
      seq(8,'C3:1 G3:1 C4:1 E4:1'), seq(12,'G2:1 D3:1 G3:1 B3:1'),
      seq(16,'F2:1 C3:1 F3:1 A3:1'), seq(20,'C3:1 G3:1 C4:1 E4:1'),
      seq(24,'D3:1 A3:1 D4:1 F4:1'), seq(28,'G2:1 D3:1 G3:1 B3:1'),
      seq(32,'F2:1 C3:1 F3:1 A3:1'), seq(36,'G2:1 D3:1 G3:1 B3:1'),
      seq(40,'C3:1 G3:1 C4:1 E4:1'), seq(44,'F2:1 C3:1 F3:1 A3:1'),
      seq(48,'C3:1 G3:1 C4:1 E4:1'), seq(52,'G2:2 C3:2'))
  });
  SONGS.push({
    id:'waldstein', name:'黎明奏鸣曲', origin:'经典钢琴 · 贝多芬 Op.53 第一乐章主题', cat:'经典钢琴曲', tier:3, bpm:96, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C5:1 G4:1 C5:1 G4:1'), seq(4,'C5:1 G4:1 C5:1 G4:1'),
      seq(8,'C#5:1 G#4:1 C#5:1 G#4:1'), seq(12,'C#5:1 G#4:1 C#5:1 G#4:1'),
      seq(16,'E5:1 B4:1 E5:1 B4:1'), seq(20,'E5:1 B4:1 E5:1 B4:1'),
      seq(24,'G4:1 C5:1 E5:1 G5:1'), seq(28,'F5:1 E5:1 D5:1 C5:1'),
      seq(32,'C5:2 G4:2'), seq(36,'A4:1 C5:1 E5:1 A5:1'),
      seq(40,'G5:1 E5:1 C5:1 G4:1'), seq(44,'F4:1 A4:1 C5:1 F5:1'),
      seq(48,'E5:1 G5:1 C6:2'), seq(52,'B5:1 A5:1 G5:2'),
      seq(56,'C5:2 G4:2'), seq(60,'C5:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'C3:2 G3:2'),
      seq(8,'C#3:2 G#3:2'), seq(12,'C#3:2 G#3:2'),
      seq(16,'E3:2 B3:2'), seq(20,'E3:2 B3:2'),
      seq(24,'C3:1 E3:1 G3:1 C4:1'), seq(28,'G2:1 B2:1 D3:1 G3:1'),
      seq(32,'C3:2 G3:2'), seq(36,'A2:2 E3:2'),
      seq(40,'C3:2 G3:2'), seq(44,'F2:2 C3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'G2:2 D3:2'),
      seq(56,'C3:2 G3:2'), seq(60,'C3:4'))
  });
  SONGS.push({
    id:'minuet-g', name:'G 大调小步舞曲', origin:'经典钢琴 · 贝多芬 WoO 10 No.2 · 3/4 完整两段', cat:'经典钢琴曲', tier:2, bpm:108, beatsPerBar:3, key:'G',
    rh: track(
      seq(0,'B4:0.5 C5:0.5 -:2'),
      seq(3,'D5:0.5 C5:0.5 D5:0.5 C5:0.5 D5:0.5 C5:0.5'),
      seq(6,'D5:1.5 E5:0.5 B4:1'), seq(9,'C5:1.5 D5:0.5 A4:1'),
      seq(12,'B4:1 -:1 G4:0.5 A4:0.5'),
      seq(15,'B4:0.5 A4:0.5 B4:0.5 A4:0.5 B4:0.5 A4:0.5'),
      seq(18,'B4:2 A4:0.5 G4:0.5'), seq(21,'G4:0.5 F#4:0.5 F#4:0.5 A4:0.5 G4:0.5 E4:0.5'),
      seq(24,'D5:2 -:1'),
      seq(27,'B4:0.5 C5:0.5 -:2'),
      seq(30,'D5:0.5 C5:0.5 D5:0.5 C5:0.5 D5:0.5 C5:0.5'),
      seq(33,'D5:1.5 E5:0.5 B4:1'), seq(36,'C5:1.5 D5:0.5 A4:1'),
      seq(39,'B4:1 -:1 G4:0.5 A4:0.5'),
      seq(42,'B4:0.5 A4:0.5 B4:0.5 A4:0.5 B4:0.5 A4:0.5'),
      seq(45,'B4:2 A4:0.5 G4:0.5'), seq(48,'G4:0.5 F#4:0.5 F#4:0.5 A4:0.5 G4:0.5 E4:0.5'),
      seq(51,'G4:3')),
    lh: track(
      seq(0,'G2:1 D3:1 B3:1'), seq(3,'G2:1 D3:1 B3:1'), seq(6,'G2:1 D3:1 B3:1'),
      seq(9,'C3:1 G3:1 E3:1'), seq(12,'G2:1 D3:1 B3:1'), seq(15,'G2:1 D3:1 B3:1'),
      seq(18,'D3:1 A3:1 F#3:1'), seq(21,'G2:1 D3:1 B3:1'), seq(24,'G2:3'),
      seq(27,'G2:1 D3:1 B3:1'), seq(30,'G2:1 D3:1 B3:1'), seq(33,'G2:1 D3:1 B3:1'),
      seq(36,'C3:1 G3:1 E3:1'), seq(39,'G2:1 D3:1 B3:1'), seq(42,'G2:1 D3:1 B3:1'),
      seq(45,'D3:1 A3:1 F#3:1'), seq(48,'G2:1 D3:1 B3:1'), seq(51,'G2:3'))
  });

  /* ── Ⅴ 补充 · 流行音乐（教学简化改编 · 主旋律片段） ── */
  SONGS.push({
    id:'yiqizouguo', name:'一起走过的日子', origin:'流行音乐 · 刘德华 · 教学简化改编（主歌+副歌）', cat:'流行音乐', tier:3, bpm:76, beatsPerBar:4, key:'A小',
    rh: track(
      seq(0,'E5:2 D5:1 C5:1'), seq(4,'A4:2 D5:1 C5:1'),
      seq(8,'A4:1 G4:1 A4:2'), seq(12,'D5:2 C5:1 A4:1'),
      seq(16,'C5:1 A4:1 A4:1 A4:1'), seq(20,'A4:1 G4:1 A4:1 G4:1'),
      seq(24,'A4:2 C5:1 B4:1'), seq(28,'A4:4'),
      seq(32,'A4:1 A4:1 A4:1 A4:1'), seq(36,'A4:1 B4:1 C5:2'),
      seq(40,'E5:1 D5:1 C5:1 A4:1'), seq(44,'A4:3 -:1'),
      seq(48,'G4:1 G4:1 G4:1 G4:1'), seq(52,'G4:1 D5:1 G4:1 E5:1'),
      seq(56,'G4:1 E5:1 G4:1 E5:1'), seq(60,'D5:2 C5:2'),
      seq(64,'E5:4')),
    lh: track(
      seq(0,'E3:2 B3:2'), seq(4,'E3:2 B3:2'), seq(8,'A2:2 E3:2'), seq(12,'A2:2 E3:2'),
      seq(16,'E3:2 B3:2'), seq(20,'E3:2 B3:2'), seq(24,'D3:2 A3:2'), seq(28,'D3:2 A3:2'),
      seq(32,'E3:2 B3:2'), seq(36,'E3:2 B3:2'), seq(40,'A2:2 E3:2'), seq(44,'A2:2 E3:2'),
      seq(48,'D3:2 A3:2'), seq(52,'D3:2 A3:2'), seq(56,'G2:2 D3:2'), seq(60,'G2:2 D3:2'),
      seq(64,'E3:4'))
  });
  SONGS.push({
    id:'yujian', name:'遇见', origin:'流行音乐 · 孙燕姿 · 教学简化改编（主歌+副歌）', cat:'流行音乐', tier:2, bpm:88, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'G4:1 E5:1 G4:1 D5:1'), seq(4,'E5:1 D5:1 C5:2'),
      seq(8,'B4:2 A4:1 B4:1'), seq(12,'C5:2 B4:1 C5:1'),
      seq(16,'G4:1 E5:1 G4:1 D5:1'), seq(20,'E5:1 D5:1 C5:2'),
      seq(24,'B4:2 A4:1 B4:1'), seq(28,'C5:1 D5:1 E5:2'),
      seq(32,'G4:1 A4:1 B4:1 C5:1'), seq(36,'B4:1 C5:1 B4:1 A4:1'),
      seq(40,'A4:2 G4:2'),
      seq(44,'C5:1 D5:1 E5:1 F5:1'), seq(48,'E5:1 F5:1 G4:1 C5:1'),
      seq(52,'D5:2 E5:2'),
      seq(56,'G4:1 A4:1 B4:1 C5:1'), seq(60,'B4:1 C5:1 D5:1 E5:1'),
      seq(64,'D5:1 C5:1 A4:1 G4:1'), seq(68,'C5:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'G2:2 D3:2'), seq(8,'A2:2 E3:2'), seq(12,'F2:2 C3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'G2:2 D3:2'), seq(24,'A2:2 E3:2'), seq(28,'F2:2 C3:2'),
      seq(32,'F2:2 C3:2'), seq(36,'C3:2 G3:2'), seq(40,'G2:2 D3:2'), seq(44,'C3:2 G3:2'),
      seq(48,'A2:2 E3:2'), seq(52,'F2:2 C3:2'), seq(56,'C3:2 G3:2'), seq(60,'F2:2 C3:2'),
      seq(64,'G2:2 D3:2'), seq(68,'C3:4'))
  });
  SONGS.push({
    id:'kisstherain', name:'Kiss the Rain', origin:'流行音乐 · 李闰珉 · 教学简化改编（雨滴分解和弦）', cat:'流行音乐', tier:3, bpm:66, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E4:1 G4:1 A4:1 G4:1'), seq(4,'E4:1 D4:1 C4:2'),
      seq(8,'D4:1 E4:1 G4:1 E4:1'), seq(12,'D4:1 C4:1 B3:2'),
      seq(16,'C4:1 D4:1 E4:1 D4:1'), seq(20,'C4:1 B3:1 A3:2'),
      seq(24,'A3:1 B3:1 C4:1 B3:1'), seq(28,'A3:1 G3:1 E3:2'),
      seq(32,'G4:1 A4:1 C5:1 A4:1'), seq(36,'G4:1 E4:1 D4:2'),
      seq(40,'E4:1 G4:1 A4:1 G4:1'), seq(44,'E4:1 D4:1 C4:2'),
      seq(48,'D4:1 E4:1 G4:1 E4:1'), seq(52,'D4:1 C4:1 B3:2'),
      seq(56,'C4:1 D4:1 E4:1 D4:1'), seq(60,'C4:4')),
    lh: track(
      seq(0,'A2:1 E3:1 A3:1 C4:1'), seq(4,'F2:1 C3:1 F3:1 A3:1'),
      seq(8,'C3:1 G3:1 C4:1 E4:1'), seq(12,'G2:1 D3:1 G3:1 B3:1'),
      seq(16,'A2:1 E3:1 A3:1 C4:1'), seq(20,'F2:1 C3:1 F3:1 A3:1'),
      seq(24,'C3:1 G3:1 C4:1 E4:1'), seq(28,'G2:1 D3:1 G3:1 B3:1'),
      seq(32,'A2:1 E3:1 A3:1 C4:1'), seq(36,'F2:1 C3:1 F3:1 A3:1'),
      seq(40,'C3:1 G3:1 C4:1 E4:1'), seq(44,'G2:1 D3:1 G3:1 B3:1'),
      seq(48,'A2:1 E3:1 A3:1 C4:1'), seq(52,'F2:1 C3:1 F3:1 A3:1'),
      seq(56,'C3:1 G3:1 C4:1 E4:1'), seq(60,'G2:1 D3:1 G3:1 B3:1'))
  });
  SONGS.push({
    id:'huidaoxia', name:'回到夏天', origin:'流行音乐 · 爱写歌的小田 · 教学简化改编（移调 C）', cat:'流行音乐', tier:2, bpm:70, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C5:0.5 D5:0.5 D5:1 C5:1'), seq(4,'E5:1 G5:1 G5:1 D5:1'),
      seq(8,'C5:0.5 D5:0.5 D5:1 C5:1'), seq(12,'E5:1 G5:1 G5:1 C5:1'),
      seq(16,'C5:1 C5:1 C5:1 C5:1'), seq(20,'G4:1 A4:1 C5:1 E5:1'),
      seq(24,'D5:2 C5:1 D5:1'), seq(28,'E5:1 G5:1 A5:1 G5:1'),
      seq(32,'C5:0.5 D5:0.5 D5:1 C5:1'), seq(36,'E5:1 G5:1 G5:1 D5:1'),
      seq(40,'C5:0.5 D5:0.5 D5:1 C5:1'), seq(44,'B4:1 G4:1 G4:1 E4:1'),
      seq(48,'E5:1 F5:1 G5:1 F5:1'), seq(52,'E5:1 F5:1 E5:1 C5:1'),
      seq(56,'D5:1 C5:1 B4:1 C5:1'), seq(60,'C5:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'G2:2 D3:2'), seq(8,'A2:2 E3:2'), seq(12,'F2:2 C3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'G2:2 D3:2'), seq(24,'A2:2 E3:2'), seq(28,'F2:2 C3:2'),
      seq(32,'C3:2 G3:2'), seq(36,'G2:2 D3:2'), seq(40,'A2:2 E3:2'), seq(44,'F2:2 C3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'F2:2 C3:2'), seq(56,'G2:2 D3:2'), seq(60,'C3:4'))
  });

  // 既有曲目补齐分类标签
  SONGS.forEach(function (s) {
    if (s.cat) return;
    s.cat = /^(scale-c|arp-c|twinkle|mary|twotigers|moli|songbie|huaxiao)$/.test(s.id) ? '基础练习 · 童谣' :
            /^(ode|birthday|jingle|laputa)$/.test(s.id) ? '入门旋律' : '经典钢琴曲';
  });

  SONGS.forEach(function (s) {
    var maxT = 0;
    s.rh.concat(s.lh || []).forEach(function (n) { maxT = Math.max(maxT, n[0] + n[1]); });
    s.beats = Math.ceil(maxT);
    s.bars = Math.ceil(s.beats / s.beatsPerBar);
    s.rhNotes = s.rh.map(function (n) { return { beat:n[0], dur:n[1], midi:n[2], finger:n[3] || 0, hand:0 }; });
    s.lhNotes = (s.lh || []).map(function (n) { return { beat:n[0], dur:n[1], midi:n[2], finger:0, hand:1 }; });
    s.all = s.rhNotes.concat(s.lhNotes).sort(function (a, b) { return a.beat - b.beat || a.midi - b.midi; });
    var pitches = s.all.map(function (n) { return n.midi; });
    s.minMidi = Math.min.apply(null, pitches);
    s.maxMidi = Math.max.apply(null, pitches);
  });

  /* ============================================================
   * 指法标注（fingering）
   * ------------------------------------------------------------
   * 目标：为右手旋律给出「教学推荐」指法（1=拇指 … 5=小指）。
   * 思路：把五指手位当作状态做动态规划，代价由三部分组成
   *   ① 手位移动量（换把越少越好）
   *   ② 跳指惩罚（级进必须用相邻手指；下行三度手指应变小，等等）
   *   ③ 与「音级推荐指法」的接近度（软偏好，不强行覆盖）
   * 这样得到的结果等价于教学原则：少换手位、顺着级进、拇指尽量在下。
   * 显式标注（曲谱里写死的指法）优先级最高。
   * ============================================================ */
  var SCALE_OFF = [0, 2, 4, 5, 7, 9, 11];          // 大调音阶相对主音的半音偏移
  var CANON = [1, 2, 3, 1, 2, 3, 4];                // 音级 → 推荐手指（C1 D2 E3 F1 G2 A3 B4）
  var KEY_PC = { C:0, 'C#':1, D:2, 'D#':3, E:4, F:5, 'F#':6, G:7, 'G#':8, A:9, 'A#':10, B:11 };
  // 小调用关系大调来定音阶（和声小调在教学指法上与关系大调同源）
  var MINOR_REL = { 'A小':0, 'C#小':4, 'B小':2, 'D小':5, 'E小':7, 'G小':2, 'F#小':1 };
  function rootMidiOf(key) {
    var k = String(key || 'C');
    var minor = /小/.test(k);
    var name = k.replace(/[小大]/g, '');
    var pc = KEY_PC[name];
    if (pc == null) pc = 0;
    if (minor) {
      var rel = MINOR_REL[k];
      if (rel != null) pc = rel;
    }
    return 60 + (pc % 12);
  }
  // 音高 → 相对主音的「音级序号」（含八度）
  function degreeOf(midi, root) {
    var rel = midi - root, oct = Math.floor(rel / 12), off = rel - oct * 12;
    var best = 0, bd = 99;
    for (var i = 0; i < 7; i++) {
      var d = Math.abs(SCALE_OFF[i] - off);
      if (d < bd) { bd = d; best = i; }
    }
    return oct * 7 + best;
  }
  // 音级 → 推荐手指（k=0 为主音）
  function canonFinger(k) {
    if (k % 7 === 0) return k === 0 ? 1 : 5;
    return CANON[((k % 7) + 7) % 7];
  }
  function autoFinger(notes, key) {
    var N = notes.length;
    if (!N) return [];
    var root = rootMidiOf(key);
    var deg = notes.map(function (n) { return degreeOf(n.midi, root); });
    var INF = 1e9;
    var dp = [INF, INF, INF, INF, INF], back = [];
    for (var i = 0; i < N; i++) {
      var cur = [INF, INF, INF, INF, INF], bk = [0, 0, 0, 0, 0];
      var dir = 0;
      if (i === 0 && N > 1) dir = deg[1] > deg[0] ? 1 : deg[1] < deg[0] ? -1 : 0;
      for (var f = 1; f <= 5; f++) {
        var p = deg[i] - (f - 1), best = INF, bf = 0;
        if (i === 0) {
          best = Math.abs(f - (dir > 0 ? 1 : dir < 0 ? 5 : 3)) * 1.4;
        } else {
          for (var g = 1; g <= 5; g++) {
            if (dp[g] >= INF) continue;
            var pp = deg[i - 1] - (g - 1);
            var travel = Math.abs(p - pp);
            var fd = f - g;                       // 有符号手指差（正=手指变大）
            var afd = Math.abs(fd);
            var dd = deg[i] - deg[i - 1];         // 有符号音级差（正=音高上行）
            var ad = Math.abs(dd);
            var c = dp[g] + travel;
            if (ad === 0) {
              if (afd !== 0) c += 2.0;           // 同一个音必须同一根手指
            } else if (afd === 0) {
              c += INF;                          // 不同音不能用同一根手指连按
            } else if (ad === 1) {
              if (afd === 1) c += 0;             // 顺向级进：最自然
              else if (afd === 2) c += 0.45;      // 拇指下穿 / 3 指跨过：合法但要注意
              else c += 1.2 * (afd - 2);
            } else if (ad === 2) {
              if (afd === 2) c += 0.25;          // 三度：1-3 / 2-4 最常用
              else if (afd === 1) c += 0.8;       // 换手位跨三度
              else if (afd === 3) c += 1.1;
              else c += 1.8;
            } else {
              // 四度以上：同一手位张开手指最省事，否则整体换手位
              if (afd < 3 && travel < 2) c += 2.2;
              else if (afd < 3) c += 0.9;
              if (dd > 0 && fd < 0) c += 0.5;     // 上行却换到更小的手指：要跨指
              if (dd < 0 && fd > 0) c += 0.5;
            }
            if (c < best) { best = c; bf = g; }
          }
        }
        if (best < INF && f !== canonFinger(deg[i])) best += 0.5;    // 软偏好：靠近推荐指法
        cur[f] = best; bk[f] = bf;
      }
      dp = cur; back.push(bk);
    }
    var fi = 1, bv = INF;
    for (var q = 1; q <= 5; q++) if (dp[q] < bv) { bv = dp[q]; fi = q; }
    var out = new Array(N);
    for (var i2 = N - 1; i2 >= 0; i2--) { out[i2] = fi; fi = back[i2][fi]; }
    return out;
  }

  SONGS.forEach(function (s) {
    // 右手：显式标注优先，其余自动推算
    var auto = autoFinger(s.rhNotes, s.key);
    s.rhNotes.forEach(function (n, i) { if (!n.finger) n.finger = auto[i]; });
    // 左手：按小节内音高顺序分配 5-3-1（和弦/分解和弦的常规配指）
    var bars = {};
    s.lhNotes.forEach(function (n) {
      var b = Math.floor(n.beat / s.beatsPerBar);
      (bars[b] = bars[b] || []).push(n);
    });
    Object.keys(bars).forEach(function (bk) {
      var g = bars[bk].slice().sort(function (a, b) { return a.beat - b.beat || a.midi - b.midi; });
      var seqF = [5, 3, 1, 5, 3, 1, 5, 3];
      g.forEach(function (n, i) { n.finger = seqF[i % seqF.length]; });
    });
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
