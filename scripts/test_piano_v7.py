#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴模块 v7 验证：A–B 循环 + 自动变速 / 指法标注 / 练习档案 + 错音排行 + 图片导出

覆盖：
  1. 指法标注：曲库每个右手音符都有 1–5 指；音阶为标准指法；可开关
  2. A–B 循环：区间裁剪音符、预备拍对齐循环起点
  3. 循环回卷：练完一遍自动跳回区间开头，音符状态重置，成绩按遍记录
  4. 自动提速：每遍按设定百分比提速
  5. 练习档案：结束后自动存档，字段齐全
  6. 错音排行：弹错的音被统计并写入档案
  7. 报告导出：本次成绩 / 练习档案可生成 PNG
  8. 界面元素齐全
"""
import base64
import json
import importlib.util
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9417
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8901"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
os.makedirs(OUT, exist_ok=True)

ok = fail = 0


def check(label, cond, extra=""):
    global ok, fail
    if cond:
        ok += 1
        print("  \u2713 %s %s" % (label, extra))
    else:
        fail += 1
        print("  \u2717 %s %s" % (label, extra))


def ev(ws, expr, wait=0.3):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:400])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def shot(ws, name):
    r = ws.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True})
    p = os.path.join(OUT, name)
    with open(p, "wb") as f:
        f.write(base64.b64decode(r["data"]))
    print("  截图:", os.path.basename(p))


def wait_ready(ws, timeout=25.0):
    t0 = time.time()
    while time.time() - t0 < timeout:
        ok = ev(ws, "(function(){return document.readyState==='complete' && !!window.__piano && !!window.PianoSongs;})()", wait=0.4)
        if ok:
            return True
    print("  [WARN] 页面未在 %.0fs 内就绪" % timeout)
    return False


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_v7_%d" % int(time.time())))
    try:
        for _ in range(60):
            try:
                cdp.http_json("http://127.0.0.1:%d/json/version" % PORT)
                break
            except Exception:
                time.sleep(0.5)
        targets = cdp.http_json("http://127.0.0.1:%d/json/list" % PORT)
        page = next(t for t in targets if t.get("type") == "page")
        ws = cdp.WS(page["webSocketDebuggerUrl"])
        ws.call("Page.enable")
        ws.call("Runtime.enable")
        ws.call("Emulation.setDeviceMetricsOverride",
                {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
        # 捕获页面运行时异常（初始化中断型 bug 只能靠这个发现）
        ws.call("Page.addScriptToEvaluateOnNewDocument", {"source":
            "window.__errs=[];window.addEventListener('error',function(e){"
            "window.__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno);});"})

        ws.call("Page.navigate", {"url": BASE + "/"})
        time.sleep(1.5)
        ev(ws, "try{localStorage.clear();}catch(e){}")
        ws.call("Page.navigate", {"url": BASE + "/piano/?debug=1"})
        wait_ready(ws)

        # ---------------- 1. 指法标注 ----------------
        print("\n[1] 指法标注")
        fing = ev(ws, """(function(){
          var bad = [], total = 0, samples = {};
          window.PianoSongs.songs.forEach(function(s){
            s.rhNotes.forEach(function(n, i){
              total++;
              if (!(n.finger >= 1 && n.finger <= 5)) bad.push(s.id + '#' + i + '=' + n.finger);
            });
            if (!samples[s.id]) samples[s.id] = s.rhNotes.slice(0,8).map(function(n){return n.finger;}).join('');
          });
          var sc = window.PianoSongs.songs.filter(function(s){return s.id==='scale-c';})[0];
          var scale = sc.rhNotes.slice(0,8).map(function(n){return n.finger;}).join(',');
          var ode = window.PianoSongs.songs.filter(function(s){return s.id==='ode';})[0];
          return {bad: bad.slice(0,6), badN: bad.length, total: total,
                  scale: scale, ode: ode.rhNotes.slice(0,8).map(function(n){return n.finger;}).join(','),
                  fingerOn: window.__piano.cfg().finger,
                  hasBox: !!document.getElementById('fingerShow')};
        })()""")
        check("全部右手音符都有 1–5 指", fing["badN"] == 0, "共 %d 个音符，异常 %d" % (fing["total"], fing["badN"]))
        check("C 大调音阶为标准指法 1,2,3,1,2,3,4,5", fing["scale"] == "1,2,3,1,2,3,4,5", fing["scale"])
        check("欢乐颂为标准指法（E3 F4 G5…）", fing["ode"].startswith("3,3,4,5"), fing["ode"])
        check("指法默认开启且设置项存在", fing["fingerOn"] and fing["hasBox"])

        # 关闭指法后应能重绘（不抛错）
        off = ev(ws, """(function(){
          var c = document.getElementById('fingerShow');
          c.checked = false; c.dispatchEvent(new Event('change'));
          return window.__piano.cfg().finger;
        })()""")
        check("可在设置里关闭指法标注", off is False)
        ev(ws, """(function(){
          var c = document.getElementById('fingerShow');
          c.checked = true; c.dispatchEvent(new Event('change'));
          return true;
        })()""")

        # ---------------- 2. A–B 循环 ----------------
        print("\n[2] A–B 循环（区间裁剪 + 预备拍对齐）")
        lp = ev(ws, """(function(){
          window.__piano.setAb(3, 6, true, 0);
          window.__piano.start('advanced');
          var s = window.__piano.ses;
          var beats = s.notes.map(function(n){return n.beat;});
          return {loop: s.loop, loopStart: s.loopStart, loopEnd: s.loopEnd,
                  startBeat: s.startBeat, countIn: s.countIn, countFrom: s.countFrom,
                  n: s.notes.length,
                  minBeat: Math.min.apply(null, beats), maxBeat: Math.max.apply(null, beats),
                  bpb: s.bpb, bars: s.bars, tempo: s.tempo};
        })()""")
        check("循环已开启", lp["loop"] is True)
        check("区间 = 第 3–6 小节", lp["loopStart"] == 8 and lp["loopEnd"] == 24,
              "loopStart=%s loopEnd=%s" % (lp["loopStart"], lp["loopEnd"]))
        check("音符已裁剪到区间内", lp["minBeat"] >= 8 and lp["maxBeat"] < 24,
              "%d 个音符，%s–%s 拍" % (lp["n"], lp["minBeat"], lp["maxBeat"]))
        check("演奏从循环起点开始", lp["startBeat"] == lp["loopStart"])
        check("预备拍紧挨循环起点", lp["countFrom"] == lp["loopStart"] - lp["countIn"],
              "countFrom=%s countIn=%s" % (lp["countFrom"], lp["countIn"]))

        # ---------------- 3. 循环回卷 ----------------
        print("\n[3] 循环回卷（自动跳回区间开头）")
        wrap = ev(ws, """(function(){
          var s = window.__piano.ses;
          // 把时间轴推到区间末尾附近，等它自然回卷
          s.t0 = performance.now() - (s.loopEnd - 0.15) * s.ms;
          s.notes.forEach(function(n){ n.state = 'hit'; });
          return {preLap: s.lapIdx, preState: s.notes[0].state, t0: s.t0};
        })()""")
        time.sleep(1.2)
        wrap2 = ev(ws, """(function(){
          var s = window.__piano.ses;
          var stillHit = s.notes.filter(function(n){ return n.state === 'hit'; }).length;
          return {lapIdx: s.lapIdx, laps: s.laps.length, lap: s.lap,
                  state0: s.notes[0].state, stillHit: stillHit, hit: s.s.hit,
                  beat: s.beat(performance.now()), run: s.run};
        })()""")
        check("已完成一遍并进入第 2 遍", wrap2["lapIdx"] == 1 and wrap2["laps"] == 1,
              "lapIdx=%s laps=%s" % (wrap2["lapIdx"], wrap2["laps"]))
        check("回卷后上一遍的命中状态已清空", wrap2["stillHit"] == 0,
              "仍标记为 hit 的音符 %d 个" % wrap2["stillHit"])
        check("回卷后拍位回到区间内", 8 <= wrap2["beat"] < 24, "beat=%.2f" % wrap2["beat"])

        # 第二遍仍能正常判定命中
        lap2 = ev(ws, """(function(){
          var s = window.__piano.ses;
          s.notes.forEach(function(n){ n.state = ''; });
          var res = s.notes.map(function(n){ return window.__piano.judge(n.midi, n.beat * s.ms / 1000); });
          return {res: res, lapHit: s.lap.hit, lapIdx: s.lapIdx,
                  allHit: res.every(function(r){ return r === 'hit'; })};
        })()""")
        check("第二遍音符可重新判定命中", lap2["allHit"] and lap2["lapHit"] == len(lap2["res"]),
              "本遍命中 %d / %d" % (lap2["lapHit"], len(lap2["res"])))

        # ---------------- 4. 自动提速 ----------------
        print("\n[4] 自动提速")
        sp = ev(ws, """(function(){
          window.__piano.setAb(1, 4, true, 5);
          window.__piano.start('advanced');
          var s = window.__piano.ses;
          var before = s.tempo;
          s.t0 = performance.now() - (s.loopEnd - 0.15) * s.ms;
          return {before: before, loopEnd: s.loopEnd};
        })()""")
        time.sleep(1.2)
        sp2 = ev(ws, """(function(){
          var s = window.__piano.ses;
          return {tempo: s.tempo, lapIdx: s.lapIdx, ms: s.ms,
                  beat: s.beat(performance.now())};
        })()""")
        check("回卷后速度自动提升", sp2["tempo"] == 105, "%s%% → %s%%" % (sp["before"], sp2["tempo"]))
        check("提速后拍位仍然连续", 0 <= sp2["beat"] < 16, "beat=%.2f" % sp2["beat"])

        # ---------------- 5. 练习档案 + 错音排行 ----------------
        print("\n[5] 练习档案 + 错音排行")
        ev(ws, "window.__piano.setAb(1, 4, false, 0);")
        rec = ev(ws, """(function(){
          window.__piano.start('advanced');
          var s = window.__piano.ses;
          // 制造一次错音：在一个有目标的拍位上弹错音高
          var target = s.notes[0];
          var wrong = target.midi + 1;
          var res = window.__piano.judge(wrong, target.beat * s.ms / 1000);
          // 命中两个
          s.notes.forEach(function(n){ n.state=''; });
          var t2 = s.notes[1];
          window.__piano.judge(t2.midi, t2.beat * s.ms / 1000);
          // 让曲子自然结束
          s.t0 = performance.now() - (s.song.beats + 2) * s.ms;
          return {res: res, wrongMap: s.wrongMap, target: target.midi};
        })()""")
        time.sleep(1.5)
        hist = ev(ws, """(function(){
          var h = window.__piano.history();
          return {n: h.length, rec: h[0] || null};
        })()""")
        check("练习结束已存档", hist["n"] >= 1, "共 %d 条" % hist["n"])
        r0 = hist["rec"] or {}
        check("存档字段齐全", all(k in r0 for k in ("t", "id", "name", "mode", "hit", "bad", "skip", "acc", "ovl", "wrong")),
              str({k: r0.get(k) for k in ("name", "hit", "bad", "skip", "acc", "ovl")}))
        check("错音已统计进档案", isinstance(r0.get("wrong"), dict) and len(r0.get("wrong") or {}) >= 1,
              str(r0.get("wrong")))

        # 档案面板渲染
        arch = ev(ws, """(function(){
          document.getElementById('archBtn').click();
          var b = document.getElementById('archBody');
          return {show: document.getElementById('archModal').classList.contains('show'),
                  html: b.innerHTML.length, hasGrid: b.querySelector('.arch-grid') ? 1 : 0,
                  hasBars: b.querySelector('.hist-bars') ? 1 : 0,
                  hasTable: b.querySelectorAll('.arch-t').length,
                  text: b.textContent.replace(/\\s+/g,' ').slice(0,160)};
        })()""")
        check("练习档案面板可打开并渲染", arch["show"] and arch["html"] > 100 and arch["hasGrid"] == 1)
        check("档案含柱状图与统计表", arch["hasBars"] == 1 and arch["hasTable"] >= 1, arch["text"][:90])
        shot(ws, "piano-v7-练习档案.png")
        ev(ws, "document.getElementById('archClose').click();")

        # ---------------- 6. 报告导出 ----------------
        print("\n[6] 成绩 / 档案图片导出")
        png = ev(ws, """(function(){
          var a = window.__piano.buildSessionPng();
          var b = window.__piano.buildHistoryPng();
          var url = a ? a.toDataURL('image/png') : '';
          return {a: !!a, aw: a?a.width:0, ah: a?a.height:0, len: url.length,
                  b: !!b, bw: b?b.width:0, bh: b?b.height:0};
        })()""")
        check("可生成本次成绩 PNG", png["a"] and png["aw"] == 900 and png["len"] > 5000,
              "%dx%d, %d 字节" % (png["aw"], png["ah"], png["len"]))
        check("可生成练习档案 PNG", png["b"] and png["bw"] == 900, "%dx%d" % (png["bw"], png["bh"]))

        # ---------------- 7. 界面元素 ----------------
        print("\n[7] 界面元素")
        ui = ev(ws, """(function(){
          var ids = ['abBtn','archBtn','abModal','archModal','abOn','abA','abB','abStepSeg',
                     'abInfo','rpExport','rpExtra','rpAccL','archExportOne','archExportAll','archClear'];
          var missing = ids.filter(function(i){ return !document.getElementById(i); });
          document.getElementById('abBtn').click();
          var abShown = document.getElementById('abModal').classList.contains('show');
          var abTxt = document.getElementById('abInfo').textContent;
          document.getElementById('abClose').click();
          // 循环按钮在初级模式隐藏
          document.querySelector('.mode[data-mode=basic]').click();
          var hiddenBasic = document.getElementById('abBtn').style.display === 'none';
          document.querySelector('.mode[data-mode=advanced]').click();
          return {missing: missing, abShown: abShown, abTxt: abTxt, hiddenBasic: hiddenBasic};
        })()""")
        check("新增界面元素齐全", not ui["missing"], str(ui["missing"]))
        check("A–B 面板可打开并显示曲目信息", ui["abShown"] and "小节" in ui["abTxt"], ui["abTxt"][:70])
        check("初级模式隐藏循环入口", ui["hiddenBasic"] is True)

        # 五线谱指法渲染检查（熟练模式）
        fing2 = ev(ws, """(function(){
          document.querySelector('.mode[data-mode=proficient]').click();
          var c = document.getElementById('scoreCanvas');
          var g = c.getContext('2d');
          var d = g.getImageData(0, 0, c.width, c.height).data;
          var accent = 0, ink = 0;
          for (var i = 0; i < d.length; i += 4) {
            if (d[i+3] > 40) {
              if (d[i] > 120 && d[i] < 190 && d[i+1] > 70 && d[i+1] < 130) accent++;
              else ink++;
            }
          }
          return {w: c.width, h: c.height, accent: accent, ink: ink};
        })()""")
        check("五线谱已渲染（含指法标注的强调色像素）", fing2["accent"] > 0 and fing2["ink"] > 0,
              "accent=%d ink=%d" % (fing2["accent"], fing2["ink"]))
        shot(ws, "piano-v7-五线谱指法.png")

        # 循环模式下的五线谱只画区间
        ev(ws, "window.__piano.setAb(3, 6, true, 0);")
        time.sleep(0.4)
        staffw = ev(ws, """(function(){
          var c = document.getElementById('scoreCanvas');
          return {w: c.width, style: c.style.width};
        })()""")
        check("循环区间下谱面宽度按区间收窄", "px" in staffw["style"], staffw["style"])

        # ---------------- 8. 页面无运行时错误 ----------------
        print("\n[8] 页面运行时错误")
        errs = ev(ws, "JSON.stringify(window.__errs||[])")
        try:
            errs = json.loads(errs) if isinstance(errs, str) else (errs or [])
        except Exception:
            errs = [str(errs)]
        check("页面加载与操作过程中无 JS 异常", not errs, str(errs)[:300])

        print("\n结果: 通过 %d 项, 失败 %d 项" % (ok, fail))
        return 1 if fail else 0
    finally:
        try:
            proc.terminate()
        except Exception:
            pass


if __name__ == "__main__":
    sys.exit(main())
