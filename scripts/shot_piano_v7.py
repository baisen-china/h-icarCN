#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴 v7 界面截图：指法标注 / A–B 循环面板 / 练习档案"""
import base64, importlib.util, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec); spec.loader.exec_module(cdp)
PORT = 9425
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8901"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
os.makedirs(OUT, exist_ok=True)

proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_shot_%d" % int(time.time())))
try:
    for _ in range(60):
        try:
            cdp.http_json("http://127.0.0.1:%d/json/version" % PORT); break
        except Exception: time.sleep(0.5)
    page = next(t for t in cdp.http_json("http://127.0.0.1:%d/json/list" % PORT) if t.get("type") == "page")
    ws = cdp.WS(page["webSocketDebuggerUrl"])
    ws.call("Page.enable"); ws.call("Runtime.enable")
    ws.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
    ws.call("Page.navigate", {"url": BASE + "/piano/?debug=1"}); time.sleep(2.5)

    def ev(e, w=0.4):
        r = ws.call("Runtime.evaluate", {"expression": e, "returnByValue": True})
        time.sleep(w)
        return r.get("result", {}).get("value")

    def shot(name, clip=None):
        p = {"format": "png", "captureBeyondViewport": bool(clip)}
        if clip: p["clip"] = dict(clip, scale=2)
        r = ws.call("Page.captureScreenshot", p)
        path = os.path.join(OUT, name)
        open(path, "wb").write(base64.b64decode(r["data"]))
        print("截图:", os.path.basename(path))

    def shot_el(name, sel, pad=8, h=None):
        """按元素位置截图"""
        box = ev("(function(){var e=document.querySelector('%s');if(!e)return null;var r=e.getBoundingClientRect();"
                 "return {x:r.left,y:r.top+window.scrollY,w:r.width,h:r.height};})()" % sel)
        if not box:
            print("  [跳过] 找不到", sel); return
        shot(name, {"x": max(0, box["x"] - pad), "y": max(0, box["y"] - pad),
                    "width": box["w"] + pad * 2, "height": (h or box["h"]) + pad * 2})

    # 1. 熟练模式五线谱（指法标注）
    ev("document.querySelector('.mode[data-mode=proficient]').click()")
    ev("window.__piano.setAb(0,0,false); document.getElementById('scoreScroll').scrollLeft=0;")
    time.sleep(0.8)
    shot_el("piano-v7-五线谱-指法标注.png", "#scoreScroll", 6, 200)

    # 2. A–B 循环面板
    ev("document.getElementById('abBtn').click()")
    ev("window.__piano.setAb(3, 6, true, 5);")
    ev("document.getElementById('abOn').checked=true; document.getElementById('abOn').dispatchEvent(new Event('change'));"
       "document.getElementById('abA').value=3; document.getElementById('abA').dispatchEvent(new Event('input'));"
       "document.getElementById('abB').value=6; document.getElementById('abB').dispatchEvent(new Event('input'));"
       "document.querySelector('#abStepSeg button[data-step=\\'5\\']').click();")
    time.sleep(0.5)
    shot_el("piano-v7-A-B循环面板.png", "#abModal .modal-card", 6)
    ev("document.getElementById('abClose').click()")

    # 3. 进阶模式（瀑布流 + 指法）
    ev("document.querySelector('.mode[data-mode=advanced]').click()")
    ev("window.__piano.start('advanced');")
    time.sleep(1.0)
    shot_el("piano-v7-进阶瀑布流.png", "#panel-advanced .wf-wrap", 6)

    # 4. 练习档案（先造几条记录）
    ev("""(function(){
      var songs = window.PianoSongs.songs;
      var h = [];
      for (var i=0;i<9;i++){
        var s = songs[i%3];
        h.push({t:Date.now()-i*3600000, id:s.id, name:s.name, mode:i%2?'proficient':'advanced',
                hit:30+i, bad:3, skip:2, acc:60+i*3, ovl:55+i*3, dev:42, laps:1, wrong:{'C4':2+i,'E4':1,'G3':3}});
      }
      localStorage.setItem('piano_history_v1', JSON.stringify(h));
      document.getElementById('archBtn').click();
      return 1;
    })()""")
    time.sleep(0.6)
    shot_el("piano-v7-练习档案.png", "#archModal .modal-card", 6)
finally:
    try: proc.terminate()
    except Exception: pass
