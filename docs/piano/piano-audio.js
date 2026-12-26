/* ============================================================
 * 钢琴音频引擎 · Web Audio API 合成音色 + Web MIDI 输入
 * 4 种音色 / 卷积混响 / 击弦噪声 / 延音踏板 / 节拍器 / 示范声
 * 不依赖任何外部音频文件，离线可用
 * ============================================================ */
(function () {
  'use strict';

  var ctx = null, master = null, dry = null, wet = null, conv = null;
  var voices = {}, held = {}, heldTimers = {}, soundOn = true, pedal = false;
  var ctxFailed = false;
  var MAX_VOICES = 16;            // 最大复音数，超出时抢掉最早的发声，避免低端设备卡死
  var MAX_HELD = 16;              // 延音挂起音符上限，避免长时间连弹不断叠加
  var HELD_TTL = 4.5;             // 延音挂起后自然衰减等待（秒），到点后平滑淡出
  var HELD_FADE = 1.1;            // 自然衰减淡出时长（秒）
  var config = { volume: 80, reverb: 22, timbre: 'grand' };
  var noiseBuf = null;
  var midiCb = null, midiAccess = null, midiInputs = [], pedalCb = null;

  // 各音色参数：泛音列 / 振幅 / 起音 / 衰减 / 持续 / 释音 / 非谐性 / 击弦噪声 / 低通截止
  var TIMBRES = {
    grand:   { p:[1,2,3,4,5,6], a:[1,.40,.21,.12,.07,.04], att:.006, dec:2.1, sus:.30, rel:.34, inh:.0005, hm:.50, lp:3200 },
    upright: { p:[1,2,3,4,5],   a:[1,.34,.16,.09,.05],     att:.005, dec:1.5, sus:.22, rel:.28, inh:.0010, hm:.40, lp:2600 },
    rhodes:  { p:[1,2,4,6],     a:[1,.30,.12,.05],         att:.010, dec:1.2, sus:.48, rel:.42, inh:.0002, hm:.15, lp:2200 },
    box:     { p:[1,3,5],       a:[1,.32,.13],             att:.004, dec:.85,sus:.07, rel:.22, inh:0,      hm:.08, lp:6500 }
  };

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function makeIR(dur, decay) {
    var len = Math.floor(ctx.sampleRate * dur);
    var b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = b.getChannelData(ch);
      for (var i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return b;
  }

  function ensureCtx() {
    if (ctx) return ctx;
    if (ctxFailed) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { ctxFailed = true; return null; }
    try { ctx = new AC(); } catch (e) { ctxFailed = true; return null; }
    master = ctx.createGain();
    master.gain.value = config.volume / 100 * 0.8;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -15; comp.ratio.value = 3; comp.knee.value = 20;
    comp.attack.value = .004; comp.release.value = .25;
    dry = ctx.createGain(); dry.gain.value = 1;
    wet = ctx.createGain(); wet.gain.value = config.reverb / 100 * 0.55;
    conv = ctx.createConvolver(); conv.buffer = makeIR(2.4, 2.8);
    dry.connect(comp); wet.connect(conv); conv.connect(comp);
    comp.connect(master); master.connect(ctx.destination);
    var n = Math.floor(ctx.sampleRate * 0.35);
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    var nd = noiseBuf.getChannelData(0);
    for (var i = 0; i < n; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
    return ctx;
  }

  function resume() {
    var c = ensureCtx();
    if (c && c.state === 'suspended') c.resume();
    return !!c;
  }

  function kill(midi, v, rel) {
    if (!ctx || !v) return;
    var t = ctx.currentTime, r = rel == null ? v.P.rel : rel;
    try {
      v.out.gain.cancelScheduledValues(t);
      v.out.gain.setValueAtTime(Math.max(v.out.gain.value, .0001), t);
      v.out.gain.exponentialRampToValueAtTime(.0002, t + r);
      for (var i = 0; i < v.oscs.length; i++) v.oscs[i].stop(t + r + .05);
    } catch (e) {}
  }

  function clearHeldTimer(midi) {
    if (heldTimers[midi]) { clearTimeout(heldTimers[midi]); delete heldTimers[midi]; }
  }
  function dropHeld(midi, rel) {
    var v = held[midi];
    if (!v) return;
    clearHeldTimer(midi);
    delete held[midi];
    kill(midi, v, rel);
  }
  // 延音踏板相当于持续踩住，但真钢琴松键后琴弦会自然衰减：
  // 挂起 HELD_TTL 秒后平滑淡出并停止振荡器，避免「一直响不停」与 held 无限堆积
  function scheduleHeldRelease(midi, v) {
    clearHeldTimer(midi);
    heldTimers[midi] = setTimeout(function () {
      delete heldTimers[midi];
      if (held[midi] === v) dropHeld(midi, HELD_FADE);
    }, HELD_TTL * 1000);
  }
  function evictOldestHeld() {
    var ids = Object.keys(held);
    if (ids.length < MAX_HELD) return;
    var oldest = ids[0];
    for (var i = 1; i < ids.length; i++) if (+ids[i] < +oldest) oldest = ids[i];
    dropHeld(+oldest, .12);
  }
  function noteOff(midi, immediate) {
    var v = voices[midi];
    if (!v) return;
    delete voices[midi];
    if (pedal && !immediate) {
      evictOldestHeld();
      held[midi] = v;
      scheduleHeldRelease(midi, v);
      return;
    }
    kill(midi, v, immediate ? .06 : null);
  }

  function noteOn(midi, velocity) {
    if (!soundOn) return;
    var c = ensureCtx();
    if (!c) return;
    resume();
    // 同音重按：先彻底释放旧发声与被踏板挂起的残留，避免有音符永远停不下来
    if (held[midi]) dropHeld(midi, .08);
    noteOff(midi, true);
    // 复音上限：超出的最早发声直接掐掉（低端设备不会因为长按堆积而卡死）
    var ids = Object.keys(voices);
    if (ids.length >= MAX_VOICES) {
      var oldest = ids[0];
      for (var vi = 1; vi < ids.length; vi++) if (+ids[vi] < +oldest) oldest = ids[vi];
      kill(+oldest, voices[oldest], .05);
      delete voices[oldest];
    }
    var t = c.currentTime + .001;
    var P = TIMBRES[config.timbre] || TIMBRES.grand;
    var f = midiToFreq(midi);
    var out = c.createGain(); out.gain.value = 1;
    var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .6;
    var topF = clamp(f * 6, 500, P.lp + f);
    lp.frequency.setValueAtTime(topF, t);
    lp.frequency.exponentialRampToValueAtTime(clamp(f * 2.2, 320, topF), t + Math.min(1.6, P.dec));
    var amp = .26 * clamp(velocity == null ? .85 : velocity, .15, 1);
    var oscs = [];
    for (var i = 0; i < P.p.length; i++) {
      var n = P.p[i], o = c.createOscillator();
      o.type = n <= 2 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f * n * Math.sqrt(1 + P.inh * n * n), t);
      var g = c.createGain(), peak = amp * P.a[i];
      g.gain.setValueAtTime(.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + P.att + i * .0014);
      g.gain.exponentialRampToValueAtTime(Math.max(peak * P.sus, .0005), t + P.att + P.dec * (1 - .05 * i));
      o.connect(g); g.connect(lp); o.start(t); oscs.push(o);
    }
    lp.connect(out); out.connect(dry); out.connect(wet);
    if (P.hm > 0 && noiseBuf) {
      var s = c.createBufferSource(); s.buffer = noiseBuf;
      var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .8;
      bp.frequency.value = clamp(f * 4, 300, 9000);
      var ng = c.createGain();
      ng.gain.setValueAtTime(amp * P.hm, t);
      ng.gain.exponentialRampToValueAtTime(.0006, t + .08);
      s.connect(bp); bp.connect(ng); ng.connect(out); s.start(t); s.stop(t + .25);
    }
    voices[midi] = { out: out, oscs: oscs, P: P };
  }

  function allOff() {
    // 踏板属于「设置」而不是「发声状态」：这里刻意不清 pedal。
    // 否则停止跟弹 / 换曲 / 窗口失焦后延音档位会被悄悄重置，
    // 界面还显示「开」而引擎已是「关」，两者失同步后就再也关不掉。
    Object.keys(demoTimers).forEach(function (k) { clearTimeout(demoTimers[k]); });
    demoTimers = {};
    Object.keys(voices).forEach(function (k) { kill(+k, voices[k], .06); });
    voices = {};
    Object.keys(held).forEach(function (k) { dropHeld(+k, .06); });
    Object.keys(heldTimers).forEach(clearHeldTimer);
    held = {};
  }
  function pedalOn() { pedal = true; }
  function pedalOff() {
    pedal = false;
    Object.keys(held).forEach(function (k) { dropHeld(+k, .25); });
    Object.keys(heldTimers).forEach(clearHeldTimer);
  }
  // 统一入口：设置踏板并通知外部（外部踏板 / MIDI 输入时界面与记忆同步）
  function setPedal(on) {
    on = !!on;
    if (on) pedalOn(); else pedalOff();
    if (pedalCb) { try { pedalCb(on); } catch (e) {} }
  }

  // 节拍器咔哒声
  function click(accent) {
    resume(); if (!ctx) return;
    var t = ctx.currentTime + .001;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(accent ? 1700 : 1250, t);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(accent ? .12 : .06, t + .003);
    g.gain.exponentialRampToValueAtTime(.0001, t + .05);
    o.connect(g); g.connect(dry); o.start(t); o.stop(t + .07);
  }

  // 示范音：短促发声，不参与用户按键判定（严格模式下不能用 this，直接调闭包 noteOff）
  var demoTimers = {};
  function demo(midi, vel) {
    noteOn(midi, vel);
    if (demoTimers[midi]) clearTimeout(demoTimers[midi]);
    demoTimers[midi] = setTimeout(function () {
      delete demoTimers[midi];
      noteOff(midi);
    }, 130);
  }

  function setVolume(v) {
    config.volume = clamp(+v, 0, 100);
    if (master) master.gain.value = config.volume / 100 * 0.8;
  }
  function setReverb(v) {
    config.reverb = clamp(+v, 0, 80);
    if (wet) wet.gain.value = config.reverb / 100 * 0.55;
  }
  function setTimbre(name) {
    if (TIMBRES[name]) config.timbre = name;
  }

  // ---------- Web MIDI ----------
  function handleMidi(e) {
    var st = e.data[0] & 0xf0, d1 = e.data[1], d2 = e.data[2];
    if (st === 0x90 && d2 > 0 && midiCb) midiCb('on', d1, d2 / 127);
    else if (st === 0x80 || (st === 0x90 && d2 === 0)) { if (midiCb) midiCb('off', d1); }
    else if (st === 0xb0 && d1 === 64) { setPedal(d2 >= 64); }
  }
  function bindInputs() {
    midiInputs = [];
    if (!midiAccess) return;
    midiAccess.inputs.forEach(function (inp) {
      midiInputs.push(inp.name || 'MIDI 设备');
      inp.onmidimessage = handleMidi;
    });
  }
  function connectMidi() {
    if (!navigator.requestMIDIAccess) return Promise.resolve({ ok: false, reason: 'unsupported' });
    return navigator.requestMIDIAccess().then(function (acc) {
      midiAccess = acc; bindInputs();
      acc.onstatechange = bindInputs;
      return { ok: true, count: midiInputs.length, names: midiInputs.slice() };
    }).catch(function (err) {
      return { ok: false, reason: err && err.name || 'denied' };
    });
  }

  window.PianoAudio = {
    midiToFreq: midiToFreq,
    resume: resume,
    noteOn: noteOn,
    noteOff: noteOff,
    allOff: allOff,
    setSound: function (on) { soundOn = !!on; if (!on) allOff(); },
    getSound: function () { return soundOn; },
    setTimbre: setTimbre, getTimbre: function () { return config.timbre; },
    setVolume: setVolume, getVolume: function () { return config.volume; },
    setReverb: setReverb, getReverb: function () { return config.reverb; },
    pedalOn: pedalOn, pedalOff: pedalOff, isPedal: function () { return pedal; },
    setPedal: setPedal, onPedal: function (cb) { pedalCb = cb; },
    click: click, demo: demo,
    onMidi: function (cb) { midiCb = cb; },
    connectMidi: connectMidi,
    midiNames: function () { return midiInputs.slice(); },
    timbres: Object.keys(TIMBRES),
    debugState: function () {
      return { pedal: pedal, voices: Object.keys(voices).length,
               held: Object.keys(held).length, heldTimers: Object.keys(heldTimers).length,
               demoTimers: Object.keys(demoTimers).length };
    },
    supported: !!(window.AudioContext || window.webkitAudioContext),
    failed: function () { return ctxFailed; }
  };
})();
