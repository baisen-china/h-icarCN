#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""测量钢琴页面关键元素高度，核对首屏是否完整显示键盘"""
import importlib.util
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9397
BASE = "http://127.0.0.1:8901"


def ev(ws, expr, wait=0.3):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:300])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_measure_%d" % int(time.time())))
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
        for w, h, label in [(1440, 900, "桌面 1440x900"), (1280, 800, "笔记本 1280x800"), (390, 844, "手机 390x844")]:
            ws.call("Emulation.setDeviceMetricsOverride",
                    {"width": w, "height": h, "deviceScaleFactor": 1, "mobile": w < 700})
            ws.call("Page.navigate", {"url": BASE + "/piano/"})
            time.sleep(2.2)
            for mode in ["advanced", "proficient"]:
                ev(ws, "document.querySelector('.mode[data-mode=%s]').click()" % mode, wait=0.5)
                m = ev(ws, """(function(){
                  var kb=document.querySelector('.panel.active .kb-shell');
                  var box=document.querySelector('.panel.active .song-items');
                  var r=kb?kb.getBoundingClientRect():null;
                  return {kbBottom: r? Math.round(r.bottom):-1,
                          kbTop: r? Math.round(r.top):-1,
                          vh: window.innerHeight,
                          songBoxH: box? Math.round(box.getBoundingClientRect().height):-1,
                          docH: document.documentElement.scrollHeight};
                })()""")
                print("%-16s %-11s 键盘 %s→%s (视口 %s) 曲目区高 %s 页面总高 %s" % (
                    label, mode, m["kbTop"], m["kbBottom"], m["vh"], m["songBoxH"], m["docH"]))
    finally:
        try:
            proc.terminate()
        except Exception:
            pass


if __name__ == "__main__":
    main()
