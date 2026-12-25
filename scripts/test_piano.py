#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴学习模块本地交互测试（CDP 真实浏览器）"""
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

PORT = 9370
URL = "http://127.0.0.1:8901/piano/"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
os.makedirs(OUT, exist_ok=True)


def ev(ws, expr, wait=0.3):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True,
                                     "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:300])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def shot(ws, name):
    r = ws.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True})
    p = os.path.join(OUT, name)
    with open(p, "wb") as f:
        f.write(base64.b64decode(r["data"]))
    print("  截图:", p)


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_piano"))
    ws = None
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
        ws.call("Page.navigate", {"url": URL})
        time.sleep(2)

        print("=== 1. 初始化 ===")
        print(ev(ws, """JSON.stringify({
          songs: PianoSongs.songs.length,
          whites: document.querySelectorAll('#kbBasic .key.white').length,
          blacks: document.querySelectorAll('#kbBasic .key.black').length,
          audio: PianoAudio.supported,
          basicText: document.getElementById('basicNote').textContent
        })"""))

        print("=== 2. 初级：点击 C4 键 ===")
        print(ev(ws, """(function(){
          var k = document.querySelector('#kbBasic .key[data-midi="60"]');
          k.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}));
          var pressed = k.classList.contains('pressed');
          var note = document.getElementById('basicNote').textContent;
          var meta = document.getElementById('basicMeta').textContent;
          k.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));
          return JSON.stringify({pressed:pressed, note:note, meta:meta.slice(0,60)});
        })()"""))
        shot(ws, "piano-01-basic-desktop.png")

        print("=== 3. 范围切换：一个八度 ===")
        print(ev(ws, """(function(){
          document.querySelector('#rangeSeg button[data-range="small"]').click();
          return JSON.stringify({
            whites: document.querySelectorAll('#kbBasic .key.white').length,
            blacks: document.querySelectorAll('#kbBasic .key.black').length
          });
        })()"""))
        # 恢复全部
        ev(ws, """document.querySelector('#rangeSeg button[data-range="all"]').click()""")

        print("=== 4. 电脑键盘映射：按 A (C4) ===")
        print(ev(ws, """(function(){
          document.dispatchEvent(new KeyboardEvent('keydown',{key:'a',bubbles:true}));
          var r = document.getElementById('basicNote').textContent;
          document.dispatchEvent(new KeyboardEvent('keyup',{key:'a',bubbles:true}));
          return r;
        })()"""))

        print("=== 5. 进阶模式：开始 + 按对/按错 ===")
        print(ev(ws, """(function(){
          document.querySelector('.mode[data-mode="advanced"]').click();
          document.getElementById('advStart').click();
          return JSON.stringify({
            playing: true,
            blocks: document.querySelectorAll('#trackWrap .note-blk').length,
            firstNote: document.querySelector('#trackWrap .note-blk').textContent,
            status: document.getElementById('advStatus').textContent
          });
        })()""", wait=0.1))
        # 第一个音符 C4 在 0 秒，立即按 A(C4) 应判 √
        print("按对:", ev(ws, """(function(){
          document.dispatchEvent(new KeyboardEvent('keydown',{key:'a',bubbles:true}));
          document.dispatchEvent(new KeyboardEvent('keyup',{key:'a',bubbles:true}));
          return JSON.stringify({
            score: document.getElementById('advScore').textContent,
            status: document.getElementById('advStatus').textContent,
            mark: document.querySelector('#kbAdv .key[data-midi="60"] .mark').textContent
          });
        })()"""))
        # 第二个音符 C4 在 0.625 秒，按 S(D4) 应判 × 并提示 C4
        print("按错:", ev(ws, """(function(){
          document.dispatchEvent(new KeyboardEvent('keydown',{key:'s',bubbles:true}));
          document.dispatchEvent(new KeyboardEvent('keyup',{key:'s',bubbles:true}));
          return JSON.stringify({
            score: document.getElementById('advScore').textContent,
            status: document.getElementById('advStatus').textContent,
            hintC4: document.querySelector('#kbAdv .key[data-midi="60"]').classList.contains('hint-key')
          });
        })()""", wait=0.5))
        shot(ws, "piano-02-advanced.png")

        print("=== 6. 熟练模式：乐谱 + 提示开关 ===")
        print(ev(ws, """(function(){
          document.querySelector('.mode[data-mode="proficient"]').click();
          document.getElementById('hintToggle').click();
          var off = document.getElementById('hintToggle').textContent;
          document.getElementById('proStart').click();
          return JSON.stringify({
            hintOff: off,
            scoreNotes: document.querySelectorAll('#score .note-b').length,
            status: document.getElementById('proStatus').textContent
          });
        })()"""))
        shot(ws, "piano-03-proficient.png")

        print("=== 7. 全屏键盘 ===")
        print(ev(ws, """(function(){
          document.getElementById('fsBtn').click();
          var ov = document.getElementById('fsOverlay');
          return JSON.stringify({display: ov.style.display, keys: document.querySelectorAll('#fsKbWrap .key').length});
        })()"""))
        shot(ws, "piano-04-fullscreen.png")
        ev(ws, """document.getElementById('fsBtn').click()""")

        print("=== 8. 移动端 390x844 ===")
        ws.call("Emulation.setDeviceMetricsOverride", {
            "width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
        ev(ws, """document.querySelector('.mode[data-mode="basic"]').click()""", wait=0.5)
        shot(ws, "piano-05-mobile-portrait.png")

        ws.call("Emulation.setDeviceMetricsOverride", {
            "width": 844, "height": 390, "deviceScaleFactor": 2, "mobile": True})
        ev(ws, """document.getElementById('fsBtn').click()""", wait=0.5)
        shot(ws, "piano-06-mobile-landscape-fullscreen.png")

        print("=== 完成 ===")
    finally:
        if ws:
            ws.close()
        try:
            proc.terminate()
            proc.wait(timeout=8)
        except Exception:
            try: proc.kill()
            except Exception: pass


if __name__ == "__main__":
    main()
