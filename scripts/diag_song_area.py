#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""快速诊断：钢琴进阶/熟练模式选曲区当前渲染出来的内容"""
import base64
import importlib.util
import json
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9395
BASE = "http://127.0.0.1:8901"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
os.makedirs(OUT, exist_ok=True)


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
    print("  截图:", p)


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_diag2"))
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
        ws.call("Page.navigate", {"url": BASE + "/piano/"})
        time.sleep(2.5)

        print("\n[A] 进阶模式选曲区 HTML")
        ev(ws, "document.querySelector('.mode[data-mode=advanced]').click()")
        info = ev(ws, """(function(){
          var el=document.querySelector('#songSeg');
          return {html: el? el.innerHTML.slice(0,1200):'NULL',
                  chips: el? Array.prototype.map.call(el.querySelectorAll('.chip'),function(b){return (b.className)+'|'+b.textContent;}) : [],
                  rect: el? el.getBoundingClientRect().height : -1};
        })()""")
        print(json.dumps(info, ensure_ascii=False, indent=1))

        print("\n[B] 切到「经典钢琴曲」分类")
        ev(ws, """(function(){
          var b=document.querySelector('#songSeg .cat-chip[data-cat="2"]');
          if(b){b.click();return 'clicked ' + b.textContent;}
          return 'cat chip not found';
        })()""")
        info2 = ev(ws, """(function(){
          var el=document.querySelector('#songSeg');
          return {chips: el? Array.prototype.map.call(el.querySelectorAll('.chip'),function(b){return b.textContent;}) : []};
        })()""")
        print(json.dumps(info2, ensure_ascii=False, indent=1))

        print("\n[C] 页面总览截图")
        shot(ws, "diag-选曲区.png")
    finally:
        try:
            proc.terminate()
        except Exception:
            pass


if __name__ == "__main__":
    main()
