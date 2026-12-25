#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""线上真实浏览器验证：钢琴页面 + 上传页埋点"""
import base64
import importlib.util
import json
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9403
ONLINE = "https://h-icar.cn"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
ok = fail = 0


def check(label, cond, extra=""):
    global ok, fail
    if cond:
        ok += 1
        print("  ✓ %s %s" % (label, extra))
    else:
        fail += 1
        print("  ✗ %s %s" % (label, extra))


def ev(ws, expr, wait=0.4):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:300])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_online_%d" % int(time.time())))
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
        ws.call("Page.addScriptToEvaluateOnNewDocument", {
            "source": """
            window.__tracked = [];
            var _f = window.fetch;
            window.fetch = function (u, o) {
              try {
                var url = String(u && u.url ? u.url : u);
                var body = o && o.body ? String(o.body) : '';
                if (url.indexOf('page_visits') >= 0 || body.indexOf('page_visits') >= 0)
                  window.__tracked.push(body || url);
              } catch (e) {}
              return _f.apply(this, arguments);
            };
            """
        })
        ws.call("Emulation.setDeviceMetricsOverride",
                {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})

        print("\n[线上 1] 钢琴页面")
        ws.call("Page.navigate", {"url": ONLINE + "/piano/"})
        time.sleep(4.0)
        info = ev(ws, """(function(){
          document.querySelector('.mode[data-mode=advanced]').click();
          var types = Array.prototype.map.call(document.querySelectorAll('#songSeg .cat-chip'),
              function(b){return b.textContent.replace(/\\s+/g,'');});
          var items = document.querySelectorAll('#songSeg .song-items .chip');
          var back = document.querySelector('.back-btn');
          var sep = document.querySelector('.tb-sep');
          var modeBox = document.querySelector('.toolbar .mode-tabs');
          var kb = document.querySelector('.panel.active .kb-shell');
          return {types:types, items:items.length,
                  back: back?back.getAttribute('href'):'NULL',
                  sep: sep?sep.textContent.trim():'NULL',
                  inToolbar: !!modeBox,
                  pedal: document.getElementById('pedalBtn').textContent.trim(),
                  kbBottom: kb? Math.round(kb.getBoundingClientRect().bottom):-1,
                  vh: window.innerHeight};
        })()""")
        print("   ", json.dumps(info, ensure_ascii=False))
        check("线上返回按钮", info["back"] == "/")
        check("线上工具栏含竖线分隔", info["sep"] == "|" and info["inToolbar"])
        check("线上类型 chip 齐全（全部+4 类）", len(info["types"]) == 5, str(info["types"]))
        check("线上默认列出 21 首", info["items"] == 21, str(info["items"]))
        check("线上进阶延音默认开", info["pedal"].endswith("开"), info["pedal"])
        check("线上键盘完整落在首屏", info["kbBottom"] <= info["vh"],
              "%s ≤ %s" % (info["kbBottom"], info["vh"]))

        r = ws.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        p = os.path.join(OUT, "piano-v5-线上.png")
        with open(p, "wb") as f:
            f.write(base64.b64decode(r["data"]))
        print("  截图:", os.path.basename(p))

        print("\n[线上 2] 上传页埋点")
        ws.call("Page.navigate", {"url": ONLINE + "/"})
        time.sleep(5.0)
        ev(ws, """(function(){
          var el = Array.prototype.slice.call(document.querySelectorAll('*'))
            .filter(function(e){ return e.children.length===0 && e.textContent.trim()==='上传'; })[0];
          if(el) el.click(); else return 'not found';
          return 'clicked';
        })()""", wait=3.0)
        pages = ev(ws, """(function(){
          var out=[];
          (window.__tracked||[]).forEach(function(b){
            try{ (JSON.parse(b)||[]).forEach(function(r){ out.push(r.page); }); }catch(e){}
          });
          return out;
        })()""")
        print("   上报的 page 序列:", pages)
        check("线上首页记 home", "home" in pages, str(pages))
        check("线上切到上传页记 upload", "upload" in pages, str(pages))

        print("\n" + "=" * 46)
        print("线上验证：通过 %d 项，失败 %d 项" % (ok, fail))
    finally:
        try:
            proc.terminate()
        except Exception:
            pass


if __name__ == "__main__":
    main()
