#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴模块 v6 验证：判定逻辑 / 游离音 / 预备拍 / 暂停 / 延迟校准 / PWA

覆盖：
  1. judge() 两段式匹配：音高匹配优先，误弹不再剥夺正确音的命中机会
  2. 游离音（远离所有目标的乱弹）如实记入曲线，不计命中/错音
  3. 判定延迟补偿：CFG.latency 生效，偏差被抵消
  4. 预备拍（吸气拍）：开始前给一小节节拍器
  5. 暂停 / 继续：暂停时拍位冻结，恢复后不误判漏弹
  6. PWA：manifest.json 与图标可访问
  7. 无障碍：viewport 允许缩放、焦点可见、状态区 role=status
"""
import base64
import importlib.util
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9413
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
    """等待页面脚本就绪（线上网络较慢时固定 sleep 不可靠）"""
    t0 = time.time()
    while time.time() - t0 < timeout:
        ok = ev(ws, "(function(){return document.readyState==='complete' && !!window.__piano && !!window.PianoSongs;})()", wait=0.4)
        if ok:
            return True
    print("  [WARN] 页面未在 %.0fs 内就绪" % timeout)
    return False


# 在会话里构造一次「目标音 + 按下的键」，返回判定结果
JUDGE_JS = """
(function(){
  var opts = {beat:__BEAT__, midi:__MIDI__};
  var s = window.__piano.ses;
  if (!s) return {err:'no session'};
  // 重置所有目标状态，避免时间流逝造成的 skip 干扰
  s.notes.forEach(function(n){ n.state=''; });
  s.s.hit = 0; s.s.bad = 0; s.s.skip = 0; s.s.combo = 0; s.s.sumAbs = 0;
  s.log = [];
  var nowSec = opts.beat * s.ms / 1000;
  var res = window.__piano.judge(opts.midi, nowSec);
  return {res:res, hit:s.s.hit, bad:s.s.bad, log:s.log.map(function(l){return l.kind;}),
          states:s.notes.slice(0,4).map(function(n){return n.state;}),
          pitches:s.notes.slice(0,4).map(function(n){return n.midi;}),
          beats:s.notes.slice(0,4).map(function(n){return n.beat;}),
          delta: s.notes.slice(0,4).map(function(n){return n.delta;})};
})()
"""


def judge(ws, beat, midi):
    js = JUDGE_JS.replace("__BEAT__", str(beat)).replace("__MIDI__", str(midi))
    return ev(ws, js)


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_v6_%d" % int(time.time())))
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

        ws.call("Page.navigate", {"url": BASE + "/"})
        time.sleep(1.5)
        ev(ws, "try{localStorage.clear();}catch(e){}")
        ws.call("Page.navigate", {"url": BASE + "/piano/?debug=1"})
        wait_ready(ws)

        print("\n[1] 无障碍与 PWA 基础")
        a11y = ev(ws, """(function(){
          var vp = document.querySelector('meta[name=viewport]').content;
          var manifest = document.querySelector('link[rel=manifest]');
          var st = document.getElementById('advStatus');
          var focus = 0;
          try {
            var st2 = document.createElement('style');
            st2.textContent = ':focus-visible{outline:2.5px solid red}';
            document.head.appendChild(st2);
            focus = 1;
          } catch(e){}
          return {vp:vp, userScalable: /user-scalable=no/.test(vp),
                  maxScale: /maximum-scale=1/.test(vp),
                  manifest: manifest? manifest.getAttribute('href'):'NULL',
                  role: st? st.getAttribute('role'):'NULL',
                  live: st? st.getAttribute('aria-live'):'NULL',
                  themeColor: !!document.querySelector('meta[name=theme-color]'),
                  appleIcon: !!document.querySelector('link[rel=apple-touch-icon]')};
        })()""")
        check("viewport 已允许用户缩放", not a11y["userScalable"], a11y["vp"])
        check("未锁死 maximum-scale", not a11y["maxScale"])
        check("已引入 manifest", a11y["manifest"] == "manifest.json", str(a11y["manifest"]))
        check("状态区有 role=status", a11y["role"] == "status", str(a11y["role"]))
        check("状态区 aria-live=polite", a11y["live"] == "polite", str(a11y["live"]))
        check("有 theme-color 与 apple-touch-icon", a11y["themeColor"] and a11y["appleIcon"])

        print("\n[2] 曲库扩充到 24 首 + 新增民谣")
        lib = ev(ws, """(function(){
          var S = window.PianoSongs.songs, cats={};
          S.forEach(function(s){cats[s.cat]=(cats[s.cat]||0)+1;});
          return {n:S.length, cats:cats,
                  names:['茉莉花','送别','划小船'].map(function(n){
                    var s=S.filter(function(x){return x.name===n;})[0];
                    return s? (s.name+' '+s.bars+'小节'):'';})};
        })()""")
        check("曲目总数 24", lib["n"] == 24, str(lib["n"]))
        check("新增三首民谣", all("小节" in x for x in lib["names"]), str(lib["names"]))

        print("\n[3] 判定：音高匹配优先（误弹不剥夺正确音）")
        # 选一首前两个目标音高不同的曲子（两只老虎：C4 D4 E4 C4）
        ev(ws, """(function(){
          var idx = window.PianoSongs.songs.map(function(s){return s.id;}).indexOf('twotigers');
          window.__piano.cfg().songIdx = idx;
          window.__piano.cfg().win = 500;      // 放宽判定窗，便于构造重叠场景
          window.__piano.cfg().countIn = false;
          document.querySelector('.mode[data-mode=advanced]').click();
          window.__piano.start('advanced');
        })()""", wait=1.2)
        info = ev(ws, "JSON.stringify({p:window.__piano.ses.notes.slice(0,3).map(function(n){return n.midi;}), b:window.__piano.ses.notes.slice(0,3).map(function(n){return n.beat;}), ms:window.__piano.ses.ms})")
        meta = json.loads(info)
        print("    前三个目标:", meta)
        m0, m1 = meta["p"][0], meta["p"][1]
        check("目标音高不同（用于构造场景）", m0 != m1, "%s vs %s" % (m0, m1))

        # A. 在第一个目标时刻按下第二个目标的音高 → 应判命中，且第一个目标不被消耗
        r = judge(ws, 0.3, m1)
        print("   ", json.dumps(r))
        check("音高匹配优先 → 判为命中", r.get("res") == "hit", str(r.get("res")))
        check("命中计数 = 1", r.get("hit") == 1, str(r.get("hit")))
        check("第一个目标未被消耗（仍 pending）", r.get("states", ["x"])[0] == "", str(r.get("states")))

        # B. 按一个谱上不存在的音 → 判为弹错，并消耗最近的不同音高目标
        r2 = judge(ws, 0.3, m0 + 6)
        print("   ", json.dumps(r2))
        check("谱外音 → 判为弹错", r2.get("res") == "bad", str(r2.get("res")))
        check("错音计数 = 1", r2.get("bad") == 1, str(r2.get("bad")))
        check("最近目标被标记为 bad", r2.get("states", ["x"])[0] == "bad", str(r2.get("states")))

        # C. 远离所有目标的乱弹 → 游离音，只记曲线
        r3 = judge(ws, 999, m1)
        print("   ", json.dumps(r3))
        check("远离目标的乱弹不计入命中/错音", r3.get("res") == "" and r3.get("hit") == 0 and r3.get("bad") == 0,
              str(r3))
        check("游离音被记入曲线日志", r3.get("log") == ["stray"], str(r3.get("log")))

        print("\n[4] 判定延迟补偿")
        lat = ev(ws, """(function(){
          var s = window.__piano.ses;
          function press(msOffset){
            s.notes.forEach(function(n){ n.state=''; });
            s.s.hit=0; s.s.bad=0; s.s.sumAbs=0; s.log=[];
            var res = window.__piano.judge(%d, (0* s.ms/1000) + msOffset/1000);
            return Math.round(s.notes[0].delta);
          }
          window.__piano.cfg().latency = 0;
          var raw = press(200);          // 晚按 200ms，不补偿 → 偏差 +200
          window.__piano.cfg().latency = 200;
          var comp = press(200);         // 同样晚按 200ms，补偿后 → 偏差 0
          window.__piano.cfg().latency = 0;
          return {raw:raw, comp:comp};
        })()""" % m0)
        print("   ", lat)
        check("未补偿时晚按 200ms 记为 +200ms", abs(lat.get("raw", 0) - 200) < 15, str(lat))
        check("补偿 200ms 后偏差被抵消", abs(lat.get("comp", 999)) < 15, str(lat))

        print("\n[5] 预备拍（吸气拍）")
        ev(ws, """(function(){
          window.__piano.cfg().countIn = true;
          window.__piano.start('advanced');
        })()""")
        time.sleep(1.2)
        ci = ev(ws, """(function(){
          var s = window.__piano.ses;
          return {countIn:s.countIn, started:s.started,
                  beat:Math.round(s.beat(performance.now())*100)/100,
                  status:document.getElementById('advStatus').textContent.trim()};
        })()""")
        print("   ", ci)
        check("预备拍小节数 = 4", ci.get("countIn") == 4, str(ci.get("countIn")))
        check("显示预备提示", "预备" in (ci.get("status") or ""), str(ci.get("status")))
        check("预备期间尚未进入正拍", ci.get("started") is False, str(ci.get("started")))

        print("\n[6] 暂停 / 继续")
        pz = ev(ws, """(function(){
          document.getElementById('advPause').click();
          var s = window.__piano.ses;
          return {paused:s.paused, status:document.getElementById('advStatus').textContent.trim(),
                  btn:document.getElementById('advPause').textContent.trim(),
                  b1:s.beat(performance.now()), skip:s.s.skip};
        })()""")
        time.sleep(1.4)
        pz2 = ev(ws, """(function(){
          var s = window.__piano.ses;
          return {b2:s.beat(performance.now()), skip:s.s.skip, hit:s.s.hit};
        })()""")
        print("   ", pz, pz2)
        check("暂停后状态为已暂停", pz.get("paused") is True, str(pz.get("status")))
        check("按钮变为「继续」", "继续" in (pz.get("btn") or ""), str(pz.get("btn")))
        check("暂停期间拍位冻结", abs(pz2["b2"] - pz["b1"]) < 0.02, "Δbeat=%.4f" % (pz2["b2"] - pz["b1"]))
        check("暂停期间不产生漏弹", pz2["skip"] == pz["skip"], "skip=%s" % pz2["skip"])
        rz = ev(ws, """(function(){
          document.getElementById('advPause').click();
          var s = window.__piano.ses;
          return {paused:s.paused, status:document.getElementById('advStatus').textContent.trim(),
                  btn:document.getElementById('advPause').textContent.trim()};
        })()""")
        check("恢复后不再暂停", rz.get("paused") is False, str(rz.get("status")))
        check("按钮恢复为「暂停」", "暂停" in (rz.get("btn") or ""), str(rz.get("btn")))

        print("\n[7] PWA 资源可访问")
        for path in ("/piano/manifest.json", "/piano/icon-192.png", "/piano/icon-512.png"):
            code = ev(ws, "(function(){var x=new XMLHttpRequest();x.open('GET','%s',false);x.send();return x.status;})()" % path)
            check("%s → 200" % path, code == 200, str(code))

        shot(ws, "piano-v6-进阶面板.png")

    finally:
        try:
            proc.terminate()
        except Exception:
            pass

    print("\n结果：%d 通过 / %d 失败" % (ok, fail))
    return 1 if fail else 0


if __name__ == "__main__":
    raise SystemExit(main())
